import { useState } from 'react';
import { birthdayName, birthdayOf, birthdayPuzzle, daysIn } from './birthdays';
import { openingOf } from './engine/puzzleId';
import styles from './Game.module.css';
import { Framed } from './Thumb';
import type { Play } from './useGame';

const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' });
const months = Array.from({ length: 12 }, (_, month) => monthName.format(Date.UTC(2024, month)));

// Any date has a gradient of its own. The choice is not kept.
export default function Birthday({ play }: { play: Play }) {
  const { today, gallery } = play.after;
  const [month, setMonth] = useState(Number(today.slice(5, 7)) - 1);
  const [chosen, setDay] = useState(Number(today.slice(8)));
  const day = Math.min(chosen, daysIn(month));
  const puzzle = birthdayPuzzle(month, day);
  const done = gallery.some((piece) => birthdayOf(piece.puzzle.id) === birthdayOf(puzzle.id));
  return (
    <section aria-label="Birthday gradient">
      <div className={styles.part}>
        <h3>Birthday gradient</h3>
      </div>
      <div className={styles.birthday}>
        <div>
          <Framed puzzle={puzzle} board={done ? undefined : openingOf(puzzle)} />
        </div>
        <div>
          <p>Every day of the year has a gradient of its own. Whose birthday is it?</p>
          <div>
            <select
              aria-label="Day"
              value={day}
              onChange={({ target }) => setDay(Number(target.value))}
            >
              {Array.from({ length: daysIn(month) }, (_, i) => (
                <option key={i}>{i + 1}</option>
              ))}
            </select>
            <select
              aria-label="Month"
              value={month}
              onChange={({ target }) => setMonth(Number(target.value))}
            >
              {months.map((name, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <a href={'?puzzle=' + puzzle.id}>
            {done ? 'Play again' : 'Play'} {birthdayName(month, day)}
          </a>
        </div>
      </div>
    </section>
  );
}
