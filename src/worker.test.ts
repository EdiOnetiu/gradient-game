import { expect, test, vi } from 'vitest';
import code from '../scripts/worker.js?raw';

const scope = 'https://example.com/game/';
const font = scope + 'assets/font-1a2b.woff2';
const page = scope + 'index.html';

// Runs the worker with a cache of the last version that holds these addresses.
function install(kept: string[]) {
  const stored = new Map<string, string>();
  const loaded: string[] = [];
  const cache = {
    put: async (url: string, copy: string) => void stored.set(url, copy),
    addAll: async (requests: { url: string; cache: string }[]) => {
      for (const { url, cache } of requests) loaded.push(cache + ' ' + url);
    },
  };
  const caches = {
    open: async () => cache,
    match: async (url: string) => (kept.includes(url) ? 'copy of ' + url : undefined),
  };
  let done: Promise<unknown> = Promise.resolve();
  const self = {
    registration: { scope },
    addEventListener(name: string, run: (event: object) => void) {
      if (name === 'install') run({ waitUntil: (work: Promise<unknown>) => (done = work) });
    },
  };
  class Request {
    constructor(
      readonly url: string,
      options: { cache: string },
    ) {
      this.cache = options.cache;
    }
    cache: string;
  }
  const names = ['self', 'version', 'files', 'caches', 'URL', 'Request', 'fetch'];
  const files = ['index.html', 'assets/font-1a2b.woff2'];
  new Function(...names, code)(self, 'two', files, caches, URL, Request, vi.fn());
  return done.then(() => ({ stored: [...stored], loaded }));
}

test('an update loads only what changed', async () => {
  expect(await install([font, page])).toEqual({
    stored: [[font, 'copy of ' + font]],
    // The page has the same name in every version.
    loaded: ['reload ' + page],
  });
});

test('a first visit loads everything', async () => {
  expect(await install([])).toEqual({ stored: [], loaded: ['reload ' + page, 'reload ' + font] });
});
