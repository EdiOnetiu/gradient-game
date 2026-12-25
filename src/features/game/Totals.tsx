import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { wheelOf } from './badgeRules';
import styles from './Game.module.css';
import Icon from './Icon';
import type { records } from './progress';
import { statsOf } from './stats';
import { Mini } from './Thumb';

const whole = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat('en-GB', { style: 'percent' });
const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long' });

// A small picture, a large number and what it counts.
function Tile({
  picture,
  number,
  children,
}: {
  picture: ReactNode;
  number: ReactNode;
  children: ReactNode;
}) {
  return (
    <li>
      <span className={styles.drawing} aria-hidden="true">
        {picture}
      </span>
      <b>{number}</b> {children}
    </li>
  );
}

const Chain = ({ days }: { days: number }) => (
  <span className={styles.chain}>
    {Array.from({ length: Math.min(days, 7) }, (_, i) => (
      <i key={i} />
    ))}
  </span>
);

const together = new Intl.ListFormat('en-GB');

// The colors of the badge Around the Wheel.
function Wheel({ solves }: { solves: ReturnType<typeof records>['solves'] }) {
  const parts = useMemo(() => wheelOf(solves), [solves]);
  const missing = parts.filter(({ done }) => !done).map(({ name }) => name.toLowerCase());
  return (
    <>
      <h3>Your colors</h3>
      <div className={styles.wide}>
        <div className={styles.wheel}>
          <svg viewBox="0 0 100 100" aria-hidden="true">
            {parts.map(({ hue, done }, i) => (
              <circle
                key={hue}
                cx="50"
                cy="50"
                r="42"
                pathLength="12"
                strokeDasharray="0.92 11.08"
                transform={`rotate(${30 * i - 90} 50 50)`}
                data-reached={done}
                style={{ '--hue': `oklch(0.7 0.15 ${hue})` } as CSSProperties}
              />
            ))}
          </svg>
          <p>
            <b>{parts.length - missing.length}</b> of {parts.length}
            <span className={styles.spoken}> colors</span>
          </p>
        </div>
        <p>{missing.length ? 'Still pale: ' + together.format(missing) : 'All twelve colors'}</p>
      </div>
    </>
  );
}

function Bars({ rows }: { rows: { label: string; count: number }[] }) {
  const most = Math.max(1, ...rows.map(({ count }) => count));
  return rows.map(({ label, count }) => (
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
  ));
}

// A wall of tiles. On Me the first four, in full all of them.
export default function Stats({
  summary,
  full,
}: {
  summary: ReturnType<typeof records>;
  full: boolean;
}) {
  const { solves, streak, longest } = summary;
  // One clock for the counts and the names of the months.
  const [stats, at] = useMemo(() => {
    const now = new Date();
    return [statsOf(solves, now), now];
  }, [solves]);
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
  const board = (size: string, colors?: typeof stats.largest.colors) => {
    const [width = 4, height = 4] = size.split('×').map(Number);
    return <Mini width={width} height={height} colors={colors} />;
  };
  const gradients = (
    <Tile
      picture={
        <span className={styles.dots}>
          {stats.latest.map((color, i) => (
            <i key={i} style={{ background: 'rgb(' + color.join(',') + ')' }} />
          ))}
        </span>
      }
      number={whole.format(solved)}
    >
      {solved === 1 ? 'gradient' : 'gradients'} solved
    </Tile>
  );
  const current = (
    <Tile picture={<Chain days={streak} />} number={streak}>
      {streak === 1 ? 'day' : 'days'} in a row now
    </Tile>
  );
  const flawless = (
    <Tile
      picture={
        <span className={styles.columns}>
          {stats.recent.map((score, i) => (
            <i
              key={i}
              data-perfect={score === 1000}
              style={{ height: Math.max(8, score / 10) + '%' }}
            />
          ))}
        </span>
      }
      number={whole.format(perfect)}
    >
      perfect
    </Tile>
  );
  const eyes = withoutHints !== null && (
    <Tile
      picture={<span className={styles.ring} style={{ '--far': withoutHints } as CSSProperties} />}
      number={percent.format(withoutHints)}
    >
      solved without hints
    </Tile>
  );
  if (!full)
    return (
      <section aria-label="Stats" className={styles.stats}>
        <div className={styles.part}>
          <h3>Stats</h3>
          <a href="#me/stats">
            See all<span className={styles.spoken}> stats</span>
          </a>
        </div>
        <ul className={styles.wall}>
          {gradients}
          {current}
          {scored > 0 && flawless}
          {eyes}
        </ul>
      </section>
    );
  const [now, before] = stats.months;
  return (
    <section aria-label="Stats" className={styles.stats}>
      <h3>What you have done</h3>
      <ul className={styles.wall}>
        {gradients}
        <Tile picture={<Icon name="home" />} number={whole.format(tiles)}>
          {tiles === 1 ? 'tile' : 'tiles'} brought home
        </Tile>
        <Tile picture={board(stats.largest.size, stats.largest.colors)} number={stats.largest.size}>
          largest board
        </Tile>
        <Tile picture={board(favorite!)} number={favorite}>
          favorite size
        </Tile>
        <Tile
          picture={
            <span className={styles.palette}>
              {stats.families.map(({ family, count, color }) => (
                <i
                  key={family}
                  style={{ flexGrow: count, background: 'rgb(' + color.join(',') + ')' }}
                />
              ))}
            </span>
          }
          number={stats.families[0]?.family ?? 'Gray'}
        >
          most solved color
        </Tile>
        <Tile picture={<Icon name="calendar" />} number={whole.format(stats.days)}>
          {stats.days === 1 ? 'day' : 'days'} played
        </Tile>
      </ul>
      <Wheel solves={solves} />
      <h3>Days in a row</h3>
      <ul className={styles.wall}>
        {current}
        <Tile picture={<Chain days={longest} />} number={longest}>
          {longest === 1 ? 'day' : 'days'}, your longest
        </Tile>
      </ul>
      {average !== null && (
        <>
          <h3>Your scores</h3>
          <ul className={styles.wall}>
            {flawless}
            {eyes}
          </ul>
          <div className={styles.wide}>
            <p>
              <b>{Math.round(average)}</b> average score
            </p>
            <ul aria-label={'Scores of ' + scored + (scored === 1 ? ' solve' : ' solves')}>
              <Bars rows={scores} />
            </ul>
          </div>
        </>
      )}
      <h3>This month and the last</h3>
      <div className={styles.wide}>
        <ul aria-label="Gradients solved">
          <Bars
            rows={[
              { label: monthName.format(at), count: now },
              {
                label: monthName.format(new Date(at.getFullYear(), at.getMonth() - 1, 1)),
                count: before,
              },
            ]}
          />
        </ul>
      </div>
    </section>
  );
}
