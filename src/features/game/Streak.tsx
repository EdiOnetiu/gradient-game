import { useEffect, useState } from 'react';
import { Snapshot } from './Artwork';
import { openingOf, solutionOf } from './engine/puzzleId';
import styles from './Game.module.css';
import { saveSeen, savedSeen, type records } from './progress';
import { Thumb } from './Thumb';

type Summary = ReturnType<typeof records>;

const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long' });

function LongestOnce({ end, longest }: { end: string; longest: number }) {
  const [show] = useState(() => savedSeen().ended !== end);
  useEffect(() => void saveSeen({ ended: end }), [end]);
  return show && <p>Your longest streak so far: {longest} days</p>;
}

// After a streak has ended for good, its record shows once. Then the card stays quiet.
export function Ended({ summary: { streak, repair, run, longest } }: { summary: Summary }) {
  const end = run.at(-1)?.day;
  if (streak || repair || !end || longest < 2) return null;
  return <LongestOnce key={end} end={end} longest={longest} />;
}

// Offers a special gradient until it is started. Me keeps it.
export function Offer({ summary, started }: { summary: Summary; started: string | undefined }) {
  const { reached, gallery } = summary;
  const next = reached.find(
    ({ puzzle: { id } }) => id !== started && !gallery.some(({ puzzle }) => puzzle.id === id),
  );
  if (!next) return null;
  return (
    <p className={styles.repair}>
      <a href={'?puzzle=' + next.puzzle.id}>
        Play “{next.name}”, your gradient for {next.days} days in a row
      </a>
    </p>
  );
}

// The number, its latest days and the special gradients.
export default function Streak({ summary }: { summary: Summary }) {
  const { streak, longest, run, solved, reached, gallery } = summary;
  if (!streak && !reached.length) return null;
  const chain = streak ? run.slice(-7) : [];
  return (
    <section aria-label="Streak" className={styles.streak}>
      <p>{streak ? `${streak}-day streak` : `Longest streak: ${longest} days`}</p>
      {chain.length > 0 && (
        <ol className={styles.week}>
          {chain.map(({ day, repaired }) => {
            const puzzle = solved.get(day)!;
            return (
              <li key={day} data-state="solved">
                <span className={styles.spoken}>
                  {date.format(Date.parse(day))}
                  {repaired && ', solved later'}
                </span>
                <Snapshot puzzle={puzzle} board={solutionOf(puzzle)} />
                {repaired && <b aria-hidden="true">+</b>}
              </li>
            );
          })}
        </ol>
      )}
      {chain.some(({ repaired }) => repaired) && (
        <p className={styles.description}>+ Solved later and kept the streak</p>
      )}
      {reached.length > 0 && (
        <ul className={styles.gallery}>
          {reached.map(({ name, puzzle }) => {
            const done = gallery.some((piece) => piece.puzzle.id === puzzle.id);
            return (
              <li key={puzzle.id}>
                <a href={(done ? '#me/' : '?puzzle=') + puzzle.id}>
                  <Thumb puzzle={puzzle} board={done ? undefined : openingOf(puzzle)} />
                  {name}
                  {!done && <span className={styles.spoken}>, not solved</span>}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
