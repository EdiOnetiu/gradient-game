import { isBadge } from './badgeRules';
import { birthdayParts } from './birthdays';
import { isChapterTitle } from './levels';
import { validDay } from './engine/daily';
import { sizes, type Choice } from './engine/generate';
import { rewards } from './rewards';

// What the browser keeps: the keys, reading and writing them, and the simple values.
export const app = 'gradient-game';
// One unfinished game per mode, each under its own key, so tabs playing different modes
// never overwrite each other. See ADR 0008.
export const attemptPrefix = 'gradient-game.attempt.v3.';
// An unfinished Daily whose day has not begun, one key per date. See ADR 0007.
export const waitingPrefix = 'gradient-game.waiting.v1.';
// Each solve has its own key, so tabs never overwrite each other. See ADR 0006.
export const solvePrefix = 'gradient-game.solve.v1.';
// Marks a solved puzzle, one key per puzzle ID.
export const favoritePrefix = 'gradient-game.favorite.v1.';
// A name the player gave a gradient, one key per puzzle ID.
export const namePrefix = 'gradient-game.name.v1.';
export const sizeKey = 'gradient-game.size.v3';
// The first gradient was solved or skipped.
export const introKey = 'gradient-game.intro.v1';

export function text(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function read(key: string) {
  try {
    return JSON.parse(text(key) ?? 'null');
  } catch {
    return null;
  }
}

export function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

// Blocked storage holds no keys.
export function keysWith(prefix: string) {
  try {
    return Object.keys(localStorage).filter((key) => key.startsWith(prefix));
  } catch {
    return [];
  }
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
export const profileKey = 'gradient-game.profile.v1';
export const savedProfile = () => parseProfile(read(profileKey));
export function parseProfile(saved: any): Profile {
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
export const seenKey = 'gradient-game.seen.v1';
export type Seen = {
  ended?: string | undefined;
  gradients?: number[] | undefined;
  // The highest step announced of each badge, the newest last.
  badges?: Record<string, number> | undefined;
};
export const savedSeen = () => parseSeen(read(seenKey));
export function parseSeen(saved: any): Seen {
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
export const saveSeen = (news: Seen) => write(seenKey, { ...savedSeen(), ...news });

export const settingsKey = 'gradient-game.preferences';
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
export const sizeFrom = (value: unknown): Choice | undefined =>
  value === 'any' ? value : sizes.find((size) => size === value || size === value + 'x' + value);

export function preferredSize(): Choice {
  return sizeFrom(read(sizeKey)) ?? '4x4';
}

export function saveSize(size: Choice) {
  write(sizeKey, size);
}

export const saveIntro = () => write(introKey, true);

// The player put the install tip away.
const tipKey = 'gradient-game.tip.v1';
export const showsInstallTip = () => !read(tipKey);
export const hideInstallTip = () => write(tipKey, true);

// Asks the browser not to clear the game when space runs low. Firefox would interrupt the
// player with a question, the others decide on their own.
export function keepStorage() {
  if (!navigator.storage?.persist || /firefox/i.test(navigator.userAgent)) return;
  void navigator.storage.persist().catch(() => {});
}
