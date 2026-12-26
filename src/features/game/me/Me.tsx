import { useLayoutEffect, useRef, useSyncExternalStore, type RefObject } from 'react';
import Badges from './Badges';
import OopsSection from './Oops';
import Birthday from './Birthday';
import Calendar from './Calendar';
import { SendSide } from './Compare';
import Colors, { ColorsTile } from './Colors';
import Gallery, { Opened } from './Gallery';
import Stats from './Totals';
import styles from '../Game.module.css';
import Icon from '../Icon';
import Mosaic from './Mosaic';
import Profile from './Profile';
import Recap from './Recap';
import Seasons from './Seasons';
import { Pills } from '../Sides';
import Streak from '../Streak';
import type { Play } from '../useGame';

function watchHash(report: () => void) {
  window.addEventListener('hashchange', report);
  return () => window.removeEventListener('hashchange', report);
}

// The address decides what is shown, so the Back button works. #me, #me/days and
// #me/finds are the three parts of this screen, #me/gallery, #me/favorites, #me/calendar, #me/colors,
// #me/seasons, #me/stats and #me/badges show one thing in full, and a puzzle ID at the end opens that
// gradient.
// #me/profile opens the profile, and #classic shows the chapters.
// Anything else is the game.
export const useHash = () => useSyncExternalStore(watchHash, () => location.hash);
export const useScreen = () => /^#(me|classic|compare)(?:\/|$)/.exec(useHash())?.[1] ?? 'game';

const tabs = ['Pictures', 'Days', 'Finds'];
const addresses = ['#me', '#me/days', '#me/finds'];
// The part of Me that leads to a page.
const homes = {
  gallery: 0,
  favorites: 0,
  calendar: 1,
  seasons: 1,
  colors: 2,
  stats: 2,
  badges: 2,
};

// Another part in the same step of the history, which keeps what it remembers.
function replaceHash(address: string) {
  history.replaceState(history.state, '', address);
  dispatchEvent(new HashChangeEvent('hashchange'));
}

// The way out above the title of a page.
export function Back({
  href,
  win = false,
  children,
}: {
  href: string;
  win?: boolean;
  children: string;
}) {
  return (
    <a
      href={href}
      className={styles.back}
      onClick={(e) => {
        // Opened from Me or from this win, going back also finds the place there. After a reload
        // the step may still name a win that is gone.
        if (
          !(history.state === 'part' || (win && history.state?.win)) ||
          e.ctrlKey ||
          e.metaKey ||
          e.shiftKey
        )
          return;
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

// The way back to the game below a page. A win waits there until the player leaves it.
export const BackToGame = ({ phase }: Pick<Play, 'phase'>) => (
  <Back href="#" win={phase === 'won'}>
    {phase === 'won' ? 'Your win' : phase === 'playing' ? 'Your game' : 'Start'}
  </Back>
);

export default function Me({
  heading,
  play,
}: {
  heading: RefObject<HTMLHeadingElement | null>;
  play: Play;
}) {
  const [, address, id] =
    useHash().match(
      /^#me(?:\/(days|finds|gallery|favorites|calendar|colors|seasons|facts|stats|badges))?(?:\/(.*))?$/,
    ) ?? [];
  // The facts are a part of the colors now.
  const part =
    address === 'days' || address === 'finds'
      ? undefined
      : ((address === 'facts' ? 'colors' : address) as keyof typeof homes | undefined);
  const tab = part ? homes[part] : address === 'days' ? 1 : address === 'finds' ? 2 : 0;
  const { gallery, favorites, names } = play.after;
  const marked = gallery.filter(({ puzzle }) => favorites.has(puzzle.id));
  const opened = gallery.find(({ puzzle }) => puzzle.id === id);
  const shown = useRef({ part, tab });
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = { part, tab };
    if (before.part === part) return;
    heading.current?.focus({ preventScroll: true });
    // A page opens at its top. Going back finds the place kept below.
    const { place } = history.state ?? {};
    if (part && !history.state) {
      scrollTo(0, 0);
      // From Help it may open over another part, which is not the one to go back to.
      if (!before.part && before.tab === tab) history.replaceState('part', '');
    } else if (!part && place !== undefined) scrollTo(0, place);
  }, [part, tab, heading]);
  const name = play.profile.name?.trim() || 'Me';
  const title = (
    <h2 ref={heading} tabIndex={-1} dir="auto">
      {part ? part[0]!.toUpperCase() + part.slice(1) : name}
    </h2>
  );
  // In short in its part of Me, or in full on its own page.
  const on = (name: keyof typeof homes) => (part ? part === name : homes[name] === tab);
  return (
    <section
      className={part && styles.page}
      onClickCapture={({ target }) => {
        // Browsers lose the place when the opened part is shorter than this screen.
        if (!part && !id && (target as Element).closest('a'))
          history.replaceState({ ...history.state, place: scrollY }, '');
      }}
    >
      {play.phase === 'won' && (!part || history.state?.win) ? (
        <BackToGame phase="won" />
      ) : (
        part && <Back href={addresses[tab]!}>Me</Back>
      )}
      {part ? (
        title
      ) : (
        <>
          <Profile play={play} edit={id === 'profile'} close={() => replaceHash('#me')}>
            {title}
          </Profile>
          {/* Replaces the address, so Back does not go through the parts. */}
          <Pills
            title="Part of Me"
            labels={tabs}
            chosen={tab}
            choose={(i) => replaceHash(addresses[i]!)}
          />
        </>
      )}
      {!part && tab === 0 && <Mosaic play={play} />}
      {on('gallery') && <Gallery name="Gallery" pieces={gallery} names={names} full={!!part} />}
      {on('favorites') && (
        <Gallery
          name="Favorites"
          pieces={marked}
          names={names}
          full={!!part}
          player={play.profile.name?.trim()}
        />
      )}
      {!part && tab === 0 && <Birthday play={play} />}
      {!part && tab === 1 && <Streak summary={play.after} />}
      {on('calendar') && <Calendar play={play} full={!!part} />}
      {part === 'seasons' && <Seasons play={play} full />}
      {!part && tab === 1 && (
        <>
          <section aria-label="Seasons" className={styles.doors}>
            <Seasons play={play} full={false} />
          </section>
          <Recap solves={play.after.solves} />
        </>
      )}
      {part === 'colors' && <Colors play={play} />}
      {!part && tab === 2 && (
        <section aria-label="Colors" className={styles.doors}>
          <ColorsTile play={play} />
        </section>
      )}
      {on('stats') && <Stats summary={play.after} full={!!part} />}
      {on('badges') && <Badges play={play} full={!!part} />}
      {part && on('badges') && <OopsSection play={play} />}
      {!part && tab === 2 && play.after.solves.length > 0 && <SendSide play={play} />}
      {opened && <Opened key={id} piece={opened} play={play} heading={heading} />}
    </section>
  );
}
