import { expect, test as always, vi } from 'vitest';
import { hintFor, minimumMoves } from '../engine/classic';
import { swap } from '../engine/puzzle';
import { openingOf, parsePuzzle } from '../engine/puzzleId';
import { chapters } from '../levels/levels';
import { announceOops, oopsOf } from './oops';
import { addProgress, exportProgress, readProgress } from './saveFile';
import { records, syncProgress } from './progress';
import { beginAttempt, gameReducer } from '../engine/game';
import { birthdayDate, birthdayPuzzle } from '../birthdays';
import { oopsOn } from './oopsSwitch';
import type { Piece } from './progress';
import { classicScore } from '../engine/classic';

const test = always.skipIf(!oopsOn);
type Swap = readonly [number, number];
let clock = 1_700_000_000_000;
const board = (size: string, seed = 1) =>
  parsePuzzle(`v3-${size}-35236fda346627c1c9ffd572-c-${seed}`)!;

// A whole game: these swaps first, then the shortest way home.
function game(puzzle: Piece['puzzle'], first: readonly Swap[] = [], news: Partial<Piece> = {}) {
  let tiles = first.reduce((all, pair) => swap(all, ...pair), openingOf(puzzle) as number[]);
  const history = [...first];
  for (let next = hintFor(tiles); next; next = hintFor(tiles)) {
    history.push(next);
    tiles = swap(tiles, ...next) as number[];
  }
  const minimum = minimumMoves(openingOf(puzzle));
  const { hints = 0, undos = 0 } = news;
  const score = classicScore(minimum, history.length, undos, hints);
  const base = { mode: 'Classic', puzzle, history, minimum, hints, undos, score, at: clock++ };
  return { ...base, late: false, patterns: false, home: 1, ...news } as Piece;
}
const ids = (...solves: Piece[]) => oopsOf(solves, {}).map(({ id }) => id);
// Any two places that are not home and do not come home by this swap.
const wrongPair = (tiles: readonly number[]): Swap => {
  for (let a = 0; a < tiles.length; a++)
    for (let b = a + 1; b < tiles.length; b++)
      if (tiles[a] !== a && tiles[b] !== b && tiles[a] !== b && tiles[b] !== a) return [a, b];
  throw new Error('No such pair');
};
const times = (count: number, pair: Swap) => Array.from({ length: count }, () => pair);
const pairOf = (puzzle: Piece['puzzle']) => wrongPair(openingOf(puzzle));

test('good games on every level bring none', () => {
  const all = chapters.flatMap(({ levels }) => levels.map(({ puzzle }) => game(puzzle)));
  expect(ids(...all)).toEqual([]);
  // The same games again are not worse, and a few hints or undos are fine.
  const again = all.map(({ puzzle }) => game(puzzle, [], { hints: 0 }));
  expect(ids(...all, ...again)).toEqual([]);
});

// Fetches the tile that belongs in a place, then goes on where that one came from. One tile
// travels in every swap, and the score is still 1000.
test('a perfect game that follows the empty place brings none', () => {
  const puzzles = [
    ...chapters.flatMap(({ levels }) => levels.map(({ puzzle }) => puzzle)),
    ...Array.from({ length: 50 }, (_, seed) => board('8x8', seed)),
  ];
  const all = puzzles.map((puzzle) => {
    let tiles: readonly number[] = openingOf(puzzle);
    const history: Swap[] = [];
    for (let place = 0; place < tiles.length; place++)
      for (let at = place; tiles[at] !== at;) {
        const from = tiles.indexOf(at);
        history.push([at, from]);
        tiles = swap(tiles, at, from);
        at = from;
      }
    const solved = game(puzzle, history);
    expect(solved.score).toBe(1000);
    return solved;
  });
  expect(ids(...all)).toEqual([]);
});

test('counts undos and hints', () => {
  const large = board('8x8');
  expect(ids(game(large, [], { undos: 9, hints: 5 }))).toEqual([]);
  expect(ids(game(large, [], { undos: 10 }))).toEqual(['second-guesser']);
  expect(ids(game(large, [], { hints: 6 }))).toEqual(['phone-a-friend']);
});

test('the same two tiles three times, in either order', () => {
  const puzzle = board('8x8');
  const [a, b] = pairOf(puzzle);
  const twice: Swap[] = [
    [a, b],
    [b, a],
  ];
  expect(ids(game(puzzle, twice))).not.toContain('are-we-there-yet');
  expect(ids(game(puzzle, [...twice, [a, b]]))).toContain('are-we-there-yet');
});

test('straight back by hand three times, where three swaps are one time', () => {
  const puzzle = board('8x8');
  const pair = pairOf(puzzle);
  const [c, d] = [40, 41];
  const three = [...times(3, pair), [c, d]] as Swap[];
  expect(ids(game(puzzle, [...three, ...three]))).not.toContain('there-is-a-button');
  expect(ids(game(puzzle, [...three, ...three, ...three]))).toContain('there-is-a-button');
  expect(ids(game(puzzle, times(4, pair)))).not.toContain('there-is-a-button');
  expect(ids(game(puzzle, times(6, pair)))).toContain('there-is-a-button');
});

test('a different swap one from the finish', () => {
  const puzzle = board('5x5');
  const best = game(puzzle).history;
  const almost = best.slice(0, -1);
  const end = best.at(-1)!;
  const other = [1, 2, 3].find((place) => !end.includes(place))!;
  expect(ids(game(puzzle, almost))).not.toContain('one-job');
  expect(ids(game(puzzle, [...almost, [end[0], other]]))).toContain('one-job');
});

test('three swaps at the start without a tile at home', () => {
  const puzzle = board('8x8');
  const pair = pairOf(puzzle);
  expect(ids(game(puzzle, times(3, pair)))).toContain('wrong-foot');
  expect(ids(game(puzzle, times(2, pair)))).not.toContain('wrong-foot');
});

test('two tiles that were both right, twice', () => {
  const puzzle = board('6x6');
  // Both are home before the last two swaps.
  const best = game(puzzle).history;
  const [a, b] = [1, 2];
  const start = best.slice(0, 5);
  const once = [...start, [a, b], [a, b]] as Swap[];
  expect(ids(game(puzzle, once))).not.toContain('butterfingers');
  expect(ids(game(puzzle, [...once, [a, b], [a, b]]))).toContain('butterfingers');
});

test('exactly 13 swaps on a 4×4', () => {
  // Swaps come in pairs above the fewest, so only boards with an odd number can end at 13.
  const puzzle = Array.from({ length: 50 }, (_, seed) => board('4x4', seed)).find(
    (one) => minimumMoves(openingOf(one)) === 9,
  )!;
  const pair = pairOf(puzzle);
  expect(game(puzzle, times(4, pair)).history).toHaveLength(13);
  expect(ids(game(puzzle, times(4, pair)))).toContain('unlucky-thirteen');
  expect(ids(game(puzzle, times(2, pair)))).not.toContain('unlucky-thirteen');
});

const scored = (score: number, news: Partial<Piece> = {}) =>
  game(board('8x8'), [], { score, ...news });
// 28 December 2026 is a Monday.
const sunday = { on: '2026-12-27' };
const monday = { on: '2026-12-28' };
const other = (score: number, news: Partial<Piece> = {}) =>
  scored(score, { ...sunday, puzzle: board('8x8', 1000 + (clock % 1000)), ...news });

test('scores, in the order of the games', () => {
  expect(ids(other(400))).toEqual([]);
  expect(ids(other(399))).toEqual(['so-beautiful-so-wrong']);
  expect(ids(other(599, monday))).toEqual(['monday']);
  expect(ids(other(600, monday))).toEqual([]);
  expect(ids(other(599))).toEqual([]);
  const [first, second] = [scored(900, sunday), scored(700, sunday)];
  expect(ids(second, first)).toEqual(['it-was-better-before']);
  expect(ids(scored(700, sunday), scored(900, sunday))).toEqual([]);
  expect(ids(other(1000), other(599))).toEqual(['hero-of-yesterday']);
  expect(ids(other(1000), other(700), other(599))).toEqual([]);
});

test('the score never counts in Zen, and nothing on the own birthday', () => {
  const zen = { mode: 'Zen' } as const;
  expect(ids(scored(1000), scored(100, { ...monday, ...zen }))).toEqual([]);
  // A game in Zen does not come between two others.
  expect(ids(other(1000), other(100, zen), other(599))).toEqual(['hero-of-yesterday']);
  const own = { mode: 'Shared', puzzle: birthdayPuzzle(3, 14) } as const;
  const games = [scored(1000, own), scored(100, { ...own, ...monday, hints: 6, undos: 10 })];
  const names = (birthday?: string) => oopsOf(games, { birthday }).map(({ id }) => id);
  expect(names()).toHaveLength(6);
  expect(names(birthdayDate(3, 14))).toEqual([]);
  // In Zen it is a gradient like any other.
  const calm = [scored(0, { ...own, ...zen, hints: 6 })];
  expect(oopsOf(calm, { birthday: birthdayDate(3, 14) })).toHaveLength(1);
});

test('a win names only what it brought, and nothing takes it away again', () => {
  localStorage.clear();
  // A Monday would bring one more.
  vi.setSystemTime(new Date('2026-12-26T12:00Z'));
  const play = (seed: number, undos: number) => {
    let one = beginAttempt('Classic', board('4x4', seed));
    for (let i = 0; i < undos; i++) {
      one = gameReducer(one, { type: 'drag', from: 1, position: 2 });
      one = gameReducer(one, { type: 'undo' });
    }
    for (let next = hintFor(one.board); next; next = hintFor(one.board))
      one = gameReducer(one, { type: 'drag', from: next[0], position: next[1] });
    syncProgress(one, false, () => {});
  };
  const news = () => announceOops().map(({ id }) => id);
  const shown = () => {
    const { solves, oops } = records('2026-12-28');
    return oopsOf(solves, {}, oops).map(({ id, solve }) => [id, !!solve]);
  };
  play(1, 1);
  expect(news()).toEqual([]);
  play(2, 10);
  expect(news()).toEqual(['second-guesser']);
  play(3, 10);
  expect(news()).toEqual([]);
  // A file brings what was earned on another device, here with a solve that is gone.
  const file = JSON.parse(exportProgress()!);
  for (const key of Object.keys(file.entries))
    if (key.startsWith('gradient-game.solve')) delete file.entries[key];
  localStorage.clear();
  addProgress(readProgress(JSON.stringify(file)) as Record<string, unknown>, false);
  expect(shown()).toEqual([['second-guesser', false]]);
  expect(news()).toEqual([]);
  play(4, 10);
  expect(news()).toEqual([]);
  expect(shown()).toEqual([['second-guesser', true]]);
  vi.useRealTimers();
});
