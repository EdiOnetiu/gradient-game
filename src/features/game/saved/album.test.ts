import { expect, test } from 'vitest';
import { albumOf } from './album';
import { parsePuzzle } from '../engine/puzzleId';
import type { Piece } from './progress';

let count = 0;
const played = (on: string | undefined, news: Partial<Piece> = {}): Piece => ({
  mode: 'Zen',
  puzzle: parsePuzzle(`v3-4x4-35236fda346627c1c9ffd572-c-${count++}`)!,
  history: [],
  hints: 0,
  undos: 0,
  day: undefined,
  at: new Date((on ?? '2026-12-20') + 'T12:00').getTime(),
  on,
  hour: undefined,
  score: 0,
  minimum: 1,
  patterns: false,
  home: 2,
  late: false,
  ...news,
});

test('each day played hangs once, its Daily before the first one solved', () => {
  const first = played('2026-12-20');
  const daily = played('2026-12-20', { mode: 'Daily', day: '2026-12-20', at: first.at + 1000 });
  // An older Daily solved on this day is no better than the first one.
  const older = played('2026-12-21', { mode: 'Daily', day: '2026-12-01' });
  const before = played('2026-12-21', { at: older.at - 1000 });
  const { winter, spring } = albumOf([older, daily, before, first, played('2027-03-01')], false);
  expect(winter).toEqual([[daily, before]]);
  expect(spring.flat()).toHaveLength(1);
  // An older solve knows only its moment.
  expect(albumOf([played(undefined)], false).winter.flat()).toHaveLength(1);
});

test('all years fill the pages together, and after a full page the next day starts a new one', () => {
  const years = [2026, 2027].flatMap((year) =>
    Array.from({ length: 20 }, (_, i) => played(`${year}-07-${String(i + 1).padStart(2, '0')}`)),
  );
  // The thirtieth day fills the page and starts none.
  expect(albumOf(years.slice(0, 30), false).summer).toEqual([years.slice(0, 30)]);
  const { summer } = albumOf([...years].reverse(), false);
  expect(summer).toEqual([years.slice(0, 30), years.slice(30)]);
});

test('the other hemisphere moves the days and loses none', () => {
  const all = Array.from({ length: 12 }, (_, i) =>
    played(`2026-${String(i + 1).padStart(2, '0')}-05`),
  );
  const north = albumOf(all, false);
  const south = albumOf(all, true);
  expect(south.summer).toEqual(north.winter);
  expect(south.autumn).toEqual(north.spring);
  expect(Object.values(south).flat(2)).toHaveLength(12);
});
