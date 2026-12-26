import { useMemo } from 'react';
import { Preview } from './Artwork';
import type { Artwork } from './saved/attempts';
import { friendOf } from './saved/friend';
import styles from './Game.module.css';

// Both fingerprints side by side, if a friend's came with the link. Nobody wins.
export default function Together({
  item: { puzzle, history },
  swaps,
}: {
  item: Artwork;
  swaps: string | undefined;
}) {
  const friend = useMemo(() => friendOf(swaps, puzzle), [swaps, puzzle]);
  if (!friend) return null;
  return (
    <section aria-label="Both fingerprints" className={styles.both}>
      <h3>Two ways to the same picture</h3>
      <figure>
        <Preview item={{ puzzle, history }} />
        <figcaption>You</figcaption>
      </figure>
      <figure>
        <Preview item={{ puzzle, history: friend }} />
        <figcaption>Your friend</figcaption>
      </figure>
    </section>
  );
}
