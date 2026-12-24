import { useSyncExternalStore, type RefObject } from 'react';
import Gallery from './Gallery';
import type { Piece } from './progress';

function watchHash(report: () => void) {
  window.addEventListener('hashchange', report);
  return () => window.removeEventListener('hashchange', report);
}

// The address decides what is shown, so the Back button works. #me is this screen and
// #me/<puzzle ID> opens one gradient on it. Anything else is the game.
const useHash = () => useSyncExternalStore(watchHash, () => location.hash);
export const useMe = () => /^#me(\/|$)/.test(useHash());

export default function Me({
  heading,
  pieces,
}: {
  heading: RefObject<HTMLHeadingElement | null>;
  pieces: readonly Piece[];
}) {
  const open = useHash().slice('#me/'.length);
  return (
    <section>
      <h2 ref={heading} tabIndex={-1}>
        Me
      </h2>
      <Gallery pieces={pieces} open={open} />
    </section>
  );
}
