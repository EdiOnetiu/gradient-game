import { memo, useId, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { resultOf } from '../Along';
import { Preview } from '../Artwork';
import { birthdayOf } from '../birthdays';
import { levelOf } from '../levels/levels';
import { rewardOf } from '../saved/rewards';
import { dailyOn } from '../daily';
import { colorName, families, familiesOf } from '../engine/colorNames';
import Favorite from '../Favorite';
import Full from './Full';
import styles from '../Game.module.css';
import Icon from '../Icon';
import Mix from './Mix';
import Points from '../Points';
import { PosterButton } from '../Poster';
import { cornersOf } from '../saved/storage';
import { type Piece } from '../saved/progress';
import type { Puzzle } from '../engine/puzzleId';
import { Marks } from '../Dots';
import { Framed, Lines, Thumb } from '../Thumb';
import Select from '../Select';
import { Sheet } from '../Sheet';
import Share from '../Share';
import Sides, { Print } from '../Sides';
import type { Play } from '../useGame';

const localDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });
const dailyDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
const time = new Intl.DateTimeFormat('en-GB', { timeStyle: 'short' });
const preview = 6;

const dateOf = ({ day, at }: Piece) =>
  day ? dailyDate.format(Date.parse(day)) : localDate.format(at);

// Only a solved Daily has a day here, so its name is no secret. The list may have changed since.
function dailyOf({ day, puzzle }: Piece) {
  const daily = day ? dailyOn(day) : null;
  return daily?.puzzle.id === puzzle.id ? daily : null;
}
const givenName = (piece: Piece) => dailyOf(piece)?.name ?? ownName(piece.puzzle);
const ownName = ({ id }: Puzzle) => (levelOf(id) ?? rewardOf(id) ?? birthdayOf(id))?.name;

// Others go by the player's own name, or by their colors.
export const nameOf = (piece: Piece, names: ReadonlyMap<string, string>) =>
  givenName(piece) ?? nameOfPuzzle(piece.puzzle, names);
export const nameOfPuzzle = (puzzle: Puzzle, names: ReadonlyMap<string, string>) =>
  ownName(puzzle) ?? (names.get(puzzle.id)?.trim() || colorName(puzzle.colors, puzzle.width));

// A badge says when it was earned, and with which gradient. A birthday gradient is named by its
// date, which must not read like a second one.
export const earnedWith = (piece: Piece, names: ReadonlyMap<string, string>) =>
  `Earned ${localDate.format(piece.at)} on ${birthdayOf(piece.puzzle.id) && !dailyOf(piece) ? 'the gradient of ' : ''}${nameOf(piece, names)}`;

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
  const { puzzle, day, history, hints, undos, score } = piece;
  // A Daily also played from a link stays that Daily.
  const mode = day ? 'Daily' : piece.mode;
  const zen = piece.mode === 'Zen';
  const dialog = useRef<HTMLDialogElement>(null);
  const [fingerprint, setFingerprint] = useState(false);
  const [notice, setNotice] = useState('');
  const [wide, setWide] = useState(false);
  const [mixing, setMixing] = useState(false);
  const name = nameOf(piece, play.after.names);
  const marks = play.after.marks.get(puzzle.id);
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
  const dated = day ? { ...puzzle, day } : puzzle;
  const fact = dailyOf(piece)?.fact;
  const count = (many: number, word: string) => many + ' ' + word + (many === 1 ? '' : 's');
  const counted = count(history.length, 'swap') + ' · ' + count(hints, 'hint');
  return (
    <Sheet
      title={name}
      dialog={dialog}
      onClose={() => {
        // The event comes late: by then another piece may be open, or none.
        if (dialog.current?.open === false) close();
      }}
    >
      <div className={styles.opened}>
        <div key={String(fingerprint)} className={styles.turn}>
          <Preview item={{ puzzle, history: fingerprint ? history : [] }} film />
        </div>
        <Sides fingerprint={fingerprint} turn={setFingerprint} />
        {fingerprint && <Print item={piece} />}
        <span>
          {mode} · {dateOf(piece)} · {puzzle.width}×{puzzle.height}
        </span>
        {fact && <span>{fact}</span>}
        {!zen && (
          <>
            <span className={styles.spoken}>
              Score: {score} of 1000. {counted}.
            </span>
            <Points points={score} about={counted} />
          </>
        )}
        {marks && <Marks reached={marks} />}
      </div>
      <Share
        daily={resultOf(play, dailyOf(piece), piece)}
        game={{ puzzle: dated, mode, phase: 'won', history, hints, undos }}
        score={zen ? null : score}
        fingerprint={fingerprint}
        favorite={<Favorite play={play} id={puzzle.id} short />}
        more={
          <>
            <button aria-label="Full screen" onClick={() => setWide(true)}>
              <Icon name="full" />
              Full
            </button>
            <button
              aria-label="Use as my picture"
              onClick={() => {
                play.changeProfile({ corners: cornersOf(puzzle.id) });
                setNotice('This is your picture now.');
              }}
            >
              <Icon name="person" />
              Picture
            </button>
            {play.after.gallery.length > 1 && (
              <button aria-label="Mix with another gradient" onClick={() => setMixing(true)}>
                <Icon name="mix" />
                Mix
              </button>
            )}
          </>
        }
      >
        {day && (
          <a href={'?daily=' + day} aria-label="Play again">
            <Icon name="restart" />
            Again
          </a>
        )}
      </Share>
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
      <p aria-live="polite">{notice}</p>
      {mixing && (
        <Mix
          first={{ puzzle, name }}
          others={play.after.gallery.flatMap((other) =>
            other.puzzle.id === puzzle.id
              ? []
              : [{ puzzle: other.puzzle, name: nameOf(other, play.after.names) }],
          )}
          close={() => setMixing(false)}
        />
      )}
      {wide && (
        <Full close={() => setWide(false)}>
          <Thumb puzzle={puzzle} />
        </Full>
      )}
    </Sheet>
  );
}

// For a list of links that open a gradient. Closing it then goes one step back, also after a
// reload, and returns the focus to the link.
export function openHere({ target }: { target: EventTarget }) {
  const link = (target as Element).closest('a');
  if (!link?.hash) return;
  // Safari does not focus a clicked link.
  link.focus();
  window.addEventListener('hashchange', () => history.replaceState('gallery', ''), { once: true });
}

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
          ? pieces.length + ' gradients'
          : `${shown.length} of ${pieces.length} gradients`}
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
  player = '',
}: {
  name: 'Gallery' | 'Favorites';
  pieces: readonly Piece[];
  names: ReadonlyMap<string, string>;
  full: boolean;
  // Whose poster it is.
  player?: string | undefined;
}) {
  const address = '#me/' + name.toLowerCase();
  const from = full ? address + '/' : '#me/';
  const filters = full && pieces.length > preview;
  // The newest, as many as stay large enough.
  const onPoster = pieces.slice(0, 30);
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
        <ul className={styles.gallery} onClick={openHere}>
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
      {full && name === 'Favorites' && pieces.length > 2 && (
        <p>
          <PosterButton
            label="Make a poster"
            title="Favorites"
            line={player}
            puzzles={onPoster.map(({ puzzle }) => puzzle)}
            names={onPoster.map((piece) => nameOf(piece, names))}
          />
        </p>
      )}
    </section>
  );
}
