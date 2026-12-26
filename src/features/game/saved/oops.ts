import { openingOf } from '../engine/puzzleId';
import { weekOf } from '../engine/daily';
import { localDay, today } from './clock';
import { isOwnBirthday, records, type Piece } from './progress';
import { oopsOn } from './oopsSwitch';
import { savedProfile, savedSeen, saveSeen, type Profile } from './storage';

// What a replay of one game tells. Swaps that were taken back are not part of it.
function replay({ puzzle, history }: Piece) {
  const board = [...openingOf(puzzle)];
  const isHome = (place: number) => board[place] === place;
  let wrong = board.filter((tile, i) => tile !== i).length;
  let firstHome = Infinity;
  let missed = false;
  let dropped = 0;
  let back = 0;
  let row = 0;
  let longest = 0;
  let last = '';
  history.forEach(([a, b], i) => {
    const pair = Math.min(a, b) + ' ' + Math.max(a, b);
    row = pair === last ? row + 1 : 1;
    last = pair;
    longest = Math.max(longest, row);
    // There and back is one time, so a third swap begins the next one.
    if (row % 2 === 0) back++;
    const almost = wrong === 2;
    const left = Number(isHome(a)) + Number(isHome(b));
    if (left === 2) dropped++;
    [board[a], board[b]] = [board[b]!, board[a]!];
    const arrived = Number(isHome(a)) + Number(isHome(b));
    if (arrived) firstHome = Math.min(firstHome, i);
    wrong += left - arrived;
    missed ||= almost && wrong > 0;
  });
  return { longest, back, firstHome, missed, dropped };
}

type Game = Piece &
  ReturnType<typeof replay> & {
    day: string;
    // Null in Zen, which keeps no score.
    points: number | null;
    // The score of the game before it, and the one this gradient had the last time.
    last: number | undefined;
    before: number;
  };
type Rule = [
  id: string,
  name: string,
  rule: string,
  line: string,
  corners: string,
  symbol: string,
  earns: (game: Game) => boolean,
];

const rules: Rule[] = [
  [
    'are-we-there-yet',
    'Are We There Yet?',
    'Swap the same two tiles three times in a row.',
    'Left, right, left. They looked good on both sides, to be fair.',
    'bf1950 5335b6 d1b40c 0273b0',
    'M4 8h15l-3-3M20 16H5l3 3',
    ({ longest }) => longest >= 3,
  ],
  [
    'second-guesser',
    'Second-Guesser',
    'Use Undo ten times in one gradient.',
    'You changed your mind, and then you changed it back.',
    '5f31b2 068374 ab3480 d5af07',
    'M8 14L3 9l5-5M3 9h11a6 6 0 0 1 0 12h-3',
    ({ undos }) => undos >= 10,
  ],
  [
    'phone-a-friend',
    'Phone a Friend',
    'Use six hints in one gradient.',
    'Asking for help is a skill too. You are very skilled.',
    '026546 d0b913 1f4f8a 068081',
    'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7A2 2 0 0 1 22 16.9z',
    ({ hints }) => hints >= 6,
  ],
  [
    'one-job',
    'One Job',
    'Be one swap from the finish, and make a different swap.',
    'It was right there. It waved at you.',
    'e6ba01 c6311e 822682 3a3fa0',
    'M4 4h16v16H4zM9 9l6 6M15 9l-6 6',
    ({ missed }) => missed,
  ],
  [
    'so-beautiful-so-wrong',
    'So Beautiful, So Wrong',
    'Solve a gradient with fewer than 400 points. Zen does not count.',
    'It hangs a little crooked. We like it that way.',
    'ff8fb0 7a5ad8 c0305a 3f4fb0',
    'M4 7l14-3 3 13-14 3zM8.5 16l3-5.5 3 3 2-2.5 1.5 3',
    ({ points }) => points !== null && points < 400,
  ],
  [
    'it-was-better-before',
    'It Was Better Before',
    'Solve a gradient again, with fewer points than before. Zen does not count.',
    'The first one was art. This one is modern art.',
    'cfb204 1b7d3f bd4016 5a2f7a',
    'M2 7l7 7 4-4 8 8M15 18h6v-6',
    ({ points, before }) => points !== null && points < before,
  ],
  [
    'wrong-foot',
    'Wrong Foot',
    'Bring no tile home with your first three swaps.',
    'A slow start is still a start.',
    '157493 44b7a7 6a2f6a e67191',
    'M8.5 2.5c3 0 4 3 3.5 6l-.7 4.5H7L5.5 9c-.6-3.5.5-6.5 3-6.5zM7.3 16h4v3a2 2 0 0 1-4 0zM16 8v8M19 11v6',
    ({ history, minimum, firstHome }) => history.length > minimum && firstHome >= 3,
  ],
  [
    'butterfingers',
    'Butterfingers',
    'Swap two tiles that were both already right, twice in one gradient.',
    'Two at once. That takes a special kind of talent.',
    'ccb344 c37300 941d53 6c2fa0',
    'M4 3h6.5v6.5H4zM14 11.5l6 2.5-2.5 6-6-2.5zM7 13v4M17 3.5v4',
    ({ dropped }) => dropped >= 2,
  ],
  [
    'unlucky-thirteen',
    'Unlucky Thirteen',
    'Solve a 4×4 in exactly 13 swaps.',
    'One more, or one less, and nobody would have noticed.',
    '1a6a4a 3f2f7a 6ab03a d83f8f',
    'M4 7.5L7.5 5v14M13 6.5c4.5-4 9 3.5 2 5 8 .5 5 10.5-2.5 6',
    ({ puzzle, history }) => puzzle.width === 4 && puzzle.height === 4 && history.length === 13,
  ],
  [
    'there-is-a-button',
    'There Is a Button for That',
    'Swap two tiles straight back by hand, three times in one gradient.',
    'Undo sends its regards.',
    '3f3fa8 be2558 008787 c8b127',
    'M3 3h18v18H3zM15.5 15.5L9 9M9 14V9h5',
    ({ back }) => back >= 3,
  ],
  [
    'monday',
    'Monday',
    'Solve a gradient on a Monday with fewer than 600 points. Zen does not count.',
    'It was not you. It was Monday.',
    '5a4a6a 995535 3a4f7a dabc67',
    'M4 9h13v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM17 10h1a3 3 0 0 1 0 6h-1M8 3v2.5M13 3v2.5',
    ({ points, day }) => points !== null && points < 600 && weekOf(day)[0] === day,
  ],
  [
    'hero-of-yesterday',
    'Hero of Yesterday',
    'Get 1000 points, and fewer than 600 in the very next gradient. Zen does not count.',
    'Even crowns slip sometimes.',
    '961b47 debd0d 4a1f6a c05522',
    'M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z',
    ({ points, last }) => points !== null && points < 600 && last === 1000,
  ],
];

// Funny badges for games that went wrong, with the moment of the first such game. Only earned
// ones, because nobody should know about the others. One kept from before may have no such game.
export function oopsOf(solves: readonly Piece[], profile: Profile, kept: readonly string[] = []) {
  if (!oopsOn) return [];
  const found = new Map<string, Piece>();
  const scores = new Map<string, number>();
  let last: number | undefined;
  for (const solve of [...solves].sort((a, b) => a.at - b.at)) {
    const { mode, puzzle, score, on, at } = solve;
    // The own birthday is always perfect.
    if (isOwnBirthday(mode, puzzle.id, profile)) continue;
    const scored = mode !== 'Zen';
    const game = {
      ...solve,
      ...replay(solve),
      day: on ?? localDay(at),
      points: scored ? score : null,
      last,
      before: scores.get(puzzle.id) ?? 0,
    };
    for (const [id, , , , , , earns] of rules)
      if (!found.has(id) && earns(game)) found.set(id, solve);
    if (!scored) continue;
    last = score;
    scores.set(puzzle.id, score);
  }
  return rules.flatMap(([id, name, rule, line, corners, symbol], i) => {
    const solve = found.get(id);
    if (!solve && !kept.includes(id)) return [];
    // Crooked on purpose, to one side and the other in turn.
    const tilt = i % 2 ? 4 : -5;
    return [{ id, name, rule, line, corners: corners.replaceAll(' ', ''), symbol, solve, tilt }];
  });
}
export type Oops = ReturnType<typeof oopsOf>[number];

// The ones that were not kept yet, which stay from now on.
export function announceOops({ solves, oops } = records(today())) {
  const news = oopsOf(solves, savedProfile()).filter(({ id }) => !oops.includes(id));
  if (news.length) keepOops(news.map(({ id }) => id));
  return news;
}

export function keepOops(more: readonly string[] = []) {
  const { oops = [] } = savedSeen();
  if (more.length) saveSeen({ oops: [...new Set([...oops, ...more])] });
}
