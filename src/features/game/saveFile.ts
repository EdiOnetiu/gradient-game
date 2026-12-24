import { exportProgress, noteSaved } from './progress';

// Offers every solve, name and setting as a file. Returns what to tell the player.
export function saveFile() {
  const content = exportProgress();
  if (!content) return 'There is nothing to save yet.';
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  const a = document.createElement('a');
  a.download = `gradient-game-${new Date().toISOString().slice(0, 10)}.json`;
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  noteSaved();
  return 'File requested. Keep it somewhere safe.';
}
