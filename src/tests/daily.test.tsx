import { beforeEach, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import App from '../App';
import { dailyOn, firstDay } from '../features/game/daily';
import { hintFor } from '../features/game/engine/classic';
import { beginAttempt, gameReducer } from '../features/game/engine/game';
import { addFriend } from '../features/game/saved/friend';
import {
  fresh,
  attemptKey,
  boardTiles,
  rgb,
  find,
  begin,
  solves,
  solve,
  recordDaily,
  repairLink,
} from './helpers';

beforeEach(fresh);

let unfinished = '';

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

test('a link from a friend waits for its Daily, also past midnight and behind a game', () => {
  vi.useFakeTimers({ now: new Date('2026-12-20T12:00Z') });
  const { puzzle } = dailyOn('2026-12-20')!;
  let game = beginAttempt('Daily', puzzle);
  while (game.phase === 'playing') {
    const [from, position] = hintFor(game.board)!;
    game = gameReducer(game, { type: 'drag', from, position });
  }
  const url = new URL('/?daily=2026-12-20', location.href);
  addFriend(url, game.history);
  const waits = 'Your friend’s fingerprint waits for you at the end.';
  try {
    for (const playing of [false, true]) {
      localStorage.clear();
      localStorage.setItem('gradient-game.intro.v1', 'true');
      vi.setSystemTime(new Date('2026-12-19T23:59:58Z'));
      history.replaceState(null, '', url);
      render(<App />);
      if (playing) begin('Zen');
      expect(screen.queryByText(waits)).toBeNull();
      expect(document.body.textContent).not.toContain('Play shared');
      act(() => vi.advanceTimersByTime(5000));
      if (playing) {
        expect(screen.queryByText(waits)).toBeNull();
        fireEvent.click(screen.getByRole('link', { name: 'Gradient Game' }));
      }
      expect(screen.getByText(waits)).toBeVisible();
      if (!playing) {
        fireEvent.click(screen.getByText(/Play shared Daily/));
        const { friend } = JSON.parse(localStorage.getItem(attemptKey('Daily'))!);
        expect(friend).toBe(url.searchParams.get('swaps'));
      } else {
        // Leaving it is an answer too.
        fireEvent.click(find('Back to start'));
        expect(screen.queryByText(waits)).toBeNull();
        expect(location.search).toBe('');
      }
      cleanup();
    }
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
