import { LEVELS, RANKS, type Level } from '../data/levels';

/** m/s down under which a touch is soft, and the share of the circle that is its middle (simulator levels design). */
export const SOFT = 1.8, MIDDLE = 1 / 3;
/** How a level was flown: of two landings the worse of each. `down` m/s, `off` m from the middle. */
export interface Result { stars: number; down: number; off: number }
/** One touchdown in a circle `r` m wide from its middle. */
export interface Landing { down: number; off: number; r: number }

export function scoreOf(landings: readonly Landing[]): Result {
  const most = (of: (l: Landing) => number) => Math.max(0, ...landings.map(of)), soft = landings.every((l) => l.down < SOFT), middle = landings.every((l) => l.off <= l.r * MIDDLE);
  return { stars: 1 + (soft ? 1 : 0) + (middle ? 1 : 0), down: most((l) => l.down), off: most((l) => l.off) };
}
/** More stars; among equals the softer one. */
export const better = (a: Result, b: Result | null): boolean => !b || a.stars > b.stars || (a.stars === b.stars && a.down < b.down);

/** What the journey remembers: numbers by name. */
export interface Facts { get(name: string): number; set(name: string, v: number): void }
const nameOf = (l: Pick<Level, 'id'>) => `sim.${l.id}`;
export function bestOf(f: Pick<Facts, 'get'>, l: Pick<Level, 'id'>): Result | null {
  const n = nameOf(l), stars = f.get(n);
  return stars ? { stars, down: f.get(`${n}.down`), off: f.get(`${n}.off`) } : null;
}
/** Keeps a result if it is the best yet; whether it was. */
export function keep(f: Facts, l: Pick<Level, 'id'>, r: Result): boolean {
  if (!better(r, bestOf(f, l))) return false;
  const n = nameOf(l);
  f.set(`${n}.down`, r.down);
  f.set(`${n}.off`, r.off);
  f.set(n, r.stars);
  return true;
}
/** A rank's badge is earned: all five of its levels are passed. */
export const earned = (f: Pick<Facts, 'get'>, rank: number): boolean => LEVELS.filter((l) => l.rank === rank).every((l) => f.get(nameOf(l)) > 0);
/** The badge worn: 1 to 4 for the highest rank earned, 0 for none. */
export function badgeOf(f: Pick<Facts, 'get'>): number {
  for (let k = RANKS.length; k > 0; k--) if (earned(f, k - 1)) return k;
  return 0;
}
