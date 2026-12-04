import { BASALT, LIMESTONE } from '../geology/materials';
import { fbm2 } from '../world/noise';
import { cells, clamp01, dist, edge, hasLayer, landform, local, r2, seedFrom, spot, sstep, type CellHit } from './shape';
import type { Landform, LandformModule } from './types';

/** How far erosion has worn a fault cliff back into the raised side, metres. */
const CLIFF_WEAR = 300;

/** Spacing of the stored fault trace, metres along strike. */
const TRACE_STEP = 32;
/** Index of the first trace offset in a fault cliff's data; the first u sits just before it. */
const TRACE_AT = 8;

/**
 * Where the fault plane meets the base surface, as offsets across the strike every TRACE_STEP metres along it.
 * At each step, solves for the offset t at which the plane's height equals the base surface there.
 * Returns [first u, ...offsets], with u and t measured from the fault point along the strike and the horizontal normal.
 */
function traceOffsets(nx: number, ny: number, nz: number, fx: number, fy: number, fz: number, base: (x: number, z: number) => number, size: number): number[] {
  const nh = Math.hypot(nx, nz), ax = nx / nh, az = nz / nh, dx = -az, dz = ax;
  let u0 = Infinity, u1 = -Infinity;
  for (const [cx, cz] of [[0, 0], [size, 0], [0, size], [size, size]]) {
    const u = dx * (cx - fx) + dz * (cz - fz);
    u0 = Math.min(u0, u);
    u1 = Math.max(u1, u);
  }
  u0 = Math.floor(u0 / TRACE_STEP) * TRACE_STEP - TRACE_STEP;
  u1 = Math.ceil(u1 / TRACE_STEP) * TRACE_STEP + TRACE_STEP;
  const out = [u0];
  let t = 0;
  for (let u = u0; u <= u1; u += TRACE_STEP) {
    // Damped fixed-point steps: the plane dips at least 60 degrees, so this settles in a few rounds.
    for (let it = 0; it < 24; it++) {
      const x = fx + dx * u + ax * t, z = fz + dz * u + az * t;
      t = 0.5 * t + 0.5 * ((-ny * (base(x, z) - fy)) / nh);
    }
    out.push(r2(t));
  }
  return out;
}

/** Signed horizontal distance from the fault trace, positive on the side that dropped; scaled like distance to the plane. */
function traceSide(l: Landform, x: number, z: number): number {
  const [nx, , nz, fx, , fz] = l.data;
  const nh = Math.hypot(nx, nz), ax = nx / nh, az = nz / nh;
  const u = -az * (x - fx) + ax * (z - fz), v = ax * (x - fx) + az * (z - fz);
  if (l.data.length < TRACE_AT + 2) return nh * v;
  const last = l.data.length - 1, p = (u - l.data[TRACE_AT - 1]) / TRACE_STEP;
  const i = Math.max(TRACE_AT, Math.min(last - 1, TRACE_AT + Math.floor(p)));
  const f = Math.max(0, Math.min(1, p - (i - TRACE_AT)));
  const t = l.data[i] + (l.data[i + 1] - l.data[i]) * f;
  return nh * (v - t);
}

/**
 * The fault trace as map points [x0, z0, x1, z1, …]: where the fault plane meets the base surface.
 * A record without a stored trace gets a straight line through the fault point, `size` long each way.
 */
export function faultTrace(l: Landform, size: number): number[] {
  const [nx, , nz, fx, , fz] = l.data;
  const nh = Math.hypot(nx, nz) || 1, ax = nx / nh, az = nz / nh, dx = -az, dz = ax;
  if (l.data.length < TRACE_AT + 2) return [fx - dx * size, fz - dz * size, fx + dx * size, fz + dz * size];
  const out: number[] = [];
  for (let i = TRACE_AT; i < l.data.length; i++) {
    const u = l.data[TRACE_AT - 1] + (i - TRACE_AT) * TRACE_STEP, t = l.data[i];
    out.push(fx + dx * u + ax * t, fz + dz * u + az * t);
  }
  return out;
}

/**
 * A cliff where a fault meets the base surface. The fault already offsets the layers, so this only adds height.
 * data: [nx, ny, nz, fault x, fault refY, fault z, cliff width, first u, ...trace offsets] (see traceOffsets).
 */
export const faultCliff: LandformModule = {
  id: 'faultCliff', name: 'Fault cliff', kind: 'raised',
  place(ctx) {
    const size = ctx.base.size, out = [];
    const base = (x: number, z: number) => ctx.base.height(x, z);
    for (const f of ctx.geology.faults) {
      if (ctx.rand() >= ctx.weight) continue;
      const height = Math.min(f.throw * (0.4 + 0.5 * ctx.rand()), ctx.relief * 0.25);
      const w = 6 + 9 * ctx.rand();
      const trace = traceOffsets(f.nx, f.ny, f.nz, f.x, f.refY, f.z, base, size);
      // The cliff can run right across the planet, so its square covers all of it.
      out.push(landform('faultCliff', size / 2, size / 2, size * 0.75, height, seedFrom(ctx.rand), 0, [f.nx, f.ny, f.nz, f.x, f.refY, f.z, w, ...trace]));
    }
    return out;
  },
  height(l, x, z, h) {
    const w = l.data[6], s = traceSide(l, x, z);
    return h + l.size * sstep(w / 2, -w / 2, s) * Math.exp(-Math.max(0, -s - w / 2) / CLIFF_WEAR);
  },
  inside: (l, x, z) => Math.abs(traceSide(l, x, z)) < Math.max(l.data[6], 30),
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
