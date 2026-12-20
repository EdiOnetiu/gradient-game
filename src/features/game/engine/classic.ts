export function hintFor(board: readonly number[]) {
  const position = board.findIndex((tile, i) => tile !== i);
  return position === -1 ? null : ([position, board.indexOf(position)] as const);
}

export function minimumMoves(board: readonly number[]) {
  // Each permutation cycle of length n takes exactly n - 1 swaps.
  const seen = new Set<number>();
  let moves = 0;
  for (const start of board) {
    if (seen.has(start)) continue;
    seen.add(start);
    for (let next = board[start]!; !seen.has(next); next = board[next]!) {
      seen.add(next);
      moves++;
    }
  }
  return moves;
}

export function classicScore(target: number, moves: number, undos: number, hints: number) {
  return Math.round((1000 * target) / (moves + undos + 2 * hints));
}
