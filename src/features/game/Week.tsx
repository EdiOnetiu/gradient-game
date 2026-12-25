import { Snapshot } from './Artwork';
import { weekOf } from './engine/daily';
import { solutionOf } from './engine/puzzleId';
import type { records } from './saved/progress';
import styles from './Game.module.css';
import { daysPlayed, streakText } from './Streak';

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
        You can still solve {shortDate.format(Date.parse(repair.day))}
      </a>
    </p>
  );
}

// The seven days of this week.
function Days({ summary: { today, solved } }: { summary: Summary }) {
  return (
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
  );
}

// After a Daily: the days played, the streak and its week.
export function Run({ summary }: { summary: Summary }) {
  const streak = streakText(summary);
  return (
    <section aria-label="Your week" className={styles.streak}>
      <p className={styles.played}>{daysPlayed(summary)}</p>
      {streak && <p>{streak}</p>}
      <Days summary={summary} />
      <Repair summary={summary} />
    </section>
  );
}

export default function Week({ summary }: { summary: Summary }) {
  const { today, solved, best } = summary;
  const done = solved.get(today);
  return (
    <section aria-label="Your week">
      <p id="completion" className={styles.completion}>
        {done && (
          <>
            Completed today
            <br />
          </>
        )}
        <small>
          {[daysPlayed(summary), streakText(summary), done && `Best: ${best[done.id]}`]
            .filter(Boolean)
            .join(' · ')}
        </small>
      </p>
      <Days summary={summary} />
      <Repair summary={summary} />
    </section>
  );
}
