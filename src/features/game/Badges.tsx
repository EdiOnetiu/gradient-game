import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { badgesOf, type Badge } from './badgeRules';
import styles from './Game.module.css';
import { Picture } from './Profile';
import { symbols } from './badgeSymbols';
import { savedSeen } from './progress';
import { Sheet } from './Sheet';
import type { Play } from './useGame';

const nameOf = ({ secret, step, name }: Badge) => (secret && !step ? 'Secret' : name);
const stateOf = ({ step, steps }: Badge) =>
  !step ? 'not earned' : steps.length > 1 ? `step ${step} of ${steps.length}` : 'earned';

const Medal = ({ badge: { id, corners } }: { badge: Badge }) => (
  <span className={styles.medal}>
    <Picture corners={corners} />
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={symbols[id]} />
    </svg>
  </span>
);

function Tile({ badge, open }: { badge: Badge; open: (badge: Badge) => void }) {
  const { step, steps, count, secret } = badge;
  const [first = 1] = steps;
  // Secrets give nothing away.
  const far = !step && !secret && `${count} of ${first}`;
  return (
    <button
      aria-label={[nameOf(badge), stateOf(badge), ...(far ? [far] : [])].join(', ')}
      data-earned={step > 0}
      onClick={() => open(badge)}
    >
      {step ? (
        <Medal badge={badge} />
      ) : (
        <span className={styles.unearned}>
          {far && (
            <>
              {far}
              <span style={{ '--far': count / first } as CSSProperties} />
            </>
          )}
        </span>
      )}
      {nameOf(badge)}
      <span className={styles.steps} aria-hidden="true">
        {steps.map((needed, i) => (
          <span key={needed} data-reached={i < step} />
        ))}
      </span>
    </button>
  );
}

function Details({ badge, play }: { badge: Badge; play: Play }) {
  const { profile, changeProfile } = play;
  const { id, step, steps, secret, rule, count } = badge;
  const [notice, setNotice] = useState('');
  const shelf = profile.shelf ?? [];
  const next = steps[step];
  if (secret && !step) return <p>This one shows itself once you have found it.</p>;
  return (
    <>
      <p>
        {rule}.{steps.length > 1 && ` Steps: ${steps.join(', ')}.`}
      </p>
      <p>
        {step ? (next ? `You are at step ${step} of ${steps.length}.` : 'All done.') : ''}
        {next && ` ${count} of ${next} so far.`}
      </p>
      {step > 0 && (
        <div className={styles.controls}>
          <button
            onClick={() => {
              const off = profile.title === id;
              changeProfile({ title: off ? undefined : id });
              setNotice(off ? 'Removed from your name.' : 'It stands below your name now.');
            }}
          >
            {profile.title === id ? 'Remove as title' : 'Use as title'}
          </button>
          <button
            onClick={() => {
              const off = shelf.includes(id);
              // A fourth badge takes the place of the first.
              const chosen = off ? shelf.filter((one) => one !== id) : [...shelf, id].slice(-3);
              changeProfile({ shelf: chosen });
              setNotice(off ? 'Taken off your shelf.' : 'On your shelf now. It holds three.');
            }}
          >
            {shelf.includes(id) ? 'Take off shelf' : 'Put on shelf'}
          </button>
        </div>
      )}
      <p aria-live="polite">{notice}</p>
    </>
  );
}

// In full every badge. On Me the shelf: up to three chosen ones, or else the newest.
export default function Badges({ play, full }: { play: Play; full: boolean }) {
  const { after, profile } = play;
  const badges = useMemo(() => badgesOf(after), [after]);
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState<Badge | null>(null);
  const earned = badges.filter(({ step }) => step);
  const newest = Object.keys(savedSeen().badges ?? {}).reverse();
  const pick = (ids: readonly string[]) =>
    ids.flatMap((id) => earned.find((badge) => badge.id === id) ?? []);
  const chosen = pick(profile.shelf ?? []);
  const shelf = chosen.length ? chosen : [...new Set([...pick(newest), ...earned])].slice(0, 3);
  const count = `${earned.length} of ${badges.length}`;
  const open = (badge: Badge) => {
    setOpened(badge);
    dialog.current?.showModal();
  };
  return (
    <section aria-label="Badges">
      {full ? (
        <p>{count}</p>
      ) : (
        <div className={styles.part}>
          <h3>Badges</h3>
          <a href="#me/badges">
            See all {badges.length}
            <span className={styles.spoken}> badges</span>
          </a>
        </div>
      )}
      {!full && !shelf.length ? (
        <p className={styles.empty}>They come with playing</p>
      ) : (
        <ul className={styles.badges}>
          {(full ? badges : shelf).map((badge) => (
            <li key={badge.id}>
              <Tile badge={badge} open={open} />
            </li>
          ))}
        </ul>
      )}
      <Sheet title={opened ? nameOf(opened) : 'Badge'} dialog={dialog}>
        {opened && <Details key={opened.id} badge={opened} play={play} />}
      </Sheet>
    </section>
  );
}

// Everything a victory brought, up to three with their pictures. Leads to all badges.
export function Earned({ badges }: { badges: readonly Badge[] }) {
  if (!badges.length) return null;
  const more = badges.length - 3;
  return (
    <a href="#me/badges" className={styles.earned}>
      <b>{badges.length > 1 ? 'New badges' : 'New badge'}</b>
      <span>
        {badges.slice(0, 3).map((badge) => (
          <span key={badge.id}>
            <Medal badge={badge} />
            {badge.name}
            {badge.step > 1 && <small>{stateOf(badge)}</small>}
          </span>
        ))}
      </span>
      {more > 0 && <span>and {more} more</span>}
    </a>
  );
}
