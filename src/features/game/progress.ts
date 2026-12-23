import { today } from './clock';
import { dailyOn } from './daily';
import { isDailyPuzzle, validDay } from './engine/daily';
import { beginAttempt, initialState, modes } from './engine/game';
import type { Size } from './engine/afterglow';
import { classicScore, hintFor, minimumMoves } from './engine/classic';
import { isSolved, swap } from './engine/puzzle';
import { isLocked, parsePuzzle, type Puzzle } from './engine/puzzleId';
import { streakOf, type DailySolve } from './engine/streak';

type Game = typeof initialState;
const attemptsKey = 'gradient-game.attempts.v3';
// An unfinished Daily whose day has not begun, one key per date. See ADR 0007.
const waitingPrefix = 'gradient-game.waiting.v1.';
// Each solve has its own key, so tabs never overwrite each other. See ADR 0006.
const solvePrefix = 'gradient-game.solve.v1.';
const sizeKey = 'gradient-game.size.v3';

function read(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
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

// Pre-release data describes puzzles that no longer exist.
export function removeOldProgress() {
  for (const name of ['attempt.v2', 'scores', 'size', 'favorites.v1', 'daily', 'scores.v3'])
    write('gradient-game.' + name, null);
}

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

export function preferredSize(): Size {
  const size = read(sizeKey);
  return size === 5 || size === 6 ? size : 4;
}

export function saveSize(size: Size) {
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
    typeof late !== 'boolean' ||
    typeof patterns !== 'boolean'
  )
    return null;
  const puzzle = parsePuzzle(id);
  if (!puzzle || (day && !isDailyPuzzle(puzzle, day))) return null;
  const game = beginAttempt(mode, puzzle);
  const pairs = swaps.match(/../g) ?? [];
  const history = pairs.map((pair) => [...pair].map((character) => alphabet.indexOf(character)));
  if (!replay(game, history, true)) return null;
  const score = classicScore(minimumMoves(game.board), history.length, undos, hints);
  return { mode: game.mode, puzzle, day, at, late, score };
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
  return write(solvePrefix + at + '-' + Math.random().toString(36).slice(2), solve);
}

function solves() {
  let keys: string[] = [];
  try {
    keys = Object.keys(localStorage).filter((key) => key.startsWith(solvePrefix));
  } catch {
    // Blocked storage holds no solves.
  }
  // Damaged entries are skipped but stay stored.
  return keys.map((key) => parseSolve(read(key))).filter((solve) => solve !== null);
}

// Reports solves changed by another tab, or while this page was kept for the Back button.
export function watchSolves(report: () => void) {
  const changed = ({ key }: StorageEvent) => {
    if (key === null || key.startsWith(solvePrefix)) report();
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

// Calculated from the solves on every read. Best scores are kept per puzzle ID.
// The start screen also shows the highest one for each Classic board size.
export function records(today: string) {
  const best: Record<string, number> = {};
  const bySize: Record<number, number> = {};
  const daily: DailySolve[] = [];
  // Each solved day with the gradient it had then, because the list may change.
  const solved = new Map<string, Puzzle>();
  for (const { mode, puzzle, day, at, late, score } of solves()) {
    if (mode === 'Daily') {
      daily.push({ day, at, late });
      if (day <= today) solved.set(day, puzzle);
    } else if (mode === 'Classic') {
      bySize[puzzle.width] = Math.max(bySize[puzzle.width] ?? 0, score);
    } else continue;
    best[puzzle.id] = Math.max(best[puzzle.id] ?? 0, score);
  }
  const last = [...solved.keys()].sort().at(-1);
  const { current: streak, repair } = streakOf(daily, today);
  return { best, bySize, solved, last, streak, repair, today };
}

// Every read and write of the saved game goes through here first, so nothing replaces an early Daily.
function setAsideEarly() {
  const saved = read(attemptsKey)?.Daily;
  const day = restore('Daily', saved)?.puzzle.day;
  if (!day || day <= today()) return true;
  return write(waitingPrefix + day, saved) && write(attemptsKey, null);
}

// The date in the key must be the Daily's own, or a damaged key would show a future day.
export function waitingAttempt(day: string) {
  const game = restore('Daily', read(waitingPrefix + day));
  return game?.puzzle.day === day ? game : null;
}

// The latest waiting Daily whose day has begun.
function arrivedAttempt() {
  let days: string[] = [];
  try {
    days = Object.keys(localStorage)
      .filter((key) => key.startsWith(waitingPrefix))
      .map((key) => key.slice(waitingPrefix.length));
  } catch {
    // Blocked storage holds no games.
  }
  const now = today();
  const arrived = days.filter((day) => day <= now).sort();
  return arrived.reverse().map(waitingAttempt).find(Boolean) ?? null;
}

// One entry per mode. The start screen offers a single unfinished game for now.
export function saveAttempt(game: Game) {
  if (!setAsideEarly()) return false;
  const { mode, puzzle, history, hints, undos, hint } = game;
  const late = game.late || undefined;
  const stored = write(
    attemptsKey,
    game.phase === 'playing'
      ? {
          [mode]: {
            id: puzzle.id,
            day: puzzle.day,
            history,
            hints,
            undos,
            activeHint: !!hint,
            late,
          },
        }
      : null,
  );
  // From here on this Daily is an ordinary saved game.
  if (stored && puzzle.day) write(waitingPrefix + puzzle.day, null);
  return stored;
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

// A Daily dated after today waits for its day. Then it takes the free place of the saved game.
export function loadAttempt(): Game | null {
  setAsideEarly();
  const saved = read(attemptsKey);
  for (const mode of [...modes, 'Shared'] as const) {
    const game = restore(mode, saved?.[mode]);
    if (game) return (game.puzzle.day ?? '') <= today() ? game : null;
  }
  const arrived = arrivedAttempt();
  if (arrived) saveAttempt(arrived);
  return arrived;
}

function restore(mode: Game['mode'], saved: any): Game | null {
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
  report(!recorded || !saveAttempt(game));
}

export type Artwork = { puzzle: Puzzle; history: Game['history'] };
const favoritesKey = 'gradient-game.favorites.v3';

export function favorites(): Artwork[] | null {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(favoritesKey) ?? '[]');
    if (!Array.isArray(saved)) return null;
    const items: Artwork[] = [];
    for (const entry of saved) {
      const { id, history } = entry ?? {};
      const puzzle = typeof id === 'string' ? parsePuzzle(id) : null;
      if (!puzzle || !Array.isArray(history)) return null;
      const game = beginAttempt('Shared', puzzle);
      if (history.length && !replay(game, history, true)) return null;
      items.push({ puzzle, history });
    }
    return items;
  } catch {
    return null;
  }
}

export function updateFavorite(item: Artwork, remove = false) {
  const items = favorites();
  if (!items) return false;
  const history = JSON.stringify(item.history);
  const index = items.findIndex(
    (other) => other.puzzle.id === item.puzzle.id && JSON.stringify(other.history) === history,
  );
  if (remove) {
    if (index < 0) return true;
    items.splice(index, 1);
  } else {
    if (index >= 0) return true;
    items.unshift(item);
  }
  const saved = items.map(({ puzzle, history }) => ({ id: puzzle.id, history }));
  return write(favoritesKey, saved.length ? saved : null);
}
