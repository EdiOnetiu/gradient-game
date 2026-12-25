import { openingOf, type Puzzle } from './puzzleId';

type Swaps = readonly (readonly [number, number])[];

// Each swap as an arc between the middles of two tiles. Later ones bend more.
export const arcsOf = (history: Swaps, width: number) =>
  history.map(([a, b], i) => {
    const x = (a % width) + 0.5,
      y = Math.floor(a / width) + 0.5;
    const u = (b % width) + 0.5,
      v = Math.floor(b / width) + 0.5;
    const dx = u - x,
      dy = v - y;
    const bend = (0.34 + (0.32 * i) / history.length) / Math.hypot(dx, dy);
    return { x, y, u, v, midX: (x + u) / 2 - dy * bend, midY: (y + v) / 2 + dx * bend };
  });

// How far each swap went, sideways plus up or down.
export const lengthsOf = (history: Swaps, width: number) =>
  history.map(
    ([a, b]) =>
      Math.abs((a % width) - (b % width)) + Math.abs(Math.floor(a / width) - Math.floor(b / width)),
  );

// The longest swap, and how often one place was touched.
export function factsOf(history: Swaps, width: number) {
  const touched = new Map<number, number>();
  for (const place of history.flat()) touched.set(place, (touched.get(place) ?? 0) + 1);
  return {
    swaps: history.length,
    longest: Math.max(0, ...lengthsOf(history, width)),
    busiest: Math.max(0, ...touched.values()),
  };
}

// Swaps that bring both of their tiles home. The last one of a solved game always does.
export function doubleFixes(puzzle: Puzzle, history: Swaps) {
  const board = [...openingOf(puzzle)];
  let count = 0;
  for (const [a, b] of history) {
    [board[a], board[b]] = [board[b]!, board[a]!];
    if (board[a] === a && board[b] === b) count++;
  }
  return count;
}
