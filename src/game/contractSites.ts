import { mulberry32 } from '../core/random';
import { TUNING as T } from '../data/tuning';
import type { PlanetData } from '../planetgen/generate';
import { networkOf, type Base } from './base';
import { Cargo } from './cargo';
import { itemOf, type Contracts, type Job, type Work } from './contracts';
import { steepest } from './descentMap';
import type { Wreck } from './shipState';

const C = T.contracts;
type Land = Pick<PlanetData, 'heights' | 'meta'>;
interface XZ { x: number; z: number }

/** The flattest of some tries at a place, m from the world's edge kept: the first one flat enough is taken. */
function flatNear(p: Land, r: () => number, from: XZ, lo: number, hi: number, flat: number, ok: (x: number, z: number) => boolean): XZ {
  const size = p.meta.size, hold = (v: number) => Math.round(Math.max(60, Math.min(size - 60, v)));
  let best: XZ | null = null, least = Infinity;
  for (let i = 0; i < 160; i++) {
    const a = r() * Math.PI * 2, d = lo + r() * (hi - lo), x = hold(from.x + Math.cos(a) * d), z = hold(from.z + Math.sin(a) * d), s = steepest(p, x, z) + (ok(x, z) ? 0 : 100)
      // Held back from the world's edge, one may come too near.
      + (Math.hypot(x - from.x, z - from.z) < lo - 2 ? 200 : 0);
    if (s >= least) continue;
    best = { x, z };
    least = s;
    if (s <= flat) break;
  }
  return best!;
}

/** Where a job's marked place lies on its world: near a landing zone, on fair ground, away from what is there. `near`: m to the nearest thing of yours. */
export function placeFor(p: Land, j: Pick<Job, 'seed' | 'stars'>, near: (x: number, z: number) => number, others: readonly XZ[]): XZ {
  const r = mulberry32(j.seed ^ 0x5bd1e995), zones = p.meta.landingAreas, easy = [...zones].sort((a, b) => a.difficulty - b.difficulty);
  const zone = j.stars < 2 ? easy[0] : zones[Math.min(zones.length - 1, Math.floor(r() * zones.length))];
  const clear = (x: number, z: number) => near(x, z) > 50 && others.every((o) => Math.hypot(o.x - x, o.z - z) > 55) && zones.every((o) => Math.hypot(o.x - x, o.z - z) > 40);
  return flatNear(p, r, zone, C.from[0], C.from[1], T.landing.maxSlope * 0.6, clear);
}
/** A spot beside a marked place to come down on. */
export const landingBy = (p: Land, at: XZ): XZ => flatNear(p, mulberry32(Math.round(at.x * 7 + at.z * 13)), at, 34, 60, T.landing.maxSlope * 0.6, () => true);

/** Gives every job on this world its place, once and for all; true when one was new. */
export function markPlaces(c: Contracts, p: Land, near: (x: number, z: number) => number): boolean {
  let any = false;
  for (const j of c.on(p.meta.id)) {
    if (j.at || j.work.kind === 'goods') continue;
    j.at = placeFor(p, j, near, [...c.jobs, ...c.tales].flatMap((o) => (o.at ? [o.at] : [])));
    any = true;
  }
  return any;
}

const LUMP = 50;
/** The wreck a load is fetched from; its ore is numbered by `ores`. Lumps small enough to carry on your back. */
export function wreckFor(j: Job, y: number, ores: readonly string[]): Wreck {
  const cargo = new Cargo(Infinity), w = j.work;
  if (w.kind === 'load') for (let kg = w.kg; kg > 1e-6; kg -= LUMP) cargo.add(itemOf(w.good, ores), Math.min(LUMP, kg));
  return { x: j.at!.x, y, z: j.at!.z, yaw: (j.seed % 628) / 100, cargo, ship: 'scout', job: j.id };
}

// ---------- building ----------

/** How far a building is: `text` says it in a few words, `ids` are the pieces that are the client's when it is done. */
export interface Built { done: boolean; text: string; ids: number[] }

/** Whether what a job asks for stands at its mark; `ground`: the height of the ground at a point, NaN where it cannot be told. */
export function builtAt(base: Base, w: Work, at: XZ, ground: (x: number, z: number) => number): Built {
  const within = (r: number) => (o: XZ) => Math.hypot(o.x - at.x, o.z - at.z) <= r;
  /** Everything of the power's kind round the mark. */
  const all = (r: number) => [...base.modules.filter((m) => m.kind === 'solar' || m.kind === 'battery').filter(within(r)), ...base.poles.filter(within(r)), ...base.lamps.filter(within(r))].map((o) => o.id);
  if (w.kind === 'field') {
    const near = base.modules.filter(within(C.field)), net = networkOf(base);
    let solar = 0, battery = 0;
    // The network that has most of what is asked.
    for (const n of new Set(near.map((m) => net.get(m.id)))) {
      if (n === undefined) continue;
      const of = (kind: string, most: number) => Math.min(most, near.filter((m) => m.kind === kind && net.get(m.id) === n).length), s = of('solar', w.solar), b = of('battery', w.battery);
      if (s + b > solar + battery) [solar, battery] = [s, b];
    }
    const done = solar >= w.solar && battery >= w.battery, stand = (kind: string, most: number) => Math.min(most, near.filter((m) => m.kind === kind).length), s = stand('solar', w.solar), b = stand('battery', w.battery);
    // A panel between two masts lets no wire through: said, or it looks as if nothing was built.
    const text = done ? 'It stands' : s >= w.solar && b >= w.battery ? 'not all wired together: a power pole joins them' : `${s} of ${w.solar} panels, ${b} of ${w.battery} batteries`;
    return { done, text, ids: done ? all(C.field) : [] };
  }
  if (w.kind !== 'pad') return { done: false, text: '', ids: [] };
  const n = w.size, x0 = Math.round(at.x) - n / 2, z0 = Math.round(at.z) - n / 2, h: number[] = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) h.push(ground(x0 + i + 0.5, z0 + k + 0.5));
  const seen = h.filter(Number.isFinite).sort((a, b) => a - b);
  // The height most of it has: the one with most of the ground about it.
  let level = 0, y = NaN;
  for (const v of seen) {
    const c = seen.filter((u) => Math.abs(u - v) <= C.level).length;
    if (c > level) [level, y] = [c, v];
  }
  const lit = base.lamps.filter((l) => l.kind === 'polelamp' && base.lampOn(l.id) && l.x >= x0 - 1 && l.x <= x0 + n && l.z >= z0 - 1 && l.z <= z0 + n && Math.abs(l.y - y) <= 2).length;
  const done = level === n * n && lit >= w.lamps;
  return { done, text: done ? 'It stands' : `${level} of ${n * n} m² level, ${Math.min(lit, w.lamps)} of ${w.lamps} lamps lit`, ids: done ? all(C.padRound) : [] };
}
