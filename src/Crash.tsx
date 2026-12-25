import { Component, type ReactNode } from 'react';
import styles from './features/game/Game.module.css';
import { preferences } from './features/game/saved/storage';
import { saveFile } from './features/game/saved/saveFile';

// Shown in place of the game when it cannot go on. Uses nothing the game holds in memory.
export default class Crash extends Component<
  { children: ReactNode },
  { failed: boolean; notice: string }
> {
  override state = { failed: false, notice: '' };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  save = () => {
    let notice;
    try {
      notice = saveFile();
    } catch {
      notice = 'Could not create the file. Reload and try again.';
    }
    this.setState({ notice });
  };
  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className={styles.container + ' ' + styles.crash} data-theme={preferences().theme}>
        <div role="alert">
          <h1>Something went wrong</h1>
          <p>Your saved progress is still in this browser.</p>
        </div>
        <div className={styles.controls}>
          {/* Without the address, so that one broken page cannot fail again and again. */}
          <button className={styles.start} onClick={() => location.replace(location.pathname)}>
            Reload
          </button>
          <button onClick={this.save}>Save progress to a file</button>
        </div>
        <p aria-live="polite">{this.state.notice}</p>
      </main>
    );
  }
}
