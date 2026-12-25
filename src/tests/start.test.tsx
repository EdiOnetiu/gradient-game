import { beforeEach, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { hintFor } from '../features/game/engine/classic';
import { beginAttempt, gameReducer } from '../features/game/engine/game';
import { chapters } from '../features/game/levels/levels';
import { syncProgress } from '../features/game/saved/progress';
import { fresh, attemptKey, boardTiles, find, begin, solves, solve } from './helpers';

beforeEach(fresh);

test('start, swap two movable tiles, and leave without losing the game', async () => {
  const user = userEvent.setup();
  render(<App />);
  const { tiles, target } = begin('Classic');
  const colors = () => tiles.map((tile) => tile.style.backgroundColor);
  expect(tiles).toHaveLength(16);
  expect(target[0]).toBe('rgb(109, 55, 178)');
  expect(target[3]).toBe('rgb(249, 103, 154)');
  expect(target[15]).toBe('rgb(250, 244, 216)');
  const shuffled = colors();
  expect([...shuffled].sort()).toEqual([...target].sort());
  for (const i of [0, 3, 12, 15]) expect(shuffled[i]).toBe(target[i]);
  await user.click(tiles[0]!);
  await user.click(tiles[1]!);
  await user.click(tiles[2]!);
  expect(colors().slice(1, 3)).toEqual([shuffled[2], shuffled[1]]);
  expect(screen.getByText('Total swaps: 1')).toBeInTheDocument();
  await user.click(find('Back to start'));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(find('Continue Classic level 1')).toHaveFocus();
});

test('each mode keeps its own game on its card, in the order Daily, Classic, Zen', () => {
  const click = (label: string | RegExp) => fireEvent.click(find(label));
  const moves = () => screen.queryByText('Total swaps: 1');
  history.replaceState(null, '', '?puzzle=v3-4x6-1f3f9a8a5ae018b0c8becfff-c-107');
  try {
    render(<App />);
    expect(screen.queryByRole('button', { name: 'Start Classic' })).toBeNull();
    click(/Play shared puzzle/);
    const swap = () => {
      fireEvent.click(boardTiles()[1]!);
      fireEvent.click(boardTiles()[2]!);
    };
    const leave = () => click('Back to start');
    swap();
    leave();
    for (const mode of ['Daily', 'Classic', 'Zen']) {
      // Nothing in this mode is lost, so nothing is asked.
      begin(mode);
      expect(screen.queryByRole('dialog')).toBeNull();
      swap();
      leave();
      expect(find(new RegExp('Continue ' + mode)).closest('button')).toHaveFocus();
    }
    const cards = screen.getAllByRole('heading', { level: 2 }).map((node) => node.textContent);
    expect(cards.filter((name) => !/actions|Settings|How/.test(name!))).toEqual([
      'Daily',
      'Classic',
      'Zen',
      'Shared puzzle',
    ]);
    cleanup();
    render(<App />);
    for (const mode of ['Daily', 'Classic', 'shared puzzle']) {
      click(new RegExp('Continue ' + mode));
      expect(moves()).toBeVisible();
      leave();
    }
    // Only the mode with moves to lose asks, and only that game is replaced.
    click('Start new Zen');
    expect(screen.getByRole('dialog')).toHaveTextContent('Replace your saved Zen game?');
    click('Confirm start');
    expect(screen.getByText('Undo')).toBeDisabled();
    leave();
    click('Start new Zen');
    expect(screen.queryByRole('dialog')).toBeNull();
    leave();
    expect(screen.getAllByText(/^Continue/)).toHaveLength(4);
  } finally {
    history.replaceState(null, '', '/');
  }
});

test.each(['solve', 'Play again', 'Next level', 'Back to start', 'Restart'])(
  '%s keeps a game that another tab saved in the same mode',
  (action) => {
    const id = 'v3-4x4-35236fda346627c1c9ffd572-c-42';
    const other = JSON.stringify({ id, history: [[1, 2]], hints: 0, undos: 0, activeHint: false });
    const saved = () => localStorage.getItem(attemptKey('Classic'));
    render(<App />);
    const { tiles, target } = begin('Classic');
    if (action === 'Back to start' || action === 'Restart') {
      localStorage.setItem(attemptKey('Classic'), other);
    } else {
      const match = () => localStorage.setItem(attemptKey('Classic'), other);
      // The other tab saves right before the winning swap.
      for (let last = false; !last;) {
        const wrong = tiles.filter((tile, i) => tile.style.backgroundColor !== target[i]);
        last = wrong.length === 2;
        const color = target[tiles.indexOf(wrong[0]!)];
        const partner = tiles.find((tile) => tile.style.backgroundColor === color)!;
        fireEvent.click(wrong[0]!);
        if (last) match();
        fireEvent.click(partner);
      }
      expect(saved()).toBe(other);
    }
    if (action !== 'solve') fireEvent.click(find(action));
    if (action !== 'solve' && action !== 'Back to start') {
      expect(screen.getByRole('dialog')).toHaveTextContent('Replace your saved Classic game?');
      fireEvent.click(screen.getByText('Cancel'));
    }
    expect(saved()).toBe(other);
    if (action === 'Back to start') expect(find(/Continue Classic/)).toBeVisible();
  },
);

test('the cards follow a game saved or finished in another tab', () => {
  render(<App />);
  const key = attemptKey('Zen');
  const report = () => fireEvent(window, new StorageEvent('storage', { key }));
  const id = 'v3-5x5-35236fda346627c1c9ffd572-c-42';
  const entry = { id, history: [[1, 2]], hints: 0, undos: 0, activeHint: false };
  localStorage.setItem(key, JSON.stringify(entry));
  report();
  expect(find('Continue Zen 5×5')).toBeVisible();
  localStorage.removeItem(key);
  report();
  expect(screen.queryByRole('button', { name: /Continue Zen/ })).toBeNull();
});

test('the Me screen keeps the game and moves the focus, with Back and the title', async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);
  const tiles = () =>
    Array.from(container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button'));
  // The name holds position, color, lock and hint.
  const shown = () =>
    tiles().map((tile) => [tile.getAttribute('aria-label'), tile.getAttribute('aria-pressed')]);
  const { target } = begin('Classic');
  for (const tile of [1, 2, 4, 6, 7, 8]) await user.click(tiles()[tile]!);
  await user.click(screen.getByText('Hint'));
  await user.click(tiles()[5]!);
  const before = shown();
  expect(container.querySelectorAll('[data-hinted=true]')).toHaveLength(2);
  expect(tiles()[5]).toHaveAttribute('aria-pressed', 'true');

  await user.click(screen.getByRole('link', { name: 'Me' }));
  expect(await screen.findByRole('heading', { name: 'Me' })).toHaveFocus();
  expect(screen.getByRole('heading', { name: 'Gallery' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Me' })).toHaveAttribute('aria-current', 'page');
  expect(tiles()).toHaveLength(0);
  act(() => history.back());
  await screen.findByText('Total swaps: 3');
  // Leaving answers an open question with no.
  await user.click(screen.getByText('Restart'));
  expect(screen.getByText('Confirm restart')).toBeInTheDocument();
  act(() => history.forward());
  await screen.findByRole('heading', { name: 'Me' });
  act(() => history.back());
  await screen.findByText('Total swaps: 3');
  expect(screen.queryByText('Confirm restart')).toBeNull();
  expect(shown()).toEqual(before);
  expect(tiles()).toContain(document.activeElement);
  await user.click(screen.getByText('Undo'));
  expect(screen.getByText('Total swaps: 2')).toBeInTheDocument();

  // A victory is recorded once, however often its screen comes back.
  solve(tiles(), target);
  await user.click(screen.getByRole('link', { name: 'Me' }));
  await screen.findByRole('heading', { name: 'Me' });
  act(() => history.back());
  expect(await screen.findByText(/^Restored in/)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Gradient Game' })).toHaveFocus();
  expect(solves()).toHaveLength(1);
});

test('after a Daily the main button follows a level that another tab finishes', () => {
  vi.useFakeTimers({ now: new Date('2026-12-23T12:00Z') });
  try {
    render(<App />);
    const [first, second] = chapters[0]!.levels;
    let game = beginAttempt('Classic', first!.puzzle);
    const swapOne = () => {
      const [from, position] = hintFor(game.board)!;
      game = gameReducer(game, { type: 'drag', from, position });
    };
    swapOne();
    syncProgress(game, false, () => {});
    const { tiles, target } = begin('Daily');
    fireEvent(window, new PageTransitionEvent('pageshow', { persisted: true }));
    solve(tiles, target);
    expect(find(`Classic · Level ${first!.number}`)).toBeVisible();
    while (game.phase === 'playing') swapOne();
    syncProgress(game, false, () => {});
    fireEvent(window, new PageTransitionEvent('pageshow', { persisted: true }));
    fireEvent.click(find(`Classic · Level ${second!.number}`));
    expect(screen.getByRole('heading', { name: second!.name })).toBeVisible();
  } finally {
    vi.useRealTimers();
  }
});

test('the profile is optional, keeps a short name and takes its picture from a solve', () => {
  render(<App />);
  const go = (hash: string) => {
    location.hash = hash;
    fireEvent(window, new HashChangeEvent('hashchange'));
  };
  go('#me');
  expect(screen.getByRole('heading', { name: 'Me' })).toBeVisible();
  expect(screen.queryByText(/Playing since/)).toBeNull();
  go('#');
  const { tiles, target } = begin('Classic');
  solve(tiles, target);
  fireEvent.click(find('Back to start'));
  const { at } = solves()[0]!;
  go('#me');
  const month = new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'long' });
  expect(screen.getByText('Playing since ' + month)).toBeVisible();
  fireEvent.click(find('Edit profile'));
  const input = screen.getByLabelText('Nickname');
  fireEvent.change(input, { target: { value: '🎨'.repeat(25) } });
  expect(input).toHaveValue('🎨'.repeat(20));
  expect(screen.getByRole('heading', { name: '🎨'.repeat(20) })).toBeVisible();
  const id = solves()[0]!.id;
  go('#me/' + id);
  fireEvent.click(find('Use as my picture'));
  const saved = () => JSON.parse(localStorage.getItem('gradient-game.profile.v1')!);
  expect(saved()).toEqual({ name: '🎨'.repeat(20), corners: id.split('-')[2] });
  go('#me');
  fireEvent.click(find('Use the first picture'));
  fireEvent.change(input, { target: { value: ' ' } });
  expect(saved()).toBeNull();
  expect(screen.getByRole('heading', { name: 'Me' })).toBeVisible();
  go('#');
});

test('a new player restores one tiny gradient first, and only once', () => {
  localStorage.clear();
  vi.useFakeTimers();
  try {
    const { unmount } = render(<App />);
    const tiles = boardTiles();
    expect(tiles).toHaveLength(9);
    expect(screen.queryByText('Start Zen')).toBeNull();
    // A wrong swap may be taken back like any other.
    for (const tile of [3, 5, 5, 3, 1, 4]) fireEvent.click(tiles[tile]!);
    expect(screen.getByText('That is the whole game.')).toBeVisible();
    act(() => vi.advanceTimersByTime(1100));
    expect(find('Start Daily')).toHaveFocus();
    unmount();
    render(<App />);
    expect(find('Start Daily')).toBeVisible();
  } finally {
    vi.useRealTimers();
  }
});

test('the first gradient stays away from anyone who already plays', () => {
  localStorage.clear();
  location.hash = '#classic';
  try {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /^Early Haze/ }));
    const tiles = boardTiles();
    fireEvent.click(tiles[1]!);
    fireEvent.click(tiles[2]!);
    fireEvent.click(screen.getByText('Back to start'));
    expect(find('Start Daily')).toBeVisible();
  } finally {
    history.replaceState(null, '', '/');
  }
});

test('the first gradient does not come back when nothing can be stored', () => {
  localStorage.clear();
  const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error('full');
  });
  try {
    render(<App />);
    expect(find('Start Daily')).toBeVisible();
  } finally {
    full.mockRestore();
  }
});
