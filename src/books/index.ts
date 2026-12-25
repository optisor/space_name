import type { CommodityId } from '../data/resources';
import { FIELD, RARE, WORLDS } from './beyond';
import { HEAT } from './heat';
import { READING } from './reading';
import type { Chapter, Part } from './types';
import { WEATHER } from './weather';

/** The geology course of the library, in order (geology books design). */
export const PARTS: readonly Part[] = [READING, HEAT, WEATHER, RARE, WORLDS, FIELD];
export const CHAPTERS: readonly Chapter[] = PARTS.flatMap((p) => p.chapters);
export const chapterOf = (id: string): Chapter | undefined => CHAPTERS.find((c) => c.id === id);
/** The chapters that tell where an ore is found, the one most about it first. */
export function chaptersOn(ore: CommodityId): Chapter[] {
  const on = [HEAT, WEATHER, RARE, WORLDS].flatMap((p) => p.chapters).filter((c) => c.ores.includes(ore));
  return on.sort((a, b) => a.ores.indexOf(ore) - b.ores.indexOf(ore));
}
