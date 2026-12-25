import { useRef, useState, type ReactNode } from 'react';
import { badgesOf } from './badgeRules';
import { chapters, isFinished } from './levels';
import { createAfterglow } from './engine/afterglow';
import styles from './Game.module.css';
import { Group } from './Group';
import { DayPicker } from './Birthday';
import { birthdayDate, birthdayParts } from './birthdays';
import Icon from './Icon';
import { cornersOf } from './progress';
import Streak from './Streak';
import { Sheet } from './Sheet';
import type { Play } from './useGame';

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
export default function Profile({ play, children }: { play: Play; children: ReactNode }) {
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
  const dialog = useRef<HTMLDialogElement>(null);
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
      <Streak summary={after} />
      <Sheet title="Your profile" dialog={dialog}>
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
          <p id="about-name">Optional, up to 20 characters. It stays on this device.</p>
        </Group>
        {birthday && (
          <Group title="Your birthday">
            <DayPicker
              {...birthday}
              change={({ month, day }) => changeProfile({ birthday: birthdayDate(month, day) })}
            />
            <div className={styles.controls}>
              <button
                onClick={() => {
                  changeProfile({ birthday: undefined });
                  // This button goes away, the X stays.
                  dialog.current?.querySelector('button')?.focus();
                }}
              >
                Remove birthday
              </button>
            </div>
          </Group>
        )}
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
              For another picture, open a gradient in your gallery and choose{' '}
              <b>Use as my picture</b>.
            </p>
          </div>
          {profile.corners && (
            <div className={styles.controls}>
              <button onClick={() => changeProfile({ corners: undefined })}>
                Use the first picture
              </button>
            </div>
          )}
        </Group>
      </Sheet>
    </>
  );
}
