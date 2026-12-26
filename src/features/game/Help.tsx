import { useMemo, type ReactNode, type RefObject } from 'react';
import { places as pageSize } from './saved/album';
import { Marks as TileMarks } from './Board';
import { ColorMap } from './me/Colors';
import { Marks } from './Dots';
import { cornersIn, placeOf } from './engine/atlas';
import { hintFor } from './engine/classic';
import { beginAttempt, gameReducer } from './engine/game';
import { mosaicOf } from './engine/mosaic';
import styles from './Game.module.css';
import { Fold, Group } from './Group';
import { chapters } from './levels/levels';
import { Canvas } from './me/Mosaic';
import { news } from './news';
import Points from './Points';
import { Page } from './me/Seasons';
import { Sheet } from './Sheet';
import { Framed, Lines } from './Thumb';

// The pictures are the real pieces of the game with the gradients of Classic.
const samples = chapters.flatMap(({ levels }) => levels.map(({ puzzle }) => puzzle));

function solved(puzzle: (typeof samples)[number]) {
  let game = beginAttempt('Classic', puzzle);
  while (game.phase === 'playing') {
    const [from, position] = hintFor(game.board)!;
    game = gameReducer(game, { type: 'drag', from, position });
  }
  return game;
}

export const Lesson = () => (
  <>
    <p>Dots count columns from the left. Bars count rows from the top.</p>
    <div className={styles.lesson} aria-hidden="true">
      <TileMarks dots={2} bars={3} />
      <div>
        {Array.from({ length: 16 }, (_, i) => (
          <span key={i}>{i === 9 && <TileMarks dots={2} bars={3} />}</span>
        ))}
      </div>
    </div>
    <p>Two dots and three bars belong in column 2, row 3. Count from the top left.</p>
  </>
);

function Goal() {
  return (
    <Group title="The goal">
      <p>
        Restore a smooth gradient. Tap two tiles or drag one onto another to swap them. Tiles with a
        lock stay in place.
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
  );
}

export default function Help({ dialog }: { dialog: RefObject<HTMLDialogElement | null> }) {
  const sample = useMemo(() => solved(samples[6]!), []);
  const drawing = useMemo(() => mosaicOf(samples.map(({ colors }) => colors)), []);
  const found = useMemo(() => new Set(samples.flatMap(cornersIn).map(placeOf)), []);
  const link = (to: string, text: string) => (
    <a href={to} onClick={() => dialog.current?.close()}>
      {text}
    </a>
  );
  const picture = (children: ReactNode) => (
    <div className={styles.sample} aria-hidden="true">
      {children}
    </div>
  );
  return (
    <Sheet title="Help" dialog={dialog}>
      <Goal />
      <Group title="Game modes">
        <Fold name="help" icon="calendar" title="Daily">
          <p>
            One new gradient each day at midnight, the same for everyone. On Sundays you see only
            the corners until you start.
          </p>
          {link('#me/calendar', 'See the calendar')}
        </Fold>
        <Fold name="help" icon="star" title="Classic">
          <p>Solve a level to open the next one. No level can be failed.</p>
          {link('#classic', 'See all levels')}
        </Fold>
        <Fold name="help" icon="shuffle" title="Zen">
          <p>
            Play at your own pace without a score or swap counter. Any brings a surprise size, and a
            mood chooses the colors: soft, warm or cool. The largest board needs so many colors that
            a mood shows less there.
          </p>
        </Fold>
      </Group>
      <Group title="While you play">
        <Fold name="help" icon="hint" title="Hints, undo and restart">
          <p>
            A hint shows two tiles to swap. Restart repeats the opening, and Shuffle draws another
            puzzle in Zen and shared puzzles. Back to start keeps your game.
          </p>
        </Fold>
        <Fold name="help" icon="patterns" title="Tile patterns and gaps">
          <Lesson />
          <p>Settings can also close the gaps, so that the tiles touch while you play.</p>
        </Fold>
        <Fold name="help" icon="keyboard" title="Keyboard shortcuts">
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
      <Group title="With a friend">
        <Fold name="help" icon="person" title="Play with a friend">
          <p>
            Share a gradient you solved, and your fingerprint can travel in the link. Once your
            friend has solved it too, they see both side by side: two ways to the same picture.
          </p>
        </Fold>
        <Fold name="help" icon="share" title="Compare with a friend">
          <p>
            On Me under Finds, choose Compare with a friend and share the link. Your friend opens it
            and sees your numbers and badges beside their own. With Send yours back, you see theirs
            too.
          </p>
          {link('#me/finds', 'See your finds')}
        </Fold>
        <Fold name="help" icon="home" title="Open a copied link">
          <p>
            An iPhone or iPad opens every link in the browser, not in the game on your Home Screen.
            So copy the link, open the game there and choose Open a copied link at the end of the
            start screen.
          </p>
        </Fold>
      </Group>
      <Group title="After a gradient">
        <Fold name="help" icon="star" title="Score">
          <p>
            Fewer swaps bring more points, up to 1000. Each hint costs two extra swaps. Undone swaps
            still count.
          </p>
          {picture(<Points points={850} about="10 swaps" />)}
        </Fold>
        <Fold name="help" icon="turn" title="Fingerprint">
          <p>
            Every swap leaves a line from tile to tile. So each way home looks different. In a duet
            swap one swap brings two tiles home. Once today’s Daily is solved, tap its picture to
            see yours.
          </p>
          {picture(
            <Framed puzzle={sample.puzzle}>
              <Lines item={sample} />
            </Framed>,
          )}
        </Fold>
        <Fold name="help" icon="more" title="The three marks">
          <p>
            Solved, without hints, perfect. They add up over all your solves of a gradient with a
            score.
          </p>
          {picture(<Marks reached={[true, true, false]} />)}
        </Fold>
      </Group>
      <Group title="Your days">
        <Fold name="help" icon="calendar" title="Days played and streak">
          <p>
            Each day you solve a gradient counts as played, and that number only grows. The streak
            counts the days in a row on which you solved the Daily.
          </p>
        </Fold>
        <Fold name="help" icon="back" title="Catching up">
          <p>
            Every older Daily stays open. It does not extend the streak, except for one repair a
            week.
          </p>
          {link('#me/calendar', 'See older days')}
        </Fold>
        <Fold name="help" icon="download" title="Last month">
          <p>Me keeps a poster with every gradient you solved last month. It is under Days.</p>
          {link('#me/days', 'See your days')}
        </Fold>
      </Group>
      <Group title="Your collection">
        <Fold name="help" icon="full" title="Your picture">
          <p>Every gradient you solve adds one tile. The picture grows for as long as you play.</p>
          {picture(<Canvas drawing={drawing} />)}
          {link('#me', 'See your picture')}
        </Fold>
        <Fold name="help" icon="contrast" title="Colors">
          <p>The corners of each gradient you solve find their places on a map of named colors.</p>
          {picture(<ColorMap found={found} />)}
          {link('#me/colors', 'See your colors')}
        </Fold>
        <Fold name="help" icon="heart" title="Seasons">
          <p>Every day you play hangs one gradient on the page of its season.</p>
          {picture(<Page pieces={samples.slice(0, pageSize).map((puzzle) => ({ puzzle }))} />)}
          {link('#me/seasons', 'See your seasons')}
        </Fold>
        <Fold name="help" icon="lock" title="Badges">
          <p>Badges come with playing. Some are hidden until you find them.</p>
          {link('#me/badges', 'See your badges')}
        </Fold>
      </Group>
      <Group title="Share and make">
        <Fold name="help" icon="share" title="Share, card and sticker">
          <p>
            After a win, share the puzzle or save it as a picture, a greeting card or a sticker. A
            Daily also makes a picture with its number, your score and your name.
          </p>
        </Fold>
        <Fold name="help" icon="person" title="Make your own">
          <p>
            A photo, a birthday or four colors you pick become a gradient to play and share. You
            find it below the sizes of Zen.
          </p>
        </Fold>
        <Fold name="help" icon="mix" title="Mix with">
          <p>Two gradients of your gallery become a new one. Open one of them and choose Mix.</p>
          {link('#me/gallery', 'See your gallery')}
        </Fold>
      </Group>
      <Group title="What’s new">
        {news.map(({ month, lines }) => (
          <Fold key={month} name="help" icon="star" title={month}>
            <ul>
              {lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </Fold>
        ))}
      </Group>
    </Sheet>
  );
}
