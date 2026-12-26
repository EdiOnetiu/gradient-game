import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { parsePuzzle } from '../engine/puzzleId';
import { badgesOf, datesOf, partsOf, type Badge, type Part } from '../saved/badgeRules';
import styles from '../Game.module.css';
import { Group } from '../Group';
import Icon from '../Icon';
import { Picture } from './Profile';
import { symbols } from './badgeSymbols';
import { bright } from '../saved/badgeColors';
import { savedSeen } from '../saved/storage';
import { Sheet } from '../Sheet';
import type { Play } from '../useGame';

const number = new Intl.NumberFormat('en-GB');
const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });
type Parts = NonNullable<Badge['parts']>;
const plural = (count: number, unit: string) => (count === 1 ? unit : unit + 's');
const amount = (count: number, unit: string) => number.format(count) + ' ' + plural(count, unit);

const stateOf = ({ step, steps }: Badge) =>
  !step ? 'not earned' : steps.length > 1 ? `step ${step} of ${steps.length}` : 'earned';

const blend = parsePuzzle('v3-5x5-35236fda346627c1c9ffd572-c-0')!.colors.map(
  (color) => `rgb(${color.join(', ')})`,
);

// A tile for each open badge, and a star in the middle for all hidden ones together.
const Masterpiece = ({ parts: { tiles, star }, step }: Pick<Badge, 'step'> & { parts: Parts }) => (
  <span className={styles.masterpiece} data-earned={step > 0} aria-hidden="true">
    {tiles.map((done, i) => (
      <span key={i} style={done ? { background: blend[i < 11 ? i : i + 3] } : undefined} />
    ))}
    <span
      style={
        star ? { background: `linear-gradient(to right, ${blend[11]}, ${blend[13]})` } : undefined
      }
    >
      <Icon name="star" filled={star} />
    </span>
  </span>
);
const finishedIn = ({ tiles }: Parts) => tiles.filter(Boolean).length;

export const Medal = ({ badge }: { badge: Badge }) =>
  badge.parts ? <Masterpiece {...badge} parts={badge.parts} /> : <Blend {...badge} />;

const Blend = ({ id, corners }: Badge) => (
  <span className={styles.medal} data-bright={bright.has(id)}>
    <Picture corners={corners} />
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={symbols[id]} />
    </svg>
  </span>
);

function Tile({ badge, open }: { badge: Badge; open: (badge: Badge) => void }) {
  const { name, step, steps, count, parts } = badge;
  const [first = 1] = steps;
  const far =
    !step &&
    (parts ? `${finishedIn(parts)} of ${parts.tiles.length} finished` : `${count} of ${first}`);
  return (
    <button
      aria-label={[name, stateOf(badge), ...(far ? [far] : [])].join(', ')}
      data-earned={step > 0}
      onClick={() => open(badge)}
    >
      {step || parts ? (
        <Medal badge={badge} />
      ) : (
        <span className={styles.unearned}>
          {far}
          <span style={{ '--far': count / first } as CSSProperties} />
        </span>
      )}
      <span className={styles.label}>{name}</span>
      {parts ? (
        far && <small>{far}</small>
      ) : (
        <span className={styles.steps} aria-hidden="true">
          {steps.map((needed, i) => (
            <span key={needed} data-reached={i < step} />
          ))}
        </span>
      )}
    </button>
  );
}

function Missing({ title, parts }: { title: string; parts: readonly Part[] }) {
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
  const { id, step, steps, rule, unit, count } = badge;
  const { solves, today } = play.after;
  const dates = useMemo(() => datesOf(badge, solves, today), [badge, solves, today]);
  const parts = partsOf(badge, play.after);
  const [notice, setNotice] = useState('');
  const shelf = profile.shelf ?? [];
  const next = steps[step];
  return (
    <>
      <div className={styles.portrait}>
        {(step > 0 || badge.parts) && <Medal badge={badge} />}
        <p>{rule}</p>
      </div>
      {badge.parts ? (
        !step && (
          <p>
            {finishedIn(badge.parts) < badge.parts.tiles.length
              ? `${finishedIn(badge.parts)} of ${badge.parts.tiles.length} finished`
              : 'Something is still hidden.'}
          </p>
        )
      ) : (
        <>
          <p className={styles.far}>
            <span>
              <b>{number.format(count)}</b>{' '}
              {next ? 'of ' + amount(next, unit) : plural(count, unit)}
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
        </>
      )}
      {/* A finished badge may need only some of them. */}
      {next && <Missing title="Still missing" parts={parts.filter(({ done }) => !done)} />}
      <Missing title="You have" parts={parts.filter(({ done }) => done)} />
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
        <Group>
          <div className={styles.rows}>
            <button
              onClick={() => {
                const off = profile.title === id;
                changeProfile({ title: off ? undefined : id });
                setNotice(off ? 'Removed from your name.' : 'It stands below your name now.');
              }}
            >
              <Icon name="person" />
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
              <Icon name="star" />
              {shelf.includes(id) ? 'Take off shelf' : 'Put on shelf'}
            </button>
          </div>
        </Group>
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
  // Says that there is more, never how much.
  const wall = badges.filter(({ secret, step }) => !secret || step);
  const open = (badge: Badge) => {
    setOpened(badge);
    dialog.current?.showModal();
  };
  return (
    <section aria-label="Badges">
      {full ? (
        <p>
          {earned.length ? amount(earned.length, 'badge') + ' earned' : 'They come with playing'}
        </p>
      ) : (
        <div className={styles.part}>
          <h3>Badges</h3>
          <a href="#me/badges">
            See all
            <span className={styles.spoken}> badges</span>
          </a>
        </div>
      )}
      {!full && !shelf.length ? (
        <p className={styles.empty}>They come with playing</p>
      ) : (
        <ul className={styles.badges} data-full={full}>
          {(full ? wall : shelf).map((badge) => (
            <li key={badge.id}>
              <Tile badge={badge} open={open} />
            </li>
          ))}
          {full && wall.length < badges.length && (
            <li className={styles.discover}>
              <span className={styles.unearned} aria-hidden="true">
                ?
              </span>
              <span className={styles.label}>More to discover</span>
            </li>
          )}
        </ul>
      )}
      <Sheet title={opened?.name ?? 'Badge'} dialog={dialog}>
        {opened && <Details key={opened.id} badge={opened} play={play} />}
      </Sheet>
    </section>
  );
}

// Everything a victory brought, up to three with their pictures. Leads to all badges.
export function Earned({ badges }: { badges: readonly Badge[] }) {
  if (!badges.length) return null;
  // Masterpiece has this moment for itself.
  const last = badges.filter(({ parts }) => parts);
  const shown = last.length ? last : badges;
  const more = shown.length - 3;
  return (
    <a href="#me/badges" className={styles.earned}>
      <b>{shown.length > 1 ? 'New badges' : 'New badge'}</b>
      <span>
        {shown.slice(0, 3).map((badge) => (
          <span key={badge.id}>
            <Medal badge={badge} />
            <span className={styles.label}>{badge.name}</span>
            {badge.step > 1 && <small>{stateOf(badge)}</small>}
          </span>
        ))}
      </span>
      {more > 0 && <span>and {more} more</span>}
    </a>
  );
}
