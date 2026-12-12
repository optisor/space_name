import { hash3 } from '../core/random';
import type { PlanetTypeId } from '../data/planetTypes';
import type { HeightField } from '../planetgen/heightField';
import { fbm2 } from '../world/noise';
import { srgbToLinear } from './colour';
import { lookOf } from './presets';
import type { SurfaceSample, SurfaceSampler } from './surfaceSampler';

export const MAX_SLOTS = 8;
/**
 * Interior vertices move up to this fraction of a cell in x and z, so the triangle grid does not show.
 * At 0.2 no grid triangle can invert in plan view: the jitter cannot cross a triangle's sign, so normals keep their direction.
 */
const JITTER = 0.2;
/**
 * Materials are sampled at a point pushed aside by noise (up to about MATERIAL_WARP metres), so boundaries drawn on the 4 m
 * volume cells become wavy lines instead of staircases. The warp depends on world position only, so chunks agree.
 */
export const MATERIAL_WARP = 3.5;
const WARP_SCALE = 1 / 14;

export interface ChunkData {
  positions: Float32Array;
  /**
   * Unit normals, three floats per vertex, from the height field's slope at each vertex's own (x, z). Computed from the
   * field rather than from triangles, so neighbouring chunks agree on a shared edge and skirts do not bend edge normals.
   * Skirt vertices copy their edge vertex.
   */
  normals: Float32Array;
  index: Uint32Array;
  /** Slot weights, blurred over neighbouring vertices and summing to 1: slots 0–3 and 4–7, four floats per vertex each. */
  weights0: Float32Array;
  weights1: Float32Array;
  /** Linear RGB of the rock under regolith, then how strongly it tints the regolith, per vertex. */
  under: Float32Array;
  /** block face, cave, 0, 0 per vertex: always zero on height-grid tiles (untouched natural ground). */
  cut: Float32Array;
  /** Ore glint colour and density per vertex: always zero on height-grid tiles. */
  glint: Float32Array;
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
  const normals = new Float32Array(count * 3);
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
      const e = step * s, hx = (heights.height(x + e, z) - heights.height(x - e, z)) / (2 * e);
      const hz = (heights.height(x, z + e) - heights.height(x, z - e)) / (2 * e);
      const len = Math.hypot(hx, 1, hz);
      normals[v * 3] = -hx / len;
      normals[v * 3 + 1] = 1 / len;
      normals[v * 3 + 2] = -hz / len;
    }
  // Materials on the vertex grid plus a one-vertex apron outside the chunk, so the blur below sees the same
  // neighbours on both sides of a chunk edge and neighbouring chunks agree there.
  const ap = per + 2;
  const gridMat = new Int32Array(ap * ap), gridUnder = new Int32Array(ap * ap);
  for (let b = -1; b <= per; b++)
    for (let a = -1; a <= per; a++) {
      const gx = (i0 + a * step) * s, gz = (k0 + b * step) * s;
      const wx = Math.max(0, Math.min(heights.size, gx + materialWarp(gx, gz, 0)));
      const wz = Math.max(0, Math.min(heights.size, gz + materialWarp(gx, gz, 1)));
      sampler.sample(wx, heights.height(wx, wz), wz, sample);
      gridMat[(b + 1) * ap + a + 1] = sample.material;
      gridUnder[(b + 1) * ap + a + 1] = sample.under;
    }
  for (let b = 0; b < per; b++)
    for (let a = 0; a < per; a++) {
      mats[b * per + a] = gridMat[(b + 1) * ap + a + 1];
      unders[b * per + a] = gridUnder[(b + 1) * ap + a + 1];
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
    normals.copyWithin(w * 3, v * 3, v * 3 + 3);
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
  const underOf = (m: number): [number, number, number, number] => [...rgb(m), lookOf(m, typeId).stain];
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
  const slotFor = (m: number): number => {
    let slot = slotOf.get(m);
    if (slot === undefined) {
      slot = nearest(m);
      slotOf.set(m, slot);
    }
    return slot;
  };
  const weights0 = new Float32Array(count * 4), weights1 = new Float32Array(count * 4), under = new Float32Array(count * 4);
  // Slot weights blurred with a 1-2-1 kernel over the vertex and its eight neighbours (apron included), so the
  // shader's edge noise has a soft gradient to work with and boundaries do not follow triangle edges.
  const KERNEL = [1, 2, 1];
  const blurInto = (v: number, a: number, b: number) => {
    for (let db = -1; db <= 1; db++)
      for (let da = -1; da <= 1; da++) {
        const slot = slotFor(gridMat[(b + 1 + db) * ap + a + 1 + da]);
        (slot < 4 ? weights0 : weights1)[v * 4 + (slot % 4)] += (KERNEL[da + 1] * KERNEL[db + 1]) / 16;
      }
  };
  for (let b = 0; b < per; b++) for (let a = 0; a < per; a++) blurInto(b * per + a, a, b);
  edge.forEach((v, n) => {
    const w = per * per + n;
    for (let c = 0; c < 4; c++) {
      weights0[w * 4 + c] = weights0[v * 4 + c];
      weights1[w * 4 + c] = weights1[v * 4 + c];
    }
  });
  const underCache = new Map<number, [number, number, number, number]>();
  for (let v = 0; v < count; v++) {
    let u = underCache.get(unders[v]);
    if (!u) underCache.set(unders[v], (u = underOf(unders[v])));
    under.set(u, v * 4);
  }
  return { positions: pos, normals, index: Uint32Array.from(index), weights0, weights1, under, cut: new Float32Array(count * 4), glint: new Float32Array(count * 4), slots, surfaceCount };
}

/** Sideways push for material sampling, metres; axis 0 is x, 1 is z. Carvable chunks use it to match this ground. */
export function materialWarp(x: number, z: number, axis: number): number {
  return (fbm2(x * WARP_SCALE, z * WARP_SCALE, 4241 + axis * 31, 3) - 0.5) * 2 * MATERIAL_WARP;
}
