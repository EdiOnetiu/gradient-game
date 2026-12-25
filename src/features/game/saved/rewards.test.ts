import { beforeEach, expect, test, vi } from 'vitest';
import { today } from './clock';
import { beginAttempt, gameReducer } from '../engine/game';
import { hintFor } from '../engine/classic';
import { dailyOn, firstDay } from '../daily';
import { addProgress, exportProgress, readProgress } from './saveFile';
import { records, syncProgress } from './progress';

beforeEach(() => localStorage.clear());

function record(day: string, now = day) {
  vi.setSystemTime(new Date(now + 'T12:00Z'));
  let game = beginAttempt('Daily', dailyOn(day)!.puzzle, now);
  while (game.phase === 'playing') {
    const [from, position] = hintFor(game.board)!;
    game = gameReducer(game, { type: 'drag', from, position });
  }
  syncProgress(game, false, () => {});
}

test('gradients open at exactly 7, 30 and 100 days and survive an import', () => {
  vi.useFakeTimers();
  try {
    const nth = (n: number) =>
      new Date(Date.parse(firstDay) + n * 86_400_000).toISOString().slice(0, 10);
    const reached = () => records(today()).reached.map(({ days }) => days);
    for (let n = 1; n <= 100; n++) {
      record(nth(n - 1));
      expect(reached()).toEqual([7, 30, 100].filter((days) => days <= n));
    }
    const file = readProgress(exportProgress()!);
    localStorage.clear();
    expect(reached()).toEqual([]);
    addProgress(file as Record<string, unknown>, true);
    expect(reached()).toEqual([7, 30, 100]);

    // What a file has reached also joins what this device has already seen.
    localStorage.clear();
    localStorage.setItem('gradient-game.seen.v1', '{"badges":{"regular":1}}');
    addProgress({ 'gradient-game.seen.v1': { gradients: [30] } }, false);
    expect(reached()).toEqual([30]);
  } finally {
    vi.useRealTimers();
  }
});

test('a repaired day opens the gradient and is marked', () => {
  vi.useFakeTimers();
  try {
    const day = (n: number) =>
      new Date(Date.parse(firstDay) + n * 86_400_000).toISOString().slice(0, 10);
    for (const n of [0, 1, 2, 4, 5, 6]) record(day(n));
    expect(records(today()).reached).toEqual([]);
    record(day(3), day(6));
    const { reached, run } = records(today());
    expect(reached.map(({ name }) => name)).toEqual(['Seven Days']);
    expect(run.filter(({ repaired }) => repaired).map((one) => one.day)).toEqual([day(3)]);
  } finally {
    vi.useRealTimers();
  }
});
