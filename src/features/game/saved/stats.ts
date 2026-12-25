import { familiesOf, type Family } from '../engine/colorNames';
import type { Color } from '../engine/gradient';
import type { Piece } from './progress';

// By time, and always the same when two have the same.
export const inOrder = <T extends Pick<Piece, 'at' | 'puzzle' | 'score'>>(solves: readonly T[]) =>
  [...solves].sort(
    (a, b) => a.at - b.at || a.puzzle.id.localeCompare(b.puzzle.id) || a.score - b.score,
  );

export type StatSolve = Pick<Piece, 'mode' | 'puzzle' | 'score' | 'hints' | 'home' | 'at'>;

const ranges = [
  ['1000', 1000],
  ['750–999', 750],
  ['500–749', 500],
  ['250–499', 250],
  ['Below 250', 0],
] as const;

// Zen keeps no score, so it counts only for gradients, sizes and tiles.
export function statsOf(solves: readonly StatSolve[], now: Date) {
  const scored = solves.filter(({ mode }) => mode !== 'Zen');
  const scores = ranges.map(([label, from], i) => ({
    label,
    count: scored.filter(({ score }) => score >= from && score < (ranges[i - 1]?.[1] ?? Infinity))
      .length,
  }));
  const sizes = new Map<string, number>();
  const colors = new Map<Family, { count: number; from: readonly Color[] }>();
  const months = [0, 0] as [number, number];
  const ordered = inOrder(solves);
  let tiles = 0;
  let largest = { size: '', colors: [] as readonly Color[] };
  for (const { puzzle, home, at } of ordered) {
    const size = puzzle.width + '×' + puzzle.height;
    sizes.set(size, (sizes.get(size) ?? 0) + 1);
    tiles += home;
    if (puzzle.colors.length > largest.colors.length) largest = { size, colors: puzzle.colors };
    for (const family of familiesOf(puzzle.colors))
      colors.set(family, { from: puzzle.colors, count: (colors.get(family)?.count ?? 0) + 1 });
    const day = new Date(at);
    const ago = (now.getFullYear() - day.getFullYear()) * 12 + now.getMonth() - day.getMonth();
    if (ago === 0 || ago === 1) months[ago]++;
  }
  const mean = (values: number[]) =>
    values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  return {
    solved: solves.length,
    scored: scored.length,
    scores,
    perfect: scores[0]!.count,
    average: mean(scored.map(({ score }) => score)),
    // Between 0 and 1.
    withoutHints: mean(scored.map(({ hints }) => Number(hints === 0))),
    // The larger one of equally played sizes.
    favorite: [...sizes].sort(([a, m], [b, n]) => n - m || b.localeCompare(a))[0]?.[0],
    tiles,
    largest,
    // This month and the last.
    months,
    families: [...colors]
      .map(([family, { count, from }]) => ({
        family,
        count,
        color: from.find((one) => familiesOf([one])[0] === family)!,
      }))
      .sort((a, b) => b.count - a.count || a.family.localeCompare(b.family)),
    // For the small pictures.
    latest: ordered.slice(-24).map(({ puzzle }) => puzzle.colors[puzzle.width + 1]!),
    recent: ordered
      .filter(({ mode }) => mode !== 'Zen')
      .slice(-10)
      .map(({ score }) => score),
  };
}
