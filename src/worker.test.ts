import { expect, test, vi } from 'vitest';
import code from '../scripts/worker.js?raw';

const scope = 'https://example.com/game/';
const font = scope + 'assets/font-1a2b.woff2';
const page = scope + 'index.html';
const ours = 'gradient-game:' + scope + ':one';
const everything = { stored: [], loaded: ['reload ' + page, 'reload ' + font] };

type Copy = { ok: boolean; from: string };

// Runs the worker's install step in a browser that already holds these caches.
async function install(held: Record<string, Record<string, Copy>>, full = false) {
  const stored: unknown[] = [];
  const loaded: string[] = [];
  const cache = {
    async put(url: string, { from }: Copy) {
      if (full) throw new Error('No room');
      stored.push([url, from]);
    },
    async addAll(requests: { url: string; cache: string }[]) {
      for (const { url, cache } of requests) loaded.push(cache + ' ' + url);
    },
  };
  const caches = {
    open: async () => cache,
    keys: async () => Object.keys(held),
    match: async (url: string, { cacheName }: { cacheName: string }) => held[cacheName]![url],
  };
  let done: Promise<unknown> = Promise.resolve();
  const self = {
    registration: { scope },
    addEventListener(name: string, run: (event: object) => void) {
      if (name === 'install') run({ waitUntil: (work: Promise<unknown>) => (done = work) });
    },
  };
  function Request(this: object, url: string, options: object) {
    Object.assign(this, { url }, options);
  }
  const names = ['self', 'version', 'files', 'caches', 'URL', 'Request', 'fetch'];
  const files = ['index.html', 'assets/font-1a2b.woff2'];
  new Function(...names, code)(self, 'two', files, caches, URL, Request, vi.fn());
  await done;
  return { stored, loaded };
}

test('an update loads only what changed', async () => {
  const copy = { ok: true, from: 'version one' };
  expect(await install({ [ours]: { [font]: copy, [page]: copy } })).toEqual({
    stored: [[font, 'version one']],
    // The page has the same name in every version.
    loaded: ['reload ' + page],
  });
});

test('a first visit loads everything', async () => {
  expect(await install({})).toEqual(everything);
});

test('copies of other sites and failed copies are never used', async () => {
  const other = { 'other-site': { [font]: { ok: true, from: 'elsewhere' } } };
  expect(await install(other)).toEqual(everything);
  expect(await install({ [ours]: { [font]: { ok: false, from: 'an error' } } })).toEqual(
    everything,
  );
});

test('an asset that cannot be copied is loaded', async () => {
  const held = { [ours]: { [font]: { ok: true, from: 'version one' } } };
  expect(await install(held, true)).toEqual(everything);
});
