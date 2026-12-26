import { StrictMode } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import App from '../App';
import { dailyOn } from '../features/game/daily';
import { hintFor } from '../features/game/engine/classic';
import { beginAttempt, gameReducer } from '../features/game/engine/game';
import { parsePuzzle } from '../features/game/engine/puzzleId';
import { chapters } from '../features/game/levels/levels';
import { exportProgress, readProgress } from '../features/game/saved/saveFile';
import { syncProgress } from '../features/game/saved/progress';
import { fresh, find, solve, recordDaily, record, repairLink } from './helpers';

beforeEach(fresh);

const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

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
    // Every part keeps its place before it has anything.
    open('#me/finds');
    for (const text of [/^They come/, /^Your numbers/])
      expect(screen.getByText(text)).toBeVisible();
    open('#me');
    for (const text of [/^Every gradient you restore/, /^Gradients you add/])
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
    history.replaceState(null, '', '/#me/finds');
    render(<App />);
    const shelf = within(screen.getByRole('region', { name: 'Badges' }));
    expect(shelf.getAllByRole('listitem')).toHaveLength(1);
    // The title and the shelf.
    expect(screen.getAllByText('Big Picture', { selector: 'p, button > span' })).toHaveLength(2);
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

test('the hemisphere follows another tab', () => {
  record(beginAttempt('Zen', chapters[0]!.levels[0]!.puzzle));
  localStorage.setItem('gradient-game.south.v1', 'false');
  history.replaceState(null, '', '/#me/seasons');
  try {
    render(<App />);
    const filled = () => screen.getByText('1 of 30').previousSibling!.textContent;
    const before = filled();
    expect(screen.getByText('Seasons of the north')).toBeVisible();
    localStorage.setItem('gradient-game.south.v1', 'true');
    fireEvent(window, new StorageEvent('storage', { key: 'gradient-game.south.v1' }));
    expect(screen.getByText('Seasons of the south')).toBeVisible();
    // The day played hangs in the other season.
    expect(filled()).not.toBe(before);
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
    leave = show('#me/finds');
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
    history.replaceState(null, '', '#me/days');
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
    fireEvent.click(within(month).getByRole('button', { name: 'Your November' }));
    expect(
      screen.getByRole('img', { name: 'Poster: November 2026. 12 gradients restored' }),
    ).toBeInTheDocument();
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
    leave = show('#me/days');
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
    show('#me/days');
    expect(screen.getByText('Your longest: 7-day streak')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Seven Days, not solved' })).toBeVisible();
  } finally {
    history.replaceState(null, '', '/');
    vi.useRealTimers();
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
