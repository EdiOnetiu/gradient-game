import { useMemo, useState } from 'react';
import { saveCanvas } from '../Artwork';
import { badgesOf } from '../saved/badgeRules';
import { mosaicOf } from '../engine/mosaic';
import Full from './Full';
import styles from '../Game.module.css';
import Icon from '../Icon';
import { inOrder } from '../saved/stats';
import type { Play } from '../useGame';

type Drawing = ReturnType<typeof mosaicOf>;

function paint(canvas: HTMLCanvasElement | null, { width, height, tiles }: Drawing, size = 1) {
  const context = canvas?.getContext('2d');
  if (!canvas || !context) throw Error('Canvas unavailable');
  canvas.width = width * size;
  canvas.height = height * size;
  for (const { x, y, color } of tiles) {
    context.fillStyle = `rgb(${color.join(',')})`;
    context.fillRect(x * size, y * size, size, size);
  }
  return canvas;
}

// One pixel per tile, scaled up by CSS.
export const Canvas = ({ drawing }: { drawing: Drawing }) => (
  <canvas
    ref={(node) => {
      if (node?.getContext('2d')) paint(node, drawing);
    }}
    width={drawing.width}
    height={drawing.height}
    aria-hidden="true"
  />
);

// Every solve adds a tile to one picture that grows for as long as you play.
export default function Mosaic({ play: { after } }: { play: Play }) {
  const { solves } = after;
  const [wide, setWide] = useState(false);
  const [notice, setNotice] = useState('');
  const drawing = useMemo(
    () => mosaicOf(inOrder(solves).map(({ puzzle }) => puzzle.colors)),
    [solves],
  );
  const complete = useMemo(() => badgesOf(after)[0]!.step > 0, [after]);
  const count = solves.length;
  const longest = Math.max(drawing.width, drawing.height);
  return (
    <section aria-label="Your picture">
      <div className={styles.part}>
        <h3>Your picture</h3>
      </div>
      {count ? (
        <div className={styles.mosaic}>
          <button
            aria-label={`Your picture, ${count} ${count === 1 ? 'tile' : 'tiles'}`}
            aria-haspopup="dialog"
            data-complete={complete}
            onClick={() => setWide(true)}
          >
            <Canvas drawing={drawing} />
          </button>
          <p>
            {new Intl.NumberFormat('en-GB').format(count)} {count === 1 ? 'gradient' : 'gradients'}
          </p>
        </div>
      ) : (
        <p className={styles.empty}>Your first gradient begins it</p>
      )}
      {wide && (
        <Full
          close={() => {
            setWide(false);
            setNotice('');
          }}
          action={
            <>
              <button
                onClick={() =>
                  setNotice(
                    saveCanvas(
                      () =>
                        paint(
                          document.createElement('canvas'),
                          drawing,
                          Math.max(1, Math.floor(2000 / longest)),
                        ),
                      'gradient-game-your-picture.png',
                    ),
                  )
                }
              >
                <Icon name="download" />
                Save
              </button>
              <p aria-live="polite">{notice}</p>
            </>
          }
        >
          <Canvas drawing={drawing} />
        </Full>
      )}
    </section>
  );
}
