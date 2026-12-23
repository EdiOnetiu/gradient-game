import { beforeEach, expect, test, vi } from 'vitest';
import fixture from './engine/fixtures/puzzles.json';
import { hintFor } from './engine/classic';
import { beginAttempt, dailyPuzzle, gameReducer, initialState, modes } from './engine/game';
import { parsePuzzle } from './engine/puzzleId';
import {
  favorites,
  updateFavorite,
  challengeFromUrl,
  loadAttempt,
  records,
  removeOldProgress,
  saveAttempt,
  syncProgress,
} from './progress';

beforeEach(() => localStorage.clear());

const easy = 'v3-4x4-35236fda346627c1c9ffd572-c-0';
const attemptsKey = 'gradient-game.attempts.v3';

test('saves an unfinished game under its mode and restores it', () => {
  const start = beginAttempt('Shared', parsePuzzle('v3-4x6-35236fda346627c1c9ffd572-c-5')!);
  const game = gameReducer(start, { type: 'drag', from: 1, position: 2 });
  expect(saveAttempt(game)).toBe(true);
  expect(Object.keys(JSON.parse(localStorage.getItem(attemptsKey)!))).toEqual(['Shared']);
  expect(loadAttempt()).toEqual(game);
  saveAttempt(initialState);
  expect(localStorage.getItem(attemptsKey)).toBeNull();
});

test('rejects broken, incompatible and illegal attempts', () => {
  const game = { id: easy, history: [], hints: 0, undos: 0, activeHint: false };
  localStorage.setItem(attemptsKey, JSON.stringify({ Classic: game }));
  expect(loadAttempt()?.puzzle.id).toBe(easy);
  for (const raw of [
    '{',
    '7',
    '[]',
    JSON.stringify({ Other: game }),
    JSON.stringify({ Daily: game }),
    JSON.stringify({ Daily: { ...game, day: '2026-12-20' } }),
    ...[
      { id: easy.replace('v3', 'v4') },
      { id: [easy] },
      { history: [[0, 1]] },
      { history: [[1, 16]] },
      { undos: -1 },
    ].map((change) => JSON.stringify({ Classic: { ...game, ...change } })),
  ]) {
    localStorage.setItem(attemptsKey, raw);
    expect(loadAttempt()).toBeNull();
  }
});

test('links open a Daily by date or a shared puzzle by ID', () => {
  const parse = (query: string) =>
    challengeFromUrl(new URL('https://example.org/?' + query), '2026-12-20');
  expect(parse('daily=2026-12-19')).toMatchObject({
    mode: 'Daily',
    puzzle: { day: '2026-12-19', seed: 20261219 },
  });
  expect(parse('puzzle=v3-4x6-35236fda346627c1c9ffd572-c-4294967295')).toMatchObject({
    mode: 'Shared',
    puzzle: { width: 4, height: 6, locks: 'corners' },
  });
  for (const bad of [
    '',
    'daily=',
    'daily=2026-12-21',
    'daily=2026-02-30',
    'daily=20261219',
    'daily=2026-12-21&puzzle=' + easy,
    ...fixture.invalid.map((id) => 'puzzle=' + encodeURIComponent(id)),
  ])
    expect(parse(bad)).toBeNull();
});

test('removes only the old keys', () => {
  const old = ['attempt.v2', 'scores', 'size', 'favorites.v1', 'daily', 'scores.v3'];
  const kept = ['preferences', 'attempts.v3', 'solves.v1', 'size.v3', 'favorites.v3'];
  for (const name of [...old, ...kept]) localStorage.setItem('gradient-game.' + name, '1');
  localStorage.setItem('other-app', '1');
  removeOldProgress();
  for (const name of old) expect(localStorage.getItem('gradient-game.' + name)).toBeNull();
  for (const name of kept) expect(localStorage.getItem('gradient-game.' + name)).toBe('1');
  expect(localStorage.getItem('other-app')).toBe('1');
});

const solvesKey = 'gradient-game.solves.v1';
const stored = () => JSON.parse(localStorage.getItem(solvesKey)!);

function win(game: typeof initialState) {
  while (game.phase === 'playing') {
    const [from, position] = hintFor(game.board)!;
    game = gameReducer(game, { type: 'drag', from, position });
  }
  return game;
}

function finish(game: typeof initialState, at = '2026-12-20', patterns = false) {
  const report = vi.fn();
  vi.useFakeTimers({ now: new Date(at) });
  try {
    syncProgress(win(game), patterns, report);
  } finally {
    vi.useRealTimers();
  }
  return report.mock.calls;
}

const daily = (day: string, today = day) => beginAttempt('Daily', dailyPuzzle(day), today);

test('records every mode once in the agreed format and clears the unfinished game', () => {
  const puzzle = parsePuzzle('v3-8x8-35236fda346627c1c9ffd572-c-7')!;
  for (const mode of [...modes, 'Shared'] as const) {
    const game = mode === 'Daily' ? daily('2026-12-20') : beginAttempt(mode, puzzle);
    saveAttempt(game);
    expect(finish({ ...game, hints: 1, undos: 2 }, '2026-12-20T12:00Z', true)).toEqual([[false]]);
    expect(localStorage.getItem(attemptsKey)).toBeNull();
  }
  expect(stored().map((solve: { mode: string }) => solve.mode)).toEqual([...modes, 'Shared']);
  const { swaps, ...solve } = stored()[2];
  expect(solve).toEqual({
    id: dailyPuzzle('2026-12-20').id,
    mode: 'Daily',
    day: '2026-12-20',
    at: Date.parse('2026-12-20T12:00Z'),
    hints: 1,
    undos: 2,
    patterns: true,
  });
  // 0-9 a-z A-Z - _ covers all 64 positions.
  const history = win(beginAttempt('Classic', puzzle)).history;
  const alphabet = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';
  expect(stored()[0].swaps).toBe(history.map(([x, y]) => alphabet[x]! + alphabet[y]!).join(''));
  expect(swaps).toMatch(/^([0-9a-o]{2})+$/);
});

test('best scores come from Classic by size and Daily by puzzle', () => {
  const puzzle = parsePuzzle(easy)!;
  finish(beginAttempt('Zen', puzzle));
  finish(beginAttempt('Shared', puzzle));
  expect(records('2026-12-20').best).toEqual({});
  const game = beginAttempt('Classic', puzzle);
  const moves = win(game).history.length;
  const worse = Math.round((1000 * moves) / (moves + 2));
  finish({ ...game, hints: 1 });
  expect(records('2026-12-20').best).toEqual({ 4: worse });
  finish(game);
  finish({ ...game, hints: 1 });
  finish(daily('2026-12-20'));
  expect(records('2026-12-20').best).toEqual({ 4: 1000, [dailyPuzzle('2026-12-20').id]: 1000 });
});

test('a Daily finished after midnight counts, one begun late is marked and only repairs', () => {
  finish(daily('2026-12-14'), '2026-12-15T00:10Z');
  expect(stored()[0]).not.toHaveProperty('late');
  expect(records('2026-12-15')).toMatchObject({ last: '2026-12-14', streak: 1 });
  finish(daily('2026-12-17'), '2026-12-17T12:00Z');
  expect(records('2026-12-17').streak).toBe(1);
  finish(daily('2026-12-16', '2026-12-17'), '2026-12-17T13:00Z');
  expect(stored()[2].late).toBe(true);
  expect(records('2026-12-17').streak).toBe(2);
  // The week's one repair is used.
  finish(daily('2026-12-15', '2026-12-17'), '2026-12-17T14:00Z');
  expect(records('2026-12-17').streak).toBe(2);
  // A solve dated in the future waits for its day.
  finish(daily('2026-12-18'), '2026-12-17T15:00Z');
  expect(records('2026-12-17')).toMatchObject({ last: '2026-12-17', streak: 2 });
});

test('an unfinished game remembers that it began late', () => {
  const late = daily('2026-12-19', '2026-12-20');
  expect(late.late).toBe(true);
  saveAttempt(late);
  expect(loadAttempt()).toEqual(late);
  saveAttempt(daily('2026-12-20'));
  expect(loadAttempt()?.late).toBe(false);
  const url = new URL('https://example.org/?daily=2026-12-19');
  expect(challengeFromUrl(url, '2026-12-20')?.late).toBe(true);
  expect(challengeFromUrl(url, '2026-12-19')?.late).toBe(false);
});

test('skips damaged solves, keeps the good ones and deletes nothing', () => {
  finish(daily('2026-12-20'));
  const [good] = stored();
  const damaged = [
    null,
    7,
    'solve',
    ...[
      { id: 'v2-5-42' },
      { id: [good.id] },
      { mode: 'Other' },
      { mode: 'Classic' },
      { day: undefined },
      { day: '2026-02-29' },
      { at: '1' },
      { at: -1 },
      { swaps: '' },
      { swaps: good.swaps + '1' },
      { swaps: good.swaps.slice(2) },
      { swaps: '01' + good.swaps },
      { swaps: '1!' + good.swaps },
      { swaps: good.swaps + '1212' },
      { hints: -1 },
      { undos: 0.5 },
      { late: 'yes' },
      { patterns: 1 },
    ].map((change) => ({ ...good, ...change })),
  ];
  for (const entry of damaged) {
    localStorage.setItem(solvesKey, JSON.stringify([entry]));
    expect(records('2026-12-20')).toMatchObject({ best: {}, last: undefined, streak: 0 });
  }
  const list = JSON.parse(JSON.stringify([...damaged, good]));
  localStorage.setItem(solvesKey, JSON.stringify(list));
  expect(records('2026-12-20')).toMatchObject({ last: '2026-12-20', streak: 1 });
  finish(beginAttempt('Zen', parsePuzzle(easy)!));
  expect(stored().slice(0, -1)).toEqual(list);
});

test('an unreadable or unwritable list is left alone and keeps the unfinished game', () => {
  const game = beginAttempt('Classic', parsePuzzle(easy)!);
  for (const raw of ['{', '{}', 'null']) {
    localStorage.setItem(solvesKey, raw);
    saveAttempt(game);
    expect(finish(game)).toEqual([[true]]);
    expect(localStorage.getItem(solvesKey)).toBe(raw);
    expect(records('2026-12-20')).toMatchObject({ best: {}, streak: 0 });
    expect(loadAttempt()).toEqual(game);
  }
  localStorage.removeItem(solvesKey);
  const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error('full');
  });
  try {
    expect(finish(game)).toEqual([[true]]);
    expect(loadAttempt()).toEqual(game);
  } finally {
    full.mockRestore();
  }
});

test('favorites preserve other artwork and refuse to overwrite corrupt storage', () => {
  const puzzle = parsePuzzle('v3-5x5-35236fda346627c1c9ffd572-c-42')!;
  const original = { puzzle, history: [] };
  const stored = { id: puzzle.id, history: [] };
  const key = 'gradient-game.favorites.v3';
  expect(updateFavorite(original)).toBe(true);
  expect(updateFavorite(original)).toBe(true);
  expect(favorites()).toEqual([original]);
  for (const raw of [
    '{',
    '{}',
    JSON.stringify([{ ...stored, history: [[0, 1]] }]),
    JSON.stringify([{ ...stored, history: [[1, 2]] }]),
  ]) {
    localStorage.setItem(key, raw);
    expect(favorites()).toBeNull();
    expect(updateFavorite(original)).toBe(false);
    expect(localStorage.getItem(key)).toBe(raw);
  }
  localStorage.clear();
  const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('full');
  });
  try {
    expect(updateFavorite(original)).toBe(false);
  } finally {
    full.mockRestore();
  }
});
