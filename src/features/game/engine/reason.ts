import { toOklab, type Color } from './gradient';
import type { Puzzle } from './puzzleId';

// Differences below this are hard to see.
const visible = 0.04;
// Oklab: light to dark, pink to green and yellow to blue.
const words = [
  ['lighter', 'darker'],
  ['pinker', 'greener'],
  ['yellower', 'bluer'],
] as const;

// How the tile stands out from all the others, if it does.
function difference(tile: Color, others: readonly Color[]) {
  for (const [axis, [more, less]] of words.entries()) {
    const values = others.map((color) => color[axis]!);
    if (tile[axis]! > Math.max(...values) + visible) return more;
    if (tile[axis]! < Math.min(...values) - visible) return less;
  }
}

// Why one of the two hinted tiles looks out of place, read from the colors on the board.
// It counts only if the finished gradient has no such difference there.
export function reasonFor(
  { width, height, colors }: Puzzle,
  board: readonly number[],
  hint: readonly [number, number],
) {
  const labs = colors.map(toOklab);
  const row = (at: number) =>
    Array.from({ length: width }, (_, i) => at - (at % width) + i).filter((i) => i !== at);
  const column = (at: number) =>
    Array.from({ length: height }, (_, i) => (at % width) + i * width).filter((i) => i !== at);
  const beside = (at: number, places: number[], step: number) =>
    places.filter((i) => Math.abs(i - at) === step);
  for (const scope of [
    [(at: number) => row(at), 'the rest of its row'],
    [(at: number) => column(at), 'the rest of its column'],
    [(at: number) => beside(at, row(at), 1), 'the tiles beside it'],
    [(at: number) => beside(at, column(at), width), 'the tiles above and below it'],
  ] as const)
    for (const [i, at] of hint.entries()) {
      const places = scope[0](at);
      if (places.length < 2) continue;
      const word = difference(
        labs[board[at]!]!,
        places.map((place) => labs[board[place]!]!),
      );
      const solved = difference(
        labs[at]!,
        places.map((place) => labs[place]!),
      );
      if (word && word !== solved)
        return `The ${i ? 'second' : 'first'} tile is ${word} than ${scope[1]}.`;
    }
  return null;
}
