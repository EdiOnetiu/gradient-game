import { useMemo, useRef, useState, type CSSProperties } from 'react';
import styles from '../Game.module.css';
import { oopsOf, type Oops } from '../saved/oops';
import { Sheet } from '../Sheet';
import type { Play } from '../useGame';
import { earnedWith } from './Gallery';
import { Picture } from './Profile';

// The small tile fell out of the lower left corner and sits in the wrong place.
const Crooked = ({ corners, symbol, tilt }: Oops) => (
  <span
    className={styles.medal + ' ' + styles.crooked}
    style={{ '--tilt': tilt + 'deg', '--stray': '#' + corners.slice(12, 18) } as CSSProperties}
  >
    <Picture corners={corners} />
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={symbol} />
    </svg>
  </span>
);

// Stands below all badges, and only once there is one.
export default function OopsSection({ play }: { play: Play }) {
  const { profile, after } = play;
  const earned = useMemo(() => oopsOf(after.solves, profile, after.oops), [after, profile]);
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState<Oops | null>(null);
  if (!earned.length) return null;
  return (
    <section aria-label="Oops" className={styles.oops}>
      <h3>Oops</h3>
      <p>Just for fun. These don’t count for Masterpiece.</p>
      <ul className={styles.badges}>
        {earned.map((badge) => (
          <li key={badge.id}>
            <button
              onClick={() => {
                setOpened(badge);
                dialog.current?.showModal();
              }}
            >
              <Crooked {...badge} />
              <span className={styles.label}>{badge.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <Sheet title={opened?.name ?? 'Oops'} dialog={dialog}>
        {opened && (
          <>
            <div className={styles.portrait}>
              <Crooked {...opened} />
              <p>{opened.line}</p>
            </div>
            <p>{opened.rule}</p>
            {opened.solve && <p>{earnedWith(opened.solve, after.names)}</p>}
          </>
        )}
      </Sheet>
    </section>
  );
}

// After a win, like the other new badges.
export function EarnedOops({ badges }: { badges: readonly Oops[] }) {
  if (!badges.length) return null;
  const more = badges.length - 3;
  return (
    <a href="#me/badges" className={styles.earned}>
      <b>{badges.length > 1 ? 'Oops, new badges' : 'Oops, a new badge'}</b>
      <span>
        {badges.slice(0, 3).map((badge) => (
          <span key={badge.id}>
            <Crooked {...badge} />
            <span className={styles.label}>{badge.name}</span>
          </span>
        ))}
      </span>
      {more > 0 && <span>and {more} more</span>}
    </a>
  );
}
