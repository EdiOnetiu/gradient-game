import { useMemo, type CSSProperties } from 'react';
import { wheelOf } from '../saved/badgeRules';
import { layoutOf, places, type Place } from '../engine/atlas';
import Facts from './Facts';
import { openHere } from './Gallery';
import { colorsFound } from '../saved/found';
import styles from '../Game.module.css';
import { Group } from '../Group';
import Icon from '../Icon';
import type { Play } from '../useGame';

const together = new Intl.ListFormat('en-GB');
const counted = (count: number) => (count === 1 ? 'color' : 'colors') + ' found';

// The colors of the badge Around the Wheel.
function Wheel({ parts }: { parts: ReturnType<typeof wheelOf> }) {
  const missing = parts.filter(({ done }) => !done).map(({ name }) => name.toLowerCase());
  return (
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
      <p>{missing.length ? 'Still to find: ' + together.format(missing) : 'All twelve colors'}</p>
    </div>
  );
}

// Every place of the map, a hue across: the bright ones, the soft ones and the grays, each with
// light at the top. Not every bright color exists on a screen. Those that do share the height.
const cells = places.map((one) => {
  const { hue, row, bright } = layoutOf(one);
  if (hue === null) return { one, x: 4 * row, y: 12, width: 4, height: 1 };
  if (!bright) return { one, x: hue, y: 11 - row, width: 1, height: 1 };
  const rows = places
    .map(layoutOf)
    .filter((other) => other.bright && other.hue === hue)
    .map((other) => other.row);
  const height = 6 / rows.length;
  return { one, x: hue, y: rows.filter((other) => other > row).length * height, width: 1, height };
});

// Colors not found yet are very pale.
export const ColorMap = ({ found }: { found: { has: (place: Place) => boolean } }) => (
  <svg className={styles.map} viewBox="0 0 24 13" preserveAspectRatio="none" aria-hidden="true">
    {cells.map(({ one, ...cell }) => (
      <rect key={one.place} {...cell} fill={one.color} data-found={found.has(one)} />
    ))}
  </svg>
);

const Swatch = ({ color }: Place) => (
  <span className={styles.swatch} style={{ background: color }} aria-hidden="true" />
);

// One quiet line after a win.
export function Discovered({ colors }: { colors: readonly Place[] }) {
  const [first] = colors;
  if (!first) return null;
  return (
    <a href="#me/colors" className={styles.discovered}>
      <span>
        {colors.map((one) => (
          <Swatch key={one.place} {...one} />
        ))}
      </span>
      {colors.length > 1 ? `${colors.length} new colors` : `New color: ${first.name}`}
    </a>
  );
}

// The small map on Me.
export function ColorsTile({ play }: { play: Play }) {
  const { solves } = play.after;
  const found = useMemo(() => colorsFound(solves), [solves]);
  return (
    <a href="#me/colors">
      <ColorMap found={found} />
      <b>{found.size}</b>
      <span>{counted(found.size)}</span>
    </a>
  );
}

export default function Colors({ play }: { play: Play }) {
  const { solves, gallery } = play.after;
  const found = useMemo(() => colorsFound(solves), [solves]);
  const parts = useMemo(() => wheelOf(solves), [solves]);
  const newest = [...found].reverse();
  const groups = [...parts.map(({ name }) => name), 'Grays'].map((name, i) => ({
    name,
    colors: newest.filter(([place]) => {
      const { hue } = layoutOf(place);
      return hue === null ? i === parts.length : i === Math.floor(hue / 2);
    }),
  }));
  return (
    <>
      <Wheel parts={parts} />
      <section aria-label="Your colors" className={styles.found}>
        <ColorMap found={found} />
        <p>
          <b>{found.size}</b> {counted(found.size)}
        </p>
        {found.size > 0 && (
          <Group>
            {groups.map(
              ({ name, colors }) =>
                colors.length > 0 && (
                  <details key={name}>
                    <summary>
                      {name}
                      <span>{colors.length} found</span>
                      <Icon name="down" />
                    </summary>
                    <ul className={styles.swatches} onClick={openHere}>
                      {colors.map(([place, { puzzle }]) => (
                        <li key={place.place}>
                          <a href={'#me/colors/' + puzzle.id}>
                            <Swatch {...place} />
                            {place.name}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </details>
                ),
            )}
          </Group>
        )}
      </section>
      <Facts pieces={gallery} />
    </>
  );
}
