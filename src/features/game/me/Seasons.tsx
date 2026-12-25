import { useMemo, useState } from 'react';
import { albumOf, places } from '../saved/album';
import { seasonIn, seasonNames, type Season } from '../engine/season';
import { nameOf } from './Gallery';
import styles from '../Game.module.css';
import { PosterButton } from '../Poster';
import type { Piece } from '../saved/progress';
import { isSouth, saveSouth } from '../saved/storage';
import { Framed } from '../Thumb';
import type { Play } from '../useGame';

// Such as “Winter”, then “Winter, page 2”.
const titleOf = (season: Season, page: number) =>
  season[0]!.toUpperCase() + season.slice(1) + (page > 1 ? ', page\u00a0' + page : '');

// Six by five places. With names each gradient is a link.
export function Page<T extends Pick<Piece, 'puzzle'>>({
  pieces,
  nameIt,
}: {
  pieces: readonly T[];
  nameIt?: (piece: T) => string;
}) {
  return (
    <ul className={styles.album} role={nameIt ? undefined : 'presentation'}>
      {Array.from({ length: places }, (_, i) => {
        const piece = pieces[i];
        return (
          <li key={i} aria-hidden={!piece || undefined}>
            {piece &&
              (nameIt ? (
                <a href={'#me/seasons/' + piece.puzzle.id} aria-label={nameIt(piece)}>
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

// In full all pages, the current season and the newest page first. On Me only a tile with the current one.
export default function Seasons({ play, full }: { play: Play; full: boolean }) {
  const { solves, today } = play.after;
  const [south, setSouth] = useState(isSouth);
  const album = useMemo(() => albumOf(solves, south), [solves, south]);
  const now = seasonIn(Number(today.slice(5, 7)) - 1, south);
  if (!full) {
    const page = album[now].at(-1)!;
    return (
      <a href="#me/seasons">
        <span aria-hidden="true">
          <Page pieces={page} />
        </span>
        <b>{titleOf(now, album[now].length)}</b>
        <span>
          {page.length} of {places}
        </span>
      </a>
    );
  }
  const first = seasonNames.indexOf(now);
  return (
    <>
      <p>Every day you play hangs one gradient here.</p>
      {[...seasonNames.slice(first), ...seasonNames.slice(0, first)]
        .flatMap((season) =>
          album[season].map((pieces, i) => ({ pieces, name: titleOf(season, i + 1) })).reverse(),
        )
        .map(({ pieces, name }) => (
          <section key={name} aria-label={name}>
            <div className={styles.part}>
              <h3>{name}</h3>
              <span>
                {pieces.length} of {places}
              </span>
            </div>
            <Page pieces={pieces} nameIt={(piece) => nameOf(piece, play.after.names)} />
            {pieces.length === places && (
              <PosterButton
                label="See the poster"
                title={name}
                line={`${places} days restored`}
                puzzles={pieces.map(({ puzzle }) => puzzle)}
              />
            )}
          </section>
        ))}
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
