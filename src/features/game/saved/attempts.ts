import { today } from './clock';
import { dailyOn } from '../daily';
import { isDailyPuzzle, validDay } from '../engine/daily';
import { beginAttempt, modes, type initialState } from '../engine/game';
import { hintFor } from '../engine/classic';
import { isSolved, swap } from '../engine/puzzle';
import { isLocked, parsePuzzle, type Puzzle } from '../engine/puzzleId';
import { text, read, write, keysWith } from './local';
import { attemptPrefix, waitingPrefix } from './storage';

// Unfinished games: saving, restoring and replaying them.
export type Game = typeof initialState;
export type Mode = Game['mode'];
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
  const { mode, puzzle, history, hints, undos, hint, friend } = game;
  if (game.phase !== 'playing') return clearAttempt(mode);
  const late = game.late || undefined;
  const { id, day } = puzzle;
  const entry = { id, day, history, hints, undos, activeHint: !!hint, late, friend };
  if ((mode === 'Daily' && !setAsideEarly()) || !write(attemptPrefix + mode, entry)) {
    unsaved[mode] = game;
    return false;
  }
  delete unsaved[mode];
  own[mode] = JSON.stringify(entry);
  // From here on this Daily is an ordinary saved game.
  if (day) write(waitingPrefix + day, null);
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

export function restore(mode: Mode, saved: any): Game | null {
  const { id, day, history, hints, undos, activeHint, late = false, friend } = saved ?? {};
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
  return {
    ...game,
    board,
    history,
    hints,
    undos,
    hint: activeHint ? hintFor(board) : null,
    late,
    friend: typeof friend === 'string' ? friend : undefined,
  };
}

export function replay(game: Game, history: unknown[], complete: boolean) {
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

// A swap is stored as two characters, one per position.
const alphabet = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';
export const writeSwaps = (history: Game['history']) =>
  history.map(([a, b]) => alphabet.charAt(a) + alphabet.charAt(b)).join('');

// Null unless the swaps solve the puzzle, the last one and none before.
export function readSwaps(swaps: unknown, puzzle: Puzzle): Game['history'] | null {
  if (typeof swaps !== 'string' || !/^([\w-]{2})+$/.test(swaps)) return null;
  const history = swaps
    .match(/../g)!
    .map(([a, b]): [number, number] => [alphabet.indexOf(a!), alphabet.indexOf(b!)]);
  return replay(beginAttempt('Shared', puzzle), history, true) && history;
}

export type Artwork = { puzzle: Puzzle; history: Game['history'] };
