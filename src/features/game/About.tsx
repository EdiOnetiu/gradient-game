import { useMemo } from 'react';
import {
  doublesOf,
  enough,
  moodOf,
  side,
  startsOf,
  typeOf,
  yearOf,
  type AboutSolve,
} from './habits';
import type { Color } from './engine/gradient';
import styles from './Game.module.css';
import { Framed, Lines, Mini, Thumb } from './Thumb';
import Tile from './Tile';

type Props = { solves: readonly AboutSolve[] };
const whole = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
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
        <span className={styles.portrait}>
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

function Doubles({ solves }: Props) {
  const { sum } = useMemo(() => doublesOf(solves), [solves]);
  return (
    <Tile
      picture={
        <svg viewBox="0 0 64 40" className={styles.double}>
          <rect x="2" y="12" width="26" height="26" rx="6" />
          <rect x="36" y="12" width="26" height="26" rx="6" />
          <path d="M9 25l4 4 8-8M43 25l4 4 8-8" />
          <path d="M15 8q17-10 34 0" />
        </svg>
      }
      number={whole.format(sum)}
    >
      double fixes: one swap, both tiles in place
    </Tile>
  );
}

function BestRound({ solves }: Props) {
  const { most, round } = useMemo(() => doublesOf(solves), [solves]);
  return (
    <Tile
      picture={
        <span className={styles.round}>
          <Framed puzzle={round.puzzle}>
            <Lines item={round} />
          </Framed>
        </span>
      }
      number={most}
    >
      double {most === 1 ? 'fix' : 'fixes'} in your best round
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

// To drop a tile, take it out here and delete its function.
const tiles = [Type, Doubles, BestRound, Starts, Mood, Year];

export default function About({ solves }: Props) {
  if (solves.length < enough) return null;
  return (
    <>
      <h3>About you</h3>
      <ul className={styles.wall}>
        {tiles.map((One, i) => (
          <One key={i} solves={solves} />
        ))}
      </ul>
    </>
  );
}
