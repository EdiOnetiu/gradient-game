import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { badgesOf, datesOf, partsOf, type Badge, type Part } from './badgeRules';
import styles from './Game.module.css';
import { Group } from './Group';
import Icon from './Icon';
import { Picture } from './Profile';
import { symbols } from './badgeSymbols';
import { savedSeen } from './progress';
import { Sheet } from './Sheet';
import type { Play } from './useGame';

const number = new Intl.NumberFormat('en-GB');
const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });
const plural = (count: number, unit: string) => (count === 1 ? unit : unit + 's');
const amount = (count: number, unit: string) => number.format(count) + ' ' + plural(count, unit);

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

function Parts({ title, parts }: { title: string; parts: readonly Part[] }) {
  if (!parts.length) return null;
  return (
    <Group title={title}>
      <ul className={styles.parts}>
        {parts.map(({ name, note, hue, done }) => (
          <li key={name} data-reached={done}>
            {hue !== undefined && (
              <span
                className={styles.hue}
                style={{ '--hue': `oklch(0.7 0.15 ${hue})` } as CSSProperties}
              />
            )}
            {name}
            {note && <small>{note}</small>}
          </li>
        ))}
      </ul>
    </Group>
  );
}

function Details({ badge, play }: { badge: Badge; play: Play }) {
  const { profile, changeProfile } = play;
  const { id, step, steps, secret, rule, unit, count } = badge;
  const { solves, today } = play.after;
  const dates = useMemo(() => datesOf(badge, solves, today), [badge, solves, today]);
  const parts = partsOf(badge, play.after);
  const [notice, setNotice] = useState('');
  const shelf = profile.shelf ?? [];
  const next = steps[step];
  if (secret && !step) return <p>This one shows itself once you have found it.</p>;
  return (
    <>
      <div className={styles.portrait}>
        {step > 0 && <Medal badge={badge} />}
        <p>{rule}</p>
      </div>
      <p className={styles.far}>
        <span>
          <b>{number.format(count)}</b> {next ? 'of ' + amount(next, unit) : plural(count, unit)}
        </span>
        <span>
          {!next
            ? 'All done'
            : number.format(next - count) +
              ' more' +
              (steps.length > 1 ? ' to step ' + (step + 1) : '')}
        </span>
      </p>
      <span className={styles.score} aria-hidden="true">
        <span style={{ width: (next ? (100 * count) / next : 100) + '%' }} />
      </span>
      {/* A finished badge may need only some of them. */}
      {next && <Parts title="Still missing" parts={parts.filter(({ done }) => !done)} />}
      <Parts title="You have" parts={parts.filter(({ done }) => done)} />
      {steps.length > 1 ? (
        <Group title="Steps">
          <ol className={styles.ladder}>
            {steps.map((needed, i) => {
              const at = dates[i];
              return (
                <li key={needed} data-reached={i < step}>
                  <Icon name={i < step ? 'star' : 'lock'} filled={i < step} />
                  {amount(needed, unit)}
                  <span>
                    {i >= step
                      ? number.format(needed - count) + ' more'
                      : at === undefined
                        ? 'Earned'
                        : date.format(at)}
                  </span>
                </li>
              );
            })}
          </ol>
        </Group>
      ) : (
        dates[0] !== undefined && <p>Earned {date.format(dates[0])}</p>
      )}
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
