import { useState } from 'react';
import { dailyOn } from '../daily';
import styles from '../Game.module.css';
import type { Piece } from '../saved/progress';
import { Framed } from '../Thumb';

// The color facts of every solved Daily, newest first. At first only the latest one.
export default function Facts({ pieces }: { pieces: readonly Piece[] }) {
  const [all, setAll] = useState(false);
  const earned = pieces
    .flatMap(({ day, puzzle }) => {
      const daily = day ? dailyOn(day) : null;
      // The list may have changed since.
      return daily?.fact && daily.puzzle.id === puzzle.id
        ? [{ day: day!, puzzle, name: daily.name, fact: daily.fact }]
        : [];
    })
    .sort((a, b) => b.day.localeCompare(a.day));
  return (
    <section aria-label="Color facts">
      <div className={styles.part}>
        <h3>Color facts</h3>
        {earned.length > 1 && (
          <button className={styles.quiet} aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? 'See the latest' : `See all ${earned.length}`}
          </button>
        )}
      </div>
      {earned.length ? (
        <ul className={styles.facts}>
          {(all ? earned : earned.slice(0, 1)).map(({ day, puzzle, name, fact }) => (
            <li key={day}>
              <div>
                <Framed puzzle={puzzle} />
              </div>
              <p>
                <b>{name}</b>
                {fact}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>Solve a Daily to learn one</p>
      )}
    </section>
  );
}
