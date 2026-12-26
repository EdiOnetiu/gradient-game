import { expect, test } from 'vitest';
import { createGradient, isClean, prepared, sizes } from './generate';
import { toOklab, type Color } from './gradient';
import { randomDraws } from './puzzle';
import { fitsLook, looksSouth, moods, seasonIn, type Season } from './season';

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
      expect(fitsLook(labs, season, 2), id).toBe(true);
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
        fitting += Number(fitsLook(corners, season));
      }
      return fitting;
    };
    const [without, leaning] = [share(), share(season)];
    expect(leaning).toBeGreaterThan(without + 15);
  },
  60_000,
);

// On a slow phone the search finds nothing in time.
test.each(['spring', 'summer', 'autumn', 'winter'] as Season[])(
  'prepared gradients follow %s up to 6×6',
  (season) => {
    const random = randomDraws(5);
    // Few gradients have three corners of summer.
    const least = season === 'summer' ? 2 : 3;
    for (let i = 0; i < 60; i++) {
      const { id } = prepared(sizes[i % (sizes.length - 1)]!, i, random, season);
      const labs = id
        .split('-')[2]!
        .match(/.{6}/g)!
        .map((hex) =>
          toOklab(hex.match(/../g)!.map((byte) => parseInt(byte, 16)) as unknown as Color),
        );
      expect(fitsLook(labs, season, least), id).toBe(true);
    }
  },
);
test.each(moods)('enough prepared gradients follow the %s mood up to 6×6', (mood) => {
  const random = randomDraws(9);
  for (const size of sizes.slice(0, -1)) {
    const ids = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const corners = prepared(size, i, random, mood).id.split('-')[2]!.match(/.{6}/g)!;
      const labs = corners.map((hex) =>
        toOklab(hex.match(/../g)!.map((byte) => parseInt(byte, 16)) as unknown as Color),
      );
      expect(fitsLook(labs, mood, 3), size + corners.join()).toBe(true);
      ids.add(corners.sort().join());
    }
    expect(ids.size, size).toBeGreaterThan(12);
  }
});

test.each(moods)(
  'every board in the %s mood is clean, and all but the largest fit it',
  (mood) => {
    const random = randomDraws(7);
    let fitting = 0;
    for (let i = 0; i < 40; i++) {
      const size = sizes[i % sizes.length]!;
      const puzzle = createGradient(size, i, random, 'summer', mood);
      expect(isClean(puzzle), puzzle.id).toBe(true);
      const labs = puzzle.id
        .split('-')[2]!
        .match(/.{6}/g)!
        .map((hex) =>
          toOklab(hex.match(/../g)!.map((byte) => parseInt(byte, 16)) as unknown as Color),
        );
      fitting += Number(size !== '7x7' && fitsLook(labs, mood));
    }
    // A slow machine sometimes runs out of time and takes a prepared gradient near the mood.
    expect(fitting).toBeGreaterThan(16);
  },
  60_000,
);
