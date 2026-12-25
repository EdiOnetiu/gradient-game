import { expect, test } from 'vitest';
import { toOklab, type Color } from './gradient';
import { cornersFrom, ownPuzzle } from './own';
import { randomDraws } from './puzzle';

const vivid = ['35236f', 'da3466', '27c1c9', 'ffd572'];

test('own colors become a gradient of the chosen size, or a smaller one', () => {
  expect(ownPuzzle(vivid, '4x4', 7)?.id).toBe(`v3-4x4-${vivid.join('')}-c-7`);
  expect(ownPuzzle(vivid, '6x6', 7)).toMatchObject({ width: 6, height: 6 });
  // These two pairs lie too close for many tiles.
  const near = ['35236f', '8a3466', '27819a', 'd0b572'];
  const smaller = ownPuzzle(near, '7x7', 7)!;
  expect(smaller.width).toBeLessThan(7);
  expect(ownPuzzle(['808080', '828282', '858585', '888888'], '4x4', 7)).toBeNull();
  // Never larger than chosen.
  expect(ownPuzzle(vivid, '4x4', 7)!.colors).toHaveLength(16);
});

test('a photo gives colors close to its own, in their places', () => {
  // Two of these mixed in the middle would be hard to tell apart, so they have to move.
  const plain: Color[][] = [[[26, 79, 208]], [[224, 69, 122]], [[32, 176, 128]], [[255, 224, 138]]];
  const corners = cornersFrom(plain, randomDraws(1))!;
  expect(ownPuzzle(corners, '5x5', 7)).toMatchObject({ width: 5 });
  corners.forEach((corner, i) => {
    const color = toOklab(corner.match(/../g)!.map((byte) => parseInt(byte, 16)) as never);
    const [light, a, b] = toOklab(plain[i]![0]!);
    expect(Math.hypot(color[0] - light, color[1] - a, color[2] - b)).toBeLessThan(0.25);
  });
  // A gray photo has no colors to give.
  const gray: Color[][] = [[[120, 120, 125]], [[121, 121, 121]], [[90, 90, 92]], [[140, 140, 140]]];
  expect(cornersFrom(gray, randomDraws(1))).toBeNull();
});
