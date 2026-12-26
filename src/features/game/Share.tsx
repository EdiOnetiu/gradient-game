import { useRef, useState, type ReactNode } from 'react';
import AlongView, { Along, views, type DailyResult, type View } from './Along';
import { artwork, download, Preview, shareCanvas, sharedName } from './Artwork';
import type { initialState } from './engine/game';
import Icon from './Icon';
import styles from './Game.module.css';
import { addFriend, canTravel } from './saved/friend';
import { Group } from './Group';
import { Sheet } from './Sheet';

export default function Share({
  game,
  score,
  fingerprint = false,
  daily,
  favorite,
  children,
  more,
}: {
  game: Pick<typeof initialState, 'puzzle' | 'mode' | 'phase' | 'history' | 'hints' | 'undos'>;
  score: number | null;
  fingerprint?: boolean;
  daily?: DailyResult | undefined;
  favorite?: ReactNode;
  children?: ReactNode;
  // Icons after the usual ones.
  more?: ReactNode;
}) {
  const [notice, setNotice] = useState('');
  const [manual, setManual] = useState('');
  const [saved, setSaved] = useState('');
  const sheet = useRef<HTMLDialogElement>(null);
  // What the Share sheet shows instead of its buttons, and what it showed before.
  const [view, setView] = useState<View | null>(null);
  const [last, setLast] = useState<View | null>(null);
  const [together, setTogether] = useState(true);
  // Counts what was shared, so that a late answer to an older one is dropped.
  const turn = useRef(0);
  const { puzzle, mode, phase, history, hints, undos } = game;
  const { id, day, width, height } = puzzle;
  const item = { puzzle, history: fingerprint ? history : [] };
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set(day ? 'daily' : 'puzzle', day ?? id);
  const travels = phase === 'won' && canTravel(history);
  if (travels && together) addFriend(url, history);
  // Never the Daily's name, because a friend may not have solved it yet.
  const title =
    'Gradient Game · ' +
    (mode === 'Shared' ? 'Shared puzzle' : mode) +
    ' ' +
    (day ?? width + '×' + height);
  const result =
    'Can you restore this gradient? ' +
    title +
    (score === null
      ? ' · Solved!'
      : ` · ${score}/1000 · Swaps: ${history.length} · Hints: ${hints} · Undos: ${undos}`);

  function forget() {
    setManual('');
    setNotice('');
    return ++turn.current;
  }

  async function share(text?: string) {
    const mine = forget();
    if (navigator.share) {
      try {
        await navigator.share({ text: text ?? title, url: url.href });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    const content = text ? text + '\n' + url.href : url.href;
    try {
      await navigator.clipboard.writeText(content);
      if (mine === turn.current) setNotice(text ? 'Result copied.' : 'Link copied.');
    } catch {
      if (mine !== turn.current) return;
      setManual(content);
      setNotice('Select and copy the text below.');
    }
  }

  async function shareArt() {
    const mine = forget();
    const answer = await shareCanvas(() => artwork(item), sharedName(item), title);
    if (mine === turn.current) setNotice(answer);
  }

  const options = (
    <>
      {phase === 'won' && (
        <div className={styles.chosen}>
          <Preview item={item} />
          <p>{fingerprint ? 'Your fingerprint' : 'Your gradient'}</p>
        </div>
      )}
      {travels && (
        <Group title="Play with a friend">
          <label>
            <Icon name="person" />
            Send my fingerprint
            <input
              type="checkbox"
              role="switch"
              checked={together}
              onChange={(e) => {
                setTogether(e.target.checked);
                // The text to copy still holds the other link.
                forget();
              }}
            />
          </label>
          <p>It travels in the link. Your friend sees it beside their own, after solving.</p>
        </Group>
      )}
      <Group>
        <div className={styles.rows}>
          <button onClick={() => share()}>
            <Icon name="share" />
            {notice === 'Link copied.' ? 'Link copied.' : 'Share puzzle'}
          </button>
          {phase === 'won' && (
            <>
              <button onClick={() => share(result)}>
                <Icon name="share" />
                {notice === 'Result copied.' ? 'Result copied.' : 'Share result'}
              </button>
              {typeof navigator.canShare === 'function' && (
                <button onClick={shareArt}>
                  <Icon name="share" />
                  Share artwork
                </button>
              )}
              <button onClick={() => setNotice(download(item))}>
                <Icon name="download" />
                Download PNG
              </button>
            </>
          )}
        </div>
      </Group>
      <p
        aria-live="polite"
        className={notice.endsWith('copied.') ? styles.spoken : styles.description}
      >
        {notice}
      </p>
      {manual && (
        <textarea
          aria-label="Share text"
          readOnly
          value={manual}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
      {phase === 'won' && (
        <Along
          last={last}
          daily={!!daily}
          open={(next) => {
            setView(next);
            setLast(next);
          }}
        />
      )}
    </>
  );
  if (phase !== 'won') return options;
  // One small button for each action, and every way to share in a sheet.
  return (
    <>
      <div className={styles.actions}>
        {children}
        <button onClick={() => sheet.current?.showModal()}>
          <Icon name="share" />
          Share
        </button>
        <button aria-label="Save as PNG" onClick={() => setSaved(download(item))}>
          <Icon name="download" />
          Save
        </button>
        {favorite}
        {more}
      </div>
      <p aria-live="polite">{saved}</p>
      <Sheet
        title={view ? views[view][0] : 'Share'}
        dialog={sheet}
        onClose={() => {
          setView(null);
          setLast(null);
        }}
      >
        {view ? (
          <AlongView
            key={view}
            view={view}
            puzzle={puzzle}
            daily={daily}
            back={() => setView(null)}
          />
        ) : (
          options
        )}
      </Sheet>
    </>
  );
}
