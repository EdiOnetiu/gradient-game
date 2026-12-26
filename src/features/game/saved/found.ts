import { cornersIn, placeOf, type Place } from '../engine/atlas';
import type { Piece } from './progress';
import { inOrder } from './stats';

type Solve = Pick<Piece, 'at' | 'puzzle' | 'score'>;
const placesOf = (puzzle: Solve['puzzle']) => [...new Set(cornersIn(puzzle).map(placeOf))];

// The colors at the corners of every solved gradient, in the order they were found, each with the
// first gradient that had it.
export function colorsFound<T extends Solve>(solves: readonly T[]) {
  const found = new Map<Place, T>();
  for (const solve of inOrder(solves))
    for (const place of placesOf(solve.puzzle)) if (!found.has(place)) found.set(place, solve);
  return found;
}

// The colors of a gradient that the solves have only now. None if its solve was not stored.
export function newColors(
  puzzle: Solve['puzzle'],
  before: readonly Solve[],
  after: readonly Solve[],
) {
  const [old, found] = [colorsFound(before), colorsFound(after)];
  return placesOf(puzzle).filter((place) => !old.has(place) && found.has(place));
}
