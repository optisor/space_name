import type { PlanetTypeId } from '../data/planetTypes';
import type { HeightField } from '../planetgen/heightField';
import { MAX_SLOTS } from './chunkGeometry';
import { srgbToLinear } from './colour';
import { lookOf } from './presets';
import type { SurfaceSample, SurfaceSampler } from './surfaceSampler';

/** Side of its cells, m. */
const STEP = 50;
/** Past the edge the land is as you would walk on it this far, m, and wholly the mirrored land from the second on. */
const AS_WALKED = 100, MIRRORED = 700;

/** A place past the edge as it is in the surveyed land: mirrored in the edge, once. */
export const mirrored = (v: number, size: number): number => Math.max(0, Math.min(size, v < 0 ? -v : v > size ? 2 * size - v : v));

/** Height of the land past the edge: it runs on from the edge and becomes the surveyed land mirrored, so hills reach the horizon. */
export function farHeight(h: HeightField, x: number, z: number): number {
  const out = Math.max(-x, -z, x - h.size, z - h.size, 0), near = h.height(x, z);
  if (out <= AS_WALKED) return near;
  const t = Math.min(1, (out - AS_WALKED) / (MIRRORED - AS_WALKED)), s = t * t * (3 - 2 * t);
  return near + (h.height(mirrored(x, h.size), mirrored(z, h.size)) - near) * s;
}

/** The land round the surveyed land, seen from the air (flight design, part 1): one coarse mesh with a hole for the real land. */
export interface FarLand { positions: Float32Array; normals: Float32Array; index: Uint32Array; weights0: Float32Array; weights1: Float32Array; under: Float32Array; zero: Float32Array; slots: number[] }

export function buildFarLand(heights: HeightField, sampler: SurfaceSampler, typeId: PlanetTypeId): FarLand {
  const size = heights.size, inner = Math.round(size / STEP), step = size / inner, n = inner * 3 + 1, count = n * n;
  const positions = new Float32Array(count * 3), normals = new Float32Array(count * 3), ys = new Float32Array(count);
  const at = (i: number) => (i - inner) * step;
  // The middle's own vertices are left at zero: nothing draws them.
  const hidden = (a: number, b: number) => a > inner && a < inner * 2 && b > inner && b < inner * 2;
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) if (!hidden(a, b)) ys[b * n + a] = farHeight(heights, at(a), at(b));
  const y = (a: number, b: number, or: number) => (a < 0 || b < 0 || a >= n || b >= n || hidden(a, b) ? or : ys[b * n + a]);
  // Materials of one tile, read once and mirrored with the heights.
  const side = inner + 1, mats = new Int32Array(side * side), unders = new Int32Array(side * side), tally = new Map<number, number>();
  const s: SurfaceSample = { material: 0, under: 0 };
  for (let b = 0; b < side; b++) for (let a = 0; a < side; a++) {
    const x = a * step, z = b * step;
    sampler.sample(x, heights.height(x, z), z, s);
    mats[b * side + a] = s.material;
    unders[b * side + a] = s.under;
    tally.set(s.material, (tally.get(s.material) ?? 0) + 1);
  }
  const slots = [...tally].sort((p, q) => q[1] - p[1] || p[0] - q[0]).slice(0, MAX_SLOTS).map((e) => e[0]);
  const weights0 = new Float32Array(count * 4), weights1 = new Float32Array(count * 4), under = new Float32Array(count * 4);
  const back = (i: number) => (i < inner ? inner - i : i > inner * 2 ? inner * 3 - i : i - inner);
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
    const v = b * n + a, here = ys[v], m = back(b) * side + back(a);
    positions[v * 3] = at(a);
    // The rim lies a little under the real land's own edge, which stands in finer steps.
    const rim = a >= inner && a <= inner * 2 && b >= inner && b <= inner * 2;
    positions[v * 3 + 1] = here - (rim ? 0.5 : 0);
    positions[v * 3 + 2] = at(b);
    const hx = (y(a + 1, b, here) - y(a - 1, b, here)) / (2 * step), hz = (y(a, b + 1, here) - y(a, b - 1, here)) / (2 * step), len = Math.hypot(hx, 1, hz);
    normals[v * 3] = -hx / len;
    normals[v * 3 + 1] = 1 / len;
    normals[v * 3 + 2] = -hz / len;
    const slot = Math.max(0, slots.indexOf(mats[m]));
    (slot < 4 ? weights0 : weights1)[v * 4 + (slot % 4)] = 1;
    const look = lookOf(unders[m], typeId);
    under.set(srgbToLinear(look.color), v * 4);
    under[v * 4 + 3] = look.stain;
  }
  const index: number[] = [];
  for (let b = 0; b < n - 1; b++) for (let a = 0; a < n - 1; a++) {
    if (a >= inner && a < inner * 2 && b >= inner && b < inner * 2) continue;
    const v = b * n + a;
    index.push(v, v + n, v + 1, v + 1, v + n, v + n + 1);
  }
  return { positions, normals, index: Uint32Array.from(index), weights0, weights1, under, zero: new Float32Array(count * 4), slots };
}
