import type { Piece } from './progress';

export type StatSolve = Pick<Piece, 'mode' | 'puzzle' | 'score' | 'hints' | 'home'>;

const ranges = [
  ['1000', 1000],
  ['900–999', 900],
  ['800–899', 800],
  ['Below', 0],
] as const;

// Zen keeps no score, so it counts only for gradients, sizes and tiles.
export function statsOf(solves: readonly StatSolve[]) {
  const scored = solves.filter(({ mode }) => mode !== 'Zen');
  const scores = ranges.map(([label, from], i) => ({
    label,
    count: scored.filter(({ score }) => score >= from && score < (ranges[i - 1]?.[1] ?? Infinity))
      .length,
  }));
  const sizes = new Map<string, number>();
  let tiles = 0;
  for (const { puzzle, home } of solves) {
    const size = puzzle.width + '×' + puzzle.height;
    sizes.set(size, (sizes.get(size) ?? 0) + 1);
    tiles += home;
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
  };
}
