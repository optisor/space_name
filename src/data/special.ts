import type { ClientId } from './clients';

/** The kinds of work that are not mining (special contracts design). */
export type SpecialKind = 'spin' | 'derelict' | 'asteroid' | 'reactor' | 'signal' | 'passenger' | 'test' | 'race' | 'box' | 'town';
/** Where a kind of work comes to you. */
export type Way = 'board' | 'bar' | 'radio';

export interface SpecialSpec {
  name: string;
  client: ClientId;
  ways: readonly Way[];
  /** Trust it needs. */
  trust: number;
  /** cr on time at the least trust it needs, and how much more for each step of trust over it, as a share. */
  cr: number;
  more: number;
  /** s it may take from when it is taken; null: as long as you like. */
  time: number | null;
  /** Where it is: in space, on one of these types of world, or nowhere in particular. */
  on: 'space' | readonly string[] | null;
  /** What they say, and what there is to do. */
  says: string;
  how: string;
}

const HOUR = 3600;
/** Pay is by danger: a trip costs some 550 cr, and a hold of iron brings about 1,800. */
export const SPECIAL: Readonly<Record<SpecialKind, SpecialSpec>> = {
  spin: { name: 'A ship, spinning', client: 'rescue', ways: ['board', 'radio'], trust: 0, cr: 2400, more: 0.2, time: 2 * HOUR, on: 'space', says: 'Her engine is dead and she turns like a wheel. They are alive in there.', how: 'Fly to her, match her spin and touch her ring. Do it before their air ends.' },
  derelict: { name: 'A silent ship', client: 'science', ways: ['board'], trust: 0, cr: 3800, more: 0.25, time: null, on: 'space', says: 'She stopped answering. Nobody has gone to ask why.', how: 'Go aboard, bring her power back and find her recorder.' },
  asteroid: { name: 'Break the asteroid', client: 'company', ways: ['board'], trust: 1, cr: 9000, more: 0.2, time: 3 * HOUR, on: 'space', says: 'It is on its way to the station. We would like it not to arrive.', how: 'Land on it, dig to its heart, set the charges there and get away.' },
  reactor: { name: 'A reactor going bad', client: 'rescue', ways: ['board', 'radio'], trust: 1, cr: 4200, more: 0.2, time: 3 * HOUR, on: ['storm', 'moon', 'ice'], says: 'It shut itself down, and the crew is sitting in the dark beside it.', how: 'Start it again, a few minutes at a time, and bring the crew out.' },
  signal: { name: 'A signal from below', client: 'science', ways: ['board'], trust: 1, cr: 3200, more: 0.3, time: null, on: ['moon', 'ice', 'storm', 'asteroid'], says: 'It repeats every eleven seconds. It comes from under the rock.', how: 'Follow the detector down, and see what is sending.' },
  passenger: { name: 'A passenger', client: 'rescue', ways: ['board', 'bar'], trust: 0, cr: 1500, more: 0.3, time: 3 * HOUR, on: ['moon', 'ice', 'storm'], says: 'They have never flown before. Please bear that in mind.', how: 'Take them there and back. Fly gently: their face tells you how it goes.' },
  test: { name: 'Test pilot', client: 'company', ways: ['board'], trust: 1, cr: 3600, more: 0.25, time: 4 * HOUR, on: ['moon', 'ice'], says: 'She is perfectly safe. Our own pilot is on holiday.', how: 'Fly her, find what is wrong with her, and set her down whole.' },
  race: { name: 'A canyon race', client: 'company', ways: ['board', 'bar'], trust: 0, cr: 1800, more: 0.3, time: 4 * HOUR, on: ['storm', 'ice', 'moon', 'giant'], says: 'Our name is on every gate. Do try to go through them.', how: 'Through every gate, faster than the others.' },
  box: { name: 'A sealed box', client: 'smugglers', ways: ['bar'], trust: 0, cr: 6500, more: 0.2, time: 3 * HOUR, on: ['moon', 'ice', 'asteroid', 'storm'], says: 'You do not open it. You do not ask. You are paid.', how: "Bring it to the mark. Don't open it." },
  town: { name: 'Found a town', client: 'science', ways: ['board'], trust: 2, cr: 12_000, more: 0, time: null, on: ['moon', 'ice', 'storm'], says: 'Forty people have signed the list. They need somebody to go first.', how: 'Choose the place and build the first shelter, power and air. Then bring what they ask for.' },
};
export const SPECIAL_KINDS = Object.keys(SPECIAL) as SpecialKind[];
export const isSpecialKind = (v: unknown): v is SpecialKind => typeof v === 'string' && Object.hasOwn(SPECIAL, v);
