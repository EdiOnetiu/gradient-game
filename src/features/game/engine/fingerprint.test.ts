import { expect, test } from 'vitest';
import { arcsOf, factsOf } from './fingerprint';

test('the facts of a fingerprint, counted by hand', () => {
  // On a 4×4 board: one to the right, corner to corner, one down.
  expect(
    factsOf(
      [
        [0, 1],
        [0, 15],
        [15, 11],
      ],
      4,
    ),
  ).toEqual({ swaps: 3, longest: 6, busiest: 2 });
  expect(factsOf([], 4)).toEqual({ swaps: 0, longest: 0, busiest: 0 });
});

test('an arc runs between the middles of its tiles', () => {
  expect(arcsOf([[0, 6]], 4)[0]).toMatchObject({ x: 0.5, y: 0.5, u: 2.5, v: 1.5 });
});
