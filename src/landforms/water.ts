import { REGOLITH, SANDSTONE, SHALE, SILTSTONE } from '../geology/materials';
import { fbm2 } from '../world/noise';
import { dist, landform, pathCircle, pathDistance, r2, seedFrom, spot, sstep, wander, type PathHit } from './shape';
import type { Landform, LandformId, LandformModule, PlaceContext } from './types';

const hit: PathHit = { d: 0, along: 0 };
/** Channels fade in and out over this many metres at each end, so they meet the ground smoothly. */
const END = 200;

function pathLength(pts: number[]): number {
  let n = 0;
  for (let i = 0; i + 3 < pts.length; i += 2) n += Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]);
  return n;
}

/** A channel record: data = [half-width at the rim, length, ...path]. */
export function channel(id: LandformId, pts: number[], width: number, depth: number, seed: number): Landform {
  const path = pts.map(r2);
  // Rough walls can swell to 1.25 times the width, so the circle allows 1.3.
  const c = pathCircle(path, 0, width * 1.3 + 10);
  return landform(id, c.x, c.z, c.radius, depth, seed, 0, [r2(width), r2(pathLength(path)), ...path]);
}

/**
 * How deep a channel cuts at (x, z), before its ends fade: `profile(t)` gives 0 to 1 for t = distance over width.
 * Returns the cut in metres and leaves the nearest path point in `hit`.
 */
function channelCut(l: Landform, x: number, z: number, profile: (t: number) => number, rough = 0): number {
  const [width, length] = l.data;
  pathDistance(l.data, 2, x, z, hit);
  // Rough walls: the width swells and narrows along the channel, which reads as side gullies.
  const w = width * (1 + rough * (fbm2(hit.along / 60, 0.5, l.seed % 100000, 2) - 0.5) * 2);
  const t = hit.d / w;
  if (t >= 1) return 0;
  const ends = sstep(0, END, hit.along) * (1 - sstep(length - END, length, hit.along));
  return l.size * profile(t) * ends;
}

const SOFT = [SHALE, SILTSTONE, SANDSTONE];
/** Host rock 10 m down at (x, z), from the anchor samples. */
function hostAt(ctx: PlaceContext, x: number, z: number): number {
  const a = ctx.anchors, i = Math.min(a.n - 1, Math.floor(x / a.step)), k = Math.min(a.n - 1, Math.floor(z / a.step));
  return a.host[k * a.n + i];
}

const canyonProfile = (t: number) => 1 - sstep(0.35, 1, t);

/** Canyons and dry riverbeds. Need ancient water; cut deeper where they start in soft rock. */
export const canyon: LandformModule = {
  id: 'canyon', name: 'Canyon', kind: 'cut',
  place(ctx) {
    if (ctx.geology.params.water !== 'ancient') return [];
    const size = ctx.base.size, count = 1 + Math.round(ctx.weight * 2), out = [];
    for (let i = 0; i < count; i++) {
      const x = spot(ctx.rand, size, 300), z = spot(ctx.rand, size, 300);
      const pts = wander(ctx.rand, x, z, ctx.rand() * Math.PI * 2, 1200 + 1300 * ctx.rand(), 40, 0.35, size);
      if (pts.length < 2 * (END / 40) + 4) continue;
      const soft = SOFT.includes(hostAt(ctx, x, z)) ? 1.15 : 1;
      const depth = ctx.relief * (0.3 + 0.15 * ctx.rand()) * soft;
      out.push(channel('canyon', pts, depth * 1.2 + 20, depth, seedFrom(ctx.rand)));
    }
    return out;
  },
  height: (l, x, z, h) => h - channelCut(l, x, z, canyonProfile, 0.25),
  noPads: (l, x, z) => l.data[0] * 0.7 < 60 && pathDistance(l.data, 2, x, z, hit).d < l.data[0],
  inside: (l, x, z) => pathDistance(l.data, 2, x, z, hit).d < l.data[0],
};

/** How far a fan opens to each side of its axis, radians. */
const FAN_SPREAD = 0.9;

function fanHeight(l: Landform, x: number, z: number): number {
  const q = dist(l, x, z) / l.radius;
  if (q >= 1) return 0;
  let a = Math.atan2(z - l.z, x - l.x) - l.angle;
  a = Math.atan2(Math.sin(a), Math.cos(a));
  return l.size * (1 - q) ** 1.5 * sstep(FAN_SPREAD, FAN_SPREAD * 0.55, Math.abs(a));
}

/** Debris fans of regolith at canyon mouths. Centre is the mouth; angle points down the fan. */
export const fan: LandformModule = {
  id: 'fan', name: 'Debris fan', kind: 'built',
  place(ctx) {
    const out = [];
    for (const c of ctx.placed) {
      if (c.id !== 'canyon') continue;
      const n = c.data.length, mx = c.data[n - 2], mz = c.data[n - 1];
      const dir = Math.atan2(mz - c.data[n - 3], mx - c.data[n - 4]);
      out.push(landform('fan', mx, mz, c.data[0] * 2.5, c.size * 0.25, seedFrom(ctx.rand), dir));
    }
    return out;
  },
  height: (l, x, z, h) => h + fanHeight(l, x, z),
  fill: (l, x, z) => (fanHeight(l, x, z) > 0.05 ? REGOLITH : 0),
  inside: (l, x, z) => fanHeight(l, x, z) > 0.5,
};

/** Spacing of the grid searched for low basins, metres. */
const BASIN_STEP = 64;

/** The record's radius is the lake radius times this, so the wavy shore never reaches the circle. */
const SHORE = 1.2;

function lakeBlend(l: Landform, x: number, z: number): number {
  const q = (dist(l, x, z) / (l.radius / SHORE)) * (1 + 0.2 * (fbm2(x / 90, z / 90, l.seed % 100000, 2) - 0.5));
  return 1 - sstep(0.8, 1, q);
}

/** Flat dry lake beds in low basins. data: [floor height]. Needs ancient water. */
export const dryLake: LandformModule = {
  id: 'dryLake', name: 'Dry lake', kind: 'cut',
  place(ctx) {
    if (ctx.geology.params.water !== 'ancient') return [];
    const b = ctx.base, n = Math.floor(b.size / BASIN_STEP), lows: { x: number; z: number; h: number }[] = [];
    const at = (i: number, k: number) => b.height(i * BASIN_STEP, k * BASIN_STEP);
    for (let k = 3; k < n - 3; k++)
      for (let i = 3; i < n - 3; i++) {
        const h = at(i, k);
        let low = true;
        for (let dk = -3; dk <= 3 && low; dk++) for (let di = -3; di <= 3 && low; di++) if ((di || dk) && at(i + di, k + dk) < h) low = false;
        if (low) lows.push({ x: i * BASIN_STEP, z: k * BASIN_STEP, h });
      }
    lows.sort((a, b) => a.h - b.h);
    const count = 1 + Math.round(ctx.weight * 2), out: Landform[] = [];
    for (const p of lows.slice(0, 40)) {
      if (out.length >= count) break;
      if (out.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 600)) continue;
      const r = 150 + 150 * ctx.rand();
      out.push(landform('dryLake', p.x, p.z, r * SHORE, ctx.relief * 0.03, seedFrom(ctx.rand), 0, [r2(p.h + ctx.relief * 0.03)]));
    }
    return out;
  },
  height: (l, x, z, h) => h + (l.data[0] - h) * lakeBlend(l, x, z),
  inside: (l, x, z) => lakeBlend(l, x, z) > 0.9,
};

const uProfile = (t: number) => 1 - t ** 2.5;

/** U-shaped glacial valleys. Need frozen water. */
export const trough: LandformModule = {
  id: 'trough', name: 'Glacial trough', kind: 'cut',
  place(ctx) {
    if (ctx.geology.params.water !== 'frozen') return [];
    const size = ctx.base.size, count = 1 + Math.round(ctx.weight), out = [];
    for (let i = 0; i < count; i++) {
      const pts = wander(ctx.rand, spot(ctx.rand, size, 300), spot(ctx.rand, size, 300), ctx.rand() * Math.PI * 2, 1500 + 1500 * ctx.rand(), 60, 0.15, size);
      if (pts.length < 2 * (END / 60) + 4) continue;
      const depth = ctx.relief * (0.25 + 0.15 * ctx.rand());
      out.push(channel('trough', pts, depth * 2.5 + 40, depth, seedFrom(ctx.rand)));
    }
    return out;
  },
  height: (l, x, z, h) => h - channelCut(l, x, z, uProfile),
  noPads: (l, x, z) => l.data[0] * 0.5 < 60 && pathDistance(l.data, 2, x, z, hit).d < l.data[0],
  inside: (l, x, z) => pathDistance(l.data, 2, x, z, hit).d < l.data[0],
};

const rilleProfile = (t: number) => 1 - sstep(0.2, 1, t);

/** Narrow winding channels where lava tubes collapsed. Need some volcanism; start over a known cave when there is one. */
export const rille: LandformModule = {
  id: 'rille', name: 'Lava-tube channel', kind: 'cut',
  place(ctx) {
    if (ctx.geology.params.volcanism <= 0.05) return [];
    const size = ctx.base.size, count = 1 + Math.round(ctx.weight * 2), caves = ctx.anchors.caves, out = [];
    for (let i = 0; i < count; i++) {
      const start = i < caves.length ? caves[i] : { x: spot(ctx.rand, size, 300), z: spot(ctx.rand, size, 300) };
      const pts = wander(ctx.rand, start.x, start.z, ctx.rand() * Math.PI * 2, 800 + 1200 * ctx.rand(), 30, 0.5, size);
      if (pts.length < 2 * (END / 30) + 4) continue;
      const depth = ctx.relief * (0.08 + 0.07 * ctx.rand());
      out.push(channel('rille', pts, Math.min(50, depth * 1.5 + 8), depth, seedFrom(ctx.rand)));
    }
    return out;
  },
  height: (l, x, z, h) => h - channelCut(l, x, z, rilleProfile),
  inside: (l, x, z) => pathDistance(l.data, 2, x, z, hit).d < l.data[0],
};

export const waterLandforms: LandformModule[] = [canyon, fan, dryLake, trough, rille];
