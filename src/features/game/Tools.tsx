import { useRef, type ReactNode, type RefObject } from 'react';
import Icon from './Icon';
import Install from './Install';
import { Marks } from './Board';
import styles from './Game.module.css';
import { Picture } from './Profile';
import { Sheet } from './Sheet';
import Transfer from './Transfer';
import type { preferences } from './progress';

type Options = ReturnType<typeof preferences>;
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.group}>
      <h3>{title}</h3>
      <div>{children}</div>
    </section>
  );
}

export default function Tools({
  options,
  change,
  offline,
  zen,
  screen,
  corners,
  refresh,
  hasSolves,
  heading,
}: {
  options: Options;
  change: (value: Partial<Options>) => void;
  offline: string;
  zen: boolean;
  screen: string;
  corners: string | undefined;
  refresh: () => void;
  hasSolves: boolean;
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const settings = useRef<HTMLDialogElement>(null);
  const help = useRef<HTMLDialogElement>(null);
  const { theme, patterns, reduced } = options;
  return (
    <>
      <header className={styles.bar}>
        {/* Me has its own heading for the focus. */}
        <h1 ref={screen === 'game' ? heading : undefined} tabIndex={-1} className={styles.title}>
          {screen !== 'game' ? (
            <a href="#" title="Back to the game">
              Gradient Game
            </a>
          ) : (
            'Gradient Game'
          )}
        </h1>
        <a
          href="#me"
          aria-label="Me"
          title="Me"
          aria-current={screen === 'me' ? 'page' : undefined}
        >
          <Picture corners={corners} />
        </a>
        <button
          aria-label="Settings"
          title="Settings"
          onClick={() => settings.current?.showModal()}
        >
          <Icon name="settings" />
        </button>
        <button aria-label="Help" title="Help" onClick={() => help.current?.showModal()}>
          <Icon name="help" />
        </button>
      </header>
      <Sheet title="Settings" dialog={settings}>
        <Group title="You">
          <a href="#me" onClick={() => settings.current?.close()}>
            Name and picture
            <Icon name="forward" />
          </a>
        </Group>
        <Group title="Look">
          <label>
            Theme{' '}
            <span className={styles.select}>
              <select
                value={theme}
                onChange={(e) => change({ theme: e.target.value as Options['theme'] })}
              >
                <option value="system">System</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
              <Icon name="down" />
            </span>
          </label>
          <label>
            Reduce motion
            <input
              type="checkbox"
              role="switch"
              checked={reduced}
              onChange={(e) => change({ reduced: e.target.checked })}
            />
          </label>
        </Group>
        <Group title="Help with colors">
          <label>
            Show tile patterns
            <input
              type="checkbox"
              role="switch"
              checked={patterns}
              onChange={(e) => change({ patterns: e.target.checked })}
            />
          </label>
          <p>Dots count columns from the left. Bars count rows from the top.</p>
          <details>
            <summary>How to read a tile</summary>
            <div className={styles.lesson} aria-hidden="true">
              <Marks dots={2} bars={3} />
              <div>
                {Array.from({ length: 16 }, (_, i) => (
                  <span key={i}>{i === 9 && <Marks dots={2} bars={3} />}</span>
                ))}
              </div>
            </div>
            <p>Two dots and three bars belong in column 2, row 3. Count from the top left.</p>
          </details>
        </Group>
        <Group title="Your progress">
          <Transfer refresh={refresh} />
        </Group>
        <Group title="On this device">
          <p aria-live="polite">{offline || 'Checking offline availability…'}</p>
          <Install hasSolves={hasSolves} />
        </Group>
      </Sheet>
      <Sheet title="How to play" dialog={help}>
        <p>
          Restore a smooth gradient. Tap two tiles or drag one onto another to swap them. Tiles with
          a lock stay in place.
        </p>
        <div
          className={styles.example}
          aria-label="Swap the middle two tiles to put the colors in order"
          role="img"
        >
          {[
            [0, 2, 1, 3],
            [0, 1, 2, 3],
          ].map((row, i) => (
            <div key={i}>
              {i ? 'After' : 'Before'}
              <div>
                {row.map((n) => (
                  <span
                    key={n}
                    style={{ background: ['#35236f', '#69326f', '#a0386d', '#da3466'][n] }}
                  >
                    {n + 1}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p>Swap 3 and 2 to put the middle colors in order.</p>
        <details>
          <summary>Daily, Classic and Zen</summary>
          <dl>
            <dt>Daily</dt>
            <dd>
              One new puzzle for everyone each day at midnight UTC, scored like Classic. On Sundays
              you see only the corners until you start.
            </dd>
            <dt>Classic</dt>
            <dd>
              Solve a level to open the next one. Use fewer swaps to score up to 1,000 points.
            </dd>
            <dt>Zen</dt>
            <dd>
              Play at your own pace without a score or move counter. Any brings a surprise size.
            </dd>
          </dl>
        </details>
        {!zen && (
          <details>
            <summary>How scoring works</summary>
            <p>
              Fewer swaps bring more points, up to 1,000. Each hint costs two extra swaps. Undone
              moves still count.
            </p>
          </details>
        )}
        <details>
          <summary>Keyboard shortcuts</summary>
          <dl>
            <dt>Arrow keys</dt>
            <dd>Move between tiles</dd>
            <dt>Home / End</dt>
            <dd>Reach row edges</dd>
            <dt>Enter / Space</dt>
            <dd>Select a tile</dd>
            <dt>Escape</dt>
            <dd>Cancel or close</dd>
          </dl>
        </details>
        <details>
          <summary>Restart or shuffle?</summary>
          <p>
            Restart repeats the opening. Shuffle draws another puzzle in Zen and shared puzzles.
            Back to start keeps your game.
          </p>
        </details>
      </Sheet>
    </>
  );
}
