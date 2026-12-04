import { mulberry32 } from '../core/random';
import { TUNING as T } from '../data/tuning';
import type { PlanetType } from '../data/planetTypes';
import type { GeologyMeta } from '../geology/model';
import { HeightField } from '../planetgen/heightField';
import { findAnchors } from './anchors';
import { orderedModules } from './index';
import type { Landform, LandformModule } from './types';

export interface LandformResult {
  heights: HeightField;
  landforms: Landform[];
  scale: number;
  /** The landforms' height changes kept for refitting, or null when none were placed. */
  fit: LandformFit | null;
}

/** `fixed` is the base plus the true-size landforms' changes; `f` is every landform applied in turn. */
export interface LandformFit {
  fixed: Float64Array;
  f: Float64Array;
  relief: [number, number];
}

/** A seed for one module from the planet seed and the module's name, so adding a module never moves another. */
export function moduleSeed(seed: number, id: string): number {
  let h = seed | 0;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
  return (h ^ (h >>> 15)) >>> 0;
}

/**
 * Most the landforms' height changes may be scaled up to reach a type's relief. Craters are true size and unscaled, so
 * relief comes mainly from base terrain; a higher cap makes the scaled landforms (spires, rilles) absurdly large.
 */
export const MAX_GROWTH = 3;

function reliefAt(base: Float64Array, final: Float64Array, k: number): number {
  let lo = Infinity, hi = -Infinity;
  for (let j = 0; j < base.length; j++) {
    const v = base[j] + k * (final[j] - base[j]);
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return hi - lo;
}

/**
 * Factor for the landforms' height changes that brings the relief into [lo, hi]. It is 1 when the relief is already
 * inside, searched between 0 and 1 when too tall, and between 1 and MAX_GROWTH when too flat. Rounded to 0.001 so it can be stored.
 */
export function fitScale(base: Float64Array, final: Float64Array, [lo, hi]: [number, number]): number {
  const r1 = reliefAt(base, final, 1);
  if (r1 >= lo && r1 <= hi) return 1;
  if (r1 > hi) {
    let a = 0, b = 1;
    for (let it = 0; it < 20; it++) {
      const m = (a + b) / 2;
      if (reliefAt(base, final, m) <= hi) a = m;
      else b = m;
    }
    return Math.floor(a * 1000) / 1000;
  }
  let a = 1, b = MAX_GROWTH;
  if (reliefAt(base, final, b) < lo) return b;
  for (let it = 0; it < 20; it++) {
    const m = (a + b) / 2;
    if (reliefAt(base, final, m) >= lo) b = m;
    else a = m;
  }
  return Math.ceil(b * 1000) / 1000;
}

/** Places every eligible module's landforms on the base terrain and builds the final heights. */
export function applyLandforms(seed: number, type: PlanetType, geology: GeologyMeta, base: HeightField): LandformResult {
  const heights = new HeightField(base.size, base.spacing, base.data.slice());
  if (!type.relief || !Object.keys(type.landforms).length) return { heights, landforms: [], scale: 1, fit: null };

  const relief = type.relief[0] + (type.relief[1] - type.relief[0]) * mulberry32(moduleSeed(seed, 'relief'))();
  const anchors = findAnchors(geology, base);
  const placed: Landform[] = [];
  const runs: { m: LandformModule; list: Landform[] }[] = [];
  for (const m of orderedModules()) {
    const weight = type.landforms[m.id] ?? 0;
    if (weight <= 0) continue;
    const rand = mulberry32(moduleSeed(seed, m.id));
    if (rand() >= weight) continue;
    const list = m.place({ seed, type, geology, base, anchors, relief, weight, rand, placed });
    placed.push(...list);
    runs.push({ m, list });
  }
  if (!placed.length) return { heights, landforms: [], scale: 1, fit: null };

  const n = base.n, sp = base.spacing;
  // f: every landform applied in turn; fixed: the base plus the true-size landforms' changes, which are never scaled.
  const f = new Float64Array(n * n), fixed = new Float64Array(n * n);
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) f[k * n + i] = fixed[k * n + i] = base.get(i, k);
  for (const { m, list } of runs)
    for (const l of list) {
      const i0 = Math.max(0, Math.floor((l.x - l.radius) / sp)), i1 = Math.min(n - 1, Math.ceil((l.x + l.radius) / sp));
      const k0 = Math.max(0, Math.floor((l.z - l.radius) / sp)), k1 = Math.min(n - 1, Math.ceil((l.z + l.radius) / sp));
      for (let k = k0; k <= k1; k++)
        for (let i = i0; i <= i1; i++) {
          const j = k * n + i, next = m.height(l, i * sp, k * sp, f[j]);
          if (m.unscaled) fixed[j] += next - f[j];
          f[j] = next;
        }
    }
  // Talus later fills some low ground, so the first fit aims a little above the type's lowest relief.
  const fit: LandformFit = { fixed, f, relief: type.relief };
  const scale = fitHeights(heights, fit, T.detail.reliefAllowance);
  return { heights, landforms: placed, scale, fit };
}

/** Fits the landforms' scale so the relief reaches the type's range plus `allowance` metres at the bottom, writes `heights`, and returns the scale. */
export function fitHeights(heights: HeightField, { fixed, f, relief: [lo, hi] }: LandformFit, allowance: number): number {
  const scale = fitScale(fixed, f, [lo + allowance, hi]);
  const n = heights.n;
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++) {
      const j = k * n + i;
      heights.setHeight(i, k, fixed[j] + scale * (f[j] - fixed[j]));
    }
  return scale;
}
