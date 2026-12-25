import { expect, test } from 'vitest';
import { createGradient, isClean, prepared, sizes } from './generate';
import { toOklab, type Color } from './gradient';
import { randomDraws } from './puzzle';
import { fitsSeason, looksSouth, seasonIn, type Season } from './season';

test('the seasons follow the months', () => {
  const found = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((month) =>
    seasonIn(month, looksSouth(2026)),
  );
  expect(found.slice(2, 5)).toEqual([found[2], found[2], found[2]]);
  expect(new Set(found).size).toBe(4);
  expect(found[11]).toBe(found[1]);
});

test.each(['spring', 'summer', 'autumn', 'winter'] as Season[])(
  'the largest board follows %s with two corners at least',
  (season) => {
    const random = randomDraws(5);
    const ids = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const { id } = prepared('7x7', i, random, season);
      const corners = id.split('-')[2]!.match(/.{6}/g)!;
      const labs = corners.map((hex) =>
        toOklab(hex.match(/../g)!.map((byte) => parseInt(byte, 16)) as unknown as Color),
      );
      expect(fitsSeason(labs, season, 2), id).toBe(true);
      ids.add(corners.sort().join());
    }
    expect(ids.size).toBeGreaterThan(15);
  },
);

test.each(['spring', 'summer', 'autumn', 'winter'] as Season[])(
  'gradients lean to %s and stay clean',
  (season) => {
    const share = (now?: Season) => {
      const random = randomDraws(3);
      let fitting = 0;
      for (let i = 0; i < 100; i++) {
        const puzzle = createGradient(sizes[i % sizes.length]!, i, random, now);
        expect(isClean(puzzle), puzzle.id).toBe(true);
        const { colors, width } = puzzle;
        const last = colors.length - 1;
        const corners = [0, width - 1, last - width + 1, last].map((at) => toOklab(colors[at]!));
        fitting += Number(fitsSeason(corners, season));
      }
      return fitting;
    };
    const [without, leaning] = [share(), share(season)];
    expect(leaning).toBeGreaterThan(without + 15);
  },
  60_000,
);
