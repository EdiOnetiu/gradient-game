import { useEffect, useRef, type PointerEvent, type ReactNode, type RefObject } from 'react';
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

type Point = { target: EventTarget | null; clientX: number; clientY: number };
function isOutside(node: HTMLElement, { target, clientX: x, clientY: y }: Point) {
  if (target !== node) return false;
  const { left, right, top, bottom } = node.getBoundingClientRect();
  return x < left || x > right || y < top || y > bottom;
}

// A finger or a wheel would scroll the page behind an open dialog from any place that does not
// scroll itself. React listens too late to stop that.
export function useHold(dialog: RefObject<HTMLDialogElement | null>, shown = true) {
  useEffect(() => {
    const node = dialog.current;
    if (!shown || !node) return;
    const hold = (event: TouchEvent | WheelEvent) => {
      const touch = 'touches' in event;
      const point = touch ? event.touches[0] : event;
      // A sheet can lie inside another one, and only the upper one counts.
      if (!point || !node.open || (point.target as Element).closest('dialog') !== node) return;
      // Two fingers and the wheel with a key zoom. A page that is zoomed in moves freely.
      if (event.ctrlKey || (touch && event.touches.length > 1) || visualViewport!.scale > 1) return;
      // Firefox turns a wheel to the page once the sheet is at its end.
      const scrolls = (area: Element) => {
        const rest = area.scrollHeight - area.clientHeight;
        if (rest <= 0 || touch) return rest > 0;
        return event.deltaY < 0 ? area.scrollTop > 0 : area.scrollTop < rest - 1;
      };
      // A text field scrolls by itself, and a finger also selects in it.
      const field = (point.target as Element).closest('textarea, input[type=text]');
      if (field && (touch || (field.matches('textarea') && scrolls(field)))) return;
      if (!scrolls(node) || isOutside(node, point)) event.preventDefault();
    };
    // Safari turns these keys to the page behind.
    const press = (event: KeyboardEvent) => {
      const { scrollTop: top, scrollHeight: end, clientHeight } = node;
      const page = clientHeight * 0.9;
      const to = { Home: 0, End: end, PageUp: top - page, PageDown: top + page }[event.key];
      if (to === undefined || !node.open || event.defaultPrevented) return;
      const target = event.target as Element;
      if (target.closest('input:not([type=checkbox]), textarea, select')) return;
      const upper = [...document.querySelectorAll('dialog[open]')].at(-1);
      if ((target.closest('dialog') ?? upper) !== node) return;
      event.preventDefault();
      node.scrollTop = to;
    };
    document.addEventListener('keydown', press);
    node.addEventListener('touchmove', hold, { passive: false });
    // Chromium does not let a dialog itself stop a wheel over the dimmed page.
    document.addEventListener('wheel', hold, { passive: false });
    return () => {
      document.removeEventListener('keydown', press);
      node.removeEventListener('touchmove', hold);
      document.removeEventListener('wheel', hold);
    };
  }, [dialog, shown]);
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

  useHold(dialog);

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
      onPointerDown={(event) => (outside.current = isOutside(dialog.current!, event))}
      onClick={(event) => {
        // Only a tap that begins and ends outside closes, not selecting text.
        if (outside.current && isOutside(dialog.current!, event)) dialog.current?.close();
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
