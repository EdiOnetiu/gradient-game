import { beforeEach, expect, test, vi } from 'vitest';
import fixture from '../engine/fixtures/puzzles.json';
import { hintFor } from '../engine/classic';
import { birthdayPuzzle } from '../birthdays';
import { today } from './clock';
import { dailyOn } from '../daily';
import { beginAttempt, gameReducer, initialState, modes } from '../engine/game';
import { parsePuzzle } from '../engine/puzzleId';
import {
  announceBadges,
  moveFavorites,
  records,
  rememberDays,
  parseSolve,
  removeOldProgress,
  resetEverything,
  resetSolves,
  saveFavorite,
  syncProgress,
} from './progress';
import { savedProfile, savePreferences, saveProfile } from './storage';
import {
  challengeFromUrl,
  clearAttempt,
  loadAttempts,
  movesAtRisk,
  saveAttempt,
  waitingAttempt,
} from './attempts';
import { albumOf } from './album';
import { badgesOf } from './badgeRules';
import { addProgress, exportProgress, otherProfile, readProgress } from './saveFile';

beforeEach(() => localStorage.clear());

const easy = 'v3-4x4-35236fda346627c1c9ffd572-c-0';
const attemptKey = (mode: string) => 'gradient-game.attempt.v3.' + mode;
const savedModes = () => Object.keys(loadAttempts());

test('keeps one unfinished game per mode', () => {
  const start = beginAttempt('Shared', parsePuzzle('v3-4x6-35236fda346627c1c9ffd572-c-5')!);
  const shared = gameReducer(start, { type: 'drag', from: 1, position: 2 });
  const zen = beginAttempt('Zen', parsePuzzle(easy)!);
  expect(saveAttempt(shared)).toBe(true);
  expect(saveAttempt(zen)).toBe(true);
  expect(loadAttempts()).toEqual({ Shared: shared, Zen: zen });
  expect(clearAttempt('Zen')).toBe(true);
  expect(loadAttempts()).toEqual({ Shared: shared });
});

test('clears only the game this tab saved', () => {
  const game = beginAttempt('Classic', parsePuzzle(easy)!);
  saveAttempt(game);
  const own = localStorage.getItem(attemptKey('Classic'))!;
  // Another tab moved on, or began another puzzle.
  const other = own.replace('"history":[]', '"history":[[1,2]]');
  localStorage.setItem(attemptKey('Classic'), other);
  expect(movesAtRisk('Classic', false)).toBe(1);
  expect(clearAttempt('Classic')).toBe(true);
  expect(localStorage.getItem(attemptKey('Classic'))).toBe(other);
  // Its own unfinished game is on screen, so only the start screen counts it.
  saveAttempt(gameReducer(game, { type: 'drag', from: 1, position: 2 }));
  expect(movesAtRisk('Classic', false)).toBe(0);
  expect(movesAtRisk('Classic', true)).toBe(1);
});

test('rejects broken, incompatible and illegal attempts', () => {
  const game = { id: easy, history: [], hints: 0, undos: 0, activeHint: false };
  localStorage.setItem(attemptKey('Classic'), JSON.stringify(game));
  expect(loadAttempts().Classic?.puzzle.id).toBe(easy);
  localStorage.clear();
  for (const [mode, raw] of [
    ['Classic', '{'],
    ['Classic', '7'],
    ['Classic', '[]'],
    ['Other', JSON.stringify(game)],
    ['Daily', JSON.stringify(game)],
    ['Daily', JSON.stringify({ ...game, day: '2026-12-20' })],
    ...[
      { id: easy.replace('v3', 'v4') },
      { id: [easy] },
      { history: [[0, 1]] },
      { history: [[1, 16]] },
      { undos: -1 },
    ].map((change) => ['Classic', JSON.stringify({ ...game, ...change })] as const),
  ] as const) {
    localStorage.clear();
    localStorage.setItem(attemptKey(mode), raw);
    expect(loadAttempts()).toEqual({});
  }
});

test('links open a Daily by date or a shared puzzle by ID', () => {
  const parse = (query: string) =>
    challengeFromUrl(new URL('https://example.org/?' + query), '2026-12-20');
  expect(parse('daily=2026-12-19')).toMatchObject({
    mode: 'Daily',
    puzzle: { day: '2026-12-19', seed: 20261219 },
  });
  expect(parse('puzzle=v3-4x6-35236fda346627c1c9ffd572-c-4294967295')).toMatchObject({
    mode: 'Shared',
    puzzle: { width: 4, height: 6, locks: 'corners' },
  });
  for (const bad of [
    '',
    'daily=',
    'daily=2026-12-21',
    'daily=2023-12-31',
    'daily=2026-02-30',
    'daily=20261219',
    'daily=2026-12-21&puzzle=' + easy,
    ...fixture.invalid.map((id) => 'puzzle=' + encodeURIComponent(id)),
  ])
    expect(parse(bad)).toBeNull();
});

test('removes only the old keys', () => {
  const old = ['attempt.v2', 'attempts.v3', 'scores', 'size', 'favorites.v1', 'daily', 'scores.v3'];
  const kept = ['preferences', 'attempt.v3.Zen', 'solve.v1.1', 'size.v3', 'favorites.v3'];
  for (const name of [...old, ...kept]) localStorage.setItem('gradient-game.' + name, '1');
  localStorage.setItem('other-app', '1');
  removeOldProgress();
  for (const name of old) expect(localStorage.getItem('gradient-game.' + name)).toBeNull();
  for (const name of kept) expect(localStorage.getItem('gradient-game.' + name)).toBe('1');
  expect(localStorage.getItem('other-app')).toBe('1');
});

const solvePrefix = 'gradient-game.solve.v1.';
const solveKeys = () => Object.keys(localStorage).filter((key) => key.startsWith(solvePrefix));
const stored = () =>
  solveKeys()
    .map((key) => JSON.parse(localStorage.getItem(key)!))
    .sort((a, b) => a.at - b.at);

function win(game: typeof initialState) {
  while (game.phase === 'playing') {
    const [from, position] = hintFor(game.board)!;
    game = gameReducer(game, { type: 'drag', from, position });
  }
  return game;
}

function finish(game: typeof initialState, at = '2026-12-20', patterns = false) {
  const report = vi.fn();
  vi.useFakeTimers({ now: new Date(at) });
  try {
    syncProgress(win(game), patterns, report);
  } finally {
    vi.useRealTimers();
  }
  return report.mock.calls;
}

const daily = (day: string, today = day) => beginAttempt('Daily', dailyOn(day)!.puzzle, today);

test('records every mode once in the agreed format and clears the unfinished game', () => {
  const puzzle = parsePuzzle('v3-8x8-35236fda346627c1c9ffd572-c-7')!;
  for (const [minute, mode] of ([...modes, 'Shared'] as const).entries()) {
    const at = `2026-12-20T12:0${minute}Z`;
    const game = mode === 'Daily' ? daily('2026-12-20') : beginAttempt(mode, puzzle);
    saveAttempt(game);
    expect(finish({ ...game, hints: 1, undos: 2 }, at, true)).toEqual([[false]]);
    expect(loadAttempts()).toEqual({});
  }
  expect(stored().map((solve: { mode: string }) => solve.mode)).toEqual([...modes, 'Shared']);
  const { swaps, ...solve } = stored()[2];
  expect(solve).toEqual({
    id: daily('2026-12-20').puzzle.id,
    mode: 'Daily',
    day: '2026-12-20',
    at: Date.parse('2026-12-20T12:02Z'),
    on: '2026-12-20',
    hour: new Date('2026-12-20T12:02Z').getHours(),
    hints: 1,
    undos: 2,
    patterns: true,
  });
  // 0-9 a-z A-Z - _ covers all 64 positions.
  const history = win(beginAttempt('Classic', puzzle)).history;
  const alphabet = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';
  expect(stored()[0].swaps).toBe(history.map(([x, y]) => alphabet[x]! + alphabet[y]!).join(''));
  expect(swaps).toMatch(/^([0-9a-z]{2})+$/);
});

test('a repaired week makes the streak longer but adds no day to Day by Day', () => {
  // Monday, then Tuesday and Wednesday on Wednesday, and the rest on time.
  finish(daily('2026-12-14'), '2026-12-14');
  finish(daily('2026-12-15', '2026-12-16'), '2026-12-16T10:00Z');
  finish(daily('2026-12-16'), '2026-12-16T11:00Z');
  for (const day of ['17', '18', '19', '20']) finish(daily('2026-12-' + day), '2026-12-' + day);
  const step = (today: string) =>
    badgesOf(records(today)).find(({ id }) => id === 'day-by-day')!.step;
  expect(records('2026-12-20')).toMatchObject({ longest: 7, repaired: 1, played: 6 });
  expect(step('2026-12-20')).toBe(0);
  finish(daily('2026-12-21'), '2026-12-21');
  expect(step('2026-12-21')).toBe(1);
});

test('a solve with an impossible date is left out and breaks nothing', () => {
  finish(classic, '2026-12-20');
  const { on, ...solve } = stored()[0];
  expect(on).toBe('2026-12-20');
  // Older solves know only the moment.
  localStorage.setItem('gradient-game.solve.v1.old', JSON.stringify(solve));
  const far = { ...solve, at: Date.UTC(100000, 0, 1) };
  localStorage.setItem('gradient-game.solve.v1.far', JSON.stringify(far));
  const { solves } = records('2026-12-20');
  expect(solves).toHaveLength(2);
  expect(albumOf(solves, false).winter[0]).toHaveLength(1);
  const file = JSON.parse(exportProgress()!);
  expect(Object.keys(file.entries)).not.toContain('gradient-game.solve.v1.far');
  file.entries['gradient-game.solve.v1.far'] = far;
  expect(readProgress(JSON.stringify(file))).toMatch(/Nothing was changed\.$/);
});

test('best scores belong to one puzzle ID', () => {
  const puzzle = parsePuzzle(easy)!;
  finish(beginAttempt('Zen', puzzle));
  finish(beginAttempt('Shared', puzzle));
  expect(records('2026-12-20').best).toEqual({});
  const game = beginAttempt('Classic', puzzle);
  const moves = win(game).history.length;
  const worse = Math.round((1000 * moves) / (moves + 2));
  finish({ ...game, hints: 1 });
  expect(records('2026-12-20')).toMatchObject({ best: { [easy]: worse } });
  finish(game);
  finish({ ...game, hints: 1 });
  finish(daily('2026-12-20'));
  const other = beginAttempt('Classic', parsePuzzle(easy.replace(/0$/, '1'))!);
  finish({ ...other, undos: 1 });
  const { best } = records('2026-12-20');
  expect(Object.keys(best)).toHaveLength(3);
  expect(best).toMatchObject({ [easy]: 1000, [daily('2026-12-20').puzzle.id]: 1000 });
  expect(best[other.puzzle.id]).toBeLessThan(1000);
});

test('the gallery holds the best solve of each puzzle once, newest first', () => {
  const puzzle = parsePuzzle(easy)!;
  const game = beginAttempt('Classic', puzzle);
  const gallery = () =>
    records('2026-12-20').gallery.map((piece) => [
      piece.puzzle.id,
      piece.mode,
      piece.hints,
      new Date(piece.at).getUTCDate(),
    ]);
  finish(beginAttempt('Zen', puzzle), '2026-12-10');
  finish({ ...game, hints: 1 }, '2026-12-11');
  expect(gallery()).toEqual([[easy, 'Classic', 1, 11]]);
  // A better replay takes the place, a worse one or a Zen one does not.
  finish(game, '2026-12-12');
  finish({ ...game, hints: 2 }, '2026-12-13');
  finish(beginAttempt('Zen', puzzle), '2026-12-14');
  expect(gallery()).toEqual([[easy, 'Classic', 0, 12]]);
  const { id } = daily('2026-12-19').puzzle;
  finish(daily('2026-12-19'), '2026-12-19');
  // From a link, with the same score.
  finish(beginAttempt('Shared', parsePuzzle(id)!), '2026-12-20');
  // Its day has not begun yet.
  finish(daily('2026-12-21'), '2026-12-20');
  expect(gallery()).toEqual([
    [id, 'Shared', 0, 20],
    [easy, 'Classic', 0, 12],
  ]);
  expect(records('2026-12-20').gallery[0]!.day).toBe('2026-12-19');
});

test('favorites mark solved puzzles, and old copies move over without a loss', () => {
  const key = 'gradient-game.favorites.v3';
  const other = easy.replace(/0$/, '1');
  const old = (id: string) => ({ id, history: [] });
  const favorites = () => [...records('2026-12-20').favorites];
  finish(beginAttempt('Classic', parsePuzzle(easy)!));
  localStorage.setItem(key, JSON.stringify([old(easy), old(other)]));
  moveFavorites();
  expect(favorites()).toEqual([easy]);
  // It has no solve to show yet.
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual([old(other)]);
  saveFavorite(easy, false);
  moveFavorites();
  expect(favorites()).toEqual([]);
  // Solving brings it over at once.
  finish(beginAttempt('Zen', parsePuzzle(other)!));
  expect(favorites()).toEqual([other]);
  expect(localStorage.getItem(key)).toBeNull();
  localStorage.setItem(key, '{');
  moveFavorites();
  expect(localStorage.getItem(key)).toBe('{');
});

test('a Daily finished after midnight counts, one begun late is marked and only repairs', () => {
  finish(daily('2026-12-14'), '2026-12-15T00:10Z');
  expect(stored()[0]).not.toHaveProperty('late');
  expect(records('2026-12-15')).toMatchObject({ last: '2026-12-14', streak: 1 });
  finish(daily('2026-12-17'), '2026-12-17T12:00Z');
  expect(records('2026-12-17').streak).toBe(1);
  finish(daily('2026-12-16', '2026-12-17'), '2026-12-17T13:00Z');
  expect(stored()[2].late).toBe(true);
  expect(records('2026-12-17').streak).toBe(2);
  // The week's one repair is used.
  finish(daily('2026-12-15', '2026-12-17'), '2026-12-17T14:00Z');
  expect(records('2026-12-17').streak).toBe(2);
  // A solve dated in the future waits for its day.
  finish(daily('2026-12-18'), '2026-12-17T15:00Z');
  expect(records('2026-12-17')).toMatchObject({ last: '2026-12-17', streak: 2 });
});

test('an unfinished game remembers that it began late', () => {
  const late = daily('2026-12-19', '2026-12-20');
  expect(late.late).toBe(true);
  saveAttempt(late);
  expect(loadAttempts().Daily).toEqual(late);
  saveAttempt(daily('2026-12-20'));
  expect(loadAttempts().Daily?.late).toBe(false);
  const url = new URL('https://example.org/?daily=2026-12-19');
  expect(challengeFromUrl(url, '2026-12-20')?.late).toBe(true);
  expect(challengeFromUrl(url, '2026-12-19')?.late).toBe(false);
});

const classic = beginAttempt('Classic', parsePuzzle('v3-4x4-35236fda346627c1c9ffd572-c-42')!);

test('a saved Daily waits in its own key until its day arrives and the place is free', () => {
  const [past, day, next] = ['2026-12-18', '2026-12-19', '2026-12-20'] as const;
  const keys = () => Object.keys(localStorage).sort();
  vi.useFakeTimers({ now: new Date(next) });
  try {
    saveAttempt(daily(next));
    vi.setSystemTime(new Date(day));
    saveAttempt(daily(day));
    vi.setSystemTime(new Date('2026-12-18T23:59Z'));
    expect(loadAttempts()).toEqual({});
    expect(dailyOn(day)).toBeNull();
    const both = [day, next].map((d) => 'gradient-game.waiting.v1.' + d);
    expect(keys()).toEqual(both);
    saveAttempt(daily(past));
    saveAttempt(classic);
    vi.setSystemTime(new Date(day));
    expect(loadAttempts().Daily?.puzzle.day).toBe(past);
    clearAttempt('Daily');
    // Another mode does not hold it back.
    expect(savedModes()).toEqual(['Classic', 'Daily']);
    expect(loadAttempts().Daily?.puzzle.day).toBe(day);
    expect(keys()).toEqual([attemptKey('Classic'), attemptKey('Daily'), both[1]]);
    localStorage.setItem('gradient-game.waiting.v1.' + day, '{"id":7}');
    clearAttempt('Daily');
    expect(savedModes()).toEqual(['Classic']);
  } finally {
    vi.useRealTimers();
  }
});

test('a waiting Daily under another date is ignored, and a good one is still found', () => {
  const [past, day, next] = ['2026-12-17', '2026-12-18', '2026-12-19'] as const;
  const key = (date: string) => 'gradient-game.waiting.v1.' + date;
  vi.useFakeTimers({ now: new Date(next) });
  try {
    for (const date of [past, next]) {
      saveAttempt(daily(date));
      const entry = localStorage.getItem(attemptKey('Daily'))!;
      localStorage.setItem(key(date === next ? day : past), entry);
      localStorage.removeItem(attemptKey('Daily'));
    }
    vi.setSystemTime(new Date(day));
    const damaged = localStorage.getItem(key(day));
    expect(waitingAttempt(day)).toBeNull();
    expect(loadAttempts().Daily?.puzzle.day).toBe(past);
    clearAttempt('Daily');
    expect(loadAttempts()).toEqual({});
    expect(localStorage.getItem(key(day))).toBe(damaged);
  } finally {
    vi.useRealTimers();
  }
});

test('nothing replaces an early Daily when it cannot be set aside', () => {
  vi.useFakeTimers({ now: new Date('2026-12-19') });
  const setItem = vi.spyOn(Storage.prototype, 'setItem');
  try {
    saveAttempt(daily('2026-12-19'));
    const saved = localStorage.getItem(attemptKey('Daily'));
    vi.setSystemTime(new Date('2026-12-18'));
    setItem.mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(loadAttempts()).toEqual({});
    const today = daily('2026-12-18');
    expect(saveAttempt(today)).toBe(false);
    // Kept for as long as the tab is open.
    expect(loadAttempts()).toEqual({ Daily: today });
    expect(localStorage.getItem(attemptKey('Daily'))).toBe(saved);
  } finally {
    setItem.mockRestore();
    clearAttempt('Daily');
    vi.useRealTimers();
  }
});

test('skips damaged solves, keeps the good ones and deletes nothing', () => {
  finish(daily('2026-12-20'));
  const [good] = stored();
  const damaged = [
    null,
    7,
    'solve',
    ...[
      { id: 'v2-5-42' },
      { id: [good.id] },
      { mode: 'Other' },
      { mode: 'Classic' },
      { day: undefined },
      { day: '2026-02-29' },
      { day: '2026-12-19' },
      { at: '1' },
      { at: -1 },
      { at: 9e15 },
      { swaps: '' },
      { swaps: good.swaps + '1' },
      { swaps: good.swaps.slice(2) },
      { swaps: '01' + good.swaps },
      { swaps: '1!' + good.swaps },
      { swaps: good.swaps + '1212' },
      { hints: -1 },
      { undos: 0.5 },
      { late: 'yes' },
      { patterns: 1 },
    ].map((change) => ({ ...good, ...change })),
  ];
  for (const entry of damaged) {
    localStorage.clear();
    localStorage.setItem(solvePrefix + '1', JSON.stringify(entry));
    expect(records('2026-12-20')).toMatchObject({ best: {}, last: undefined, streak: 0 });
  }
  localStorage.clear();
  const raw = ['{', ...[...damaged, good].map((entry) => JSON.stringify(entry))];
  raw.forEach((text, i) => localStorage.setItem(solvePrefix + i, text));
  expect(records('2026-12-20')).toMatchObject({ last: '2026-12-20', streak: 1 });
  finish(beginAttempt('Zen', parsePuzzle(easy)!));
  expect(solveKeys()).toHaveLength(raw.length + 1);
  expect(raw.map((_, i) => localStorage.getItem(solvePrefix + i))).toEqual(raw);
});

test('a solve that cannot be stored keeps the unfinished game', () => {
  const game = beginAttempt('Classic', parsePuzzle(easy)!);
  saveAttempt(game);
  const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error('full');
  });
  try {
    expect(finish(game)).toEqual([[true]]);
    expect(loadAttempts().Classic).toEqual(game);
  } finally {
    full.mockRestore();
  }
});

test('a file brings everything back on an empty device and changes nothing the second time', () => {
  finish(beginAttempt('Classic', parsePuzzle(easy)!), '2026-12-14T10:00Z');
  finish(daily('2026-12-14'), '2026-12-14T12:00Z');
  saveFavorite(easy, true);
  saveProfile({ name: '<b>Mia</b>', corners: easy.split('-')[2] });
  savePreferences({ theme: 'dark', patterns: true, gapless: true, reduced: false });
  saveAttempt(gameReducer(beginAttempt('Zen', parsePuzzle(easy)!), { type: 'hint' }));
  localStorage.setItem('gradient-game.solve.v1.9-broken', '{');
  localStorage.setItem('other-site', '1');
  announceBadges();
  const kept = () => {
    const entries = { ...localStorage };
    delete entries['gradient-game.solve.v1.9-broken'];
    return entries;
  };
  const before = kept();
  const file = exportProgress()!;
  expect(file).not.toContain('other-site');
  expect(resetEverything()).toBe(true);
  expect({ ...localStorage }).toEqual({ 'other-site': '1' });
  const entries = readProgress(file) as Record<string, unknown>;
  expect(otherProfile(entries)).toBeNull();
  expect(addProgress(entries, false)).toBe(2);
  expect(kept()).toEqual(before);
  expect(addProgress(entries, false)).toBe(0);
  expect(kept()).toEqual(before);
});

test('a badge step is announced once, also after a reload or an import', () => {
  finish(beginAttempt('Classic', parsePuzzle(easy)!), '2026-12-20T12:00');
  const names = () => announceBadges().map(({ name }) => name);
  expect(names()).toEqual(['Perfect Match']);
  expect(names()).toEqual([]);
  const file = JSON.parse(exportProgress()!);
  resetEverything();
  // A file from before there were badges.
  delete file.entries['gradient-game.seen.v1'];
  expect(addProgress(readProgress(JSON.stringify(file)) as Record<string, unknown>, false)).toBe(1);
  expect(names()).toEqual([]);
});

test('a solve keeps the hour on the player’s clock', () => {
  finish(beginAttempt('Classic', parsePuzzle(easy)!), '2026-12-20T12:00');
  const [key] = Object.keys(localStorage).filter((one) => one.startsWith('gradient-game.solve'));
  const saved = JSON.parse(localStorage.getItem(key!)!);
  const hour = new Date(saved.at).getHours();
  expect(parseSolve(saved)?.hour).toBe(hour);
  // Older solves have none. A wrong one costs no solve.
  for (const other of [undefined, 24, -1, 1.5, '5'])
    expect(parseSolve({ ...saved, hour: other })).toMatchObject({ hour: undefined, at: saved.at });
});

test('title and shelf hold known badges only', () => {
  saveProfile({ title: 'collector', shelf: ['mended', 'nothing', 'regular'] });
  expect(savedProfile()).toMatchObject({ title: 'collector', shelf: ['mended', 'regular'] });
  localStorage.setItem('gradient-game.profile.v1', '{"title":"nothing","shelf":7}');
  expect(Object.values(savedProfile()).some(Boolean)).toBe(false);
});

test('a file never replaces a game, and the profile only when asked', () => {
  saveProfile({ name: 'Mia' });
  saveAttempt(beginAttempt('Zen', parsePuzzle(easy)!));
  const entries = readProgress(exportProgress()!) as Record<string, unknown>;
  const mine = gameReducer(beginAttempt('Zen', parsePuzzle(easy)!), { type: 'hint' });
  saveAttempt(mine);
  saveProfile({ name: 'Noa' });
  expect(otherProfile(entries)).toEqual({ name: 'Mia' });
  addProgress(entries, false);
  expect(exportProgress()).toContain('Noa');
  addProgress(entries, true);
  expect(exportProgress()).toContain('Mia');
  expect(loadAttempts().Zen).toEqual(mine);
});

test('damaged, foreign and too large files change nothing', () => {
  finish(beginAttempt('Classic', parsePuzzle(easy)!));
  saveFavorite(easy, true);
  const file = JSON.parse(exportProgress()!);
  const [key] = Object.keys(file.entries).filter((name) => name.includes('.solve.'));
  localStorage.clear();
  const change = (patch: object) => JSON.stringify({ ...file, ...patch });
  for (const content of [
    '',
    '{',
    'null',
    '[]',
    change({ app: 'other' }),
    change({ version: 2 }),
    change({ entries: null }),
    change({ entries: { ...file.entries, 'gradient-game.unknown': 1 } }),
    change({ entries: { ...file.entries, theme: 'dark' } }),
    change({ entries: { ...file.entries, 'gradient-game.profile.v1': 'garbage' } }),
    change({ entries: { ...file.entries, 'gradient-game.profile.v1': {} } }),
    change({ entries: { ...file.entries, [key!]: { ...file.entries[key!], swaps: '01' } } }),
  ])
    expect(readProgress(content)).toMatch(/Nothing was changed\.$/);
  expect(localStorage).toHaveLength(0);
  // Storage runs full after the first entry.
  const write = Storage.prototype.setItem;
  let room = 1;
  const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (name, value) {
    if (!room--) throw Error('full');
    write.call(localStorage, name, value);
  });
  try {
    expect(addProgress(file.entries, false)).toBeNull();
  } finally {
    full.mockRestore();
  }
  expect(localStorage).toHaveLength(0);
});

test('resetting the solves keeps the unfinished game and the profile', () => {
  finish(beginAttempt('Classic', parsePuzzle(easy)!));
  saveFavorite(easy, true);
  saveProfile({ name: 'Mia' });
  saveAttempt(beginAttempt('Zen', parsePuzzle(easy)!));
  expect(resetSolves()).toBe(true);
  expect(records('2026-12-20')).toMatchObject({ gallery: [], favorites: new Set(), streak: 0 });
  expect(savedModes()).toEqual(['Zen']);
  expect(exportProgress()).toContain('Mia');
});

test('only the own birthday is always perfect, and only its first solve counts', () => {
  const clumsy = (month: number, day: number, at: number) => {
    vi.setSystemTime(at);
    let game = beginAttempt('Shared', birthdayPuzzle(month, day));
    game = gameReducer(gameReducer(game, { type: 'hint' }), { type: 'drag', from: 1, position: 2 });
    while (game.phase === 'playing') {
      const [from, position] = hintFor(game.board)!;
      game = gameReducer(game, { type: 'drag', from, position });
    }
    syncProgress(game, false, () => {});
  };
  vi.useFakeTimers();
  try {
    // An import may hold two solves of the same moment.
    clumsy(1, 29, 1000);
    clumsy(1, 29, 1000);
    clumsy(1, 29, 2000);
    clumsy(4, 5, 3000);
    const scores = () => {
      const { gallery, solves } = records('2026-12-25');
      return [gallery, solves].map((list) => list.filter(({ score }) => score === 1000).length);
    };
    expect(scores()).toEqual([0, 0]);
    saveProfile({ birthday: '02-29' });
    expect(scores()).toEqual([1, 1]);
    // Another date takes the place of the first.
    saveProfile({ birthday: '05-05' });
    expect(scores()).toEqual([1, 1]);
    saveProfile({ birthday: '02-30' });
    expect(savedProfile().birthday).toBeUndefined();
    expect(scores()).toEqual([0, 0]);
  } finally {
    vi.useRealTimers();
  }
});

test('a journey west or an old save loses no solve, streak or unfinished Daily', () => {
  vi.useFakeTimers();
  try {
    vi.stubEnv('TZ', 'Asia/Tokyo');
    for (const day of ['2026-12-25', '2026-12-26']) {
      vi.setSystemTime(new Date(day + 'T12:00:00+09:00'));
      syncProgress(win(daily(day)), false, () => {});
    }
    const kept = () => {
      const { streak, solved, gallery, last } = records(today());
      return [streak, solved.size, gallery.length, last];
    };
    expect(kept()).toEqual([2, 2, 2, '2026-12-26']);
    // The evening of the 25th in Los Angeles, a few hours after the flight.
    vi.stubEnv('TZ', 'America/Los_Angeles');
    vi.setSystemTime(new Date('2026-12-26T04:00:00Z'));
    expect(kept()).toEqual([2, 2, 2, '2026-12-26']);
    // A device from before this rule, or one that got the solves from a file.
    localStorage.removeItem('gradient-game.day.v1');
    expect(today()).toBe('2026-12-25');
    rememberDays();
    expect(kept()).toEqual([2, 2, 2, '2026-12-26']);
    const file = readProgress(exportProgress()!);
    localStorage.clear();
    expect(addProgress(file as Record<string, unknown>, true)).toBe(2);
    expect(kept()).toEqual([2, 2, 2, '2026-12-26']);
    // Only an unfinished Daily.
    localStorage.clear();
    vi.stubEnv('TZ', 'Asia/Tokyo');
    saveAttempt(daily('2026-12-26'));
    vi.stubEnv('TZ', 'America/Los_Angeles');
    localStorage.removeItem('gradient-game.day.v1');
    rememberDays();
    expect(savedModes()).toEqual(['Daily']);
  } finally {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  }
});

test('a solve counts from the date the player had, also after a journey', () => {
  vi.useFakeTimers();
  try {
    // Seven days late in Honolulu, where it is already the eighth day in UTC.
    vi.stubEnv('TZ', 'Pacific/Honolulu');
    for (const day of ['2026-12-07', '2026-12-09']) {
      vi.setSystemTime(new Date(day + 'T12:00:00-10:00'));
      syncProgress(win(daily(day)), false, () => {});
    }
    vi.setSystemTime(new Date('2026-12-15T20:00:00-10:00'));
    syncProgress(win(daily('2026-12-08', '2026-12-15')), false, () => {});
    expect(records('2026-12-15').longest).toBe(3);
    vi.stubEnv('TZ', 'Asia/Tokyo');
    expect(records('2026-12-16').longest).toBe(3);
    // Older solves have no date and damaged ones are ignored.
    const key = Object.keys(localStorage).find((key) =>
      localStorage.getItem(key)!.includes('"day":"2026-12-08"'),
    )!;
    const solve = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify({ ...solve, on: 'soon' }));
    expect(records('2026-12-16').solved.size).toBe(3);
  } finally {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  }
});

test('a file whose only note is an ended streak still opens', () => {
  const file = (seen: object) =>
    JSON.stringify({
      app: 'gradient-game',
      version: 1,
      entries: { 'gradient-game.seen.v1': seen },
    });
  expect(readProgress(file({ ended: '2026-12-20' }))).toBeTypeOf('object');
  expect(readProgress(file({ ended: 'x' }))).toBeTypeOf('string');
});

test('the marks of a gradient come from all its scored solves and never go away', () => {
  const puzzle = parsePuzzle(easy)!;
  const mark = () => records('2026-12-25').marks.get(puzzle.id);
  finish(beginAttempt('Zen', puzzle), '2026-12-20T10:00');
  expect(mark()).toBeUndefined();
  finish(gameReducer(beginAttempt('Classic', puzzle), { type: 'hint' }), '2026-12-20T11:00');
  expect(mark()).toEqual([true, false, false]);
  finish(beginAttempt('Classic', puzzle), '2026-12-20T12:00');
  expect(mark()).toEqual([true, true, true]);
  finish(gameReducer(beginAttempt('Classic', puzzle), { type: 'hint' }), '2026-12-20T13:00');
  expect(mark()).toEqual([true, true, true]);
});

test('the own birthday is perfect with a hint, but not without hints', () => {
  saveProfile({ birthday: '02-29' });
  const own = beginAttempt('Shared', birthdayPuzzle(1, 29));
  const mark = () => records('2026-12-25').marks.get(own.puzzle.id);
  finish(gameReducer(own, { type: 'hint' }), '2026-12-20T10:00');
  expect(mark()).toEqual([true, false, true]);
  finish(own, '2026-12-20T11:00');
  expect(mark()).toEqual([true, true, true]);
});

test('days played count each of the player’s dates once, in every mode', () => {
  finish(classic, '2026-12-20');
  finish(beginAttempt('Zen', parsePuzzle(easy)!), '2026-12-20');
  expect(records('2026-12-25').played).toBe(1);
  // A Daily solved later counts for the day it was played.
  finish(daily('2026-12-21', '2026-12-23'), '2026-12-23');
  expect(records('2026-12-25').played).toBe(2);
  // Older solves know only the moment. Its local date counts.
  for (const key of solveKeys()) {
    const { on: _, ...old } = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify(old));
  }
  expect(records('2026-12-25').played).toBe(2);
});
