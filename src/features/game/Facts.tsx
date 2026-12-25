import { dailyOn } from './daily';
import styles from './Game.module.css';
import type { Piece } from './progress';
import { Framed } from './Thumb';

// The color facts of every solved Daily, newest first. Me shows the latest one.
export default function Facts({ pieces, full }: { pieces: readonly Piece[]; full: boolean }) {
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
      {!full && (
        <div className={styles.part}>
          <h3>Color facts</h3>
          {earned.length > 1 && <a href="#me/facts">See all {earned.length}</a>}
        </div>
      )}
      {earned.length ? (
        <ul className={styles.facts}>
          {(full ? earned : earned.slice(0, 1)).map(({ day, puzzle, name, fact }) => (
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
