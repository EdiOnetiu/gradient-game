import { toOklab, type Color } from './gradient';
import type { Puzzle } from './puzzleId';

// Differences below this are hard to see.
const visible = 0.04;
// The Oklab axis and direction of each word. A color word needs a tile of about that hue, in
// degrees, or a violet among pinks would be called greener.
const words: readonly [string, axis: number, sign: number, hue?: [number, number]][] = [
  ['lighter', 0, 1],
  ['darker', 0, -1],
  ['pinker', 1, 1, [-30, 15]],
  ['greener', 1, -1, [136, 165]],
  ['yellower', 2, 1, [80, 115]],
  ['bluer', 2, -1, [-135, -75]],
];

// Every way in which the tile stands out from all the others by more than the margin.
function differences(tile: Color, others: readonly Color[], margin: number) {
  return words.filter(([, axis, sign]) =>
    others.every((other) => sign * (tile[axis]! - other[axis]!) > margin),
  );
}

function hasHue([, a, b]: Color, from: number, to: number) {
  const hue = (Math.atan2(b, a) * 180) / Math.PI;
  return Math.hypot(a, b) > visible && hue >= from && hue <= to;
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
      const tile = labs[board[at]!]!;
      const solved = differences(
        labs[at]!,
        places.map((place) => labs[place]!),
        0,
      );
      const word = differences(
        tile,
        places.map((place) => labs[board[place]!]!),
        visible,
      ).find((one) => !solved.includes(one) && (!one[3] || hasHue(tile, ...one[3])));
      if (word) return `The ${i ? 'second' : 'first'} tile is ${word[0]} than ${scope[1]}.`;
    }
  return null;
}
