import { memo, useId, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { download, Preview, shareArtwork } from './Artwork';
import { birthdayOf } from './birthdays';
import { levelOf } from './levels';
import { rewardOf } from './rewards';
import { dailyOn } from './daily';
import { colorName, families, familiesOf } from './engine/colorNames';
import Favorite from './Favorite';
import Full from './Full';
import styles from './Game.module.css';
import Icon from './Icon';
import { Picture } from './Profile';
import { cornersOf, type Piece } from './progress';
import type { Puzzle } from './engine/puzzleId';
import { Framed, Lines } from './Thumb';
import Select from './Select';
import { Sheet } from './Sheet';
import Sides from './Sides';
import type { Play } from './useGame';

const localDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });
const dailyDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
const time = new Intl.DateTimeFormat('en-GB', { timeStyle: 'short' });
const preview = 6;

const dateOf = ({ day, at }: Piece) =>
  day ? dailyDate.format(Date.parse(day)) : localDate.format(at);

// Only a solved Daily has a day here, so its name is no secret. The list may have changed since.
function givenName(piece: Piece) {
  const daily = piece.day ? dailyOn(piece.day) : null;
  if (daily?.puzzle.id === piece.puzzle.id) return daily.name;
  return ownName(piece.puzzle);
}
const ownName = ({ id }: Puzzle) => (levelOf(id) ?? rewardOf(id) ?? birthdayOf(id))?.name;

// Others go by the player's own name, or by their colors.
const nameOf = (piece: Piece, names: ReadonlyMap<string, string>) =>
  givenName(piece) ?? nameOfPuzzle(piece.puzzle, names);
export const nameOfPuzzle = (puzzle: Puzzle, names: ReadonlyMap<string, string>) =>
  ownName(puzzle) ?? (names.get(puzzle.id)?.trim() || colorName(puzzle.colors, puzzle.width));

const Hung = memo(function Hung({
  piece,
  name,
  from,
  fingerprint,
}: {
  piece: Piece;
  name: string;
  from: string;
  fingerprint: boolean;
}) {
  const { mode, puzzle, at } = piece;
  // Tells pieces of one day apart without seeing them.
  const size = puzzle.width + '×' + puzzle.height;
  const label = [name, mode, size, dateOf(piece), time.format(at)];
  return (
    <a href={from + puzzle.id} aria-label={label.join(', ')}>
      <Framed puzzle={puzzle}>{fingerprint && <Lines item={piece} />}</Framed>
      {name}
    </a>
  );
});

function close() {
  if (history.state === 'gallery') history.back();
  // Opened by its address.
  else location.replace(location.hash.replace(/\/[^/]*$/, ''));
}

export function Opened({
  piece,
  play,
  heading,
}: {
  piece: Piece;
  play: Play;
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const { mode, puzzle, day, history, hints, score } = piece;
  const dialog = useRef<HTMLDialogElement>(null);
  const [fingerprint, setFingerprint] = useState(false);
  const [notice, setNotice] = useState('');
  const [wide, setWide] = useState(false);
  const name = nameOf(piece, play.after.names);
  useLayoutEffect(() => {
    const node = dialog.current!;
    const fallback = heading.current;
    node.showModal();
    // Closing before it goes gives the focus back to the grid, if the piece still hangs there.
    return () => {
      node.close();
      // Firefox may leave it inside the closed dialog.
      const active = document.activeElement;
      if (active === document.body || node.contains(active))
        fallback?.focus({ preventScroll: true });
    };
  }, [heading]);
  // The day puts the Daily's date and name in the file name.
  const item = {
    puzzle: day ? { ...puzzle, day } : puzzle,
    history: fingerprint ? history : [],
  };
  const size = puzzle.width + '×' + puzzle.height;
  const title = 'Gradient Game · ' + (day ? 'Daily ' + day : size);
  return (
    <Sheet
      title={name}
      dialog={dialog}
      onClose={() => {
        // The event comes late: by then another piece may be open, or none.
        if (dialog.current?.open === false) close();
      }}
    >
      <div key={String(fingerprint)} className={styles.turn}>
        <Preview item={item} />
      </div>
      <p aria-live="polite">
        {fingerprint
          ? 'Fingerprint. Each arc traces a swap from dot to ring. Undone swaps are left out.'
          : 'The gradient as you restored it.'}
      </p>
      <p>
        {day ? 'Daily of ' : 'Solved '}
        {dateOf(piece)} · {size}
        {mode !== 'Zen' && (
          <>
            {' '}
            · Moves: {history.length} · Hints: {hints} · Score: {score}/1000
          </>
        )}
      </p>
      {!givenName(piece) && (
        <label>
          Name
          <input
            type="text"
            dir="auto"
            autoComplete="off"
            maxLength={40}
            placeholder={colorName(puzzle.colors, puzzle.width)}
            value={play.after.names.get(puzzle.id) ?? ''}
            onChange={({ target }) =>
              setNotice(play.rename(puzzle.id, target.value) ? '' : 'Could not save the name.')
            }
          />
        </label>
      )}
      <div className={styles.controls}>
        <button onClick={() => setFingerprint(!fingerprint)}>
          <Icon name="turn" />
          {fingerprint ? 'Show gradient' : 'Show fingerprint'}
        </button>
        <button onClick={() => setWide(true)}>
          <Icon name="full" />
          Full screen
        </button>
        {typeof navigator.canShare === 'function' && (
          <button onClick={async () => setNotice(await shareArtwork(item, title))}>
            <Icon name="share" />
            Share artwork
          </button>
        )}
        <button onClick={() => setNotice(download(item))}>
          <Icon name="download" />
          Download PNG
        </button>
        {day && (
          <a href={'?daily=' + day}>
            <Icon name="play" />
            Play again
          </a>
        )}
        <Favorite play={play} id={puzzle.id} />
        <button
          onClick={() => {
            play.changeProfile({ corners: cornersOf(puzzle.id) });
            setNotice('This is your picture now.');
          }}
        >
          <Picture corners={cornersOf(puzzle.id)} />
          Use as my picture
        </button>
      </div>
      <p aria-live="polite">{notice}</p>
      {wide && <Full puzzle={puzzle} close={() => setWide(false)} />}
    </Sheet>
  );
}

// Lets closing go one step back, also after a reload.
export const markEntry = () =>
  window.addEventListener('hashchange', () => history.replaceState('gallery', ''), { once: true });

const monthName = new Intl.DateTimeFormat('en-GB', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
// The Daily's own month, or the local one of the solve.
function monthOf({ day, at }: Piece) {
  const date = new Date(at);
  return (
    day?.slice(0, 7) ?? date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0')
  );
}
const everything = { mode: '', color: '', month: '' };

// Every choice narrows what hangs, and all three work together.
function useFilter(pieces: readonly Piece[], offered: boolean) {
  const [last, setChosen] = useState(everything);
  const modes = ['Daily', 'Classic', 'Zen', 'Shared'].filter((mode) =>
    pieces.some((piece) => piece.mode === mode),
  );
  const months = [...new Set(pieces.map(monthOf))].sort().reverse();
  // A choice that is no longer on screen could not be undone.
  const mode = offered && modes.length > 1 && modes.includes(last.mode) ? last.mode : '';
  const month = offered && months.includes(last.month) ? last.month : '';
  const color = offered ? last.color : '';
  const shown = useMemo(
    () =>
      pieces.filter(
        (piece) =>
          (!mode || piece.mode === mode) &&
          (!month || monthOf(piece) === month) &&
          (!color || familiesOf(piece.puzzle.colors).some((family) => family === color)),
      ),
    [pieces, mode, color, month],
  );
  return { chosen: { mode, color, month }, setChosen, shown, modes, months };
}

function Filter({
  pieces,
  filter: { chosen, setChosen, shown, modes, months },
}: {
  pieces: readonly Piece[];
  filter: ReturnType<typeof useFilter>;
}) {
  const id = useId();
  return (
    <div className={styles.filter}>
      {modes.length > 1 && (
        <fieldset className={styles.difficulty}>
          <legend>Mode</legend>
          {['', ...modes].map((mode) => (
            <label key={mode}>
              <input
                type="radio"
                name={id}
                checked={chosen.mode === mode}
                onChange={() => setChosen({ ...chosen, mode })}
              />
              <span>{mode || 'All'}</span>
            </label>
          ))}
        </fieldset>
      )}
      <div>
        <Select
          aria-label="Color"
          value={chosen.color}
          onChange={({ target }) => setChosen({ ...chosen, color: target.value })}
        >
          <option value="">Any color</option>
          {families.map((family) => (
            <option key={family}>{family}</option>
          ))}
        </Select>
        <Select
          aria-label="Date"
          value={chosen.month}
          onChange={({ target }) => setChosen({ ...chosen, month: target.value })}
        >
          <option value="">Any date</option>
          {months.map((month) => (
            <option key={month} value={month}>
              {monthName.format(Date.parse(month + '-01'))}
            </option>
          ))}
        </Select>
      </div>
      <p role="status">
        {shown.length === pieces.length
          ? pieces.length + ' pieces'
          : `${shown.length} of ${pieces.length} pieces`}
      </p>
    </div>
  );
}

// Newest first. The Me screen shows a few and leads to the rest.
export default function Gallery({
  name,
  pieces,
  names,
  full,
}: {
  name: 'Gallery' | 'Favorites';
  pieces: readonly Piece[];
  names: ReadonlyMap<string, string>;
  full: boolean;
}) {
  const address = '#me/' + name.toLowerCase();
  const from = full ? address + '/' : '#me/';
  const filters = full && pieces.length > preview;
  const filter = useFilter(pieces, filters);
  const [fingerprint, setFingerprint] = useState(false);
  return (
    <section aria-label={name}>
      {!full && (
        <div className={styles.part}>
          <h3>{name}</h3>
          {pieces.length > preview && (
            <a href={address}>
              See all {pieces.length}
              <span className={styles.spoken}> in {name}</span>
            </a>
          )}
        </div>
      )}
      {full && pieces.length > 0 && (
        <Sides
          labels={['Gradients', 'Fingerprints']}
          fingerprint={fingerprint}
          turn={setFingerprint}
        />
      )}
      {filters && <Filter pieces={pieces} filter={filter} />}
      {pieces.length ? (
        <ul
          className={styles.gallery}
          onClick={({ target }) => {
            markEntry();
            // Safari does not focus a clicked link, and closing returns the focus to it.
            (target as Element).closest('a')?.focus();
          }}
        >
          {(full ? filter.shown : pieces.slice(0, preview)).map((piece) => (
            <li key={piece.puzzle.id}>
              <Hung
                piece={piece}
                name={nameOf(piece, names)}
                from={from}
                fingerprint={fingerprint}
              />
            </li>
          ))}
        </ul>
      ) : name === 'Favorites' ? (
        <p className={styles.empty}>Gradients you add to favorites</p>
      ) : (
        <p className={styles.empty}>
          Every gradient you restore. <a href="#">Play your first one</a>
        </p>
      )}
    </section>
  );
}
