import { beforeEach, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import App from '../App';
import { today } from '../features/game/saved/clock';
import { attemptKey, begin, boardTiles, find, fresh, played, record } from './helpers';
import { dailyOn } from '../features/game/daily';
import { beginAttempt } from '../features/game/engine/game';
import { writeSwaps } from '../features/game/saved/attempts';
import { chapters } from '../features/game/levels/levels';

beforeEach(() => {
  fresh();
  history.replaceState(null, '', '/');
});

const click = (label: string | RegExp) => fireEvent.click(find(label));
const swapTwo = () => {
  fireEvent.click(boardTiles()[1]!);
  fireEvent.click(boardTiles()[2]!);
};
const go = (hash: string) => {
  location.hash = hash;
  fireEvent(window, new HashChangeEvent('hashchange'));
};
const profileKey = 'gradient-game.profile.v1';
const settingsKey = 'gradient-game.preferences';

// The browser refuses to store keys that begin like this, until the returned function is called.
function refuse(prefix: string) {
  const write = Storage.prototype.setItem;
  const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (name, value) {
    if (name.startsWith(prefix)) throw Error('full');
    write.call(localStorage, name, value);
  });
  return () => full.mockRestore();
}

const puzzle = '?puzzle=v3-4x6-1f3f9a8a5ae018b0c8becfff-c-107';
function openCopied(link: string) {
  click('Open a copied link');
  fireEvent.change(screen.getByRole('textbox', { name: 'Link' }), { target: { value: link } });
  fireEvent.submit(screen.getByRole('textbox', { name: 'Link' }).closest('form')!);
}

test('a copied link keeps a game and a nickname that could not be saved', () => {
  vi.stubGlobal(
    'navigator',
    Object.create(navigator, { standalone: { value: true }, maxTouchPoints: { value: 5 } }),
  );
  const again = refuse('gradient-game.');
  try {
    render(<App />);
    go('#me');
    click('Edit profile');
    fireEvent.change(screen.getByLabelText('Nickname'), { target: { value: 'Jo' } });
    go('#');
    click('Start Zen');
    swapTwo();
    const board = boardTiles().map((tile) => tile.style.backgroundColor);
    click('Back to start');
    openCopied(location.origin + '/' + puzzle);
    expect(location.search).toBe(puzzle);
    expect(find('Play shared puzzle · 4×6')).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveTextContent('couldn’t save');
    click('Back to start');
    expect(location.search).toBe('');
    click(/^Continue Zen/);
    expect(boardTiles().map((tile) => tile.style.backgroundColor)).toEqual(board);
    go('#me');
    expect(screen.getByRole('heading', { name: 'Jo' })).toBeVisible();
  } finally {
    again();
    vi.unstubAllGlobals();
  }
});

test('an older Daily keeps a game under way that could not be saved', () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-26T12:00Z') });
  const again = refuse(attemptKey(''));
  try {
    render(<App />);
    click('Start Zen');
    swapTwo();
    go('#me/days');
    const older = within(screen.getByRole('grid'))
      .getAllByRole('link')
      .find((link) => link.getAttribute('href')!.startsWith('?daily='))!;
    fireEvent.click(older);
    expect(location.search).toBe(older.getAttribute('href'));
    expect(find(/^Play shared Daily/)).toBeVisible();
    click('Back to start');
    expect(find(/^Continue Zen/)).toBeVisible();
  } finally {
    again();
    vi.useRealTimers();
  }
});

test('today’s Daily opens from Days while another game is on screen', () => {
  render(<App />);
  const link = () =>
    within(screen.getByRole('grid'))
      .getAllByRole('link')
      .find((one) => one.closest('[aria-current]'))!;
  go('#me/days');
  expect(link()).toHaveAttribute('href', '#');
  go('#');
  begin('Zen');
  go('#me/days');
  expect(link()).toHaveAttribute('href', '?daily=' + today());
  go('#');
  click('Back to start');
  begin('Daily');
  go('#me/days');
  expect(link()).toHaveAttribute('href', '#');
});

test('only what could not be saved is tried again', () => {
  render(<App />);
  const again = refuse(profileKey);
  const type = (value: string) =>
    fireEvent.change(screen.getByLabelText('Nickname'), { target: { value } });
  try {
    go('#me');
    click('Edit profile');
    type('J');
    // Another tab chooses a theme and makes a move.
    localStorage.setItem(settingsKey, '{"theme":"dark"}');
    localStorage.setItem(attemptKey('Classic'), 'null');
    fireEvent(window, new StorageEvent('storage', { key: attemptKey('Classic') }));
    expect(screen.getByLabelText('Nickname')).toHaveValue('J');
    expect(screen.getByRole('alert')).toHaveTextContent('couldn’t save your settings');
  } finally {
    again();
  }
  type('Jo');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(JSON.parse(localStorage.getItem(profileKey)!)).toEqual({ name: 'Jo' });
  expect(localStorage.getItem(settingsKey)).toBe('{"theme":"dark"}');
});

test('a hemisphere that could not be saved does not change', () => {
  record(beginAttempt('Zen', chapters[0]!.levels[0]!.puzzle));
  localStorage.setItem('gradient-game.south.v1', 'false');
  go('#me/seasons');
  render(<App />);
  const again = refuse('gradient-game.south.v1');
  click(/^Change/);
  again();
  expect(screen.getByText('Seasons of the north')).toBeVisible();
  expect(screen.getByRole('alert')).toHaveTextContent('couldn’t save your settings');
  click(/^Change/);
  expect(screen.getByText('Seasons of the south')).toBeVisible();
  expect(screen.queryByRole('alert')).toBeNull();
});

test('Restart Daily keeps the friend of the same day only', () => {
  const day = today();
  const swaps = writeSwaps(played(beginAttempt('Daily', dailyOn(day)!.puzzle)).history);
  const friend = () => JSON.parse(localStorage.getItem(attemptKey('Daily'))!).friend;
  history.replaceState(null, '', `?daily=${day}&swaps=${swaps}`);
  render(<App />);
  // An invitation that was put away gives nothing.
  click('Back to start');
  click('Start Daily');
  expect(friend()).toBeUndefined();
  click('Back to start');
  const saved = JSON.parse(localStorage.getItem(attemptKey('Daily'))!);
  localStorage.setItem(attemptKey('Daily'), JSON.stringify({ ...saved, friend: swaps }));
  click('Restart Daily');
  expect(friend()).toBe(swaps);
  click('Back to start');
  const other = beginAttempt('Daily', dailyOn('2026-12-21')!.puzzle);
  localStorage.setItem(
    attemptKey('Daily'),
    JSON.stringify({ ...saved, id: other.puzzle.id, day: '2026-12-21', friend: swaps }),
  );
  fireEvent(window, new StorageEvent('storage', { key: attemptKey('Daily') }));
  click('Start Daily');
  expect(friend()).toBeUndefined();
});
