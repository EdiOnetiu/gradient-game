import { useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { badgesOf } from '../saved/badgeRules';
import { chapters, isFinished } from '../levels/levels';
import { createAfterglow } from '../engine/afterglow';
import styles from '../Game.module.css';
import { Group } from '../Group';
import { AskBirthday, DayPicker, isDay, noDay } from './Birthday';
import { birthdayDate, birthdayParts } from '../birthdays';
import Icon from '../Icon';
import { cornersOf } from '../saved/storage';
import { Sheet } from '../Sheet';
import type { Play } from '../useGame';

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' });
const withYear = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' });
const startOf = (at: number) =>
  (new Date(at).getFullYear() === new Date().getFullYear() ? day : withYear).format(at);
const standard = cornersOf(createAfterglow(4, 0).id);

// Four colors blended in a circle.
export function Picture({ corners = standard }: { corners?: string | undefined }) {
  const [a, b, c, d] = corners.match(/.{6}/g)!.map((color) => '#' + color);
  const across = (from?: string, to?: string) => ({
    background: `linear-gradient(to right in oklab, ${from}, ${to})`,
  });
  return (
    <span className={styles.picture} style={across(a, b)} aria-hidden="true">
      <span style={across(c, d)} />
    </span>
  );
}

// Everything here is optional. The children are the heading.
export default function Profile({
  play,
  edit,
  close,
  children,
}: {
  play: Play;
  edit: boolean;
  close: () => void;
  children: ReactNode;
}) {
  const { profile, changeProfile, after } = play;
  // A badge that was the title stays in the list, to go back to it.
  const [first] = useState(profile.title);
  const badges = badgesOf(after).filter(
    ({ id, step }) => step && (id === first || id === profile.title),
  );
  const badge = badges.find(({ id }) => id === profile.title);
  const open = (chapter: (typeof chapters)[number]) => isFinished(chapter, after.best);
  const chapter = chapters.find((one) => one.id === profile.title && open(one));
  const title = badge?.name ?? chapter?.title;
  const birthday = birthdayParts(profile.birthday);
  const [chosen, choose] = useState(noDay);
  // After it is removed, the question begins empty.
  if (birthday && chosen !== noDay) choose(noDay);
  const dialog = useRef<HTMLDialogElement>(null);
  function setBirthday(birthday: string | undefined) {
    flushSync(() => changeProfile({ birthday }));
    // The button is gone, the day stays.
    dialog.current?.querySelector('select')?.focus();
  }
  // Settings leads straight to the sheet.
  useEffect(() => {
    if (!edit) return;
    const node = dialog.current;
    // Both in one frame, or the bright page would flash between the two sheets.
    document
      .querySelectorAll('dialog[open]')
      .forEach((open) => (open as HTMLDialogElement).close());
    // Settings kept the page from taking the focus, which comes back here afterwards.
    node?.parentElement?.querySelector<HTMLElement>('h2[tabindex]')?.focus({ preventScroll: true });
    node?.showModal();
    return () => node?.close();
  }, [edit]);
  return (
    <>
      <div className={styles.profile}>
        <Picture corners={profile.corners} />
        <div>
          {children}
          {title && <p>{title}</p>}
          {after.gallery.length > 0 && <p>Playing since {startOf(after.since)}</p>}
        </div>
        <button aria-label="Edit profile" onClick={() => dialog.current?.showModal()}>
          Edit
        </button>
      </div>
      <Sheet
        title="Your profile"
        dialog={dialog}
        onClose={() => {
          // The event comes late: by then the sheet may be open again.
          if (edit && !dialog.current?.open) close();
        }}
      >
        <Group title="Your name">
          <label>
            Nickname
            <input
              type="text"
              dir="auto"
              autoComplete="nickname"
              aria-describedby="about-name"
              value={profile.name ?? ''}
              onChange={({ target }) => changeProfile({ name: target.value })}
            />
          </label>
          <p id="about-name">
            Optional, up to 20 characters. It stays on this device until you share it.
          </p>
        </Group>
        <Group title="Your birthday">
          {birthday ? (
            <>
              <DayPicker
                {...birthday}
                change={(next) =>
                  isDay(next) && changeProfile({ birthday: birthdayDate(next.month, next.day) })
                }
              />
              <div className={styles.rows}>
                <button onClick={() => setBirthday(undefined)}>
                  <Icon name="close" />
                  Remove birthday
                </button>
              </div>
            </>
          ) : (
            <AskBirthday chosen={chosen} choose={choose} save={setBirthday} />
          )}
        </Group>
        <Group title="Your title">
          {[
            { id: undefined, title: 'No title', name: '' },
            ...badges.map(({ id, name }) => ({ id, title: name, name: '' })),
            ...chapters.filter(open).map((one) => ({ ...one, name: '' })),
            ...chapters.filter((one) => !open(one)),
          ].map(({ id, title: text, name }) => (
            <label key={text}>
              <span>
                {text}
                {name && <small>Finish {name} in Classic</small>}
              </span>
              {name && <Icon name="lock" />}
              <input
                type="radio"
                name="title"
                className={name && styles.spoken}
                disabled={!!name}
                checked={id === (title ? profile.title : undefined)}
                onChange={() => changeProfile({ title: id })}
              />
            </label>
          ))}
          <p>Earned badges can be a title too. Open one and choose it there.</p>
        </Group>
        <Group title="Your picture">
          <div className={styles.portrait}>
            <Picture corners={profile.corners} />
            <p>
              For another picture, open a gradient in your gallery and choose <b>Picture</b>.
            </p>
          </div>
          {profile.corners && (
            <div className={styles.rows}>
              <button onClick={() => changeProfile({ corners: undefined })}>
                <Icon name="restart" />
                Use the first picture
              </button>
            </div>
          )}
        </Group>
      </Sheet>
    </>
  );
}
