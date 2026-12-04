import { hash3 } from '../core/random';
import type { PlanetTypeId } from '../data/planetTypes';
import type { HeightField } from '../planetgen/heightField';
import { srgbToLinear } from './colour';
import { lookOf } from './presets';
import type { SurfaceSample, SurfaceSampler } from './surfaceSampler';

export const MAX_SLOTS = 8;
/**
 * Interior vertices move up to this fraction of a cell in x and z, so the triangle grid does not show.
 * At 0.2 no grid triangle can invert in plan view: the jitter cannot cross a triangle's sign, so normals keep their direction.
 */
const JITTER = 0.2;

export interface ChunkData {
  positions: Float32Array;
  index: Uint32Array;
  /** One-hot slot weights: slots 0–3 and 4–7, four floats per vertex each. */
  weights0: Float32Array;
  weights1: Float32Array;
  /** Linear RGB of the rock under regolith, per vertex. */
  under: Float32Array;
  /** Material id of each slot. */
  slots: number[];
  surfaceCount: number;
}

export function buildChunkData(heights: HeightField, sampler: SurfaceSampler, typeId: PlanetTypeId, ci: number, ck: number, step: number, chunk: number): ChunkData {
  const s = heights.spacing, per = chunk / step + 1, ring = 4 * (per - 1), count = per * per + ring;
  const i0 = ci * chunk, k0 = ck * chunk;
  const last = heights.size / s / chunk - 1;
  const { min } = heights.minMax();
  const pos = new Float32Array(count * 3);
  const mats = new Int32Array(count);
  const unders = new Int32Array(count);
  const sample: SurfaceSample = { material: 0, under: 0 };
  for (let b = 0; b < per; b++)
    for (let a = 0; a < per; a++) {
      const i = i0 + a * step, k = k0 + b * step, v = b * per + a;
      let x = i * s, z = k * s, y = heights.get(i, k);
      if (a > 0 && b > 0 && a < per - 1 && b < per - 1) {
        x += (hash3(i, k, 911) - 0.5) * 2 * JITTER * step * s;
        z += (hash3(i, k, 977) - 0.5) * 2 * JITTER * step * s;
        y = heights.height(x, z);
      }
      pos[v * 3] = x;
      pos[v * 3 + 1] = y;
      pos[v * 3 + 2] = z;
      sampler.sample(x, y, z, sample);
      mats[v] = sample.material;
      unders[v] = sample.under;
    }
  const index: number[] = [];
  for (let b = 0; b < per - 1; b++)
    for (let a = 0; a < per - 1; a++) {
      const v = b * per + a;
      index.push(v, v + per, v + 1, v + 1, v + per, v + per + 1);
    }
  const edge: number[] = [];
  for (let a = 0; a < per - 1; a++) edge.push(a);
  for (let b = 0; b < per - 1; b++) edge.push(b * per + per - 1);
  for (let a = per - 1; a > 0; a--) edge.push((per - 1) * per + a);
  for (let b = per - 1; b > 0; b--) edge.push(b * per);
  const border = ci === 0 || ck === 0 || ci === last || ck === last;
  const drop = step * s * 3;
  edge.forEach((v, n) => {
    const w = per * per + n, y = pos[v * 3 + 1];
    pos[w * 3] = pos[v * 3];
    pos[w * 3 + 1] = border ? Math.min(y - drop, min - 0.3) : y - drop;
    pos[w * 3 + 2] = pos[v * 3 + 2];
    mats[w] = mats[v];
    unders[w] = unders[v];
  });
  const surfaceCount = index.length;
  for (let n = 0; n < edge.length; n++) {
    const a = edge[n], b = edge[(n + 1) % edge.length];
    const sa = per * per + n, sb = per * per + ((n + 1) % edge.length);
    index.push(a, b, sa, b, sb, sa);
  }

  // Slots: the eight most common materials; others go to the nearest kept colour.
  const tally = new Map<number, number>();
  for (let v = 0; v < per * per; v++) tally.set(mats[v], (tally.get(mats[v]) ?? 0) + 1);
  const slots = [...tally.entries()].sort((p, q) => q[1] - p[1] || p[0] - q[0]).slice(0, MAX_SLOTS).map((e) => e[0]);
  const rgb = (m: number) => srgbToLinear(lookOf(m, typeId).color);
  const slotOf = new Map<number, number>(slots.map((m, i) => [m, i]));
  const nearest = (m: number): number => {
    const c = rgb(m);
    let best = 0, bestD = Infinity;
    slots.forEach((sm, i) => {
      const o = rgb(sm), d = (o[0] - c[0]) ** 2 + (o[1] - c[1]) ** 2 + (o[2] - c[2]) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  };
  const weights0 = new Float32Array(count * 4), weights1 = new Float32Array(count * 4), under = new Float32Array(count * 3);
  const underCache = new Map<number, [number, number, number]>();
  for (let v = 0; v < count; v++) {
    let slot = slotOf.get(mats[v]);
    if (slot === undefined) {
      slot = nearest(mats[v]);
      slotOf.set(mats[v], slot);
    }
    (slot < 4 ? weights0 : weights1)[v * 4 + (slot % 4)] = 1;
    let u = underCache.get(unders[v]);
    if (!u) underCache.set(unders[v], (u = rgb(unders[v])));
    under.set(u, v * 3);
  }
  return { positions: pos, index: Uint32Array.from(index), weights0, weights1, under, slots, surfaceCount };
}
