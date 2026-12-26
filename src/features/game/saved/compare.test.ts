import { expect, test } from 'vitest';
import { badgeIds } from './badgeRules';
import { compareLink, comparePrefix, knows, readSide, type Side } from './compare';
import { linkIn } from './copied';
import { cornersOf } from './storage';
import { birthdayPuzzle } from '../birthdays';
import { chapters } from '../levels/levels';

const side: Side = {
  name: 'Zoë & <b>Mia</b> 👩‍🎨',
  corners: '35236fda346627c1c9ffd572',
  title: 'night-owl',
  numbers: [49, 6, 87, 34, 61, 1000],
  badges: new Set(['masterpiece', 'collector', 'night-owl']),
  known: badgeIds.length,
};
const hashOf = (one: Side) => new URL(compareLink(one)).hash;

test('a link brings the same side back and nothing goes to the server', () => {
  expect(readSide(hashOf(side))).toEqual(side);
  const url = new URL(compareLink(side));
  expect(url.search).toBe('');
  expect(linkIn('Compare with me ' + url.href)).toBe(url.pathname + url.hash);
  const bare = { ...side, name: undefined, corners: undefined, title: undefined };
  expect(readSide(hashOf(bare))).toEqual(bare);
});

test('a link tells no secret badge and no date', () => {
  expect(compareLink(side)).not.toContain('night');
  // Links from before had the name of the badge.
  expect(readSide(hashOf(side).replace(/title=\d+/, 'title=night-owl'))).toEqual(side);
  for (const title of ['masterpiece', chapters[0]!.id, undefined])
    expect(readSide(hashOf({ ...side, title }))?.title).toBe(title);
  const corners = cornersOf(birthdayPuzzle(1, 29).id);
  expect(compareLink({ ...side, corners })).not.toContain(corners);
  expect(readSide(hashOf({ ...side, corners }))).toEqual({ ...side, corners: undefined });
});

// Released links count on the places in this list. New badges go to its end.
test('the badges keep their places', () => {
  expect(badgeIds.slice(0, 33).join(' ')).toBe(
    'masterpiece perfect-match big-picture own-eyes no-second-thoughts corner-reader clean-run day-by-day ' +
      'collector regular full-month mended every-shape time-traveler storyteller quiet-mind ' +
      'pattern-reader around-the-wheel special-day the-long-way old-friend same-time-next-year star-collector grand-tour ' +
      'whole-weekend way-home night-owl so-close full-palette ' +
      'good-company four-seasons early-bird welcome-back',
  );
});

test('wrong values do not come through', () => {
  const change = (key: string, value: string | null) => {
    const params = new URLSearchParams(hashOf(side).slice(comparePrefix.length));
    if (value === null) params.delete(key);
    else params.set(key, value);
    return readSide(comparePrefix + params);
  };
  for (const [key, value] of [
    ['v', '2'],
    ['v', null],
    ['numbers', null],
    ['numbers', '1.2.3.4.5'],
    ['numbers', '1.2.3.4.5.1001'],
    ['numbers', '1.2.3.4.5.-6'],
    ['numbers', '1.2.3.4.5.1e3'],
    ['numbers', '1234567.2.3.4.5.6'],
    ['badges', null],
    ['badges', '012'],
    ['name', 'a'.repeat(1000)],
  ] as const)
    expect(change(key, value), key + value).toBeNull();
  expect(change('corners', 'url(x)')?.corners).toBeUndefined();
  expect(change('title', 'boss')?.title).toBeUndefined();
  expect(change('name', '   ')?.name).toBeUndefined();
  expect(change('name', '\u200b\u2060')?.name).toBeUndefined();
  const { hash } = new URL(compareLink(side));
  for (const lost of [1, 4, 12]) expect(readSide(hash.slice(0, -lost))).toBeNull();
  expect(change('name', 'a'.repeat(30))?.name).toHaveLength(20);
  // A link from before cannot tell for newer badges.
  const before = change('badges', '1'.repeat(29))!;
  expect(knows(before, 'full-palette')).toBe(true);
  expect(knows(before, 'good-company')).toBe(false);
  // A later version may know more badges.
  expect(change('badges', '1'.repeat(40))?.badges.size).toBe(badgeIds.length);
  expect(readSide('#compare/')).toBeNull();
  expect(readSide('#me')).toBeNull();
});
