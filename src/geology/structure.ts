import { mulberry32 } from '../core/random';
import { fbm2 } from '../world/noise';
import type { GeologyParams } from './params';

const FOLD_AMP = 90;    // m of uplift at full tectonic activity
const FOLD_SCALE = 900; // m between fold crests

/** A planar normal fault. The normal points up into the hanging wall, which dropped by `throw`. */
export interface Fault {
  x: number;
  z: number;
  refY: number;
  strike: number;
  dip: number;
  throw: number;
  nx: number;
  ny: number;
  nz: number;
}

export interface FaultHit {
  dist: number;
  index: number;
}

export function makeFaults(p: GeologyParams, seed: number, size: number, refY: number): Fault[] {
  const r = mulberry32((seed ^ 0x2545f491) >>> 0);
  const count = 1 + Math.round(p.tectonics * 5);
  const faults: Fault[] = [];
  for (let i = 0; i < count; i++) {
    const strike = r() * Math.PI;
    const dip = ((60 + r() * 25) * Math.PI) / 180;
    faults.push({
      x: r() * size,
      z: r() * size,
      refY,
      strike,
      dip,
      throw: 6 + r() * 50 * Math.max(0.2, p.tectonics),
      nx: Math.sin(dip) * Math.cos(strike),
      ny: Math.cos(dip),
      nz: Math.sin(dip) * Math.sin(strike),
    });
  }
  return faults;
}

/** Signed distance to the fault plane; positive in the hanging wall. */
export function faultSide(f: Fault, x: number, y: number, z: number): number {
  return f.nx * (x - f.x) + f.ny * (y - f.refY) + f.nz * (z - f.z);
}

/** Uplift from folding at (x, z): domes are positive, troughs negative. */
export function foldAt(p: GeologyParams, seed: number, x: number, z: number): number {
  if (p.tectonics === 0) return 0;
  return p.tectonics * FOLD_AMP * (fbm2(x / FOLD_SCALE, z / FOLD_SCALE, seed + 301, 3) - 0.5) * 2;
}

/** Fold uplift above which a place counts as a dome crest, where gas gathers. */
export function domeLevel(p: GeologyParams): number {
  return p.tectonics * FOLD_AMP * 0.1;
}

/** Height before folding and faulting, which decides the layer a point is in. */
export function restoredY(faults: Fault[], fold: number, x: number, y: number, z: number): number {
  let yr = y - fold;
  for (const f of faults) if (faultSide(f, x, y, z) > 0) yr += f.throw;
  return yr;
}

export function nearestFault(faults: Fault[], x: number, y: number, z: number, out: FaultHit): FaultHit {
  out.dist = Infinity;
  out.index = -1;
  for (let i = 0; i < faults.length; i++) {
    const d = Math.abs(faultSide(faults[i], x, y, z));
    if (d < out.dist) {
      out.dist = d;
      out.index = i;
    }
  }
  return out;
}
