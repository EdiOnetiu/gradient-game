import { useMemo } from 'react';
import {
  boldestOf,
  comebackOf,
  distanceOf,
  duetsOf,
  eyesOf,
  luckyDayOf,
  thenAndNow,
  timeOf,
  warmthOf,
  enough,
  moodOf,
  side,
  startsOf,
  typeOf,
  yearOf,
  type AboutSolve,
} from '../saved/habits';
import type { Artwork } from '../saved/attempts';
import type { Color } from '../engine/gradient';
import styles from '../Game.module.css';
import { Framed, Lines, Mini, Thumb } from '../Thumb';
import Tile from './Tile';

type Props = { solves: readonly AboutSolve[] };
const whole = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat('en-GB', { style: 'percent' });
const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long' });
const css = (color: Color) => 'rgb(' + color.join(',') + ')';

// What each type does, and its face: eyes, brows and mouth.
const types = {
  'Careful Observer': [
    'You look first, then swap',
    'M17 28a6 6 0 1 0 12 0a6 6 0 1 0-12 0M35 28a6 6 0 1 0 12 0a6 6 0 1 0-12 0M29 28h6M23 28h.01M41 28h.01M27 45q5 3 10 0',
  ],
  'Bold Swapper': [
    'You jump right in and let the colors guide you',
    'M23 27v3M36 29h10M17 21l10-3M22 40h20q-3 9-10 9t-10-9z',
  ],
  'Thoughtful Tinkerer': [
    'You try a color, look again and make it better',
    'M23 29v3M41 29v3M17 23h11M36 21q5-6 11-1M25 43q6 4 13-1',
  ],
  'Curious Explorer': [
    'You follow every clue and learn on the way',
    'M23 24v4M41 24v4M18 18q5-4 10-1M36 17q5-3 10 1M24 41h16q-2 8-8 8t-8-8z',
  ],
  'Calm Wanderer': [
    'You stroll through the colors at your own pace',
    'M17 28q5 5 11 0M36 28q5 5 11 0M23 42q9 8 18 0',
  ],
} as const;

function Type({ solves }: Props) {
  const type = useMemo(() => typeOf(solves), [solves]);
  const [text, face] = types[type];
  const { puzzle } = solves.reduce((a, b) => (b.at > a.at ? b : a));
  return (
    <Tile
      wide
      picture={
        <span className={styles.guest}>
          <Thumb puzzle={puzzle} />
          <svg viewBox="0 0 64 64">
            <circle cx="32" cy="32" r="24" />
            <path d={face} />
          </svg>
        </span>
      }
      number={type}
    >
      {text}
    </Tile>
  );
}

const Print = ({ item }: { item: Artwork }) => (
  <span className={styles.round}>
    <Framed puzzle={item.puzzle}>
      <Lines item={item} />
    </Framed>
  </span>
);

function Duets({ solves }: Props) {
  const { sum } = useMemo(() => duetsOf(solves), [solves]);
  return (
    <Tile
      picture={
        <svg viewBox="0 0 64 40" className={styles.duet}>
          <rect x="2" y="12" width="26" height="26" rx="6" />
          <rect x="36" y="12" width="26" height="26" rx="6" />
          <path d="M9 25l4 4 8-8M43 25l4 4 8-8" />
          <path d="M15 8q17-10 34 0" />
        </svg>
      }
      number={whole.format(sum)}
    >
      {sum === 1 ? 'duet swap' : 'duet swaps'}: one swap, two tiles home
    </Tile>
  );
}

function BestRound({ solves }: Props) {
  const { most, round } = useMemo(() => duetsOf(solves), [solves]);
  return (
    <Tile picture={<Print item={round} />} number={most}>
      duet {most === 1 ? 'swap' : 'swaps'} in your best round
    </Tile>
  );
}

function Starts({ solves }: Props) {
  const { glow, place } = useMemo(() => startsOf(solves), [solves]);
  return (
    <Tile
      wide
      picture={
        <svg viewBox={`0 0 ${side} ${side}`} className={styles.glow}>
          {glow.map((strength, i) => (
            <rect
              key={i}
              x={(i % side) + 0.06}
              y={Math.floor(i / side) + 0.06}
              width="0.88"
              height="0.88"
              rx="0.2"
              fillOpacity={0.1 + 0.9 * strength}
            />
          ))}
        </svg>
      }
      number={place}
    >
      where you often start
    </Tile>
  );
}

function Mood({ solves }: Props) {
  const mood = useMemo(() => moodOf(solves, new Date()), [solves]);
  return (
    mood && (
      <Tile
        wide
        picture={
          <span className={styles.mood}>
            <Mini width={5} height={5} colors={mood.colors} />
          </span>
        }
        number={mood.name}
      >
        your color mood in {monthName.format(mood.month)}
      </Tile>
    )
  );
}

function Year({ solves }: Props) {
  const days = useMemo(() => yearOf(solves, new Date()), [solves]);
  return (
    days && (
      <Tile
        wide
        picture={
          <span className={styles.year}>
            {days.map((color, i) => (
              <i key={i} style={{ background: css(color) }} />
            ))}
          </span>
        }
        number={days.length}
      >
        days of color in the last twelve months
      </Tile>
    )
  );
}

function Time({ solves }: Props) {
  const { hours, part } = useMemo(() => timeOf(solves), [solves]);
  return (
    <Tile
      wide
      picture={
        <svg viewBox="-60 -60 120 120" className={styles.dial}>
          {/* Midnight and its moon are at the top, noon and its sun at the bottom. */}
          {hours.map((strength, hour) => (
            <line
              key={hour}
              y1="-30"
              y2={-32 - 23 * strength}
              transform={`rotate(${15 * hour + 7.5})`}
              data-none={!strength}
            />
          ))}
          <path d="M2-20a6 6 0 1 0 5 8a5 5 0 0 1-5-8" />
          <circle cy="13" r="5" />
        </svg>
      }
      number={part}
    >
      your favorite time to play
    </Tile>
  );
}

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function LuckyDay({ solves }: Props) {
  const lucky = useMemo(() => luckyDayOf(solves), [solves]);
  return (
    lucky && (
      <Tile
        wide
        picture={
          <span className={styles.week7}>
            {weekdays.map((name, i) => (
              <span key={name} data-perfect={i === lucky.day}>
                <i style={{ height: 6 + (lucky.means[i] ?? 0) / 20 }} />
                {name[0]}
              </span>
            ))}
          </span>
        }
        number={weekdays[lucky.day]}
      >
        your lucky day, with your best scores
      </Tile>
    )
  );
}

function Boldest({ solves }: Props) {
  const { most, item } = useMemo(() => boldestOf(solves), [solves]);
  return (
    <Tile
      picture={
        <span className={styles.leap}>
          <Print item={item} />
        </span>
      }
      number={most}
    >
      {most === 1 ? 'tile' : 'tiles'} far, your boldest swap
    </Tile>
  );
}

function Comeback({ solves }: Props) {
  const item = useMemo(() => comebackOf(solves), [solves]);
  return (
    <Tile picture={<Print item={item} />} number={whole.format(item.history.length)}>
      {item.history.length === 1 ? 'swap' : 'swaps'} in your most dramatic comeback
    </Tile>
  );
}

function Eyes({ solves }: Props) {
  const eyes = useMemo(() => eyesOf(solves), [solves]);
  return (
    eyes && (
      <Tile
        wide
        picture={
          <span className={styles.drops}>
            <i style={{ background: css(eyes.best.color) }} />
            <i style={{ background: css(eyes.trickiest.color) }} />
          </span>
        }
        number={eyes.best.family}
      >
        is the color you see best. {eyes.trickiest.family} still surprises you.
      </Tile>
    )
  );
}

function Warmth({ solves }: Props) {
  const warm = useMemo(() => warmthOf(solves), [solves]);
  if (warm === null) return null;
  const share = Math.max(warm, 1 - warm);
  return (
    <Tile
      picture={
        <span className={styles.palette}>
          <i className={styles.warm} style={{ flexGrow: warm }} />
          <i className={styles.cool} style={{ flexGrow: 1 - warm }} />
        </span>
      }
      number={percent.format(share)}
    >
      of your colors are {warm >= 0.5 ? 'warm' : 'cool'}
    </Tile>
  );
}

function Distance({ solves }: Props) {
  const squares = useMemo(() => distanceOf(solves), [solves]);
  return (
    <Tile
      picture={
        <svg viewBox="0 0 64 40" className={styles.duet}>
          <rect x="36" y="4" width="24" height="24" rx="6" />
          <path d="M4 35q8-14 14-7t10-8" strokeDasharray="0.1 6" />
        </svg>
      }
      number={whole.format(squares)}
    >
      squares, how far your tiles have traveled
    </Tile>
  );
}

function ThenAndNow({ solves }: Props) {
  const scores = useMemo(() => thenAndNow(solves), [solves]);
  return (
    scores && (
      <Tile
        wide
        picture={
          <span className={styles.columns}>
            {[...scores.then, ...scores.now].map((score, i) => (
              <i key={i} data-perfect={i > 9} style={{ height: Math.max(8, score / 10) + '%' }} />
            ))}
          </span>
        }
        number="Then and now"
      >
        your first ten scores beside your last ten
        <span className={styles.spoken}>
          , {scores.averages[0]} and {scores.averages[1]} on average
        </span>
      </Tile>
    )
  );
}

// To drop a tile, take it out here and delete its function.
const tiles = [
  Type,
  Duets,
  BestRound,
  Starts,
  Mood,
  Time,
  LuckyDay,
  Boldest,
  Comeback,
  Eyes,
  Warmth,
  Distance,
  ThenAndNow,
  Year,
];

export default function About({ solves }: Props) {
  if (solves.length < enough) return null;
  return (
    <>
      <h3>About you</h3>
      <ul className={`${styles.wall} ${styles.about}`}>
        {tiles.map((One, i) => (
          <One key={i} solves={solves} />
        ))}
      </ul>
    </>
  );
}
