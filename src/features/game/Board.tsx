import { useLayoutEffect, useRef, useState, type KeyboardEvent, type Ref } from 'react';
import type { initialState } from './engine/game';
import { afterglow, type Size } from './engine/afterglow';
import { isLocked } from './engine/puzzle';
import styles from './Game.module.css';

interface BoardProps {
  hint: typeof initialState.hint;
  size: Size;
  showNumbers: boolean;
  board: readonly number[];
  selected: number | null;
  phase: typeof initialState.phase;
  onSelect: (position: number) => void;
  firstMovable: Ref<HTMLButtonElement>;
}

export default function Board({
  hint,
  size,
  showNumbers,
  board,
  selected,
  phase,
  onSelect,
  firstMovable,
}: BoardProps) {
  const [active, setActive] = useState(0);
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
            const locked = isLocked(position, size);
            const hinted = hint?.includes(position);
            const disabled = phase !== 'playing' || locked;
            return (
              <div role="gridcell" key={col}>
                <button
                  ref={hint?.[0] === position ? suggested : position === 1 ? firstMovable : null}
                  data-hinted={hinted}
                  tabIndex={active === position ? 0 : -1}
                  aria-label={`${showNumbers ? `Home ${id + 1}, ` : ''}Row ${row + 1}, column ${col + 1}, red ${red}, green ${green}, blue ${blue}${locked ? ', locked' : ''}${hinted ? ', hinted' : ''}`}
                  aria-disabled={disabled}
                  aria-pressed={selected === position}
                  style={{ backgroundColor: 'rgb(' + color.join(', ') + ')' }}
                  onFocus={() => setActive(position)}
                  onClick={() => {
                    if (!disabled) onSelect(position);
                  }}
                >
                  {showNumbers && <span>{id + 1}</span>}
                  {(locked || selected === position) && (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinejoin="round"
                    >
                      {locked ? (
                        <path d="M5 7V5a3 3 0 0 1 6 0v2M3 7h10v7H3z" />
                      ) : (
                        <path d="m2 8 4 4 8-8" />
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
