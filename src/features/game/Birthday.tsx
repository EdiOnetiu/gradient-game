import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { birthdayDate, birthdayName, birthdayParts, birthdayPuzzle, daysIn } from './birthdays';
import { openingOf } from './engine/puzzleId';
import styles from './Game.module.css';
import { cornersOf } from './progress';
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

// The player's own birthday, asked for once. Later it is changed in the profile.
export default function Birthday({ play }: { play: Play }) {
  const { today, gallery } = play.after;
  const own = birthdayParts(play.profile.birthday);
  const link = useRef<HTMLAnchorElement>(null);
  const [chosen, choose] = useState({
    month: Number(today.slice(5, 7)) - 1,
    day: Number(today.slice(8)),
  });
  const { month, day } = own ?? chosen;
  const puzzle = birthdayPuzzle(month, day);
  // Also after a shuffle, which changes only the end of the ID.
  const done = gallery.some((piece) => cornersOf(piece.puzzle.id) === cornersOf(puzzle.id));
  return (
    <section aria-label="Birthday gradient">
      <div className={styles.part}>
        <h3>Birthday gradient</h3>
      </div>
      <div className={styles.birthday}>
        <div>
          <Framed puzzle={puzzle} board={own && done ? undefined : openingOf(puzzle)} />
        </div>
        {own ? (
          <div>
            <p>
              <b>{birthdayName(month, day)}</b>
            </p>
            <p>This gradient is yours, and it is always perfect.</p>
            <a ref={link} href={'?puzzle=' + puzzle.id}>
              {done ? 'Play again' : 'Play your gradient'}
            </a>
          </div>
        ) : (
          <div>
            <p>Every day of the year has a gradient of its own. When is your birthday?</p>
            <DayPicker {...chosen} change={choose} />
            <button
              className={styles.quiet}
              onClick={() => {
                flushSync(() => play.changeProfile({ birthday: birthdayDate(month, day) }));
                // The button is gone.
                link.current?.focus();
              }}
            >
              {birthdayName(month, day)} is my birthday
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
