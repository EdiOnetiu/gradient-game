import { expect, test } from 'vitest';
import { duetSwaps } from '../engine/fingerprint';
import { openingOf, parsePuzzle } from '../engine/puzzleId';
import {
  boldestOf,
  comebackOf,
  distanceOf,
  duetsOf,
  eyesOf,
  luckyDayOf,
  moodOf,
  startsOf,
  thenAndNow,
  timeOf,
  typeOf,
  warmthOf,
  yearOf,
  type AboutSolve,
} from './habits';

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
  mode: 'Classic',
  score: 1000,
  puzzle: puzzle(),
  history: solution(news.puzzle),
  hints: 0,
  undos: 0,
  minimum: solution(news.puzzle).length,
  at: now.getTime(),
  ...news,
});
const days = (count: number) => new Date(2026, 5, 20 - count, 12).getTime();

test('a duet swap brings both tiles home', () => {
  const swaps = solution();
  // The last swap always does.
  expect(duetSwaps(puzzle(), swaps)).toBeGreaterThanOrEqual(1);
  expect(duetSwaps(puzzle(), swaps.slice(0, -1))).toBe(duetSwaps(puzzle(), swaps) - 1);
  // Taking it apart and doing it again counts again, because it was seen again.
  const again = [...swaps, swaps.at(-1)!, swaps.at(-1)!];
  expect(duetSwaps(puzzle(), again)).toBe(duetSwaps(puzzle(), swaps) + 1);
});

test('duet swaps add up and the best round is the one with the most', () => {
  const [a, b] = [solve(), solve({ puzzle: puzzle(7, '6x6') })];
  const counts = [a, b].map((one) => duetSwaps(one.puzzle, one.history));
  expect(duetsOf([a, b])).toMatchObject({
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
  // A gray month does not hide the colorful one before it.
  const later = new Date(2026, 6, 20);
  const dull = gray.map((corners, i) =>
    solve({ puzzle: puzzle(i, '4x4', corners), at: later.getTime() }),
  );
  expect(moodOf([...month, ...dull], later)!.month.getMonth()).toBe(5);
});

test('the year has one color for each day played', () => {
  const week = [0, 1, 2, 3, 40, 100, 300].map((ago) => solve({ at: days(ago) }));
  expect(yearOf([...week, solve()], now)).toHaveLength(7);
  expect(yearOf(week.slice(1), now)).toBeNull();
  // Older than twelve months.
  expect(yearOf([...week.slice(1), solve({ at: days(365) })], now)).toBeNull();
});

test('the favorite time joins the hours of the night', () => {
  const at = (hour: number) => solve({ at: new Date(2026, 5, 20, hour, 30).getTime() });
  const { hours, part } = timeOf([at(23), at(2), at(4), at(8), at(8), at(19)]);
  expect(part).toBe('Night');
  expect(hours[8]).toBe(1);
  expect(hours[2]).toBe(0.5);
  expect(hours[12]).toBe(0);
  expect(timeOf([at(12)]).part).toBe('Afternoon');
  // The hour on the player's clock back then counts, not the one here.
  expect(timeOf([{ ...at(12), hour: 8 }]).part).toBe('Morning');
});

test('the lucky day has the best scores and needs two days to compare', () => {
  // 20 June 2026 is a Saturday.
  const saturday = [1, 2, 3].map(() => solve({ score: 700 }));
  const friday = [1, 2, 3].map(() => solve({ score: 900, at: days(1) }));
  expect(luckyDayOf(saturday)).toBeNull();
  expect(luckyDayOf([...saturday, ...friday])!.day).toBe(4);
  // Zen has no score, and one lucky round is no lucky day.
  const zen = friday.map((one) => ({ ...one, mode: 'Zen' as const }));
  expect(luckyDayOf([...saturday, ...zen])).toBeNull();
  expect(luckyDayOf([...saturday, ...friday, solve({ at: days(2) })])!.day).toBe(4);
});

test('jumps, distance and the longest game, counted by hand', () => {
  const short = solve({ history: [[1, 2]] });
  const long = solve({
    history: [
      [1, 2],
      [1, 14],
    ],
  });
  expect(boldestOf([long, short])).toMatchObject({ most: 4, item: { history: [[1, 14]] } });
  expect(distanceOf([short, long])).toBe(2 * (1 + 1 + 4));
  expect(comebackOf([short, long, short])).toBe(long);
});

test('the best and the trickiest color need three scores each', () => {
  const blue = puzzle(1, '4x4', '0a2a8c2a5ad01a3cb05a8cf0');
  const green = puzzle(1, '4x4', '0a5c2a2a9c4a1a7c3a7ad08a');
  const three = (of: typeof blue, score: number) =>
    [1, 2, 3].map(() => solve({ puzzle: of, score }));
  expect(eyesOf([...three(blue, 900), ...three(green, 600)])).toMatchObject({
    best: { family: 'Blue' },
    trickiest: { family: 'Green' },
  });
  expect(eyesOf([...three(blue, 900), ...three(green, 900)])).toBeNull();
  expect(eyesOf([...three(blue, 900), ...three(green, 600).slice(1)])).toBeNull();
});

test('warm and cool colors', () => {
  const of = (corners: string) => solve({ puzzle: puzzle(1, '4x4', corners) });
  const [warm, cool] = [of('8c1a1ad05a2ae0a03af0d060'), of('203a80305ab0207a507ac090')];
  expect(warmthOf([warm])).toBe(1);
  expect(warmthOf([cool])).toBe(0);
  expect(warmthOf([warm, cool])).toBe(0.5);
  expect(warmthOf([of('404040505050606060707070')])).toBeNull();
});

test('then and now need twenty scores', () => {
  const scores = Array.from({ length: 20 }, (_, i) =>
    solve({ score: i < 10 ? 500 : 800, at: days(20 - i) }),
  );
  expect(thenAndNow([...scores].reverse())).toMatchObject({ averages: [500, 800] });
  expect(thenAndNow(scores.slice(1))).toBeNull();
});
