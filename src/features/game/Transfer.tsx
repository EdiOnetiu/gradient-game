import { useLayoutEffect, useRef, useState, type ChangeEvent } from 'react';
import styles from './Game.module.css';
import Icon from './Icon';
import {
  addProgress,
  exportProgress,
  largestFile,
  otherProfile,
  readProgress,
  resetEverything,
  resetSolves,
} from './progress';

type Question = { text: string; answers: [string, () => void][] };

function save() {
  const content = exportProgress();
  if (!content) return 'There is nothing to save yet.';
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  const a = document.createElement('a');
  a.download = `gradient-game-${new Date().toISOString().slice(0, 10)}.json`;
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'File requested. Keep it somewhere safe.';
}

export default function Transfer({ refresh }: { refresh: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const [notice, setNotice] = useState('');
  const [question, setQuestion] = useState<Question | null>(null);
  useLayoutEffect(() => {
    if (question) first.current?.focus();
    else trigger.current?.focus();
  }, [question]);

  function ask(from: HTMLElement | null, next: Question) {
    trigger.current = from;
    setNotice('');
    setQuestion(next);
  }

  function finish(message: string) {
    setQuestion(null);
    setNotice(message);
    refresh();
  }

  function add(entries: Record<string, unknown>, theirProfile = false) {
    const count = addProgress(entries, theirProfile);
    finish(
      count === null
        ? 'This browser has no room for the file. Nothing was changed.'
        : count
          ? `Added ${count} ${count === 1 ? 'solve' : 'solves'}.`
          : 'Done. This file has no new solves.',
    );
  }

  async function open({ target }: ChangeEvent<HTMLInputElement>) {
    const [file] = target.files ?? [];
    if (!file) return;
    const content = file.size > largestFile ? null : await file.text().catch(() => '');
    // Lets the same file be chosen again.
    target.value = '';
    if (content === null) return setNotice('This file is too large. Nothing was changed.');
    const entries = readProgress(content);
    if (typeof entries === 'string') return setNotice(entries);
    const theirs = otherProfile(entries);
    if (!theirs) return add(entries);
    ask(document.activeElement as HTMLElement, {
      text: `The file has ${theirs.name ? 'the profile “' + theirs.name + '”' : 'another picture'}. Which profile do you want to keep?`,
      answers: [
        ['Keep mine', () => add(entries)],
        ['Use the one from the file', () => add(entries, true)],
      ],
    });
  }

  // The rest stays in place behind a question, so the focus can go back to it.
  return (
    <>
      {question && (
        <div role="group" aria-labelledby="transfer">
          <p id="transfer">
            <b>{question.text}</b>
          </p>
          <div className={styles.controls}>
            <button ref={first} onClick={() => setQuestion(null)}>
              Cancel
            </button>
            {question.answers.map(([label, answer]) => (
              <button key={label} onClick={answer}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div hidden={!!question}>
        <p>
          Your progress is only in this browser, and browsers can clear it. A file keeps a copy and
          moves it to another device.
        </p>
        <div className={styles.controls}>
          <button onClick={() => setNotice(save())}>
            <Icon name="download" />
            Save progress to a file
          </button>
          <button onClick={() => input.current?.click()}>
            <Icon name="upload" />
            Open a progress file
          </button>
          <input
            ref={input}
            type="file"
            accept=".json,application/json"
            hidden
            aria-label="Progress file"
            onChange={open}
          />
        </div>
        <details>
          <summary>Start over</summary>
          <p>Save a file first if you may want your progress back.</p>
          <div className={styles.controls}>
            <button
              onClick={(e) =>
                ask(e.currentTarget, {
                  text: 'Delete all solves? This empties your gallery, favorites, streak and scores. Unfinished games, your profile and settings stay.',
                  answers: [
                    [
                      'Delete all solves',
                      () =>
                        finish(
                          resetSolves()
                            ? 'All solves are deleted.'
                            : 'Could not delete. Try again.',
                        ),
                    ],
                  ],
                })
              }
            >
              Reset solves and stats
            </button>
            <button
              onClick={(e) =>
                ask(e.currentTarget, {
                  text: 'Delete everything? This also removes unfinished games, your profile and settings.',
                  answers: [
                    [
                      'Delete everything',
                      () => {
                        if (!resetEverything()) return finish('Could not delete. Try again.');
                        // The page still holds games in memory.
                        location.replace(location.pathname);
                      },
                    ],
                  ],
                })
              }
            >
              Reset everything
            </button>
          </div>
        </details>
      </div>
      <p aria-live="polite">{notice}</p>
    </>
  );
}
