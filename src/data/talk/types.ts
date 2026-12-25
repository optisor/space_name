/**
 * How conversations are written down (station design, "Talking"). Everything people say is data of these shapes, kept
 * apart from the code that runs it (`game/talk.ts`), and `tests/game/talk.test.ts` walks all of it.
 *
 * A **need** says when something holds: words with spaces between them must all hold, `a|b` is either of two.
 *   `mara.guitar`     the fact was set (is not 0)        `!mara.guitar`   it was not
 *   `did.sale>=500`   also `<`, `=`                      `rui.m1~1`       set at least 1 visit to the station ago
 *   `did.wreck^1`     set at most 1 visit ago: since you were last here
 * Facts are set by replies (`mara.guitar`, `oskar.end=2`, `bea.bowls+1`), by the game (`did.…`, `on.…`, `lost.…`), or
 * are true of this moment (`now.…`, `job.…`, `crew.…`): see facts.ts.
 *
 * In what is said, `{world}` and the like are filled in: see WORDS in facts.ts.
 */
export type Need = string;
/** One text, or the first whose need holds; the last has none. */
export type Says = string | readonly (string | readonly [need: Need, says: string])[];

export interface Reply {
  say: string;
  /** The next node; `end` closes the conversation; none: back to what you can ask them. */
  to?: string;
  if?: Need;
  set?: string;
  /** What it does in the game, one thing or more: `pay:200`, `get:300`, `job:oskar`, `hand:oskar`, `drop:oskar`, `heal`, `hire:dov`, `sell`, `bench`. Refused, the reply is grey and says why. */
  do?: string;
}
/** What they say, and your replies; without replies it is followed by all you can ask them. */
export interface Node { says: Says; set?: string; replies?: readonly Reply[] }
/** The first is `start`. */
export type Nodes = Readonly<Record<string, Node>>;

/** Something they begin with, once in a journey, the first whose need holds. */
export interface Scene {
  id: string;
  if?: Need;
  /** It comes back each time this happened again since. */
  on?: string;
  nodes: Nodes;
}
/** Something you can ask. */
export interface Topic {
  id: string;
  ask: string;
  if?: Need;
  /** Asked once in a journey; or once a visit; or whenever you like. */
  again?: 'visit' | 'always';
  nodes: Nodes;
}

/** True news of the journey as it is; each kind has its own words to fill in (NEWS in facts.ts). */
export type NewsKind = 'high' | 'low' | 'rise' | 'fall' | 'glut' | 'near' | 'far' | 'storm' | 'solar' | 'fair' | 'card' | 'bill' | 'law';
export interface PersonTalk {
  /** In order: what matters most first. */
  scenes: readonly Scene[];
  /** When there is nothing new: one of these that holds, those not heard for longest first. */
  hellos: readonly (string | readonly [need: Need, says: string])[];
  /** The second time you come to them in one visit. */
  again: readonly string[];
  topics: readonly Topic[];
  /** How they tell news. */
  news?: { ask: string; says: Partial<Record<NewsKind, string>>; none: string };
  /** Their last word as you go. */
  bye: readonly string[];
}
