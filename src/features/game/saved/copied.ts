import { challengeFromUrl } from './attempts';
import { today } from './clock';
import { readSide } from './compare';

// The place in this game that a copied text leads to, or null. The text may hold more than the
// link. Links to other sites, and those that would open nothing, do not count.
export function linkIn(text: string) {
  // Punctuation of the sentence around it is no part of a link.
  for (const [found] of text.matchAll(/https?:\/\/\S*[\w-]/g)) {
    let url;
    try {
      url = new URL(found);
    } catch {
      continue;
    }
    if (url.origin !== location.origin || url.pathname !== location.pathname) continue;
    if (readSide(url.hash)) return url.pathname + url.hash;
    if (challengeFromUrl(url, today())) return url.pathname + url.search;
  }
  return null;
}
