import { flushSync } from 'react-dom';
import { useRef, type RefObject } from 'react';
import Icon from './Icon';
import Install from './Install';
import { Marks } from './Board';
import styles from './Game.module.css';
import { Fold, Group } from './Group';
import { Picture } from './Profile';
import Select from './Select';
import { Sheet } from './Sheet';
import Transfer from './Transfer';
import type { preferences } from './storage';

type Options = ReturnType<typeof preferences>;
// Animations allowed again would replay, such as the open sheet sliding in.
function endAnimations() {
  // Test pages have none.
  if (!('getAnimations' in document)) return;
  for (const animation of document.getAnimations())
    if (animation instanceof CSSAnimation) animation.finish();
}

export default function Tools({
  options,
  change,
  offline,
  zen,
  screen,
  home,
  corners,
  refresh,
  heading,
}: {
  options: Options;
  change: (value: Partial<Options>) => void;
  offline: string;
  zen: boolean;
  screen: string;
  // Absent on the start screen itself.
  home: ((link: HTMLElement) => void) | undefined;
  corners: string | undefined;
  refresh: () => void;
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
          {home ? (
            <a
              href={import.meta.env.BASE_URL}
              title="Back to start"
              onClick={(event) => {
                // The address opens the start screen in a new tab.
                if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                event.preventDefault();
                home(event.currentTarget);
              }}
            >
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
        <button aria-label="Help" title="Help" onClick={() => help.current?.showModal()}>
          <Icon name="help" />
        </button>
        <button
          aria-label="Settings"
          title="Settings"
          onClick={() => settings.current?.showModal()}
        >
          <Icon name="settings" />
        </button>
      </header>
      <Sheet title="Settings" dialog={settings}>
        <Group title="How it looks">
          <a href="#me/profile" onClick={() => settings.current?.close()}>
            <Icon name="person" />
            Name, picture and birthday
            <Icon name="forward" />
          </a>
          <label>
            <Icon name="contrast" />
            Theme{' '}
            <Select
              value={theme}
              onChange={(e) => change({ theme: e.target.value as Options['theme'] })}
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </Select>
          </label>
          <label>
            <Icon name="motion" />
            Reduce motion
            <input
              type="checkbox"
              role="switch"
              checked={reduced}
              onChange={(e) => {
                const reduced = e.target.checked;
                flushSync(() => change({ reduced }));
                endAnimations();
              }}
            />
          </label>
        </Group>
        <Group title="The board">
          <label>
            <Icon name="patterns" />
            Show tile patterns
            <input
              type="checkbox"
              role="switch"
              checked={patterns}
              onChange={(e) => change({ patterns: e.target.checked })}
            />
          </label>
          <Fold icon="help" title="How to read a tile">
            <p>Dots count columns from the left. Bars count rows from the top.</p>
            <div className={styles.lesson} aria-hidden="true">
              <Marks dots={2} bars={3} />
              <div>
                {Array.from({ length: 16 }, (_, i) => (
                  <span key={i}>{i === 9 && <Marks dots={2} bars={3} />}</span>
                ))}
              </div>
            </div>
            <p>Two dots and three bars belong in column 2, row 3. Count from the top left.</p>
          </Fold>
        </Group>
        <Group title="Your progress">
          <Transfer refresh={refresh} />
          <Install />
        </Group>
        <p aria-live="polite">{offline || 'Checking offline availability…'}</p>
      </Sheet>
      <Sheet title="How to play" dialog={help}>
        <Group title="The goal">
          <p>
            Restore a smooth gradient. Tap two tiles or drag one onto another to swap them. Tiles
            with a lock stay in place.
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
        </Group>
        <Group title="Ways to play">
          <Fold icon="calendar" title="Daily">
            <p>
              One new puzzle each day at midnight, the same for everyone, scored like Classic. On
              Sundays you see only the corners until you start.
            </p>
          </Fold>
          <Fold icon="star" title="Classic">
            <p>Solve a level to open the next one. Use fewer swaps to score up to 1000 points.</p>
          </Fold>
          <Fold icon="shuffle" title="Zen">
            <p>
              Play at your own pace without a score or move counter. Any brings a surprise size.
            </p>
          </Fold>
        </Group>
        <Group title="While you play">
          {!zen && (
            <Fold icon="hint" title="How scoring works">
              <p>
                Fewer swaps bring more points, up to 1000. Each hint costs two extra swaps. Undone
                moves still count.
              </p>
            </Fold>
          )}
          <Fold icon="restart" title="Restart or shuffle?">
            <p>
              Restart repeats the opening. Shuffle draws another puzzle in Zen and shared puzzles.
              Back to start keeps your game.
            </p>
          </Fold>
          <Fold icon="keyboard" title="Keyboard shortcuts">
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
          </Fold>
        </Group>
      </Sheet>
    </>
  );
}
