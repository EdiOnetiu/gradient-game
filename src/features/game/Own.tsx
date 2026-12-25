import { useRef, useState, type ChangeEvent } from 'react';
import { birthdayName, birthdayPuzzle } from './birthdays';
import { DayPicker, isDay, noDay } from './me/Birthday';
import type { Choice, Size } from './engine/generate';
import type { Color } from './engine/gradient';
import { cornersFrom, ownPuzzle } from './engine/own';
import styles from './Game.module.css';
import { Group } from './Group';
import Icon from './Icon';
import { cornersOf } from './saved/storage';
import { Sheet } from './Sheet';
import { Framed } from './Thumb';

const places = ['Top left', 'Top right', 'Bottom left', 'Bottom right'];
const split = (corners: string) => corners.match(/.{6}/g)!;

// The colors of the four quarters. The photo is only read here and never leaves the device.
async function quartersOf(file: File) {
  const bitmap = await createImageBitmap(file);
  const side = 16;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, side, side);
  bitmap.close();
  const { data } = ctx.getImageData(0, 0, side, side);
  const quarters: Color[][] = [[], [], [], []];
  for (let i = 0; i < side * side; i++) {
    const quarter = Number(i % side >= side / 2) + 2 * Number(i >= (side * side) / 2);
    quarters[quarter]!.push([data[4 * i]!, data[4 * i + 1]!, data[4 * i + 2]!]);
  }
  return quarters;
}

// Colors from a photo, a birthday or chosen one by one. The result plays like a shared puzzle.
function Choices({ size }: { size: Choice }) {
  const input = useRef<HTMLInputElement>(null);
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 32));
  const [date, setDate] = useState(noDay);
  const usual: Size = size === 'any' ? '5x5' : size;
  const [own, setOwn] = useState<{ corners: string[]; size: Size }>(() => ({
    corners: ['35236f', 'da3466', '27c1c9', 'ffd572'],
    size: usual,
  }));
  const [notice, setNotice] = useState('');
  const puzzle = ownPuzzle(own.corners, own.size, seed);
  // Only colors that were too much alike move.
  const moved = puzzle && cornersOf(puzzle.id) !== own.corners.join('');
  const take = (corners: string[], one = usual) => {
    setOwn({ corners, size: one });
    setNotice('');
  };

  async function open({ target }: ChangeEvent<HTMLInputElement>) {
    const [file] = target.files ?? [];
    if (!file) return;
    try {
      const corners = cornersFrom(await quartersOf(file), usual);
      if (corners) take(corners);
      else setNotice('This photo has too little color. Try another one.');
    } catch {
      setNotice('This file could not be opened as a photo.');
    }
    // Lets the same file be chosen again.
    target.value = '';
  }

  return (
    <div className={styles.making}>
      <div className={styles.own}>
        <div>{puzzle && <Framed puzzle={puzzle} />}</div>
        <div className={styles.controls}>
          {puzzle && (
            <a className={styles.start} href={'?puzzle=' + puzzle.id}>
              <Icon name="play" />
              Play {puzzle.width}×{puzzle.height}
            </a>
          )}
          <p aria-live="polite">
            {notice ||
              (puzzle
                ? moved && 'Some colors were changed, so every tile looks different.'
                : 'These colors make tiles look alike. Change one of them.')}
          </p>
        </div>
      </div>
      <Group title="From a photo">
        <div className={styles.rows}>
          <button onClick={() => input.current?.click()}>
            <Icon name="upload" />
            Choose a photo
          </button>
        </div>
        <input ref={input} type="file" accept="image/*" hidden aria-label="Photo" onChange={open} />
        <p>The photo never leaves this device.</p>
      </Group>
      <Group title="From a birthday">
        <DayPicker {...date} change={setDate} />
        <div className={styles.rows}>
          <button
            disabled={!isDay(date)}
            onClick={() =>
              isDay(date) && take(split(cornersOf(birthdayPuzzle(date.month, date.day).id)), '5x5')
            }
          >
            <Icon name="calendar" />
            Use {isDay(date) ? birthdayName(date.month, date.day) : 'this birthday'}
          </button>
        </div>
      </Group>
      <Group title="Pick four colors">
        <div className={styles.colors}>
          {places.map((place, i) => (
            <label key={place}>
              <input
                type="color"
                value={'#' + own.corners[i]}
                onChange={({ target }) =>
                  take(own.corners.map((one, n) => (n === i ? target.value.slice(1) : one)))
                }
              />
              {place}
            </label>
          ))}
        </div>
      </Group>
    </div>
  );
}

export default function Own(props: Parameters<typeof Choices>[0]) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className={styles.quiet}
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        Make your own
      </button>
      <Sheet title="Make your own" dialog={dialog} onClose={() => setOpen(false)}>
        {open && <Choices {...props} />}
      </Sheet>
    </>
  );
}
