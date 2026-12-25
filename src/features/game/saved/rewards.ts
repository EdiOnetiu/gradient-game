import { parsePuzzle } from '../engine/puzzleId';
import gradients from '../streak-gradients.json';

// One special gradient for each length a streak has reached. It plays as a shared puzzle.
export const rewards = Object.entries(gradients).map(([days, { name, corners }]) => ({
  days: Number(days),
  name,
  puzzle: parsePuzzle(`v3-6x6-${corners}-c-${days}`)!,
}));

export type Reward = (typeof rewards)[number];
export const rewardOf = (id: string) => rewards.find(({ puzzle }) => puzzle.id === id);
