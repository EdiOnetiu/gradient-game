/* global self, version, files, caches, URL, Request, fetch */
const scope = self.registration.scope;
const prefix = 'gradient-game:' + scope + ':';
const name = prefix + version;
const urls = files.map((file) => new URL(file, scope).href);
const home = new URL('index.html', scope).href;

// Copies an asset from an earlier version of the game. Other sites on this origin have caches too.
async function reuse(cache, url) {
  if (!url.startsWith(scope + 'assets/')) return false;
  try {
    for (const key of await caches.keys()) {
      const kept = key.startsWith(prefix) && (await caches.match(url, { cacheName: key }));
      if (kept && kept.ok) {
        await cache.put(url, kept);
        return true;
      }
    }
  } catch {
    // Loaded again instead.
  }
  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name);
      const missing = [];
      for (const url of urls) {
        // The name of an asset changes with its content, so the last version's copy will do.
        if (!(await reuse(cache, url))) missing.push(new Request(url, { cache: 'reload' }));
      }
      await cache.addAll(missing);
    })(),
  );
});

// Let existing games finish on their current build before retiring its cache.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== name) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  if (request.mode === 'navigate' && (url.href === scope || url.href === home)) {
    event.respondWith(
      // Asks the server each time, because the browser would keep the last page for some minutes.
      fetch(request, { cache: 'no-cache' }).catch(async () => {
        const page = await caches.match(home, { cacheName: name });
        if (!page) throw new Error('Offline page unavailable');
        return page;
      }),
    );
  } else if (urls.includes(request.url)) {
    event.respondWith(
      caches
        .match(request.url, { cacheName: name })
        .catch(() => undefined)
        .then((hit) => hit || fetch(request)),
    );
  }
});
