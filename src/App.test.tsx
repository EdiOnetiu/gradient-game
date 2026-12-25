import { StrictMode } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { dailyOn, firstDay } from './features/game/daily';
import { hintFor } from './features/game/engine/classic';
import { beginAttempt, gameReducer } from './features/game/engine/game';
import { parsePuzzle } from './features/game/engine/puzzleId';
import { loadAttempts } from './features/game/saved/attempts';
import { chapters } from './features/game/levels/levels';
import { clearAttempt } from './features/game/saved/attempts';
import { exportProgress, readProgress } from './features/game/saved/saveFile';
import { syncProgress } from './features/game/saved/progress';

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('gradient-game.intro.v1', 'true');
  // Games that could not be saved stay in memory.
  for (const mode of ['Daily', 'Classic', 'Zen', 'Shared'] as const) clearAttempt(mode);
});

const attemptKey = (mode: string) => 'gradient-game.attempt.v3.' + mode;
const boardTiles = () =>
  screen.getAllByRole('gridcell').map((cell) => cell.querySelector('button')!);
const rgb = (colors: readonly (readonly number[])[]) =>
  colors.map((color) => 'rgb(' + color.join(', ') + ')');

// Names of buttons say more than their text on the start screen.
const find = (label: string | RegExp) =>
  screen.queryByRole('button', { name: label }) ?? screen.getByText(label);

// Starts a mode from its card. The solved colors come from the saved puzzle.
function begin(mode: string) {
  fireEvent.click(find('Start ' + mode));
  const { id } = JSON.parse(localStorage.getItem(attemptKey(mode))!);
  return { tiles: boardTiles(), target: rgb(parsePuzzle(id)!.colors) };
}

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

test('leaving keeps the moves on screen when another tab replaced or removed the save', () => {
  const key = attemptKey('Classic');
  const id = 'v3-4x4-35236fda346627c1c9ffd572-c-42';
  const other = JSON.stringify({ id, history: [[1, 2]], hints: 0, undos: 0, activeHint: false });
  const click = (label: string) => fireEvent.click(find(label));
  render(<App />);
  begin('Classic');
  // Without moves there is nothing to keep, so the other game stays.
  localStorage.setItem(key, other);
  click('Back to start');
  expect(localStorage.getItem(key)).toBe(other);
  localStorage.removeItem(key);
  cleanup();
  render(<App />);
  begin('Classic');
  fireEvent.click(boardTiles()[1]!);
  fireEvent.click(boardTiles()[2]!);
  const own = localStorage.getItem(key);
  localStorage.setItem(key, other);
  click('Back to start');
  expect(screen.getByRole('dialog')).toHaveTextContent('Another tab saved a different game.');
  click('Cancel');
  expect(localStorage.getItem(key)).toBe(other);
  localStorage.removeItem(key);
  click('Back to start');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(localStorage.getItem(key)).toBe(own);
  expect(find('Continue Classic level 1')).toBeVisible();
});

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

let unfinished = '';
const solves = () =>
  Object.keys(localStorage)
    .filter((key) => key.startsWith('gradient-game.solve.v1.'))
    .map((key) => JSON.parse(localStorage.getItem(key)!))
    .sort((a, b) => a.at - b.at);

function solve(tiles: HTMLButtonElement[], target: string[]) {
  let moves = 0;
  for (const [index, tile] of tiles.entries()) {
    const color = target[index];
    if (tile.style.backgroundColor === color) continue;
    const match = tiles.find((candidate) => candidate.style.backgroundColor === color);
    if (!match) throw new Error('Shuffle lost a color');
    fireEvent.click(tile);
    fireEvent.click(match);
    moves++;
  }
  return moves;
}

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

test('the gallery starts with an invitation and opens each solve with its numbers', () => {
  const id = 'v3-4x4-35236fda346627c1c9ffd572-c-42';
  const other = id.replace('42', '43');
  const record = (mode: 'Classic' | 'Zen', puzzle: string) => {
    let game = beginAttempt(mode, parsePuzzle(puzzle)!);
    while (game.phase === 'playing') {
      const [from, position] = hintFor(game.board)!;
      game = gameReducer(game, { type: 'drag', from, position });
    }
    syncProgress(game, false, () => {});
    return game.history.length;
  };
  const open = (hash: string) => {
    cleanup();
    location.hash = hash;
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  };
  try {
    open('#me');
    // Every part keeps its place before it has anything.
    for (const text of [
      /^Every gradient you restore/,
      /^Gradients you add/,
      /^They come/,
      /^Your numbers/,
    ])
      expect(screen.getByText(text)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Play your first one' })).toHaveAttribute('href', '#');
    const moves = record('Classic', id);
    record('Zen', other);
    open('#me/' + id);
    expect(screen.queryByText('Afterglow')).toBeNull();
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(/Classic · .* · 4×4/);
    expect(dialog).toHaveTextContent(`Score: 1000 of 1000. ${moves} swaps · 0 hints.`);
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Fingerprint' }));
    expect(within(dialog).getByRole('region', { name: 'Your fingerprint' })).toHaveTextContent(
      `${moves} swaps`,
    );
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Gradient' }));
    expect(within(dialog).queryByRole('region', { name: 'Your fingerprint' })).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add to favorites' }));
    expect(within(dialog).getByRole('button', { name: 'Remove from favorites' })).toBeVisible();
    const favorites = () => within(screen.getByRole('region', { name: 'Favorites' }));
    expect(favorites().getAllByRole('link')).toHaveLength(1);
    // Another tab removes and adds it again.
    const key = Object.keys(localStorage).find((name) => name.includes('favorite.v1'))!;
    for (const [value, count] of [
      [null, 0],
      ['true', 1],
    ] as const) {
      if (value) localStorage.setItem(key, value);
      else localStorage.removeItem(key);
      fireEvent(window, new StorageEvent('storage', { key }));
      expect(favorites().queryAllByRole('link')).toHaveLength(count);
    }
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove from favorites' }));
    expect(favorites().queryByRole('link')).toBeNull();
    expect(favorites().getByText('Gradients you add to favorites')).toBeVisible();
    // Zen keeps no numbers.
    open('#me/' + other);
    expect(screen.getByRole('dialog')).not.toHaveTextContent(/swaps|hints|Score/);
    // An unknown piece shows the gallery alone.
    open('#me/' + id.replace('42', '44'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      within(screen.getByRole('region', { name: 'Gallery' })).getAllByRole('listitem'),
    ).toHaveLength(2);
  } finally {
    history.replaceState(null, '', '/');
  }
});

test('development numbers follow tiles through swaps and Undo', () => {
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
    random.mockRestore();
    history.replaceState(null, '', '/');
  }
});

test('Classic offers a suggested swap and charges two moves for it', () => {
  const random = vi.spyOn(Math, 'random').mockReturnValue(0);
  try {
    render(<App />);
    const { tiles, target } = begin('Classic');
    fireEvent.click(screen.getByText('Hint'));
    expect(tiles[1]).toHaveFocus();
    expect(screen.getAllByRole('button', { name: /hinted/ })).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent(
      'row 1, column 2 with row 2, column 2. The first tile is lighter than the rest of its row.',
    );
    expect(screen.getByText('Hint')).toBeDisabled();
    const moves = solve(tiles, target);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Score: ' + Math.round((1000 * moves) / (moves + 2)) + ' of 1000',
    );
  } finally {
    random.mockRestore();
  }
});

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

test('Daily preview rolls over at midnight without a reload', () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date('2026-12-31T23:59:59Z'));
    render(<App />);
    const { tiles, target } = begin('Daily');
    solve(tiles, target);
    fireEvent.click(find('Back to start'));
    expect(screen.getByText('Completed today')).toBeVisible();
    expect(screen.getByText('December')).toHaveAttribute('datetime', '2026-12-31');
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.queryByText('Completed today')).toBeNull();
    expect(find('Start Daily')).toBeVisible();
    expect(screen.getByText('January')).toHaveAttribute('datetime', '2027-01-01');
  } finally {
    vi.useRealTimers();
  }
});

test('Daily starts by date and keeps its date through a midnight restart', () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date('2026-12-31T23:59:59Z'));
    render(<App />);
    const click = (label: string) => fireEvent.click(find(label));
    const { tiles, target } = begin('Daily');
    const colors = () => boardTiles().map((t) => t.style.backgroundColor);
    expect(screen.queryByText('Shuffle Tiles')).toBeNull();
    const opening = colors();
    vi.setSystemTime(new Date('2027-01-01T00:00:00Z'));
    click('Restart');
    expect(colors()).toEqual(opening);
    expect(screen.getByText('31 December 2026')).toBeVisible();
    solve(tiles, target);
    expect(screen.getByRole('status')).toHaveTextContent('Score: 1000 of 1000');
    click('Back to start');
    click('Start Daily');
    expect(colors()).not.toEqual(opening);
    expect(screen.getByText('1 January 2027')).toBeVisible();
    // The restart began a new attempt after the day had ended.
    expect(solves()).toMatchObject([{ day: '2026-12-31', late: true }]);
  } finally {
    vi.useRealTimers();
  }
});

test('a Daily link opened before midnight and played after it is late', () => {
  vi.useFakeTimers();
  history.replaceState(null, '', '?daily=2026-12-31');
  try {
    vi.setSystemTime(new Date('2026-12-31T23:59:59Z'));
    render(<App />);
    vi.setSystemTime(new Date('2027-01-01T00:00:00Z'));
    fireEvent.click(screen.getByText(/Play shared Daily/));
    const saved = JSON.parse(localStorage.getItem(attemptKey('Daily'))!);
    expect(saved).toMatchObject({ day: '2026-12-31', late: true });
  } finally {
    history.replaceState(null, '', '/');
    vi.useRealTimers();
  }
});

test('the name of a Daily appears only once it is solved', () => {
  vi.useFakeTimers({ now: new Date('2026-12-19T12:00Z') });
  try {
    const { unmount } = render(<App />);
    const click = (label: string) => fireEvent.click(find(label));
    const everything = () => document.title + document.documentElement.outerHTML;
    const number = (Date.parse('2026-12-19') - Date.parse('2024-01-01')) / 86_400_000 + 1;
    expect(screen.getByText('19')).toBeVisible();
    expect(everything()).not.toContain('Made-up');
    const { tiles, target } = begin('Daily');
    expect(screen.getByText(new RegExp(`^No. ${number} · `))).toBeVisible();
    fireEvent.click(tiles[1]!);
    fireEvent.click(tiles[2]!);
    expect(everything()).not.toContain('Made-up');
    solve(tiles, target);
    expect(screen.getByRole('status')).toHaveTextContent(
      /Made-up \dNo\. \d+ · 19 December · \d×\dMade-up fact\.Score/,
    );
    expect(screen.getByText('Made-up fact.')).toBeVisible();
    const names: string[] = [];
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      fillRect() {},
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png,x');
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    click('Download PNG');
    expect(names[0]).toMatch(/^gradient-2026-12-19-made-up-\d\.png$/);
    unmount();
    location.hash = '#me';
    const gallery = render(<App />);
    const piece = screen.getByRole('link', { name: /^Made-up \d, Daily, 6×6/ });
    act(() => {
      location.hash = piece.getAttribute('href')!;
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    // An open piece tells its story again.
    expect(within(screen.getByRole('dialog')).getByText('Made-up fact.')).toBeVisible();
    click('Download PNG');
    expect(names[1]).toBe(names[0]);
    gallery.unmount();
    history.replaceState(null, '', '/');
    render(<App />);
    expect(screen.getByText(/^Made-up \d$/)).toBeVisible();
    expect(screen.getByText('Made-up fact.')).toBeVisible();
  } finally {
    vi.restoreAllMocks();
    vi.useRealTimers();
  }
});

function recordDaily(day: string, today = day) {
  vi.setSystemTime(new Date(today + 'T12:00Z'));
  record(beginAttempt('Daily', dailyOn(day)!.puzzle, today));
}
function record(game: ReturnType<typeof beginAttempt>) {
  while (game.phase === 'playing') {
    const [from, position] = hintFor(game.board)!;
    game = gameReducer(game, { type: 'drag', from, position });
  }
  syncProgress(game, false, () => {});
}

// The Me icon is a link too.
const repairLink = { name: /^You can still solve/ };

test('a solved Daily shows the week and offers the one day that saves the streak', () => {
  vi.useFakeTimers();
  try {
    // Friday to Monday solved on time, Tuesday missed, today is Wednesday.
    for (const day of ['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21']) recordDaily(day);
    vi.setSystemTime(new Date('2026-12-23T12:00Z'));
    const click = (label: string | RegExp) => fireEvent.click(find(label));
    const play = (container: HTMLElement, day: string, start: string | RegExp) => {
      const { colors } = dailyOn(day)!.puzzle;
      click(start);
      solve(
        Array.from(container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button')),
        colors.map((color) => 'rgb(' + color.join(', ') + ')'),
      );
    };
    const days = () =>
      within(screen.getByRole('region', { name: 'Your week' }))
        .getAllByRole('listitem')
        .map((item) => item.querySelector('span')!.textContent);

    const { container, unmount } = render(<App />);
    expect(screen.queryByRole('region', { name: 'Your week' })).toBeNull();
    expect(screen.getByRole('link', repairLink)).toHaveTextContent(
      'You can still solve 22 December',
    );
    play(container, '2026-12-23', 'Start Daily');
    const week = [
      'Monday 21 December, solved',
      'Tuesday 22 December, not solved',
      'Wednesday 23 December, solved',
      'Thursday 24 December, upcoming',
      'Friday 25 December, upcoming',
      'Saturday 26 December, upcoming',
      'Sunday 27 December, upcoming',
    ];
    expect(days()).toEqual(week);
    expect(screen.getByText('5 days played')).toBeVisible();
    expect(screen.getByText('1-day streak')).toBeVisible();
    click('Back to start');
    expect(days()).toEqual(week);
    expect(screen.getAllByRole('listitem')[2]).toHaveAttribute('aria-current', 'date');
    expect(screen.getByText(/Best: 1000$/)).toBeVisible();
    const link = screen.getByRole('link', { name: 'You can still solve 22 December' });
    expect(link).toHaveAttribute('href', '?daily=2026-12-22');
    unmount();

    history.replaceState(null, '', link.getAttribute('href'));
    const late = render(<App />);
    play(late.container, '2026-12-22', /Play shared Daily/);
    expect(days()[1]).toBe('Tuesday 22 December, solved');
    expect(screen.getByText('6-day streak')).toBeVisible();
    expect(screen.queryByRole('link', repairLink)).toBeNull();
  } finally {
    history.replaceState(null, '', '/');
    vi.useRealTimers();
  }
});

const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

test('the calendar opens every day since the first one and moves with the arrow keys', () => {
  vi.useFakeTimers();
  try {
    recordDaily('2026-12-31');
    vi.setSystemTime(new Date('2027-01-01T23:59:59Z'));
    history.replaceState(null, '', '/#me/calendar');
    render(<App />);
    const day = (name: string) => screen.getByRole('link', { name });
    const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
    const today = day('Friday, 1 January 2027, not solved');
    expect(today.closest('td')).toHaveAttribute('aria-current', 'date');
    expect(today).toHaveAttribute('href', '#');
    // Coming days have no link.
    expect(within(screen.getByRole('grid')).getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Next month' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    act(() => today.focus());
    press('ArrowRight');
    expect(today).toHaveFocus();
    press('ArrowLeft');
    expect(screen.getByRole('heading', { name: 'December 2026' })).toBeVisible();
    const solved = day('Thursday, 31 December 2026, solved');
    expect(solved).toHaveFocus();
    expect(solved).toHaveAttribute('href', '#me/calendar/' + dailyOn('2026-12-31')!.puzzle.id);
    press('ArrowUp');
    expect(day('Thursday, 24 December 2026, not solved')).toHaveFocus();
    expect(document.activeElement).toHaveAttribute('href', '?daily=2026-12-24');
    press('Home');
    expect(day('Monday, 21 December 2026, not solved')).toHaveFocus();
    // Months before the first day cannot be reached.
    for (let i = 0; i < 40; i++) fireEvent.click(find('Previous month'));
    const first = within(screen.getByRole('grid')).getAllByRole('link')[0]!;
    expect(first).toHaveAttribute('href', '?daily=' + firstDay);
    // A new day at midnight can be opened at once.
    act(() => vi.advanceTimersByTime(1000));
    for (let i = 0; i < 40; i++) fireEvent.click(find('Next month'));
    expect(day('Saturday, 2 January 2027, not solved')).toBeVisible();
  } finally {
    history.replaceState(null, '', '/');
    vi.useRealTimers();
  }
});

test('a win names new badges once, and a badge can be title and shelf', () => {
  vi.useFakeTimers({ now: new Date('2026-12-23T12:00Z') });
  try {
    const { container, unmount } = render(<App />);
    fireEvent.click(find('Start Daily'));
    solve(
      Array.from(container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button')),
      dailyOn('2026-12-23')!.puzzle.colors.map((color) => 'rgb(' + color.join(', ') + ')'),
    );
    // Both in one card.
    expect(
      screen.getByRole('link', { name: /New badges.*Perfect Match.*Big Picture/ }),
    ).toHaveAttribute('href', '#me/badges');
    unmount();
    history.replaceState(null, '', '/#me/badges');
    const wall = render(<App />);
    expect(screen.getByText('2 badges earned')).toBeVisible();
    // One box for all secrets, so their number stays one.
    expect(screen.getAllByText('More to discover')).toHaveLength(1);
    expect(screen.queryByText(/secret/i)).toBeNull();
    fireEvent.click(find('Masterpiece, not earned, 0 of 22 finished'));
    fireEvent.click(find('Close Masterpiece'));
    fireEvent.click(find(/^Collector, not earned/));
    expect(screen.getByText('9 more to step 1')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Use as title' })).toBeNull();
    fireEvent.click(find('Close Collector'));
    fireEvent.click(find(/^Big Picture, step 1 of 3/));
    fireEvent.click(find('Use as title'));
    fireEvent.click(find('Put on shelf'));
    fireEvent.click(find('Close Big Picture'));
    wall.unmount();
    history.replaceState(null, '', '/#me');
    render(<App />);
    const shelf = within(screen.getByRole('region', { name: 'Badges' }));
    expect(shelf.getAllByRole('listitem')).toHaveLength(1);
    // The title and the shelf.
    expect(screen.getAllByText('Big Picture', { selector: 'p, button' })).toHaveLength(2);
  } finally {
    history.replaceState(null, '', '/');
    vi.useRealTimers();
  }
});

test('every solve adds a tile to the picture on Me', () => {
  history.replaceState(null, '', '/#me');
  const { unmount } = render(<App />);
  expect(screen.getByText('Your first gradient begins it')).toBeVisible();
  unmount();
  const { puzzle } = chapters[0]!.levels[0]!;
  // Replays and Zen count too.
  for (const mode of ['Classic', 'Classic', 'Zen'] as const) record(beginAttempt(mode, puzzle));
  render(<App />);
  expect(find('Your picture, 3 tiles')).toBeVisible();
  history.replaceState(null, '', '/');
});

test('the hemisphere is kept from the first solve on and can be changed', () => {
  record(beginAttempt('Zen', chapters[0]!.levels[0]!.puzzle));
  expect(localStorage.getItem('gradient-game.south.v1')).toMatch(/true|false/);
  history.replaceState(null, '', '/#me/seasons');
  try {
    const { unmount } = render(<App />);
    const filled = () => screen.getByText('1 of 30').previousSibling!.textContent;
    const before = filled();
    fireEvent.click(find(/^Change/));
    expect(filled()).not.toBe(before);
    const after = filled();
    unmount();
    render(<App />);
    expect(filled()).toBe(after);
  } finally {
    history.replaceState(null, '', '/');
  }
});

test('the color wheel on the Colors page names what is still to find', () => {
  const { unmount } = render(<App />);
  unmount();
  record(beginAttempt('Classic', chapters[0]!.levels[0]!.puzzle));
  history.replaceState(null, '', '#me/facts');
  try {
    const { container } = render(<App />);
    expect(screen.getByRole('heading', { name: 'Colors' })).toBeVisible();
    const wheel = container.querySelector('svg circle[data-reached]')!.closest('svg')!
      .parentElement!.parentElement!;
    const parts = [...wheel.querySelectorAll('circle')];
    const done = parts.filter((part) => part.getAttribute('data-reached') === 'true');
    expect(parts).toHaveLength(12);
    expect(wheel).toHaveTextContent(new RegExp('^' + done.length + ' of 12 colors'));
    const missing = wheel.lastElementChild!.textContent!.match(/^Still to find: (.*) and (.*)$/)!;
    expect(missing[1]!.split(', ')).toHaveLength(12 - done.length - 1);
  } finally {
    history.replaceState(null, '', '/');
  }
});

test('Me shows the main numbers and the stats page all of them', () => {
  vi.useFakeTimers();
  const show = (hash: string) => {
    history.replaceState(null, '', '/' + hash);
    return render(<App />).unmount;
  };
  try {
    let leave = show('#me/stats');
    expect(screen.getByText('Your numbers begin with your first solve')).toBeVisible();
    leave();
    recordDaily('2026-12-22');
    recordDaily('2026-12-23');
    leave = show('#me');
    const stats = () => screen.getByRole('region', { name: 'Stats' });
    expect(stats()).toHaveTextContent(
      '2 days played2 gradients solved2 perfect100% solved without hints',
    );
    expect(stats()).not.toHaveTextContent('favorite size');
    expect(within(stats()).getByRole('link', { name: /^See all ?stats$/ })).toHaveAttribute(
      'href',
      '#me/stats',
    );
    leave();
    show('#me/stats');
    const bars = within(stats()).getByRole('list', { name: 'Scores of 2 solves' });
    expect(within(bars).getAllByRole('listitem')[0]).toHaveTextContent('1000: 2');
    expect(stats()).toHaveTextContent('2-day streak');
    expect(stats()).toHaveTextContent('1000 average score');
    expect(within(stats()).getByRole('list', { name: 'Gradients solved' })).toHaveTextContent(
      /^December: 2November: 0$/,
    );
  } finally {
    history.replaceState(null, '', '/');
    vi.useRealTimers();
  }
});

test('the months in Stats have the names of the counted ones, also near midnight', () => {
  // The day in UTC is already in the next month.
  vi.useFakeTimers({ now: new Date(2026, 10, 30, 23, 59) });
  try {
    recordDaily('2026-11-10');
    history.replaceState(null, '', '#me/stats');
    vi.spyOn(Date.prototype, 'toISOString').mockReturnValue('2026-12-01T04:59:00.000Z');
    render(<App />);
    expect(screen.getByRole('list', { name: 'Gradients solved' })).toHaveTextContent(
      /^November: \d+October: \d+$/,
    );
  } finally {
    history.replaceState(null, '', '/');
    vi.useRealTimers();
  }
});

test('a finished chapter opens its title, and a past month its poster', () => {
  const [chapter, locked] = chapters;
  vi.useFakeTimers({ now: new Date(2026, 10, 3) });
  try {
    for (const { puzzle } of chapter!.levels) record(beginAttempt('Classic', puzzle, '2026-11-03'));
    vi.setSystemTime(new Date(2026, 11, 3));
    history.replaceState(null, '', '#me');
    render(<App />);
    fireEvent.click(find('Edit profile'));
    expect(screen.getByLabelText(new RegExp('^' + locked!.title))).toBeDisabled();
    fireEvent.click(screen.getByLabelText(chapter!.title));
    expect(screen.getByLabelText(chapter!.title)).toBeChecked();
    expect(screen.getByText(chapter!.title, { selector: 'p' })).toBeVisible();
    expect(JSON.parse(localStorage.getItem('gradient-game.profile.v1')!)).toMatchObject({
      title: 'chapter-1',
    });
    const month = screen.getByRole('region', { name: 'Last month' });
    expect(month).toHaveTextContent('Your November12 gradients restored');
    expect(within(month).getByText('See the poster')).toBeVisible();
  } finally {
    vi.useRealTimers();
    history.replaceState(null, '', '/');
  }
});

test('seven days in a row open a gradient, and an ended streak says nothing on the start screen', () => {
  vi.useFakeTimers();
  const start = Date.parse('2027-01-04');
  const nth = (n: number) => isoDay(start + n * 86_400_000);
  const offer = { name: /^Play “Seven Days”/ };
  const show = (hash = '') => {
    history.replaceState(null, '', '/' + hash);
    return render(<App />).unmount;
  };
  try {
    for (let n = 0; n < 6; n++) recordDaily(nth(n));
    let leave = show();
    expect(screen.queryByRole('link', offer)).toBeNull();
    leave();
    recordDaily(nth(6));
    leave = show();
    expect(screen.getByRole('link', offer)).toHaveAttribute(
      'href',
      expect.stringMatching(/^\?puzzle=v3-6x6-.*-c-7$/),
    );
    leave();
    leave = show('#me');
    const streak = within(screen.getByRole('region', { name: 'Your days' }));
    expect(streak.getByText('7 days played')).toBeVisible();
    expect(streak.getByText('7-day streak')).toBeVisible();
    // Seven days and the gradient.
    expect(streak.getAllByRole('listitem')).toHaveLength(8);
    leave();

    // Days played stay, a streak that is over is simply missing.
    vi.setSystemTime(new Date(nth(8) + 'T12:00Z'));
    leave = show();
    expect(screen.getByRole('link', repairLink)).toBeVisible();
    expect(screen.queryByText(/longest/)).toBeNull();
    leave();
    vi.setSystemTime(new Date(nth(20) + 'T12:00Z'));
    leave = show();
    expect(screen.getByText('7 days played')).toBeVisible();
    expect(screen.queryByText(/ played · |longest/)).toBeNull();
    leave();
    recordDaily(nth(21));
    vi.setSystemTime(new Date(nth(30) + 'T12:00Z'));
    leave = show();
    // The gradient stays.
    expect(screen.getByRole('link', offer)).toBeVisible();
    leave();
    show('#me');
    expect(screen.getByText('Your longest: 7-day streak')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Seven Days, not solved' })).toBeVisible();
  } finally {
    history.replaceState(null, '', '/');
    vi.useRealTimers();
  }
});

test('a victory left open past midnight keeps its week and repair offer current', () => {
  vi.useFakeTimers();
  try {
    recordDaily('2026-12-21');
    vi.setSystemTime(new Date('2026-12-23T23:59:59Z'));
    render(<App />);
    const { tiles, target } = begin('Daily');
    solve(tiles, target);
    expect(screen.getByText('1-day streak')).toBeVisible();
    expect(screen.getByRole('link', repairLink)).toHaveAttribute('href', '?daily=2026-12-22');
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole('status')).toHaveTextContent('Perfect');
    // This first solve is not its own best from before.
    expect(screen.queryByText(/^Best before: /)).toBeNull();
    expect(screen.getAllByRole('listitem')[3]).toHaveAttribute('aria-current', 'date');
    act(() => {
      vi.advanceTimersByTime(86_400_000);
    });
    expect(screen.getByRole('status')).toHaveTextContent('Perfect');
    expect(screen.getByRole('link', repairLink)).toHaveAttribute('href', '?daily=2026-12-24');
  } finally {
    vi.useRealTimers();
  }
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

test.each(['victory', 'start'])('a repair in another tab updates the open %s screen', (view) => {
  vi.useFakeTimers();
  try {
    recordDaily('2026-12-21');
    vi.setSystemTime(new Date('2026-12-23T12:00Z'));
    render(<App />);
    const { tiles, target } = begin('Daily');
    solve(tiles, target);
    if (view === 'start') fireEvent.click(find('Back to start'));
    const status = screen.getByRole('status').textContent;
    const before = Object.keys(localStorage);
    recordDaily('2026-12-22', '2026-12-23');
    const key = Object.keys(localStorage).find((name) => !before.includes(name))!;
    expect(screen.getByRole('link', repairLink)).toHaveTextContent(
      'You can still solve 22 December',
    );
    fireEvent(window, new StorageEvent('storage', { key }));
    const streak = (n: number) =>
      view === 'start' ? new RegExp(` · ${n}-day streak`) : n + '-day streak';
    expect(screen.getByText(streak(3))).toBeVisible();
    expect(screen.queryByRole('link', repairLink)).toBeNull();
    // A victory keeps its announcement, also the mention of a new best.
    expect(screen.getByRole('status').textContent).toBe(status);

    // Going back can restore a page that missed the event.
    localStorage.removeItem(key);
    fireEvent(window, new PageTransitionEvent('pageshow', { persisted: true }));
    expect(screen.getByText(streak(1))).toBeVisible();
  } finally {
    vi.useRealTimers();
  }
});

test('a future Daily opened offline cannot be started or continued once the site is asked', async () => {
  const day = '2026-12-19';
  const online = async (reply: () => Promise<Response>) => {
    vi.stubGlobal('fetch', reply);
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await vi.advanceTimersByTimeAsync(0);
    });
  };
  const site = async () =>
    new Response(null, { headers: { date: 'Fri, 18 Dec 2026 12:00:00 GMT' } });
  const offline = async () => {
    throw new TypeError('offline');
  };
  vi.useFakeTimers({ now: new Date(day + 'T12:00Z') });
  try {
    for (const stage of ['link', 'playing', 'won', 'saved']) {
      history.replaceState(null, '', stage === 'saved' ? '/' : '?daily=' + day);
      const { container, unmount } = render(<App />);
      if (stage === 'playing' || stage === 'won') {
        localStorage.removeItem(attemptKey('Daily'));
        fireEvent.click(screen.getByText(/Play shared Daily/));
      }
      while (stage === 'won' && screen.queryByText('Hint')) {
        fireEvent.click(screen.getByText('Hint'));
        for (const tile of container.querySelectorAll('[data-hinted=true]')) fireEvent.click(tile);
      }
      if (stage === 'won') expect(find('Play again')).toBeVisible();
      if (stage === 'saved') {
        unmount();
        localStorage.setItem(attemptKey('Daily'), unfinished);
        render(<App />);
        expect(find(/Continue Daily/)).toBeVisible();
      }
      if (stage === 'playing') unfinished = localStorage.getItem(attemptKey('Daily'))!;
      await online(site);
      const early = /Play shared|Continue|Keep my game|Restart|Play again/;
      expect(screen.queryByRole('button', { name: early })).toBeNull();
      const opens = 'This Daily opens on 19 December 2026.';
      // A link says when, but neither name nor colors.
      if (stage !== 'saved') expect(screen.getByText(opens)).toBeVisible();
      expect(document.body.textContent!.replace(opens, '')).not.toMatch(
        /2026-12-19|19 December|Made-up/,
      );
      expect(screen.getByRole('button', { name: 'Start Daily' })).toBeEnabled();
      // The saved game waits for its day.
      if (stage === 'playing' || stage === 'saved')
        expect(localStorage.getItem('gradient-game.waiting.v1.' + day)).toBe(unfinished);
      await online(offline);
      cleanup();
    }
  } finally {
    // Later tests rely on the device clock again.
    cleanup();
    render(<App />);
    await online(offline);
    history.replaceState(null, '', '/');
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});

test('no action in any tab replaces a hidden Daily, and it returns on its day', async () => {
  const key = attemptKey('Daily');
  const play = (mode: string) => {
    begin(mode);
    fireEvent.click(screen.getByText('Hint'));
    for (const tile of screen.getAllByRole('button', { name: /hinted/ })) fireEvent.click(tile);
  };
  const visit = (query = '') => {
    cleanup();
    history.replaceState(null, '', '/' + query);
    render(<App />);
  };
  vi.useFakeTimers({ now: new Date('2026-12-19T12:00Z') });
  try {
    visit();
    play('Daily');
    const hidden = localStorage.getItem(key)!;
    vi.setSystemTime(new Date('2026-12-18T12:00Z'));
    const open = () => {
      visit();
      play('Daily');
    };
    // Each case: what this tab shows, then what it does after another tab saved the Daily.
    for (const [prepare, label] of [
      [() => visit('?daily=2026-12-18'), /Play shared Daily/],
      [() => visit('?puzzle=v3-4x4-35236fda346627c1c9ffd572-c-42'), /Play shared puzzle/],
      [visit, 'Start Classic'],
      [visit, 'Start Zen'],
      [visit, 'Start Daily'],
      [() => (open(), visit()), /Continue Daily/],
      [open, 'Undo'],
      [open, 'Back to start'],
    ] as const) {
      localStorage.clear();
      localStorage.setItem('gradient-game.intro.v1', 'true');
      prepare();
      localStorage.setItem(key, hidden);
      fireEvent.click(find(label));
      const question = screen.queryByRole('dialog');
      if (question) fireEvent.click(screen.getByText(/^Confirm /));
      visit();
      expect(screen.queryByRole('button', { name: /Continue Daily 2026-12-19/ })).toBeNull();
      expect(JSON.stringify({ ...localStorage })).toContain('2026-12-19');
      // Its day begins while the page is open and no other Daily is saved.
      localStorage.removeItem(key);
      vi.setSystemTime(new Date('2026-12-18T23:59:59Z'));
      visit();
      await act(() => vi.advanceTimersByTimeAsync(1000));
      fireEvent.click(find('Continue Daily 2026-12-19'));
      expect(localStorage.getItem(key)).toBe(hidden);
      vi.setSystemTime(new Date('2026-12-18T12:00Z'));
    }

    // Behind another saved Daily, starting that Daily goes on where it stopped.
    for (const query of ['', '?daily=2026-12-19']) {
      localStorage.clear();
      localStorage.setItem('gradient-game.intro.v1', 'true');
      localStorage.setItem(key, hidden);
      vi.setSystemTime(new Date('2026-12-18T12:00Z'));
      open();
      vi.setSystemTime(new Date('2026-12-19T12:00Z'));
      visit(query);
      expect(find(/(Continue|Keep my game ·) Daily 2026-12-18/)).toBeVisible();
      fireEvent.click(find(query ? /Play shared Daily/ : 'Start Daily'));
      fireEvent.click(screen.getByText(/^Confirm /));
      expect(localStorage.getItem(key)).toBe(hidden);
      expect(Object.keys(localStorage).sort()).toEqual([
        key,
        'gradient-game.day.v1',
        'gradient-game.intro.v1',
      ]);
    }
  } finally {
    history.replaceState(null, '', '/');
    vi.useRealTimers();
  }
});

test('Sunday hides every color but the corners until the start, also behind a link', () => {
  vi.useFakeTimers({ now: new Date('2026-12-20T12:00Z') });
  localStorage.setItem('gradient-game.preferences', '{"patterns":true}');
  try {
    const { container, unmount } = render(<App />);
    const tiles = () =>
      Array.from(container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button'));
    const check = (list: HTMLButtonElement[]) => {
      expect(list).toHaveLength(36);
      for (const [i, tile] of list.entries()) {
        const corner = [0, 5, 30, 35].includes(i);
        expect(tile.style.backgroundColor !== '').toBe(corner);
        if (corner) expect(tile).toHaveAccessibleName(/red \d+.*, locked$/);
        else {
          expect(tile).toHaveAccessibleName(/^Row \d, column \d, color hidden$/);
          expect(tile.querySelector('svg')).toBeNull();
        }
      }
    };
    check(tiles());
    expect(
      within(screen.getByRole('region', { name: 'Daily' })).getByText(
        /only the corners until you start/,
      ),
    ).toBeVisible();
    fireEvent.click(find('Start Daily'));
    expect(tiles().every((tile) => tile.style.backgroundColor)).toBe(true);
    unmount();
    const resumed = render(<App />);
    const cells = screen
      .getByText(/Continue Daily/)
      .closest('button')!
      .querySelectorAll('i');
    expect(cells).toHaveLength(36);
    expect([...cells].flatMap((cell, i) => (cell.style.backgroundColor ? [i] : []))).toEqual([
      0, 5, 30, 35,
    ]);
    resumed.unmount();
    localStorage.removeItem(attemptKey('Daily'));
    history.replaceState(null, '', '?daily=2026-12-20');
    const linked = render(<App />);
    check(Array.from(linked.container.querySelectorAll('[role=gridcell] button')));
    fireEvent.click(screen.getByText(/Play shared Daily/));
    expect(screen.queryByLabelText(/color hidden/)).toBeNull();
  } finally {
    history.replaceState(null, '', '/');
    vi.useRealTimers();
  }
});

test('a date before the first Daily cannot start one', () => {
  vi.useFakeTimers({ now: new Date('2023-12-31T12:00Z') });
  try {
    render(<App />);
    expect(screen.getByText(/No Daily for this date/)).toBeVisible();
    expect(screen.queryByRole('grid')).toBeNull();
    expect(find('Start Daily')).toBeDisabled();
    expect(find('Start Zen')).toBeEnabled();
  } finally {
    vi.useRealTimers();
  }
});

test('Daily remains playable when browser storage is blocked', () => {
  const storage = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
    throw new Error('blocked');
  });
  try {
    render(<App />);
    fireEvent.click(find('Start Daily'));
    const tiles = boardTiles();
    const target = rgb(dailyOn(new Date().toISOString().slice(0, 10))!.puzzle.colors);
    expect(screen.getByRole('alert')).toHaveTextContent('save your progress');
    // Leaving keeps the game for as long as the tab is open, also after playing another mode.
    fireEvent.click(tiles[1]!);
    fireEvent.click(tiles[2]!);
    fireEvent.click(find('Back to start'));
    fireEvent.click(find('Start Zen'));
    fireEvent.click(find('Back to start'));
    fireEvent.click(find(/Continue Daily/));
    expect(screen.getByText('Total swaps: 1')).toBeVisible();
    fireEvent.click(screen.getByText('Undo'));
    solve(boardTiles(), target);
    expect(screen.getByRole('status')).toHaveTextContent('Restored in');
    expect(screen.queryByText('Daily best')).toBeNull();
    fireEvent.click(find('Play again'));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(find('Back to start'));
  } finally {
    storage.mockRestore();
  }
});

test('leaving a win that could not be stored keeps the game and the warning', () => {
  render(<App />);
  const { tiles, target } = begin('Classic');
  const key = attemptKey('Classic');
  const write = Storage.prototype.setItem;
  const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (name, value) {
    if (name.startsWith('gradient-game.solve')) throw Error('full');
    write.call(localStorage, name, value);
  });
  try {
    solve(tiles, target);
    fireEvent.click(find('Back to start'));
    expect(screen.getByRole('alert')).toHaveTextContent('save your progress');
    expect(find('Continue Classic level 1')).toBeVisible();
    expect(localStorage.getItem(key)).not.toBeNull();
  } finally {
    full.mockRestore();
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

test('a shared puzzle can be removed, after a question once it has moves', () => {
  const click = (label: string | RegExp) => fireEvent.click(find(label));
  const card = () => screen.queryByRole('region', { name: 'Shared puzzle' });
  for (const played of [false, true]) {
    history.replaceState(null, '', '?puzzle=v3-4x4-35236fda346627c1c9ffd572-c-42');
    const { unmount } = render(<App />);
    click(/Play shared puzzle/);
    if (played) {
      fireEvent.click(boardTiles()[1]!);
      fireEvent.click(boardTiles()[2]!);
    }
    click('Back to start');
    unmount();
    const again = render(<App />);
    expect(card()).toBeVisible();
    click('Remove shared puzzle');
    if (played) {
      expect(screen.getByRole('dialog')).toHaveTextContent('lose your swaps');
      click('Confirm remove');
    }
    expect(card()).toBeNull();
    expect(localStorage.getItem(attemptKey('Shared'))).toBeNull();
    expect(find('Start Daily')).toHaveFocus();
    again.unmount();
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

test('Continue keeps the Daily opening, date and assistance after undo to zero', () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date('2026-12-31T23:59:59Z'));
    const click = (label: string | RegExp) => fireEvent.click(find(label));
    const first = render(<App />);
    click('6×6');
    expect(screen.getByLabelText('6×6 Hard')).toBeChecked();
    click('Start Daily');
    click('Hint');
    const pair = screen.getAllByRole('button', { name: /hinted/ });
    pair.forEach((button) => fireEvent.click(button));
    first.unmount();
    const resumed = render(<App />);
    click('Restart Daily');
    expect(screen.getByRole('dialog')).toHaveTextContent('replace your saved progress');
    click('Cancel');
    click(/Continue Daily/);
    click('Undo');
    click('Hint');
    resumed.unmount();
    vi.setSystemTime(new Date('2027-01-01T00:00:00Z'));
    render(<App />);
    expect(screen.getByLabelText('6×6 Hard')).toBeChecked();
    click(/Continue Daily 2026-12-31/);
    expect(screen.getByText('Hints: 2')).toBeVisible();
    expect(screen.getByText('Undos: 1')).toBeVisible();
    expect(screen.getByText('Hint')).toBeDisabled();
    expect(screen.getByText('Undo')).toBeDisabled();
    expect(screen.getByText('31 December 2026')).toBeVisible();
    click('Back to start');
    expect(find('Continue Daily 2026-12-31')).toBeVisible();
  } finally {
    vi.useRealTimers();
  }
});

test('Classic replays improve the best score', () => {
  render(<App />);
  const click = (label: string) => fireEvent.click(find(label));
  const { tiles, target } = begin('Classic');
  click('Hint');
  solve(tiles, target);
  // A first solve has nothing to beat.
  expect(screen.queryByText('Personal best')).toBeNull();
  expect(screen.queryByText(/^Best before: /)).toBeNull();
  click('Play again');
  solve(tiles, target);
  expect(screen.getByText('Personal best')).toBeVisible();
  // Both results stand side by side.
  expect(screen.getByText('Score: 1000 of 1000.')).toBeInTheDocument();
  expect(screen.getByText(/^Best before: \d{3}$/)).toBeInTheDocument();
});

test('levels open one after another, and only when played in Classic', async () => {
  const [first, second] = chapters[0]!.levels;
  const open = (hash: string) =>
    act(() => {
      history.replaceState(null, '', hash);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
  const tile = (name: string) => screen.getByRole('button', { name });
  const board = () => ({ tiles: boardTiles(), target: rgb(first!.puzzle.colors) });
  try {
    // A link to a level is a shared puzzle.
    history.replaceState(null, '', '?puzzle=' + first!.puzzle.id);
    render(<App />);
    fireEvent.click(screen.getByText(/Play shared/));
    solve(board().tiles, board().target);
    expect(screen.queryByText('Next level')).toBeNull();
    open('#classic');
    expect(screen.getByRole('heading', { level: 2, name: 'Classic' })).toHaveFocus();
    expect(screen.getByText('0 of 12')).toBeVisible();
    expect(screen.getAllByText(/, locked\. Solve level \d+ to open it\./)).toHaveLength(11);
    fireEvent.click(tile(first!.name + ', level 1, next'));
    await waitFor(() => expect(boardTiles()[1]).toHaveFocus());
    expect(screen.getByText(/^Level 1 · /).previousSibling).toHaveTextContent(first!.name);
    fireEvent.click(boardTiles()[1]!);
    fireEvent.click(boardTiles()[2]!);
    // The game under way goes on.
    open('#classic');
    fireEvent.click(tile(first!.name + ', level 1, next'));
    expect(await screen.findByText('Total swaps: 1')).toBeVisible();
    fireEvent.click(screen.getByText('Undo'));
    fireEvent.click(screen.getByText('Restart'));
    solve(board().tiles, board().target);
    open('#classic');
    expect(screen.getByText('1 of 12')).toBeVisible();
    expect(tile(first!.name + ', level 1, perfect')).toBeVisible();
    fireEvent.click(tile(second!.name + ', level 2, next'));
    await waitFor(() => expect(boardTiles()[1]).toHaveFocus());
    fireEvent.click(boardTiles()[1]!);
    fireEvent.click(boardTiles()[2]!);
    // Another level replaces it, but only after a question on the same page.
    open('#classic');
    fireEvent.click(tile(first!.name + ', level 1, perfect'));
    expect(screen.getByRole('dialog')).toHaveTextContent('Replace your saved Classic game?');
    fireEvent.click(screen.getByText('Cancel'));
    expect(tile(first!.name + ', level 1, perfect')).toHaveFocus();
    // Also when another tab has saved that level.
    const own = localStorage.getItem(attemptKey('Classic'))!;
    const other = { ...JSON.parse(own), id: first!.puzzle.id };
    localStorage.setItem(attemptKey('Classic'), JSON.stringify(other));
    fireEvent.click(tile(first!.name + ', level 1, perfect'));
    expect(screen.getByRole('dialog')).toHaveTextContent('Replace your saved Classic game?');
    fireEvent.click(screen.getByText('Cancel'));
    localStorage.setItem(attemptKey('Classic'), own);
    cleanup();
    history.replaceState(null, '', '/');
    render(<App />);
    expect(screen.getByText('Soft Light · 2 of 12')).toBeVisible();
    expect(find('Continue Classic level 2')).toBeVisible();
  } finally {
    history.replaceState(null, '', '/');
  }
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

test('the mood of Zen is remembered and colors the next games', () => {
  const { unmount } = render(<App />);
  const mood = () => screen.getByLabelText('Mood for a new Zen game');
  expect(mood()).toHaveValue('any');
  fireEvent.change(mood(), { target: { value: 'night' } });
  unmount();
  render(<App />);
  expect(mood()).toHaveValue('night');
  begin('Zen');
  const corners = loadAttempts().Zen!.puzzle.id.split('-')[2]!.match(/.{6}/g)!;
  const light = corners.filter((hex) => parseInt(hex.slice(2, 4), 16) > 150);
  expect(light.length).toBeLessThan(2);
});

test('Any starts Zen in a random size, also after a win', () => {
  const random = vi.spyOn(Math, 'random').mockReturnValue(0);
  try {
    render(<App />);
    fireEvent.click(screen.getByRole('radio', { name: /^Any/ }));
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

test('the gallery filters by mode, color and date, and a Zen piece takes a name', () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const record = (
    mode: 'Classic' | 'Zen',
    puzzle: ReturnType<typeof parsePuzzle>,
    date: string,
  ) => {
    vi.setSystemTime(new Date(date + 'T12:00Z'));
    let game = beginAttempt(mode, puzzle!);
    while (game.phase === 'playing') {
      const [from, position] = hintFor(game.board)!;
      game = gameReducer(game, { type: 'drag', from, position });
    }
    syncProgress(game, false, () => {});
  };
  const zen = 'v3-4x4-0a5a30a8e06f1f7a5cd8f5a0-c-7';
  try {
    for (const { puzzle } of chapters[0]!.levels.slice(0, 6))
      record('Classic', puzzle, '2026-12-22');
    record('Zen', parsePuzzle(zen), '2027-01-05');
    location.hash = '#me/gallery';
    const view = render(<App />);
    const names = () =>
      within(screen.getByRole('region', { name: 'Gallery' }))
        .getAllByRole('link')
        .map((link) => link.textContent);
    expect(names()).toHaveLength(7);
    const name = names()[0]!;
    expect(name).toMatch(/^\w+ to \w+$/);
    const choose = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    choose('Color', 'Green');
    expect(names()).toContain(name);
    choose('Date', '2026-12');
    expect(names()).not.toContain(name);
    choose('Color', '');
    expect(names()).toHaveLength(6);
    expect(screen.getByText('6 of 7 gradients')).toBeVisible();
    fireEvent.click(screen.getByRole('radio', { name: 'Zen' }));
    expect(screen.getByText('0 of 7 gradients')).toBeVisible();
    choose('Date', '');
    expect(names()).toEqual([name]);
    view.unmount();
    location.hash = '#me/gallery/' + zen;
    render(<App />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'Campfire' },
    });
    expect(screen.getByRole('dialog', { name: 'Campfire' })).toBeInTheDocument();
    expect(names()).toContain('Campfire');
    const file = readProgress(exportProgress()!) as Record<string, unknown>;
    expect(file['gradient-game.name.v1.' + zen]).toBe('Campfire');
    // Without a name of its own it goes by its colors again.
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: ' ' } });
    expect(names()).toContain(name);
  } finally {
    vi.useRealTimers();
    history.replaceState(null, '', '/');
  }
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

test('a filter ends with its controls', () => {
  const solve = (mode: 'Classic' | 'Zen', puzzle: ReturnType<typeof parsePuzzle>) => {
    let game = beginAttempt(mode, puzzle!);
    while (game.phase === 'playing') {
      const [from, position] = hintFor(game.board)!;
      game = gameReducer(game, { type: 'drag', from, position });
    }
    syncProgress(game, false, () => {});
    localStorage.setItem('gradient-game.favorite.v1.' + puzzle!.id, 'true');
  };
  const zen = 'v3-4x4-0a5a30a8e06f1f7a5cd8f5a0-c-7';
  for (const { puzzle } of chapters[0]!.levels.slice(0, 6)) solve('Classic', puzzle);
  solve('Zen', parsePuzzle(zen));
  location.hash = '#me/favorites';
  try {
    render(<App />);
    const favorites = within(screen.getByRole('region', { name: 'Favorites' }));
    fireEvent.click(favorites.getByRole('radio', { name: 'Zen' }));
    expect(favorites.getAllByRole('link')).toHaveLength(1);
    const key = 'gradient-game.favorite.v1.' + zen;
    localStorage.removeItem(key);
    fireEvent(window, new StorageEvent('storage', { key }));
    expect(favorites.queryByRole('radio', { name: 'Zen' })).toBeNull();
    expect(favorites.getAllByRole('link')).toHaveLength(6);
  } finally {
    history.replaceState(null, '', '/');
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

test('a finished badge misses nothing, even when more of its set is left', () => {
  const finish = (chapter: number) => {
    for (const { puzzle } of chapters[chapter]!.levels) {
      let game = beginAttempt('Classic', puzzle);
      while (game.phase === 'playing') {
        const [from, position] = hintFor(game.board)!;
        game = gameReducer(game, { type: 'drag', from, position });
      }
      syncProgress(game, false, () => {});
    }
  };
  location.hash = '#me/badges';
  finish(0);
  finish(1);
  const view = render(<App />);
  fireEvent.click(find(/^Storyteller, step 2 of 3/));
  expect(screen.getByText('Still missing')).toBeVisible();
  view.unmount();
  finish(2);
  render(<App />);
  fireEvent.click(find(/^Storyteller, step 3 of 3/));
  expect(screen.getByText('All done')).toBeVisible();
  expect(screen.queryByText('Still missing')).toBeNull();
});
