import { Snapshot } from './Artwork';
import { openingOf, solutionOf } from './engine/puzzleId';
import { openHere } from './me/Gallery';
import styles from './Game.module.css';
import { type records } from './saved/progress';
import { Framed } from './Thumb';

type Summary = ReturnType<typeof records>;

const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long' });

// The same words everywhere. Days only ever grow, so they come first.
export const daysPlayed = ({ played }: Pick<Summary, 'played'>) =>
  `${played} ${played === 1 ? 'day' : 'days'} played`;
export const streakText = ({ streak }: Pick<Summary, 'streak'>) =>
  streak ? streak + '-day streak' : null;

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
        Play “{next.name}”, your gradient for a {next.days}-day streak
      </a>
    </p>
  );
}

// The days played, the streak with its latest days and the special gradients.
export default function Streak({ summary }: { summary: Summary }) {
  const { streak, longest, run, solved, reached, gallery } = summary;
  if (!summary.played && !reached.length) return null;
  const chain = streak ? run.slice(-7) : [];
  return (
    <section aria-label="Your days" className={styles.streak}>
      {summary.played > 0 && <p className={styles.played}>{daysPlayed(summary)}</p>}
      {(streak > 0 || longest > 1) && (
        <p>
          {streak
            ? streakText(summary) + (longest > streak ? `, your longest is ${longest}` : '')
            : `Your longest: ${longest}-day streak`}
        </p>
      )}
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
        <ul className={styles.gallery} onClick={openHere}>
          {reached.map(({ name, puzzle }) => {
            const done = gallery.some((piece) => piece.puzzle.id === puzzle.id);
            return (
              <li key={puzzle.id}>
                <a href={(done ? '#me/days/' : '?puzzle=') + puzzle.id}>
                  <Framed puzzle={puzzle} board={done ? undefined : openingOf(puzzle)} />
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
