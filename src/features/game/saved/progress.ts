import { localDay, rememberDay, today } from './clock';
import { badgesOf } from './badgeRules';
import { birthdayOf } from '../birthdays';
import { isDailyPuzzle, validDay } from '../engine/daily';
import { beginAttempt, modes } from '../engine/game';
import { classicScore, minimumMoves } from '../engine/classic';
import { parsePuzzle, type Puzzle } from '../engine/puzzleId';
import { rewards } from './rewards';
import { streakOf, type DailySolve } from '../engine/streak';
import {
  type Game,
  hasUnsaved,
  saveAttempt,
  loadAttempts,
  readSwaps,
  writeSwaps,
  savedGame,
} from './attempts';
import { text, read, write, keysWith } from './local';
import {
  app,
  attemptPrefix,
  solvePrefix,
  favoritePrefix,
  namePrefix,
  introKey,
  type Profile,
  profileKey,
  savedProfile,
  isSouth,
  saveSouth,
  southKey,
  seenKey,
  savedSeen,
  saveSeen,
  saveIntro,
} from './storage';

export const longestName = 40;

// Pre-release data that describes puzzles that no longer exist.
export function removeOldProgress() {
  for (const name of [
    'attempt.v2',
    'attempts.v3',
    'scores',
    'scores.v3',
    'size',
    'favorites.v1',
    'daily',
    'friends.v1',
  ])
    write('gradient-game.' + name, null);
}

// The badges with a step that was never announced. Each is returned once.
export function announceBadges() {
  const { badges = {} } = savedSeen();
  const news = badgesOf(records(today())).filter(({ id, step }) => step > (badges[id] ?? 0));
  for (const { id, step } of news) {
    // Moves it to the end.
    delete badges[id];
    badges[id] = step;
  }
  if (news.length) saveSeen({ badges });
  return news;
}

const latest = Date.UTC(9999, 11, 31);
const isCount = (value: unknown) => Number.isSafeInteger(value) && Number(value) >= 0;

export function parseSolve(saved: any) {
  const { id, mode, day, at, on, hour, late = false, swaps, hints, undos, patterns } = saved ?? {};
  if (
    typeof id !== 'string' ||
    ![...modes, 'Shared'].includes(mode) ||
    (mode === 'Daily' ? !validDay(day) : day !== undefined) ||
    ![at, hints, undos].every(isCount) ||
    // A later year has more than four digits, which no date here can hold.
    at >= latest ||
    typeof late !== 'boolean' ||
    typeof patterns !== 'boolean'
  )
    return null;
  const puzzle = parsePuzzle(id);
  if (!puzzle || (day && !isDailyPuzzle(puzzle, day))) return null;
  const game = beginAttempt(mode, puzzle);
  const history = readSwaps(swaps, puzzle);
  if (!history) return null;
  const minimum = minimumMoves(game.board);
  const score = classicScore(minimum, history.length, undos, hints);
  // The number of tiles this solve brought home.
  const home = game.board.filter((tile, i) => tile !== i).length;
  return {
    mode: game.mode,
    puzzle,
    day,
    at,
    on: validDay(on) ? on : undefined,
    // The hour on the player's clock.
    hour: isCount(hour) && hour < 24 ? (hour as number) : undefined,
    late,
    score,
    history,
    minimum,
    hints,
    undos,
    patterns,
    home,
  };
}

function recordSolve(game: Game, patterns: boolean) {
  const { mode, puzzle, history, hints, undos } = game;
  const at = Date.now();
  const solve = {
    id: puzzle.id,
    mode,
    day: puzzle.day,
    at,
    on: today(),
    hour: new Date(at).getHours(),
    swaps: writeSwaps(history),
    hints,
    undos,
    patterns,
    late: game.late || undefined,
  };
  const saved = write(solvePrefix + at + '-' + Math.random().toString(36).slice(2), solve);
  moveFavorites();
  saveSouth(isSouth());
  keepGradients();
  return saved;
}

// Once reached they stay, even if an import later changes which day was repaired.
export function keepGradients(more: number[] = []) {
  const gradients = [...records(today()).reached.map(({ days }) => days), ...more];
  if (gradients.length) saveSeen({ gradients });
}

// Steps reached on another device stay too.
export function keepBadges(more: Record<string, number> = {}) {
  const { badges = {} } = savedSeen();
  for (const [id, step] of Object.entries(more)) badges[id] = Math.max(step, badges[id] ?? 0);
  if (Object.keys(badges).length) saveSeen({ badges });
}

// A stored solve never changes, so its text is only replayed once.
const parsed = new Map<string, ReturnType<typeof parseSolve>>();

function readSolve(key: string) {
  const saved = text(key) ?? '';
  if (!parsed.has(saved)) parsed.set(saved, parseSolve(read(key)));
  return parsed.get(saved)!;
}

function solves() {
  // Damaged entries are skipped but stay stored.
  return keysWith(solvePrefix)
    .map((key) => readSolve(key))
    .filter((solve) => solve !== null);
}

export function saveFavorite(id: string, on: boolean) {
  return write(favoritePrefix + id, on || null);
}

export function saveName(id: string, name: string) {
  return write(
    namePrefix + id,
    name
      .trimStart()
      .slice(0, longestName)
      .replace(/[\uD800-\uDBFF]$/, '') || null,
  );
}

// Favorites were copies of an artwork before the gallery. One without a stored solve waits
// under its old key until the puzzle is solved again.
export function moveFavorites() {
  const key = 'gradient-game.favorites.v3';
  const old = read(key);
  if (!Array.isArray(old)) return;
  const solved = new Set(solves().map(({ puzzle }) => puzzle.id));
  const rest = old.filter((item) => !(solved.has(item?.id) && saveFavorite(item.id, true)));
  if (rest.length < old.length) write(key, rest.length ? rest : null);
}

// Progress from a file, or from before the Daily began at the player's own midnight, may hold a
// Daily that has not begun here.
export function rememberDays() {
  for (const { day } of solves()) if (day) rememberDay(day);
  const { day } = savedGame('Daily')?.puzzle ?? {};
  if (day) rememberDay(day);
}

// Reports solves, favorites, the profile, the hemisphere and saved games changed by another tab,
// or while this page was kept for the Back button.
export function watchProgress(report: () => void) {
  const changed = ({ key }: StorageEvent) => {
    if (
      key === null ||
      [solvePrefix, attemptPrefix, favoritePrefix, namePrefix, profileKey, southKey].some(
        (prefix) => key.startsWith(prefix),
      )
    )
      report();
  };
  const restored = ({ persisted }: PageTransitionEvent) => {
    if (persisted) report();
  };
  window.addEventListener('storage', changed);
  window.addEventListener('pageshow', restored);
  return () => {
    window.removeEventListener('storage', changed);
    window.removeEventListener('pageshow', restored);
  };
}

export type Piece = NonNullable<ReturnType<typeof parseSolve>>;
// Zen keeps no score, so any scored solve of the same puzzle comes first.
const value = ({ mode, score }: Piece) => (mode === 'Zen' ? -1 : score);

// The player's own birthday gradient is always perfect, whatever it took.
export const isOwnBirthday = (mode: string, id: string, { birthday }: Profile) =>
  !!birthday && mode === 'Shared' && birthdayOf(id)?.date === birthday;

// Calculated from the solves on every read. Best scores are kept per puzzle ID.
// The gallery holds the best solve of every puzzle, or the newest of equal ones.
export function records(today: string) {
  const best: Record<string, number> = {};
  const daily: DailySolve[] = [];
  // Each solved day with the gradient it had then, because the list may change.
  const solved = new Map<string, Puzzle>();
  const pieces = new Map<string, Piece>();
  // Solved, without hints and perfect. Zen keeps no score.
  const marks = new Map<string, readonly boolean[]>();
  let since = Infinity;
  const known: Piece[] = [];
  const profile = savedProfile();
  const all = solves();
  // The player's own date of every solve. Older solves know only the moment.
  const played = new Set<string>();
  const own = all.filter(({ mode, puzzle }) => isOwnBirthday(mode, puzzle.id, profile));
  let firstOwn = own.length ? own.reduce((a, b) => (b.at < a.at ? b : a)) : null;
  for (const saved of all) {
    const solve = own.includes(saved) ? { ...saved, score: 1000 } : saved;
    const { mode, puzzle, day, at, on, late, score } = solve;
    if (!day || day <= today) {
      // Only the first one counts as perfect, so replays cannot collect badges.
      known.push(saved === firstOwn ? solve : saved);
      if (saved === firstOwn) firstOwn = null;
      since = Math.min(since, at);
      played.add(on ?? localDay(at));
      if (mode !== 'Zen') {
        // The own birthday is perfect with hints too.
        const [, calm = false, perfect = false] = marks.get(puzzle.id) ?? [];
        marks.set(puzzle.id, [true, calm || solve.hints === 0, perfect || score === 1000]);
      }
      const hung = pieces.get(puzzle.id);
      const keep = hung && (value(hung) - value(solve) || hung.at - at) >= 0;
      const best = keep ? hung : solve;
      // A Daily also played from a link stays that Daily.
      const date = day ?? hung?.day;
      pieces.set(puzzle.id, best.day === date ? best : { ...best, day: date });
    }
    if (mode === 'Daily') {
      daily.push({ day, at, on, late });
      if (day <= today) solved.set(day, puzzle);
    } else if (mode !== 'Classic') continue;
    best[puzzle.id] = Math.max(best[puzzle.id] ?? 0, score);
  }
  const last = [...solved.keys()].sort().at(-1);
  const { current: streak, best: longest, ...rest } = streakOf(daily, today);
  const { gradients = [], badges: earned = {}, oops = [] } = savedSeen();
  const reached = rewards.filter(({ days }) => longest >= days || gradients.includes(days));
  const gallery = [...pieces.values()].sort((a, b) => b.at - a.at);
  const favorites = new Set(
    keysWith(favoritePrefix).map((key) => key.slice(favoritePrefix.length)),
  );
  const names = new Map(
    keysWith(namePrefix).map((key) => [key.slice(namePrefix.length), String(read(key) ?? '')]),
  );
  const streaks = { streak, longest, ...rest, reached, earned, played: played.size };
  return {
    best,
    marks,
    solved,
    last,
    ...streaks,
    solves: known,
    gallery,
    favorites,
    names,
    oops,
    since,
    today,
    south: isSouth(),
  };
}

export function syncProgress(game: Game, patterns: boolean, report: (failed: boolean) => void) {
  if (game.phase === 'preview') return;
  if (game.puzzle.day) rememberDay(game.puzzle.day);
  // Clear the unfinished game only once its solve is stored.
  const recorded = game.phase !== 'won' || recordSolve(game, patterns);
  report(!recorded || !saveAttempt(game) || hasUnsaved());
}

// Anyone with a game or a solve knows how it works. Where nothing can be stored, it would
// come back on every visit.
export const needsIntro = () =>
  !read(introKey) &&
  !solves().length &&
  !Object.keys(loadAttempts()).length &&
  write(introKey, false);
// Without solves there is nothing left to favor or name. Unfinished games, the profile and the
// settings stay.
export function resetSolves() {
  const old = 'gradient-game.favorites.v3';
  // Whoever has solves to delete is not new.
  saveIntro();
  return [
    ...[solvePrefix, favoritePrefix, namePrefix].flatMap((prefix) => keysWith(prefix)),
    seenKey,
    old,
  ]
    .map((key) => write(key, null))
    .every(Boolean);
}

export const resetEverything = () =>
  keysWith(app + '.')
    .map((key) => write(key, null))
    .every(Boolean);
