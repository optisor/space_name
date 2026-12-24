import type { PersonTalk } from './types';
import { bea, hal, ilse, rui } from './street';
import { lena, nia, noor } from './clinic';
import { amina, edda, juno, oskar, pip } from './ring';
import { mara, tomas, viktor } from './trade';

/** What each of the named has to say, by their id in `people.ts`. */
export const TALKS: Readonly<Record<string, PersonTalk>> = { mara, tomas, viktor, ilse, bea, hal, rui, noor, lena, nia, pip, juno, oskar, amina, edda };
