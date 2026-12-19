export const home: readonly number[] = Array.from({ length: 36 }, (_, id) => id);

export function tileColor(id: number) {
  const row = Math.floor(id / 6);
  const col = id % 6;
  return `rgb(${50 + row * 40}, ${50 + (row + col) * 10}, ${50 + col * 40})`;
}

export function isLocked(position: number) {
  return position === 0 || position === 5 || position === 30 || position === 35;
}

export function swap(board: readonly number[], a: number, b: number) {
  const first = board[a];
  const second = board[b];
  if (first === undefined || second === undefined) {
    throw new RangeError(`Missing tile for swap at ${a} and ${b}`);
  }
  const next = board.slice();
  next[a] = second;
  next[b] = first;
  return next;
}

export function isSolved(board: readonly number[]) {
  return board.length === home.length && home.every((id) => board[id] === id);
}
