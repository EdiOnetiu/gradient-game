import { useSyncExternalStore, type RefObject } from 'react';
import styles from './Game.module.css';
import Icon from './Icon';

// The published build hides both screens until they hold something. See the README for a build with them.
export const enabled = import.meta.env.MODE !== 'production';

const links = [
  { hash: '', name: 'Play', icon: 'play' },
  { hash: '#gallery', name: 'Gallery', icon: 'gallery' },
  { hash: '#me', name: 'Me', icon: 'me' },
] as const;

type Screen = (typeof links)[number]['hash'];

function watchHash(report: () => void) {
  window.addEventListener('hashchange', report);
  return () => window.removeEventListener('hashchange', report);
}

// The address decides what is shown, so the Back button works. Anything unknown is the game.
export function useScreen(): Screen {
  const hash = useSyncExternalStore(watchHash, () => location.hash);
  return (enabled && links.find((link) => link.hash === hash)?.hash) || '';
}

export function ScreenLinks({ screen }: { screen: Screen }) {
  if (!enabled) return null;
  return (
    <nav aria-label="Screens">
      {links.map(({ hash, name, icon }) => (
        <a
          key={name}
          href={hash || '#'}
          aria-label={name}
          title={name}
          aria-current={hash === screen ? 'page' : undefined}
        >
          <Icon name={icon} />
        </a>
      ))}
    </nav>
  );
}

export function Placeholder({
  screen,
  heading,
}: {
  screen: Screen;
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  return (
    <section>
      <h2 ref={heading} tabIndex={-1}>
        {links.find(({ hash }) => hash === screen)?.name}
      </h2>
      <p className={styles.description}>Nothing here yet.</p>
    </section>
  );
}
