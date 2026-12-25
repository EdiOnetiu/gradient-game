import { climb, hex, isReadable, type Size } from './generate';
import { chroma, toOklab, toRgb, type Color, type Corners } from './gradient';
import { randomDraws } from './puzzle';
import { parsePuzzle, type Puzzle } from './puzzleId';

// How far a color may move on average and still look like the chosen one.
const farthest = 0.12;

// Moves colors where tiles would look alike. Null if that takes more than allowed.
function near(colors: readonly Color[], size: Size, random: () => number, most = farthest) {
  // Brought into the range the game's own gradients use. Four strong colors can have mixes that
  // no screen shows, so some attempts begin softer.
  const softer = random() / 2;
  const start = colors.map(([light, a, b]) => {
    const less = Math.min(1, (0.19 - 0.2 * softer) / Math.hypot(a, b));
    const kept = Math.min(0.94, Math.max(0.27, light));
    return [kept + (0.7 - kept) * softer, a * less, b * less];
  }) as unknown as Corners;
  const corners = climb(start, size, random);
  if (!corners) return null;
  const drift =
    corners.reduce(
      (sum, color, n) => sum + Math.hypot(...color.map((value, k) => value - colors[n]![k]!)),
      0,
    ) / 4;
  return drift < most ? { drift, corners: corners.map((color) => hex(toRgb(color)!)) } : null;
}

const cells = (size: Size) => Number(size[0]) * Number(size[2]);
const labOf = (corner: string) =>
  toOklab(corner.match(/../g)!.map((byte) => parseInt(byte, 16)) as unknown as Color);

const isGray = (colors: readonly Color[]) => colors.every((color) => chroma(color) < 0.03);

// Exactly these colors, or null when tiles would look alike.
function exact(corners: readonly string[], size: Size, seed: number) {
  const puzzle = parsePuzzle(`v3-${size}-${corners.join('')}-c-${seed}`);
  return puzzle && isReadable(puzzle) ? puzzle : null;
}
// The size itself comes first.
const upTo = (size: Size) =>
  [size, '5x5', '4x4'].filter((one) => cells(one as Size) <= cells(size)) as Size[];

// Two corners of each gradient, all in their old places, because the average of two colors often
// turns gray. The first gives its top left and bottom right if possible, or two others. Colors
// move only when no choice works.
export function mixedPuzzle(
  first: readonly string[],
  second: readonly string[],
  size: Size,
  seed: number,
) {
  const choices = ['1001', '0110', '1010', '0101', '1100', '0011'].map((mask) =>
    first.map((corner, i) => (mask[i] === '1' ? corner : second[i]!)),
  );
  for (const one of upTo(size))
    for (const corners of choices) {
      const puzzle = exact(corners, one, seed);
      if (puzzle) return { puzzle, moved: false };
    }
  return { puzzle: ownPuzzle(choices[0]!, size, seed), moved: true };
}

// The chosen size, or a smaller one when the colors are too close for it. If even that fails,
// the colors move as little as possible. Null when they are all gray.
export function ownPuzzle(corners: readonly string[], size: Size, seed: number): Puzzle | null {
  for (const one of upTo(size)) {
    const puzzle = exact(corners, one, seed);
    if (puzzle) return puzzle;
  }
  const labs = corners.map(labOf);
  if (isGray(labs)) return null;
  // The same colors always give the same gradient.
  const random = randomDraws(1);
  let best = { drift: Infinity, corners: null as string[] | null };
  for (let i = 0; i < 24 && best.drift > farthest; i++) {
    const found = near(labs, '4x4', random, best.drift);
    if (found && exact(found.corners, '4x4', seed)) best = found;
  }
  return best.corners && exact(best.corners, '4x4', seed);
}

// A strong color from each quarter of a photo, so that the gradient keeps its light and its
// places. Tries the chosen size first. A smaller board needs less change, so it is the way out
// for a photo of one color. Null for a photo with almost no color.
export function cornersFrom(
  quarters: readonly (readonly Color[])[],
  size: Size,
  random = Math.random,
) {
  const labs = quarters.map((colors) => colors.map(toOklab));
  if (isGray(labs.flat())) return null;
  for (const [one, most] of [
    // The largest board needs colors from all around the circle.
    [size === '7x7' ? '6x6' : size, farthest],
    ['4x4', 3 * farthest],
  ] as const) {
    let best: ReturnType<typeof near> = null;
    for (let i = 0; i < 20; i++) {
      const picked = labs.map((colors) =>
        [0, 1, 2, 3]
          .map(() => colors[Math.floor(random() * colors.length)]!)
          .reduce((a, b) => (chroma(b) > chroma(a) ? b : a)),
      );
      const found = near(picked, one, random, best?.drift ?? most);
      if (found) best = found;
    }
    if (best) return best.corners;
  }
  return null;
}
