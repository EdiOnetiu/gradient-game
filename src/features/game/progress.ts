import { beginAttempt, dailyPuzzle, initialState, modes } from './engine/game';
import type { Size } from './engine/afterglow';
import { hintFor } from './engine/classic';
import { isSolved, swap } from './engine/puzzle';
import { isLocked, parsePuzzle, type Puzzle } from './engine/puzzleId';

type Game = typeof initialState;
const attemptsKey = 'gradient-game.attempts.v3';
const scoresKey = 'gradient-game.scores.v3';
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
  for (const name of ['attempt.v2', 'scores', 'size', 'favorites.v1', 'daily'])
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

function validDay(day: unknown): day is string {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const time = Date.parse(day);
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(day);
}

function scores(): Record<string, number> {
  const saved = read(scoresKey);
  const result: Record<string, number> = {};
  for (const [key, score] of Object.entries(
    saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {},
  )) {
    if (
      (/^[456]$/.test(key) || validDay(key)) &&
      typeof score === 'number' &&
      Number.isInteger(score) &&
      score >= 0 &&
      score <= 1000
    )
      result[key] = score;
  }
  return result;
}

export function recordBest(key: string, score: number) {
  const best = scores();
  return score <= (best[key] ?? -1) || write(scoresKey, { ...best, [key]: score });
}

export function records(today: string) {
  const best = scores();
  const days = new Set(Object.keys(best).filter(validDay));
  const last = [...days]
    .filter((day) => day <= today)
    .sort()
    .at(-1);
  let streak = 0;
  let time = Date.parse(today);
  if (!days.has(today)) time -= 86400000;
  while (days.has(new Date(time).toISOString().slice(0, 10))) {
    streak++;
    time -= 86400000;
  }
  return { best, last, streak, today };
}

// One entry per mode. The start screen offers a single unfinished game for now.
export function saveAttempt(game: Game) {
  const { mode, puzzle, history, hints, undos, hint } = game;
  return write(
    attemptsKey,
    game.phase === 'playing'
      ? { [mode]: { id: puzzle.id, day: puzzle.day, history, hints, undos, activeHint: !!hint } }
      : null,
  );
}

// ?daily=<date> or ?puzzle=<ID>. Anything invalid is ignored.
export function challengeFromUrl(url: URL, today: string): Game | null {
  const day = url.searchParams.get('daily');
  if (day !== null)
    return validDay(day) && day <= today ? beginAttempt('Daily', dailyPuzzle(day)) : null;
  const puzzle = parsePuzzle(url.searchParams.get('puzzle') ?? '');
  return puzzle && beginAttempt('Shared', puzzle);
}

export function loadAttempt(): Game | null {
  const saved = read(attemptsKey);
  for (const mode of [...modes, 'Shared'] as const) {
    const game = restore(mode, saved?.[mode]);
    if (game) return game;
  }
  return null;
}

function restore(mode: Game['mode'], saved: any): Game | null {
  const { id, day, history, hints, undos, activeHint } = saved ?? {};
  if (
    typeof id !== 'string' ||
    !Array.isArray(history) ||
    !Number.isSafeInteger(hints) ||
    hints < 0 ||
    !Number.isSafeInteger(undos) ||
    undos < 0 ||
    typeof activeHint !== 'boolean' ||
    (activeHint && !hints) ||
    hints > history.length + 2 * undos + Number(activeHint)
  )
    return null;
  const puzzle = mode !== 'Daily' ? parsePuzzle(id) : validDay(day) ? dailyPuzzle(day) : null;
  if (puzzle?.id !== id) return null;
  const game = beginAttempt(mode, puzzle);
  const board = replay(game, history, false);
  if (!board) return null;
  return { ...game, board, history, hints, undos, hint: activeHint ? hintFor(board) : null };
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

export function syncProgress(game: Game, score: number | null, report: (failed: boolean) => void) {
  if (game.phase === 'preview') return;
  const saved = saveAttempt(game);
  // Shared puzzles are scored but have no personal best.
  const recorded =
    score === null ||
    game.mode === 'Shared' ||
    recordBest(game.puzzle.day ?? String(game.puzzle.width), score);
  report(!saved || !recorded);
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
