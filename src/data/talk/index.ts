import type { PersonTalk } from './types';
import { CREW_TALKS } from './crew';
import { bea, hal, ilse, rui } from './street';
import { lena, nia, noor } from './clinic';
import { amina, edda, juno, oskar, pip } from './ring';
import { TALES } from './tales';
import { mara, tomas, viktor } from './trade';

/** What a story adds: it comes after what just happened to you, and before the small things one can ask. */
const told = (all: Readonly<Record<string, PersonTalk>>): Readonly<Record<string, PersonTalk>> => Object.fromEntries(Object.entries(all).map(([id, p]) => {
  const t = TALES[id];
  return [id, t ? { ...p, scenes: [...p.scenes, ...t.scenes], topics: [...(t.topics ?? []), ...p.topics] } : p];
}));

/** What people have to say, by their id: the named of `people.ts`, and those of `hands.ts`. */
export const TALKS: Readonly<Record<string, PersonTalk>> = told({ mara, tomas, viktor, ilse, bea, hal, rui, noor, lena, nia, pip, juno, oskar, amina, edda, ...CREW_TALKS });
