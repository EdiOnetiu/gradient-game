import { useState, type KeyboardEvent, type Ref } from 'react';
import type { initialState } from './engine/game';
import { isLocked, tileColor } from './engine/puzzle';
import styles from './Game.module.css';

interface BoardProps {
  showNumbers: boolean;
  board: readonly number[];
  selected: number | null;
  phase: typeof initialState.phase;
  onSelect: (position: number) => void;
  firstMovable: Ref<HTMLButtonElement>;
}

export default function Board({
  showNumbers,
  board,
  selected,
  phase,
  onSelect,
  firstMovable,
}: BoardProps) {
  const [active, setActive] = useState(0);
  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const col = active % 6;
    let next = active;
    switch (event.key) {
      case 'ArrowLeft':
        if (col > 0) next--;
        break;
      case 'ArrowRight':
        if (col < 5) next++;
        break;
      case 'ArrowUp':
        next -= 6;
        break;
      case 'ArrowDown':
        next += 6;
        break;
      case 'Home':
        next -= col;
        break;
      case 'End':
        next += 5 - col;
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
      {Array.from({ length: 6 }, (_, row) => (
        <div role="row" key={row}>
          {board.slice(row * 6, row * 6 + 6).map((id, col) => {
            const position = row * 6 + col;
            const color = tileColor(id);
            const [red, green, blue] = color.slice(4, -1).split(', ');
            const locked = isLocked(position);
            const disabled = phase !== 'playing' || locked;
            return (
              <div role="gridcell" key={col}>
                <button
                  ref={position === 1 ? firstMovable : null}
                  tabIndex={active === position ? 0 : -1}
                  aria-label={`${showNumbers ? `Home ${id + 1}, ` : ''}Row ${row + 1}, column ${col + 1}, red ${red}, green ${green}, blue ${blue}${locked ? ', locked' : ''}`}
                  aria-disabled={disabled}
                  aria-pressed={selected === position}
                  style={{ backgroundColor: color }}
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
