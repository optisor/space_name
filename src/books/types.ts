import type { CommodityId } from '../data/resources';

/** One answer of an exercise: a place on the picture (a number is drawn there), a stone, or just words. */
export interface Answer { label: string; ok: boolean; why: string; at?: readonly [number, number]; stone?: string }
export interface Exercise { ask: string; picture?: string; answers: readonly Answer[]; /** The hill you walk over and drill, of the chapter on copper. */ walk?: true }
export interface Chapter {
  id: string;
  title: string;
  /** What it is about in a few words, for the list. */
  about: string;
  ores: readonly CommodityId[];
  picture: string;
  /** The short part: half a page. */
  short: readonly string[];
  /** The full explanation, opened with "Read more". */
  more: readonly { head: string; text: string }[];
  /** Real places, with what is or was dug there. */
  mines: readonly (readonly [name: string, what: string])[];
  earth: string;
  game: string;
  /** What the game invents, so that nobody learns something false. */
  made?: string;
  exercise: Exercise;
  sources: readonly (readonly [title: string, url: string])[];
}
export interface Part { title: string; chapters: readonly Chapter[] }
