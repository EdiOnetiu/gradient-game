export function swap(board: readonly number[], a: number, b: number) {
  const next = board.slice();
  exchange(next, a, b);
  return next;
}

function exchange(board: number[], a: number, b: number) {
  const first = board[a];
  const second = board[b];
  if (first === undefined || second === undefined) {
    throw new RangeError(`Missing tile for swap at ${a} and ${b}`);
  }
  board[a] = second;
  board[b] = first;
}

export function isSolved(board: readonly number[]) {
  return board.length > 0 && board.every((id, i) => id === i);
}

// Fisher-Yates over the movable positions. Retries once, then swaps the first pair.
export function shuffle(
  home: readonly number[],
  movable: readonly number[],
  draw: () => number,
): readonly number[] {
  for (let attempt = 0; attempt < 2; attempt++) {
    const board = home.slice();
    for (let i = movable.length - 1; i > 0; i--) {
      const j = Math.floor(draw() * (i + 1));
      const a = movable[i],
        b = movable[j];
      if (a === undefined || b === undefined || j > i)
        throw new RangeError('Expected a draw in [0, 1)');
      exchange(board, a, b);
    }
    if (!isSolved(board)) return board;
  }
  const [first = -1, second = -1] = movable;
  return swap(home, first, second);
}

// Mulberry32. Its draw order is part of every puzzle version.
export function randomDraws(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
