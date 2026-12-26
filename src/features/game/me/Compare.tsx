import { useMemo, useRef, type ReactNode, type RefObject, type CSSProperties } from 'react';
import { CopyHere } from '../Copied';
import styles from '../Game.module.css';
import { Group } from '../Group';
import Icon from '../Icon';
import { isBirthday } from '../birthdays';
import { chapters } from '../levels/levels';
import { badgesOf, type Badge } from '../saved/badgeRules';
import { compareLink, knows, numberNames, readSide, sideOf, type Side } from '../saved/compare';
import { Sheet } from '../Sheet';
import { useSending } from '../useSending';
import type { Play } from '../useGame';
import { Medal } from './Badges';
import { BackToGame, useHash } from './Me';
import { Picture } from './Profile';

const number = new Intl.NumberFormat('en-GB');

// Begins again with another link, so that none with a removed name or picture stays to be copied.
function Send({ link }: { link: string }) {
  const { notice, send, answer } = useSending();
  return (
    <>
      <Group>
        <div className={styles.rows}>
          <button onClick={() => send('Gradient Game · Compare with me', link)}>
            <Icon name="share" />
            {notice === 'Link copied.' ? notice : 'Share link'}
          </button>
        </div>
      </Group>
      {answer}
    </>
  );
}

// The way to send the own side, from Me or back to a friend. Says first what the link shows.
export function SendSide({ play, back = false }: { play: Play; back?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { after, profile } = play;
  const link = useMemo(() => compareLink(sideOf(after, profile)), [after, profile]);
  const open = () => dialog.current?.showModal();
  return (
    <>
      {back ? (
        <div className={styles.controls}>
          <button className={styles.start} onClick={open}>
            <Icon name="share" />
            Send yours back
          </button>
        </div>
      ) : (
        <Group>
          <div className={styles.rows}>
            <button onClick={open}>
              <Icon name="share" />
              Compare with a friend
              <Icon name="forward" />
            </button>
          </div>
        </Group>
      )}
      <Sheet title="Compare with a friend" dialog={dialog}>
        <Group>
          <p>Your friend opens the link and sees both of you side by side.</p>
          <p>
            <b>It shows</b> your nickname, picture and title, six numbers from Me and which badges
            you have, as they are today.
          </p>
          <p>
            <b>It never shows</b> your birthday, dates or gradients.
          </p>
          {isBirthday(profile.corners) && (
            <p>Your picture is a birthday gradient, so your friend sees the usual one instead.</p>
          )}
        </Group>
        <Send key={link} link={link} />
      </Sheet>
    </>
  );
}

function Player({
  side,
  title,
  children,
}: {
  side: Side;
  title?: string | undefined;
  children?: ReactNode;
}) {
  return (
    <div>
      <Picture corners={side.corners} />
      <b dir="auto">{side.name}</b>
      {title && <p>{title}</p>}
      {children}
    </div>
  );
}

function Medals({ badges, secrets = 0 }: { badges: readonly Badge[]; secrets?: number }) {
  return (
    <ul className={styles.badges}>
      {badges.map((badge) => (
        <li key={badge.id} className={styles.shown}>
          <Medal badge={badge} />
          <span className={styles.label}>{badge.name}</span>
        </li>
      ))}
      {secrets > 0 && (
        <li className={styles.discover}>
          <span className={styles.unearned} aria-hidden="true">
            ?
          </span>
          <span className={styles.label}>
            {secrets > 1 ? secrets + ' secret badges' : 'A secret badge'}
          </span>
        </li>
      )}
    </ul>
  );
}

// The player on the left and the friend from the link on the right. Nobody wins.
export default function Compare({
  heading,
  play,
}: {
  heading: RefObject<HTMLHeadingElement | null>;
  play: Play;
}) {
  const hash = useHash();
  const theirs = useMemo(() => {
    const side = readSide(hash);
    return side && { ...side, name: side.name ?? 'Your friend' };
  }, [hash]);
  const { after, profile } = play;
  const [mine, badges] = useMemo(() => {
    const side = sideOf(after, profile);
    return [{ ...side, name: side.name ?? 'You' }, badgesOf(after)];
  }, [after, profile]);
  const page = (children: ReactNode) => (
    <section className={styles.page}>
      <BackToGame phase={play.phase} />
      <h2 ref={heading} tabIndex={-1}>
        Side by side
      </h2>
      {children}
    </section>
  );
  if (!theirs) return page(<p>This link is not complete. Ask your friend to send it again.</p>);

  if (!after.solves.length)
    return page(
      <>
        <div className={styles.invitation}>
          <Player side={theirs}>
            <ul>
              {[0, 2, 4].map((i) => (
                <li key={i}>
                  <b>{number.format(theirs.numbers[i]!)}</b> {numberNames[i]!.toLowerCase()}
                </li>
              ))}
            </ul>
          </Player>
          <div>
            <p>Your side begins with your first gradient</p>
            <div className={styles.controls}>
              <a href="#" className={styles.start}>
                <Icon name="play" />
                Play
              </a>
            </div>
          </div>
        </div>
        <CopyHere />
      </>,
    );

  const isSecret = ({ id, secret }: Badge) => secret && !mine.badges.has(id);
  const titleOf = ({ title }: Side) =>
    badges.find((badge) => badge.id === title && !isSecret(badge))?.name ??
    chapters.find(({ id }) => id === title)?.title;
  const has =
    ({ badges }: Side) =>
    (badge: Badge) =>
      badges.has(badge.id);
  const own = badges.filter((badge) => has(mine)(badge) && knows(theirs, badge.id));
  const both = own.filter(has(theirs));
  const only = own.filter((badge) => !both.includes(badge));
  // A Masterpiece of the friend is shown complete.
  const other = badges
    .filter((badge) => has(theirs)(badge) && !has(mine)(badge))
    .map((badge): Badge =>
      badge.parts
        ? { ...badge, step: 1, parts: { tiles: badge.parts.tiles.map(() => true), star: true } }
        : badge,
    );
  const open = other.filter((badge) => !isSecret(badge));
  const secrets = other.length - open.length;
  // Two groups next to each other share their rows: a heading, then two badges in each.
  const longest = Math.max(only.length, open.length + (secrets ? 1 : 0));
  const half = only.length > 0 &&
    other.length > 0 && {
      'data-half': true,
      style: { '--rows': 1 + Math.ceil(longest / 2) } as CSSProperties,
    };
  return page(
    <>
      <div className={styles.players}>
        <Player side={mine} title={titleOf(mine)} />
        <Player side={theirs} title={titleOf(theirs)} />
      </div>
      <CopyHere />
      <section aria-label="Numbers">
        <h3>Numbers</h3>
        <ul className={styles.numbers}>
          {numberNames.map((name, i) => {
            const [left, right] = [mine, theirs].map(({ numbers }) => number.format(numbers[i]!));
            return (
              <li key={name}>
                <span className={styles.spoken}>
                  {name}: you {left}, <bdi>{theirs.name}</bdi> {right}
                </span>
                <span aria-hidden="true">
                  <Picture corners={mine.corners} />
                  <b>{left}</b>
                </span>
                <span aria-hidden="true">{name}</span>
                <span aria-hidden="true">
                  <b>{right}</b>
                  <Picture corners={theirs.corners} />
                </span>
              </li>
            );
          })}
        </ul>
      </section>
      {own.length + other.length > 0 && (
        <section aria-label="Badges" className={styles.shared}>
          <h3>Badges</h3>
          {both.length > 0 && (
            <div>
              <h4>Both of you</h4>
              <Medals badges={both} />
            </div>
          )}
          {only.length > 0 && (
            <div {...half}>
              <h4>Only you</h4>
              <Medals badges={only} />
            </div>
          )}
          {other.length > 0 && (
            <div {...half}>
              <h4>
                Only <bdi>{theirs.name === 'Your friend' ? 'your friend' : theirs.name}</bdi>
              </h4>
              <Medals badges={open} secrets={secrets} />
            </div>
          )}
        </section>
      )}
      <SendSide play={play} back />
    </>,
  );
}
