import { chroma, climb, hex, isReadable, type Size } from './generate';
import { toOklab, toRgb, type Color, type Corners } from './gradient';
import { randomDraws } from './puzzle';
import { parsePuzzle, type Puzzle } from './puzzleId';

// How far a color may move on average before it no longer looks like the chosen one.
const farthest = 0.12;

// Moves colors a little where tiles would look alike. Null if a little is not enough.
function near(colors: readonly Color[], size: Size, random: () => number) {
  // Brought into the range the game's own gradients use.
  const start = colors.map(([light, a, b]) => {
    const less = Math.min(1, 0.19 / Math.hypot(a, b));
    return [Math.min(0.94, Math.max(0.27, light)), a * less, b * less];
  }) as unknown as Corners;
  const corners = climb(start, size, random);
  if (!corners) return null;
  const drift =
    corners.reduce(
      (sum, color, n) => sum + Math.hypot(...color.map((value, k) => value - colors[n]![k]!)),
      0,
    ) / 4;
  return drift < farthest ? { drift, corners: corners.map((color) => hex(toRgb(color)!)) } : null;
}

const cells = (size: Size) => Number(size[0]) * Number(size[2]);
const labOf = (corner: string) =>
  toOklab(corner.match(/../g)!.map((byte) => parseInt(byte, 16)) as unknown as Color);

// The chosen size, or a smaller one when the colors are too close for it. If even that fails,
// the colors move a little. Null when they are far too much alike.
export function ownPuzzle(corners: readonly string[], size: Size, seed: number): Puzzle | null {
  const make = (one: Size, colors: readonly string[]) => {
    const puzzle = parsePuzzle(`v3-${one}-${colors.join('')}-c-${seed}`);
    return puzzle && isReadable(puzzle) ? puzzle : null;
  };
  for (const one of [size, '5x5', '4x4'] as const) {
    const puzzle = cells(one) <= cells(size) && make(one, corners);
    if (puzzle) return puzzle;
  }
  const random = randomDraws(seed);
  for (let i = 0; i < 6; i++) {
    const puzzle = make('4x4', near(corners.map(labOf), '4x4', random)?.corners ?? corners);
    if (puzzle) return puzzle;
  }
  return null;
}

// A strong color from each quarter of a photo, so that the gradient keeps its light and its
// places. Null for a photo with almost no color.
export function cornersFrom(quarters: readonly (readonly Color[])[], random = Math.random) {
  const labs = quarters.map((colors) => colors.map(toOklab));
  let best: ReturnType<typeof near> = null;
  for (let i = 0; i < 30; i++) {
    const picked = labs.map((colors) =>
      [0, 1, 2, 3]
        .map(() => colors[Math.floor(random() * colors.length)]!)
        .reduce((one, other) => (chroma(other) > chroma(one) ? other : one)),
    );
    const found = near(picked, '5x5', random);
    if (found && found.drift < (best?.drift ?? farthest)) best = found;
  }
  return best && best.corners;
}
