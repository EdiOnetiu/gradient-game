import type { Color } from './gradient';

// Parts of the color circle by OKLab angle, from the first to the second number.
const seasons = {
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
} as const;
export type Season = keyof typeof seasons;

// In the order of the year.
export const seasonNames = Object.keys(seasons) as Season[];

// By month, counted from 0.
export const seasonIn = (month: number, south: boolean) =>
  seasonNames[Math.floor(((month + (south ? 6 : 0) + 10) % 12) / 3)]!;

// South of the equator clocks go forward in our winter, which is all a browser tells about the
// hemisphere. Without summer time the northern seasons apply.
export function looksSouth(year = new Date().getFullYear()) {
  const offset = (month: number) => new Date(year, month, 1).getTimezoneOffset();
  return offset(0) < offset(6);
}

// At least three of the four corners have a color of the season.
export function fitsSeason(corners: readonly Color[], season: Season, least = 3) {
  const fitting = corners.filter(([, a, b]) => {
    const angle = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
    return seasons[season].some(([from, to]) => (angle >= from && angle < to) || angle + 360 < to);
  });
  return fitting.length >= least;
}
