import chapter1 from './chapter-1.json';
import chapter2 from './chapter-2.json';
import chapter3 from './chapter-3.json';
import { parsePuzzle } from './engine/puzzleId';

export const chapters = [chapter1, chapter2, chapter3].map((chapter) => ({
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
// The first unsolved level is the open one.
export const openLevel = (best: Best) => levels.find((level) => !isDone(best)(level));
// Where a win leads. An older game that is no level leads to the open one.
export const levelAfter = (id: string, best: Best) => {
  const level = levelOf(id);
  return level ? levels[levels.indexOf(level) + 1] : openLevel(best);
};
