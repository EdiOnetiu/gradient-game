import { minimumMoves, classicScore } from './engine/classic';
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useState,
  useReducer,
  useRef,
  useSyncExternalStore,
} from 'react';
import { checkedDay, today, watchClock } from './clock';
import { dailyOn } from './daily';
import type { Size } from './engine/afterglow';
import { beginAttempt, gameReducer, initialState, modes } from './engine/game';
import { openingOf, solutionOf } from './engine/puzzleId';
import {
  challengeFromUrl,
  loadAttempt,
  saveAttempt,
  waitingAttempt,
  preferences,
  savePreferences,
  preferredSize,
  saveSize,
  records,
  syncProgress,
  watchSolves,
} from './progress';

export const levels = [
  [4, 'Easy'],
  [5, 'Medium'],
  [6, 'Hard'],
] as const;

type Attempt = typeof initialState;

export function dimensions({ puzzle }: Attempt) {
  return `${puzzle.width}×${puzzle.height}`;
}

export function label(game: Attempt) {
  const { width, height, day } = game.puzzle;
  const level = levels.find(([n]) => n === width && n === height);
  return day ?? (game.mode === 'Shared' ? undefined : level?.[1]) ?? dimensions(game);
}

type DiscardAction = 'challenge' | 'start' | 'restart' | 'shuffle' | 'reset';

// Holds the game and everything a player can do with it. The screens only show it,
// so leaving one loses nothing.
export function useGame() {
  const [options, setOptions] = useState(preferences);
  const [saveFailed, setSaveFailed] = useState(false);
  const [settingsFailed, setSettingsFailed] = useState(false);
  const more = useRef<HTMLDialogElement>(null);
  const confirm = useRef<HTMLDialogElement>(null);
  const { patterns } = options;
  const [freeSize, setFreeSize] = useState(preferredSize);
  const [challenge, setChallenge] = useState(() =>
    challengeFromUrl(new URL(location.href), today()),
  );
  const [saved, setSaved] = useState(loadAttempt);
  const [pending, setPending] = useState<DiscardAction | null>(null);
  const [game, dispatch] = useReducer(gameReducer, freeSize, (size) =>
    gameReducer(initialState, { type: 'difficulty', size }),
  );
  const { phase } = game;
  const setup = phase === 'preview' && !challenge;
  const [summary, setSummary] = useState(() => records(today()));
  // Read after a Daily victory. The summary keeps the best score from before it.
  const [after, setAfter] = useState(summary);
  const date = useSyncExternalStore(watchClock, checkedDay);
  // A device set ahead may have opened a future day before the site was asked.
  const tooEarly = (attempt: Attempt | null) => !!date && (attempt?.puzzle.day ?? '') > date;
  if (date && date !== summary.today) {
    setSummary(records(date));
    // A saved Daily may have reached its day, or turn out to be early.
    if (phase === 'preview' || tooEarly(game)) setSaved(loadAttempt());
  }
  // A victory may stay open past midnight.
  if (date && date !== after.today) setAfter(records(date));
  if (tooEarly(challenge)) setChallenge(null);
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
  const savedToday = daily && saved?.puzzle.day === summary.today;
  const zen = mode === 'Zen';
  const moves = history.length;
  const target = zen ? 0 : minimumMoves(openingOf(puzzle));
  const score = phase === 'won' && !zen ? classicScore(target, moves, undos, hints) : null;
  // Only a change of the game saves, so changing a setting after a victory records nothing twice.
  const sync = useEffectEvent(() =>
    syncProgress(game, patterns, (failed) => {
      setSaveFailed(failed);
      if (phase === 'won' && daily) setAfter(records(today()));
    }),
  );
  useEffect(() => sync(), [game]);
  const refresh = useEffectEvent(() => {
    const latest = records(today());
    setAfter(latest);
    if (phase !== 'won') setSummary(latest);
  });
  useEffect(() => watchSolves(() => refresh()), []);

  const firstMovable = useRef<HTMLButtonElement>(null);
  const [message, setMessage] = useState('');
  const trigger = useRef<HTMLButtonElement | null>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const focusAfter = useRef<HTMLButtonElement | 'board' | 'start' | null>(null);

  useLayoutEffect(() => {
    if (pending) {
      if (!confirm.current?.open) confirm.current?.showModal();
      cancelButton.current?.focus();
    } else if (focusAfter.current === 'board') firstMovable.current?.focus();
    else if (focusAfter.current === 'start') startButton.current?.focus();
    else focusAfter.current?.focus();
    focusAfter.current = null;
  });

  function request(action: DiscardAction, button: HTMLButtonElement) {
    let atRisk = phase === 'playing' && moves > 0;
    if (action === 'start' || action === 'challenge') {
      // Another tab may have saved or finished a game since this page loaded.
      const latest = loadAttempt();
      setSaved(latest);
      atRisk = latest !== null;
    }
    if (atRisk) {
      trigger.current = button;
      setPending(action);
    } else perform(action);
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
    url.searchParams.delete('daily');
    url.searchParams.delete('puzzle');
    window.history.replaceState(null, '', url);
    setChallenge(null);
  }

  // A Daily started early that still waits behind another saved game goes on where it stopped.
  const kept = (day: string | undefined) => (day ? waitingAttempt(day) : null);

  function perform(action: DiscardAction | 'undo') {
    confirm.current?.close();
    more.current?.close();
    setPending(null);
    if (action === 'reset') {
      setSaveFailed(!saveAttempt(initialState));
      setSaved(loadAttempt());
    }
    if (action === 'reset' || phase === 'won') setSummary(records(today()));
    if (action === 'start' || action === 'challenge') {
      setSaved(null);
      clearChallenge();
    }
    if (action === 'challenge') {
      if (challenge) {
        const attempt =
          kept(challenge.puzzle.day) ?? beginAttempt(challenge.mode, challenge.puzzle, today());
        dispatch({ type: 'continue', attempt });
        focusAfter.current = 'board';
        setMessage('Challenge started.');
      }
      return;
    }
    if (action === 'start' && daily) {
      const next = dailyOn(today());
      if (!next) return setSummary(records(today()));
      const attempt = kept(next.puzzle.day);
      dispatch(attempt ? { type: 'continue', attempt } : { type: 'daily', puzzle: next.puzzle });
    } else if (action === 'start' || action === 'shuffle') {
      dispatch({ type: action, seed: Math.floor(Math.random() * 2 ** 32) });
    } else dispatch({ type: action, today: today() });
    if (action === 'reset' && mode === 'Shared') dispatch({ type: 'difficulty', size: freeSize });
    setMessage(
      {
        start: 'Game started.',
        shuffle: zen ? 'Shuffled.' : 'Shuffled. No moves yet.',
        reset: 'Reset to preview.',
        restart: 'Restarted from the opening.',
        undo: zen ? 'Undone.' : `Undone. Total moves: ${moves - 1}.`,
      }[action],
    );
    focusAfter.current = action === 'reset' ? 'start' : 'board';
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
    else setMessage(`Swapped with ${location}. ${moves + 1} ${moves === 0 ? 'move' : 'moves'}.`);
    dispatch(from === undefined ? { type: 'select', position } : { type: 'drag', from, position });
  }

  function change(patch: Partial<typeof options>) {
    const next = { ...options, ...patch };
    setOptions(next);
    setSettingsFailed(!savePreferences(next));
  }

  function backToStart() {
    clearChallenge();
    focusAfter.current = 'start';
  }

  function resume() {
    const latest = loadAttempt() ?? saved;
    if (!latest) return;
    const level = levels.find(([n]) => n === latest.puzzle.width)?.[0];
    if (level && (latest.mode === 'Classic' || latest.mode === 'Zen')) {
      saveSize(level);
      setFreeSize(level);
    }
    clearChallenge();
    dispatch({ type: 'continue', attempt: latest });
    setSaved(null);
    setMessage('Game continued.');
    if (!latest.hint) focusAfter.current = 'board';
  }

  function chooseMode(name: (typeof modes)[number]) {
    setSummary(records(today()));
    dispatch({ type: 'mode', mode: name });
    if (name !== 'Daily') dispatch({ type: 'difficulty', size: freeSize });
    setMessage('');
  }

  function chooseSize(size: Size) {
    saveSize(size);
    setFreeSize(size);
    dispatch({ type: 'difficulty', size });
    setMessage('');
  }

  function showHint() {
    dispatch({ type: 'hint' });
    setMessage('');
  }

  return {
    options,
    change,
    saveFailed,
    settingsFailed,
    game,
    current,
    challenge,
    saved,
    summary,
    after,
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
    cornersOnly,
    name,
    fact,
    moves,
    target,
    score,
    message,
    coordinates,
    request,
    pending,
    cancel,
    dismiss,
    perform,
    select,
    backToStart,
    resume,
    chooseMode,
    chooseSize,
    showHint,
    more,
    confirm,
    cancelButton,
    startButton,
    firstMovable,
  };
}

export type Play = ReturnType<typeof useGame>;
