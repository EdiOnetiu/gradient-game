import {
  useEffect,
  useRef,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import Icon from './Icon';
import styles from './Game.module.css';

// The way back inside a sheet. It has the focus when its view opens.
export function Return({ onClick, children }: { onClick: () => void; children: string }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);
  return (
    <button ref={button} className={styles.back} onClick={onClick}>
      <Icon name="back" />
      <span>{children}</span>
    </button>
  );
}

// Slides up from below. Closes with X, Escape, a tap outside or by pulling its top down.
export function Sheet({
  title,
  dialog,
  onClose,
  children,
}: {
  title: string;
  dialog: RefObject<HTMLDialogElement | null>;
  onClose?: () => void;
  children: ReactNode;
}) {
  // Where and when a pull began.
  const pull = useRef<{ y: number; at: number } | null>(null);
  const outside = useRef(false);

  function isOutside({ target, clientX: x, clientY: y }: MouseEvent) {
    if (target !== dialog.current) return false;
    const { left, right, top, bottom } = dialog.current!.getBoundingClientRect();
    return x < left || x > right || y < top || y > bottom;
  }

  function release({ currentTarget, clientY, timeStamp, type }: PointerEvent) {
    const node = currentTarget.closest('dialog')!;
    if (!pull.current) return;
    const distance = Math.max(0, clientY - pull.current.y);
    const speed = distance / (timeStamp - pull.current.at);
    const closes = type === 'pointerup' && (distance > 120 || (distance > 24 && speed > 0.5));
    pull.current = null;
    node.style.translate = '';
    const done = () => closes && node.close();
    // Reduced motion also removes the opening animation.
    if (!distance || getComputedStyle(node).animationName === 'none') return done();
    node.animate({ translate: ['0 ' + distance + 'px', closes ? '0 100%' : '0 0'] }, 180).onfinish =
      done;
  }

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      className={styles.sheet}
      onClose={onClose}
      onPointerDown={(event) => (outside.current = isOutside(event))}
      onClick={(event) => {
        // Only a tap that begins and ends outside closes, not selecting text.
        if (outside.current && isOutside(event)) dialog.current?.close();
      }}
    >
      <div
        className={styles.grip}
        onPointerDown={(event) => {
          if (event.button || (event.target as Element).closest('button')) return;
          pull.current = { y: event.clientY, at: event.timeStamp };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={({ currentTarget, clientY }) => {
          if (!pull.current) return;
          const distance = Math.max(0, clientY - pull.current.y);
          currentTarget.closest('dialog')!.style.translate = `0 ${distance}px`;
        }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <div className={styles.bar}>
          <h2>{title}</h2>
          <button aria-label={'Close ' + title} onClick={() => dialog.current?.close()}>
            <Icon name="close" />
          </button>
        </div>
      </div>
      {children}
    </dialog>
  );
}
