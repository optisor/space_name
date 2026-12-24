import type { PersonTalk } from './types';
import { CREW_TALKS } from './crew';
import { bea, hal, ilse, rui } from './street';
import { lena, nia, noor } from './clinic';
import { amina, edda, juno, oskar, pip } from './ring';
import { mara, tomas, viktor } from './trade';

/** What people have to say, by their id: the named of `people.ts`, and those of `hands.ts`. */
export const TALKS: Readonly<Record<string, PersonTalk>> = { mara, tomas, viktor, ilse, bea, hal, rui, noor, lena, nia, pip, juno, oskar, amina, edda, ...CREW_TALKS };
