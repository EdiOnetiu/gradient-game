import { expect, test } from 'vitest';
import { toOklab, type Color } from './gradient';
import { cornersFrom, mixedPuzzle, ownPuzzle } from './own';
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

test('a mix keeps two corners of each gradient in their places', () => {
  const other = ['1b7f5c', 'f08a24', '3b5bdb', 'ffe3ec'];
  const mix = mixedPuzzle(vivid, other, '4x4', 7);
  expect(mix.moved).toBe(false);
  const corners = mix.puzzle!.id.split('-')[2]!.match(/.{6}/g)!;
  const own = corners.filter((corner, i) => corner === vivid[i]);
  const others = corners.filter((corner, i) => corner === other[i]);
  expect([own.length, others.length]).toEqual([2, 2]);
  // Nothing to tell apart in two gray ones.
  const gray = ['808080', '828282', '858585', '888888'];
  expect(mixedPuzzle(gray, gray, '4x4', 7).puzzle).toBeNull();
});

test('a photo gives colors close to its own, in their places', () => {
  // Two of these mixed in the middle would be hard to tell apart, so they have to move.
  const plain: Color[][] = [[[26, 79, 208]], [[224, 69, 122]], [[32, 176, 128]], [[255, 224, 138]]];
  const corners = cornersFrom(plain, '5x5', randomDraws(1))!;
  expect(ownPuzzle(corners, '5x5', 7)).toMatchObject({ width: 5 });
  corners.forEach((corner, i) => {
    const color = toOklab(corner.match(/../g)!.map((byte) => parseInt(byte, 16)) as never);
    const [light, a, b] = toOklab(plain[i]![0]!);
    expect(Math.hypot(color[0] - light, color[1] - a, color[2] - b)).toBeLessThan(0.25);
  });
  // A photo of a blue sky still gives a small board.
  const sky: Color[][] = [[[60, 120, 220]], [[70, 130, 225]], [[140, 180, 240]], [[150, 190, 245]]];
  expect(ownPuzzle(cornersFrom(sky, '6x6', randomDraws(1))!, '6x6', 7)).not.toBeNull();
  // A gray photo has no colors to give.
  const gray: Color[][] = [[[120, 120, 125]], [[121, 121, 121]], [[90, 90, 92]], [[140, 140, 140]]];
  expect(cornersFrom(gray, '5x5', randomDraws(1))).toBeNull();
});

test('nearly any four picked colors can be played, and the same ones look the same', () => {
  const sets = [
    ['000000', 'ffffff', 'ff0000', '0000ff'],
    ['ff0000', 'ffff00', '00ff00', '0000ff'],
    ['1a4fd0', 'e0457a', '20b080', 'ffe08a'],
  ];
  const random = randomDraws(4);
  const byte = () =>
    Math.floor(random() * 256)
      .toString(16)
      .padStart(2, '0');
  for (let i = 0; i < 200; i++) sets.push([0, 1, 2, 3].map(() => byte() + byte() + byte()));
  const colors = (corners: string[], seed: number) => ownPuzzle(corners, '5x5', seed)?.colors;
  const refused = sets.filter((corners) => !colors(corners, 7));
  expect(sets.slice(0, 3).every((corners) => colors(corners, 7))).toBe(true);
  expect(refused.length).toBeLessThan(3);
  for (const corners of sets.slice(0, 3)) expect(colors(corners, 1)).toEqual(colors(corners, 2));
}, 30_000);
