import { flushSync } from 'react-dom';
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import Icon from './Icon';
import Install from './Install';
import styles from './Game.module.css';
import { Fold, Group } from './Group';
import Help, { Lesson } from './Help';
import { Picture } from './me/Profile';
import Select from './Select';
import { Sheet } from './Sheet';
import Transfer from './Transfer';
import type { preferences } from './saved/storage';

type Options = ReturnType<typeof preferences>;
// Animations allowed again would replay, such as the open sheet sliding in.
function endAnimations() {
  // Test pages have none.
  if (!('getAnimations' in document)) return;
  for (const animation of document.getAnimations())
    if (animation instanceof CSSAnimation) animation.finish();
}

// The bars of the browser follow the device, unless the player chose a theme.
const bars = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
const [light, dark] = bars.map(({ content }) => content);
function tintBars(theme: Options['theme']) {
  bars.forEach((bar, i) => {
    bar.content = (theme === 'system' ? [light, dark][i] : theme === 'dark' ? dark : light)!;
  });
}

export default function Tools({
  options,
  change,
  offline,
  screen,
  home,
  corners,
  refresh,
  heading,
}: {
  options: Options;
  change: (value: Partial<Options>) => void;
  offline: string;
  screen: string;
  // Absent on the start screen itself.
  home: ((link: HTMLElement) => void) | undefined;
  corners: string | undefined;
  refresh: () => void;
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const settings = useRef<HTMLDialogElement>(null);
  const help = useRef<HTMLDialogElement>(null);
  const [helped, setHelped] = useState(false);
  const place = useRef(0);
  const { theme, patterns, gapless, reduced } = options;
  const strip = useRef<HTMLSpanElement>(null);
  // An iPhone colors the space behind its clock once for as long as something dims the page. A
  // plain strip at the top makes it look again.
  useLayoutEffect(() => {
    tintBars(theme);
    const node = strip.current!;
    node.hidden = false;
    const timer = setTimeout(() => (node.hidden = true), 100);
    return () => clearTimeout(timer);
  }, [theme]);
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
        <button
          aria-label="Help"
          title="Help"
          onClick={() => {
            // Its pictures are drawn only for those who open it.
            flushSync(() => setHelped(true));
            const node = help.current!;
            const { current } = place;
            node.showModal();
            node.onscroll = null;
            // Where the player stopped reading. Safari starts at the top and scrolls to the focus
            // after the next frame.
            const back = () => {
              node.scrollTop = current;
              node.onscroll = () => {
                if (node.open) place.current = node.scrollTop;
              };
            };
            requestAnimationFrame(() => requestAnimationFrame(back));
          }}
        >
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
          {/* The profile takes the place of this sheet once it opens. */}
          <a href="#me/profile">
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
          <label>
            <Icon name="gapless" />
            Tiles without gaps
            <input
              type="checkbox"
              role="switch"
              checked={gapless}
              onChange={(e) => change({ gapless: e.target.checked })}
            />
          </label>
          <Fold icon="help" title="How to read a tile">
            <Lesson />
          </Fold>
        </Group>
        <Group title="Your progress">
          <Transfer refresh={refresh} />
          <Install />
        </Group>
        <span ref={strip} className={styles.strip} hidden />
        <p aria-live="polite">{offline || 'Checking offline availability…'}</p>
      </Sheet>
      {helped && <Help dialog={help} />}
    </>
  );
}
