import { blend, chroma, toOklab, toRgb, type Color, type Corners } from './gradient';
import { parsePuzzle, type Puzzle } from './puzzleId';
import { fitsLook, moods, type Look, type Mood, type Season } from './season';
import prepared6 from './zen-6x6.json';
import prepared7 from './zen-7x7.json';
import moodGradients from './zen-moods.json';

export const sizes = ['4x4', '4x6', '5x5', '6x6', '7x7'] as const;
export type Size = (typeof sizes)[number];
export type Choice = Size | 'any';

// A phone never waits longer than this for a new gradient.
const patience = 150;
const smallestGap = (size: Size) => (size === '6x6' ? 4 : 5);

// How far a color falls into olive, mustard or dull brown. Yellows and limes must be light,
// oranges and browns light or rich like copper.
function dirt(color: Color) {
  const [light, a, b] = color;
  const hue = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  if (hue <= 28 || hue >= 132) return 0;
  if (hue >= 72) return Math.max(0, (hue < 118 ? 0.78 : 0.68) - light);
  return Math.max(0, (hue < 45 ? 0.6 : 0.7) - (chroma(color) >= 0.13 ? 0.12 : 0) - light);
}

function gapOf(colors: readonly Color[]) {
  let gap = Infinity;
  colors.forEach(([l, a, b], i) => {
    for (let j = 0; j < i; j++) {
      const other = colors[j]!;
      gap = Math.min(gap, (l - other[0]) ** 2 + (a - other[1]) ** 2 + (b - other[2]) ** 2);
    }
  });
  return 100 * Math.sqrt(gap);
}

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

// Tiles that can be told apart.
export const isReadable = ({ width, height, colors }: Puzzle) =>
  gapOf(colors.map(toOklab)) >= smallestGap(`${width}x${height}` as Size);

// And almost no muddy ones.
export const isClean = (puzzle: Puzzle) =>
  isReadable(puzzle) && 100 * average(puzzle.colors.map(toOklab).map(dirt)) <= 0.5;

// The gap, less a price for gray, dark or muddy tiles. A soft gradient may be pale.
function rate(corners: Corners, width: number, height: number, look?: Look) {
  const colors = blend(corners, width, height);
  if (!colors.every(toRgb)) return -Infinity;
  const strength = colors.map(chroma);
  const light = colors.map(([value]) => value);
  return (
    gapOf(colors) -
    Math.max(0, (look === 'soft' ? 0.04 : 0.062) - Math.min(...strength)) * 60 -
    Math.max(0, (look === 'soft' ? 0.07 : 0.115) - average(strength)) * 60 -
    Math.max(0, 0.64 - average(light)) * 40 -
    Math.max(0, 0.4 - Math.min(...light)) * 30 -
    average(colors.map(dirt)) * colors.length * 12
  );
}

const usable = (color: Color) =>
  chroma(color) <= 0.2 && color[0] > 0.24 && color[0] < 0.96 && !!toRgb(color);

export const hex = (rgb: Color) => rgb.map((byte) => byte.toString(16).padStart(2, '0')).join('');
const puzzleOf = (size: Size, corners: string, seed: number) =>
  parsePuzzle(`v3-${size}-${corners}-c-${seed}`);

// Moves the corners in small steps until the tiles lie far enough apart. Null if they never do.
export function climb(
  corners: Corners,
  size: Size,
  random: () => number,
  allowed: (corners: Corners) => boolean = () => true,
  look?: Look,
) {
  const [width, height] = size.split('x').map(Number) as [number, number];
  let best = rate(corners, width, height, look);
  const goal = smallestGap(size) + 0.3 + random();
  let step = 0.05;
  for (let i = 0; i < 900 && best < goal; i++) {
    const next = corners.map((color) =>
      random() < 0.6 ? color.map((value) => value + (random() - 0.5) * step) : color,
    ) as unknown as Corners;
    const value = next.every(usable) && allowed(next) ? rate(next, width, height, look) : -Infinity;
    if (value > best) [corners, best] = [next, value];
    else step = Math.max(0.008, step * 0.995);
  }
  return best < smallestGap(size) ? null : corners;
}

// Climbs from random corners. Null when time runs out.
function search(
  size: Size,
  seed: number,
  random: () => number,
  expired: () => boolean,
  look?: Look,
) {
  const [width, height] = size.split('x').map(Number) as [number, number];
  while (!expired()) {
    const start = [0, 1, 2, 3].map((): Color => [
      0.3 + random() * 0.62,
      (random() - 0.5) * 0.5,
      (random() - 0.5) * 0.5,
    ]);
    if (!start.every(usable) || (look && !fitsLook(start, look))) continue;
    if (rate(start as unknown as Corners, width, height, look) < -40) continue;
    const corners = climb(
      start as unknown as Corners,
      size,
      random,
      (next) => !expired() && (!look || fitsLook(next, look)),
      look,
    );
    if (!corners) continue;
    const puzzle = puzzleOf(size, corners.map((color) => hex(toRgb(color)!)).join(''), seed);
    if (puzzle && isClean(puzzle)) return puzzle;
  }
  return null;
}

// A gradient found beforehand, turned or mirrored.
const turns = ['0123', '1032', '2301', '3210', '0213', '2031', '1302', '3120'];
export function prepared(size: Size, seed: number, random: () => number, look?: Look): Puzzle {
  const all = size === '7x7' ? prepared7 : look ? [...prepared6, ...moodGradients] : prepared6;
  const labs = (corners: string) =>
    corners.match(/../g)!.reduce<number[][]>((found, byte, i) => {
      if (i % 3 === 0) found.push([]);
      found.at(-1)!.push(parseInt(byte, 16));
      return found;
    }, []);
  const fitting = (least: number) =>
    all.filter((corners) =>
      fitsLook(
        labs(corners).map((rgb) => toOklab(rgb as unknown as Color)),
        look!,
        least,
      ),
    );
  // The 49 tiles of the largest board need colors from all around the circle, so often only some
  // of its corners can follow the look. Enough gradients must be left, so that few come twice. A
  // season asks for fewer, because it is not chosen and only some gradients follow it.
  const enough = moods.some((mood) => mood === look) ? 20 : 10;
  const list = (look && [4, 3, 2, 1].map(fitting).find(({ length }) => length >= enough)) || all;
  const first = Math.floor(random() * list.length);
  const turn = turns[Math.floor(random() * turns.length)]!;
  for (let i = 0; i < list.length; i++) {
    const corners = list[(first + i) % list.length]!.match(/.{6}/g)!;
    const puzzle = puzzleOf(size, [...turn].map((n) => corners[Number(n)]).join(''), seed);
    if (puzzle && isClean(puzzle)) return puzzle;
  }
  if (look) return prepared(size, seed, random);
  throw Error('No prepared gradient fits ' + size);
}

// A chosen mood always counts. Without one, more than half of the gradients lean to the colors of
// the season.
export function createGradient(
  size: Size,
  seed: number,
  random = Math.random,
  now?: Season,
  mood?: Mood,
): Puzzle {
  const season = now && random() >= 0.4 ? now : undefined;
  const look = mood ?? season;
  const end = performance.now() + patience;
  const found =
    size === '7x7' ? null : search(size, seed, random, () => performance.now() > end, look);
  return found ?? prepared(size, seed, random, look);
}
