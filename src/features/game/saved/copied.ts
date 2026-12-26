import { challengeFromUrl } from './attempts';
import { today } from './clock';

// The place in this game that a copied text leads to, or null. The text may hold more than the
// link. Links to other sites, and those that would open nothing, do not count.
export function linkIn(text: string) {
  for (const [found] of text.matchAll(/https?:\/\/\S+/g)) {
    if (!URL.canParse(found)) continue;
    const url = new URL(found);
    if (url.origin !== location.origin || url.pathname !== location.pathname) continue;
    if (challengeFromUrl(url, today())) return url.pathname + url.search;
  }
  return null;
}
