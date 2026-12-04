import type { LandformModule } from './types';
import { dist, landform, seedFrom, spot, sstep } from './shape';

/** Rim falls back to the old ground at this many crater radii. */
const RIM_OUT = 1.6;

/** Height change across a crater: `q` is distance over crater radius. Bowl to −depth, rim up to +rim at q = 1. */
export function craterProfile(q: number, depth: number, rim: number): number {
  if (q < 1) return -depth * (1 - q * q) + rim * q ** 4;
  if (q < RIM_OUT) return rim * (1 - sstep(1, RIM_OUT, q));
  return 0;
}

/** How much wind and frost have worn craters down: 1 fresh, lower is softer. */
function softness(wind: number, frozen: boolean): number {
  return 1 - Math.min(0.5, wind / 5) - (frozen ? 0.2 : 0);
}

/** Planets of this width get the base count; a wider planet gets more, by area. */
const AREA_UNIT = 4000;

/** data: [crater radius, rim height]. */
export const crater: LandformModule = {
  id: 'crater', name: 'Crater', kind: 'cut',
  place(ctx) {
    const p = ctx.geology.params, size = ctx.base.size;
    const soft = softness(ctx.type.wind, p.water === 'frozen');
    const count = Math.round(ctx.weight * (2 + p.impacts * 30) * (size / AREA_UNIT) ** 2);
    const out = [];
    for (let i = 0; i < count; i++) {
      const r = 15 + 160 * ctx.rand() ** 3;
      const depth = Math.min(ctx.relief * 0.4, r * 0.25 * soft);
      const rim = depth * 0.35 * soft;
      out.push(landform('crater', spot(ctx.rand, size, r * RIM_OUT), spot(ctx.rand, size, r * RIM_OUT), r * RIM_OUT, depth, seedFrom(ctx.rand), 0, [r, rim]));
    }
    return out;
  },
  height: (l, x, z, h) => h + craterProfile(dist(l, x, z) / l.data[0], l.size, l.data[1]),
  inside: (l, x, z) => dist(l, x, z) < l.data[0],
};

/** Rays reach this many crater radii. */
const RAY_OUT = 3;
/** Height of a splash ray next to the rim, metres. */
const RAY_HEIGHT = 1.5;

/** Fresh craters with bright splash rays. data: [crater radius, rim height, ray count]; angle turns the rays. */
export const glassCrater: LandformModule = {
  id: 'glassCrater', name: 'Glassed crater', kind: 'cut',
  place(ctx) {
    const p = ctx.geology.params, size = ctx.base.size;
    const count = Math.max(1, Math.round(ctx.weight * (1 + p.impacts * 4) * (size / AREA_UNIT) ** 2));
    const out = [];
    for (let i = 0; i < count; i++) {
      const r = 40 + 80 * ctx.rand();
      const depth = Math.min(ctx.relief * 0.3, r * 0.3);
      const rays = 5 + Math.floor(ctx.rand() * 5);
      out.push(landform('glassCrater', spot(ctx.rand, size, r * RAY_OUT), spot(ctx.rand, size, r * RAY_OUT), r * RAY_OUT, depth, seedFrom(ctx.rand),
        ctx.rand() * Math.PI * 2, [r, depth * 0.35, rays]));
    }
    return out;
  },
  height(l, x, z, h) {
    const [r, rim, rays] = l.data;
    const q = dist(l, x, z) / r;
    let v = craterProfile(q, l.size, rim);
    if (q >= 1 && q < RAY_OUT) {
      const a = Math.atan2(z - l.z, x - l.x) - l.angle;
      v += RAY_HEIGHT * Math.abs(Math.cos((rays / 2) * a)) ** 8 * sstep(1, 1.15, q) * (1 - (q - 1) / (RAY_OUT - 1));
    }
    return h + v;
  },
  inside: (l, x, z) => dist(l, x, z) < l.data[0],
};

/** Ripples of uplift around the largest buried crater, out to this many crater radii. */
const RING_OUT = 3;

/** data: [buried crater radius, ring spacing]. */
function ringLift(l: { x: number; z: number; size: number; data: number[] }, x: number, z: number): number {
  const [r0, wave] = l.data;
  const d = Math.hypot(x - l.x, z - l.z);
  if (d < r0) return l.size * sstep(r0 * 0.6, r0, d);
  if (d >= r0 * RING_OUT) return 0;
  const t = d - r0;
  return l.size * (0.5 + 0.5 * Math.cos((2 * Math.PI * t) / wave)) * Math.exp(-t / r0) * (1 - sstep(r0 * (RING_OUT - 0.5), r0 * RING_OUT, d));
}

export const rings: LandformModule = {
  id: 'rings', name: 'Ring structure', kind: 'raised',
  place(ctx) {
    const list = ctx.geology.craters;
    if (!list.length) return [];
    const big = list.reduce((a, b) => (b.radius > a.radius ? b : a));
    return [landform('rings', big.x, big.z, big.radius * RING_OUT, ctx.relief * 0.08, seedFrom(ctx.rand), 0, [big.radius, big.radius * 0.6])];
  },
  height: (l, x, z, h) => h + ringLift(l, x, z),
  uplift: ringLift,
  inside: (l, x, z) => dist(l, x, z) < l.radius,
};

export const impactLandforms: LandformModule[] = [crater, glassCrater, rings];
