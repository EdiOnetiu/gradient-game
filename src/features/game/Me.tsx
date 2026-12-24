import { useLayoutEffect, useRef, useSyncExternalStore, type RefObject } from 'react';
import Gallery, { Opened } from './Gallery';
import Profile from './Profile';
import type { Play } from './useGame';

function watchHash(report: () => void) {
  window.addEventListener('hashchange', report);
  return () => window.removeEventListener('hashchange', report);
}

// The address decides what is shown, so the Back button works. #me is this screen, #me/gallery
// and #me/favorites show one part in full, and a puzzle ID at the end opens that gradient.
// #classic shows the chapters.
// Anything else is the game.
const useHash = () => useSyncExternalStore(watchHash, () => location.hash);
export const useScreen = () => /^#(me|classic)(?:\/|$)/.exec(useHash())?.[1] ?? 'game';

export default function Me({
  heading,
  play,
}: {
  heading: RefObject<HTMLHeadingElement | null>;
  play: Play;
}) {
  const [, part, id] = useHash().match(/^#me(?:\/(gallery|favorites))?(?:\/(.*))?$/) ?? [];
  const { gallery, favorites } = play.after;
  const marked = gallery.filter(({ puzzle }) => favorites.has(puzzle.id));
  const opened = gallery.find(({ puzzle }) => puzzle.id === id);
  const shown = useRef(part);
  useLayoutEffect(() => {
    if (shown.current === part) return;
    shown.current = part;
    heading.current?.focus({ preventScroll: true });
  }, [part, heading]);
  const name = play.profile.name?.trim() || 'Me';
  const title = (
    <h2 ref={heading} tabIndex={-1} dir="auto">
      {part === 'gallery' ? 'Gallery' : part ? 'Favorites' : name}
    </h2>
  );
  return (
    <section>
      {part ? title : <Profile play={play}>{title}</Profile>}
      {part !== 'favorites' && <Gallery name="Gallery" pieces={gallery} full={!!part} />}
      {part !== 'gallery' && !!gallery.length && (
        <Gallery name="Favorites" pieces={marked} full={!!part} />
      )}
      {opened && <Opened key={id} piece={opened} play={play} heading={heading} />}
    </section>
  );
}
