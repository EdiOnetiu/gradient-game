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
  return board.length === home.length && home.every((id) => board[id] === id);
}

const movable = home.filter((id) => !isLocked(id));

export function shuffleOpening(draw: () => number) {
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
  return swap(home, 1, 2);
}

export function createPuzzle(seed: number) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw new RangeError('Expected an unsigned 32-bit seed');
  // Mulberry32 and the draw order are part of the v1 replay format.
  let state = seed;
  const opening = shuffleOpening(() => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  });
  return { id: 'v1-' + seed, opening } as const;
}
