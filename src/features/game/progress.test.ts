import { beforeEach, expect, test, vi } from 'vitest';
import fixture from './engine/fixtures/puzzles.json';
import { beginAttempt, gameReducer, initialState } from './engine/game';
import { parsePuzzle } from './engine/puzzleId';
import {
  favorites,
  updateFavorite,
  challengeFromUrl,
  loadAttempt,
  recordBest,
  records,
  removeOldProgress,
  saveAttempt,
  syncProgress,
} from './progress';

beforeEach(() => localStorage.clear());

test('Daily deduplicates retries and handles late solves', () => {
  recordBest('2024-02-28', 700);
  expect(records('2024-02-29').streak).toBe(1);
  recordBest('2024-03-01', 950);
  recordBest('2024-03-01', 900);
  recordBest('2024-02-29', 800);
  expect(records('2024-03-01')).toMatchObject({
    last: '2024-03-01',
    streak: 3,
    best: { '2024-03-01': 950 },
  });
  expect(records('2024-03-03').streak).toBe(0);
});

test('bad dates and malformed scores cannot mask a new Daily solve', () => {
  localStorage.setItem('gradient-game.scores.v3', '{"2026-02-29":1000,"9999-99-99":1000,"4":1001}');
  expect(records('2026-03-01').best).toEqual({});
  recordBest('2026-03-01', 999);
  expect(records('2026-03-01')).toMatchObject({ last: '2026-03-01', streak: 1 });
});

test('unavailable writes do not interrupt play', () => {
  const fail = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error('full');
  });
  try {
    recordBest('4', 1000);
    expect(records('2026-12-20').best).toEqual({});
  } finally {
    fail.mockRestore();
  }
});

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
  const old = ['attempt.v2', 'scores', 'size', 'favorites.v1', 'daily'];
  const kept = ['preferences', 'attempts.v3', 'scores.v3', 'size.v3', 'favorites.v3'];
  for (const name of [...old, ...kept]) localStorage.setItem('gradient-game.' + name, '1');
  localStorage.setItem('other-app', '1');
  removeOldProgress();
  for (const name of old) expect(localStorage.getItem('gradient-game.' + name)).toBeNull();
  for (const name of kept) expect(localStorage.getItem('gradient-game.' + name)).toBe('1');
  expect(localStorage.getItem('other-app')).toBe('1');
});

test('a shared solve leaves personal bests alone', () => {
  const start = beginAttempt('Shared', parsePuzzle(easy)!);
  syncProgress({ ...start, phase: 'won' }, 1000, () => {});
  expect(records('2026-12-20').best).toEqual({});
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
