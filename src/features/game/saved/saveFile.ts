import { today } from './clock';
import { validDay } from '../engine/daily';
import { modes } from '../engine/game';
import { parsePuzzle } from '../engine/puzzleId';
import { moods } from '../engine/season';
import { type Mode, restore } from './attempts';
import { text, read, write, keysWith } from './local';
import {
  app,
  attemptPrefix,
  waitingPrefix,
  solvePrefix,
  favoritePrefix,
  namePrefix,
  sizeKey,
  moodKey,
  profileKey,
  savedProfile,
  parseProfile,
  seenKey,
  parseSeen,
  settingsKey,
  sizeFrom,
  southKey,
} from './storage';
import {
  longestName,
  announceBadges,
  parseSolve,
  keepBadges,
  keepGradients,
  rememberDays,
} from './progress';
import { announceOops, keepOops } from './oops';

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
  // An older version could save only the day a streak ended.
  [seenKey]: (value, rest) =>
    !rest && (Object.values(parseSeen(value)).some(Boolean) || validDay(value?.ended)),
  [settingsKey]: (value, rest) => !rest && value !== null && typeof value === 'object',
  [southKey]: (value, rest) => !rest && typeof value === 'boolean',
  [sizeKey]: (value, rest) => !rest && !!sizeFrom(value),
  // The first two moods are gone, but files with them stay valid.
  [moodKey]: (value, rest) => !rest && ['any', 'night', ...moods].includes(value as string),
};

function isPortable(key: string, value: unknown) {
  const start = Object.keys(portable).find((prefix) => key.startsWith(prefix));
  return !!start && portable[start]!(value, key.slice(start.length));
}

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
  rememberDays();
  const { gradients, badges, oops } = parseSeen(entries[seenKey]);
  keepGradients(gradients);
  keepBadges(badges);
  keepOops(oops);
  // The solves of a file bring their badges without a note.
  announceBadges();
  announceOops();
  return added.filter((key) => key.startsWith(solvePrefix)).length;
}

// When progress was last saved to a file. Stays on this device.
const savedKey = 'gradient-game.saved.v1';
const noteSaved = () => write(savedKey, Date.now());
export function lastSaved() {
  const at = read(savedKey);
  return typeof at === 'number' && at > 0 && at < 8.64e15 ? at : null;
}

// Offers every solve, name and setting as a file. Returns what to tell the player.
export function saveFile() {
  const content = exportProgress();
  if (!content) return 'There is nothing to save yet.';
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  const a = document.createElement('a');
  a.download = `gradient-game-${today()}.json`;
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  noteSaved();
  return 'File requested. Keep it somewhere safe.';
}
