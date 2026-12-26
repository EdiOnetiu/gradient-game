import { isBadge } from './badgeRules';
import { birthdayParts } from '../birthdays';
import { isChapterTitle } from '../levels/levels';
import { sizes, type Choice } from '../engine/generate';
import { looksSouth, moods, type Mood } from '../engine/season';
import { read, write } from './local';
import { rewards } from './rewards';

// What the browser keeps: the keys and the simple values.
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
export const moodKey = 'gradient-game.mood.v1';
// The first gradient was solved or skipped.
export const introKey = 'gradient-game.intro.v1';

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
  gradients?: number[] | undefined;
  // The highest step announced of each badge, the newest last.
  badges?: Record<string, number> | undefined;
  // The Oops badges, by id.
  oops?: string[] | undefined;
};
export const savedSeen = () => parseSeen(read(seenKey));
export function parseSeen(saved: any): Seen {
  const { gradients, badges, oops } = saved ?? {};
  const steps = Object.entries(badges ?? {}).filter(
    (entry): entry is [string, number] =>
      isBadge(entry[0]) && [1, 2, 3].includes(entry[1] as number),
  );
  const known = rewards.map(({ days }) => days);
  return {
    gradients: Array.isArray(gradients) ? known.filter((n) => gradients.includes(n)) : undefined,
    badges: steps.length ? Object.fromEntries(steps) : undefined,
    // Only known ones are shown.
    oops: Array.isArray(oops)
      ? oops.filter((id) => /^[a-z-]{1,40}$/.test(id)).slice(0, 99)
      : undefined,
  };
}
export const saveSeen = (news: Seen) => write(seenKey, { ...savedSeen(), ...news });

// Which seasons apply. The first guess is kept, so that a journey moves nothing.
export const southKey = 'gradient-game.south.v1';
export function isSouth(): boolean {
  const saved = read(southKey);
  return typeof saved === 'boolean' ? saved : looksSouth();
}
export const saveSouth = (south: boolean) => write(southKey, south);

export const settingsKey = 'gradient-game.preferences';
export function preferences() {
  const saved = read(settingsKey);
  const theme: 'light' | 'dark' | 'system' =
    saved?.theme === 'light' || saved?.theme === 'dark' ? saved.theme : 'system';
  const isOn = (name: string) => saved?.[name] === true;
  return { theme, patterns: isOn('patterns'), gapless: isOn('gapless'), reduced: isOn('reduced') };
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

export const moodFrom = (value: unknown): Mood | undefined => moods.find((mood) => mood === value);
export const preferredMood = () => moodFrom(read(moodKey));
export const saveMood = (mood: Mood | undefined) => write(moodKey, mood ?? null);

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
