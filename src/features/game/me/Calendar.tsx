import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { firstDay } from '../daily';
import { addDays, weeksOf } from '../engine/daily';
import { openHere } from './Gallery';
import styles from '../Game.module.css';
import Icon from '../Icon';
import type { Play } from '../useGame';
import { Thumb } from '../Thumb';

const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options });
const monthName = format({ month: 'long', year: 'numeric' });
const fullDate = format({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const weekday = format({ weekday: 'long' });

const steps: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

// Every Daily since the first one. Solved days open their gradient, the others the puzzle.
export default function Calendar({ play, full }: { play: Play; full: boolean }) {
  const { today, solved } = play.after;
  // The day that Tab reaches. Its month is shown.
  const [day, setDay] = useState(today < firstDay ? firstDay : today);
  const moved = useRef(false);
  const current = useRef<HTMLAnchorElement>(null);
  useLayoutEffect(() => {
    if (moved.current) current.current?.focus();
    moved.current = false;
  }, [day]);

  const month = day.slice(0, 7);
  const weeks = weeksOf(month);
  const days = weeks.flat();
  const limit = (next: string) => (next > today ? today : next < firstDay ? firstDay : next);
  const before = addDays(month + '-01', -1);
  const after = addDays(days.filter((one) => one.startsWith(month)).at(-1)!, 1);

  function onKeyDown(event: KeyboardEvent) {
    const column = days.indexOf(day) % 7;
    const step =
      event.key === 'Home' ? -column : event.key === 'End' ? 6 - column : steps[event.key];
    // With Alt the arrow keys belong to the browser.
    const modified = event.altKey || event.ctrlKey || event.metaKey;
    if (step === undefined || modified || today < firstDay) return;
    event.preventDefault();
    const next = limit(addDays(day, step));
    moved.current = next !== day;
    setDay(next);
  }

  const turn = (label: string, next: string, off: boolean) => (
    <button aria-label={label} aria-disabled={off} onClick={() => !off && setDay(limit(next))}>
      <Icon name={label === 'Previous month' ? 'back' : 'forward'} />
    </button>
  );

  return (
    <section aria-label="Calendar" className={styles.calendar}>
      <div className={styles.part}>
        <h3 id="month" aria-live="polite">
          {monthName.format(Date.parse(day))}
        </h3>
        {full ? (
          <div>
            {turn('Previous month', before.slice(0, 7) + '-01', before < firstDay)}
            {turn('Next month', after, after > today)}
          </div>
        ) : (
          <a href="#me/calendar">Older days</a>
        )}
      </div>
      <table role="grid" aria-labelledby="month" onKeyDown={onKeyDown}>
        <thead>
          <tr>
            {weeks[0]!.map((one) => {
              const name = weekday.format(Date.parse(one));
              return (
                <th key={one} scope="col" abbr={name}>
                  <span aria-hidden="true">{name.slice(0, 2)}</span>
                  <span className={styles.spoken}>{name}</span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((one) => {
                const number = Number(one.slice(8));
                if (!one.startsWith(month)) return <td key={one} />;
                if (one > today || one < firstDay) return <td key={one}>{number}</td>;
                const puzzle = solved.get(one);
                return (
                  <td key={one} aria-current={one === today ? 'date' : undefined}>
                    <a
                      ref={one === day ? current : undefined}
                      tabIndex={one === day ? 0 : -1}
                      href={
                        puzzle
                          ? `#me/${full ? 'calendar' : 'days'}/${puzzle.id}`
                          : // Another game may be on screen.
                            one === today && play.dailyDay === today
                            ? '#'
                            : '?daily=' + one
                      }
                      aria-label={
                        fullDate.format(Date.parse(one)) + (puzzle ? ', solved' : ', not solved')
                      }
                      onFocus={() => setDay(one)}
                      onClick={(event) => {
                        if (puzzle) openHere(event);
                        // Safari does not focus a clicked link.
                        else event.currentTarget.focus();
                      }}
                    >
                      {puzzle && <Thumb puzzle={puzzle} />}
                      <span>{number}</span>
                    </a>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
