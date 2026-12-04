import type { CraterPopulation } from '../data/planetTypes';
import { BRECCIA } from '../geology/materials';
import type { GeologyParams } from '../geology/params';
import type { Landform, LandformModule } from './types';
import { clamp01, dist, landform, r2, seedFrom, spot, sstep } from './shape';

/** Ejecta reaches this many crater radii; a crater record's radius. */
export const EJECTA_OUT = 2;

/** Geometric saturation: N(>D) = 1.54 D⁻² per km² with D in km (Gault 1970), written for D in metres. */
const SATURATION = 1.54e6;

/** Planets of this width get the glassed craters' base count; a wider planet gets more, by area. */
const AREA_UNIT = 4000;

/** Craters per km² wider than `d` metres: equilibrium (slope −2) up to `ds`, production (slope −3) above. */
export function cumulativeCraters(d: number, f: number, ds: number): number {
  const eq = (x: number) => (f * SATURATION) / (x * x);
  return d <= ds ? eq(d) : eq(ds) * (ds / d) ** 3;
}

/** The diameter wider than which there are `n` craters per km²: the inverse of cumulativeCraters. */
export function craterDiameter(n: number, f: number, ds: number): number {
  const atDs = (f * SATURATION) / (ds * ds);
  return n >= atDs ? Math.sqrt((f * SATURATION) / n) : ds * (atDs / n) ** (1 / 3);
}

/** Depth over diameter: 0.20 fresh (LROC), 0.03 worn out. */
export const depthRatio = (age: number) => 0.2 + (0.03 - 0.2) * age ** 0.7;
/** Rim height over diameter: 0.04 fresh (Melosh), none when worn out. */
export const rimRatio = (age: number) => 0.04 * (1 - age);

export interface CraterSettings {
  /** Fraction of geometric saturation. */
  f: number;
  /** Transition diameter, metres. */
  ds: number;
  dMin: number;
  dMax: number;
  wear: number;
}

/** One planet's crater population, from its type's and its geology's values. */
export function craterSettings(pop: CraterPopulation, p: GeologyParams, ageRange: [number, number], relief: number): CraterSettings {
  const t = ageRange[1] > ageRange[0] ? clamp01((p.age - ageRange[0]) / (ageRange[1] - ageRange[0])) : 1;
  return {
    f: pop.f * p.impacts,
    ds: pop.ds[0] + (pop.ds[1] - pop.ds[0]) * t,
    dMin: pop.d[0],
    // A fresh bowl stays within 35% of the planet's relief.
    dMax: Math.max(pop.d[0] * 2, Math.min(pop.d[1], (relief * 0.35) / depthRatio(0))),
    wear: pop.wear,
  };
}

/**
 * Height change across a crater: `q` is distance over crater radius, `age` 0 fresh to 1 worn out.
 * Fresh: a paraboloid bowl to −depth with a sharp rim crest of +rim at q = 1, and ejecta thinning as q⁻³ to EJECTA_OUT.
 * Worn: a smooth dimple a quarter wider, with a flat infilled floor and a low rounded rim. Ages in between blend the two.
 */
export function craterProfile(q: number, depth: number, rim: number, age = 0): number {
  if (q >= EJECTA_OUT) return 0;
  const fade = 1 - sstep(1.5, EJECTA_OUT, q);
  const fresh = q < 1 ? -depth * (1 - q * q) + rim * q ** 4 : rim * q ** -3 * fade;
  if (age <= 0) return fresh;
  const s = q / 1.25;
  const dimple = s < 1 ? -depth * Math.min(1, (1 - s * s) ** 2 * (1 + 1.5 * age)) : 0;
  const worn = dimple + rim * Math.exp(-(((q - 1.05) / 0.3) ** 2)) * fade * sstep(0.4, 0.7, q);
  return fresh + (worn - fresh) * sstep(0, 0.6, age);
}

const profileAt = (l: Landform, x: number, z: number) => craterProfile(dist(l, x, z) / l.data[0], l.size, l.data[1], l.data[2]);

/**
 * Surface craters with the measured size spread for the planet's age, each with its own wear.
 * data: [crater radius, rim height, age], age 0 fresh to 1 worn out. Stored oldest first, so younger craters cut older ones.
 */
export const crater: LandformModule = {
  id: 'crater', name: 'Crater', kind: 'cut', unscaled: true,
  place(ctx) {
    const pop = ctx.type.craters;
    if (!pop) return [];
    const s = craterSettings(pop, ctx.geology.params, ctx.type.geology.age, ctx.relief);
    const size = ctx.base.size, km2 = (size / 1000) ** 2;
    const nMin = cumulativeCraters(s.dMin, s.f, s.ds), nMax = cumulativeCraters(s.dMax, s.f, s.ds);
    const count = Math.round(ctx.weight * (nMin - nMax) * km2);
    const out: Landform[] = [];
    for (let i = 0; i < count; i++) {
      const d = craterDiameter(nMax + (nMin - nMax) * ctx.rand(), s.f, s.ds);
      // Most craters are old, as on a surface in equilibrium; craters wider than ds wear more slowly.
      const worn = (1 - (1 - ctx.rand()) ** 2) * Math.min(1, Math.sqrt(s.ds / d));
      const age = Math.round((s.wear + (1 - s.wear) * worn) * 100) / 100;
      const r = d / 2;
      out.push(landform('crater', spot(ctx.rand, size, r * EJECTA_OUT), spot(ctx.rand, size, r * EJECTA_OUT), r * EJECTA_OUT,
        d * depthRatio(age), seedFrom(ctx.rand), 0, [r2(r), r2(d * rimRatio(age)), age]));
    }
    return out.sort((a, b) => b.data[2] - a.data[2]);
  },
  height: (l, x, z, h) => h + profileAt(l, x, z),
  fill: (l, x, z) => (profileAt(l, x, z) > 0.05 ? BRECCIA : 0),
  // The lens under a simple crater, 0.1 D at the centre when fresh, plus whatever has filled it since.
  rubble(l, x, z) {
    const q = dist(l, x, z) / l.data[0];
    return q < 1 ? Math.max(0, 0.6 * l.data[0] - l.size) * (1 - q * q) : 0;
  },
  inside: (l, x, z) => dist(l, x, z) < l.data[0],
};

/** Rays reach this many crater radii. */
const RAY_OUT = 3;
/** Height of a splash ray next to the rim, metres. */
const RAY_HEIGHT = 1.5;

/** Fresh craters with bright splash rays. data: [crater radius, rim height, ray count]; angle turns the rays. */
export const glassCrater: LandformModule = {
  id: 'glassCrater', name: 'Glassed crater', kind: 'cut', unscaled: true,
  place(ctx) {
    const p = ctx.geology.params, size = ctx.base.size;
    const count = Math.max(1, Math.round(ctx.weight * (1 + p.impacts * 4) * (size / AREA_UNIT) ** 2));
    const out = [];
    for (let i = 0; i < count; i++) {
      const r = 40 + 80 * ctx.rand();
      const depth = Math.min(0.2 * 2 * r, ctx.relief * 0.3);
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
