import { localDay } from './clock';
import { birthdayOf } from '../birthdays';
import { firstDay, specialDays } from '../daily';
import { addDays, isSunday, weekOf, weeksOf } from '../engine/daily';
import { toOklab } from '../engine/gradient';
import { streakOf } from '../engine/streak';
import { sizes } from '../engine/generate';
import { seasonIn, seasonNames } from '../engine/season';
import { badgeColors } from './badgeColors';
import { chapters, isDone } from '../levels/levels';
import type { records } from './progress';

type Summary = ReturnType<typeof records>;
export type BadgeSummary = Pick<Summary, 'solves' | 'best' | 'repaired'> &
  // Steps reached before stay, also in another time zone, where the hours are different.
  Partial<Pick<Summary, 'earned' | 'south'>>;
type Solve = Summary['solves'][number];

const distinct = <T>(values: readonly T[]) => new Set(values).size;

// The longest run of perfect scored solves.
function cleanRun(scored: readonly Solve[]) {
  let run = 0;
  return Math.max(0, ...scored.map(({ score }) => (run = score === 1000 ? run + 1 : 0)));
}

// Months count from the first Daily on, so the first one is shorter.
function fullMonths(days: ReadonlySet<string>) {
  const months = new Set([...days].map((day) => day.slice(0, 7)));
  return [...months].filter((month) =>
    weeksOf(month)
      .flat()
      .every((day) => !day.startsWith(month) || day < firstDay || days.has(day)),
  ).length;
}

// How many of 12 equal parts of the color circle the corners reach. Grays have no hue.
function hues(solves: readonly Solve[]) {
  const found = new Set<number>();
  for (const { puzzle } of solves) {
    const { colors, width } = puzzle;
    const last = colors.length - 1;
    for (const corner of [0, width - 1, last - width + 1, last]) {
      const [, a, b] = toOklab(colors[corner]!);
      if (Math.hypot(a, b) > 0.04) found.add(Math.floor((Math.atan2(b, a) / Math.PI + 1) * 6) % 12);
    }
  }
  return found;
}

const dayOf = ({ on, at }: Solve) => on ?? localDay(at);

// The most board sizes solved on one local day.
function sizesInADay(solves: readonly Solve[]) {
  const days = new Map<string, Set<number>>();
  for (const solve of solves) {
    const day = dayOf(solve);
    days.set(day, (days.get(day) ?? new Set()).add(solve.puzzle.colors.length));
  }
  return Math.max(0, ...[...days.values()].map(({ size }) => size));
}

// How often a player came back after 30 days or more without a game.
const returns = (days: readonly string[]) =>
  [...days].sort().filter((day, i, all) => i && addDays(all[i - 1]!, 30) < day).length;

// Three months make a season, and winter begins in December. The names depend on the hemisphere.
const seasonsOf = (solves: readonly Solve[], south = false) =>
  new Set(solves.map((solve) => seasonIn(Number(dayOf(solve).slice(5, 7)) - 1, south)));

// A birthday is one gradient, however often it is shuffled.
const gradientOf = ({ puzzle }: Solve) => birthdayOf(puzzle.id)?.date ?? puzzle.id;

function mostOften(values: readonly string[]) {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return Math.max(0, ...counts.values());
}

// Everything the rules count, in the order the solves were made.
function countsOf({ solves, best, repaired }: BadgeSummary) {
  const ordered = [...solves].sort(
    (a, b) => a.at - b.at || (a.puzzle.id < b.puzzle.id ? -1 : 1) || a.score - b.score,
  );
  const scored = ordered.filter(({ mode }) => mode !== 'Zen');
  const perfect = scored.filter(({ score }) => score === 1000);
  const daily = scored.flatMap(({ day, late }) => (day ? [{ day, late }] : []));
  const days = new Set(daily.map(({ day }) => day));
  const onTime = [...new Set(daily.filter(({ late }) => !late).map(({ day }) => day))];
  const dates = [...days].map((day) => day.slice(5));
  return {
    perfect: perfect.length,
    big: perfect.filter(({ puzzle }) => Math.min(puzzle.width, puzzle.height) >= 6).length,
    ownEyes: scored.filter(({ hints }) => hints === 0).length,
    noUndo: scored.filter(({ undos }) => undos === 0).length,
    sundays: onTime.filter(isSunday).length,
    cleanRun: cleanRun(scored),
    // Not the streak, because a repair makes it longer than the days played.
    played: distinct(solves.map(dayOf)),
    different: distinct(solves.map(gradientOf)),
    weeks: distinct(onTime.map((day) => weekOf(day)[0])),
    months: fullMonths(days),
    repaired,
    sizes: distinct(solves.map(({ puzzle }) => puzzle.width + 'x' + puzzle.height)),
    old: distinct(daily.filter(({ late }) => late).map(({ day }) => day)),
    chapters: chapters.filter(({ levels }) => levels.every(isDone(best))).length,
    zen: solves.length - scored.length,
    patterns: solves.filter(({ patterns }) => patterns).length,
    hues: hues(solves).size,
    special: distinct(dates.filter((date) => specialDays.has(date))),
    longWay: solves.filter(({ history, minimum }) => history.length >= 3 * minimum).length,
    friend: mostOften(solves.map(({ puzzle }) => puzzle.id)),
    years: mostOften(dates),
    flawless: chapters
      .flatMap(({ levels }) => levels)
      .filter(({ puzzle }) => best[puzzle.id] === 1000).length,
    weekends: onTime.filter((day) => isSunday(day) && onTime.includes(addDays(day, -1))).length,
    home: solves.reduce((sum, { home }) => sum + home, 0),
    // Older solves did not keep their hour. After a journey the moment alone would tell a wrong one.
    night: solves.filter(({ hour = 12 }) => hour < 4).length,
    // Extra swaps come in pairs, so two is the closest miss.
    close: scored.filter(
      ({ hints, undos, history, minimum }) => !hints && !undos && history.length === minimum + 2,
    ).length,
    sizesInADay: sizesInADay(solves),
    links: distinct(solves.filter(({ mode }) => mode === 'Shared').map(gradientOf)),
    seasons: seasonsOf(solves).size,
    early: solves.filter(({ hour }) => hour === 5 || hour === 6).length,
    returns: returns(solves.map(dayOf)),
  };
}

type Rule = [
  id: string,
  name: string,
  rule: string,
  // What the steps count. One word more with an s.
  unit: string,
  count: keyof ReturnType<typeof countsOf>,
  steps: number[],
  secret?: boolean,
];

const rules: Rule[] = [
  [
    'perfect-match',
    'Perfect Match',
    'Solve a gradient with 1000 points. That takes no extra swap and no hint.',
    'perfect gradient',
    'perfect',
    [1, 10, 50],
  ],
  [
    'big-picture',
    'Big Picture',
    'Solve a gradient of 6×6 or larger with 1000 points.',
    'perfect gradient',
    'big',
    [1, 5, 25],
  ],
  [
    'own-eyes',
    'Own Eyes',
    'Solve a gradient without a hint. Zen does not count.',
    'gradient',
    'ownEyes',
    [5, 25, 100],
  ],
  [
    'no-second-thoughts',
    'No Second Thoughts',
    'Solve a gradient without Undo. Zen does not count.',
    'gradient',
    'noUndo',
    [5, 25, 100],
  ],
  [
    'corner-reader',
    'Corner Reader',
    'Solve the Daily on a Sunday, when only the corners show at first.',
    'Sunday',
    'sundays',
    [1, 10, 30],
  ],
  [
    'clean-run',
    'Clean Run',
    'Solve gradients with 1000 points one after another. Your longest run counts, and Zen does not break it.',
    'perfect gradient',
    'cleanRun',
    [2, 5, 10],
  ],
  [
    'day-by-day',
    'Day by Day',
    'Solve a gradient on many different days, in any mode. Days without a game do not matter.',
    'day',
    'played',
    [7, 30, 100],
  ],
  [
    'collector',
    'Collector',
    'Solve many different gradients, in any mode. Each one counts once.',
    'gradient',
    'different',
    [10, 100, 365],
  ],
  [
    'regular',
    'Regular',
    'Solve a Daily on its own day. Each week counts once, from Monday to Sunday.',
    'week',
    'weeks',
    [4, 12, 52],
  ],
  [
    'full-month',
    'Full Month',
    'Solve every Daily of a month. You can catch up on older days.',
    'month',
    'months',
    [1, 3, 12],
  ],
  [
    'mended',
    'Mended',
    'Miss a day, then solve it later to keep your streak.',
    'repair',
    'repaired',
    [1, 5, 15],
  ],
  ['every-shape', 'Every Shape', 'Solve gradients of different sizes.', 'size', 'sizes', [3, 4, 5]],
  [
    'time-traveler',
    'Time Traveler',
    'Solve Dailies of days gone by. You find them in the calendar.',
    'older day',
    'old',
    [1, 10, 50],
  ],
  ['storyteller', 'Storyteller', 'Finish chapters in Classic.', 'chapter', 'chapters', [1, 2, 3]],
  ['quiet-mind', 'Quiet Mind', 'Solve gradients in Zen.', 'gradient', 'zen', [5, 25, 100]],
  [
    'pattern-reader',
    'Pattern Reader',
    'Solve a gradient with tile patterns on. You find them in Settings.',
    'gradient',
    'patterns',
    [1, 10, 50],
  ],
  [
    'around-the-wheel',
    'Around the Wheel',
    'The corners of your gradients collect hues. The color wheel has twelve.',
    'hue',
    'hues',
    [6, 9, 12],
  ],
  [
    'special-day',
    'Special Day',
    'Solve the Dailies of special dates, such as holidays.',
    'special date',
    'special',
    [1, 4, 8],
  ],
  [
    'the-long-way',
    'The Long Way',
    'Solve a gradient with three times the swaps it needs.',
    'gradient',
    'longWay',
    [1],
    true,
  ],
  ['old-friend', 'Old Friend', 'Solve the same gradient five times.', 'time', 'friend', [5], true],
  [
    'same-time-next-year',
    'Same Time Next Year',
    'Solve the Daily of one date in two different years.',
    'year',
    'years',
    [2],
    true,
  ],
  // New ones go last, because links to compare count on the order.
  [
    'star-collector',
    'Star Collector',
    'Solve Classic levels with 1000 points. Each level counts once.',
    'level',
    'flawless',
    [12, 36, 72],
  ],
  [
    'grand-tour',
    'Grand Tour',
    'Finish even more chapters in Classic.',
    'chapter',
    'chapters',
    [4, 5, 6],
  ],
  [
    'whole-weekend',
    'Whole Weekend',
    'Solve the Daily on a Saturday and on the Sunday after it.',
    'weekend',
    'weekends',
    [1, 5, 20],
  ],
  [
    'way-home',
    'Way Home',
    'Every solved gradient brings its tiles home.',
    'tile',
    'home',
    [500, 2500, 10000],
  ],
  [
    'night-owl',
    'Night Owl',
    'Solve a gradient between midnight and four in the morning.',
    'gradient',
    'night',
    [1],
    true,
  ],
  [
    'so-close',
    'So Close',
    'Miss a perfect score by only two swaps, without hints or Undo.',
    'gradient',
    'close',
    [1],
    true,
  ],
  [
    'full-palette',
    'Full Palette',
    'Solve all five sizes in one day.',
    'size',
    'sizesInADay',
    [5],
    true,
  ],
  [
    'good-company',
    'Good Company',
    'Solve gradients that came through a link. The ones you make yourself count too. A Daily does not.',
    'gradient',
    'links',
    [1, 5, 20],
  ],
  [
    'four-seasons',
    'Four Seasons',
    'Play in spring, summer, autumn and winter. One gradient in each is enough.',
    'season',
    'seasons',
    [2, 3, 4],
  ],
  [
    'early-bird',
    'Early Bird',
    'Solve a gradient between five and seven in the morning.',
    'gradient',
    'early',
    [1],
    true,
  ],
  [
    'welcome-back',
    'Welcome Back',
    'Play again after 30 days without a game.',
    'return',
    'returns',
    [1],
    true,
  ],
];

// Masterpiece is made of these 32 for good. A badge added after 1.0 is an extra and says so, so
// that nobody loses a finished one.
const open =
  'perfect-match big-picture own-eyes no-second-thoughts corner-reader clean-run day-by-day ' +
  'collector regular full-month mended time-traveler every-shape storyteller quiet-mind ' +
  'pattern-reader around-the-wheel special-day star-collector grand-tour whole-weekend way-home ' +
  'good-company four-seasons';
const hidden =
  'the-long-way old-friend same-time-next-year night-owl so-close full-palette ' +
  'early-bird welcome-back';
const partsOfMasterpiece = [open, hidden].map((ids) =>
  ids.split(' ').map((id) => rules.find(([known]) => known === id)!),
);
const masterpiece = 'masterpiece';

type Counts = ReturnType<typeof countsOf>;
type Earned = Readonly<Record<string, number>>;
const stepOf = ([id, , , , key, steps]: Rule, counts: Counts, earned: Earned) =>
  Math.max(earned[id] ?? 0, steps.filter((needed) => counts[key] >= needed).length);

// Which open badges are finished, and whether all hidden ones are.
function finishedOf(counts: Counts, earned: Earned) {
  const [tiles, secrets] = partsOfMasterpiece.map((some) =>
    some.map((rule) => stepOf(rule, counts, earned) >= rule[5].length),
  );
  return { tiles: tiles!, star: secrets!.every(Boolean) };
}
const isComplete = ({ tiles, star }: ReturnType<typeof finishedOf>) => star && tiles.every(Boolean);

// Links to compare count on this order.
export const badgeIds: readonly string[] = [masterpiece, ...rules.map(([id]) => id)];
export const isBadge = (id: unknown): id is string => badgeIds.includes(id as string);

// All badges with the count so far and the number of steps reached.
export function badgesOf(summary: BadgeSummary) {
  const counts = countsOf(summary);
  const { earned = {} } = summary;
  const badges = rules.map((one) => {
    const [id, name, rule, unit, key, steps, secret = false] = one;
    const step = stepOf(one, counts, earned);
    return {
      id,
      name,
      rule,
      unit,
      steps,
      secret,
      count: Math.max(counts[key], steps[step - 1] ?? 0),
      step,
      corners: badgeColors[id]!.replaceAll(' ', ''),
      parts: undefined,
    };
  });
  const parts = finishedOf(counts, earned);
  const complete = Math.max(earned[masterpiece] ?? 0, Number(isComplete(parts)));
  // Masterpiece hangs first and secrets last.
  return [
    {
      id: masterpiece,
      name: 'Masterpiece',
      // One kept from before it needed all 32 may still miss some.
      rule: isComplete(parts)
        ? 'You finished every step of all 32 badges, the eight secret ones too.'
        : 'Finish every step of all 32 badges. Eight are secret.',
      unit: 'badge',
      steps: [1],
      secret: false,
      count: complete,
      step: complete,
      corners: '',
      parts,
    },
    ...badges.sort((a, b) => Number(a.secret) - Number(b.secret)),
  ];
}

export type Badge = ReturnType<typeof badgesOf>[number];

// The hues in the order of the parts above, which begin at 180 degrees.
const hueNames = [
  'Cyan',
  'Sky blue',
  'Blue',
  'Violet',
  'Purple',
  'Pink',
  'Red',
  'Orange',
  'Amber',
  'Yellow',
  'Green',
  'Mint',
];
const monthDay = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

export type Part = { name: string; done: boolean; note?: string; hue?: number };

// The twelve parts of the color wheel, each with the hue that stands for it.
export function wheelOf(solves: readonly Solve[]) {
  const found = hues(solves);
  return hueNames.map((name, i) => ({ name, done: found.has(i), hue: (195 + 30 * i) % 360 }));
}

// What a badge that collects a set is made of. The others only count.
export function partsOf({ id }: Badge, { solves, best, south }: BadgeSummary): Part[] {
  const perChapter = (reached: (score: number | undefined) => boolean) =>
    chapters.map(({ name, levels }) => {
      const count = levels.filter(({ puzzle }) => reached(best[puzzle.id])).length;
      return { name, done: count === levels.length, note: `${count} of ${levels.length}` };
    });
  switch (id) {
    case 'around-the-wheel':
      return wheelOf(solves);
    case 'four-seasons': {
      const played = seasonsOf(solves, south);
      return seasonNames.map((name) => ({
        name: name[0]!.toUpperCase() + name.slice(1),
        done: played.has(name),
      }));
    }
    case 'every-shape': {
      const solved = new Set(solves.map(({ puzzle }) => puzzle.width + 'x' + puzzle.height));
      // An old link can bring a size that is not made any more.
      return [...new Set([...sizes, ...solved])].map((size) => ({
        name: size.replace('x', '×'),
        done: solved.has(size),
      }));
    }
    case 'storyteller':
    case 'grand-tour':
      return perChapter((score) => score !== undefined);
    case 'star-collector':
      return perChapter((score) => score === 1000);
    case 'special-day': {
      const found = new Set(
        solves.flatMap(({ mode, day }) => (mode !== 'Zen' && day ? [day.slice(5)] : [])),
      );
      const dates = [...specialDays].filter((date) => found.has(date)).sort();
      const left = specialDays.size - dates.length;
      return [
        ...dates.map((date) => ({
          name: monthDay.format(new Date('2000-' + date)),
          done: true,
        })),
        // The dates to come stay a surprise.
        ...(left ? [{ name: `${left} more, a surprise`, done: false }] : []),
      ];
    }
    default:
      return [];
  }
}

// What reached each reached step: the first solve after which the count was high enough.
export function reachedBy<T extends Solve>(
  { id, steps, step }: Badge,
  solves: readonly T[],
  today: string,
) {
  // Here an older solve may guess its hour, because it only names what earned a step.
  const ordered = solves
    .map((solve) => ({ ...solve, hour: solve.hour ?? new Date(solve.at).getHours() }))
    .sort((a, b) => a.at - b.at);
  const key = rules.find(([known]) => known === id)?.[4];
  const countAfter = (length: number) => {
    const until = ordered.slice(0, length);
    const best: Record<string, number> = {};
    for (const { mode, puzzle, score } of until)
      if (mode === 'Daily' || mode === 'Classic')
        best[puzzle.id] = Math.max(best[puzzle.id] ?? 0, score);
    const daily = until.flatMap(({ mode, day, at, late }) =>
      mode === 'Daily' && day ? [{ day, at, late }] : [],
    );
    const { repaired } = streakOf(daily, today);
    const counts = countsOf({ solves: until, best, repaired });
    return key ? counts[key] : Number(isComplete(finishedOf(counts, {})));
  };
  // Counts only grow, so halving finds the solve. A step kept from before may have none.
  const all = step ? countAfter(ordered.length) : 0;
  return steps.slice(0, step).map((needed) => {
    if (all < needed) return undefined;
    let low = 0;
    let high = ordered.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (countAfter(middle) >= needed) high = middle;
      else low = middle + 1;
    }
    return ordered[low - 1];
  });
}
