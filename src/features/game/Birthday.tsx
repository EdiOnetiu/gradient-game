import { useState } from 'react';
import { birthdayName, birthdayOf, birthdayPuzzle, daysIn } from './birthdays';
import { openingOf } from './engine/puzzleId';
import styles from './Game.module.css';
import Select from './Select';
import { Framed } from './Thumb';
import type { Play } from './useGame';

const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' });
const months = Array.from({ length: 12 }, (_, month) => monthName.format(Date.UTC(2024, month)));

type Day = { month: number; day: number };
export function DayPicker({ month, day, change }: Day & { change: (next: Day) => void }) {
  return (
    <div className={styles.picker}>
      <Select
        aria-label="Day"
        value={day}
        onChange={({ target }) => change({ month, day: Number(target.value) })}
      >
        {Array.from({ length: daysIn(month) }, (_, i) => (
          <option key={i}>{i + 1}</option>
        ))}
      </Select>
      <Select
        aria-label="Month"
        value={month}
        onChange={({ target }) => {
          const next = Number(target.value);
          change({ month: next, day: Math.min(day, daysIn(next)) });
        }}
      >
        {months.map((name, i) => (
          <option key={name} value={i}>
            {name}
          </option>
        ))}
      </Select>
    </div>
  );
}

// Any date has a gradient of its own. The choice is not kept.
export default function Birthday({ play }: { play: Play }) {
  const { today, gallery } = play.after;
  const [{ month, day }, setDate] = useState({
    month: Number(today.slice(5, 7)) - 1,
    day: Number(today.slice(8)),
  });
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
          <DayPicker month={month} day={day} change={setDate} />
          <a href={'?puzzle=' + puzzle.id}>
            {done ? 'Play again' : 'Play'} {birthdayName(month, day)}
          </a>
        </div>
      </div>
    </section>
  );
}
