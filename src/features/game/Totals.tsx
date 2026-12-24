import { useMemo } from 'react';
import styles from './Game.module.css';
import type { records } from './progress';
import { statsOf } from './stats';

const whole = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat('en-GB', { style: 'percent' });
const days = (count: number) => count + (count === 1 ? ' day' : ' days');

// The main numbers and the score bars. In full also the rest.
export default function Stats({
  summary,
  full,
}: {
  summary: ReturnType<typeof records>;
  full: boolean;
}) {
  const { solves, streak, longest } = summary;
  const stats = useMemo(() => statsOf(solves), [solves]);
  const { solved, scored, scores, perfect, average, withoutHints, favorite, tiles } = stats;
  if (!solved)
    return (
      <section aria-label="Stats">
        {!full && (
          <div className={styles.part}>
            <h3>Stats</h3>
          </div>
        )}
        <p className={styles.empty}>Your numbers begin with your first solve</p>
      </section>
    );
  const most = Math.max(...scores.map(({ count }) => count));
  const rest = [
    ['Current streak', days(streak)],
    ['Longest streak', days(longest)],
    ['Solved without hints', withoutHints === null ? null : percent.format(withoutHints)],
    ['Favorite size', favorite],
    ['Tiles brought home', whole.format(tiles)],
  ].filter(([, value]) => value);
  return (
    <section aria-label="Stats" className={styles.stats}>
      {!full && (
        <div className={styles.part}>
          <h3>Stats</h3>
          <a href="#me/stats">
            More<span className={styles.spoken}> stats</span>
          </a>
        </div>
      )}
      <p className={styles.total}>
        <b>{whole.format(solved)}</b> {solved === 1 ? 'gradient' : 'gradients'} solved
      </p>
      {average !== null && (
        <>
          <div className={styles.pair}>
            <p>
              <b>{whole.format(perfect)}</b> perfect
            </p>
            <p>
              <b>{Math.round(average)}</b> average score
            </p>
          </div>
          <ul aria-label={'Scores of ' + scored + (scored === 1 ? ' solve' : ' solves')}>
            {scores.map(({ label, count }) => (
              <li key={label}>
                <span>{label}</span>
                <span className={styles.score} aria-hidden="true">
                  <span style={{ width: (100 * count) / most + '%' }} />
                </span>
                <span>
                  <span className={styles.spoken}>: </span>
                  {count}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {full && (
        <dl>
          {rest.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
