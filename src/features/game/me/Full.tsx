import { useEffect, useRef, type ReactNode } from 'react';
import { useHold } from '../Sheet';
import styles from '../Game.module.css';

// Nothing but the colors, over the whole screen. A tap or any key closes it.
// Only an action has its own tap and keys.
export default function Full({
  children,
  action,
  close,
}: {
  children: ReactNode;
  action?: ReactNode;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useHold(dialog);
  useEffect(() => {
    const node = dialog.current!;
    // Browsers refuse full screen for a dialog, so the page takes it and the dialog opens on top.
    // Browsers on iPhone have no full screen for pages, and the colors still fill the window.
    let closed = false;
    const page = document.documentElement;
    void Promise.resolve(page.requestFullscreen?.())
      .catch(() => {})
      .then(() => {
        if (!closed) node.showModal();
        else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      });
    // Escape leaves the browser's full screen first.
    const leave = () => document.fullscreenElement ?? node.close();
    document.addEventListener('fullscreenchange', leave);
    return () => {
      closed = true;
      document.removeEventListener('fullscreenchange', leave);
      node.close();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label="Full screen"
      className={styles.full}
      onClose={() => {
        // The event comes late.
        if (dialog.current?.open) return;
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
        close();
      }}
      onKeyDown={(event) => {
        // Escape closes it anyway. Closed here too, it would also reach the sheet below.
        if (event.key === 'Tab' || event.key === 'Escape') return;
        // Otherwise Enter would press the button that takes the focus back, and open it again.
        event.preventDefault();
        dialog.current?.close();
      }}
    >
      <button aria-label="Close full screen" onClick={() => dialog.current?.close()}>
        {children}
      </button>
      {action && (
        <div
          className={styles.action}
          onKeyDown={(event) => event.key !== 'Escape' && event.stopPropagation()}
        >
          {action}
        </div>
      )}
    </dialog>
  );
}
