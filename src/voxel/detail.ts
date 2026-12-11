import { TUNING as T } from '../data/tuning';
import { MATERIALS } from '../geology/materials';
import type { VolumeGrid } from '../geology/model';
import { valueNoise3 } from '../world/noise';

/** Reads one 4 m cell. VolumeReader and CellBlock both do. */
export interface CellLookup {
  readonly grid: VolumeGrid;
  /** Writes [material, ore, flags] of cell j (0 = top) of column (ci, ck) into out; false when its tile is not loaded. */
  cell(ci: number, ck: number, j: number, out: Uint8Array): boolean;
}

const OPEN = new Uint8Array(256);
for (const m of Object.values(MATERIALS)) if (m.id !== 0 && !m.solid) OPEN[m.id] = 1;

/** Open space inside the ground: caves, water, brine and gas. Air is not: above the surface, the surface grid decides. */
export const isOpen = (m: number): boolean => OPEN[m] === 1;

const SEED_ROUGH = 0x5f3759df;
const SEED_ORE = 0x2c1b3c6d;
/** Cells within this many cell widths of a point share in its blend, weighted by a tent, so the blend is smooth. */
const REACH = T.voxel.blendReach;
// The blend reads the 3 nearest cells per axis, which covers every cell with weight while REACH is at most 1.5.
if (REACH > 1.5) throw new Error('TUNING.voxel.blendReach above 1.5 needs a wider blend window');
const tmp = new Uint8Array(3);
const wx = new Float64Array(3), wy = new Float64Array(3), wz = new Float64Array(3);

function tent(out: Float64Array, u: number, i0: number): void {
  for (let a = 0; a < 3; a++) out[a] = Math.max(0, 1 - Math.abs(i0 - 1 + a - u) / REACH);
}

/**
 * The cells around a point, blended: each of the 27 nearest cells counts +1 when solid (air counts as solid, as the
 * surface grid trims it) and −1 when open, weighted by a tent 1.5 cells wide around the point. Exactly 1 when no open
 * cell has any weight, so rock far from caves stays exactly solid; NaN when a tile is not loaded.
 */
export function blendCells(cells: CellLookup, x: number, y: number, z: number): number {
  const g = cells.grid;
  const u = x / g.cell - 0.5, v = (g.yTop - y) / g.cell - 0.5, w = z / g.cell - 0.5;
  const i0 = Math.round(u), j0 = Math.round(v), k0 = Math.round(w);
  tent(wx, u, i0);
  tent(wy, v, j0);
  tent(wz, w, k0);
  let sum = 0, total = 0, open = false;
  for (let c = 0; c < 3; c++)
    for (let b = 0; b < 3; b++)
      for (let a = 0; a < 3; a++) {
        const wgt = wx[a] * wy[b] * wz[c];
        if (wgt === 0) continue;
        if (!cells.cell(i0 - 1 + a, k0 - 1 + c, j0 - 1 + b, tmp)) return NaN;
        total += wgt;
        if (OPEN[tmp[0]] === 1) {
          open = true;
          sum -= wgt;
        } else sum += wgt;
      }
  return open ? sum / total : 1;
}

/** Signed wall roughness at a point in solidity units: two octaves of seeded noise, stronger on fractured rock. */
export function roughness(x: number, y: number, z: number, seed: number, fractured: boolean): number {
  const f = T.voxel.roughScale, s = (seed ^ SEED_ROUGH) | 0;
  const n = 0.65 * valueNoise3(x * f, y * f, z * f, s) + 0.35 * valueNoise3(x * f * 2.3, y * f * 2.3, z * f * 2.3, s + 1);
  return (n - 0.5) * 2 * (fractured ? T.voxel.fracturedRoughness : T.voxel.roughness);
}

/**
 * How much of the voxel at a point inside an ore cell of this grade carries ore, 0 to 1. Seeded noise picks the
 * voxels; a higher grade lowers the threshold, so a rich cell has more ore voxels and fuller ones, at every point.
 */
export function oreShare(x: number, y: number, z: number, seed: number, grade: number): number {
  if (grade <= 0) return 0;
  const f = T.voxel.oreScale;
  const q = valueNoise3(x * f, y * f, z * f, (seed ^ SEED_ORE) | 0);
  const t = 1 - (T.voxel.oreBase + T.voxel.orePerGrade * grade);
  const k = Math.max(0, Math.min(1, (q - t) / T.voxel.oreSoft));
  return k * k * (3 - 2 * k);
}
