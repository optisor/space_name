import type { Work } from '../game/contracts';

/**
 * The work on the worlds that belongs to a story (station design, "Talking"): asked for by a person, not by the board.
 * It has no time, no star and no pay on paper; what comes of it is said in the conversation.
 */
export const STORY_IDS = ['oskar', 'pip', 'noor', 'rui', 'edda', 'viktor'] as const;
export type StoryId = (typeof STORY_IDS)[number];
export interface StoryWork { who: string; /** What it is called on your lists. */ name: string; world: string; work: Work; seed: number }
export const STORY_WORK: Readonly<Record<StoryId, StoryWork>> = {
  oskar: { who: 'Oskar', name: 'Jonas\'s lander', world: 'moon-1001', work: { kind: 'load', good: 'silver', kg: 200 }, seed: 2601 },
  pip: { who: 'Pip', name: 'A pad for Pip', world: 'moon-1001', work: { kind: 'pad', size: 6, lamps: 4 }, seed: 1177 },
  noor: { who: 'Dr Aziz', name: 'The shelter', world: 'ice-1005', work: { kind: 'field', solar: 2, battery: 1 }, seed: 6306 },
  rui: { who: 'Rui', name: 'Nickel for strings', world: 'asteroid-1003', work: { kind: 'goods', good: 'nickel', kg: 500 }, seed: 6 },
  edda: { who: 'Edda', name: 'Potash for a tree', world: 'storm-1002', work: { kind: 'goods', good: 'potash', kg: 1000 }, seed: 19 },
  viktor: { who: 'Viktor', name: 'Card 1184', world: 'asteroid-1003', work: { kind: 'miner' }, seed: 1184 },
};
