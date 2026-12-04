import { INTRUSION_LAYER, ORE_SOURCE } from '../geology/codes';
import type { Pluton } from '../geology/intrusions';
import { BASALT, INTRUSION } from '../geology/materials';
import { cells, dist, edge, landform, pathDistance, seedFrom, sstep, type CellHit, type PathHit } from './shape';
import type { Landform, LandformModule } from './types';
import { channel } from './water';

/** Flank curve: above 1 makes the flanks concave, steep near the top and spreading at the foot. */
const FLANK = 1.6;
/** Radius of the throat of intrusion rock under a summit, metres. */
const THROAT = 6;

function cone(l: Landform, d: number): number {
  const q = d / l.radius;
  return q < 1 ? l.size * (1 - q) ** FLANK : 0;
}

/** Height a volcano adds at (x, z). data: [pluton top y, crater radius, crater depth]. */
function volcanoAt(l: Landform, x: number, z: number): number {
  const [, cr, cd] = l.data, d = dist(l, x, z);
  if (d < cr) return cone(l, cr) - cd * (1 - (d / cr) ** 2);
  return cone(l, d);
}

/** Volcanic cones of basalt, one over each chosen pluton. */
export const volcano: LandformModule = {
  id: 'volcano', name: 'Volcano', plural: 'Volcanoes', kind: 'built',
  place(ctx) {
    const size = ctx.base.size, out = [];
    for (const it of ctx.geology.intrusions) {
      if (it.kind !== 'pluton') continue;
      const p = it as Pluton;
      if (ctx.rand() >= ctx.weight) continue;
      const height = ctx.relief * (0.5 + 0.35 * ctx.rand());
      const r = Math.min(size * 0.3, height * (2.5 + ctx.rand()));
      const l = landform('volcano', 0, 0, r, height, seedFrom(ctx.rand), 0, [p.y + p.ry, height * 0.25, height * 0.15]);
      // The cone sits exactly over the pluton, so keep its centre unrounded.
      l.x = p.x;
      l.z = p.z;
      out.push(l);
    }
    return out;
  },
  height: (l, x, z, h) => h + volcanoAt(l, x, z),
  fill: (l, x, z) => (dist(l, x, z) < l.radius ? BASALT : 0),
  cell(l, x, y, z, _c, out) {
    if (dist(l, x, z) < THROAT && y > l.data[0]) {
      out.material = INTRUSION;
      out.host = INTRUSION;
      out.layer = INTRUSION_LAYER;
      out.ore = 0;
      out.oreSource = ORE_SOURCE.none;
    }
  },
  noPads: (l, x, z) => dist(l, x, z) < l.radius * 0.8,
  inside: (l, x, z) => dist(l, x, z) < l.radius,
};

/** A collapsed summit on the largest volcano. */
export const caldera: LandformModule = {
  id: 'caldera', name: 'Caldera', kind: 'cut',
  place(ctx) {
    const vs = ctx.placed.filter((l) => l.id === 'volcano');
    if (!vs.length) return [];
    const big = vs.reduce((a, b) => (b.size > a.size ? b : a));
    const l = landform('caldera', 0, 0, big.radius * 0.35, big.size * 0.35, seedFrom(ctx.rand));
    l.x = big.x;
    l.z = big.z;
    return [l];
  },
  height: (l, x, z, h) => h - l.size * (1 - sstep(0.75, 1, dist(l, x, z) / l.radius)),
  noPads: (l, x, z) => dist(l, x, z) < l.radius,
  inside: (l, x, z) => dist(l, x, z) < l.radius,
};

/** Metres per step of a flow, and the longest a flow runs. */
const FLOW_STEP = 30, FLOW_MAX = 1500;
const hit: PathHit = { d: 0, along: 0 };

function flowAt(l: Landform, x: number, z: number): number {
  const [width, length] = l.data;
  pathDistance(l.data, 2, x, z, hit);
  const t = hit.d / width;
  if (t >= 1) return 0;
  const body = 1 - sstep(0.6, 1, t);
  // Pressure ridges: folds across the flow where its crust buckled.
  const ridges = 0.2 * Math.max(0, Math.sin(hit.along / 14)) * (1 - sstep(0.5, 0.7, t));
  const front = sstep(length, length - 20, hit.along) * sstep(0, 30, hit.along);
  return l.size * (body + ridges) * front;
}

/** Basalt lava flows running downhill from a volcano's flank. */
export const lavaFlow: LandformModule = {
  id: 'lavaFlow', name: 'Lava flow', kind: 'built',
  place(ctx) {
    const vs = ctx.placed.filter((l) => l.id === 'volcano'), size = ctx.base.size, out = [];
    const ground = (x: number, z: number) => ctx.base.height(x, z) + vs.reduce((s, v) => s + volcanoAt(v, x, z), 0);
    for (const v of vs) {
      if (ctx.rand() >= ctx.weight) continue;
      let a = ctx.rand() * Math.PI * 2;
      let x = v.x + Math.cos(a) * v.radius * 0.5, z = v.z + Math.sin(a) * v.radius * 0.5;
      if (x < 50 || z < 50 || x > size - 50 || z > size - 50) continue;
      const pts = [x, z];
      for (let s = FLOW_STEP; s <= FLOW_MAX; s += FLOW_STEP) {
        // Try five headings within 60° of the current one and take the lowest.
        let best = Infinity, bx = 0, bz = 0, ba = a;
        for (let k = -2; k <= 2; k++) {
          const ca = a + k * (Math.PI / 6) + (ctx.rand() - 0.5) * 0.2;
          const cx = x + Math.cos(ca) * FLOW_STEP, cz = z + Math.sin(ca) * FLOW_STEP;
          if (cx < 50 || cz < 50 || cx > size - 50 || cz > size - 50) continue;
          const g = ground(cx, cz);
          if (g < best) [best, bx, bz, ba] = [g, cx, cz, ca];
        }
        if (best === Infinity || best > ground(x, z) + 2) break;
        [x, z, a] = [bx, bz, ba];
        pts.push(x, z);
      }
      if (pts.length < 10) continue;
      out.push(channel('lavaFlow', pts, 40 + 50 * ctx.rand(), ctx.relief * (0.03 + 0.03 * ctx.rand()), seedFrom(ctx.rand)));
    }
    return out;
  },
  height: (l, x, z, h) => h + flowAt(l, x, z),
  fill: (l, x, z) => (flowAt(l, x, z) > 0.05 ? BASALT : 0),
  inside: (l, x, z) => pathDistance(l.data, 2, x, z, hit).d < l.data[0],
};

/** Width of one chaos block, metres. */
const BLOCK = 50;
const cell: CellHit = { d1: 0, d2: 0, id: 0, px: 0, pz: 0 };

function chaosLift(l: Landform, x: number, z: number): number {
  const e = edge(l, x, z);
  if (e <= 0) return 0;
  cells(x / BLOCK, z / BLOCK, l.seed % 100000, cell);
  // Slushy ground between the blocks sits low.
  if (cell.d2 - cell.d1 < 0.12) return -0.4 * l.size * e;
  const a = cell.id * Math.PI * 14;
  const tilt = ((x / BLOCK - cell.px) * Math.cos(a) + (z / BLOCK - cell.pz) * Math.sin(a)) * 0.5;
  return e * l.size * ((cell.id - 0.5) * 0.6 + tilt);
}

/** Jumbled, tilted slabs of ice crust over warm intrusions. */
export const chaos: LandformModule = {
  id: 'chaos', name: 'Chaos blocks', plural: 'Chaos blocks', kind: 'raised',
  place(ctx) {
    const its = ctx.geology.intrusions;
    if (!its.length) return [];
    const size = ctx.base.size, count = Math.min(its.length, 1 + Math.round(ctx.weight * 2)), out = [];
    for (let i = 0; i < count; i++) {
      const r = 200 + 200 * ctx.rand();
      const x = Math.max(r, Math.min(size - r, its[i].x)), z = Math.max(r, Math.min(size - r, its[i].z));
      out.push(landform('chaos', x, z, r, ctx.relief * (0.06 + 0.04 * ctx.rand()), seedFrom(ctx.rand)));
    }
    return out;
  },
  height: (l, x, z, h) => h + chaosLift(l, x, z),
  uplift: chaosLift,
  inside: (l, x, z) => edge(l, x, z) > 0.5,
};

export const volcanicLandforms: LandformModule[] = [volcano, caldera, lavaFlow, chaos];
