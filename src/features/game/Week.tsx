import { Snapshot } from './Artwork';
import { weekOf } from './engine/daily';
import { solutionOf } from './engine/puzzleId';
import type { records } from './progress';
import styles from './Game.module.css';

type Summary = ReturnType<typeof records>;

const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options });
const fullDate = format({ weekday: 'long', day: 'numeric', month: 'long' });
const shortDate = format({ day: 'numeric', month: 'long' });
const initial = format({ weekday: 'narrow' });

// The link opens like any shared Daily, so it asks before replacing a saved game.
export function Repair({ summary: { repair } }: { summary: Summary }) {
  if (!repair) return null;
  return (
    <p className={styles.repair}>
      <a href={'?daily=' + repair.day}>
        Solve {shortDate.format(Date.parse(repair.day))} to keep your {repair.restores}-day streak
      </a>
    </p>
  );
}

export default function Week({ summary }: { summary: Summary }) {
  const { today, solved, streak, best } = summary;
  const done = solved.get(today);
  return (
    <section aria-label="Your week">
      <p id="completion" className={styles.completion}>
        {done && 'Completed today'} <small>Streak: {streak}</small>{' '}
        {done && <small>Best: {best[done.id]}/1000</small>}
      </p>
      <ol className={styles.week}>
        {weekOf(today).map((day) => {
          const puzzle = solved.get(day);
          const state = puzzle ? 'solved' : day > today ? 'upcoming' : 'not solved';
          const time = Date.parse(day);
          return (
            <li key={day} data-state={state} aria-current={day === today ? 'date' : undefined}>
              <span className={styles.spoken}>
                {fullDate.format(time)}, {state}
              </span>
              {puzzle ? (
                <>
                  <Snapshot puzzle={puzzle} board={solutionOf(puzzle)} />
                  <b aria-hidden="true">✓</b>
                </>
              ) : (
                <span aria-hidden="true">{initial.format(time)}</span>
              )}
            </li>
          );
        })}
      </ol>
      <Repair summary={summary} />
      <p className={styles.description}>A new gradient arrives at midnight UTC.</p>
    </section>
  );
}
