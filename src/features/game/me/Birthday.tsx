import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { birthdayDate, birthdayName, birthdayParts, birthdayPuzzle, daysIn } from '../birthdays';
import { openingOf } from '../engine/puzzleId';
import styles from '../Game.module.css';
import Icon from '../Icon';
import { cornersOf } from '../saved/storage';
import Select from '../Select';
import { Framed } from '../Thumb';
import type { Play } from '../useGame';

const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' });
const months = Array.from({ length: 12 }, (_, month) => monthName.format(Date.UTC(2024, month)));

type Day = { month: number; day: number };
// Empty until the player chooses.
type DayChoice = { month: number | ''; day: number | '' };
export const noDay: DayChoice = { month: '', day: '' };
export const isDay = (choice: DayChoice): choice is Day => choice.month !== '' && choice.day !== '';

export function DayPicker({
  month,
  day,
  change,
}: DayChoice & { change: (next: DayChoice) => void }) {
  return (
    <div className={styles.picker}>
      <Select
        aria-label="Day"
        value={day}
        onChange={({ target }) => change({ month, day: Number(target.value) })}
      >
        {day === '' && <option value="">Day</option>}
        {Array.from({ length: month === '' ? 31 : daysIn(month) }, (_, i) => (
          <option key={i}>{i + 1}</option>
        ))}
      </Select>
      <Select
        aria-label="Month"
        value={month}
        onChange={({ target }) => {
          const next = Number(target.value);
          change({ month: next, day: day && Math.min(day, daysIn(next)) });
        }}
      >
        {month === '' && <option value="">Month</option>}
        {months.map((name, i) => (
          <option key={name} value={i}>
            {name}
          </option>
        ))}
      </Select>
    </div>
  );
}

// The month and day of a date such as 2026-12-25.
const dayOf = (date: string): Day => ({
  month: Number(date.slice(5, 7)) - 1,
  day: Number(date.slice(8)),
});

// Asks for the birthday. Nothing is kept before the button, which waits for both parts.
export function AskBirthday({
  chosen,
  choose,
  save,
}: {
  chosen: DayChoice;
  choose: (next: DayChoice) => void;
  save: (birthday: string) => void;
}) {
  return (
    <>
      <DayPicker {...chosen} change={choose} />
      <div className={styles.rows}>
        <button
          disabled={!isDay(chosen)}
          onClick={() => isDay(chosen) && save(birthdayDate(chosen.month, chosen.day))}
        >
          <Icon name="calendar" />
          {isDay(chosen) ? birthdayName(chosen.month, chosen.day) : 'This'} is my birthday
        </button>
      </div>
    </>
  );
}

// The player's own birthday, asked for once. Later it is changed in the profile.
export default function Birthday({ play }: { play: Play }) {
  const { today, gallery } = play.after;
  const own = birthdayParts(play.profile.birthday);
  const link = useRef<HTMLAnchorElement>(null);
  const [chosen, choose] = useState(noDay);
  // After it is removed, the question begins empty.
  if (own && chosen !== noDay) choose(noDay);
  // Before a choice, the gradient of today is an example.
  const { month, day } = own ?? (isDay(chosen) ? chosen : dayOf(today));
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
            <AskBirthday
              chosen={chosen}
              choose={choose}
              save={(birthday) => {
                flushSync(() => play.changeProfile({ birthday }));
                // The button is gone.
                link.current?.focus();
              }}
            />
          </div>
        )}
      </div>
    </section>
  );
}
