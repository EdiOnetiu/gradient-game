import { expect, test } from 'vitest';
import { linkIn } from './copied';

const here = location.origin + location.pathname;
const link = here + '?puzzle=v3-4x6-1f3f9a8a5ae018b0c8becfff-c-107';

test('finds the link of this game in a copied text', () => {
  const inside = link.slice(location.origin.length);
  expect(linkIn(link)).toBe(inside);
  // A field for one line drops the line break before the link.
  expect(linkIn(`  Can you restore this gradient? Undos: 0${link}\n`)).toBe(inside);
  expect(linkIn(link + '&swaps=ab')).toBe(inside + '&swaps=ab');
  for (const [before, after] of [
    ['Play ', '.'],
    ['(', ')'],
    ['“', '”, then tell me!'],
    ['<', '>'],
  ] as const) {
    expect(linkIn(before + link + after)).toBe(inside);
    expect(linkIn(before + link + '&swaps=ab' + after)).toBe(inside + '&swaps=ab');
  }
});

test('opens nothing else', () => {
  for (const text of [
    '',
    'hello',
    'https://',
    here,
    here + '?puzzle=v3-4x6-broken',
    here + '?daily=2999-01-01',
    link.replace(location.host, 'example.com'),
    link.replace(location.host, location.host + '@example.com'),
    link.replace('?', 'other/?'),
    'javascript:alert(1)//' + link.replace('http', 'x'),
  ])
    expect(linkIn(text)).toBeNull();
});
