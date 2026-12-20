# 0004 Cache a complete production build for offline play

Accepted

## Context

Gradient Game runs under a GitHub Pages project path. Players should be
able to reopen it without a connection, including from an iPhone Home
Screen icon. Other sites on the same origin may also use browser caches.

## Decision

Keep one browser application. The production build writes a service worker
whose version covers its code, HTML, manifest, icons and all emitted assets.
The install step caches that complete set. Scope both the worker and cache
names to the game. Keep fonts on the same origin.

Prefer online navigation so an updated site is visible on the next visit.
If navigation fails, serve the cached game entry for the root or index page.
The browser retains the original URL so challenge links still work.
Match static files by their explicit build URLs. Never cache arbitrary
requests or game state. Continue using local storage for saves and scores.

## Consequences

The first visit requires a connection. After an update, the new worker waits
for existing tabs to close before deleting older game caches. Existing tabs
can finish their games. A failed install leaves the previous worker in place.
An installed app may have storage separate from the browser. Users can lose
offline access if the browser evicts cached files. No native build is needed.
