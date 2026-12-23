import { test, expect } from 'vitest';
import { createAfterglow } from './afterglow';

function lab(rgb: readonly number[]) {
  const [r = 0, g = 0, b = 0] = rgb
    .map((n) => n / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
    m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

test.each([4, 5, 6] as const)(
  'Afterglow %i keeps every pair at least 5 apart in OKLab × 100',
  (size) => {
    const { colors } = createAfterglow(size, 0);
    expect(colors).toHaveLength(size * size);
    expect([colors[0], colors[size - 1], colors[size * (size - 1)], colors.at(-1)]).toEqual([
      [53, 35, 111],
      [218, 52, 102],
      [39, 193, 201],
      [255, 213, 114],
    ]);
    for (const channel of colors.flat())
      expect(Number.isInteger(channel) && channel >= 0 && channel <= 255).toBe(true);
    const points = colors.map(lab);
    for (const [i, a] of points.entries())
      for (const b of points.slice(i + 1)) {
        expect(100 * Math.hypot(...a.map((v, k) => v - b[k]!))).toBeGreaterThanOrEqual(5);
      }
  },
);

test('Hard keeps its original colors in the middle rows', () => {
  expect(createAfterglow(6, 0).colors.slice(12, 24)).toEqual([
    [62, 98, 148],
    [101, 107, 143],
    [136, 114, 137],
    [170, 119, 130],
    [204, 123, 121],
    [237, 125, 110],
    [61, 129, 166],
    [107, 137, 158],
    [144, 143, 149],
    [178, 149, 139],
    [212, 153, 127],
    [244, 155, 112],
  ]);
});
