import { mulberry32 } from '../core/random';
import { valueNoise2, valueNoise3 } from '../world/noise';
import { CRYO_ICE, DOLERITE, GABBRO, INTRUSION, LEUCOGRANITE, PERIDOTITE } from './materials';
import type { GeologyParams } from './params';
import { traceBound, traceOffset, type FaultSegment } from './structure';

/** Which magma family an intrusion belongs to: mafic (iron and magnesium rich), arc (subduction), sType (melted crust) or cryo (water and ammonia). */
export type Suite = 'mafic' | 'arc' | 'sType' | 'cryo';

/** A large rounded magma body with an irregular outline. */
export interface Pluton { kind: 'pluton'; x: number; y: number; z: number; rx: number; ry: number; rz: number; suite: Suite; seed: number }
/**
 * One segment of a curved sheet of magma cutting up through the layers. Along strike u it follows a bent trace
 * (`bend`, `wave`, as for faults), leans over at `dip`, and pinches and swells between tapering tips.
 * Segments of a group are en echelon; `follows` is the fault segment the group runs along, or −1.
 */
export interface Dike {
  kind: 'dike'; x: number; z: number; strike: number; half: number; width: number; dip: number; top: number; bottom: number;
  bend: number; wave: number; suite: Suite; group: number; follows: number; seed: number;
}
/** A horizontal sheet of magma along the bottom of layer `layer`, with a ragged edge. */
export interface Sill { kind: 'sill'; x: number; z: number; radius: number; layer: number; half: number; suite: Suite; seed: number }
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

/** The magma suites a planet can have, in order. */
export function suitesFor(p: GeologyParams): Suite[] {
  if (p.composition === 'icy') return ['cryo'];
  const list: Suite[] = ['mafic'];
  if (p.composition === 'rocky') {
    if (p.tectonics >= 0.3 && p.volcanism >= 0.2) list.push('arc');
    if (p.tectonics >= 0.3 && p.water !== 'none') list.push('sType');
  }
  return list;
}

/** 0 for a young planet, 1 for one four billion years old or more: arc stocks have been exposed by erosion. */
export const ageFrac = (p: GeologyParams) => Math.min(1, Math.max(0, (p.age - 1) / 3));

export function makeIntrusions(
  p: GeologyParams, seed: number, size: number, stackLength: number, surfaceMin: number, surfaceMax: number, bottomY: number,
  faults: readonly FaultSegment[] = [],
): Intrusion[] {
  const r = mulberry32((seed ^ 0x7f4a7c15) >>> 0);
  const list: Intrusion[] = [];
  const suites = suitesFor(p);
  const dikeSuite: Suite = p.composition === 'icy' ? 'cryo' : 'mafic';
  const plutons = p.volcanism > 0.05 ? Math.max(1, Math.round(p.volcanism * 3)) : 0;
  for (let i = 0; i < plutons; i++) {
    const suite: Suite = i === 0 && suites.includes('arc') ? 'arc' : suites[Math.floor(r() * suites.length)];
    const x = size * (0.15 + 0.7 * r()), z = size * (0.15 + 0.7 * r());
    let rx: number, rz: number, ry: number, top: number;
    if (suite === 'arc') {
      rx = rz = 150 + 150 * r();
      ry = rx * (1.5 + r());
      top = surfaceMin - (600 - 540 * ageFrac(p));
    } else if (suite === 'sType') {
      rx = 150 + 200 * r();
      rz = 150 + 200 * r();
      ry = 100 + 150 * r();
      top = surfaceMin - (40 + 260 * r());
    } else if (suite === 'mafic') {
      rx = Math.min(size * 0.25, 60 + 160 * r());
      rz = Math.min(size * 0.25, 60 + 160 * r());
      ry = ((rx + rz) / 2) * (0.5 + 0.3 * r());
      top = surfaceMin - (40 + 200 * r());
    } else {
      rx = Math.min(size * 0.25, 60 + 160 * r());
      rz = rx;
      ry = 80 + 120 * r();
      top = surfaceMin - (40 + 200 * r());
    }
    list.push({ kind: 'pluton', x, y: top - ry, z, rx, ry, rz, suite, seed: seed + 2000 + i });
  }
  const plutonList = list.filter((i): i is Pluton => i.kind === 'pluton');

  const dikeGroups = Math.round(p.volcanism * 5);
  let group = 0;
  /** Lays the en echelon segments of one group around a centre. */
  const laySegments = (cx: number, cz: number, strike: number, follows: number, suite: Suite, single: boolean) => {
    const n = single ? 1 : 1 + Math.floor(4 * r());
    const side = r() < 0.5 ? 1 : -1;
    const width = 1.5 + 2.5 * r();
    const stepDiv = 2 + 3 * r();
    const c = Math.cos(strike), s = Math.sin(strike);
    const segs = Array.from({ length: n }, () => {
      const len = 150 + 450 * r();
      const o = (0.15 + 0.15 * r()) * len;
      return { len, o, dip: ((80 + 20 * r()) * Math.PI) / 180, wave: 150 + 150 * r(), top: surfaceMax - 150 * r() };
    });
    // Shared spacing keeps the group centred on (cx, cz).
    const pitch = segs.reduce((t, q) => t + q.len - q.o, 0) / n, step = segs.reduce((t, q) => t + q.o, 0) / n / stepDiv;
    segs.forEach((q, k) => {
      const along = (k - (n - 1) / 2) * pitch, across = (k - (n - 1) / 2) * step * side;
      list.push({
        kind: 'dike', x: cx + along * c - across * s, z: cz + along * s + across * c, strike, half: q.len / 2, width, dip: q.dip, top: q.top, bottom: bottomY,
        bend: 0.04 * q.wave, wave: q.wave, suite, group, follows, seed: seed + 3000 + group * 10 + k,
      });
    });
    group++;
  };
  for (let g = 0; g < dikeGroups; g++) {
    if (faults.length && r() < 0.5) {
      const fi = Math.floor(r() * faults.length), f = faults[fi];
      const u = (1.2 * r() - 0.6) * f.half;
      const v = traceOffset(f, u) + (r() < 0.5 ? 1 : -1) * (10 + 50 * r());
      const c = Math.cos(f.strike), s = Math.sin(f.strike);
      laySegments(f.x + u * c - v * s, f.z + u * s + v * c, f.strike + (r() - 0.5) * 0.35, fi, dikeSuite, false);
    } else {
      const anchor = plutonList.length ? plutonList[g % plutonList.length] : { x: size * r(), z: size * r() };
      laySegments(anchor.x + (r() - 0.5) * 200, anchor.z + (r() - 0.5) * 200, r() * Math.PI, -1, dikeSuite, false);
    }
  }
  // Pegmatite dikes ring each sType granite.
  for (const pl of plutonList) {
    if (pl.suite !== 'sType') continue;
    const count = 2 + Math.floor(4 * r());
    for (let k = 0; k < count; k++) {
      const a = r() * Math.PI * 2, d = Math.max(pl.rx, pl.rz) + 200 + 600 * r();
      laySegments(pl.x + d * Math.cos(a), pl.z + d * Math.sin(a), a + Math.PI / 2 + (r() - 0.5) * 0.6, -1, 'sType', true);
    }
  }

  const sills = stackLength >= 2 ? Math.round(p.volcanism * 3) : 0;
  for (let i = 0; i < sills; i++) {
    list.push({
      kind: 'sill', x: size * r(), z: size * r(), radius: 120 + r() * 260,
      layer: Math.floor(r() * (stackLength - 1)), half: 3 + r() * 4, suite: dikeSuite, seed: seed + 4000 + i,
    });
  }
  return list;
}

/** Per-column values the intrusions need, filled once per (x, z). */
export interface IntrusionColumn {
  /** Dikes: position along strike. */
  u: Float64Array;
  /** Dikes: distance across strike from the bent trace; past the tips plus 60 m, from the straight line instead. */
  w: Float64Array;
  /** Sills: radius of the ragged edge in this column. */
  edge: Float64Array;
}

export const newIntrusionColumn = (n: number): IntrusionColumn => ({ u: new Float64Array(n), w: new Float64Array(n), edge: new Float64Array(n) });

/** Trig of a dike that never changes, worked out once per dike. */
interface DikeTrig { cos: number; sin: number; cot: number; sinDip: number }
const trigCache = new WeakMap<Dike, DikeTrig>();
function trigOf(it: Dike): DikeTrig {
  let t = trigCache.get(it);
  if (!t) {
    t = { cos: Math.cos(it.strike), sin: Math.sin(it.strike), cot: 1 / Math.tan(it.dip), sinDip: Math.abs(Math.sin(it.dip)) };
    trigCache.set(it, t);
  }
  return t;
}

export function prepareIntrusions(list: readonly Intrusion[], x: number, z: number, out: IntrusionColumn): void {
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    if (it.kind === 'dike') {
      const t = trigOf(it);
      const u = (x - it.x) * t.cos + (z - it.z) * t.sin;
      out.u[i] = u;
      // Past the tips plus 60 m, the trace is not worked out: the straight line gives a lower bound on the distance.
      const v = -(x - it.x) * t.sin + (z - it.z) * t.cos;
      out.w[i] = Math.abs(u) > it.half + 60 ? v : v - traceOffset(it, u);
    } else if (it.kind === 'sill') {
      out.edge[i] = it.radius * (1 + 0.5 * (valueNoise2(x / 90, z / 90, it.seed) - 0.5));
    }
  }
}

/** Half thickness of a dike at along-strike position u and height y: thins to nothing at the tips and pinches and swells between. */
export function dikeHalf(it: { width: number; half: number; seed: number }, u: number, y: number): number {
  const t = 1 - (u / it.half) ** 2;
  if (t <= 0) return 0;
  return it.width * Math.sqrt(t) * Math.exp(0.6 * (2 * valueNoise3(u / 40, y / 40, 0.5, it.seed) - 1));
}

/**
 * A pluton's lobed shape number at (x, y, z): under 1 inside. The ellipsoid's e plus lobes a few hundred metres
 * across and fine roughness (±0.275 in all), so no pluton is an ellipsoid; past e = 1.4 the lobes are left out.
 */
export function plutonE(it: Pluton, x: number, y: number, z: number): number {
  const dx = (x - it.x) / it.rx, dy = (y - it.y) / it.ry, dz = (z - it.z) / it.rz;
  const e = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (e >= 1.4) return e;
  return e + (valueNoise3(x / 40, y / 40, z / 40, it.seed) - 0.5) * 0.25 + (valueNoise3(x / 140, y / 140, z / 140, it.seed + 77) - 0.5) * 0.3;
}

/** Where (x, y, z) is relative to the intrusions. `yr` is its restored height and `bounds` its column's layer boundaries. */
export function intrusionAt(
  list: readonly Intrusion[], col: IntrusionColumn, x: number, y: number, z: number, yr: number, bounds: ArrayLike<number>, out: IntrusionHit,
): IntrusionHit {
  out.inside = -1;
  out.nearest = -1;
  out.dist = Infinity;
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    let d: number;
    if (it.kind === 'pluton') {
      d = (plutonE(it, x, y, z) - 1) * Math.min(it.rx, it.ry, it.rz);
    } else if (it.kind === 'dike') {
      const u = col.u[i];
      const du = Math.abs(u) - it.half;
      if (du > 60) {
        // A true lower bound on the distance, so a far dike never wins over a closer pluton: the along-strike gap, or
        // the across-strike one from the straight line at this height, less the most the trace bends and the
        // thickest the dike swells (e^0.6 < 2 times its width), square to the dipping sheet.
        const t = trigOf(it);
        const across = Math.abs(col.w[i] - (it.top - y) * t.cot) - traceBound(it) - 2 * it.width;
        d = Math.max(du, across * t.sinDip);
      } else {
        const t = trigOf(it);
        const off = col.w[i] - (it.top - y) * t.cot;
        const hw = Math.abs(off) < 1.8 * it.width + 60 ? dikeHalf(it, u, y) : it.width;
        const dv = (Math.abs(off) - hw) * t.sinDip;
        const dy = Math.max(y - it.top, it.bottom - y);
        const a = Math.max(du, 0), b = Math.max(dv, 0), e = Math.max(dy, 0);
        d = Math.sqrt(a * a + b * b + e * e) + Math.min(Math.max(du, dv, dy), 0);
      }
    } else {
      const dr = Math.sqrt((x - it.x) * (x - it.x) + (z - it.z) * (z - it.z)) - col.edge[i];
      const dh = Math.abs(yr - bounds[it.layer]) - it.half;
      const a = Math.max(dr, 0), b = Math.max(dh, 0);
      d = Math.sqrt(a * a + b * b) + Math.min(Math.max(dr, dh), 0);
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

/** The rock an intrusion is made of at height y. Mafic plutons are layered: peridotite settles in the lowest quarter. */
export function intrusionMaterial(it: Intrusion, y: number): number {
  if (it.suite === 'cryo') return CRYO_ICE;
  if (it.kind !== 'pluton') return it.suite === 'sType' ? LEUCOGRANITE : DOLERITE;
  if (it.suite === 'arc') return INTRUSION;
  if (it.suite === 'sType') return LEUCOGRANITE;
  return y < it.y - 0.5 * it.ry ? PERIDOTITE : GABBRO;
}
