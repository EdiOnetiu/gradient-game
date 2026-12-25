export interface DailySolve {
  day: string;
  // Completion time in milliseconds.
  at: number;
  // The player's date then. Older solves have none and use the UTC date.
  on?: string | undefined;
  // The attempt began after its day had ended.
  late: boolean;
}

const length = 86_400_000;
const dayNumber = (day: string) => Date.parse(day) / length;
const dayName = (number: number) => new Date(number * length).toISOString().slice(0, 10);
// Monday to Sunday. Day 0 was a Thursday.
const weekOf = (number: number) => Math.floor((number + 3) / 7);

// Days solved on time count, plus one repaired day per week. See ADR 0006.
export function streakOf(solves: readonly DailySolve[], today: string) {
  const now = dayNumber(today);
  const past = solves
    .map(({ day, at, on, late }) => ({
      day: dayNumber(day),
      at,
      on: on ? dayNumber(on) : Math.floor(at / length),
      late,
    }))
    .filter(({ day }) => day <= now);
  const solved = new Set(past.map(({ day }) => day));
  const counted = new Set(past.filter(({ late }) => !late).map(({ day }) => day));
  const repairs = new Map<number, number>();
  for (const { day, on } of past.filter(({ late }) => late).sort((a, b) => a.at - b.at)) {
    if (counted.has(day) || repairs.has(weekOf(day))) continue;
    if (on - day <= 7) repairs.set(weekOf(day), day);
  }
  for (const day of repairs.values()) counted.add(day);

  // The streak that ends today, or yesterday while today is unsolved.
  const currentOf = (days: ReadonlySet<number>) => {
    const end = days.has(now) ? now : now - 1;
    let day = end;
    while (days.has(day)) day--;
    return end - day;
  };
  const current = currentOf(counted);

  const runs: number[][] = [];
  for (const day of [...counted].sort((a, b) => a - b))
    if (counted.has(day - 1)) runs.at(-1)!.push(day);
    else runs.push([day]);
  const best = Math.max(0, ...runs.map(({ length }) => length));
  const run = runs.at(-1) ?? [];
  // The last day of the latest streak that is over. A single day is none.
  const over = runs
    .filter((days) => days.length > 1 && days.at(-1)! < now - 1)
    .at(-1)
    ?.at(-1);

  let repair: { day: string; restores: number } | null = null;
  for (let day = now - 1; day >= now - 7; day--) {
    // Reconnecting nothing older is not a repair.
    if (solved.has(day) || repairs.has(weekOf(day)) || !counted.has(day - 1)) continue;
    const restores = currentOf(new Set([...counted, day]));
    if (restores > Math.max(current, repair?.restores ?? 0))
      repair = { day: dayName(day), restores };
  }
  // The latest run of days. It is the current streak, unless that has ended.
  const latest = run.map((day) => ({
    day: dayName(day),
    repaired: repairs.get(weekOf(day)) === day,
  }));
  const ended = over === undefined ? null : dayName(over);
  // Only days that continued a streak.
  const repaired = [...repairs.values()].filter((day) => counted.has(day - 1)).length;
  return { current, best, repair, run: latest, ended, repaired };
}
