import { TUNING as T } from '../data/tuning';
import { BRINE, FLAG_FRACTURED, GAS, MATERIALS, WATER, oreGrade, oreSlot } from '../geology/materials';
import { TOOL_CODE, chunkKey, meshesUsing, type DigGrids, type ToolId } from './digGrid';
import { valueNoise3 } from '../world/noise';
import { CHUNK, newSample, type SolidityField, type Vec3 } from './solidity';

export type CutShape =
  | { kind: 'sphere'; c: Vec3; r: number }
  | { kind: 'cylinder'; x: number; z: number; r: number; top: number; bottom: number }
  | { kind: 'capsule'; a: Vec3; b: Vec3; r: number };

export interface Cut {
  tool: ToolId;
  tier: number;
  shape: CutShape;
}

const v3 = (p: Vec3): Vec3 => ({ x: p.x, y: p.y, z: p.z });

/** Hand laser: a bite at the hit point, TUNING.dig.radius across (its reach is TUNING.dig.reach). */
export const laserCut = (hit: Vec3, tier: number): Cut => ({ tool: 'laser', tier, shape: { kind: 'sphere', c: v3(hit), r: T.dig.radius } });

/** Charge: a sphere `size` metres across (4 to 8). */
export function chargeCut(centre: Vec3, size: number, tier: number): Cut {
  const d = Math.max(T.tools.charge.minSize, Math.min(T.tools.charge.maxSize, size));
  return { tool: 'charge', tier, shape: { kind: 'sphere', c: v3(centre), r: d / 2 } };
}

/** Shaft borer: a vertical cylinder 3 m across from `top` down to `bottom`. */
export const borerCut = (x: number, z: number, top: number, bottom: number, tier: number): Cut => ({
  tool: 'borer', tier, shape: { kind: 'cylinder', x, z, r: T.tools.borer.radius, top, bottom },
});

/** Mining vehicle: a 4 m tunnel swept from a to b. */
export const vehicleCut = (a: Vec3, b: Vec3, tier: number): Cut => ({ tool: 'vehicle', tier, shape: { kind: 'capsule', a: v3(a), b: v3(b), r: T.tools.vehicle.radius } });

/** Seed of the noise that roughens every cut's edge. */
const EDGE_SEED = 7717;

/**
 * How much of a voxel centred at (x, y, z) a shape removes: 1 well inside, 0 outside, a ramp TUNING.tools.edge wide
 * across the edge. The edge is pushed in and out by up to edgeNoise metres of smooth noise, so a cut's lip wanders and
 * spans more than one row of the 1 m lattice instead of one straight chamfer.
 */
export function coverage(s: CutShape, x: number, y: number, z: number): number {
  const t = T.tools, f = t.edgeNoiseScale;
  const jitter = (valueNoise3(x * f, y * f, z * f, EDGE_SEED) - 0.5) * 2 * t.edgeNoise;
  const ramp = (inside: number) => Math.max(0, Math.min(1, (inside + jitter) / t.edge + 0.5));
  switch (s.kind) {
    case 'sphere':
      return ramp(s.r - Math.hypot(x - s.c.x, y - s.c.y, z - s.c.z));
    case 'cylinder':
      return Math.min(ramp(s.r - Math.hypot(x - s.x, z - s.z)), ramp(s.top - y), ramp(y - s.bottom));
    case 'capsule': {
      const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y, dz = s.b.z - s.a.z;
      const len2 = dx * dx + dy * dy + dz * dz;
      const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - s.a.x) * dx + (y - s.a.y) * dy + (z - s.a.z) * dz) / len2)) : 0;
      return ramp(s.r - Math.hypot(x - s.a.x - dx * t, y - s.a.y - dy * t, z - s.a.z - dz * t));
    }
  }
}

/** A box holding every voxel centre the shape can touch. */
export function shapeBounds(s: CutShape): { min: Vec3; max: Vec3 } {
  const pad = T.tools.edge;
  switch (s.kind) {
    case 'sphere': {
      const r = s.r + pad;
      return { min: { x: s.c.x - r, y: s.c.y - r, z: s.c.z - r }, max: { x: s.c.x + r, y: s.c.y + r, z: s.c.z + r } };
    }
    case 'cylinder': {
      const r = s.r + pad;
      return { min: { x: s.x - r, y: s.bottom - pad, z: s.z - r }, max: { x: s.x + r, y: s.top + pad, z: s.z + r } };
    }
    case 'capsule': {
      const r = s.r + pad;
      return {
        min: { x: Math.min(s.a.x, s.b.x) - r, y: Math.min(s.a.y, s.b.y) - r, z: Math.min(s.a.z, s.b.z) - r },
        max: { x: Math.max(s.a.x, s.b.x) + r, y: Math.max(s.a.y, s.b.y) + r, z: Math.max(s.a.z, s.b.z) + r },
      };
    }
  }
}

/** What a cut removed (digging-engine design, section 5). */
export interface DigReport {
  tool: ToolId;
  tier: number;
  /**
   * Cubic metres removed per true material id. Near a surface the fill of partly solid voxels is counted, so small cuts
   * at the ground read up to about 1.7× their geometric volume.
   */
  removed: Record<number, number>;
  /** Tonnes of ore removed per commodity, by ore slot − 1. */
  ore: number[];
  gas: boolean;
  water: boolean;
  brine: boolean;
  fractured: boolean;
  /** Voxels the cut would have changed but left standing because they are harder than the tier; voxels already cut are not counted. Merged reports sum it. Gas, water, brine and fractured flags count only where the shape covers a voxel by half or more. */
  blocked: number;
  /** The hardest material left standing; 0 for none. */
  hardest: number;
  /** Chunks whose dig grids changed. */
  changed: string[];
  /** Chunks whose meshes read a changed voxel. */
  remesh: string[];
  /** A tile the cut needed was not loaded, so that part was skipped. */
  incomplete: boolean;
}

const fill = (s: number) => Math.max(0, Math.min(1, (s + 1) / 2));
const hardnessOf = (m: number) => (m ? MATERIALS[m].hardness : 0);

/** Applies a cut to the dig grids and reports what it removed. Only voxels at or below the tool's tier are cut. */
export function applyCut(cut: Cut, field: SolidityField, digs: DigGrids, commodities: number): DigReport {
  const r: DigReport = {
    tool: cut.tool, tier: cut.tier, removed: {}, ore: new Array<number>(commodities).fill(0),
    gas: false, water: false, brine: false, fractured: false, blocked: 0, hardest: 0, changed: [], remesh: [], incomplete: false,
  };
  const { min, max } = shapeBounds(cut.shape);
  const yBottom = field.cells.grid.yBottom;
  const perCell = T.geology.cell ** 3;
  const code = TOOL_CODE[cut.tool];
  const s = newSample();
  const changed = new Set<string>(), remesh = new Set<string>();
  for (let iz = Math.floor(min.z); iz <= Math.floor(max.z); iz++)
    for (let iy = Math.floor(min.y); iy <= Math.floor(max.y); iy++)
      for (let ix = Math.floor(min.x); ix <= Math.floor(max.x); ix++) {
        const x = ix + 0.5, y = iy + 0.5, z = iz + 0.5;
        const cov = coverage(cut.shape, x, y, z);
        if (cov <= 0 || y < yBottom) continue;
        if (!field.natural(x, y, z, s)) {
          r.incomplete = true;
          continue;
        }
        // Hazards count only where the shape's body reaches (coverage of half or more), not on its edge ramp.
        if (cov >= 0.5) {
          if (s.cell === GAS) r.gas = true;
          else if (s.cell === WATER) r.water = true;
          else if (s.cell === BRINE) r.brine = true;
        }
        if (s.material === 0 || s.solidity <= -1) continue;
        const old = digs.removal(ix, iy, iz), next = Math.round(cov * 255);
        // Voxels already cut as far as this cut would cut them change nothing: not blocked, not new fractured rock.
        if (next <= old) continue;
        const hard = hardnessOf(s.material);
        if (hard > cut.tier) {
          r.blocked++;
          if (hard > hardnessOf(r.hardest)) r.hardest = s.material;
          continue;
        }
        const vol = fill(Math.max(-1, s.solidity - (2 * old) / 255)) - fill(Math.max(-1, s.solidity - (2 * next) / 255));
        digs.raise(ix, iy, iz, next, code);
        changed.add(chunkKey(Math.floor(ix / CHUNK), Math.floor(iy / CHUNK), Math.floor(iz / CHUNK)));
        meshesUsing(ix, iy, iz, remesh);
        if (cov >= 0.5 && s.flags & FLAG_FRACTURED) r.fractured = true;
        if (vol <= 0) continue;
        r.removed[s.material] = (r.removed[s.material] ?? 0) + vol;
        const slot = oreSlot(s.ore);
        if (slot >= 1 && slot <= commodities) r.ore[slot - 1] += (vol * oreGrade(s.ore) * s.share * T.geology.tonnesPerGrade) / perCell;
      }
  r.changed = [...changed].sort();
  r.remesh = [...remesh].sort();
  return r;
}

/** Adds up the reports of a tool working over time (borer, vehicle); flags and the last tool and tier carry over. */
export function mergeReports(a: DigReport, b: DigReport): DigReport {
  const removed: Record<number, number> = { ...a.removed };
  for (const [m, v] of Object.entries(b.removed)) removed[Number(m)] = (removed[Number(m)] ?? 0) + v;
  return {
    tool: b.tool, tier: b.tier, removed,
    ore: a.ore.map((t, i) => t + (b.ore[i] ?? 0)),
    gas: a.gas || b.gas, water: a.water || b.water, brine: a.brine || b.brine, fractured: a.fractured || b.fractured,
    blocked: a.blocked + b.blocked,
    hardest: hardnessOf(b.hardest) > hardnessOf(a.hardest) ? b.hardest : a.hardest,
    changed: [...new Set([...a.changed, ...b.changed])].sort(),
    remesh: [...new Set([...a.remesh, ...b.remesh])].sort(),
    incomplete: a.incomplete || b.incomplete,
  };
}
