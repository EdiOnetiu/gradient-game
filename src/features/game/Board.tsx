import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type Ref,
} from 'react';
import type { initialState } from './engine/game';
import { afterglow, type Size } from './engine/afterglow';
import { isLocked } from './engine/puzzle';
import styles from './Game.module.css';

interface BoardProps {
  hint: typeof initialState.hint;
  size: Size;
  showNumbers: boolean;
  patterns: boolean;
  board: readonly number[];
  selected: number | null;
  phase: typeof initialState.phase;
  onSelect: (position: number, from?: number) => void;
  firstMovable: Ref<HTMLButtonElement>;
}

export default function Board({
  hint,
  size,
  showNumbers,
  patterns,
  board,
  selected,
  phase,
  onSelect,
  firstMovable,
}: BoardProps) {
  const [active, setActive] = useState(0);
  const pointer = useRef<{ id: number; x: number; y: number; rect: DOMRect } | null>(null);
  const skipClick = useRef(false);
  const [drag, setDrag] = useState<{ from: number; to: number | null } | null>(null);

  const grid = useRef<HTMLDivElement>(null);
  const previous = useRef(board);
  const dropped = useRef<number | null>(null);
  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = board;
    const skip = dropped.current;
    dropped.current = null;
    if (old === board || phase === 'preview') return;
    const changed = board.flatMap((id, i) => (old[i] === id ? [] : [i]));
    if (changed.length !== 2) return;

    // Keep focus and hit testing on the stationary buttons.
    const buttons = grid.current!.querySelectorAll('button');
    const faces = changed
      .filter((i) => i !== skip)
      .map((i) => {
        const face = buttons[i]!.querySelector<HTMLElement>('[data-face]')!;
        const from = old.indexOf(board[i]!);
        face.style.setProperty('--dx', String((from % size) - (i % size)));
        face.style.setProperty('--dy', String(Math.floor(from / size) - Math.floor(i / size)));
        face.dataset.glide = '';
        const clear = () => delete face.dataset.glide;
        const animation = face.getAnimations?.()[0];
        if (animation) void animation.finished.then(clear, clear);
        else clear();
        return clear;
      });
    return () => faces.forEach((clear) => clear());
  }, [board, phase, size, selected, drag]);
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
      onSelect(to, from);
    }
  }

  const suggested = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (hint) suggested.current?.focus();
  }, [hint]);
  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const col = active % size;
    let next = active;
    switch (event.key) {
      case 'ArrowLeft':
        if (col > 0) next--;
        break;
      case 'ArrowRight':
        if (col < size - 1) next++;
        break;
      case 'ArrowUp':
        next -= size;
        break;
      case 'ArrowDown':
        next += size;
        break;
      case 'Home':
        next -= col;
        break;
      case 'End':
        next += size - 1 - col;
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
      ref={grid}
      role="grid"
      data-solved={phase === 'won'}
      aria-label="Gradient puzzle"
      className={styles.grid}
      onKeyDown={navigate}
    >
      {Array.from({ length: size }, (_, row) => (
        <div role="row" key={row}>
          {board.slice(row * size, row * size + size).map((id, col) => {
            const position = row * size + col;
            const color = afterglow[size][id]!;
            const [red, green, blue] = color;
            const dots = (id % size) + 1;
            const bars = Math.floor(id / size) + 1;
            const marks = patterns
              ? `, ${dots} dot${dots === 1 ? '' : 's'}, ${bars} bar${bars === 1 ? '' : 's'}`
              : '';
            const face = (
              <>
                {patterns && (
                  <svg className={styles.marks} viewBox="0 0 32 20" aria-hidden="true">
                    {Array.from({ length: dots }, (_, i) => (
                      <circle key={i} cx={16 + (i - (dots - 1) / 2) * 5} cy="5" r="2" />
                    ))}
                    {Array.from({ length: bars }, (_, i) => (
                      <rect
                        key={i}
                        x={14.5 + (i - (bars - 1) / 2) * 5}
                        y="10"
                        width="3"
                        height="7"
                        rx="1"
                      />
                    ))}
                  </svg>
                )}
                {showNumbers && <span data-number="">{id + 1}</span>}
              </>
            );
            const locked = isLocked(position, size);
            const hinted = hint?.includes(position);
            const disabled = phase !== 'playing' || locked;
            return (
              <div role="gridcell" key={col}>
                <button
                  ref={hint?.[0] === position ? suggested : position === 1 ? firstMovable : null}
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
                  aria-label={`${showNumbers ? `Home ${id + 1}, ` : ''}Row ${row + 1}, column ${col + 1}${marks}, red ${red}, green ${green}, blue ${blue}${locked ? ', locked' : ''}${hinted ? ', hinted' : ''}`}
                  aria-disabled={disabled}
                  aria-pressed={selected === position}
                  style={{ backgroundColor: 'rgb(' + color.join(', ') + ')' }}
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
                    if (!disabled) onSelect(position);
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
                  {phase !== 'won' && (locked || selected === position) && (
                    <svg
                      className={locked && !patterns ? styles.lock : undefined}
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      {locked ? (
                        <>
                          <rect width="18" height="11" x="3" y="11" rx="2" />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </>
                      ) : (
                        <path d="M20 6 9 17l-5-5" />
                      )}
                    </svg>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
