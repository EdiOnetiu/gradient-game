import { doubleFixes } from './engine/fingerprint';
import { colorName } from './engine/colorNames';
import { blend, toOklab, toRgb, type Color } from './engine/gradient';
import type { Piece } from './progress';

// What the saved solves tell about the player. Every tile has its own function, so one can go
// without the others.
export type AboutSolve = Pick<Piece, 'puzzle' | 'history' | 'hints' | 'undos' | 'minimum' | 'at'>;
type Solves = readonly AboutSolve[];

// Fewer solves say little.
export const enough = 5;
const total = (solves: Solves, count: (solve: AboutSolve) => number) =>
  solves.reduce((sum, solve) => sum + count(solve), 0);

export function doublesOf(solves: Solves) {
  let sum = 0;
  let most = 0;
  let round = solves[0]!;
  for (const solve of solves) {
    const count = doubleFixes(solve.puzzle, solve.history);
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
    if (puzzles.size < 3) continue;
    const colors = mix([...puzzles.values()].flatMap(({ colors }) => colors));
    return colors && { month, colors, name: colorName(colors, 5) };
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
