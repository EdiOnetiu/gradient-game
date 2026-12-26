import { useRef, useState } from 'react';
import styles from './Game.module.css';

// Sends a link through the device or copies it, and keeps what to tell the player.
export function useSending() {
  const [notice, setNotice] = useState('');
  const [manual, setManual] = useState('');
  // Counts what was sent, so that a late answer to an older one is dropped.
  const turn = useRef(0);

  // Empties both. The answer tells later whether nothing was sent since.
  function begin() {
    setManual('');
    setNotice('');
    const mine = ++turn.current;
    return () => mine === turn.current;
  }

  async function copy(content: string, done = 'Link copied.') {
    const isLast = begin();
    try {
      await navigator.clipboard.writeText(content);
      if (isLast()) setNotice(done);
    } catch {
      if (!isLast()) return;
      setManual(content);
      setNotice('Select and copy the text below.');
    }
  }

  async function send(title: string, url: string, text?: string) {
    const isLast = begin();
    if (navigator.share) {
      try {
        await navigator.share({ text: text ?? title, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    if (!isLast()) return;
    await copy(text ? text + '\n' + url : url, text ? 'Result copied.' : undefined);
  }

  // For the end of the part that sends. A button says itself that it has copied.
  const answer = (
    <>
      <p
        aria-live="polite"
        className={notice.endsWith('copied.') ? styles.spoken : styles.description}
      >
        {notice}
      </p>
      {manual && (
        <textarea
          aria-label="Share text"
          readOnly
          value={manual}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </>
  );
  return { notice, setNotice, begin, copy, send, answer };
}
