import { COVER } from '../codes';
import type { CellInfo, ColumnContext } from '../column';
import {
  ALTERED, BRINE, GAS, GRAVEL, ICE, ICE_CRUST, LIMESTONE, METHANE_ICE, POTASH, SALT, SAND, SKARN, TALUS, VOID, WATER, material, packOre,
} from '../materials';
import type { GeologyMeta } from '../model';
import type { Deposit } from './types';

/** Numbers each deposit keeps per column. */
export const SCRATCH = 8;

export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const ss = (e0: number, e1: number, v: number) => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
export const seedFrom = (rand: () => number) => Math.floor(rand() * 2147483647);

/** Rocks that rock alteration never replaces: salts, ices, loose ground and fluids. */
export const NO_HALO: ReadonlySet<number> = new Set([SALT, POTASH, ICE, ICE_CRUST, METHANE_ICE, SAND, GRAVEL, TALUS, VOID, WATER, BRINE, GAS]);

/**
 * Limestone and what heat already made of it (marble, skarn). Porphyry halos do not replace these: skarn forms
 * there instead (real-geology.md 6.4; preflight P13, so an older skarn survives a younger porphyry).
 */
export const CARBONATE: ReadonlySet<number> = new Set([LIMESTONE, ALTERED, SKARN]);

/** True where a system may write: solid bedrock, not regolith, talus, a built band or the breccia lens. */
export const isRock = (out: CellInfo) => out.cover === COVER.rock && material(out.material).solid;

/** Ore of the deposit's ores[k] at a grade (ignored below 1). Younger deposits run later and overwrite. */
export function putOre(out: CellInfo, d: Deposit, k: number, grade: number, zone: number): void {
  if (!(grade >= 1)) return;
  out.ore = packOre(d.slots[k], grade);
  out.deposit = d.id;
  out.zone = zone;
}

/** A halo rock. Keeps ore already there; claims the cell for the deposit only when it holds none. */
export function putHalo(out: CellInfo, d: Deposit, mat: number, zone: number): void {
  out.material = mat;
  if (!out.ore) {
    out.deposit = d.id;
    out.zone = zone;
  }
}

/** Restored height of the top of layer li in the column. */
export const layerTop = (g: GeologyMeta, c: ColumnContext, li: number) => (li === 0 ? g.datum : c.bounds[li - 1]);
