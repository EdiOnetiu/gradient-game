import { useSyncExternalStore, type RefObject } from 'react';
import styles from './Game.module.css';

// The published build hides Me until it holds something. See the README for a build with it.
export const hasMe = import.meta.env.MODE !== 'production';

function watchHash(report: () => void) {
  window.addEventListener('hashchange', report);
  return () => window.removeEventListener('hashchange', report);
}

// The address decides what is shown, so the Back button works. Anything but #me is the game.
export function useMe() {
  const hash = useSyncExternalStore(watchHash, () => location.hash);
  return hasMe && hash === '#me';
}

export default function Me({ heading }: { heading: RefObject<HTMLHeadingElement | null> }) {
  return (
    <section>
      <h2 ref={heading} tabIndex={-1}>
        Me
      </h2>
      <h3>Gallery</h3>
      <p className={styles.description}>Nothing here yet.</p>
    </section>
  );
}
