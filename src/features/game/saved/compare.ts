import { isBirthday } from '../birthdays';
import { badgeIds, badgesOf } from './badgeRules';
import { colorsFound } from './found';
import type { records } from './progress';
import { parseProfile, type Profile } from './storage';
import { chapters, isDone, isFinished } from '../levels/levels';

// What two players see of each other, side by side. The link holds this and nothing else: no
// dates, no birthday, no gradients. It comes behind the #, so no server ever gets it.
export const numberNames = [
  'Days played',
  'Best streak',
  'Gradients solved',
  'Classic levels',
  'Colors found',
  'Best Daily',
] as const;
export type Side = Pick<Profile, 'name' | 'corners' | 'title'> & {
  // In the order of the names above.
  numbers: readonly number[];
  badges: ReadonlySet<string>;
  // How many badges there were in the version of the game that made the link.
  known: number;
};
// Whether a side can tell if it has a badge. A link from before cannot tell for a newer one.
export const knows = ({ known }: Side, id: string) => badgeIds.indexOf(id) < known;

export function sideOf(summary: ReturnType<typeof records>, profile: Profile): Side {
  const { played, longest, solves, best } = summary;
  const badges = new Set(badgesOf(summary).flatMap(({ id, step }) => (step ? [id] : [])));
  const { name, corners, title = '' } = profile;
  // A title from a file may not be earned here.
  const holds =
    badges.has(title) || chapters.some((one) => one.id === title && isFinished(one, best));
  return {
    name: name?.trim() || undefined,
    corners,
    title: holds ? title : undefined,
    numbers: [
      played,
      longest,
      solves.length,
      chapters.flatMap(({ levels }) => levels).filter(isDone(best)).length,
      colorsFound(solves).size,
      Math.max(0, ...solves.filter(({ mode }) => mode === 'Daily').map(({ score }) => score)),
    ],
    badges,
    known: badgeIds.length,
  };
}

const version = '1';
export const comparePrefix = '#compare/';

export function compareLink({ name, corners, title, numbers, badges }: Side) {
  // Anyone can look up the date of a birthday gradient, so it stays out.
  const picture = isBirthday(corners) ? undefined : corners;
  // The place of a badge instead of its name, because the link must not tell a secret one.
  const place = badgeIds.indexOf(title!);
  const known = place < 0 ? title : String(place);
  const kept = Object.entries({ name, corners: picture, title: known }).filter((entry) => entry[1]);
  const params = new URLSearchParams({
    ...Object.fromEntries(kept),
    numbers: numbers.join('.'),
    badges: badgeIds.map((id) => Number(badges.has(id))).join(''),
    // At the end, so a link that lost its last letters does not count.
    v: version,
  });
  return location.origin + location.pathname + comparePrefix + params;
}

// Anyone can write a link, so every value is checked. Null if one is missing or wrong.
export function readSide(hash: string): Side | null {
  if (!hash.startsWith(comparePrefix) || hash.length > 1000) return null;
  const params = new URLSearchParams(hash.slice(comparePrefix.length));
  const get = (key: string) => params.get(key) ?? '';
  // Up to a million, because a later version may have more levels and colors.
  if (get('v') !== version || !/^\d{1,6}(\.\d{1,6}){5}$/.test(get('numbers'))) return null;
  const numbers = get('numbers').split('.').map(Number);
  if (numbers[5]! > 1000 || !/^[01]{1,99}$/.test(get('badges'))) return null;
  // Links from before have the name of a badge.
  const title = badgeIds[Number(get('title') || NaN)] ?? get('title');
  const { name = '', ...profile } = parseProfile({ ...Object.fromEntries(params), title });
  // Badges are only added at the end, so a longer list from a later version still fits.
  const badges = new Set(badgeIds.filter((_, i) => get('badges')[i] === '1'));
  // A name needs something to see.
  const seen = /[\p{L}\p{N}\p{P}\p{S}]/u.test(name);
  return {
    name: seen ? name.trim() : undefined,
    corners: profile.corners,
    title: profile.title,
    numbers,
    badges,
    known: get('badges').length,
  };
}
