import { chroma, type Color } from './gradient';

// Parts of the color circle by OKLab angle, from the first to the second number.
const hues = {
  // Blossom and fresh green.
  spring: [
    [330, 380],
    [100, 160],
  ],
  // Coral, sun and shallow water.
  summer: [
    [20, 110],
    [185, 230],
  ],
  // Berries, copper and gold.
  autumn: [[345, 440]],
  // Ice, evening blue and violet.
  winter: [[190, 330]],
  // Moods of Zen. Soft and night are more about light than about the hue.
  soft: [[0, 360]],
  warm: [[340, 470]],
  cool: [[140, 310]],
  night: [[200, 400]],
} as const;

// In the order of the year.
export const seasonNames = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof seasonNames)[number];
export const moods = ['any', 'soft', 'warm', 'cool', 'night'] as const;
export type Mood = (typeof moods)[number];
// What the colors of a gradient lean to.
export type Look = keyof typeof hues;
const pure = new Set<Look>(['soft', 'warm', 'cool']);

// By month, counted from 0.
export const seasonIn = (month: number, south: boolean) =>
  seasonNames[Math.floor(((month + (south ? 6 : 0) + 10) % 12) / 3)]!;

// South of the equator clocks go forward in our winter, which is all a browser tells about the
// hemisphere. Without summer time the northern seasons apply.
export function looksSouth(year = new Date().getFullYear()) {
  const offset = (month: number) => new Date(year, month, 1).getTimezoneOffset();
  return offset(0) < offset(6);
}

// Most corners have a color of the season or mood: all four for soft, warm and cool, else three.
export function fitsLook(corners: readonly Color[], look: Look, least = pure.has(look) ? 4 : 3) {
  const fitting = corners.filter((color) => {
    const [light, a, b] = color;
    if (look === 'soft' && (light < 0.6 || chroma(color) > 0.14)) return false;
    if (look === 'night' && light > 0.55) return false;
    const angle = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
    return hues[look].some(([from, to]) => (angle >= from && angle < to) || angle + 360 < to);
  });
  return fitting.length >= least;
}
