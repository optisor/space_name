import { mulberry32 } from '../core/random';
import { ITEMS, type ItemId } from '../data/items';
import { TUNING as T } from '../data/tuning';
import { KIND } from './kinds';
import type { DecorWorld } from './scatter';
import { sinkUnder } from './shape';

const D = T.decor, TAU = Math.PI * 2;

/** An old probe's place (surface decor design, 2): its number k, middle and yaw. */
export interface Wreck { k: number; x: number; z: number; yaw: number }

/** One wreck 150 to 400 m from each landing area, then `extra` anywhere within the landing margin; from the seed alone. */
export function wreckSites(w: DecorWorld): Wreck[] {
  const r = mulberry32((w.seed ^ 0x5eed1e) >>> 0), m = T.planet.edgeMargin, [n0, n1] = D.wreck.near;
  const inside = (v: number) => Math.max(m, Math.min(w.size - m, v));
  const out: Wreck[] = [];
  for (const p of w.pads) {
    const ang = r() * TAU, d = n0 + (n1 - n0) * r(), yaw = r() * TAU;
    out.push({ k: out.length, x: inside(p.x + Math.cos(ang) * d), z: inside(p.z + Math.sin(ang) * d), yaw });
  }
  for (let i = 0; i < D.wreck.extra; i++) {
    const x = m + (w.size - 2 * m) * r(), z = m + (w.size - 2 * m) * r(), yaw = r() * TAU;
    out.push({ k: out.length, x, z, yaw });
  }
  return out;
}

/**
 * A wreck as a box piece at offset o: half length 1.2 m, 1.1 m tall, on its ground; on a slope sunk to the lowest ground
 * under its box and that much taller, so its top stays 1.1 m over its middle (vent slope fix).
 */
export function wreckPiece(w: DecorWorld, s: Wreck, out: Float32Array, o: number): void {
  const y = w.height(s.x, s.z), sink = sinkUnder(w.height, s.x, s.z, 1.2, s.yaw, true);
  out.set([s.x, y, s.z, 1.2, 1.1 + sink, sink > 0 ? -sink : 0, s.yaw, 0.5, 1, KIND.wreck, 0, 0, 2.4, y], o);
}

/** One kind of loot: an item, how many, and a pack's charge (0 to 1). */
export interface Loot { id: ItemId; count: number; charge?: number }

/**
 * A wreck's loot (design, 7), fixed by the planet's seed and its number: a battery pack charged 20 to 80%, 2 to 6
 * charges; in 30% a laser (Laser 2 three times in four, else Laser 3); in 25% a helmet (Lamp helmet two times in three,
 * else Survey helmet).
 */
export function wreckLoot(seed: number, k: number): Loot[] {
  const r = mulberry32((seed ^ Math.imul(k + 1, 0x9e3779b1)) >>> 0);
  const out: Loot[] = [{ id: 'pack', count: 1, charge: 0.2 + 0.6 * r() }, { id: 'charge', count: 2 + Math.floor(r() * 5) }];
  const laser = r(), which = r(), helmet = r(), kind = r();
  if (laser < 0.3) out.push({ id: which < 0.75 ? 'laser2' : 'laser3', count: 1 });
  if (helmet < 0.25) out.push({ id: kind < 2 / 3 ? 'helmet2' : 'helmet3', count: 1 });
  return out;
}

/** "battery pack, 4 charges, Laser 2". */
export function lootText(l: readonly Loot[]): string {
  return l.map((x) => (x.id === 'charge' ? `${x.count} charges` : x.id === 'pack' ? 'battery pack' : ITEMS[x.id].name)).join(', ');
}
