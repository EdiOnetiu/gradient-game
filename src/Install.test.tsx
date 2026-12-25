import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import Crash from './Crash';
import Install from './features/game/Install';
import { lastSaved } from './features/game/saved/saveFile';

beforeEach(() => localStorage.clear());
afterEach(() => {
  Reflect.deleteProperty(navigator, 'standalone');
  Reflect.deleteProperty(navigator, 'maxTouchPoints');
  vi.restoreAllMocks();
});
const apple = (standalone: boolean, maxTouchPoints = 5) => {
  Object.defineProperty(navigator, 'standalone', { value: standalone, configurable: true });
  Object.defineProperty(navigator, 'maxTouchPoints', { value: maxTouchPoints, configurable: true });
};

test('iPhone gets steps for the Home Screen until the tip is put away', () => {
  apple(false);
  const { unmount } = render(<Install tip />);
  expect(screen.getByText(/after seven days of use without a visit/)).toBeVisible();
  // The Home Screen has storage of its own, so progress has to move there by hand.
  expect(screen.getByText(/starts empty/)).toBeVisible();
  fireEvent.click(screen.getByText('Not now'));
  expect(screen.queryByRole('heading')).toBeNull();
  unmount();
  render(<Install tip />);
  expect(screen.queryByRole('heading')).toBeNull();
  // Settings keeps the steps.
  render(<Install />);
  fireEvent.click(screen.getByText('Add to Home Screen', { selector: 'summary' }));
  expect(screen.getByText(/starts empty/)).toBeInTheDocument();
});

test('nothing shows in the installed game or in Safari on a Mac', () => {
  apple(true);
  const { container, rerender } = render(<Install tip />);
  expect(container).toBeEmptyDOMElement();
  apple(false, 0);
  rerender(<Install />);
  expect(container).toBeEmptyDOMElement();
});

test('a browser that can install gets a button that works once', () => {
  const { container } = render(<Install tip />);
  render(<h1 tabIndex={-1}>Game</h1>);
  expect(container).toBeEmptyDOMElement();
  const prompt = vi.fn().mockResolvedValue(undefined);
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt });
  act(() => void window.dispatchEvent(event));
  expect(event.defaultPrevented).toBe(true);
  fireEvent.click(screen.getByText('Install'));
  expect(prompt).toHaveBeenCalledOnce();
  expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  expect(container).toBeEmptyDOMElement();
});

test('a crash offers to reload and to save the progress', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  URL.createObjectURL = vi.fn(() => 'blob:x');
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const Broken = () => {
    throw Error('broken');
  };
  localStorage.setItem('gradient-game.profile.v1', '{"name":"Mia"}');
  render(
    <Crash>
      <Broken />
    </Crash>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('Your saved progress is still');
  expect(screen.getByText('Reload')).toBeVisible();
  expect(lastSaved()).toBeNull();
  fireEvent.click(screen.getByText('Save progress to a file'));
  expect(click).toHaveBeenCalledOnce();
  expect(screen.getByText(/^File requested/)).toBeVisible();
  expect(lastSaved()).not.toBeNull();
});
