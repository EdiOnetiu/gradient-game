import { expect, test } from 'vitest';
import { createGradient, isClean, prepared, sizes } from './generate';
import { randomDraws } from './puzzle';
import { parsePuzzle } from './puzzleId';
import prepared6 from './zen-6x6.json';
import prepared7 from './zen-7x7.json';
import moods from './zen-moods.json';

test.each(sizes)(
  '200 new %s gradients are different, clean and kept by their ID',
  (size) => {
    const random = randomDraws(7);
    const ids = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const puzzle = createGradient(size, i, random);
      expect(puzzle.width + 'x' + puzzle.height).toBe(size);
      expect(isClean(puzzle), puzzle.id).toBe(true);
      expect(parsePuzzle(puzzle.id)).toEqual(puzzle);
      ids.add(puzzle.id.replace(/-\d+$/, ''));
    }
    // The prepared set of 7×7 repeats at some point.
    expect(ids.size).toBeGreaterThan(size === '7x7' ? 150 : 195);
  },
  60_000,
);

test.each([
  ['6x6', prepared6],
  ['4x4', moods],
  ['7x7', prepared7],
])('every prepared %s gradient is clean', (size, list) => {
  for (const corners of list)
    expect(isClean(parsePuzzle(`v3-${size}-${corners}-c-1`)!), corners).toBe(true);
});

// The badges take their colors from this list, so another length would change them.
test('the first list keeps its length', () => expect(prepared6).toHaveLength(115));

test('a prepared gradient fits every size and also helps when no search succeeds', () => {
  for (const size of sizes)
    for (let i = 0; i < 100; i++) expect(isClean(prepared(size, i, randomDraws(i)))).toBe(true);
  const start = performance.now();
  expect(createGradient('6x6', 1, () => 0).seed).toBe(1);
  expect(performance.now() - start).toBeLessThan(300);
});
