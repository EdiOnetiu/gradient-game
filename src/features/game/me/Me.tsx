import { useLayoutEffect, useRef, useSyncExternalStore, type RefObject } from 'react';
import Badges from './Badges';
import Birthday from './Birthday';
import Calendar from './Calendar';
import Colors, { ColorsTile } from './Colors';
import Gallery, { Opened } from './Gallery';
import Stats from './Totals';
import styles from '../Game.module.css';
import Icon from '../Icon';
import Mosaic from './Mosaic';
import Profile from './Profile';
import Recap from './Recap';
import Seasons from './Seasons';
import type { Play } from '../useGame';

function watchHash(report: () => void) {
  window.addEventListener('hashchange', report);
  return () => window.removeEventListener('hashchange', report);
}

// The address decides what is shown, so the Back button works. #me is this screen, #me/gallery,
// #me/favorites, #me/calendar, #me/colors, #me/seasons, #me/stats and #me/badges show one part in full, and a
// puzzle ID at the end opens that gradient.
// #me/profile opens the profile, and #classic shows the chapters.
// Anything else is the game.
const useHash = () => useSyncExternalStore(watchHash, () => location.hash);
export const useScreen = () => /^#(me|classic)(?:\/|$)/.exec(useHash())?.[1] ?? 'game';

// The way out above the title of a page.
export function Back({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      className={styles.back}
      onClick={(e) => {
        // Opened from Me, going back also finds the place there.
        if (history.state !== 'part' || e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        history.back();
      }}
    >
      <Icon name="back" />
      <span className={styles.spoken}>Back to </span>
      {children}
    </a>
  );
}

export default function Me({
  heading,
  play,
}: {
  heading: RefObject<HTMLHeadingElement | null>;
  play: Play;
}) {
  const [, address, id] =
    useHash().match(
      /^#me(?:\/(gallery|favorites|calendar|colors|seasons|facts|stats|badges))?(?:\/(.*))?$/,
    ) ?? [];
  // The facts are a part of the colors now.
  const part = address === 'facts' ? 'colors' : address;
  const { gallery, favorites, names } = play.after;
  const marked = gallery.filter(({ puzzle }) => favorites.has(puzzle.id));
  const opened = gallery.find(({ puzzle }) => puzzle.id === id);
  const shown = useRef(part);
  useLayoutEffect(() => {
    if (shown.current === part) return;
    shown.current = part;
    heading.current?.focus({ preventScroll: true });
    // A new part opens at its top. Going back finds the place kept below.
    const { place } = history.state ?? {};
    if (part && !history.state) {
      scrollTo(0, 0);
      history.replaceState('part', '');
    } else if (!part && place !== undefined) scrollTo(0, place);
  }, [part, heading]);
  const name = play.profile.name?.trim() || 'Me';
  const title = (
    <h2 ref={heading} tabIndex={-1} dir="auto">
      {part ? part[0]!.toUpperCase() + part.slice(1) : name}
    </h2>
  );
  return (
    <section
      className={part && styles.page}
      onClickCapture={({ target }) => {
        // Browsers lose the place when the opened part is shorter than this screen.
        if (!part && !id && (target as Element).closest('a'))
          history.replaceState({ place: scrollY }, '');
      }}
    >
      {part && <Back href="#me">Me</Back>}
      {part ? (
        title
      ) : (
        <Profile play={play} edit={id === 'profile'}>
          {title}
        </Profile>
      )}
      {!part && <Mosaic play={play} />}
      {(!part || part === 'gallery') && (
        <Gallery name="Gallery" pieces={gallery} names={names} full={!!part} />
      )}
      {(!part || part === 'favorites') && (
        <Gallery
          name="Favorites"
          pieces={marked}
          names={names}
          full={!!part}
          player={play.profile.name?.trim()}
        />
      )}
      {(!part || part === 'calendar') && <Calendar play={play} full={!!part} />}
      {!part && (
        <section aria-label="Colors and seasons" className={styles.doors}>
          <ColorsTile play={play} />
          <Seasons play={play} full={false} />
        </section>
      )}
      {part === 'colors' && <Colors play={play} />}
      {part === 'seasons' && <Seasons play={play} full />}
      {(!part || part === 'stats') && <Stats summary={play.after} full={!!part} />}
      {(!part || part === 'badges') && <Badges play={play} full={!!part} />}
      {!part && <Birthday play={play} />}
      {!part && <Recap solves={play.after.solves} />}
      {opened && <Opened key={id} piece={opened} play={play} heading={heading} />}
    </section>
  );
}
