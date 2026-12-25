import { today } from './clock';
import { badgesOf, isBadge } from './badgeRules';
import { birthdayOf, birthdayParts } from './birthdays';
import { isChapterTitle } from './levels';
import { dailyOn } from './daily';
import { isDailyPuzzle, validDay } from './engine/daily';
import { beginAttempt, modes, type initialState } from './engine/game';
import { sizes, type Choice } from './engine/generate';
import { classicScore, hintFor, minimumMoves } from './engine/classic';
import { isSolved, swap } from './engine/puzzle';
import { isLocked, parsePuzzle, type Puzzle } from './engine/puzzleId';
import { rewards } from './rewards';
import { streakOf, type DailySolve } from './engine/streak';

type Game = typeof initialState;
type Mode = Game['mode'];
// One unfinished game per mode, each under its own key, so tabs playing different modes
// never overwrite each other. See ADR 0008.
const attemptPrefix = 'gradient-game.attempt.v3.';
// An unfinished Daily whose day has not begun, one key per date. See ADR 0007.
const waitingPrefix = 'gradient-game.waiting.v1.';
// Each solve has its own key, so tabs never overwrite each other. See ADR 0006.
const solvePrefix = 'gradient-game.solve.v1.';
// Marks a solved puzzle, one key per puzzle ID.
const favoritePrefix = 'gradient-game.favorite.v1.';
// A name the player gave a gradient, one key per puzzle ID.
const namePrefix = 'gradient-game.name.v1.';
const longestName = 40;
const sizeKey = 'gradient-game.size.v3';
// The first gradient was solved or skipped.
const introKey = 'gradient-game.intro.v1';

function text(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function read(key: string) {
  try {
    return JSON.parse(text(key) ?? 'null');
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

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
  ])
    write('gradient-game.' + name, null);
}

// The part of a puzzle ID that holds its four colors.
export const cornersOf = (id: string) => id.split('-')[2]!;
// The title is one badge or finished chapter, the shelf up to three.
export type Profile = {
  name?: string | undefined;
  corners?: string | undefined;
  title?: string | undefined;
  shelf?: string[] | undefined;
  // Day and month, such as 02-29.
  birthday?: string | undefined;
};
const profileKey = 'gradient-game.profile.v1';
export const savedProfile = () => parseProfile(read(profileKey));
function parseProfile(saved: any): Profile {
  const { name, corners, title, shelf, birthday } = saved ?? {};
  const chosen = Array.isArray(shelf) ? shelf.filter(isBadge).slice(0, 3) : [];
  return {
    name: typeof name === 'string' ? shortName(name) : undefined,
    corners: /^[0-9a-f]{24}$/.test(corners) ? corners : undefined,
    title: isBadge(title) || isChapterTitle(title) ? title : undefined,
    shelf: chosen.length ? chosen : undefined,
    birthday: birthdayParts(birthday) ? birthday : undefined,
  };
}
// Counts an emoji of two code units as one.
const shortName = (name: string) => [...name].slice(0, 20).join('');
export function saveProfile({ name = '', ...rest }: Profile) {
  const kept = parseProfile({ name: name.trim() && name, ...rest });
  return write(profileKey, Object.values(kept).some(Boolean) ? kept : null);
}

// What has been shown or reached once and must not depend on later solves.
const seenKey = 'gradient-game.seen.v1';
export type Seen = {
  ended?: string | undefined;
  gradients?: number[] | undefined;
  // The highest step announced of each badge, the newest last.
  badges?: Record<string, number> | undefined;
};
export const savedSeen = () => parseSeen(read(seenKey));
function parseSeen(saved: any): Seen {
  const { ended, gradients, badges } = saved ?? {};
  const steps = Object.entries(badges ?? {}).filter(
    (entry): entry is [string, number] =>
      isBadge(entry[0]) && [1, 2, 3].includes(entry[1] as number),
  );
  const known = rewards.map(({ days }) => days);
  return {
    ended: validDay(ended) ? ended : undefined,
    gradients: Array.isArray(gradients) ? known.filter((n) => gradients.includes(n)) : undefined,
    badges: steps.length ? Object.fromEntries(steps) : undefined,
  };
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

export const saveSeen = (news: Seen) => write(seenKey, { ...savedSeen(), ...news });

const settingsKey = 'gradient-game.preferences';
export function preferences() {
  const saved = read(settingsKey);
  const theme: 'light' | 'dark' | 'system' =
    saved?.theme === 'light' || saved?.theme === 'dark' ? saved.theme : 'system';
  return { theme, patterns: saved?.patterns === true, reduced: saved?.reduced === true };
}

export function savePreferences(options: ReturnType<typeof preferences>) {
  return write(settingsKey, options);
}

// Before Zen had more sizes, a number stood for both sides.
const sizeFrom = (value: unknown): Choice | undefined =>
  value === 'any' ? value : sizes.find((size) => size === value || size === value + 'x' + value);

export function preferredSize(): Choice {
  return sizeFrom(read(sizeKey)) ?? '4x4';
}

export function saveSize(size: Choice) {
  write(sizeKey, size);
}

const isCount = (value: unknown) => Number.isSafeInteger(value) && Number(value) >= 0;

// A swap is stored as two characters, one per position.
const alphabet = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';

function parseSolve(saved: any) {
  const { id, mode, day, at, late = false, swaps, hints, undos, patterns } = saved ?? {};
  if (
    typeof id !== 'string' ||
    typeof swaps !== 'string' ||
    !/^([\w-]{2})+$/.test(swaps) ||
    ![...modes, 'Shared'].includes(mode) ||
    (mode === 'Daily' ? !validDay(day) : day !== undefined) ||
    ![at, hints, undos].every(isCount) ||
    // The latest time a date can hold.
    at > 8.64e15 ||
    typeof late !== 'boolean' ||
    typeof patterns !== 'boolean'
  )
    return null;
  const puzzle = parsePuzzle(id);
  if (!puzzle || (day && !isDailyPuzzle(puzzle, day))) return null;
  const game = beginAttempt(mode, puzzle);
  const pairs = swaps.match(/../g) ?? [];
  const history = pairs.map((pair): [number, number] => [
    alphabet.indexOf(pair.charAt(0)),
    alphabet.indexOf(pair.charAt(1)),
  ]);
  if (!replay(game, history, true)) return null;
  const minimum = minimumMoves(game.board);
  const score = classicScore(minimum, history.length, undos, hints);
  // The number of tiles this solve brought home.
  const home = game.board.filter((tile, i) => tile !== i).length;
  return {
    mode: game.mode,
    puzzle,
    day,
    at,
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
    swaps: history.map(([a, b]) => alphabet.charAt(a) + alphabet.charAt(b)).join(''),
    hints,
    undos,
    patterns,
    late: game.late || undefined,
  };
  const saved = write(solvePrefix + at + '-' + Math.random().toString(36).slice(2), solve);
  moveFavorites();
  keepGradients();
  return saved;
}

// Once reached they stay, even if an import later changes which day was repaired.
function keepGradients(more: number[] = []) {
  const gradients = [...records(today()).reached.map(({ days }) => days), ...more];
  if (gradients.length) saveSeen({ gradients });
}

// A stored solve never changes, so its text is only replayed once.
const parsed = new Map<string, ReturnType<typeof parseSolve>>();

function readSolve(key: string) {
  const saved = text(key) ?? '';
  if (!parsed.has(saved)) parsed.set(saved, parseSolve(read(key)));
  return parsed.get(saved)!;
}

// Blocked storage holds no keys.
function keysWith(prefix: string) {
  try {
    return Object.keys(localStorage).filter((key) => key.startsWith(prefix));
  } catch {
    return [];
  }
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

// Reports solves, favorites, the profile and saved games changed by another tab, or while this page was kept for
// the Back button.
export function watchProgress(report: () => void) {
  const changed = ({ key }: StorageEvent) => {
    if (
      key === null ||
      [solvePrefix, attemptPrefix, favoritePrefix, namePrefix, profileKey].some((prefix) =>
        key.startsWith(prefix),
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
  let since = Infinity;
  const known: Piece[] = [];
  const profile = savedProfile();
  const all = solves();
  const own = all.filter(({ mode, puzzle }) => isOwnBirthday(mode, puzzle.id, profile));
  let firstOwn = own.length ? own.reduce((a, b) => (b.at < a.at ? b : a)) : null;
  for (const saved of all) {
    const solve = own.includes(saved) ? { ...saved, score: 1000 } : saved;
    const { mode, puzzle, day, at, late, score } = solve;
    if (!day || day <= today) {
      // Only the first one counts as perfect, so replays cannot collect badges.
      known.push(saved === firstOwn ? solve : saved);
      if (saved === firstOwn) firstOwn = null;
      since = Math.min(since, at);
      const hung = pieces.get(puzzle.id);
      const keep = hung && (value(hung) - value(solve) || hung.at - at) >= 0;
      const best = keep ? hung : solve;
      // A Daily also played from a link stays that Daily.
      const date = day ?? hung?.day;
      pieces.set(puzzle.id, best.day === date ? best : { ...best, day: date });
    }
    if (mode === 'Daily') {
      daily.push({ day, at, late });
      if (day <= today) solved.set(day, puzzle);
    } else if (mode !== 'Classic') continue;
    best[puzzle.id] = Math.max(best[puzzle.id] ?? 0, score);
  }
  const last = [...solved.keys()].sort().at(-1);
  const { current: streak, best: longest, ...rest } = streakOf(daily, today);
  const { gradients = [] } = savedSeen();
  const reached = rewards.filter(({ days }) => longest >= days || gradients.includes(days));
  const gallery = [...pieces.values()].sort((a, b) => b.at - a.at);
  const favorites = new Set(
    keysWith(favoritePrefix).map((key) => key.slice(favoritePrefix.length)),
  );
  const names = new Map(
    keysWith(namePrefix).map((key) => [key.slice(namePrefix.length), String(read(key) ?? '')]),
  );
  const streaks = { streak, longest, ...rest, reached };
  return { best, solved, last, ...streaks, solves: known, gallery, favorites, names, since, today };
}

// Every read and write of the saved Daily goes through here first, so nothing replaces an early one.
function setAsideEarly() {
  const key = attemptPrefix + 'Daily';
  const saved = read(key);
  const day = restore('Daily', saved)?.puzzle.day;
  if (!day || day <= today()) return true;
  return write(waitingPrefix + day, saved) && write(key, null);
}

// The date in the key must be the Daily's own, or a damaged key would show a future day.
export function waitingAttempt(day: string) {
  const game = restore('Daily', read(waitingPrefix + day));
  return game?.puzzle.day === day ? game : null;
}

// The latest waiting Daily whose day has begun.
function arrivedAttempt() {
  const days = keysWith(waitingPrefix).map((key) => key.slice(waitingPrefix.length));
  const now = today();
  const arrived = days.filter((day) => day <= now).sort();
  return arrived.reverse().map(waitingAttempt).find(Boolean) ?? null;
}

// What this tab last saved per mode. Another tab may have saved a different game since.
const own: Partial<Record<Mode, string>> = {};
// Games that could not be stored stay available while the tab is open.
const unsaved: Partial<Record<Mode, Game>> = {};
export const hasUnsaved = () => Object.keys(unsaved).length > 0;

export function saveAttempt(game: Game) {
  const { mode, puzzle, history, hints, undos, hint } = game;
  if (game.phase !== 'playing') return clearAttempt(mode);
  const late = game.late || undefined;
  const entry = { id: puzzle.id, day: puzzle.day, history, hints, undos, activeHint: !!hint, late };
  if ((mode === 'Daily' && !setAsideEarly()) || !write(attemptPrefix + mode, entry)) {
    unsaved[mode] = game;
    return false;
  }
  delete unsaved[mode];
  own[mode] = JSON.stringify(entry);
  // From here on this Daily is an ordinary saved game.
  if (puzzle.day) write(waitingPrefix + puzzle.day, null);
  return true;
}

function savedElsewhere(mode: Mode) {
  const saved = text(attemptPrefix + mode);
  return saved !== null && saved !== own[mode];
}

// Moves that beginning another game in this mode would lose. During and after play only
// a game from another tab counts, because the tab's own is on screen.
export function movesAtRisk(mode: Mode, onStart: boolean) {
  return onStart || savedElsewhere(mode) ? (loadAttempts()[mode]?.history.length ?? 0) : 0;
}

// Removes the saved game, but one from another tab only when the player asked for it.
export function clearAttempt(mode: Mode, asked = false) {
  delete unsaved[mode];
  return (!asked && savedElsewhere(mode)) || write(attemptPrefix + mode, null);
}

// ?daily=<date> or ?puzzle=<ID>. Anything invalid is ignored.
export function challengeFromUrl(url: URL, today: string): Game | null {
  const day = url.searchParams.get('daily');
  if (day !== null) {
    const daily = validDay(day) && day <= today ? dailyOn(day) : null;
    return daily && beginAttempt('Daily', daily.puzzle, today);
  }
  const puzzle = parsePuzzle(url.searchParams.get('puzzle') ?? '');
  return puzzle && beginAttempt('Shared', puzzle);
}

// Only looks. Loading them all may also move a waiting Daily to its place.
export const savedGame = (mode: Mode) => unsaved[mode] ?? restore(mode, read(attemptPrefix + mode));

// A Daily dated after today waits for its day. Then it takes the free place of the saved Daily.
export function loadAttempts() {
  setAsideEarly();
  const games: Partial<Record<Mode, Game>> = {};
  for (const mode of [...modes, 'Shared'] as const) {
    const game = savedGame(mode);
    if (game && (game.puzzle.day ?? '') <= today()) games[mode] = game;
  }
  const arrived = games.Daily ? null : arrivedAttempt();
  if (arrived) {
    saveAttempt(arrived);
    games.Daily = arrived;
  }
  return games;
}

function restore(mode: Mode, saved: any): Game | null {
  const { id, day, history, hints, undos, activeHint, late = false } = saved ?? {};
  if (
    typeof id !== 'string' ||
    !Array.isArray(history) ||
    !Number.isSafeInteger(hints) ||
    hints < 0 ||
    !Number.isSafeInteger(undos) ||
    undos < 0 ||
    typeof activeHint !== 'boolean' ||
    typeof late !== 'boolean' ||
    (activeHint && !hints) ||
    hints > history.length + 2 * undos + Number(activeHint)
  )
    return null;
  const puzzle = parsePuzzle(id);
  if (!puzzle) return null;
  const daily = mode === 'Daily';
  if (daily && !(validDay(day) && isDailyPuzzle(puzzle, day))) return null;
  const game = beginAttempt(mode, daily ? { ...puzzle, day } : puzzle);
  const board = replay(game, history, false);
  if (!board) return null;
  return { ...game, board, history, hints, undos, hint: activeHint ? hintFor(board) : null, late };
}

function replay(game: Game, history: unknown[], complete: boolean) {
  let board = game.board;
  for (const [index, pair] of history.entries()) {
    if (
      !Array.isArray(pair) ||
      pair.length !== 2 ||
      pair[0] === pair[1] ||
      pair.some((i) => !Number.isInteger(i) || board[i] === undefined || isLocked(game.puzzle, i))
    )
      return null;
    board = swap(board, pair[0], pair[1]);
    if (isSolved(board) !== (complete && index === history.length - 1)) return null;
  }
  return board;
}

export function syncProgress(game: Game, patterns: boolean, report: (failed: boolean) => void) {
  if (game.phase === 'preview') return;
  // Clear the unfinished game only once its solve is stored.
  const recorded = game.phase !== 'won' || recordSolve(game, patterns);
  report(!recorded || !saveAttempt(game) || hasUnsaved());
}

export type Artwork = { puzzle: Puzzle; history: Game['history'] };

// What a file may hold, by the start of its key, and how each value is checked. Other keys are
// left out of a file and refused in one.
const portable: Record<string, (value: any, rest: string) => boolean> = {
  [solvePrefix]: (value, rest) => /^[\w-]{1,40}$/.test(rest) && parseSolve(value) !== null,
  [favoritePrefix]: (value, rest) => value === true && parsePuzzle(rest) !== null,
  [namePrefix]: (value, rest) =>
    typeof value === 'string' &&
    !!value.trim() &&
    value.length <= longestName &&
    parsePuzzle(rest) !== null,
  [attemptPrefix]: (value, rest) =>
    [...modes, 'Shared'].includes(rest) && restore(rest as Mode, value) !== null,
  [waitingPrefix]: (value, rest) => restore('Daily', value)?.puzzle.day === rest,
  [profileKey]: (value, rest) => !rest && Object.values(parseProfile(value)).some(Boolean),
  [seenKey]: (value, rest) => !rest && Object.values(parseSeen(value)).some(Boolean),
  [settingsKey]: (value, rest) => !rest && value !== null && typeof value === 'object',
  [sizeKey]: (value, rest) => !rest && !!sizeFrom(value),
};

function isPortable(key: string, value: unknown) {
  const start = Object.keys(portable).find((prefix) => key.startsWith(prefix));
  return !!start && portable[start]!(value, key.slice(start.length));
}

const app = 'gradient-game';
const fileVersion = 1;

// Everything worth keeping as the text of a file. Damaged entries stay behind.
export function exportProgress() {
  const entries = keysWith(app + '.')
    .map((key) => [key, read(key)] as const)
    .filter(([key, value]) => isPortable(key, value));
  if (!entries.length) return null;
  return JSON.stringify({ app, version: fileVersion, entries: Object.fromEntries(entries) });
}

export const largestFile = 10_000_000;

// Checks a whole file before anything is written. Returns its entries or a message.
export function readProgress(content: string): Record<string, unknown> | string {
  let file;
  try {
    file = JSON.parse(content);
  } catch {
    return 'This file is damaged or not from Gradient Game. Nothing was changed.';
  }
  if (file?.app !== app) return 'This file is not from Gradient Game. Nothing was changed.';
  if (file.version !== fileVersion)
    return 'This file comes from another version of the game. Nothing was changed.';
  const { entries } = file;
  if (
    !entries ||
    typeof entries !== 'object' ||
    !Object.entries(entries).every(([key, value]) => isPortable(key, value))
  )
    return 'This file is damaged. Nothing was changed.';
  return entries;
}

// The profile in a file, if it would replace a different one.
export function otherProfile(entries: Record<string, unknown>) {
  const theirs = parseProfile(entries[profileKey]);
  const mine = savedProfile();
  const same = JSON.stringify(mine) === JSON.stringify(theirs);
  return !entries[profileKey] || text(profileKey) === null || same ? null : theirs;
}

// Adds what is missing here, so games and settings on this device stay. Returns the number of
// new solves, or null after undoing everything because the browser refused.
export function addProgress(entries: Record<string, unknown>, theirProfile: boolean) {
  const before = text(profileKey);
  const added: string[] = [];
  for (const [key, value] of Object.entries(entries)) {
    const replaces = key === profileKey && theirProfile;
    if (text(key) !== null && !replaces) continue;
    if (!write(key, key === profileKey ? parseProfile(value) : value)) {
      for (const name of added) write(name, null);
      if (before !== null) write(profileKey, JSON.parse(before));
      return null;
    }
    added.push(key);
  }
  keepGradients(parseSeen(entries[seenKey]).gradients);
  // The solves of a file bring their badges without a note.
  announceBadges();
  return added.filter((key) => key.startsWith(solvePrefix)).length;
}

// Anyone with a game or a solve knows how it works. Where nothing can be stored, it would
// come back on every visit.
export const needsIntro = () =>
  !read(introKey) &&
  !solves().length &&
  !Object.keys(loadAttempts()).length &&
  write(introKey, false);
export const saveIntro = () => write(introKey, true);

// The player put the install tip away.
const tipKey = 'gradient-game.tip.v1';
export const showsInstallTip = () => !read(tipKey);
export const hideInstallTip = () => write(tipKey, true);

// When progress was last saved to a file. Stays on this device.
const savedKey = 'gradient-game.saved.v1';
export const noteSaved = () => write(savedKey, Date.now());
export function lastSaved() {
  const at = read(savedKey);
  return typeof at === 'number' && at > 0 && at < 8.64e15 ? at : null;
}

// Asks the browser not to clear the game when space runs low. Firefox would interrupt the
// player with a question, the others decide on their own.
export function keepStorage() {
  if (!navigator.storage?.persist || /firefox/i.test(navigator.userAgent)) return;
  void navigator.storage.persist().catch(() => {});
}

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
