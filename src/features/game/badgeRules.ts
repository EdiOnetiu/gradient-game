import { firstDay, specialDays } from './daily';
import { addDays, isSunday, weekOf, weeksOf } from './engine/daily';
import { toOklab } from './engine/gradient';
import prepared from './engine/zen-6x6.json';
import { chapters, isDone } from './levels';
import type { records } from './progress';

type Summary = ReturnType<typeof records>;
export type BadgeSummary = Pick<Summary, 'solves' | 'best' | 'longest' | 'repaired'>;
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
  return found.size;
}

// The most board sizes solved on one local day.
function sizesInADay(solves: readonly Solve[]) {
  const days = new Map<string, Set<number>>();
  for (const { at, puzzle } of solves) {
    const day = new Date(at).toDateString();
    days.set(day, (days.get(day) ?? new Set()).add(puzzle.colors.length));
  }
  return Math.max(0, ...[...days.values()].map(({ size }) => size));
}

function mostOften(values: readonly string[]) {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return Math.max(0, ...counts.values());
}

// Everything the rules count, in the order the solves were made.
function countsOf({ solves, best, longest, repaired }: BadgeSummary) {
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
    streak: longest,
    different: distinct(solves.map(({ puzzle }) => puzzle.id)),
    weeks: distinct(onTime.map((day) => weekOf(day)[0])),
    months: fullMonths(days),
    repaired,
    sizes: distinct(solves.map(({ puzzle }) => puzzle.width + 'x' + puzzle.height)),
    old: distinct(daily.filter(({ late }) => late).map(({ day }) => day)),
    chapters: chapters.filter(({ levels }) => levels.every(isDone(best))).length,
    zen: solves.length - scored.length,
    patterns: solves.filter(({ patterns }) => patterns).length,
    hues: hues(solves),
    special: distinct(dates.filter((date) => specialDays.has(date))),
    longWay: solves.filter(({ history, minimum }) => history.length >= 3 * minimum).length,
    friend: mostOften(solves.map(({ puzzle }) => puzzle.id)),
    years: mostOften(dates),
    flawless: chapters
      .flatMap(({ levels }) => levels)
      .filter(({ puzzle }) => best[puzzle.id] === 1000).length,
    weekends: onTime.filter((day) => isSunday(day) && onTime.includes(addDays(day, -1))).length,
    home: solves.reduce((sum, { home }) => sum + home, 0),
    night: solves.filter(({ at }) => new Date(at).getHours() < 4).length,
    // Extra swaps come in pairs, so two is the closest miss.
    close: scored.filter(
      ({ hints, undos, history, minimum }) => !hints && !undos && history.length === minimum + 2,
    ).length,
    sizesInADay: sizesInADay(solves),
  };
}

type Rule = [
  id: string,
  name: string,
  rule: string,
  count: keyof ReturnType<typeof countsOf>,
  steps: number[],
  secret?: boolean,
];

const rules: Rule[] = [
  ['perfect-match', 'Perfect Match', 'Solve gradients perfectly', 'perfect', [1, 10, 50]],
  ['big-picture', 'Big Picture', 'Solve 6×6 or larger perfectly', 'big', [1, 5, 25]],
  ['own-eyes', 'Own Eyes', 'Solve without a hint', 'ownEyes', [5, 25, 100]],
  ['no-second-thoughts', 'No Second Thoughts', 'Solve without Undo', 'noUndo', [5, 25, 100]],
  ['corner-reader', 'Corner Reader', 'Solve the Daily on a Sunday', 'sundays', [1, 10, 30]],
  ['clean-run', 'Clean Run', 'Solve perfectly several times in a row', 'cleanRun', [2, 5, 10]],
  ['day-by-day', 'Day by Day', 'Reach a streak of days', 'streak', [7, 30, 100]],
  ['collector', 'Collector', 'Solve different gradients', 'different', [10, 100, 365]],
  ['regular', 'Regular', 'Solve a Daily on its day, in many weeks', 'weeks', [4, 12, 52]],
  ['full-month', 'Full Month', 'Solve every Daily of a month', 'months', [1, 3, 12]],
  ['mended', 'Mended', 'Repair a streak with a missed day', 'repaired', [1, 5, 15]],
  ['every-shape', 'Every Shape', 'Solve different board sizes', 'sizes', [3, 4, 5]],
  ['time-traveler', 'Time Traveler', 'Solve Dailies of older days', 'old', [1, 10, 50]],
  ['storyteller', 'Storyteller', 'Finish Classic chapters', 'chapters', [1, 2, 3]],
  ['quiet-mind', 'Quiet Mind', 'Solve gradients in Zen', 'zen', [5, 25, 100]],
  ['pattern-reader', 'Pattern Reader', 'Solve with patterns on', 'patterns', [1, 10, 50]],
  ['around-the-wheel', 'Around the Wheel', 'Collect hues in the corners', 'hues', [6, 9, 12]],
  ['special-day', 'Special Day', 'Solve the Dailies of special dates', 'special', [1, 4, 8]],
  ['the-long-way', 'The Long Way', 'Take three times the swaps needed', 'longWay', [1], true],
  ['old-friend', 'Old Friend', 'Solve the same gradient five times', 'friend', [5], true],
  ['same-time-next-year', 'Same Time Next Year', 'Solve one date in two years', 'years', [2], true],
  // New ones go last, because the place in this list decides the picture.
  ['star-collector', 'Star Collector', 'Solve Classic levels perfectly', 'flawless', [12, 36, 72]],
  ['grand-tour', 'Grand Tour', 'Finish even more Classic chapters', 'chapters', [4, 5, 6]],
  [
    'whole-weekend',
    'Whole Weekend',
    'Solve the Daily on Saturday and Sunday',
    'weekends',
    [1, 5, 20],
  ],
  ['way-home', 'Way Home', 'Bring tiles home', 'home', [500, 2500, 10000]],
  ['night-owl', 'Night Owl', 'Solve a gradient between midnight and four', 'night', [1], true],
  ['so-close', 'So Close', 'Miss a perfect score by only two swaps', 'close', [1], true],
  ['full-palette', 'Full Palette', 'Solve all five sizes in one day', 'sizesInADay', [5], true],
];

export const isBadge = (id: unknown): id is string => rules.some(([known]) => known === id);

// All badges with the count so far and the number of steps reached.
export function badgesOf(summary: BadgeSummary) {
  const counts = countsOf(summary);
  const badges = rules.map(([id, name, rule, key, steps, secret = false], i) => ({
    id,
    name,
    rule,
    steps,
    secret,
    count: counts[key],
    step: steps.filter((needed) => counts[key] >= needed).length,
    // Any prepared gradient does, as long as it stays the same.
    corners: prepared[(i * 5 + Math.floor((i * 5) / prepared.length)) % prepared.length]!,
  }));
  // Secrets hang at the end.
  return badges.sort((a, b) => Number(a.secret) - Number(b.secret));
}

export type Badge = ReturnType<typeof badgesOf>[number];
