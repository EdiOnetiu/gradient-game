import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { watchClock } from './features/game/saved/clock';
import fixture from './features/game/engine/fixtures/daily.json';

// A made-up list, so that no test shows a real day. It starts on a Monday.
vi.mock('./features/game/daily.json', () => ({
  default: fixture.playable,
}));

// Without a site to ask, the first check settles on the device clock.
await new Promise<void>((resolve) => {
  const stop = watchClock(() => {
    resolve();
    stop();
  });
});

afterEach(cleanup);

// jsdom does not implement modal dialogs. Playwright covers native focus and Escape.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
