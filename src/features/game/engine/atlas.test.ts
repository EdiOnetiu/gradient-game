import { expect, test } from 'vitest';
import { layoutOf, placeOf, places } from './atlas';
import { toOklab, type Color } from './gradient';

const rgbOf = (hex: string) =>
  hex.match(/\w\w/g)!.map((byte) => parseInt(byte, 16)) as unknown as Color;

test('every color has a place with one plain name', () => {
  expect(places.length).toBe(248);
  expect(new Set(places.map(({ name }) => name.toLowerCase())).size).toBe(places.length);
  expect(new Set(places.map(({ place }) => place)).size).toBe(places.length);
  for (const { name } of places) expect(name).toMatch(/^[A-Z][a-z]+( [A-Z][a-z]+)?$/);
  for (let r = 0; r < 256; r += 15)
    for (let g = 0; g < 256; g += 15)
      for (let b = 0; b < 256; b += 15) expect(placeOf([r, g, b]), `${r} ${g} ${b}`).toBeDefined();
});

test('the color shown for a place lies in that place', () => {
  for (const one of places) expect(placeOf(rgbOf(one.color))).toBe(one);
});

test('two hues make one part of the color wheel, and grays have none', () => {
  for (const one of places) {
    const [, a, b] = toOklab(rgbOf(one.color));
    const { hue } = layoutOf(one);
    if (hue === null) expect(Math.hypot(a, b)).toBeLessThanOrEqual(0.04);
    else expect(Math.floor(hue / 2)).toBe(Math.floor((Math.atan2(b, a) / Math.PI + 1) * 6) % 12);
  }
});

// A place keeps its number for good, because the colors found are counted from old solves.
test('known places stay where they are', () => {
  const nameOf = (hex: string) => placeOf(rgbOf(hex)).place;
  expect(['35236f', 'da3466', '27c1c9', 'ffd572', '808080'].map(nameOf)).toMatchInlineSnapshot(`
    [
      85,
      149,
      20,
      215,
      290,
    ]
  `);
});
