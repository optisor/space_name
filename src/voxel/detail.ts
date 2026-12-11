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
// The rough core must leave a one-cell wall solid at its middle even where the roughness pulls its face furthest in.
// Solidity between voxels is trilinear between voxel centres, and the ones nearest a wall's middle are half a voxel off
// it, so the core must hold half a voxel nearer the faces than the cell's centre.
if (T.voxel.wallMaxEat + T.voxel.coreRough * T.voxel.fracturedRoughness >= T.geology.cell / 2 - 0.5)
  throw new Error('TUNING.voxel.wallMaxEat + coreRough * fracturedRoughness must stay below half a cell less half a voxel');
const SEED_WAVE = 0x1b873593;

/**
 * A fixed rotation (37 degrees about the axis (1, 2, 3)), applied to points before the wall noise, so the value noise's
 * lattice does not line up with the cell planes.
 */
const ROT = (() => {
  const l = Math.hypot(1, 2, 3), ax = 1 / l, ay = 2 / l, az = 3 / l, a = (37 * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  return [
    t * ax * ax + c, t * ax * ay - s * az, t * ax * az + s * ay,
    t * ax * ay + s * az, t * ay * ay + c, t * ay * az - s * ax,
    t * ax * az - s * ay, t * ay * az + s * ax, t * az * az + c,
  ];
})();
const R0 = ROT[0], R1 = ROT[1], R2 = ROT[2], R3 = ROT[3], R4 = ROT[4], R5 = ROT[5], R6 = ROT[6], R7 = ROT[7], R8 = ROT[8];

/** (x, y, z) in the rotated noise domain, written to out[0..2]. */
export function rotated(x: number, y: number, z: number, out: Float64Array): void {
  out[0] = R0 * x + R1 * y + R2 * z;
  out[1] = R3 * x + R4 * y + R5 * z;
  out[2] = R6 * x + R7 * y + R8 * z;
}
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
export function blendCells(cells: CellLookup, x: number, y: number, z: number, near?: { open: number }): number {
  const g = cells.grid;
  let d2 = g.cell * g.cell;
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
          if (near) {
            // Distance from the point to this open cell's box, per axis outside it.
            const ci = i0 - 1 + a, ck = k0 - 1 + c, j = j0 - 1 + b;
            const dx = Math.max(ci * g.cell - x, 0, x - (ci + 1) * g.cell);
            const dy = Math.max(g.yTop - (j + 1) * g.cell - y, 0, y - (g.yTop - j * g.cell));
            const dz = Math.max(ck * g.cell - z, 0, z - (ck + 1) * g.cell);
            const dd = dx * dx + dy * dy + dz * dz;
            if (dd < d2) d2 = dd;
          }
        } else sum += wgt;
      }
  // Capped at one cell: every cell outside the window is at least that far, so the window's moves never change it.
  if (near) near.open = Math.sqrt(d2);
  return open ? sum / total : 1;
}

/** Signed wall roughness at a point in solidity units: two octaves of seeded noise, stronger on fractured rock. */
export function roughness(x: number, y: number, z: number, seed: number, fractured: boolean): number {
  const f = T.voxel.roughScale, s = (seed ^ SEED_ROUGH) | 0;
  const u = (R0 * x + R1 * y + R2 * z) * f, v = (R3 * x + R4 * y + R5 * z) * f, w = (R6 * x + R7 * y + R8 * z) * f;
  const n = 0.65 * valueNoise3(u, v, w, s) + 0.35 * valueNoise3(u * 2.3, v * 2.3, w * 2.3, s + 1);
  return (n - 0.5) * 2 * (fractured ? T.voxel.fracturedRoughness : T.voxel.roughness);
}

/**
 * How much further open space eats into the rock here, 0 to TUNING.voxel.wallWave solidity units: slow noise about
 * 11 m across, so cave walls bulge and hollow at the scale of the cells and the lines where faces meet are not straight.
 */
export function wallWave(x: number, y: number, z: number, seed: number): number {
  const f = T.voxel.wallWaveScale, s = (seed ^ SEED_WAVE) | 0;
  const u = (R0 * x + R1 * y + R2 * z) * f, v = (R3 * x + R4 * y + R5 * z) * f, w = (R6 * x + R7 * y + R8 * z) * f;
  const n = (2 / 3) * valueNoise3(u, v, w, s) + (1 / 3) * valueNoise3(u * 2.1, v * 2.1, w * 2.1, s + 1);
  return T.voxel.wallWave * n;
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
