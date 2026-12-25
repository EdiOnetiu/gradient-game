import chapter1 from './chapter-1.json';
import chapter2 from './chapter-2.json';
import chapter3 from './chapter-3.json';
import chapter4 from './chapter-4.json';
import chapter5 from './chapter-5.json';
import chapter6 from './chapter-6.json';
import chapter7 from './chapter-7.json';
import chapter8 from './chapter-8.json';
import chapter9 from './chapter-9.json';
import { parsePuzzle } from '../engine/puzzleId';

// A new chapter always goes to the end. The released ones never change.
export const chapters = [
  chapter1,
  chapter2,
  chapter3,
  chapter4,
  chapter5,
  chapter6,
  chapter7,
  chapter8,
  chapter9,
].map((chapter, i) => ({
  // Finishing all levels opens the title for the profile.
  id: 'chapter-' + (i + 1),
  title: chapter.title,
  name: chapter.name,
  levels: chapter.levels.map(({ name, id }, i) => ({
    name,
    number: i + 1,
    puzzle: parsePuzzle(id)!,
  })),
}));

const levels = chapters.flatMap((chapter) => chapter.levels);

export type Level = (typeof levels)[number];
// Best Classic scores per puzzle ID, see records. A solved level has one.
type Best = Record<string, number>;

export const isDone = (best: Best) => (level: Level) => level.puzzle.id in best;
export const levelOf = (id: string) => levels.find(({ puzzle }) => puzzle.id === id);
export const chapterOf = (level: Level) => chapters.find((one) => one.levels.includes(level))!;
export const isFinished = (chapter: (typeof chapters)[number], best: Best) =>
  chapter.levels.every(isDone(best));
export const isChapterTitle = (id: unknown): id is string => chapters.some((one) => one.id === id);
// The first unsolved level is the open one.
export const openLevel = (best: Best) => levels.find((level) => !isDone(best)(level));
// Where a win leads. An older game that is no level leads to the open one.
export const levelAfter = (id: string, best: Best) => {
  const level = levelOf(id);
  return level ? levels[levels.indexOf(level) + 1] : openLevel(best);
};
