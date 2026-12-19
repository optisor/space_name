import { mulberry32 } from '../core/random';
import { TUNING as T } from '../data/tuning';
import { KIND } from './kinds';
import type { DecorWorld } from './scatter';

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

/** A wreck as a box piece at offset o: half length 1.2 m, 1.1 m tall, on its ground. */
export function wreckPiece(w: DecorWorld, s: Wreck, out: Float32Array, o: number): void {
  const y = w.height(s.x, s.z);
  out.set([s.x, y, s.z, 1.2, 1.1, 0, s.yaw, 0.5, 1, KIND.wreck, 0, 0, 2.4, y], o);
}
