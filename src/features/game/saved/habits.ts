import { duetSwaps, lengthsOf } from '../engine/fingerprint';
import { colorName, familiesOf, type Family } from '../engine/colorNames';
import { blend, toOklab, toRgb, type Color } from '../engine/gradient';
import type { Piece } from './progress';

// What the saved solves tell about the player. Every tile has its own function, so one can go
// without the others.
export type AboutSolve = Pick<
  Piece,
  'mode' | 'puzzle' | 'history' | 'score' | 'hints' | 'undos' | 'minimum' | 'at'
> &
  Partial<Pick<Piece, 'hour'>>;
type Solves = readonly AboutSolve[];

// Fewer solves say little.
export const enough = 5;
const total = (solves: Solves, count: (solve: AboutSolve) => number) =>
  solves.reduce((sum, solve) => sum + count(solve), 0);

const mean = (values: readonly number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;
// Zen keeps no score.
const scored = (solves: Solves) => solves.filter(({ mode }) => mode !== 'Zen');

export function duetsOf(solves: Solves) {
  let sum = 0;
  let most = 0;
  let round = solves[0]!;
  for (const solve of solves) {
    const count = duetSwaps(solve.puzzle, solve.history);
    sum += count;
    if (count > most) [most, round] = [count, solve];
  }
  return { sum, most, round };
}

// From the latest solves, because players change. Each type is a kind one.
export function typeOf(solves: Solves) {
  const latest = [...solves].sort((a, b) => b.at - a.at).slice(0, 30);
  const more =
    total(latest, ({ history }) => history.length) / total(latest, ({ minimum }) => minimum);
  if (total(latest, ({ hints }) => hints) >= latest.length) return 'Curious Explorer';
  if (total(latest, ({ undos }) => undos) >= latest.length) return 'Thoughtful Tinkerer';
  return more <= 1.15 ? 'Careful Observer' : more >= 1.6 ? 'Bold Swapper' : 'Calm Wanderer';
}

const places = [
  ['Top left', 'Top', 'Top right'],
  ['Left', 'Middle', 'Right'],
  ['Bottom left', 'Bottom', 'Bottom right'],
];
export const side = 6;

// Where the first swap of every game lands. Boards have different sizes, so each tile spreads
// over the part of one common grid that it covers.
export function startsOf(solves: Solves) {
  const glow = Array.from({ length: side * side }, () => 0);
  const thirds = Array.from({ length: 9 }, () => 0);
  const cover = (from: number, to: number, cell: number) =>
    Math.max(0, Math.min(to, cell + 1) - Math.max(from, cell));
  for (const { puzzle, history } of solves)
    for (const place of history[0]!) {
      const [x, y] = [place % puzzle.width, Math.floor(place / puzzle.width)];
      const [across, down] = [side / puzzle.width, side / puzzle.height];
      glow.forEach((_, i) => {
        const [col, row] = [i % side, Math.floor(i / side)];
        const part =
          (cover(x * across, (x + 1) * across, col) * cover(y * down, (y + 1) * down, row)) /
          (across * down);
        glow[i]! += part;
        thirds[Math.floor(row / 2) * 3 + Math.floor(col / 2)]! += part;
      });
    }
  const most = Math.max(...glow);
  const third = thirds.indexOf(Math.max(...thirds));
  return {
    glow: glow.map((value) => value / most),
    place: places[Math.floor(third / 3)]![third % 3]!,
  };
}

// All colors of a month, once around the color circle in four equal parts. Their plain average
// would be gray, so every part keeps its strength.
function mix(all: readonly Color[]) {
  const strong = all
    .map(toOklab)
    .map(([light, a, b]) => ({ light, chroma: Math.hypot(a, b), hue: Math.atan2(b, a) }))
    .filter(({ chroma }) => chroma > 0.03)
    .sort((a, b) => a.hue - b.hue);
  if (strong.length < 4) return null;
  // Begins after the widest gap, so that no part joins two far ends.
  const gap = (i: number) => (strong[i]!.hue - strong.at(i - 1)!.hue + 2 * Math.PI) % (2 * Math.PI);
  const first = strong.reduce((best, _, i) => (gap(i) > gap(best) ? i : best), 0);
  const around = [...strong.slice(first), ...strong.slice(0, first)];
  const corners = [0, 1, 2, 3].map((part) => {
    const from = Math.floor((part * around.length) / 4);
    const colors = around.slice(from, Math.floor(((part + 1) * around.length) / 4));
    const mean = (value: (color: (typeof strong)[number]) => number) =>
      colors.reduce((sum, color) => sum + value(color), 0) / colors.length;
    const hue = Math.atan2(
      mean(({ hue }) => Math.sin(hue)),
      mean(({ hue }) => Math.cos(hue)),
    );
    const chroma = mean(({ chroma }) => chroma);
    return [mean(({ light }) => light), chroma * Math.cos(hue), chroma * Math.sin(hue)] as const;
  });
  // Neighbors on the circle are neighbors on the board. Softer until every screen shows it.
  for (let soft = 1; soft > 0; soft -= 0.05) {
    const [a, b, c, d] = corners.map(([l, x, y]): Color => [l, x * soft, y * soft]);
    const colors = blend([a!, b!, d!, c!], 5, 5).map(toRgb);
    if (colors.every((color) => color !== null)) return colors;
  }
  return null;
}

// This month, or the last one while this one has too few gradients.
export function moodOf(solves: Solves, now: Date) {
  for (const ago of [0, 1]) {
    const month = new Date(now.getFullYear(), now.getMonth() - ago, 1);
    const end = new Date(now.getFullYear(), now.getMonth() - ago + 1, 1);
    const puzzles = new Map(
      solves
        .filter(({ at }) => at >= month.getTime() && at < end.getTime())
        .map(({ puzzle }) => [puzzle.id, puzzle]),
    );
    const colors = puzzles.size >= 3 && mix([...puzzles.values()].flatMap(({ colors }) => colors));
    if (colors) return { month, colors, name: colorName(colors, 5) };
  }
  return null;
}

// One color for each day played in the last twelve months, from its last gradient.
export function yearOf(solves: Solves, now: Date) {
  const start = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate() + 1).getTime();
  const days = new Map<string, Color>();
  for (const { puzzle, at } of [...solves].sort((a, b) => a.at - b.at))
    if (at >= start) days.set(new Date(at).toDateString(), puzzle.colors[puzzle.width + 1]!);
  return days.size < 7 ? null : [...days.values()];
}

const parts = [
  ['Night', 5],
  ['Morning', 12],
  ['Afternoon', 18],
  ['Evening', 23],
  ['Night', 24],
] as const;
const partOf = (hour: number) => parts.find(([, end]) => hour < end)![0];

export function timeOf(solves: Solves) {
  const hours = Array.from({ length: 24 }, () => 0);
  const counts = new Map<string, number>();
  for (const { at, hour = new Date(at).getHours() } of solves) {
    hours[hour]!++;
    counts.set(partOf(hour), (counts.get(partOf(hour)) ?? 0) + 1);
  }
  const most = Math.max(...hours);
  return {
    hours: hours.map((count) => count / most),
    part: [...counts].sort(([, a], [, b]) => b - a)[0]![0],
  };
}

// The weekday with the best scores, Monday first. Needs two weekdays with three scores each.
export function luckyDayOf(solves: Solves) {
  const scores = Array.from({ length: 7 }, () => [] as number[]);
  for (const { at, score } of scored(solves)) scores[(new Date(at).getDay() + 6) % 7]!.push(score);
  const means = scores.map((one) => (one.length < 3 ? null : mean(one)));
  if (means.filter((one) => one !== null).length < 2) return null;
  return { means, day: means.indexOf(Math.max(...means.map((one) => one ?? -1))) };
}

// The longest jump. The newest of equal ones.
export function boldestOf(solves: Solves) {
  let most = 0;
  let boldest = { puzzle: solves[0]!.puzzle, history: solves[0]!.history.slice(0, 1) };
  for (const { puzzle, history } of [...solves].sort((a, b) => a.at - b.at))
    lengthsOf(history, puzzle.width).forEach((length, i) => {
      if (length < most) return;
      most = length;
      boldest = { puzzle, history: [history[i]!] };
    });
  return { most, item: boldest };
}

// The colors with the best and the lowest average score. Each needs three scores.
export function eyesOf(solves: Solves) {
  const found = new Map<Family, { scores: number[]; colors: readonly Color[] }>();
  for (const { puzzle, score } of scored(solves))
    for (const family of familiesOf(puzzle.colors)) {
      const { scores = [] } = found.get(family) ?? {};
      found.set(family, { scores: [...scores, score], colors: puzzle.colors });
    }
  const ranked = [...found]
    .filter(([, { scores }]) => scores.length >= 3)
    .map(([family, { scores, colors }]) => ({
      family,
      average: mean(scores),
      color: colors.find((color) => familiesOf([color])[0] === family)!,
    }))
    .sort((a, b) => b.average - a.average);
  const [best, trickiest] = [ranked[0], ranked.at(-1)];
  return best && trickiest && best.average > trickiest.average ? { best, trickiest } : null;
}

// The part of warm colors, from pink over red to yellow. The corners speak for the whole board.
export function warmthOf(solves: Solves) {
  let warm = 0;
  let all = 0;
  for (const { colors, width } of solves.map(({ puzzle }) => puzzle))
    for (const i of [0, width - 1, colors.length - width, colors.length - 1]) {
      const [, a, b] = toOklab(colors[i]!);
      if (Math.hypot(a, b) < 0.035) continue;
      const angle = (Math.atan2(b, a) * 180) / Math.PI;
      all++;
      if (angle >= -25 && angle < 120) warm++;
    }
  return all ? warm / all : null;
}

export function thenAndNow(solves: Solves) {
  const scores = [...scored(solves)].sort((a, b) => a.at - b.at).map(({ score }) => score);
  if (scores.length < 20) return null;
  const [then, now] = [scores.slice(0, 10), scores.slice(-10)];
  return { then, now, averages: [mean(then), mean(now)].map(Math.round) as [number, number] };
}

// The win with the most swaps.
export const comebackOf = (solves: Solves) =>
  solves.reduce((a, b) => (b.history.length > a.history.length ? b : a));

// Both tiles of a swap travel.
export const distanceOf = (solves: Solves) =>
  2 *
  total(solves, ({ puzzle, history }) =>
    lengthsOf(history, puzzle.width).reduce((sum, length) => sum + length, 0),
  );
