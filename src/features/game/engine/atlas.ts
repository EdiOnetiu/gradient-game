import atlas from './color-atlas.json';
import { toOklab, type Color } from './gradient';
import type { Puzzle } from './puzzleId';

// The map of colors: 24 hues, six steps of lightness, and soft or bright. After them six grays.
// Two hues make one part of the color wheel. A place never changes, only its name may.
const steps = [0.35, 0.48, 0.6, 0.72, 0.85];
const perHue = 2 * (steps.length + 1);
export const hueCount = 24;

export type Place = { place: number; name: string; color: string };
const known = new Map(atlas.map((one) => [one.place, one]));
export const places: readonly Place[] = atlas;

export function placeOf(color: Color): Place {
  const [light, a, b] = toOklab(color);
  const row = steps.filter((step) => light >= step).length;
  const chroma = Math.hypot(a, b);
  if (chroma <= 0.04) return known.get(hueCount * perHue + row)!;
  const hue = Math.floor((Math.atan2(b, a) / Math.PI + 1) * (hueCount / 2)) % hueCount;
  const soft = hue * perHue + 2 * row;
  // A few bright places hold hardly any color and belong to the soft one beside them.
  return (chroma >= 0.12 && known.get(soft + 1)) || known.get(soft)!;
}

// Where a place lies on the map: its hue, or none for a gray, its lightness and whether it is bright.
export function layoutOf({ place }: Place) {
  const hue = Math.floor(place / perHue);
  if (hue === hueCount) return { hue: null, row: place - hueCount * perHue, bright: false };
  return { hue, row: Math.floor((place % perHue) / 2), bright: place % 2 === 1 };
}

// The four corners give a gradient its colors.
export function cornersIn({ colors, width }: Pick<Puzzle, 'colors' | 'width'>) {
  const last = colors.length - 1;
  return [0, width - 1, last - width + 1, last].map((corner) => colors[corner]!);
}
