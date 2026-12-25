import { useMemo, useState } from 'react';
import { albumOf, places } from './album';
import { seasonIn, seasonNames, type Season } from './engine/season';
import { nameOf } from './Gallery';
import styles from './Game.module.css';
import { PosterButton } from './Poster';
import type { Piece } from './progress';
import { isSouth, saveSouth } from './storage';
import { Framed } from './Thumb';
import type { Play } from './useGame';

const titleOf = (season: Season) => season[0]!.toUpperCase() + season.slice(1);

// Six by four places. The full page links to each gradient.
function Page({ pieces, play }: { pieces: readonly Piece[]; play?: Play }) {
  return (
    <ul className={styles.album} role={play ? undefined : 'presentation'}>
      {Array.from({ length: places }, (_, i) => {
        const piece = pieces[i];
        return (
          <li key={i} aria-hidden={!piece || undefined}>
            {piece &&
              (play ? (
                <a
                  href={'#me/seasons/' + piece.puzzle.id}
                  aria-label={nameOf(piece, play.after.names)}
                >
                  <Framed puzzle={piece.puzzle} />
                </a>
              ) : (
                <Framed puzzle={piece.puzzle} />
              ))}
          </li>
        );
      })}
    </ul>
  );
}

// In full all four pages, the current season first. On Me only a tile with the current one.
export default function Seasons({ play, full }: { play: Play; full: boolean }) {
  const { solves, today } = play.after;
  const [south, setSouth] = useState(isSouth);
  const album = useMemo(() => albumOf(solves, south), [solves, south]);
  const now = seasonIn(Number(today.slice(5, 7)) - 1, south);
  if (!full)
    return (
      <section aria-label="Seasons" className={styles.doors}>
        <a href="#me/seasons">
          <span aria-hidden="true">
            <Page pieces={album[now]} />
          </span>
          <b>{titleOf(now)}</b>
          <span>
            {album[now].length} of {places}
          </span>
        </a>
      </section>
    );
  const first = seasonNames.indexOf(now);
  return (
    <>
      <p>Every day you play hangs one gradient here.</p>
      {[...seasonNames.slice(first), ...seasonNames.slice(0, first)].map((season) => {
        const pieces = album[season];
        const name = titleOf(season);
        return (
          <section key={season} aria-label={name}>
            <div className={styles.part}>
              <h3>{name}</h3>
              <span>
                {pieces.length} of {places}
              </span>
            </div>
            <Page pieces={pieces} play={play} />
            {pieces.length === places && (
              <PosterButton
                label="See the poster"
                title={name}
                line={`${places} days restored`}
                puzzles={pieces.map(({ puzzle }) => puzzle)}
              />
            )}
          </section>
        );
      })}
      <p className={styles.hemisphere}>
        Seasons of the {south ? 'south' : 'north'}
        <button
          className={styles.quiet}
          onClick={() => {
            saveSouth(!south);
            setSouth(!south);
          }}
        >
          Change
          <span className={styles.spoken}> to the {south ? 'north' : 'south'}</span>
        </button>
      </p>
    </>
  );
}
