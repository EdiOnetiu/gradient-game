import { expect, test } from 'vitest';
import { hintFor } from './classic';
import { prepared, sizes } from './generate';
import { toOklab } from './gradient';
import { randomDraws } from './puzzle';
import { openingOf } from './puzzleId';
import { reasonFor } from './reason';

const axes = { lighter: 0, darker: 0, pinker: 1, greener: 1, yellower: 2, bluer: 2 };

test('the reason agrees with the colors on 1,000 random boards', () => {
  let explained = 0;
  for (let seed = 0; seed < 1000; seed++) {
    const puzzle = prepared(sizes[seed % sizes.length]!, seed, randomDraws(seed));
    const { width, colors } = puzzle;
    const board = openingOf(puzzle);
    const hint = hintFor(board)!;
    const reason = reasonFor(puzzle, board, hint);
    if (!reason) continue;
    explained++;
    const [, which, word, scope] = /^The (\w+) tile is (\w+) than the (.+)\.$/.exec(reason)!;
    const at = hint[which === 'first' ? 0 : 1];
    const [x, y] = [at % width, Math.floor(at / width)];
    const compared = (order: readonly number[]) =>
      order.flatMap((id, i) => {
        const [dx, dy] = [Math.abs((i % width) - x), Math.abs(Math.floor(i / width) - y)];
        const inside = {
          'rest of its row': dy === 0 && dx > 0,
          'rest of its column': dx === 0 && dy > 0,
          'tiles beside it': dy === 0 && dx === 1,
          'tiles above and below it': dx === 0 && dy === 1,
        }[scope!]!;
        return inside ? [toOklab(colors[id]!)] : [];
      });
    const others = compared(board);
    expect(others.length).toBeGreaterThan(1);
    const axis = axes[word as keyof typeof axes];
    const sign = ['darker', 'greener', 'bluer'].includes(word!) ? -1 : 1;
    const own = toOklab(colors[board[at]!]!);
    for (const other of others) expect(sign * (own[axis]! - other[axis]!)).toBeGreaterThan(0.04);
    // The finished gradient has no such difference there.
    const home = toOklab(colors[at]!)[axis]!;
    const finished = compared(colors.map((_, i) => i));
    expect(finished.every((other) => sign * (home - other[axis]!) > 0)).toBe(false);
    // The word names the color of the tile itself: a violet is never greener.
    if (axis) expect(sign * own[axis]!).toBeGreaterThan(Math.abs(own[3 - axis]!));
  }
  expect(explained).toBeGreaterThan(700);
});

test('without a clear difference there is no reason', () => {
  const puzzle = prepared('5x5', 1, randomDraws(1));
  const gray = { ...puzzle, colors: puzzle.colors.map(() => [128, 128, 128] as const) };
  expect(reasonFor(gray, openingOf(puzzle), [1, 2])).toBeNull();
});
