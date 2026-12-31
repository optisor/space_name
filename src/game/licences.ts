import { HULL_IDS, HULLS, SHIP_IDS, SHIPS, type HullId, type ShipId } from '../data/ships';
import { timeText } from './contracts';
import type { Fleet } from './fleet';
import type { Memory } from './memory';

/** Any ship there is a licence for: a shuttle or a mothership. */
export type Craft = ShipId | HullId;
export const CRAFT: readonly Craft[] = [...SHIP_IDS, ...HULL_IDS];
export const isShuttle = (id: Craft): id is ShipId => Object.hasOwn(SHIPS, id);
export const craftName = (id: Craft): string => (isShuttle(id) ? SHIPS[id].name : HULLS[id].name);
/** What the pilot of a ship must know, in a line; empty for the first shuttle and the first mothership. */
export const habitLine = (id: Craft): string => (isShuttle(id) ? SHIPS[id].habit.line : HULLS[id].habit.line);

/** Until when the station watch keeps a licence (special contracts design): it comes back by itself. */
export const keptFact = (id: Craft): string => `kept.${id}`;
/** Gives back every licence the watch keeps. */
export function giveBack(m: Memory, clock: number): void {
  for (const id of CRAFT) if (m.get(keptFact(id))) m.set(keptFact(id), 0, clock);
}

/** The names under which the journey remembers a licence, and that its lesson is passed. Those of the council, for ores, are others. */
export const licenceFact = (id: Craft): string => `fly.${id}`;
export const lessonFact = (id: Craft): string => `fly.${id}.lesson`;
/** Set once a journey has its licences: one without it is from before there were any. */
const KEPT = 'fly.kept';
/** Set in a new journey until it first undocks: it is told what comes next. */
export const FIRST = 'fly.first';

/** Why a ship is not rented, sold or flown. */
export const NO_LICENCE = 'Earn her licence in the simulator';

/** Which licences you have (ship looks design, "The licences"): yours, whoever of the crew you play as, and for good. */
export class Licences {
  /** `clock`: the journey's; without it none is ever kept from you. */
  constructor(private readonly memory: () => Pick<Memory, 'get'>, private readonly clock: () => number = () => Infinity) {}

  has(id: Craft): boolean {
    return this.memory().get(licenceFact(id)) > 0 && !this.kept(id);
  }
  /** s the station watch still keeps it. */
  kept(id: Craft): number {
    return Math.max(0, this.memory().get(keptFact(id)) - this.clock());
  }
  /** Why she cannot be flown, or null. */
  why(id: Craft): string | null {
    return this.has(id) ? null : this.kept(id) ? `The station watch keeps this licence for ${timeText(this.kept(id))}` : NO_LICENCE;
  }
  /** What has to come first, said of a flight that waits. */
  first(id: Craft): string {
    return this.kept(id) ? `The watch keeps your ${craftName(id)} licence for ${timeText(this.kept(id))}` : licenceFirst(id);
  }
  /** Her lesson is passed: the exam is open. */
  taught(id: Craft): boolean {
    return this.memory().get(licenceFact(id)) > 0 || this.memory().get(lessonFact(id)) > 0;
  }
  /** Why none of these can be had: the first of them without a licence; or null. */
  refusal(...ids: readonly Craft[]): string | null {
    return ids.map((id) => this.why(id)).find((w) => w !== null) ?? null;
  }
  /** The first ship of the next flight you may not fly yet: the shuttles first; or null. */
  missing(hull: HullId, fleet: Pick<Fleet, 'whole'>): Craft | null {
    return [...fleet.whole.map((s) => s.id), hull].find((id) => !this.has(id)) ?? null;
  }
}

/** What is said of a flight that waits for a licence. */
export const licenceFirst = (id: Craft): string => `First: your ${craftName(id)} licence, in the simulator`;

/** A new journey: no licence at all. */
export function noLicences(m: Memory): void {
  m.set(KEPT, 1, 0);
  m.set(FIRST, 1, 0);
}
/** A journey from before there were licences has those of the first two ships, and of every ship it owns or rents. */
export function giveOld(m: Memory, fleet: Fleet, hulls: readonly (HullId | null)[]): void {
  if (m.get(KEPT)) return;
  for (const id of ['basic', 'standard', ...fleet.list.map((s) => s.id), ...hulls] as const) if (id) m.set(licenceFact(id), 1, 0);
  m.set(KEPT, 1, 0);
}
