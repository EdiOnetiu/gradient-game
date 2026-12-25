import { expect, test } from 'vitest';
import type { Color } from './gradient';
import { mosaicOf } from './mosaic';

const rainbow: Color[] = [
  [230, 60, 60],
  [60, 170, 80],
  [70, 90, 230],
  [220, 180, 40],
];
const placed = (count: number) => {
  const { tiles, middle, ...size } = mosaicOf(Array(count).fill(rainbow));
  return { ...size, tiles: tiles.map(({ x, y, color }) => [x - middle[0], y - middle[1], color]) };
};

test('a tile of the picture never moves and never changes', () => {
  const all = placed(500).tiles;
  for (const count of [1, 2, 7, 30, 499]) expect(placed(count).tiles).toEqual(all.slice(0, count));
  expect(new Set(all.map(([x, y]) => x + ' ' + y)).size).toBe(500);
});

test('the picture stays nearly square', () => {
  for (let count = 1; count < 200; count++) {
    const { width, height } = placed(count);
    expect(Math.abs(width - height)).toBeLessThanOrEqual(1);
    expect(width * height - count).toBeLessThan(Math.max(width, height));
  }
  expect(mosaicOf([])).toMatchObject({ width: 0, height: 0, tiles: [] });
});

test('each side takes the color of its hue', () => {
  const at = (x: number, y: number) =>
    placed(121).tiles.find(([left, top]) => left === x && top === y)![2];
  expect(at(5, 1)).toEqual(rainbow[0]);
  expect(at(-5, 2)).toEqual(rainbow[1]);
  expect(at(0, -5)).toEqual(rainbow[2]);
  expect(at(0, 5)).toEqual(rainbow[3]);
});
