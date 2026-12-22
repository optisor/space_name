import { BASALT, LIMESTONE } from '../geology/materials';
import { traceOffset, type FaultSegment } from '../geology/structure';
import { fbm2 } from '../world/noise';
import { cells, clamp01, dist, edge, hasLayer, landform, local, r2, seedFrom, spot, sstep, type CellHit } from './shape';
import type { Landform, LandformModule } from './types';

/** How far erosion has worn a fault cliff back into the raised side, metres. */
const CLIFF_WEAR = 300;

/** Spacing of a stored trace, metres along strike. */
const TRACE_STEP = 16;
/** Index of the first trace offset in a fault cliff's data; the first u sits just before it. */
const TRACE_AT = 7;
/** How far past the trace the worn raised side reaches before it is cut to nothing, so the record square holds it all. */
const WEAR_REACH = 6 * CLIFF_WEAR;

/**
 * Offsets across the strike where the segment's own curved surface meets the base surface, every TRACE_STEP m
 * from −half to half. Returns [first u, ...offsets].
 */
function solveTrace(f: FaultSegment, base: (x: number, z: number) => number): number[] {
  const c = Math.cos(f.strike), s = Math.sin(f.strike), cot = 1 / Math.tan(f.dip);
  const out = [-f.half];
  for (let u = -f.half; u <= f.half + 1e-6; u += TRACE_STEP) {
    const t = traceOffset(f, u);
    let w = t;
    // Damped fixed-point steps: the surface dips 55° or more, so this settles in a few rounds.
    for (let it = 0; it < 24; it++) w = 0.5 * w + 0.5 * (t + (f.refY - base(f.x + c * u - s * w, f.z + s * u + c * w)) * cot);
    out.push(r2(w));
  }
  return out;
}

/**
 * Horizontal distance from the stored trace, positive on the dropped side, and the taper along strike. The volume's
 * drop at the trace goes as e0 − u² / half² (e0: the tip-line ellipse at the surface, at the segment's middle), so
 * the cliff tapers the same way and is gone where the layers are no longer offset, short of the tips.
 */
function traceSide(l: Landform, x: number, z: number, out: { side: number; taper: number }): void {
  const [fx, fz, strike, half, e0] = l.data;
  const c = Math.cos(strike), s = Math.sin(strike);
  const u = (x - fx) * c + (z - fz) * s, v = -(x - fx) * s + (z - fz) * c;
  out.taper = Math.max(0, (e0 - (u / half) ** 2) / e0);
  const last = l.data.length - 1, p = (u - l.data[TRACE_AT - 1]) / TRACE_STEP;
  const i = Math.max(TRACE_AT, Math.min(last - 1, TRACE_AT + Math.floor(p)));
  const f = Math.max(0, Math.min(1, p - (i - TRACE_AT)));
  out.side = v - (l.data[i] + (l.data[i + 1] - l.data[i]) * f);
}

/** Metres out from a fault cliff's face on its dropped side at (x, z) (negative on the raised side); NaN where the cliff has tapered away. */
export function faultFoot(l: Landform, x: number, z: number): number {
  traceSide(l, x, z, side);
  return side.taper > 0.2 ? side.side - l.data[5] / 2 : NaN;
}

/** The trace as map points [x0, z0, x1, z1, …], the same line the cliff stands on. */
export function faultTrace(l: Landform): number[] {
  const [fx, fz, strike] = l.data;
  const c = Math.cos(strike), s = Math.sin(strike);
  const out: number[] = [];
  for (let i = TRACE_AT; i < l.data.length; i++) {
    const u = l.data[TRACE_AT - 1] + (i - TRACE_AT) * TRACE_STEP, w = l.data[i];
    out.push(fx + c * u - s * w, fz + s * u + c * w);
  }
  return out;
}

const side = { side: 0, taper: 0 };

/**
 * A cliff where one fault segment meets the base surface. The fault already offsets the layers, so this only adds height.
 * It tapers to nothing at the segment's tips, so the cliffs of a fault overlap with relay ramps between.
 * data: [segment x, segment z, strike, half length, e0, cliff width, first u, ...trace offsets] (see solveTrace);
 * e0 is 1 − ((surface − refY) / half height)² at the trace's middle, the drop's share there.
 * The record sits on the middle of the band the cliff and its worn slope cover, which can lie well off the segment's centre.
 */
export const faultCliff: LandformModule = {
  id: 'faultCliff', name: 'Fault cliff', kind: 'raised',
  place(ctx) {
    const out = [];
    const base = (x: number, z: number) => ctx.base.height(x, z);
    for (const f of ctx.geology.faults) {
      if (ctx.rand() >= ctx.weight) continue;
      const trace = solveTrace(f, base);
      const mid = trace[1 + Math.floor((trace.length - 1) / 2)];
      const c = Math.cos(f.strike), s = Math.sin(f.strike);
      const y0 = base(f.x - s * mid, f.z + c * mid);
      const e0 = 1 - ((y0 - f.refY) / f.halfHeight) ** 2;
      if (e0 <= 0.05) continue; // blind: its tip line stays below the surface
      const height = Math.min(f.throw * e0 * (0.4 + 0.5 * ctx.rand()), ctx.relief * 0.25);
      const w = 6 + 9 * ctx.rand();
      let lo = Infinity, hi = -Infinity;
      for (let i = 1; i < trace.length; i++) {
        lo = Math.min(lo, trace[i]);
        hi = Math.max(hi, trace[i]);
      }
      // Nonzero only for |u| < half and v from lo − WEAR_REACH to hi + w / 2.
      const v0 = lo - WEAR_REACH, v1 = hi + w / 2, vm = (v0 + v1) / 2;
      const radius = Math.hypot(f.half, (v1 - v0) / 2) + 1;
      out.push(landform('faultCliff', f.x - s * vm, f.z + c * vm, radius, height, seedFrom(ctx.rand), f.strike,
        [f.x, f.z, f.strike, f.half, r2(e0), w, ...trace]));
    }
    return out;
  },
  height(l, x, z, h) {
    traceSide(l, x, z, side);
    if (side.taper <= 0) return h;
    const w = l.data[5], s = side.side;
    if (s >= w / 2 || s <= -WEAR_REACH) return h;
    const wear = Math.exp(-Math.max(0, -s - w / 2) / CLIFF_WEAR) * (1 - sstep(4 * CLIFF_WEAR, WEAR_REACH, -s));
    return h + l.size * side.taper * sstep(w / 2, -w / 2, s) * wear;
  },
  inside(l, x, z) {
    traceSide(l, x, z, side);
    return side.taper > 0.2 && Math.abs(side.side) < Math.max(l.data[5], 30);
  },
};

function ridgeLift(l: Landform, x: number, z: number): number {
  const e = edge(l, x, z);
  if (e <= 0) return 0;
  const [u, v] = local(l, x, z);
  // Ridged noise: high along the lines where the noise crosses its middle, stretched along the ridge direction.
  const n = 1 - Math.abs(2 * fbm2(u / 600, v / 150, l.seed % 100000, 4) - 1);
  return l.size * e * n ** 3;
}

/** Mountain ridges, stretched along `angle`. */
export const ridges: LandformModule = {
  id: 'ridges', name: 'Mountain ridge', kind: 'raised',
  place(ctx) {
    const size = ctx.base.size, count = 1 + Math.round(ctx.weight * ctx.geology.params.tectonics * 3), out = [];
    for (let i = 0; i < count; i++) {
      const r = 500 + 400 * ctx.rand();
      out.push(landform('ridges', spot(ctx.rand, size, r * 0.5), spot(ctx.rand, size, r * 0.5), r, ctx.relief * (0.35 + 0.2 * ctx.rand()), seedFrom(ctx.rand), ctx.rand() * Math.PI));
    }
    return out;
  },
  height: (l, x, z, h) => h + ridgeLift(l, x, z),
  uplift: ridgeLift,
  inside: (l, x, z) => edge(l, x, z) > 0.5 && ridgeLift(l, x, z) > l.size * 0.3,
};

/** Crest width of a doubled ridge, metres. */
const CREST = 6;

/** data: [half length, distance from the centre line to each crest]. */
function doubleLift(l: Landform, x: number, z: number): number {
  const [half, gap] = l.data;
  const [u, v] = local(l, x, z);
  if (Math.abs(u) > half) return 0;
  const along = 1 - sstep(half * 0.7, half, Math.abs(u));
  const crest = (c: number) => Math.exp(-(((v - c) / CREST) ** 2));
  return l.size * along * (crest(gap) + crest(-gap) - 0.3 * crest(0));
}

/** Pairs of parallel ice ridges with a trough between. */
export const doubleRidge: LandformModule = {
  id: 'doubleRidge', name: 'Doubled ridge', kind: 'raised',
  place(ctx) {
    const size = ctx.base.size, out = [];
    const count = Math.max(1, Math.round(ctx.weight * (2 + ctx.geology.params.tectonics * 6) * (size / 4000) ** 2));
    for (let i = 0; i < count; i++) {
      const half = 200 + 400 * ctx.rand(), gap = 12;
      out.push(landform('doubleRidge', spot(ctx.rand, size, half), spot(ctx.rand, size, half), half + 40, ctx.relief * (0.1 + 0.08 * ctx.rand()),
        seedFrom(ctx.rand), ctx.rand() * Math.PI, [half, gap]));
    }
    return out;
  },
  height: (l, x, z, h) => h + doubleLift(l, x, z),
  uplift: doubleLift,
  inside(l, x, z) {
    const [u, v] = local(l, x, z);
    return Math.abs(u) < l.data[0] && Math.abs(v) < l.data[1] + 2 * CREST;
  },
};

/** Noise level above which ground stays standing as a mesa or butte. */
const KEEP = 0.55;
const keepAt = (l: Landform, x: number, z: number) => sstep(KEEP, KEEP + 0.05, fbm2(x / 180, z / 180, l.seed % 100000, 3));

/** Valleys cut around flat-topped blocks that keep the base surface. Needs a hard layer. */
export const mesas: LandformModule = {
  id: 'mesas', name: 'Mesas', plural: 'Mesas', kind: 'cut',
  place(ctx) {
    if (!hasLayer(ctx.geology.stack, LIMESTONE, BASALT)) return [];
    const size = ctx.base.size, count = 1 + Math.round(ctx.weight), out = [];
    for (let i = 0; i < count; i++) {
      const r = 400 + 300 * ctx.rand();
      out.push(landform('mesas', spot(ctx.rand, size, r), spot(ctx.rand, size, r), r, ctx.relief * (0.15 + 0.15 * ctx.rand()), seedFrom(ctx.rand)));
    }
    return out;
  },
  height: (l, x, z, h) => h - l.size * (1 - keepAt(l, x, z)) * edge(l, x, z, 0.7),
  inside: (l, x, z) => edge(l, x, z, 0.7) > 0.5 && keepAt(l, x, z) > 0.5,
};

function stairs(l: Landform, x: number, z: number): number {
  const steps = l.data[0];
  const t = clamp01((1 - dist(l, x, z) / l.radius) * 1.3 + (fbm2(x / 300, z / 300, l.seed % 100000, 3) - 0.5) * 0.4);
  const s = t * steps, i = Math.floor(s);
  return l.size * Math.min(1, (i + sstep(0.8, 1, s - i)) / steps) * edge(l, x, z, 0.85);
}

/** Stair-stepped lava plateau. data: [number of steps]. Needs basalt. */
export const plateau: LandformModule = {
  id: 'plateau', name: 'Lava plateau', kind: 'raised',
  place(ctx) {
    if (!hasLayer(ctx.geology.stack, BASALT)) return [];
    const size = ctx.base.size, r = 500 + 400 * ctx.rand();
    return [landform('plateau', spot(ctx.rand, size, r), spot(ctx.rand, size, r), r, ctx.relief * (0.2 + 0.15 * ctx.rand()), seedFrom(ctx.rand), 0, [3 + Math.floor(ctx.rand() * 3)])];
  },
  height: (l, x, z, h) => h + stairs(l, x, z),
  uplift: stairs,
  inside: (l, x, z) => stairs(l, x, z) > l.size * 0.2,
};

/** Width of one column, metres. */
const COLUMN = 12;
const hit: CellHit = { d1: 0, d2: 0, id: 0, px: 0, pz: 0 };

/** Fields of basalt columns: blocks of slightly different heights with grooves between. Needs basalt. */
export const columns: LandformModule = {
  id: 'columns', name: 'Column field', kind: 'raised',
  place(ctx) {
    if (!hasLayer(ctx.geology.stack, BASALT)) return [];
    const size = ctx.base.size, count = 1 + Math.round(ctx.weight * 2), out = [];
    for (let i = 0; i < count; i++) {
      const r = 120 + 180 * ctx.rand();
      out.push(landform('columns', spot(ctx.rand, size, r), spot(ctx.rand, size, r), r, 3, seedFrom(ctx.rand)));
    }
    return out;
  },
  height(l, x, z, h) {
    const e = edge(l, x, z);
    if (e <= 0) return h;
    cells(x / COLUMN, z / COLUMN, l.seed % 100000, hit);
    const groove = hit.d2 - hit.d1 < 0.08 ? -1.5 : 0;
    return h + e * ((hit.id - 0.5) * l.size + groove);
  },
  inside: (l, x, z) => edge(l, x, z) > 0.5,
};

export const tectonicLandforms: LandformModule[] = [faultCliff, ridges, doubleRidge, mesas, plateau, columns];
