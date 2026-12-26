import { expect, test, vi } from 'vitest';
import { badgesOf, isBadge, partsOf, reachedBy, type BadgeSummary } from './badgeRules';
import { dailyOn, firstDay, specialDays } from '../daily';
import { hintFor, minimumMoves } from '../engine/classic';
import { addDays } from '../engine/daily';
import { beginAttempt, gameReducer } from '../engine/game';
import { parsePuzzle, reseed } from '../engine/puzzleId';
import { birthdayPuzzle } from '../birthdays';
import { chapters, isFinished } from '../levels/levels';
import { rewards } from './rewards';

// Tests use a made-up list of Dailies. The special dates are the published ones.
vi.mock('../daily', async (original) => {
  const { default: published } = await import('../daily.json?raw');
  const specialDays = new Set(Object.keys(JSON.parse(published).special));
  return { ...(await original<object>()), specialDays };
});

type Solve = BadgeSummary['solves'][number];

let clock = 0;
// Away from the night, which has its own badge.
const noon = new Date(2026, 0, 1, 12).getTime();
const solve = ({ at = noon + ++clock, ...news }: Partial<Solve> = {}): Solve => ({
  mode: 'Classic',
  puzzle: parsePuzzle(`v3-4x4-35236fda346627c1c9ffd572-c-${clock++}`)!,
  day: undefined,
  at,
  on: undefined,
  hour: new Date(at).getHours(),
  late: false,
  score: 1000,
  history: [[0, 1]],
  minimum: 1,
  hints: 0,
  undos: 0,
  patterns: false,
  home: 2,
  ...news,
});
const shape = (size: string) => parsePuzzle(`v3-${size}-35236fda346627c1c9ffd572-c-${clock++}`)!;
const daily = (day: string, late = false) =>
  solve({ mode: 'Daily', day, late, puzzle: shape('6x6') });
const many = <T>(count: number, make: (i: number) => T): T[] =>
  Array.from({ length: count }, (_, i) => make(i));
const nth = (n: number) => addDays(firstDay, n);
const stepOf = (id: string, solves: Solve[], news: Partial<BadgeSummary> = {}) =>
  badgesOf({ solves, best: {}, repaired: 0, ...news }).find((one) => one.id === id)!.step;

const sundays = many(500, (i) => daily(nth(i))).filter(
  ({ day }) => new Date(day!).getUTCDay() === 0,
);
const monthEnds = many(800, (i) => nth(i)).filter((day) => addDays(day, 1).endsWith('-01'));
const special = many(365, (i) => nth(i)).filter((day) => specialDays.has(day.slice(5)));
const sizes = ['4x4', '4x6', '5x5', '6x6', '7x7'];

const shapeOnce = shape('4x4');

// For each badge, solves that count exactly n, checked just below and at every step.
const cases: Record<string, [steps: number[], make: (n: number) => Solve[]]> = {
  'perfect-match': [[1, 10, 50], (n) => [...many(n, () => solve()), solve({ score: 999 })]],
  'big-picture': [[1, 5, 25], (n) => [...many(n, () => solve({ puzzle: shape('7x7') })), solve()]],
  'own-eyes': [[5, 25, 100], (n) => [...many(n, () => solve()), solve({ hints: 1 })]],
  'no-second-thoughts': [[5, 25, 100], (n) => [...many(n, () => solve()), solve({ undos: 1 })]],
  'corner-reader': [[1, 10, 30], (n) => [...sundays.slice(0, n), { ...sundays[40]!, late: true }]],
  'clean-run': [[2, 5, 10], (n) => [...many(n, () => solve()), solve({ score: 1 }), solve()]],
  collector: [
    [10, 100, 365],
    (n) => [...many(n - 1, () => solve()), ...many(2, () => solve({ puzzle: shapeOnce }))],
  ],
  regular: [[4, 12, 52], (n) => many(n, (i) => daily(nth(7 * i + 3)))],
  'every-shape': [
    [3, 4, 5],
    (n) => sizes.slice(0, n).map((size) => solve({ puzzle: shape(size) })),
  ],
  'time-traveler': [[1, 10, 50], (n) => [...many(n, (i) => daily(nth(i), true)), daily(nth(99))]],
  'quiet-mind': [[5, 25, 100], (n) => [...many(n, () => solve({ mode: 'Zen' })), solve()]],
  'pattern-reader': [[1, 10, 50], (n) => [...many(n, () => solve({ patterns: true })), solve()]],
  'special-day': [
    [1, 4, 8],
    (n) => [...special.slice(0, n).map((day) => daily(day)), daily(nth(1))],
  ],
  'old-friend': [[5], (n) => [...many(n, () => solve({ puzzle: shapeOnce })), solve()]],
  'same-time-next-year': [[2], (n) => many(n, (i) => daily(`${2027 + i}-03-04`))],
  'whole-weekend': [
    [1, 5, 20],
    // A Saturday alone, and a Sunday solved later, do not count.
    (n) => [
      ...many(n, (i) => [daily(nth(7 * i + 5)), daily(nth(7 * i + 6))]).flat(),
      daily(nth(7 * 30 + 5)),
      daily(nth(7 * 30 + 6), true),
    ],
  ],
  'good-company': [
    [1, 5, 20],
    (n) => [
      ...many(n - 1, () => solve({ mode: 'Shared' })),
      // The same one twice counts once.
      ...many(n ? 2 : 0, () => solve({ mode: 'Shared', puzzle: shapeOnce })),
      solve(),
    ],
  ],
  'four-seasons': [
    [2, 3, 4],
    // Two games in each season, and the last days of winter are in the next year.
    (n) =>
      ['2026-12-31', '2027-03-01', '2027-08-31', '2027-11-30']
        .slice(0, n)
        .flatMap((on) => many(2, () => solve({ on }))),
  ],
  'way-home': [[500, 2500, 10000], (n) => [solve({ home: n - 1 }), solve({ home: 1 })]],
  'the-long-way': [
    [3],
    (n) => [solve({ minimum: 2, history: many(2 * n, (): [number, number] => [0, 1]) })],
  ],
};

test.each(Object.entries(cases))('%s: just below and at each step', (id, [steps, make]) => {
  steps.forEach((needed, i) => {
    expect(stepOf(id, make(needed - 1))).toBe(i);
    expect(stepOf(id, make(needed))).toBe(i + 1);
    expect(
      stepOf(
        id,
        make(needed)
          .reverse()
          .map((one, at) => (id === 'clean-run' ? one : { ...one, at })),
      ),
    ).toBe(i + 1);
  });
});

test('Mended counts the repairs of a streak', () => {
  [1, 5, 15].forEach((repaired, i) => {
    expect(stepOf('mended', [], { repaired: repaired - 1 })).toBe(i);
    expect(stepOf('mended', [], { repaired })).toBe(i + 1);
  });
});

test('Day by Day counts the days played, with gaps and in any mode', () => {
  // Two solves on every third day.
  const days = (count: number) =>
    many(count * 2, (i) =>
      solve({ mode: i % 2 ? 'Zen' : 'Classic', on: nth(3 * Math.floor(i / 2)) }),
    );
  [7, 30, 100].forEach((needed, i) => {
    expect(stepOf('day-by-day', days(needed - 1))).toBe(i);
    expect(stepOf('day-by-day', days(needed))).toBe(i + 1);
    // Steps from the time when it counted the streak stay.
    expect(stepOf('day-by-day', days(1), { earned: { 'day-by-day': i + 1 } })).toBe(i + 1);
  });
});

test('full months count every Daily of a month, the first one from the first Daily', () => {
  [1, 3, 12].forEach((months, i) => {
    const count = many(800, nth).indexOf(monthEnds[months - 1]!) + 1;
    const days = many(count, (n) => daily(nth(n), n % 2 === 0));
    expect(stepOf('full-month', days)).toBe(i + 1);
    expect(stepOf('full-month', days.slice(1))).toBe(i);
  });
});

test('chapters count once their last level is solved', () => {
  chapters.slice(0, 3).forEach((_, i) => {
    const ids = chapters
      .slice(0, i + 1)
      .flatMap(({ levels }) => levels.map((one) => one.puzzle.id));
    const best = Object.fromEntries(ids.map((id) => [id, 500]));
    expect(stepOf('storyteller', [], { best })).toBe(i + 1);
    delete best[ids.at(-1)!];
    expect(stepOf('storyteller', [], { best })).toBe(i);
  });
});

test('Classic counts perfect levels and the later chapters', () => {
  const levels = chapters.flatMap((chapter) => chapter.levels.map(({ puzzle }) => puzzle.id));
  const best = (count: number, last = 1000) =>
    Object.fromEntries(levels.slice(0, count).map((id, i) => [id, i === count - 1 ? last : 1000]));
  [12, 36, 72].forEach((needed, i) => {
    expect(stepOf('star-collector', [], { best: best(needed, 999) })).toBe(i);
    expect(stepOf('star-collector', [], { best: best(needed) })).toBe(i + 1);
  });
  [48, 60, 72].forEach((needed, i) => {
    expect(stepOf('grand-tour', [], { best: best(needed - 1) })).toBe(i);
    expect(stepOf('grand-tour', [], { best: best(needed, 1) })).toBe(i + 1);
  });
});

test('a new chapter takes nothing away', () => {
  const levels = chapters.flatMap((chapter) => chapter.levels);
  const newest = chapters.pop()!;
  // Every way through the older chapters: badges, Masterpiece and titles, without the new one.
  const states = Array.from({ length: levels.length - newest.levels.length + 1 }, (_, count) => {
    const done = levels.slice(0, count);
    const all = {
      ...summary(done.map(({ puzzle }) => solve({ puzzle }))),
      best: Object.fromEntries(done.map(({ puzzle }) => [puzzle.id, 1000])),
    };
    return () => ({
      badges: badgesOf(all),
      titles: chapters.flatMap((one) => (isFinished(one, all.best) ? [one.id] : [])),
    });
  });
  const before = states.map((state) => state());
  chapters.push(newest);
  expect(states.map((state) => state())).toEqual(before);
  expect(before.at(-1)!.titles).toHaveLength(chapters.length - 1);
});

test('three secrets look at the hour, the extra swaps and the sizes of a day', () => {
  const at = (hour: number, day = 5) => new Date(2027, 2, day, hour).getTime();
  expect(stepOf('night-owl', [solve({ at: at(4) }), solve({ at: at(23) })])).toBe(0);
  expect(stepOf('night-owl', [solve({ at: at(0) })])).toBe(1);
  const swaps = (count: number) => many(count, (): [number, number] => [0, 1]);
  const close = { score: 900, minimum: 3, history: swaps(5) };
  expect(stepOf('so-close', [solve(close)])).toBe(1);
  for (const news of [{ history: swaps(3) }, { history: swaps(7) }, { hints: 1 }, { undos: 1 }])
    expect(stepOf('so-close', [solve({ ...close, ...news })])).toBe(0);
  expect(stepOf('so-close', [solve({ ...close, mode: 'Zen' })])).toBe(0);
  const day = sizes.map((size, i) => solve({ puzzle: shape(size), at: at(8 + i) }));
  expect(stepOf('full-palette', day)).toBe(1);
  expect(stepOf('full-palette', [...day.slice(1), { ...day[0]!, at: at(8, 6) }])).toBe(0);
});

test('a real game with two extra swaps comes so close', () => {
  const played = (extra: number) => {
    let game = beginAttempt('Classic', shape('4x4'));
    const minimum = minimumMoves(game.board);
    // Tiles 1 and 2 trade places without use.
    for (let i = 0; i < extra; i++)
      game = gameReducer(game, { type: 'drag', from: 1, position: 2 });
    while (game.phase === 'playing') {
      const [from, position] = hintFor(game.board)!;
      game = gameReducer(game, { type: 'drag', from, position });
    }
    return solve({ ...game, minimum, history: game.history as Solve['history'] });
  };
  expect(stepOf('so-close', [played(0)])).toBe(0);
  expect(stepOf('so-close', [played(2)])).toBe(1);
  expect(stepOf('so-close', [played(4)])).toBe(0);
});

test('hues count from the corners, and the game has all twelve', () => {
  const reached = (solves: Solve[]) =>
    badgesOf({ solves, best: {}, repaired: 0 }).find(({ id }) => id === 'around-the-wheel')!;
  expect(reached([]).count).toBe(0);
  const all = [
    ...chapters.flatMap(({ levels }) => levels.map(({ puzzle }) => puzzle)),
    ...rewards.map(({ puzzle }) => puzzle),
    dailyOn(firstDay)?.puzzle ?? [],
  ].flat();
  expect(reached(all.map((puzzle) => solve({ puzzle }))).count).toBe(12);
  // Adding gradients one by one passes each step at its number.
  const steps = all.map((_, i) => reached(all.slice(0, i + 1).map((puzzle) => solve({ puzzle }))));
  for (const { count, step } of steps)
    expect(step).toBe([6, 9, 12].filter((needed) => count >= needed).length);
});

test('Masterpiece needs the last step of all 32 badges, and stays', () => {
  const [first] = badgesOf(summary([]));
  expect(first).toMatchObject({ id: 'masterpiece', step: 0, parts: { star: false } });
  expect(first!.parts!.tiles).toEqual(Array(24).fill(false));
  // One size a day, but all five on the first. Zen brings the tiles home.
  const levels = chapters.slice(0, 6).flatMap(({ levels }) => levels);
  const at = (day: string, hour = 12) =>
    new Date(`${day}T${String(hour).padStart(2, '0')}:00`).getTime();
  const days = Array.from({ length: 800 }, (_, i) => addDays('2026-09-21', i));
  const every = [
    ...days.map((day) => ({ ...daily(day), at: at(day), home: 30, patterns: true })),
    ...days.slice(0, 100).map((day) => ({ ...daily(day, true), at: at(day, 13) })),
    ...levels.map(({ puzzle }) => solve({ puzzle, at: at('2028-12-01') })),
    ...['4x4', '4x6', '5x5', '6x6', '7x7'].map((size) =>
      solve({ puzzle: shape(size), at: at('2028-12-02') }),
    ),
    ...many(100, () => solve({ mode: 'Zen', at: at('2028-12-03') })),
    ...many(5, () => solve({ puzzle: levels[0]!.puzzle, at: at('2028-12-04') })),
    solve({ at: at('2028-12-04', 1) }),
    solve({
      at: at('2028-12-05'),
      minimum: 1,
      history: [
        [0, 1],
        [0, 1],
        [0, 1],
      ],
      score: 900,
    }),
    // Two months later, early in the morning, 20 gradients from links.
    ...many(20, () => solve({ mode: 'Shared', at: at('2029-02-05', 5) })),
  ];
  const all = {
    solves: every,
    best: Object.fromEntries(levels.map(({ puzzle }) => [puzzle.id, 1000])),
    repaired: 30,
  };
  const [done, ...rest] = badgesOf(all);
  expect(rest).toHaveLength(32);
  expect(rest.filter(({ step, steps }) => step < steps.length)).toEqual([]);
  expect(done).toMatchObject({ step: 1, parts: { star: true } });
  expect(isBadge('masterpiece')).toBe(true);
  // What was earned stays, also when the hours are different in another place.
  const [kept] = badgesOf({ ...summary([]), earned: { masterpiece: 1 } });
  // One kept from before it needed all 32 does not say that they are finished.
  expect(kept).toMatchObject({ step: 1, rule: expect.stringMatching(/^Finish every step/) });
  expect(done!.rule).toMatch(/^You finished every step/);
  const owl = badge('night-owl', { ...summary([]), earned: { 'night-owl': 1 } });
  expect(owl).toMatchObject({ step: 1, count: 1 });
  expect(reachedBy(owl, [], '2028-12-31')).toEqual([undefined]);
  // Without one secret the star stays dark.
  const [almost] = badgesOf({
    ...all,
    solves: every.filter(({ at }) => new Date(at).getHours() !== 1),
  });
  expect(almost).toMatchObject({ step: 0, parts: { star: false } });
  expect(almost!.parts!.tiles.every(Boolean)).toBe(true);
});

test('a journey moves no hour and no day of a stored solve', () => {
  // Without its hour, as older solves are, the moment says nothing.
  const old = { ...solve({ at: new Date(2027, 2, 5, 5).getTime() }), hour: undefined };
  expect(stepOf('early-bird', [old])).toBe(0);
  expect(stepOf('night-owl', [solve({ hour: undefined })])).toBe(0);
  // It still tells when a step that was kept is from.
  const kept = badge('early-bird', { ...summary([old]), earned: { 'early-bird': 1 } });
  expect(reachedBy(kept, [old], '2027-03-05')[0]).toMatchObject({ at: old.at });
  // Noon somewhere else.
  expect(stepOf('early-bird', [solve({ hour: 5 })])).toBe(1);
  expect(stepOf('early-bird', [solve({ at: old.at, hour: 12 })])).toBe(0);
  const apart = sizes.map((size, i) => solve({ puzzle: shape(size), on: '2027-03-0' + (i + 1) }));
  expect(stepOf('full-palette', apart)).toBe(0);
});

test('a birthday counts as one gradient, however often it is shuffled', () => {
  const { puzzle } = solve({ puzzle: birthdayPuzzle(1, 29) });
  const shuffled = many(5, (seed) => solve({ mode: 'Shared', puzzle: reseed(puzzle, seed) }));
  expect(stepOf('good-company', shuffled)).toBe(1);
  const others = many(4, () => solve({ mode: 'Shared' }));
  expect(stepOf('good-company', [...shuffled, ...others.slice(1)])).toBe(1);
  expect(stepOf('good-company', [...shuffled, ...others])).toBe(2);
});

test('an early solve and a return after 30 days', () => {
  const at = (hour: number, minute = 0) => new Date(2027, 2, 5, hour, minute).getTime();
  expect(stepOf('early-bird', [solve({ at: at(4, 59) }), solve({ at: at(7) })])).toBe(0);
  for (const moment of [at(5), at(6, 59)])
    expect(stepOf('early-bird', [solve({ at: moment })])).toBe(1);
  const played = (...days: string[]) => days.map((on) => solve({ on }));
  expect(stepOf('welcome-back', played('2027-01-01'))).toBe(0);
  // 29 and then 30 whole days without a game, in any order.
  expect(stepOf('welcome-back', played('2027-01-31', '2027-01-01'))).toBe(0);
  expect(stepOf('welcome-back', played('2027-02-01', '2027-01-01'))).toBe(1);
  expect(stepOf('welcome-back', played('2027-01-01', '2027-01-15', '2027-02-01'))).toBe(0);
});

test('the names of the seasons follow the hemisphere', () => {
  const all = summary([solve({ on: '2027-01-10' })]);
  const done = (south: boolean) =>
    partsOf(badge('four-seasons', all), { ...all, south }).flatMap((part) =>
      part.done ? [part.name] : [],
    );
  expect(done(false)).toEqual(['Winter']);
  expect(done(true)).toEqual(['Summer']);
});

test('there are 32 badges and Masterpiece, eight secret and last, and Zen never counts as scored', () => {
  const [, ...badges] = badgesOf(summary([solve({ mode: 'Zen' })]));
  expect(badges).toHaveLength(32);
  expect(badges.map(({ secret }) => secret).lastIndexOf(false)).toBe(23);
  expect(badges.filter(({ step }) => step)).toEqual([]);
  expect(new Set(badges.map(({ corners }) => corners)).size).toBe(32);
});

const summary = (solves: Solve[], best = {}) => ({ solves, best, repaired: 0 });
const badge = (id: string, all: BadgeSummary) => badgesOf(all).find((one) => one.id === id)!;

test('a step knows the solve that reached it', () => {
  const late = [solve({ score: 900 }), ...many(12, () => solve())];
  const all = summary([...late].reverse());
  const solves = reachedBy(badge('perfect-match', all), all.solves, '2027-01-01');
  expect(solves).toEqual([late[1], late[10]]);
});

test('a set shows what is missing and counts like its badge', () => {
  const solves = [solve({ puzzle: shape('4x4') }), solve({ puzzle: shape('6x6') })];
  const best = Object.fromEntries(chapters[0]!.levels.map(({ puzzle }) => [puzzle.id, 900]));
  const special = [...specialDays].sort()[0]!;
  const all = summary([...solves, daily('2028-' + special)], best);
  for (const id of ['around-the-wheel', 'every-shape', 'storyteller', 'grand-tour', 'special-day'])
    expect(partsOf(badge(id, all), all).filter(({ done }) => done)).toHaveLength(
      badge(id, all).count,
    );
  const missing = (id: string) =>
    partsOf(badge(id, all), all).flatMap(({ done, name }) => (done ? [] : [name]));
  expect(missing('every-shape')).toEqual(['4×6', '5×5', '7×7']);
  expect(missing('storyteller')).not.toContain(chapters[0]!.name);
  expect(partsOf(badge('star-collector', all), all)[0]!.note).toBe('0 of 12');
  // The dates to come are not given away.
  expect(missing('special-day')).toEqual([specialDays.size - 1 + ' more, a surprise']);
  expect(partsOf(badge('night-owl', all), all)).toEqual([]);
});

test('the names of the hues fit their parts of the circle', () => {
  const named = (hex: string) => {
    const all = summary([solve({ puzzle: parsePuzzle('v3-4x4-' + hex.repeat(4) + '-c-1')! })]);
    return partsOf(badge('around-the-wheel', all), all).flatMap(({ done, name }) =>
      done ? [name] : [],
    );
  };
  expect(named('e02020')).toContain('Red');
  expect(named('2050f0')).toContain('Blue');
  expect(named('30a030')).toContain('Green');
  expect(named('e8d820')).toContain('Yellow');
});
