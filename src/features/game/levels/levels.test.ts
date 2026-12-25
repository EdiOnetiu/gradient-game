import { expect, test } from 'vitest';
import { isClean } from '../engine/generate';
import { chapters, levelAfter, openLevel } from './levels';

test('every chapter has twelve different, readable levels', () => {
  const all = chapters.flatMap(({ levels }) => levels);
  for (const { levels } of chapters) expect(levels).toHaveLength(12);
  for (const { name, puzzle } of all) expect(puzzle && isClean(puzzle), name).toBe(true);
  expect(new Set(all.map(({ puzzle }) => puzzle.id)).size).toBe(all.length);
  expect(new Set(all.map(({ name }) => name)).size).toBe(all.length);
});

// Saved solves, titles and links know the levels by their IDs.
test('the levels of released chapters never change', () => {
  const sums = chapters.map(({ levels }) =>
    [...levels.map(({ puzzle }) => puzzle.id).join()].reduce(
      (sum, letter) => (31 * sum + letter.charCodeAt(0)) >>> 0,
      0,
    ),
  );
  expect(sums).toMatchInlineSnapshot(`
    [
      353101559,
      1212587307,
      3433189116,
      3770574262,
      3163535187,
      486689928,
      1189850255,
      2610174183,
      1153917376,
    ]
  `);
});

test('the first unsolved level is open, and a win leads on', () => {
  const [one, two, three] = chapters[0]!.levels;
  const best = { [one!.puzzle.id]: 1000, [three!.puzzle.id]: 500 };
  expect(openLevel({})).toBe(one);
  expect(openLevel(best)).toBe(two);
  expect(levelAfter(one!.puzzle.id, best)).toBe(two);
  // A game from before the levels leads to the open one.
  expect(levelAfter('v3-4x4-35236fda346627c1c9ffd572-c-42', best)).toBe(two);
  expect(levelAfter(chapters.at(-1)!.levels.at(-1)!.puzzle.id, best)).toBeUndefined();
});
