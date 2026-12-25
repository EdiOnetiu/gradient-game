import { useEffect, useRef } from 'react';
import type { Puzzle } from './engine/puzzleId';
import styles from './Game.module.css';
import { Thumb } from './Thumb';

// Nothing but the colors, over the whole screen. A tap or any key closes it.
export default function Full({ puzzle, close }: { puzzle: Puzzle; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    // Browsers on iPhone have no full screen for pages, and the colors still fill the window.
    void node.requestFullscreen?.().catch(() => {});
    // Escape leaves the browser's full screen first.
    const leave = () => document.fullscreenElement ?? node.close();
    document.addEventListener('fullscreenchange', leave);
    return () => {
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
      onKeyDown={({ key }) => {
        // Escape closes it anyway. Closed here too, it would also reach the sheet below.
        if (key !== 'Tab' && key !== 'Escape') dialog.current?.close();
      }}
    >
      <button aria-label="Close full screen" onClick={() => dialog.current?.close()}>
        <Thumb puzzle={puzzle} />
      </button>
    </dialog>
  );
}
