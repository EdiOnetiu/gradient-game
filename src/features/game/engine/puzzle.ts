export const initialConfig = Array.from({ length: 36 }, (_, index) => {
  const row = Math.floor(index / 6);
  const col = index % 6;
  return `rgb(${50 + row * 40}, ${50 + (row + col) * 10}, ${50 + col * 40})`;
});

export function isLocked(position: number) {
  return position === 0 || position === 5 || position === 30 || position === 35;
}
export function swap(board: readonly string[], a: number, b: number) {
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

export function isSolved(board: readonly string[]) {
  return (
    board.length === initialConfig.length && initialConfig.every((color, i) => board[i] === color)
  );
}
