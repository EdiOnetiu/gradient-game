import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from 'react';
import type { initialState } from './engine/game';
import { lockColor } from './engine/gradient';
import { isLocked, type Puzzle } from './engine/puzzleId';
import styles from './Game.module.css';

interface BoardProps {
  hint: typeof initialState.hint;
  puzzle: Puzzle;
  showNumbers: boolean;
  patterns: boolean;
  // Tiles that touch.
  gapless: boolean;
  cornersOnly: boolean;
  board: readonly number[];
  selected: number | null;
  phase: typeof initialState.phase;
  onSelect: (position: number, from?: number) => void;
  firstMovable: Ref<HTMLButtonElement>;
  // A perfect one hangs in a frame that runs through the colors of its corners.
  perfect?: boolean;
  // A new board: its tiles come from the top left to the bottom right until the first touch.
  arriving?: boolean;
  settle?: () => void;
  // What lies on top.
  children?: ReactNode;
  // The button below that turns the picture.
  turn?: ReactNode;
}

// A locked tile answers a tap. The style sheet leaves it still where motion is reduced.
function shake(tile: HTMLElement) {
  delete tile.dataset.shake;
  // Reading the layout lets the same animation start again.
  void tile.offsetWidth;
  tile.dataset.shake = '';
}

// After the last swap the lines close from this tile outwards. Only a win on screen gets here, so
// a solved board that opens again shows its picture at once.
function wave(grid: HTMLElement, from: number, width: number) {
  const tiles = [...grid.querySelectorAll('button')];
  const away = tiles.map((_, i) =>
    Math.hypot((i % width) - (from % width), Math.floor(i / width) - Math.floor(from / width)),
  );
  const furthest = Math.max(...away);
  tiles.forEach((tile, i) => tile.style.setProperty('--away', String(away[i]! / furthest)));
  grid.dataset.wave = 'lines';
}

// Rows of four, so that up to eight can be counted on a small tile.
export function Marks({ dots, bars }: { dots: number; bars: number }) {
  const x = (i: number) => 3 + (i % 4) * 6;
  const row = (i: number) => Math.floor(i / 4);
  const below = (row(dots - 1) + 1) * 6 + 1;
  return (
    <svg
      className={styles.marks}
      viewBox={`0 0 24 ${below + (row(bars - 1) + 1) * 8}`}
      aria-hidden="true"
    >
      {Array.from({ length: dots }, (_, i) => (
        <circle key={i} cx={x(i)} cy={3 + row(i) * 6} r="2.2" />
      ))}
      {Array.from({ length: bars }, (_, i) => (
        <rect key={i} x={x(i) - 1.5} y={below + row(i) * 8} width="3" height="6.5" rx="1" />
      ))}
    </svg>
  );
}

export default function Board({
  hint,
  puzzle,
  showNumbers,
  patterns,
  gapless,
  cornersOnly,
  board,
  selected,
  phase,
  onSelect,
  firstMovable,
  perfect = false,
  arriving = false,
  settle,
  children,
  turn,
}: BoardProps) {
  const { width, height, colors } = puzzle;
  // From the top right around to the top left.
  const corners = [width - 1, colors.length - 1, colors.length - width, 0, width - 1].map(
    (i) => 'rgb(' + colors[i]!.join(',') + ')',
  );
  const start = board.findIndex((_, position) => !isLocked(puzzle, position));
  const [active, setActive] = useState(0);
  const pointer = useRef<{ id: number; x: number; y: number; rect: DOMRect } | null>(null);
  const skipClick = useRef(false);
  const [drag, setDrag] = useState<{ from: number; to: number | null } | null>(null);

  const grid = useRef<HTMLDivElement>(null);
  const previous = useRef(board);
  const dropped = useRef<number | null>(null);
  // Where the last swap ended: the tile dropped on, or the second one tapped.
  const last = useRef(0);
  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = board;
    if (phase !== 'won') delete grid.current!.dataset.wave;
    const skip = dropped.current;
    dropped.current = null;
    if (old === board || phase === 'preview') return;
    const changed = board.flatMap((id, i) => (old[i] === id ? [] : [i]));
    if (changed.length !== 2) return;
    if (phase === 'won') {
      if (gapless) grid.current!.dataset.wave = 'none';
      else wave(grid.current!, last.current, width);
    }

    // Keep focus and hit testing on the stationary buttons.
    const buttons = grid.current!.querySelectorAll('button');
    const faces = changed
      .filter((i) => i !== skip)
      .map((i) => {
        const face = buttons[i]!.querySelector<HTMLElement>('[data-face]')!;
        const from = old.indexOf(board[i]!);
        face.style.setProperty('--dx', String((from % width) - (i % width)));
        face.style.setProperty('--dy', String(Math.floor(from / width) - Math.floor(i / width)));
        face.dataset.glide = '';
        const clear = () => delete face.dataset.glide;
        const animation = face.getAnimations?.()[0];
        if (animation) void animation.finished.then(clear, clear);
        else clear();
        return clear;
      });
    return () => faces.forEach((clear) => clear());
  }, [board, phase, width, selected, drag, gapless]);
  useEffect(() => {
    const board = grid.current!;
    // A fast touch drag can start a browser fling that swallows the next tap.
    function preventFling(event: TouchEvent) {
      if (pointer.current && skipClick.current && event.touches.length === 1 && event.cancelable)
        event.preventDefault();
    }
    board.addEventListener('touchmove', preventFling, { passive: false });
    return () => board.removeEventListener('touchmove', preventFling);
  }, []);

  function cancelDrag() {
    pointer.current = null;
    setDrag(null);
  }

  function track(event: PointerEvent<HTMLButtonElement>, from: number, release: boolean) {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    const { clientX: x, clientY: y } = event;
    const moved = skipClick.current || Math.hypot(x - start.x, y - start.y) >= 8;
    if (release) cancelDrag();
    if (!moved) return;
    skipClick.current = true;
    const target = document.elementFromPoint(x, y)?.closest('button[data-position]');
    const to =
      target && target !== event.currentTarget && target.getAttribute('aria-disabled') === 'false'
        ? Number(target.getAttribute('data-position'))
        : null;
    if (!release) {
      // Move only the lifted face between cells. Hit testing stays on the board.
      const { rect } = start;
      const touch = event.pointerType === 'touch';
      const left = touch ? x - rect.width / 2 : rect.left + x - start.x;
      const top = touch ? y - rect.height - 18 : rect.top + y - start.y - rect.height * 0.3;
      const style = event.currentTarget.style;
      if (!drag) style.setProperty('--tile-width', rect.width + 'px');
      style.setProperty(
        '--lift-x',
        Math.max(0, Math.min(left, window.innerWidth - rect.width)) + 'px',
      );
      style.setProperty(
        '--lift-y',
        Math.max(0, Math.min(top, window.innerHeight - rect.height)) + 'px',
      );
      if (drag?.to !== to) setDrag({ from, to });
    } else if (to !== null) {
      dropped.current = to;
      last.current = to;
      onSelect(to, from);
    }
  }

  const suggested = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (hint) suggested.current?.focus();
  }, [hint]);
  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const col = active % width;
    let next = active;
    switch (event.key) {
      case 'ArrowLeft':
        if (col > 0) next--;
        break;
      case 'ArrowRight':
        if (col < width - 1) next++;
        break;
      case 'ArrowUp':
        next -= width;
        break;
      case 'ArrowDown':
        next += width;
        break;
      case 'Home':
        next -= col;
        break;
      case 'End':
        next += width - 1 - col;
        break;
      case 'Escape':
        if (pointer.current) {
          skipClick.current = true;
          cancelDrag();
          return;
        }
        if (selected !== null) onSelect(selected);
        return;
      default:
        return;
    }
    event.preventDefault();
    event.currentTarget.querySelectorAll('button')[next]?.focus();
  }
  return (
    <div
      className={styles.frame}
      data-perfect={perfect}
      style={
        {
          width: `${Math.min(1, width / height) * 100}%`,
          '--corners': perfect ? corners.join(',') : undefined,
        } as CSSProperties
      }
    >
      <div
        ref={grid}
        role="grid"
        // Nothing below the fingerprint can take the focus.
        inert={!!children}
        data-solved={phase === 'won'}
        data-arriving={arriving || undefined}
        onPointerDownCapture={settle}
        onKeyDownCapture={settle}
        data-gapless={gapless}
        data-wide={width > 6}
        data-locks={puzzle.locks}
        aria-label="Gradient puzzle"
        className={styles.grid}
        onKeyDown={navigate}
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        {Array.from({ length: height }, (_, row) => (
          <div role="row" key={row}>
            {board.slice(row * width, (row + 1) * width).map((id, col) => {
              const position = row * width + col;
              const locked = isLocked(puzzle, position);
              const hidden = cornersOnly && !locked;
              const color = colors[id]!;
              const [red, green, blue] = color;
              const dots = (id % width) + 1;
              const bars = Math.floor(id / width) + 1;
              const marks = patterns
                ? `, ${dots} dot${dots === 1 ? '' : 's'}, ${bars} bar${bars === 1 ? '' : 's'}`
                : '';
              const look = hidden
                ? ', color hidden'
                : `${marks}, red ${red}, green ${green}, blue ${blue}`;
              const face = !hidden && (
                <>
                  {patterns && <Marks dots={dots} bars={bars} />}
                  {showNumbers && <span data-number="">{id + 1}</span>}
                </>
              );
              const hinted = hint?.includes(position);
              const disabled = phase !== 'playing' || locked;
              return (
                <div role="gridcell" key={col}>
                  <button
                    ref={
                      hint?.[0] === position ? suggested : position === start ? firstMovable : null
                    }
                    data-position={position}
                    data-drag={
                      drag?.from === position
                        ? 'source'
                        : drag?.to === position
                          ? 'target'
                          : undefined
                    }
                    data-hinted={hinted}
                    tabIndex={active === position ? 0 : -1}
                    aria-label={`${showNumbers ? `Home ${id + 1}, ` : ''}Row ${row + 1}, column ${col + 1}${look}${locked ? ', locked' : ''}${hinted ? ', hinted' : ''}`}
                    aria-disabled={disabled}
                    aria-pressed={selected === position}
                    data-hidden={hidden || undefined}
                    style={
                      {
                        backgroundColor: hidden ? undefined : 'rgb(' + color.join(', ') + ')',
                        '--place': (row + col) / (width + height - 2),
                      } as CSSProperties
                    }
                    onFocus={() => setActive(position)}
                    onPointerDown={(event) => {
                      if (disabled || !event.isPrimary || event.button !== 0) return;
                      skipClick.current = false;
                      pointer.current = {
                        id: event.pointerId,
                        x: event.clientX,
                        y: event.clientY,
                        rect: event.currentTarget.getBoundingClientRect(),
                      };
                      event.currentTarget.setPointerCapture(event.pointerId);
                    }}
                    onPointerMove={(event) => track(event, position, false)}
                    onPointerUp={(event) => track(event, position, true)}
                    onLostPointerCapture={(event) => {
                      if (pointer.current?.id === event.pointerId) cancelDrag();
                    }}
                    onClick={(event) => {
                      if (event.detail && skipClick.current) return;
                      if (!disabled) {
                        last.current = position;
                        onSelect(position);
                      } else if (locked && phase === 'playing') shake(event.currentTarget);
                    }}
                  >
                    {drag?.from === position ? (
                      <i aria-hidden="true" className={styles.lifted}>
                        {face}
                      </i>
                    ) : (
                      <span key={id} data-face="">
                        {face}
                      </span>
                    )}
                    {phase !== 'won' && locked && (
                      <svg
                        className={patterns ? undefined : styles.lock}
                        data-color={lockColor(color)}
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect width="18" height="11" x="3" y="11" rx="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {children}
      {turn}
    </div>
  );
}
