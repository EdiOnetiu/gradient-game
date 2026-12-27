import { StrictMode } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { fresh, attemptKey, boardTiles, find, begin, solves, solve } from './helpers';

beforeEach(fresh);

test('solving announces the final count, records each victory once and stays inspectable', () => {
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  const status = screen.getByRole('status');
  const { tiles, target } = begin('Classic');
  const colors = () => tiles.map((tile) => tile.style.backgroundColor);
  for (let attempt = 0; attempt < 2; attempt++) {
    const moves = solve(tiles, target);
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent(`Restored in ${moves} swaps`);
    expect(status).toHaveTextContent('Score: 1000 of 1000');
    expect(screen.getAllByText(/Restored in/)).toHaveLength(1);
    fireEvent.click(screen.getByRole('switch', { name: 'Show tile patterns', hidden: true }));
    expect(solves()).toHaveLength(attempt + 1);
    expect(solves()[attempt].patterns).toBe(attempt === 1);
    expect(screen.queryByText(/Total swaps:/)).not.toBeInTheDocument();
    for (const tile of tiles) expect(tile).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(tiles[1]!);
    fireEvent.click(tiles[2]!);
    expect(colors()).toEqual(target);
    expect(screen.queryByText('Shuffle Tiles')).not.toBeInTheDocument();
    if (attempt === 0) {
      fireEvent.click(find('Play again'));
      continue;
    }
    fireEvent.click(find('Back to start'));
    expect(status).toHaveTextContent('Back to the start screen.');
  }
});

test('one live region describes tile actions', () => {
  render(<App />);
  const status = screen.getByRole('status');
  fireEvent.click(find('Start Classic'));
  const tile = screen.getByRole('button', {
    name: /Row 1, column 2, red \d+, green \d+, blue \d+/,
  });
  fireEvent.click(tile);
  expect(status).toHaveTextContent('Selected row 1, column 2');
  fireEvent.click(tile);
  expect(status).toHaveTextContent('Selection cancelled');
  fireEvent.click(tile);
  fireEvent.click(screen.getByRole('button', { name: /Row 1, column 3/ }));
  expect(status).toHaveTextContent(/Swapped.*1 swap/);
  // One or two moves are quickly made again.
  fireEvent.click(screen.getByText('Restart'));
  expect(screen.queryByText('Confirm restart')).toBeNull();
  expect(status).toHaveTextContent('Restarted');
});

test('locked corners ignore clicks and a repeated click cancels selection', () => {
  render(<App />);
  const { tiles } = begin('Classic');
  fireEvent.click(tiles[1]!);
  for (const i of [0, 3, 12, 15]) {
    expect(tiles[i]).toHaveAccessibleName(/locked/);
    expect(tiles[i]).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(tiles[i]!);
    expect(tiles[1]).toHaveAttribute('aria-pressed', 'true');
  }
  fireEvent.click(tiles[1]!);
  expect(tiles[1]).toHaveAttribute('aria-pressed', 'false');
});

test('preview hides shuffle and ignores tile input', () => {
  render(<App />);
  const names = () => boardTiles().map((tile) => tile.getAttribute('aria-label'));
  const before = names();
  expect(screen.queryByText('Shuffle Tiles')).not.toBeInTheDocument();
  fireEvent.click(boardTiles()[1]!);
  fireEvent.click(boardTiles()[2]!);
  expect(names()).toEqual(before);
});

test('Undo returns to the opening and Restart restores the latest opening', async () => {
  const user = userEvent.setup();
  render(<App />);
  const { tiles } = begin('Zen');
  const colors = () => tiles.map((tile) => tile.style.backgroundColor);
  const click = (name: string) => user.click(screen.getByText(name));
  await user.click(tiles[1]!);
  await click('Shuffle Tiles');
  const opening = colors();
  const undo = screen.getByText('Undo');
  expect(undo).toBeDisabled();
  await user.click(tiles[1]!);
  await user.click(tiles[2]!);
  await click('Undo');
  expect(colors()).toEqual(opening);
  expect(undo).toBeDisabled();
  expect(screen.getByRole('status')).toHaveTextContent('Undone');
  expect(tiles[1]).toHaveFocus();
  await click('Restart');
  expect(screen.getByRole('status')).toHaveTextContent('Restarted');
  for (const tile of [2, 5, 1, 2, 5, 6, 4]) await user.click(tiles[tile]!);
  const swapped = colors();
  await click('More');
  await click('Restart');
  expect(screen.getByText('Cancel')).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(screen.getByText('Restart')).toHaveFocus();
  expect(colors()).toEqual(swapped);
  expect(tiles[4]).toHaveAttribute('aria-pressed', 'true');
  expect(undo).toBeEnabled();
  await click('Restart');
  await click('Confirm restart');
  expect(colors()).toEqual(opening);
  expect(tiles[4]).toHaveAttribute('aria-pressed', 'false');
  expect(undo).toBeDisabled();
});

test('development numbers follow tiles through swaps and Undo', () => {
  // On Sundays the preview hides them.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-26T12:00Z') });
  history.replaceState(null, '', '?dev=1');
  const random = vi.spyOn(Math, 'random').mockReturnValue(0);
  try {
    render(<App />);
    fireEvent.click(screen.getByLabelText('6×6 Hard'));
    const row = () =>
      screen
        .getAllByRole('gridcell')
        .slice(0, 6)
        .map((cell) => Number(cell.textContent));
    expect(row()).toEqual([1, 2, 3, 4, 5, 6]);
    fireEvent.click(find('Start Zen'));
    expect(row()).toEqual([1, 32, 24, 26, 28, 6]);
    expect(screen.getByText('Seed: v3-6x6-71eb726bbcff538b39254bb6-c-0')).toBeVisible();
    fireEvent.click(screen.getByText('32'));
    fireEvent.click(screen.getByText('24'));
    expect(row()).toEqual([1, 24, 32, 26, 28, 6]);
    fireEvent.click(screen.getByText('Undo'));
    expect(row()).toEqual([1, 32, 24, 26, 28, 6]);
    fireEvent.click(screen.getByText('Restart'));
    expect(screen.getByText('Seed: v3-6x6-71eb726bbcff538b39254bb6-c-0')).toBeVisible();
    random.mockReturnValue(0.5);
    fireEvent.click(screen.getByText('Shuffle Tiles'));
    expect(screen.getByText('Seed: v3-6x6-71eb726bbcff538b39254bb6-c-2147483648')).toBeVisible();
    fireEvent.click(find('Back to start'));
    expect(screen.queryByText(/^Seed:/)).toBeNull();
  } finally {
    vi.useRealTimers();
    random.mockRestore();
    history.replaceState(null, '', '/');
  }
});

test('the warning stays while a game of another mode is unsaved', () => {
  const click = (label: string | RegExp) => fireEvent.click(find(label));
  render(<App />);
  begin('Daily');
  const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error('full');
  });
  try {
    fireEvent.click(boardTiles()[1]!);
    fireEvent.click(boardTiles()[2]!);
  } finally {
    full.mockRestore();
  }
  const alert = () => screen.queryByRole('alert');
  expect(alert()).toHaveTextContent('save your progress');
  const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error('full');
  });
  click('Back to start');
  blocked.mockRestore();
  click('Start Zen');
  expect(alert()).toBeVisible();
  click('Back to start');
  expect(alert()).toBeVisible();
  click(/Continue Daily/);
  expect(screen.getByText('Total swaps: 1')).toBeVisible();
  expect(alert()).toBeNull();
});

test('Restart names a game from another tab beside the moves on screen', () => {
  render(<App />);
  begin('Classic');
  fireEvent.click(boardTiles()[1]!);
  fireEvent.click(boardTiles()[2]!);
  const id = 'v3-4x4-35236fda346627c1c9ffd572-c-42';
  const other = { id, history: [[1, 2]], hints: 0, undos: 0, activeHint: false };
  localStorage.setItem(attemptKey('Classic'), JSON.stringify(other));
  fireEvent.click(screen.getByText('Restart'));
  expect(screen.getByRole('dialog')).toHaveTextContent(
    'lose 1 swap. Restart this puzzle? This also replaces a game saved in another tab.',
  );
});

test('Redo repeats undone swaps until a new swap, and locked tiles only shake', () => {
  render(<App />);
  const { tiles } = begin('Classic');
  const colors = () => tiles.map((tile) => tile.style.backgroundColor);
  const click = (name: string) => fireEvent.click(screen.getByText(name));
  const opening = colors();
  expect(screen.getByText('Redo')).toBeDisabled();
  for (const tile of [1, 2, 4, 5]) fireEvent.click(tiles[tile]!);
  const swapped = colors();
  click('Undo');
  click('Undo');
  expect(colors()).toEqual(opening);
  click('Redo');
  click('Redo');
  expect(colors()).toEqual(swapped);
  expect(screen.getByText('Total swaps: 2')).toBeInTheDocument();
  expect(screen.getByText('Redo')).toBeDisabled();
  click('Undo');
  for (const tile of [6, 7]) fireEvent.click(tiles[tile]!);
  expect(screen.getByText('Redo')).toBeDisabled();
  fireEvent.click(tiles[0]!);
  expect(tiles[0]).toHaveAttribute('data-shake');
  expect(tiles[0]).toHaveAttribute('aria-pressed', 'false');
});

test('the screen stays on during a game and may turn off after it', async () => {
  const release = vi.fn().mockResolvedValue(undefined);
  const request = vi.fn().mockResolvedValue({ release });
  const mock = Object.create(navigator);
  Object.defineProperty(mock, 'wakeLock', { value: { request } });
  vi.stubGlobal('navigator', mock);
  try {
    render(<App />);
    expect(request).not.toHaveBeenCalled();
    begin('Classic');
    await act(async () => {});
    expect(request).toHaveBeenCalled();
    fireEvent.click(screen.getByText('Back to start'));
    await act(async () => {});
    expect(release).toHaveBeenCalledTimes(request.mock.calls.length);
  } finally {
    vi.unstubAllGlobals();
  }
});

test('a win announces only colors that were stored', () => {
  const save = Storage.prototype.setItem;
  const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (name, value) {
    if (name.startsWith('gradient-game.solve')) throw Error('full');
    save.call(localStorage, name, value);
  });
  render(<App />);
  const { tiles, target } = begin('Classic');
  solve(tiles, target);
  expect(screen.getByRole('alert')).toHaveTextContent('couldn’t save your progress');
  expect(screen.queryByText(/new colors/)).toBeNull();
  full.mockRestore();
  fireEvent.click(find('Play again'));
  solve(boardTiles(), target);
  expect(screen.getByText('4 new colors')).toBeVisible();
  fireEvent.click(find('Play again'));
  solve(boardTiles(), target);
  expect(screen.queryByText(/new colors/)).toBeNull();
});
