import { mulberry32 } from '../core/random';
import { valueNoise3 } from '../world/noise';
import type { GeologyParams } from './params';

/** A large rounded magma body. Mafic ones (rich in iron and magnesium) hold dense metal ore near their base. */
export interface Pluton { kind: 'pluton'; x: number; y: number; z: number; rx: number; ry: number; rz: number; mafic: boolean; seed: number }
/** A vertical sheet of magma cutting up through the layers. */
export interface Dike { kind: 'dike'; x: number; z: number; angle: number; half: number; length: number; top: number; bottom: number; seed: number }
/** A horizontal sheet of magma along the bottom of layer `layer`. */
export interface Sill { kind: 'sill'; x: number; z: number; radius: number; layer: number; half: number; seed: number }
export type Intrusion = Pluton | Dike | Sill;

export interface IntrusionHit {
  /** Index of the intrusion containing the point, or −1. */
  inside: number;
  /** Index of the nearest intrusion, or −1. */
  nearest: number;
  /** Metres to the nearest intrusion surface; 0 inside, Infinity when none is near. */
  dist: number;
}

export const newIntrusionHit = (): IntrusionHit => ({ inside: -1, nearest: -1, dist: Infinity });

export function makeIntrusions(
  p: GeologyParams, seed: number, size: number, stackLength: number, surfaceMin: number, surfaceMax: number, bottomY: number,
): Intrusion[] {
  const r = mulberry32((seed ^ 0x7f4a7c15) >>> 0);
  const list: Intrusion[] = [];
  const plutons = p.volcanism > 0.05 ? Math.max(1, Math.round(p.volcanism * 3)) : 0;
  for (let i = 0; i < plutons; i++) {
    const rx = Math.min(size * 0.25, 60 + r() * 160), rz = Math.min(size * 0.25, 60 + r() * 160), ry = 80 + r() * 120;
    const top = surfaceMin - (40 + r() * 200);
    list.push({ kind: 'pluton', x: size * (0.15 + 0.7 * r()), y: top - ry, z: size * (0.15 + 0.7 * r()), rx, ry, rz, mafic: r() < 0.5, seed: seed + 2000 + i });
  }
  const plutonCount = list.length;
  const dikes = Math.round(p.volcanism * 5);
  for (let i = 0; i < dikes; i++) {
    const anchor = plutonCount ? list[i % plutonCount] : { x: size * r(), z: size * r() };
    list.push({
      kind: 'dike', x: anchor.x + (r() - 0.5) * 200, z: anchor.z + (r() - 0.5) * 200, angle: r() * Math.PI,
      half: 2 + r() * 4, length: 200 + r() * 500, top: surfaceMax - r() * 150, bottom: bottomY, seed: seed + 3000 + i,
    });
  }
  const sills = stackLength >= 2 ? Math.round(p.volcanism * 3) : 0;
  for (let i = 0; i < sills; i++) {
    list.push({
      kind: 'sill', x: size * r(), z: size * r(), radius: 120 + r() * 260,
      layer: Math.floor(r() * (stackLength - 1)), half: 3 + r() * 4, seed: seed + 4000 + i,
    });
  }
  return list;
}

/** Where (x, y, z) is relative to the intrusions. `yr` is its restored height and `bounds` its column's layer boundaries. */
export function intrusionAt(list: Intrusion[], x: number, y: number, z: number, yr: number, bounds: ArrayLike<number>, out: IntrusionHit): IntrusionHit {
  out.inside = -1;
  out.nearest = -1;
  out.dist = Infinity;
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    let d: number;
    if (it.kind === 'pluton') {
      const dx = (x - it.x) / it.rx, dy = (y - it.y) / it.ry, dz = (z - it.z) / it.rz;
      let e = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (e < 1.4) e += (valueNoise3(x / 40, y / 40, z / 40, it.seed) - 0.5) * 0.25;
      d = (e - 1) * Math.min(it.rx, it.ry, it.rz);
    } else if (it.kind === 'dike') {
      const c = Math.cos(it.angle), s = Math.sin(it.angle);
      const u = (x - it.x) * c + (z - it.z) * s;
      const v = -(x - it.x) * s + (z - it.z) * c;
      const du = Math.abs(u) - it.length / 2, dv = Math.abs(v) - it.half;
      const dy = Math.max(y - it.top, it.bottom - y);
      d = Math.hypot(Math.max(du, 0), Math.max(dv, 0), Math.max(dy, 0)) + Math.min(Math.max(du, dv, dy), 0);
    } else {
      const dr = Math.hypot(x - it.x, z - it.z) - it.radius;
      const dh = Math.abs(yr - bounds[it.layer]) - it.half;
      d = Math.hypot(Math.max(dr, 0), Math.max(dh, 0)) + Math.min(Math.max(dr, dh), 0);
    }
    if (d < 0 && out.inside < 0) out.inside = i;
    if (d < out.dist) {
      out.dist = d;
      out.nearest = i;
    }
  }
  out.dist = Math.max(0, out.dist);
  return out;
}
