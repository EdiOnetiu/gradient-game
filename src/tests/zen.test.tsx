import { beforeEach, expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import App from '../App';
import { loadAttempts } from '../features/game/saved/attempts';
import { exportProgress, readProgress } from '../features/game/saved/saveFile';
import { fresh, boardTiles, find, begin, solve } from './helpers';

beforeEach(fresh);

test('Zen leaves counters out of actions and victory', () => {
  render(<App />);
  // Help explains scores, so leave the sheets out.
  const text = () => {
    const copy = screen.getByRole('main').cloneNode(true) as HTMLElement;
    copy.querySelectorAll('dialog').forEach((sheet) => sheet.remove());
    return copy.textContent;
  };
  const click = (label: string) => fireEvent.click(find(label));
  const { tiles, target } = begin('Zen');
  const opening = tiles.map((t) => t.style.backgroundColor);
  click('Hint');
  fireEvent.click(tiles[1]!);
  fireEvent.click(tiles[2]!);
  expect(text()).not.toMatch(/\d+ swaps?|total swaps|score|minimum|points/i);
  click('Undo');
  expect(screen.getByRole('status')).toHaveTextContent(/^Undone\.$/);
  solve(tiles, target);
  expect(screen.getByRole('status')).toHaveTextContent(/^Solved! .*4×4$/);
  click('New gradient');
  expect(tiles.map((t) => t.style.backgroundColor)).not.toEqual(opening);
  expect(screen.getByText(/^Take your time/)).toBeVisible();
  expect(text()).not.toMatch(/\d+ swaps?|total swaps|score|minimum|points/i);
});

test('native sharing respects cancellation and falls back to copying an unscored Zen result', async () => {
  const share = vi
    .fn()
    .mockRejectedValueOnce(new DOMException('cancel', 'AbortError'))
    .mockRejectedValueOnce(Error('unavailable'));
  const writeText = vi.fn().mockResolvedValue(undefined);
  const previous = navigator;
  const mock = Object.create(previous);
  Object.defineProperties(mock, { share: { value: share }, clipboard: { value: { writeText } } });
  vi.stubGlobal('navigator', mock);
  try {
    render(<App />);
    const { tiles, target } = begin('Zen');
    fireEvent.click(screen.getByText('Share puzzle'));
    await Promise.resolve();
    expect(writeText).not.toHaveBeenCalled();
    solve(tiles, target);
    fireEvent.click(screen.getByText('Share result'));
    await screen.findByText('Result copied.', { selector: 'button' });
    expect(writeText.mock.calls[0]?.[0]).toMatch(
      /Zen .*Solved!.*\n.*puzzle=v3-4x4-[0-9a-f]{24}-c-\d+(&swaps=[\w-]+)?$/,
    );
    expect(writeText.mock.calls[0]?.[0]).not.toMatch(/moves|hints|undos|score/i);
  } finally {
    vi.unstubAllGlobals();
  }
});

test('a mood of Zen colors the next games until it is cleared', () => {
  const { unmount } = render(<App />);
  const mood = (name: string) => screen.getByRole('button', { name });
  const pressed = () => screen.queryAllByRole('button', { pressed: true }).length;
  expect(pressed()).toBe(0);
  fireEvent.click(mood('Soft'));
  fireEvent.click(mood('Warm'));
  unmount();
  render(<App />);
  expect(mood('Warm')).toHaveAttribute('aria-pressed', 'true');
  expect(pressed()).toBe(1);
  begin('Zen');
  const corners = loadAttempts().Zen!.puzzle.id.split('-')[2]!.match(/.{6}/g)!;
  const red = corners.filter(
    (hex) => parseInt(hex.slice(0, 2), 16) > parseInt(hex.slice(2, 4), 16),
  );
  expect(red.length).toBeGreaterThan(2);
  fireEvent.click(find('Back to start'));
  fireEvent.click(mood('Warm'));
  expect(pressed()).toBe(0);
  expect(localStorage.getItem('gradient-game.mood.v1')).toBeNull();
});

test('a mood that is gone chooses nothing, and its file stays valid', () => {
  localStorage.setItem('gradient-game.mood.v1', '"night"');
  render(<App />);
  expect(screen.queryAllByRole('button', { pressed: true })).toHaveLength(0);
  expect(readProgress(exportProgress()!)).toEqual({ 'gradient-game.mood.v1': 'night' });
});

test('Any starts Zen in a random size, also after a win', () => {
  const random = vi.spyOn(Math, 'random').mockReturnValue(0);
  try {
    render(<App />);
    fireEvent.click(screen.getByRole('radio', { name: /^Any Random/ }));
    expect(localStorage.getItem('gradient-game.size.v3')).toBe('"any"');
    const { tiles, target } = begin('Zen');
    expect(tiles).toHaveLength(16);
    solve(tiles, target);
    // The third of five sizes.
    random.mockReturnValue(2 / 2 ** 32);
    fireEvent.click(find('New gradient'));
    expect(boardTiles()).toHaveLength(25);
  } finally {
    random.mockRestore();
  }
});
