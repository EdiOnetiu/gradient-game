import { expect, test } from 'vitest';
import { doubleFixes } from './engine/fingerprint';
import { openingOf, parsePuzzle } from './engine/puzzleId';
import { doublesOf, moodOf, startsOf, typeOf, yearOf, type AboutSolve } from './habits';

const now = new Date(2026, 5, 20, 12);
const vivid = '35236fda346627c1c9ffd572';
const puzzle = (seed = 42, size = '4x4', corners = vivid) =>
  parsePuzzle(`v3-${size}-${corners}-c-${seed}`)!;
// Brings one tile home after the other.
function solution(of = puzzle()) {
  const board = [...openingOf(of)];
  const swaps: [number, number][] = [];
  for (let i = 0; i < board.length; i++)
    if (board[i] !== i) {
      const from = board.indexOf(i);
      [board[i], board[from]] = [board[from]!, board[i]!];
      swaps.push([i, from]);
    }
  return swaps;
}
const solve = (news: Partial<AboutSolve> = {}): AboutSolve => ({
  puzzle: puzzle(),
  history: solution(news.puzzle),
  hints: 0,
  undos: 0,
  minimum: solution(news.puzzle).length,
  at: now.getTime(),
  ...news,
});
const days = (count: number) => new Date(2026, 5, 20 - count, 12).getTime();

test('a double fix brings both tiles home', () => {
  const swaps = solution();
  // The last swap always does.
  expect(doubleFixes(puzzle(), swaps)).toBeGreaterThanOrEqual(1);
  expect(doubleFixes(puzzle(), swaps.slice(0, -1))).toBe(doubleFixes(puzzle(), swaps) - 1);
  // Taking it apart and doing it again counts again, because it was seen again.
  const again = [...swaps, swaps.at(-1)!, swaps.at(-1)!];
  expect(doubleFixes(puzzle(), again)).toBe(doubleFixes(puzzle(), swaps) + 1);
});

test('double fixes add up and the best round is the one with the most', () => {
  const [a, b] = [solve(), solve({ puzzle: puzzle(7, '6x6') })];
  const counts = [a, b].map((one) => doubleFixes(one.puzzle, one.history));
  expect(doublesOf([a, b])).toMatchObject({
    sum: counts[0]! + counts[1]!,
    most: Math.max(...counts),
  });
});

test('the player type follows hints, undos and moves of the latest solves', () => {
  const swaps = solution();
  const times = (more: number) => Array.from({ length: more }, () => swaps).flat();
  const five = (news: Partial<AboutSolve>) => Array.from({ length: 5 }, () => solve(news));
  expect(typeOf(five({}))).toBe('Careful Observer');
  expect(typeOf(five({ history: times(2) }))).toBe('Bold Swapper');
  expect(typeOf(five({ minimum: swaps.length / 1.3 }))).toBe('Calm Wanderer');
  expect(typeOf(five({ undos: 1 }))).toBe('Thoughtful Tinkerer');
  expect(typeOf(five({ hints: 1, undos: 1 }))).toBe('Curious Explorer');
  // Thirty newer ones hide the old ones.
  const newer = Array.from({ length: 30 }, () => solve({ at: now.getTime() + 1 }));
  expect(typeOf([...five({ hints: 90 }), ...newer])).toBe('Careful Observer');
});

test('first swaps of boards of different sizes glow on one grid', () => {
  const start = (size: string, swap: [number, number]) =>
    solve({ puzzle: puzzle(1, size), history: [swap] });
  expect(startsOf([start('4x4', [5, 6]), start('7x7', [24, 25])])).toMatchObject({
    place: 'Middle',
  });
  const { glow, place } = startsOf([start('6x6', [32, 33])]);
  expect(place).toBe('Bottom');
  expect(glow.flatMap((value, i) => (value > 0.01 ? [i] : []))).toEqual([32, 33]);
  expect(Math.max(...glow)).toBe(1);
});

test('the color mood mixes a month and needs three gradients', () => {
  const others = ['1b7f5cf08a243b5bdbffe3ec', '0a4d8c2bb3a3f2b134ed553b', vivid];
  const month = others.map((corners, i) => solve({ puzzle: puzzle(i, '5x5', corners) }));
  const mood = moodOf(month, now)!;
  expect(mood.colors).toHaveLength(25);
  expect(mood.month.getMonth()).toBe(5);
  // Colorful, not the gray of a plain average.
  const [r, g, b] = mood.colors[0]!;
  expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeGreaterThan(40);
  expect(moodOf(month.slice(0, 2), now)).toBeNull();
  // The same gradient three times is one.
  expect(moodOf([month[0]!, month[0]!, month[0]!], now)).toBeNull();
  // Early in a month the last one stays.
  expect(moodOf(month, new Date(2026, 6, 1))!.month.getMonth()).toBe(5);
  expect(moodOf(month, new Date(2026, 7, 1))).toBeNull();
  const gray = ['404040505050606060707070', '303030505050606060808080', '202020505050606060909090'];
  expect(
    moodOf(
      gray.map((corners, i) => solve({ puzzle: puzzle(i, '4x4', corners) })),
      now,
    ),
  ).toBeNull();
});

test('the year has one color for each day played', () => {
  const week = [0, 1, 2, 3, 40, 100, 300].map((ago) => solve({ at: days(ago) }));
  expect(yearOf([...week, solve()], now)).toHaveLength(7);
  expect(yearOf(week.slice(1), now)).toBeNull();
  // Older than twelve months.
  expect(yearOf([...week.slice(1), solve({ at: days(365) })], now)).toBeNull();
});
