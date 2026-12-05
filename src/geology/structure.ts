import { mulberry32 } from '../core/random';
import { fbm2 } from '../world/noise';
import type { GeologyParams } from './params';

const FOLD_AMP = 90;    // m of uplift at full tectonic activity
const FOLD_SCALE = 900; // m between fold crests

/** Shortest and longest fault, metres (real-geology.md, section 4.1). */
export const FAULT_LENGTH = { min: 600, max: 6000 } as const;
/** A fault splits into round(length / SEGMENT_LENGTH) segments, 1 to 6. */
const SEGMENT_LENGTH = 800;
/**
 * Typical swing of two-octave value noise from its middle at a bend's crest: |fbm2 − 0.5| has rms 0.14 and peaks
 * near 0.3 to 0.45. Dividing by 0.3 makes the bends' crests stand about `bend` (3% of the wavelength) off the
 * middle line, as spec section 4.2 asks (preflight P31).
 */
const BEND_NORM = 0.3;

/**
 * One segment of a fault: a curved surface dipping at `dip` that slips only inside a tip-line ellipse.
 * u runs along `strike` from the centre; v runs across, towards the side the surface dips to, which is the hanging wall.
 * At height y the surface lies at v = traceOffset(u) + (refY − y) / tan(dip).
 */
export interface FaultSegment {
  /** Index of the fault the segment belongs to; a fault's segments are listed together, en echelon. */
  fault: number;
  /** 1 for the planet's crustal-scale fault, 2 for the others. */
  order: 1 | 2;
  /** Length of the whole fault, m. */
  length: number;
  x: number;
  z: number;
  refY: number;
  /** Direction of u in radians: (cos, sin) in x and z. */
  strike: number;
  dip: number;
  /** Half length along strike and half height down dip of the segment's tip-line ellipse, m. */
  half: number;
  halfHeight: number;
  /** Displacement at the segment centre, m. */
  throw: number;
  /** Trace bends: amplitude and wavelength of the first octave, m. The second octave is a quarter of both. */
  bend: number;
  wave: number;
  /** Sign of the fault's small strike-slip part: bends that open under it are dilational jogs. */
  sense: 1 | -1;
  seed: number;
}

export interface FaultHit {
  dist: number;
  index: number;
}

/** Displacement-to-length ratio: 0.005 on a still world (Mars-like), up to 0.03 at full tectonics (Earth-like). */
export const gammaFor = (p: GeologyParams) => 0.005 + 0.025 * p.tectonics;

/** Number of faults (not segments) in a list. */
export const faultCount = (list: readonly FaultSegment[]) => new Set(list.map((f) => f.fault)).size;

/** Faults as en echelon segments (real-geology.md, section 4). `surfaceMin` is the lowest base surface. */
export function makeFaults(p: GeologyParams, seed: number, size: number, surfaceMin: number): FaultSegment[] {
  const r = mulberry32((seed ^ 0x2545f491) >>> 0);
  const count = 1 + Math.round(p.tectonics * 5);
  const gamma = gammaFor(p);
  // Power law with cumulative exponent −2: L = Lmin / √u, capped.
  const lengths = Array.from({ length: count }, () => Math.min(FAULT_LENGTH.max, FAULT_LENGTH.min / Math.sqrt(Math.max(1e-4, r()))));
  lengths.sort((a, b) => b - a);
  const firstOrder = p.tectonics >= 0.3;
  if (firstOrder) lengths[0] = Math.max(lengths[0], 3000);
  const out: FaultSegment[] = [];
  for (let f = 0; f < count; f++) {
    const length = lengths[f];
    const strike = r() * Math.PI * 2;
    const dip = ((55 + r() * 25) * Math.PI) / 180;
    const cx = r() * size, cz = r() * size;
    const n = Math.max(1, Math.min(6, Math.round(length / SEGMENT_LENGTH)));
    const share = 0.15 + 0.15 * r();
    // n segments of length ls overlapping by o cover the fault: n·ls − (n − 1)·o = length.
    const ls = length / (n - (n - 1) * share), o = share * ls;
    // Each segment's tip-line ellipse is 1.5 to 2.5 times as long as it is high (spec 4.1, per segment).
    const halfHeight = ls / (2 * (1.5 + r()));
    // The ellipses are centred 0.2 to 0.6 of their half height below the lowest ground, so most reach the surface.
    const refY = surfaceMin - (0.2 + 0.4 * r()) * halfHeight;
    const sep = o / (2 + 3 * r());
    const side = r() < 0.5 ? -1 : 1;
    const wave = 400 + 500 * r();
    const sense = r() < 0.5 ? -1 : 1;
    const c = Math.cos(strike), s = Math.sin(strike);
    for (let k = 0; k < n; k++) {
      const uc = -length / 2 + ls / 2 + k * (ls - o);
      const vc = (k - (n - 1) / 2) * sep * side;
      out.push({
        fault: f, order: firstOrder && f === 0 ? 1 : 2, length,
        x: cx + c * uc - s * vc, z: cz + s * uc + c * vc, refY, strike, dip,
        half: ls / 2, halfHeight, throw: gamma * length * Math.max(0.2, 1 - (uc / (length / 2)) ** 2),
        bend: 0.03 * wave, wave, sense, seed: (seed + 5000 + f * 97 + k * 13) | 0,
      });
    }
  }
  return out;
}

/** Where the trace sits across the strike at u, m: two octaves of noise, the second a quarter as long and as high. */
/** The most a bent trace strays from its straight line: |traceOffset| never exceeds this (both noise terms lie in ±0.5). */
export const traceBound = (f: { bend: number }) => (0.625 * f.bend) / BEND_NORM;

export function traceOffset(f: { bend: number; wave: number; seed: number }, u: number): number {
  const a = f.bend / BEND_NORM;
  return a * (fbm2(u / f.wave, 0.37, f.seed, 2) - 0.5) + 0.25 * a * (fbm2((4 * u) / f.wave, 0.71, f.seed + 7, 2) - 0.5);
}

/** (u, v) of a map point in a segment's frame. */
export function segmentFrame(f: { x: number; z: number; strike: number }, x: number, z: number): [number, number] {
  const c = Math.cos(f.strike), s = Math.sin(f.strike);
  return [(x - f.x) * c + (z - f.z) * s, -(x - f.x) * s + (z - f.z) * c];
}

/** Horizontal distance from a map point to a segment's trace at refY, with u held inside the segment. */
export function traceDistance(f: FaultSegment, x: number, z: number): number {
  const [u, v] = segmentFrame(f, x, z);
  const uc = Math.max(-f.half, Math.min(f.half, u));
  return Math.hypot(u - uc, v - traceOffset(f, uc));
}

/** Per-column fault terms: for each segment whose length covers the column, s(y) = s0 + y·ds, (u / half)² and u. */
export interface FaultColumn {
  count: number;
  index: Int32Array;
  s0: Float64Array;
  ds: Float64Array;
  uu: Float64Array;
  u: Float64Array;
}

export const newFaultColumn = (n: number): FaultColumn => ({
  count: 0, index: new Int32Array(n), s0: new Float64Array(n), ds: new Float64Array(n), uu: new Float64Array(n), u: new Float64Array(n),
});

/** Works out the column's fault terms once. Segments whose tips the column lies beyond do nothing there and are skipped. */
export function prepareFaults(list: readonly FaultSegment[], x: number, z: number, out: FaultColumn): void {
  out.count = 0;
  for (let i = 0; i < list.length; i++) {
    const f = list[i];
    const c = Math.cos(f.strike), s = Math.sin(f.strike);
    const u = (x - f.x) * c + (z - f.z) * s;
    if (Math.abs(u) >= f.half) continue;
    const v = -(x - f.x) * s + (z - f.z) * c;
    const cot = 1 / Math.tan(f.dip), sd = Math.sin(f.dip);
    const k = out.count++;
    out.index[k] = i;
    // s, the distance from the segment's surface measured square to it, positive in the hanging wall.
    out.s0[k] = (v - traceOffset(f, u) - f.refY * cot) * sd;
    out.ds[k] = cot * sd;
    out.uu[k] = (u / f.half) ** 2;
    out.u[k] = u;
  }
}

/** Total hanging-wall drop at height y in the prepared column, m. */
export function faultDrop(list: readonly FaultSegment[], fc: FaultColumn, y: number): number {
  let drop = 0;
  for (let k = 0; k < fc.count; k++) {
    const s = fc.s0[k] + y * fc.ds[k];
    if (s <= 0) continue;
    const f = list[fc.index[k]];
    const fade = 1 - s / (2 * f.half);
    if (fade <= 0) continue;
    const dy = (y - f.refY) / f.halfHeight;
    const e = 1 - fc.uu[k] - dy * dy;
    if (e > 0) drop += f.throw * e * fade * fade;
  }
  return drop;
}

/** Height before folding and faulting, which decides the layer a point is in. */
export function restoredY(list: readonly FaultSegment[], fc: FaultColumn, fold: number, y: number): number {
  return y - fold + faultDrop(list, fc, y);
}

/** The nearest segment that slips at height y (inside its tip line), and the distance to its surface. */
export function nearestFault(list: readonly FaultSegment[], fc: FaultColumn, y: number, out: FaultHit): FaultHit {
  out.dist = Infinity;
  out.index = -1;
  for (let k = 0; k < fc.count; k++) {
    const f = list[fc.index[k]];
    const dy = (y - f.refY) / f.halfHeight;
    if (1 - fc.uu[k] - dy * dy <= 0) continue;
    const d = Math.abs(fc.s0[k] + y * fc.ds[k]);
    if (d < out.dist) {
      out.dist = d;
      out.index = fc.index[k];
    }
  }
  return out;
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
