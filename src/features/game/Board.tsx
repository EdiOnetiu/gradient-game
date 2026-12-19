import { useState, type KeyboardEvent, type Ref } from 'react';
import { isLocked, tileColor } from './engine/puzzle';
import styles from './Game.module.css';

interface BoardProps {
  board: readonly number[];
  selected: number | null;
  playing: boolean;
  onSelect: (position: number) => void;
  firstMovable: Ref<HTMLButtonElement>;
}

export default function Board({ board, selected, playing, onSelect, firstMovable }: BoardProps) {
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
    <div role="grid" aria-label="Gradient puzzle" className={styles.grid} onKeyDown={navigate}>
      {Array.from({ length: 6 }, (_, row) => (
        <div role="row" key={row}>
          {board.slice(row * 6, row * 6 + 6).map((id, col) => {
            const position = row * 6 + col;
            const color = tileColor(id);
            const [red, green, blue] = color.slice(4, -1).split(', ');
            const locked = isLocked(position);
            const disabled = !playing || locked;
            return (
              <div role="gridcell" key={col}>
                <button
                  ref={position === 1 ? firstMovable : null}
                  tabIndex={active === position ? 0 : -1}
                  aria-label={`Row ${row + 1}, column ${col + 1}, red ${red}, green ${green}, blue ${blue}${locked ? ', locked' : ''}`}
                  aria-disabled={disabled}
                  aria-pressed={selected === position}
                  style={{ backgroundColor: color }}
                  onFocus={() => setActive(position)}
                  onClick={() => {
                    if (!disabled) onSelect(position);
                  }}
                >
                  {locked && <span aria-hidden="true">x</span>}
                </button>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
