import { StrictMode } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { dailyOn } from './features/game/daily';
import { hintFor } from './features/game/engine/classic';
import { beginAttempt, gameReducer } from './features/game/engine/game';
import { syncProgress } from './features/game/progress';

beforeEach(() => localStorage.clear());

test('start, swap two movable tiles, and reset the original board', async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);
  const tiles = container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button');
  const colors = () => Array.from(tiles, (tile) => tile.style.backgroundColor);
  expect(tiles).toHaveLength(16);
  const original = colors();
  expect(original[0]).toBe('rgb(53, 35, 111)');
  expect(original[3]).toBe('rgb(218, 52, 102)');
  expect(original[15]).toBe('rgb(255, 213, 114)');
  await user.click(screen.getByText('Start Classic'));
  const shuffled = colors();
  expect([...shuffled].sort()).toEqual([...original].sort());
  for (const i of [0, 3, 12, 15]) expect(shuffled[i]).toBe(original[i]);
  await user.click(tiles.item(0));
  await user.click(tiles.item(1));
  await user.click(tiles.item(2));
  expect(colors().slice(1, 3)).toEqual([shuffled[2], shuffled[1]]);
  expect(screen.getByText('Total moves: 1')).toBeInTheDocument();
  await user.click(screen.getByText('Reset game'));
  await user.click(screen.getByText('Confirm reset'));
  expect(colors()).toEqual(original);
  expect(screen.getByText('Start Classic')).toBeInTheDocument();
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
  const { container } = render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  const tiles = Array.from(container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button'));
  const colors = () => tiles.map((tile) => tile.style.backgroundColor);
  const target = colors();
  const status = screen.getByRole('status');
  fireEvent.click(screen.getByText('Start Classic'));
  for (let attempt = 0; attempt < 2; attempt++) {
    const moves = solve(tiles, target);
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent(`Solved in ${moves} moves!`);
    expect(status).toHaveTextContent('Score: 1000/1000');
    expect(screen.getAllByText(/Solved in/)).toHaveLength(1);
    fireEvent.click(
      within(
        screen.getByRole('group', { name: 'Show tile patterns', hidden: true }),
      ).getByLabelText(attempt === 0 ? 'On' : 'Off'),
    );
    expect(solves()).toHaveLength(attempt + 1);
    expect(solves()[attempt].patterns).toBe(attempt === 1);
    expect(screen.queryByText(/Total moves:/)).not.toBeInTheDocument();
    for (const tile of tiles) expect(tile).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(tiles[1]!);
    fireEvent.click(tiles[2]!);
    expect(colors()).toEqual(target);
    expect(screen.queryByText('Shuffle Tiles')).not.toBeInTheDocument();
    if (attempt === 0) {
      fireEvent.click(screen.getByText('Play again'));
      continue;
    }
    fireEvent.click(screen.getByText('Reset game'));
    expect(status).toHaveTextContent('Reset');
  }
});

test('one live region describes tile actions', () => {
  render(<App />);
  const status = screen.getByRole('status');
  fireEvent.click(screen.getByText('Start Classic'));
  const tile = screen.getByRole('button', {
    name: /Row 1, column 2, red \d+, green \d+, blue \d+/,
  });
  fireEvent.click(tile);
  expect(status).toHaveTextContent('Selected row 1, column 2');
  fireEvent.click(tile);
  expect(status).toHaveTextContent('Selection cancelled');
  fireEvent.click(tile);
  fireEvent.click(screen.getByRole('button', { name: /Row 1, column 3/ }));
  expect(status).toHaveTextContent(/Swapped.*1 move/);
  fireEvent.click(screen.getByText('Shuffle Tiles'));
  fireEvent.click(screen.getByText('Confirm shuffle'));
  expect(status).toHaveTextContent('Shuffled');
});

test('locked corners ignore clicks and a repeated click cancels selection', () => {
  const { container } = render(<App />);
  const tiles = container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button');
  fireEvent.click(screen.getByText('Start Classic'));
  fireEvent.click(tiles.item(1));
  for (const i of [0, 3, 12, 15]) {
    expect(tiles.item(i)).toHaveAccessibleName(/locked/);
    expect(tiles.item(i)).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(tiles.item(i));
    expect(tiles.item(1)).toHaveAttribute('aria-pressed', 'true');
  }
  fireEvent.click(tiles.item(1));
  expect(tiles.item(1)).toHaveAttribute('aria-pressed', 'false');
});

test('preview hides shuffle and ignores tile input', () => {
  const { container } = render(<App />);
  const tiles = container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button');
  expect(screen.queryByText('Shuffle Tiles')).not.toBeInTheDocument();
  fireEvent.click(tiles.item(1));
  fireEvent.click(tiles.item(2));
  expect(tiles.item(1).style.backgroundColor).toBe('rgb(105, 50, 111)');
});

test('Undo returns to the opening and Restart restores the latest opening', async () => {
  const user = userEvent.setup();
  render(<App />);
  const tiles = screen.getAllByRole('gridcell').map((cell) => cell.querySelector('button')!);
  const colors = () => tiles.map((tile) => tile.style.backgroundColor);
  const click = (name: string) => user.click(screen.getByText(name));
  await click('Start Classic');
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
  await user.click(tiles[2]!);
  await user.click(tiles[5]!);
  await user.click(tiles[4]!);
  const swapped = colors();
  await click('More');
  await click('Restart');
  expect(screen.getByText('Cancel')).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(screen.getByText('Restart')).toHaveFocus();
  expect(colors()).toEqual(swapped);
  expect(tiles[4]).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('Total moves: 1')).toBeInTheDocument();
  await click('Restart');
  await click('Confirm restart');
  expect(colors()).toEqual(opening);
  expect(tiles[4]).toHaveAttribute('aria-pressed', 'false');
  expect(undo).toBeDisabled();
  expect(screen.getByText('Total moves: 0')).toBeInTheDocument();
});

test('other screens keep the game and move the focus, also with Back', async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);
  const tiles = () =>
    Array.from(container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button'));
  const target = tiles().map((tile) => tile.style.backgroundColor);
  // The name holds position, color, lock and hint.
  const shown = () =>
    tiles().map((tile) => [tile.getAttribute('aria-label'), tile.getAttribute('aria-pressed')]);
  await user.click(screen.getByText('Start Classic'));
  await user.click(tiles()[1]!);
  await user.click(tiles()[2]!);
  await user.click(screen.getByText('Hint'));
  await user.click(tiles()[5]!);
  const before = shown();
  expect(container.querySelectorAll('[data-hinted=true]')).toHaveLength(2);
  expect(tiles()[5]).toHaveAttribute('aria-pressed', 'true');

  await user.click(screen.getByRole('link', { name: 'Gallery' }));
  expect(await screen.findByRole('heading', { name: 'Gallery' })).toHaveFocus();
  expect(screen.getByRole('link', { name: 'Gallery' })).toHaveAttribute('aria-current', 'page');
  expect(tiles()).toHaveLength(0);
  await user.click(screen.getByRole('link', { name: 'Me' }));
  expect(await screen.findByRole('heading', { name: 'Me' })).toHaveFocus();
  act(() => history.back());
  expect(await screen.findByRole('heading', { name: 'Gallery' })).toHaveFocus();
  act(() => history.back());
  await screen.findByText('Total moves: 1');
  // Leaving answers an open question with no.
  await user.click(screen.getByText('Restart'));
  expect(screen.getByText('Confirm restart')).toBeInTheDocument();
  act(() => history.forward());
  await screen.findByRole('heading', { name: 'Gallery' });
  act(() => history.back());
  await screen.findByText('Total moves: 1');
  expect(screen.queryByText('Confirm restart')).toBeNull();
  expect(shown()).toEqual(before);
  expect(tiles()).toContain(document.activeElement);
  await user.click(screen.getByText('Undo'));
  expect(screen.getByText('Total moves: 0')).toBeInTheDocument();

  // A victory is recorded once, however often its screen comes back.
  solve(tiles(), target);
  await user.click(screen.getByRole('link', { name: 'Me' }));
  await screen.findByRole('heading', { name: 'Me' });
  await user.click(screen.getByRole('link', { name: 'Play' }));
  expect(await screen.findByText(/^Solved in/)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Gradient Game' })).toHaveFocus();
  expect(solves()).toHaveLength(1);
});

test('development numbers follow tiles through swaps and Undo', () => {
  history.replaceState(null, '', '?dev=1');
  const random = vi.spyOn(Math, 'random').mockReturnValue(0);
  try {
    render(<App />);
    fireEvent.click(screen.getByLabelText(/Hard/));
    const row = () =>
      screen
        .getAllByRole('gridcell')
        .slice(0, 6)
        .map((cell) => Number(cell.textContent));
    expect(row()).toEqual([1, 2, 3, 4, 5, 6]);
    fireEvent.click(screen.getByText('Start Classic'));
    expect(row()).toEqual([1, 32, 24, 26, 28, 6]);
    expect(screen.getByText('Seed: v3-6x6-35236fda346627c1c9ffd572-c-0')).toBeVisible();
    fireEvent.click(screen.getByText('32'));
    fireEvent.click(screen.getByText('24'));
    expect(row()).toEqual([1, 24, 32, 26, 28, 6]);
    fireEvent.click(screen.getByText('Undo'));
    expect(row()).toEqual([1, 32, 24, 26, 28, 6]);
    fireEvent.click(screen.getByText('Restart'));
    expect(screen.getByText('Seed: v3-6x6-35236fda346627c1c9ffd572-c-0')).toBeVisible();
    random.mockReturnValue(0.5);
    fireEvent.click(screen.getByText('Shuffle Tiles'));
    expect(screen.getByText('Seed: v3-6x6-35236fda346627c1c9ffd572-c-2147483648')).toBeVisible();
    fireEvent.click(screen.getByText('Reset game'));
    expect(screen.queryByText(/^Seed:/)).toBeNull();
  } finally {
    random.mockRestore();
    history.replaceState(null, '', '/');
  }
});

test('Classic offers a suggested swap and charges two moves for it', () => {
  const random = vi.spyOn(Math, 'random').mockReturnValue(0);
  try {
    const { container } = render(<App />);
    const tiles = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button'),
    );
    const target = tiles.map((t) => t.style.backgroundColor);
    fireEvent.click(screen.getByText('Start Classic'));
    fireEvent.click(screen.getByText('Hint'));
    expect(tiles[1]).toHaveFocus();
    expect(screen.getAllByRole('button', { name: /hinted/ })).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent('row 1, column 2 with row 4, column 2');
    expect(screen.getByText('Hint')).toBeDisabled();
    const moves = solve(tiles, target);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Score: ' + Math.round((1000 * moves) / (moves + 2)) + '/1000',
    );
  } finally {
    random.mockRestore();
  }
});

test('Zen leaves counters out of actions and victory', () => {
  const { container } = render(<App />);
  fireEvent.click(screen.getByLabelText('Zen'));
  const tiles = Array.from(container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button'));
  const target = tiles.map((t) => t.style.backgroundColor);
  const click = (label: string) => fireEvent.click(screen.getByText(label));
  click('Start Zen');
  const opening = tiles.map((t) => t.style.backgroundColor);
  click('Hint');
  fireEvent.click(tiles[1]!);
  fireEvent.click(tiles[2]!);
  expect(container.textContent).not.toMatch(/\d+ moves?|total moves|score|minimum|points/i);
  click('Undo');
  expect(screen.getByRole('status')).toHaveTextContent(/^Undone\.$/);
  solve(tiles, target);
  expect(screen.getByRole('status')).toHaveTextContent(/^Solved!$/);
  click('New puzzle');
  expect(tiles.map((t) => t.style.backgroundColor)).not.toEqual(opening);
  expect(screen.getByText(/Zen · Take your time/)).toBeVisible();
  expect(container.textContent).not.toMatch(/\d+ moves?|total moves|score|minimum|points/i);
});

test('Daily preview rolls over at midnight UTC without a reload', () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date('2026-12-31T23:59:59Z'));
    const { container } = render(<App />);
    fireEvent.click(screen.getByLabelText('Daily'));
    const tiles = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button'),
    );
    const target = tiles.map((t) => t.style.backgroundColor);
    fireEvent.click(screen.getByText('Start Daily'));
    solve(tiles, target);
    fireEvent.click(screen.getByText('Reset game'));
    expect(screen.getByText('Completed today')).toBeVisible();
    expect(screen.getByText('31 December 2026 UTC')).toHaveAttribute('datetime', '2026-12-31');
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.queryByText('Completed today')).toBeNull();
    expect(screen.getByText('Start Daily')).toBeVisible();
    expect(screen.getByText('1 January 2027 UTC')).toHaveAttribute('datetime', '2027-01-01');
  } finally {
    vi.useRealTimers();
  }
});

test('Daily starts by UTC date and keeps its date through a midnight restart', () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date('2026-12-31T23:59:59Z'));
    const { container } = render(<App />);
    fireEvent.click(screen.getByLabelText('Daily'));
    const click = (label: string) => fireEvent.click(screen.getByText(label));
    const tiles = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button'),
    );
    const colors = () => tiles.map((t) => t.style.backgroundColor);
    const target = colors();
    click('Start Daily');
    expect(screen.queryByText('Shuffle Tiles')).toBeNull();
    const opening = colors();
    vi.setSystemTime(new Date('2027-01-01T00:00:00Z'));
    click('Restart');
    expect(colors()).toEqual(opening);
    expect(screen.getByText('31 December 2026 UTC')).toBeVisible();
    solve(tiles, target);
    expect(screen.getByRole('status')).toHaveTextContent('Score: 1000/1000');
    click('Reset game');
    expect(screen.getByText(/Last solved: 2026-12-31/)).toBeVisible();
    click('Start Daily');
    expect(colors()).not.toEqual(opening);
    expect(screen.getByText('1 January 2027 UTC')).toBeVisible();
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
    const saved = JSON.parse(localStorage.getItem('gradient-game.attempts.v3')!);
    expect(saved.Daily).toMatchObject({ day: '2026-12-31', late: true });
  } finally {
    history.replaceState(null, '', '/');
    vi.useRealTimers();
  }
});

test('the name of a Daily appears only once it is solved', () => {
  vi.useFakeTimers({ now: new Date('2026-12-19T12:00Z') });
  try {
    const { container, unmount } = render(<App />);
    const click = (label: string) => fireEvent.click(screen.getByText(label));
    const everything = () => document.title + document.documentElement.outerHTML;
    fireEvent.click(screen.getByLabelText('Daily'));
    const number = (Date.parse('2026-12-19') - Date.parse('2024-01-01')) / 86_400_000 + 1;
    expect(screen.getByText(new RegExp(`^Daily · No. ${number} · `))).toBeVisible();
    const tiles = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button'),
    );
    const target = tiles.map((t) => t.style.backgroundColor);
    expect(everything()).not.toContain('Made-up');
    click('Start Daily');
    fireEvent.click(tiles[1]!);
    fireEvent.click(tiles[2]!);
    expect(everything()).not.toContain('Made-up');
    solve(tiles, target);
    expect(screen.getByRole('status')).toHaveTextContent(/This gradient is called Made-up \d\./);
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
    click('Save favorite');
    unmount();
    render(<App />);
    const favorites = screen.getByText('Favorites').closest('details')!;
    favorites.open = true;
    fireEvent(favorites, new Event('toggle'));
    click('Download PNG');
    expect(names[1]).toBe(names[0]);
    fireEvent.click(screen.getByLabelText('Daily'));
    expect(screen.getByText(/^Daily · No\..* · Made-up \d$/)).toBeVisible();
    expect(screen.getByText('Made-up fact.')).toBeVisible();
  } finally {
    vi.restoreAllMocks();
    vi.useRealTimers();
  }
});

function recordDaily(day: string, today = day) {
  vi.setSystemTime(new Date(today + 'T12:00Z'));
  let game = beginAttempt('Daily', dailyOn(day)!.puzzle, today);
  while (game.phase === 'playing') {
    const [from, position] = hintFor(game.board)!;
    game = gameReducer(game, { type: 'drag', from, position });
  }
  syncProgress(game, false, () => {});
}

// The screen links are links too.
const repairLink = { name: /^Solve .* to keep your/ };

test('a solved Daily shows the week and offers the one day that saves the streak', () => {
  vi.useFakeTimers();
  try {
    // Friday to Monday solved on time, Tuesday missed, today is Wednesday.
    for (const day of ['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21']) recordDaily(day);
    vi.setSystemTime(new Date('2026-12-23T12:00Z'));
    const click = (label: string | RegExp) => fireEvent.click(screen.getByText(label));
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
    expect(screen.queryByRole('link', repairLink)).toBeNull();
    fireEvent.click(screen.getByLabelText('Daily'));
    expect(screen.queryByRole('region', { name: 'Your week' })).toBeNull();
    expect(screen.getByRole('link', repairLink)).toHaveTextContent(
      'Solve 22 December to keep your 5-day streak',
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
    expect(screen.getByText('Streak: 1')).toBeVisible();
    click('Reset game');
    expect(days()).toEqual(week);
    expect(screen.getAllByRole('listitem')[2]).toHaveAttribute('aria-current', 'date');
    expect(screen.getByText('Best: 1000/1000')).toBeVisible();
    expect(screen.getByText('A new gradient arrives at midnight UTC.')).toBeVisible();
    const link = screen.getByRole('link', { name: 'Solve 22 December to keep your 6-day streak' });
    expect(link).toHaveAttribute('href', '?daily=2026-12-22');
    unmount();

    history.replaceState(null, '', link.getAttribute('href'));
    const late = render(<App />);
    play(late.container, '2026-12-22', /Play shared Daily/);
    expect(days()[1]).toBe('Tuesday 22 December, solved');
    expect(screen.getByText('Streak: 6')).toBeVisible();
    expect(screen.queryByRole('link', repairLink)).toBeNull();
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
    const { container } = render(<App />);
    fireEvent.click(screen.getByLabelText('Daily'));
    const tiles = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button'),
    );
    const target = tiles.map((t) => t.style.backgroundColor);
    fireEvent.click(screen.getByText('Start Daily'));
    solve(tiles, target);
    expect(screen.getByText('Completed today')).toBeVisible();
    expect(screen.getByRole('link', repairLink)).toHaveAttribute('href', '?daily=2026-12-22');
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole('status')).toHaveTextContent('Perfect gradient!');
    expect(screen.queryByText('Completed today')).toBeNull();
    expect(screen.getAllByRole('listitem')[3]).toHaveAttribute('aria-current', 'date');
    act(() => {
      vi.advanceTimersByTime(86_400_000);
    });
    expect(screen.getByRole('status')).toHaveTextContent('Perfect gradient!');
    expect(screen.getByRole('link', repairLink)).toHaveAttribute('href', '?daily=2026-12-24');
  } finally {
    vi.useRealTimers();
  }
});

test.each(['victory', 'start'])('a repair in another tab updates the open %s screen', (view) => {
  vi.useFakeTimers();
  try {
    recordDaily('2026-12-21');
    vi.setSystemTime(new Date('2026-12-23T12:00Z'));
    const { container } = render(<App />);
    fireEvent.click(screen.getByLabelText('Daily'));
    const tiles = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button'),
    );
    const target = tiles.map((t) => t.style.backgroundColor);
    fireEvent.click(screen.getByText('Start Daily'));
    solve(tiles, target);
    if (view === 'start') fireEvent.click(screen.getByText('Reset game'));
    const status = screen.getByRole('status').textContent;
    const before = Object.keys(localStorage);
    recordDaily('2026-12-22', '2026-12-23');
    const key = Object.keys(localStorage).find((name) => !before.includes(name))!;
    expect(screen.getByRole('link', repairLink)).toHaveTextContent('Solve 22 December');
    fireEvent(window, new StorageEvent('storage', { key }));
    expect(screen.getByText('Streak: 3')).toBeVisible();
    expect(screen.queryByRole('link', repairLink)).toBeNull();
    // A victory keeps its announcement, also the mention of a new best.
    expect(screen.getByRole('status').textContent).toBe(status);

    // Going back can restore a page that missed the event.
    localStorage.removeItem(key);
    fireEvent(window, new PageTransitionEvent('pageshow', { persisted: true }));
    expect(screen.getByText('Streak: 1')).toBeVisible();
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
        localStorage.removeItem('gradient-game.attempts.v3');
        fireEvent.click(screen.getByText(/Play shared Daily/));
      }
      while (stage === 'won' && screen.queryByText('Hint')) {
        fireEvent.click(screen.getByText('Hint'));
        for (const tile of container.querySelectorAll('[data-hinted=true]')) fireEvent.click(tile);
      }
      if (stage === 'won') expect(screen.getByText('Play again')).toBeVisible();
      if (stage === 'saved') {
        unmount();
        localStorage.setItem('gradient-game.attempts.v3', unfinished);
        render(<App />);
        expect(screen.getByText(/Continue Daily/)).toBeVisible();
      }
      if (stage === 'playing') unfinished = localStorage.getItem('gradient-game.attempts.v3')!;
      await online(site);
      const early = /Play shared|Continue|Keep my game|Restart|Play again/;
      expect(screen.queryByRole('button', { name: early })).toBeNull();
      expect(document.body.textContent).not.toMatch(/2026-12-19|19 December|Made-up/);
      expect(screen.getByRole('button', { name: /^Start/ })).toBeEnabled();
      // The saved game waits for its day.
      if (stage === 'playing' || stage === 'saved')
        expect(localStorage.getItem('gradient-game.waiting.v1.' + day)).toBe(
          JSON.stringify(JSON.parse(unfinished).Daily),
        );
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
  const key = 'gradient-game.attempts.v3';
  const play = (mode: string) => {
    fireEvent.click(screen.getByLabelText(mode));
    fireEvent.click(screen.getByText('Start ' + mode));
    fireEvent.click(screen.getByText('Hint'));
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
      play('Classic');
    };
    // Each case: what this tab shows, then what it does after another tab saved the Daily.
    for (const [prepare, label] of [
      [() => visit('?daily=2026-12-18'), /Play shared Daily/],
      [() => visit('?puzzle=v3-4x4-35236fda346627c1c9ffd572-c-42'), /Play shared puzzle/],
      [visit, 'Start Classic'],
      [() => (visit(), fireEvent.click(screen.getByLabelText('Zen'))), 'Start Zen'],
      [() => (visit(), fireEvent.click(screen.getByLabelText('Daily'))), 'Start Daily'],
      [() => (open(), visit()), /Continue Classic/],
      [open, 'Undo'],
      [open, 'Reset game'],
    ] as const) {
      localStorage.clear();
      prepare();
      localStorage.setItem(key, hidden);
      fireEvent.click(screen.getAllByText(label)[0]!);
      const question = screen.queryByRole('dialog');
      if (question) fireEvent.click(screen.getByText(/^Confirm /));
      visit();
      expect(screen.queryByText(/Continue Daily 2026-12-19/)).toBeNull();
      expect(JSON.stringify({ ...localStorage })).toContain('2026-12-19');
      // Its day begins while the page is open and no other game is saved.
      localStorage.removeItem(key);
      vi.setSystemTime(new Date('2026-12-18T23:59:59Z'));
      visit();
      await act(() => vi.advanceTimersByTimeAsync(1000));
      fireEvent.click(screen.getByText('Continue Daily 2026-12-19'));
      expect(localStorage.getItem(key)).toBe(hidden);
      vi.setSystemTime(new Date('2026-12-18T12:00Z'));
    }

    // Behind another saved game, starting that Daily goes on where it stopped.
    for (const query of ['', '?daily=2026-12-19']) {
      localStorage.clear();
      localStorage.setItem(key, hidden);
      vi.setSystemTime(new Date('2026-12-18T12:00Z'));
      open();
      vi.setSystemTime(new Date('2026-12-19T12:00Z'));
      visit(query);
      expect(screen.getByText(/(Continue|Keep my game ·) Classic/)).toBeVisible();
      if (!query) fireEvent.click(screen.getByLabelText('Daily'));
      fireEvent.click(screen.getByText(query ? /Play shared Daily/ : 'Start Daily'));
      fireEvent.click(screen.getByText(/^Confirm /));
      expect(localStorage.getItem(key)).toBe(hidden);
      expect(localStorage).toHaveLength(1);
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
    fireEvent.click(screen.getByLabelText('Daily'));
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
    expect(screen.getByText(/only the corners until you start/)).toBeVisible();
    fireEvent.click(screen.getByText('Start Daily'));
    expect(tiles().every((tile) => tile.style.backgroundColor)).toBe(true);
    unmount();
    const resumed = render(<App />);
    const cells = screen.getByText(/Continue Daily/).querySelectorAll('i');
    expect(cells).toHaveLength(36);
    expect([...cells].flatMap((cell, i) => (cell.style.backgroundColor ? [i] : []))).toEqual([
      0, 5, 30, 35,
    ]);
    resumed.unmount();
    localStorage.removeItem('gradient-game.attempts.v3');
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
    fireEvent.click(screen.getByLabelText('Daily'));
    expect(screen.getByText(/No Daily for this date/)).toBeVisible();
    expect(screen.queryByRole('grid')).toBeNull();
    expect(screen.getByText('Start Daily')).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Zen'));
    expect(screen.getByText('Start Zen')).toBeEnabled();
  } finally {
    vi.useRealTimers();
  }
});

test('Daily remains playable when browser storage is blocked', () => {
  const storage = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
    throw new Error('blocked');
  });
  try {
    const { container } = render(<App />);
    fireEvent.click(screen.getByLabelText('Daily'));
    const tiles = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button'),
    );
    const target = tiles.map((t) => t.style.backgroundColor);
    fireEvent.click(screen.getByText('Start Daily'));
    expect(screen.getByRole('alert')).toHaveTextContent('save your progress');
    solve(tiles, target);
    expect(screen.getByRole('status')).toHaveTextContent('Score: 1000/1000');
    expect(screen.queryByText('Daily best')).toBeNull();
  } finally {
    storage.mockRestore();
  }
});

test('Continue keeps the Daily opening, date and assistance after undo to zero', () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date('2026-12-31T23:59:59Z'));
    const click = (label: string | RegExp) => fireEvent.click(screen.getByText(label));
    const first = render(<App />);
    click('Hard');
    click('Daily');
    click('Classic');
    expect(screen.getByLabelText(/Hard/)).toBeChecked();
    click('Daily');
    click('Start Daily');
    click('Hint');
    const pair = screen.getAllByRole('button', { name: /hinted/ });
    pair.forEach((button) => fireEvent.click(button));
    click('Undo');
    click('Hint');
    first.unmount();
    const resumed = render(<App />);
    click('Daily');
    expect(screen.getByText(/Today’s puzzle is in progress/)).toBeVisible();
    click('Restart Daily');
    expect(screen.getByRole('dialog')).toHaveTextContent('replace your saved progress');
    click('Cancel');
    resumed.unmount();
    vi.setSystemTime(new Date('2027-01-01T00:00:00Z'));
    render(<App />);
    expect(screen.getByLabelText(/Hard/)).toBeChecked();
    click('Start new Classic');
    click('Cancel');
    click(/Continue Daily 2026-12-31/);
    expect(screen.getByText('Hints: 2')).toBeVisible();
    expect(screen.getByText('Undos: 1')).toBeVisible();
    expect(screen.getByText('Hint')).toBeDisabled();
    expect(screen.getByText('Undo')).toBeDisabled();
    expect(screen.getByText('31 December 2026 UTC')).toBeVisible();
    click('Reset game');
    expect(localStorage.getItem('gradient-game.attempts.v3')).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});

test('Classic replays improve the best only for their difficulty', () => {
  const { container } = render(<App />);
  const tiles = Array.from(container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button'));
  const target = tiles.map((t) => t.style.backgroundColor);
  const click = (label: string) => fireEvent.click(screen.getByText(label));
  click('Start Classic');
  click('Hint');
  solve(tiles, target);
  // A first solve has nothing to beat.
  expect(screen.queryByText('Personal best')).toBeNull();
  click('Play again');
  solve(tiles, target);
  expect(screen.getByText('Personal best')).toBeVisible();
  click('Reset game');
  expect(screen.getByText('Best on Easy: 1000/1000')).toBeVisible();
  click('Medium');
  expect(screen.queryByText(/Best on/)).toBeNull();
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
    const { container } = render(<App />);
    fireEvent.click(screen.getByText('Zen'));
    const tiles = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button'),
    );
    const target = tiles.map((t) => t.style.backgroundColor);
    fireEvent.click(screen.getByText('Start Zen'));
    fireEvent.click(screen.getByText('Share puzzle'));
    await Promise.resolve();
    expect(writeText).not.toHaveBeenCalled();
    solve(tiles, target);
    fireEvent.click(screen.getByText('Share result'));
    await screen.findByText('Result copied.');
    expect(writeText.mock.calls[0]?.[0]).toMatch(
      /Zen .*Solved!.*\n.*puzzle=v3-4x4-35236fda346627c1c9ffd572-c-\d+$/,
    );
    expect(writeText.mock.calls[0]?.[0]).not.toMatch(/moves|hints|undos|score/i);
  } finally {
    vi.unstubAllGlobals();
  }
});
