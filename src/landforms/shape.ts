import { hash3 } from '../core/random';
import type { Landform, LandformId } from './types';

export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const smooth = (t: number) => t * t * (3 - 2 * t);
/** 0 at e0, 1 at e1, smooth in between. e0 may be larger than e1. */
export const sstep = (e0: number, e1: number, v: number) => smooth(clamp01((v - e0) / (e1 - e0)));
/** Rounded to the centimetre, to keep the stored metadata short. */
export const r2 = (v: number) => Math.round(v * 100) / 100;
export const dist = (l: Landform, x: number, z: number) => Math.hypot(x - l.x, z - l.z);
export const seedFrom = (rand: () => number) => Math.floor(rand() * 2147483647);

/** A new landform record. Position, size and angle are rounded; `data` is kept exactly as given. */
export function landform(id: LandformId, x: number, z: number, radius: number, size: number, seed: number, angle = 0, data: number[] = []): Landform {
  return { id, x: r2(x), z: r2(z), radius: r2(radius), size: r2(size), angle: r2(angle), seed, data };
}

export interface PathHit {
  d: number;
  along: number;
}

/**
 * Distance from (x, z) to a polyline stored flat as [x0, z0, x1, z1, …] from index `start`,
 * and how far along the line the nearest point is, in metres.
 */
export function pathDistance(pts: ArrayLike<number>, start: number, x: number, z: number, out: PathHit): PathHit {
  out.d = Infinity;
  out.along = 0;
  let run = 0;
  for (let i = start; i + 3 < pts.length; i += 2) {
    const ax = pts[i], az = pts[i + 1], dx = pts[i + 2] - ax, dz = pts[i + 3] - az;
    const len2 = dx * dx + dz * dz, len = Math.sqrt(len2);
    const t = len2 > 0 ? clamp01(((x - ax) * dx + (z - az) * dz) / len2) : 0;
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < out.d) {
      out.d = d;
      out.along = run + t * len;
    }
    run += len;
  }
  return out;
}

/** Centre and radius of a circle holding a polyline (stored as in pathDistance), widened by `pad`. */
export function pathCircle(pts: ArrayLike<number>, start: number, pad: number): { x: number; z: number; radius: number } {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let i = start; i + 1 < pts.length; i += 2) {
    x0 = Math.min(x0, pts[i]);
    x1 = Math.max(x1, pts[i]);
    z0 = Math.min(z0, pts[i + 1]);
    z1 = Math.max(z1, pts[i + 1]);
  }
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, radius: Math.hypot(x1 - x0, z1 - z0) / 2 + pad };
}

/** A wandering path from (x, z), heading `angle`, turning by up to `wiggle` radians each `step` metres. Stops at the planet edge. */
export function wander(rand: () => number, x: number, z: number, angle: number, length: number, step: number, wiggle: number, size: number): number[] {
  const pts = [x, z];
  let a = angle;
  for (let s = step; s <= length; s += step) {
    a += (rand() - 0.5) * 2 * wiggle;
    x += Math.cos(a) * step;
    z += Math.sin(a) * step;
    if (x < 0 || z < 0 || x > size || z > size) break;
    pts.push(x, z);
  }
  return pts;
}

export interface CellHit {
  /** Distances to the nearest and second-nearest cell centre, in cell widths. */
  d1: number;
  d2: number;
  /** Random number in [0, 1) belonging to the nearest cell. */
  id: number;
  /** Position of the nearest cell's centre, in cell widths. */
  px: number;
  pz: number;
}

/** Cellular noise: space split into irregular cells around one random centre per unit square. */
export function cells(x: number, z: number, seed: number, out: CellHit): CellHit {
  const xi = Math.floor(x), zi = Math.floor(z);
  out.d1 = Infinity;
  out.d2 = Infinity;
  for (let k = -1; k <= 1; k++)
    for (let i = -1; i <= 1; i++) {
      const cx = xi + i, cz = zi + k;
      const px = cx + hash3(cx, cz, seed), pz = cz + hash3(cx, cz, seed + 1);
      const d = Math.hypot(x - px, z - pz);
      if (d < out.d1) {
        out.d2 = out.d1;
        out.d1 = d;
        out.id = hash3(cx, cz, seed + 2);
        out.px = px;
        out.pz = pz;
      } else if (d < out.d2) out.d2 = d;
    }
  return out;
}

/** A random coordinate at least `margin` from both edges. */
export const spot = (rand: () => number, size: number, margin: number) => margin + rand() * Math.max(0, size - 2 * margin);

/** Up to `count` items of `list`, at least `gap` metres apart, taken in a seeded random order. */
export function spread<T extends { x: number; z: number }>(list: readonly T[], count: number, gap: number, rand: () => number): T[] {
  const order = list.map((p) => ({ p, k: rand() })).sort((a, b) => a.k - b.k);
  const out: T[] = [];
  for (const { p } of order) {
    if (out.length >= count) break;
    if (out.every((o) => Math.hypot(o.x - p.x, o.z - p.z) >= gap)) out.push(p);
  }
  return out;
}

/** True when the layer stack holds any of these materials. */
export const hasLayer = (stack: readonly { material: number }[], ...m: number[]) => stack.some((s) => m.includes(s.material));

/** Fades a round landform out over its outer edge: 1 inside `inner` of the radius, 0 at the radius. */
export const edge = (l: Landform, x: number, z: number, inner = 0.6) => 1 - sstep(inner, 1, dist(l, x, z) / l.radius);

/** (x, z) turned into the landform's own frame: u along its angle, v across. */
export function local(l: Landform, x: number, z: number): [number, number] {
  const dx = x - l.x, dz = z - l.z, c = Math.cos(l.angle), s = Math.sin(l.angle);
  return [dx * c + dz * s, -dx * s + dz * c];
}
