import type { Badge } from './saved/badgeRules';
import { validDay } from './engine/daily';
import { minimumMoves, classicScore } from './engine/classic';
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useState,
  useReducer,
  useRef,
  useSyncExternalStore,
} from 'react';
import { checkedDay, today, watchClock } from './saved/clock';
import { dailyOn } from './daily';
import { useWakeLock } from './wakeLock';
import { createGradient, sizes, type Choice, type Size } from './engine/generate';
import type { Place } from './engine/atlas';
import { newColors } from './saved/found';
import { friendFromUrl, friendParam } from './saved/friend';
import { seasonIn, type Mood } from './engine/season';
import { beginAttempt, gameReducer, initialState } from './engine/game';
import { levelOf, openLevel } from './levels/levels';
import { openingOf, solutionOf, type Puzzle } from './engine/puzzleId';
import {
  challengeFromUrl,
  clearAttempt,
  hasUnsaved,
  loadAttempts,
  movesAtRisk,
  waitingAttempt,
  saveAttempt,
  savedGame,
} from './saved/attempts';
import {
  isSouth,
  saveSouth,
  keepStorage,
  saveIntro,
  preferences,
  savePreferences,
  saveProfile,
  savedProfile,
  type Profile,
  preferredSize,
  saveSize,
  saveMood,
  preferredMood,
} from './saved/storage';
import {
  needsIntro,
  isOwnBirthday,
  records,
  saveFavorite,
  saveName,
  announceBadges,
  syncProgress,
  watchProgress,
} from './saved/progress';
import { announceOops, type Oops } from './saved/oops';

type Attempt = typeof initialState;
type Mode = Attempt['mode'];

export function dimensions({ puzzle }: Attempt) {
  return `${puzzle.width}×${puzzle.height}`;
}

export function label(game: Attempt) {
  const { day } = game.puzzle;
  if (day) return day;
  const level = game.mode === 'Classic' ? levelOf(game.puzzle.id) : undefined;
  if (level) return 'level ' + level.number;
  return dimensions(game);
}

type DiscardAction = 'challenge' | 'start' | 'restart' | 'shuffle' | 'leave' | 'remove';

// The main button on the start screen for a mode takes the focus after leaving its game.
export const cardButton = (mode: Mode) => 'play-' + mode;

// Holds the game and everything a player can do with it. The screens only show it,
// so leaving one loses nothing.
export function useGame() {
  const [options, setOptions] = useState(preferences);
  const [saveFailed, setSaveFailed] = useState(false);
  // What could not be saved. Each is tried again on its own, because another tab may have saved the
  // others since.
  const [failed, setFailed] = useState({ options: false, profile: false, south: false });
  const settingsFailed = Object.values(failed).some(Boolean);
  const [profile, setProfile] = useState(savedProfile);
  const more = useRef<HTMLDialogElement>(null);
  const confirm = useRef<HTMLDialogElement>(null);
  const { patterns } = options;
  const [freeSize, setFreeSize] = useState(preferredSize);
  const [mood, setMood] = useState(preferredMood);
  const [challenge, setChallenge] = useState(() =>
    challengeFromUrl(new URL(location.href), today()),
  );
  const [saved, setSaved] = useState(loadAttempts);
  const [intro, setIntro] = useState(() => !challenge && needsIntro());
  const [pending, setPending] = useState<{
    action: DiscardAction;
    mode: Mode;
    replaces: boolean;
    level: Puzzle | undefined;
    screen: string;
  } | null>(null);
  const [game, dispatch] = useReducer(gameReducer, initialState);
  const { phase } = game;
  const setup = phase === 'preview' && !challenge;
  useWakeLock(phase === 'playing', game);
  const [summary, setSummary] = useState(() => {
    // A new version may bring badges that older solves have earned. They wait on the wall, and the
    // next win names only its own.
    announceBadges();
    announceOops();
    return records(today());
  });
  // Read after every victory, also for the gallery. The summary keeps the best score from before it.
  const [after, setAfter] = useState(summary);
  const [earned, setEarned] = useState<readonly Badge[]>([]);
  const [oops, setOops] = useState<readonly Oops[]>([]);
  const [discovered, setDiscovered] = useState<readonly Place[]>([]);
  // The Daily of a link, and whether the player played or left it.
  const [answered, setAnswered] = useState(false);
  const [linked] = useState(() => new URL(location.href).searchParams.get('daily'));
  const date = useSyncExternalStore(watchClock, checkedDay);
  // A device set ahead may have opened a future day before the site was asked.
  const tooEarly = (attempt: Attempt | null) => !!date && (attempt?.puzzle.day ?? '') > date;
  // After a victory the best score from before it stays in view.
  if (date && date !== summary.today && phase !== 'won') {
    setSummary(records(date));
    // A saved Daily may have reached its day, or turn out to be early.
    if (phase === 'preview' || tooEarly(game)) setSaved(loadAttempts());
  }
  // A victory may stay open past midnight.
  if (date && date !== after.today) setAfter(records(date));
  if (tooEarly(challenge)) setChallenge(null);
  // It has begun by now. A game under way is not interrupted.
  else if (setup && !answered && validDay(linked) && date && linked <= date) {
    setAnswered(true);
    setChallenge(challengeFromUrl(new URL(location.href), date));
  }
  if (tooEarly(game)) dispatch({ type: 'reset' });
  const { mode } = challenge ?? game;
  const daily = mode === 'Daily';
  const dailyDay = daily ? ((challenge ?? game).puzzle.day ?? summary.today) : '';
  const entry = useMemo(() => (dailyDay && date ? dailyOn(dailyDay) : null), [dailyDay, date]);
  const current =
    setup && entry
      ? { ...game, puzzle: entry.puzzle, board: solutionOf(entry.puzzle) }
      : (challenge ?? game);
  const { puzzle, selected, history, hints, undos } = current;
  const noDaily = setup && daily && !entry;
  const revealed = phase === 'won' || summary.solved.has(dailyDay);
  const name = revealed ? entry?.name : undefined;
  const fact = revealed ? entry?.fact : undefined;
  const cornersOnly = phase === 'preview' && !revealed && !!entry?.cornersOnly;
  const solvedToday = summary.solved.has(summary.today);
  const completedDaily = setup && daily && solvedToday;
  const savedToday = saved.Daily?.puzzle.day === summary.today;
  // The day of a link to a Daily that has not begun here.
  const opens = date && validDay(linked) && linked > date ? linked : null;
  const zen = mode === 'Zen';
  const moves = history.length;
  const target = zen ? 0 : minimumMoves(openingOf(puzzle));
  const ownBirthday = isOwnBirthday(mode, puzzle.id, profile);
  const score =
    phase !== 'won' || zen ? null : ownBirthday ? 1000 : classicScore(target, moves, undos, hints);
  // Only a change of the game saves, so changing a setting after a victory records nothing twice.
  const sync = useEffectEvent(() =>
    syncProgress(game, patterns, (failed) => {
      setSaveFailed(failed);
      if (phase !== 'won') return;
      keepStorage();
      const latest = records(today());
      setAfter(latest);
      setDiscovered(newColors(puzzle, after.solves, latest.solves));
      setEarned(announceBadges());
      setOops(announceOops(latest));
    }),
  );
  useEffect(() => sync(), [game]);
  const refresh = useEffectEvent(() => {
    const latest = records(today());
    setAfter(latest);
    // One that could not be saved is newer than the stored one.
    if (!failed.profile) setProfile(savedProfile());
    if (phase !== 'won') setSummary(latest);
    if (phase === 'preview') setSaved(loadAttempts());
  });
  useEffect(() => watchProgress(() => refresh()), []);

  const firstMovable = useRef<HTMLButtonElement>(null);
  const [message, setMessage] = useState('');
  // The tiles of a new board arrive one after another. Coming back later does not repeat it.
  const [arriving, setArriving] = useState(false);
  const settle = () => setArriving(false);
  useEffect(() => {
    if (!arriving) return;
    const timer = window.setTimeout(settle, 500);
    return () => window.clearTimeout(timer);
  }, [arriving]);
  const trigger = useRef<HTMLElement | null>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const focusAfter = useRef<HTMLElement | Mode | 'board' | null>(null);

  useLayoutEffect(() => {
    if (pending) {
      if (!confirm.current?.open) confirm.current?.showModal();
      cancelButton.current?.focus();
    } else if (focusAfter.current === 'board') firstMovable.current?.focus();
    else if (typeof focusAfter.current === 'string') {
      const card = document.getElementById(cardButton(focusAfter.current));
      // A removed shared puzzle has no card.
      (card ?? document.getElementById(cardButton('Daily')))?.focus();
    } else focusAfter.current?.focus();
    focusAfter.current = null;
  });

  function request(action: DiscardAction, button: HTMLElement, target = mode, level?: Puzzle) {
    const played = phase === 'playing' && moves > 0 && target === mode;
    // Leaving keeps the moves on the board, and one or two are quickly made again.
    const loses = played && action !== 'leave' && !(action === 'restart' && moves <= 2);
    let replaces = false;
    if (action !== 'leave' || played) {
      // Another tab may have saved or finished a game in this mode since this page read it.
      if (phase === 'preview') setSaved(loadAttempts());
      replaces = movesAtRisk(target, phase === 'preview' || target !== mode) > 0;
    }
    if (loses || replaces) {
      trigger.current = button;
      setPending({ action, mode: target, replaces, level, screen: location.hash });
    } else perform(action, target, level);
  }

  function cancel() {
    confirm.current?.close();
    focusAfter.current = trigger.current;
    setPending(null);
  }

  const dismiss = () => setPending(null);

  function clearChallenge() {
    if (!challenge) return;
    const url = new URL(location.href);
    url.searchParams.delete(friendParam);
    url.searchParams.delete('daily');
    url.searchParams.delete('puzzle');
    window.history.replaceState(null, '', url);
    setAnswered(true);
    setChallenge(null);
  }

  // A Daily started early that still waits behind another Daily goes on where it stopped.
  const kept = (day: string | undefined) => (day ? waitingAttempt(day) : null);

  const showGame = () => {
    if (location.hash) location.hash = '';
  };

  // A level may start while another game is on screen, which is already saved.
  function open(attempt: Attempt) {
    clearChallenge();
    showGame();
    dispatch({ type: 'reset' });
    dispatch({ type: 'continue', attempt });
  }

  function perform(action: DiscardAction | 'undo' | 'redo', target = mode, level?: Puzzle) {
    confirm.current?.close();
    more.current?.close();
    setPending(null);
    if (action === 'remove') {
      setSaveFailed(!clearAttempt(target, true) || hasUnsaved());
      setSaved(loadAttempts());
      setMessage('Shared puzzle removed.');
      focusAfter.current = target;
      return;
    }
    const leaves = action === 'leave';
    // Another tab may have replaced or removed the saved game since the last move.
    // A solved game was already recorded and cleared, unless that failed.
    if (leaves && phase !== 'won' && (moves || !movesAtRisk(mode, false)))
      setSaveFailed(!saveAttempt(game) || hasUnsaved());
    if (leaves) setSaved(loadAttempts());
    if (leaves || phase === 'won') setSummary(records(today()));
    if (action === 'challenge') {
      if (challenge) {
        const friend = friendFromUrl(new URL(location.href), challenge.puzzle);
        clearChallenge();
        const attempt =
          kept(challenge.puzzle.day) ?? beginAttempt(challenge.mode, challenge.puzzle, today());
        dispatch({
          type: 'continue',
          attempt: { ...attempt, friend: friend ?? attempt.friend },
        });
        focusAfter.current = 'board';
        setMessage('Challenge started.');
      }
      return;
    }
    const seed = Math.floor(Math.random() * 2 ** 32);
    if (action === 'start') {
      let puzzle: Attempt['puzzle'];
      if (target === 'Daily') {
        const next = dailyOn(today());
        if (!next) return setSummary(records(today()));
        puzzle = next.puzzle;
      } else if (target === 'Classic') {
        const next = level ?? openLevel(summary.best)?.puzzle;
        if (!next) return;
        puzzle = next;
      } else {
        // Another gradient after a win keeps the size of that game.
        const { width, height } = game.puzzle;
        const size =
          freeSize === 'any'
            ? sizes[seed % sizes.length]!
            : phase === 'won' && zen
              ? (`${width}x${height}` as Size)
              : freeSize;
        puzzle = createGradient(
          size,
          seed,
          Math.random,
          seasonIn(new Date().getMonth(), isSouth()),
          mood,
        );
      }
      const waiting = kept(puzzle.day);
      // The same Daily from the beginning keeps the fingerprint of the friend, like on the board.
      const same = target === 'Daily' ? savedGame('Daily') : null;
      const friend = same?.puzzle.day === puzzle.day ? same?.friend : undefined;
      open(waiting ?? { ...beginAttempt(target, puzzle), friend });
      setArriving(!waiting);
    } else if (action === 'shuffle') dispatch({ type: action, seed });
    else if (leaves) dispatch({ type: 'reset' });
    else dispatch({ type: action, today: today() });
    setMessage(
      {
        start: 'Game started.',
        shuffle: zen ? 'Shuffled.' : 'Shuffled. No swaps yet.',
        leave: 'Back to the start screen.' + (phase === 'won' ? '' : ' Your game is kept.'),
        restart: 'Restarted from the opening.',
        undo: zen ? 'Undone.' : `Undone. Total swaps: ${moves - 1}.`,
        redo: zen ? 'Redone.' : `Redone. Total swaps: ${moves + 1}.`,
      }[action],
    );
    focusAfter.current = leaves ? mode : 'board';
  }

  function coordinates(position: number) {
    return `row ${Math.floor(position / puzzle.width) + 1}, column ${(position % puzzle.width) + 1}`;
  }
  function select(position: number, from?: number) {
    const location = coordinates(position);
    if (from === undefined && selected === null)
      setMessage(`Selected ${location}. Choose another tile.`);
    else if (from === undefined && selected === position) setMessage('Selection cancelled.');
    else if (zen) setMessage(`Swapped with ${location}.`);
    else setMessage(`Swapped with ${location}. ${moves + 1} ${moves === 0 ? 'swap' : 'swaps'}.`);
    dispatch(from === undefined ? { type: 'select', position } : { type: 'drag', from, position });
  }

  function change(patch: Partial<typeof options>) {
    const next = { ...options, ...patch };
    setOptions(next);
    // What failed before is tried again, so that the warning goes only when all is kept.
    setFailed({
      options: !savePreferences(next),
      profile: failed.profile && !saveProfile(profile),
      south: false,
    });
  }

  function changeProfile(patch: Profile) {
    const next = { ...profile, ...patch };
    const stored = saveProfile(next);
    setFailed({
      options: failed.options && !savePreferences(options),
      profile: !stored,
      south: false,
    });
    setProfile(stored ? savedProfile() : next);
    // Solves of the own birthday count differently.
    if ('birthday' in patch) setAfter(records(today()));
  }

  // After an import or a reset.
  function reload() {
    const latest = records(today());
    setAfter(latest);
    if (phase !== 'won') setSummary(latest);
    setProfile(savedProfile());
    setOptions(preferences());
    setFailed({ options: false, profile: false, south: false });
    setFreeSize(preferredSize());
    setMood(preferredMood());
    if (phase === 'preview') setSaved(loadAttempts());
  }

  function backToStart() {
    setSaved(loadAttempts());
    clearChallenge();
    focusAfter.current = mode;
  }

  // From any screen to the start screen. A game under way is kept.
  function goHome(link: HTMLElement) {
    showGame();
    if (challenge) backToStart();
    else if (!setup) request('leave', link);
  }

  // Opens a link to this game. A new page would lose what could not be saved, so then this one stays.
  function follow(link: string) {
    if (!saveFailed && !settingsFailed) return location.assign(link);
    const url = new URL(link, location.href);
    if (url.hash) return void (location.hash = url.hash);
    if (phase !== 'preview') perform('leave');
    const next = challengeFromUrl(url, today());
    showGame();
    window.history.replaceState(null, '', url);
    setAnswered(true);
    setChallenge(next);
    if (next) focusAfter.current = next.mode;
  }

  function resume(target: Mode) {
    const attempt = loadAttempts()[target] ?? saved[target];
    if (!attempt) return;
    open(attempt);
    setMessage('Game continued.');
    if (!attempt.hint) focusAfter.current = 'board';
  }

  // Goes on with the level if its game is unfinished.
  function playLevel(puzzle: Puzzle, button: HTMLButtonElement) {
    const playing = phase === 'playing' && mode === 'Classic';
    if (playing && game.puzzle.id === puzzle.id) showGame();
    // Another tab may have saved this level while a different one is under way here.
    else if (!(playing && moves) && loadAttempts().Classic?.puzzle.id === puzzle.id)
      resume('Classic');
    else request('start', button, 'Classic', puzzle);
  }

  function chooseSize(size: Choice) {
    saveSize(size);
    setFreeSize(size);
    setMessage('');
  }

  // The chosen one again clears it.
  function chooseMood(pressed: Mood) {
    const next = pressed === mood ? undefined : pressed;
    saveMood(next);
    setMood(next);
  }

  // Moves the gradients of all years to the other seasons.
  function turnSeasons() {
    // New gradients read the stored choice, so one that could not be saved does not show.
    const south = !saveSouth(!after.south);
    setFailed((before) => ({ ...before, south }));
    setAfter(records(today()));
  }

  function favorite(id: string, on: boolean) {
    const done = saveFavorite(id, on);
    setAfter(records(today()));
    return done;
  }

  function rename(id: string, name: string) {
    const done = saveName(id, name);
    setAfter(records(today()));
    return done;
  }

  const finishIntro = useCallback(() => {
    saveIntro();
    setIntro(false);
    focusAfter.current = 'Daily';
  }, []);

  function showHint() {
    dispatch({ type: 'hint' });
    setMessage('');
  }

  return {
    options,
    change,
    profile,
    changeProfile,
    reload,
    saveFailed,
    settingsFailed,
    game,
    current,
    challenge,
    saved,
    summary,
    after,
    earned,
    oops,
    discovered,
    entry,
    phase,
    mode,
    daily,
    dailyDay,
    zen,
    setup,
    date,
    noDaily,
    completedDaily,
    solvedToday,
    savedToday,
    opens,
    cornersOnly,
    name,
    fact,
    moves,
    target,
    score,
    ownBirthday,
    message,
    coordinates,
    request,
    pending,
    cancel,
    dismiss,
    perform,
    select,
    backToStart,
    goHome,
    follow,
    resume,
    playLevel,
    freeSize,
    chooseSize,
    mood,
    chooseMood,
    turnSeasons,
    showHint,
    // A game or a solve may arrive from a level page, a file or another tab.
    intro: intro && !Object.keys(saved).length && !after.solves.length,
    finishIntro,
    favorite,
    rename,
    more,
    confirm,
    cancelButton,
    arriving,
    settle,
    firstMovable,
  };
}

export type Play = ReturnType<typeof useGame>;
