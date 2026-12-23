import { describe, expect, test } from 'vitest';
import { afterglow } from './afterglow';
import fixture from './fixtures/puzzles.json';
import { lockColor } from './gradient';
import { createPuzzle, isSolved } from './puzzle';
import { isLocked, openingOf, parsePuzzle, type Puzzle } from './puzzleId';

const corners = '35236fda346627c1c9ffd572';

function parsed(id: string): Puzzle {
  const puzzle = parsePuzzle(id);
  if (!puzzle) throw new Error(`Expected a valid puzzle: ${id}`);
  return puzzle;
}

describe.each(fixture.puzzles)('$id', (expected) => {
  const puzzle = parsed(expected.id);
  const locked = puzzle.colors.flatMap((color, position) =>
    isLocked(puzzle, position) ? [[position, lockColor(color)]] : [],
  );

  test('reproduces the size, colors, opening and lock colors', () => {
    expect(puzzle).toMatchObject({
      id: expected.id,
      width: expected.width,
      height: expected.height,
      colors: expected.colors,
    });
    expect(openingOf(puzzle)).toEqual(expected.opening);
    expect(locked).toEqual(expected.lockColors);
  });
});

test.each(fixture.invalid)('rejects %j', (id) => {
  expect(parsePuzzle(id)).toBeNull();
});

test('rejects surrounding text and blends outside sRGB', () => {
  const id = `v3-4x4-${corners}-c-1`;
  expect(parsePuzzle(id)).not.toBeNull();
  for (const text of [` ${id}`, `${id}\n`, `${id}-1`, id.replace('c-1', 'c--1')])
    expect(parsePuzzle(text)).toBeNull();
  // Halfway from blue to green, the OKLab blend is a color sRGB cannot show.
  expect(parsePuzzle('v3-4x4-0000ff00ff000000ff00ff00-c-1')).toBeNull();
});

test('accepts both seed extremes', () => {
  expect(parsed(`v3-4x4-${corners}-c-0`).seed).toBe(0);
  expect(parsed(`v3-4x4-${corners}-c-4294967295`).seed).toBe(0xffffffff);
});

test.each([4, 5, 6] as const)('matches v2 Afterglow at size %i', (size) => {
  for (const seed of [0, 42, 20261220, 0xffffffff]) {
    const puzzle = parsed(`v3-${size}x${size}-${corners}-c-${seed}`);
    expect(puzzle.colors).toEqual(afterglow[size]);
    expect(openingOf(puzzle)).toEqual(createPuzzle(seed, size).opening);
  }
});

test.each(['4x4', '5x5', '6x6', '7x7', '8x8', '4x6'])(
  '%s openings are unsolved permutations that keep locked tiles home',
  (size) => {
    for (const locks of ['c', 'e'])
      for (let seed = 0; seed < 64; seed++) {
        const puzzle = parsed(`v3-${size}-${corners}-${locks}-${seed}`);
        const opening = openingOf(puzzle);
        const home = puzzle.colors.map((_, i) => i);
        expect([...opening].sort((a, b) => a - b)).toEqual(home);
        expect(isSolved(opening)).toBe(false);
        for (const i of home) if (isLocked(puzzle, i)) expect(opening[i]).toBe(i);
      }
  },
);

test('locks the corners or the whole edge of a rectangular board', () => {
  const lockedOn = (locks: Puzzle['locks']) =>
    Array.from({ length: 24 }, (_, i) => i).filter((i) =>
      isLocked({ width: 4, height: 6, locks }, i),
    );
  expect(lockedOn('corners')).toEqual([0, 3, 20, 23]);
  expect(lockedOn('edge')).toEqual([0, 1, 2, 3, 4, 7, 8, 11, 12, 15, 16, 19, 20, 21, 22, 23]);
});
