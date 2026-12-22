import { beforeEach, expect, test, vi } from 'vitest';
import {
  favorites,
  updateFavorite,
  challengeFromUrl,
  loadAttempt,
  recordBest,
  records,
} from './progress';

beforeEach(() => localStorage.clear());

test('Daily deduplicates retries, credits a legacy solve once and handles late solves', () => {
  localStorage.setItem('gradient-game.daily', '2024-02-28');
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
  localStorage.setItem('gradient-game.daily', '9999-99-99');
  localStorage.setItem('gradient-game.scores', '{"2026-02-29":1000,"4":1001}');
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

test('rejects broken, incompatible and illegal attempts', () => {
  const game = {
    mode: 'Classic',
    id: 'v2-4-0',
    history: [],
    hints: 0,
    undos: 0,
    activeHint: false,
  };
  for (const raw of [
    '{',
    ...[
      { id: 'v1-0' },
      { mode: 'Daily' },
      { history: [[0, 1]] },
      { history: [[1, 16]] },
      { undos: -1 },
    ].map((change) => JSON.stringify({ ...game, ...change })),
  ]) {
    localStorage.setItem('gradient-game.attempt.v2', raw);
    expect(loadAttempt()).toBeNull();
  }
});

test('challenge links validate version, mode, size, seed and UTC date together', () => {
  const parse = (value: string) =>
    challengeFromUrl(new URL('https://example.org/?challenge=' + value), '2026-12-20');
  expect(parse('Daily/v2-5-20261219/2026-12-19')?.puzzle?.day).toBe('2026-12-19');
  expect(parse('Zen/v2-6-4294967295')?.mode).toBe('Zen');
  for (const bad of [
    'Classic/v1-0',
    'Zen/v2-6-4294967296',
    'Other/v2-4-1',
    'Daily/v2-5-20261221/2026-12-21',
    'Daily/v2-5-20260230/2026-02-30',
    'Daily/v2-5-1/2026-12-19',
    'Daily/v2-4-20261219/2026-12-19',
    'Classic/v2-4-1/extra',
  ])
    expect(parse(bad)).toBeNull();
});

test('favorites preserve other artwork and refuse to overwrite corrupt storage', () => {
  const original = { id: 'v2-5-42', size: 5, history: [] } as const;
  const key = 'gradient-game.favorites.v1';
  expect(updateFavorite(original)).toBe(true);
  expect(updateFavorite(original)).toBe(true);
  expect(favorites()).toEqual([original]);
  for (const raw of [
    '{',
    '{}',
    JSON.stringify([{ ...original, history: [[0, 1]] }]),
    JSON.stringify([{ ...original, history: [[1, 2]] }]),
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
