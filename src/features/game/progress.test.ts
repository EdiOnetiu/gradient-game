import { beforeEach, expect, test, vi } from 'vitest';
import { loadAttempt, recordBest, records } from './progress';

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
