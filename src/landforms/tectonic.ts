import { BASALT, LIMESTONE } from '../geology/materials';
import { fbm2 } from '../world/noise';
import { cells, clamp01, dist, edge, hasLayer, landform, local, seedFrom, spot, sstep, type CellHit } from './shape';
import type { Landform, LandformModule } from './types';


/** How far erosion has worn a fault cliff back into the raised side, metres. */
const CLIFF_WEAR = 300;

/**
 * A cliff where a fault meets the surface. The fault already offsets the layers, so this only adds height.
 * data: [nx, ny, nz, fault x, fault refY, fault z, cliff width].
 */
export const faultCliff: LandformModule = {
  id: 'faultCliff', name: 'Fault cliff', kind: 'raised',
  place(ctx) {
    const size = ctx.base.size, out = [];
    for (const f of ctx.geology.faults) {
      if (ctx.rand() >= ctx.weight) continue;
      const height = Math.min(f.throw * (0.4 + 0.5 * ctx.rand()), ctx.relief * 0.25);
      const w = 6 + 9 * ctx.rand();
      // The cliff can run right across the planet, so its square covers all of it.
      out.push(landform('faultCliff', size / 2, size / 2, size * 0.75, height, seedFrom(ctx.rand), 0, [f.nx, f.ny, f.nz, f.x, f.refY, f.z, w]));
    }
    return out;
  },
  height(l, x, z, h) {
    const [nx, ny, nz, fx, fy, fz, w] = l.data;
    // Signed distance to the fault plane at the current surface; positive on the side that dropped.
    const s = nx * (x - fx) + ny * (h - fy) + nz * (z - fz);
    return h + l.size * sstep(w / 2, -w / 2, s) * Math.exp(-Math.max(0, -s - w / 2) / CLIFF_WEAR);
  },
  inside(l, x, z) {
    const [nx, , nz, fx, , fz, w] = l.data;
    return Math.abs(nx * (x - fx) + nz * (z - fz)) < Math.max(w, 30);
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
      out.push(landform('doubleRidge', spot(ctx.rand, size, half), spot(ctx.rand, size, half), half + 40, ctx.relief * (0.05 + 0.05 * ctx.rand()),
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
  id: 'mesas', name: 'Mesas', kind: 'cut',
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
