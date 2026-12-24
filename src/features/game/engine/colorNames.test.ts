import { expect, test } from 'vitest';
import { colorName, familiesOf } from './colorNames';
import { parsePuzzle } from './puzzleId';
import prepared from './zen-6x6.json';

const look = (corners: string) => {
  const { colors, width } = parsePuzzle(`v3-6x6-${corners}-c-1`)!;
  return [colorName(colors, width), familiesOf(colors)];
};

test('names a gradient by two corners and finds its main colors', () => {
  expect(look('35236fda346627c1c9ffd572')).toEqual(['Indigo to cream', ['Blue']]);
  // Two corners of one name give way to another corner.
  expect(look('d9486bffc27a9a4fc0d9486b')).toEqual(['Rose to apricot', ['Red', 'Pink']]);
});

test('every prepared gradient gets a name and at least one color', () => {
  for (const corners of prepared) {
    const [name, found] = look(corners);
    expect(name).toMatch(/^[A-Z][a-z ]+$/);
    expect(found!.length, corners).toBeGreaterThan(0);
  }
});
