import { blendCorners, type Color } from './gradient';
import { randomDraws, shuffle } from './puzzle';

export interface Puzzle {
  id: string;
  width: number;
  height: number;
  colors: readonly Color[];
  locks: 'corners' | 'edge';
  seed: number;
}

const sizes = ['4x4', '5x5', '6x6', '7x7', '8x8', '4x6'];

// Links and saves are untrusted, so anything but a valid ID returns null.
// v3-<width>x<height>-<corners>-<locks>-<seed>. See ADR 0005.
export function parsePuzzle(id: string): Puzzle | null {
  const match = /^v3-(\dx\d)-([0-9a-f]{24})-([ce])-(0|[1-9]\d{0,9})$/.exec(id);
  if (!match) return null;
  const [, size = '', corners = '', locks, digits] = match;
  const seed = Number(digits);
  if (!sizes.includes(size) || seed > 0xffffffff) return null;
  // A narrow board would have too few tiles left to move.
  if (size === '4x6' && locks === 'e') return null;
  const width = Number(size[0]);
  const height = Number(size[2]);
  const corner = (index: number): Color => {
    const channel = (offset: number) => parseInt(corners.slice(offset, offset + 2), 16);
    return [channel(index * 6), channel(index * 6 + 2), channel(index * 6 + 4)];
  };
  const colors = blendCorners([corner(0), corner(1), corner(2), corner(3)], width, height);
  return colors && { id, width, height, colors, locks: locks === 'e' ? 'edge' : 'corners', seed };
}

export function isLocked(
  { width, height, locks }: Pick<Puzzle, 'width' | 'height' | 'locks'>,
  position: number,
) {
  const col = position % width;
  const row = Math.floor(position / width);
  const side = col === 0 || col === width - 1;
  const end = row === 0 || row === height - 1;
  return locks === 'edge' ? side || end : side && end;
}

export function solutionOf({ colors }: Pick<Puzzle, 'colors'>): readonly number[] {
  return colors.map((_, id) => id);
}

// The same gradient and locks with another opening.
export function reseed({ id, width, height, colors, locks }: Puzzle, seed: number): Puzzle {
  return { id: id.replace(/\d+$/, String(seed)), width, height, colors, locks, seed };
}

export function openingOf(puzzle: Puzzle) {
  const home = solutionOf(puzzle);
  const movable = home.filter((position) => !isLocked(puzzle, position));
  return shuffle(home, movable, randomDraws(puzzle.seed));
}
