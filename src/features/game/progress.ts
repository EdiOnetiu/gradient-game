import { gameReducer, initialState, modes } from './engine/game';
import { hintFor } from './engine/classic';
import { isLocked, isSolved, swap } from './engine/puzzle';

type Game = typeof initialState;
const attemptKey = 'gradient-game.attempt.v2';
const scoresKey = 'gradient-game.scores';
const sizeKey = 'gradient-game.size';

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

function validSize(size: unknown) {
  return size === 4 || size === 5 || size === 6;
}

export function preferredSize() {
  const size = read(sizeKey);
  return validSize(size) ? size : initialState.size;
}

export function saveSize(size: Game['size']) {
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
  try {
    const legacy = localStorage.getItem('gradient-game.daily');
    if (validDay(legacy)) days.add(legacy);
  } catch {
    // The original Daily completion is optional.
  }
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

export function saveAttempt(game: Game) {
  const { mode, puzzle, history, hints, undos, hint } = game;
  return write(
    attemptKey,
    game.phase === 'playing' && puzzle
      ? { mode, id: puzzle.id, day: puzzle.day, history, hints, undos, activeHint: !!hint }
      : null,
  );
}

function puzzleAttempt(mode: Game['mode'], id: string, day?: string) {
  if (!modes.includes(mode) || typeof id !== 'string') return null;
  const [, n, seed] = id.split('-').map(Number);
  if (
    !validSize(n) ||
    seed === undefined ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 0xffffffff
  )
    return null;
  if (mode === 'Daily' && (n !== 5 || !validDay(day))) return null;
  const game = gameReducer(
    { ...initialState, mode, size: n },
    mode === 'Daily' ? { type: 'daily', day: day! } : { type: 'start', seed },
  );
  if (game.puzzle?.id !== id) return null;
  return game;
}

export function challengeFromUrl(url: URL, today: string) {
  const value = url.searchParams.get('challenge');
  if (!value) return null;
  const [name, id, day, extra] = value.split('/');
  const mode = modes.find((m) => m === name);
  if (
    !mode ||
    !id ||
    (day && day > today) ||
    (mode !== 'Daily' && day !== undefined) ||
    extra !== undefined
  )
    return null;
  return puzzleAttempt(mode, id, day);
}

export function loadAttempt(): Game | null {
  const { mode, id, day, history, hints, undos, activeHint } = read(attemptKey) ?? {};
  if (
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
  const game = puzzleAttempt(mode, id, day);
  if (!game) return null;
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
      pair.some((i) => !Number.isInteger(i) || board[i] === undefined || isLocked(i, game.size))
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
  const recorded = score === null || recordBest(game.puzzle?.day ?? String(game.size), score);
  report(!saved || !recorded);
}

export type Artwork = { id: string; size: Game['size']; history: Game['history'] };
const favoritesKey = 'gradient-game.favorites.v1';

export function favorites(): Artwork[] | null {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(favoritesKey) ?? '[]');
    if (!Array.isArray(saved)) return null;
    const items: Artwork[] = [];
    for (const entry of saved) {
      const { id, history } = entry ?? {};
      const game = puzzleAttempt('Classic', id);
      if (!game || !Array.isArray(history) || (history.length && !replay(game, history, true)))
        return null;
      items.push({ id, size: game.size, history });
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
    (other) => other.id === item.id && JSON.stringify(other.history) === history,
  );
  if (remove) {
    if (index < 0) return true;
    items.splice(index, 1);
  } else {
    if (index >= 0) return true;
    items.unshift(item);
  }
  return write(favoritesKey, items.length ? items : null);
}
