import { resource } from '../data/resources';
import { BUILT_LAYER, CAVE, evalCell, newCellInfo, newColumn, prepareColumn } from '../geology/column';
import { GAS, REGOLITH, SALT, oreSlot } from '../geology/materials';
import type { GeologyMeta } from '../geology/model';
import type { HeightField } from '../planetgen/heightField';

/** Metres between samples, and how deep under the surface they look. */
export const ANCHOR_STEP = 32, ANCHOR_DEPTH = 40;

export interface AnchorPoint {
  x: number;
  z: number;
  /** Metres below the base surface where it was found. */
  depth: number;
  /** The rock there. */
  material: number;
  /** The ore byte found, for exotic ore anchors. */
  ore?: number;
}

/** Where things the landforms hang on come close to the surface. */
export interface Anchors {
  /** Exotic ore in bedrock near the surface. */
  rareOre: AnchorPoint[];
  gas: AnchorPoint[];
  /** Limestone caves and lava tubes. */
  caves: AnchorPoint[];
  salt: AnchorPoint[];
  /** Rock 10 m under the surface at each sample, row by row (z then x), `n` per side, `step` metres apart. */
  host: Uint8Array;
  n: number;
  step: number;
}

export function findAnchors(g: GeologyMeta, base: HeightField): Anchors {
  const step = ANCHOR_STEP, n = Math.max(1, Math.floor(base.size / step));
  const out: Anchors = { rareOre: [], gas: [], caves: [], salt: [], host: new Uint8Array(n * n), n, step };
  const c = newColumn(g), info = newCellInfo();
  const exotic = new Set(g.commodities.flatMap((id, i) => (resource(id).exotic ? [i + 1] : [])));
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * step, z = (k + 0.5) * step;
      prepareColumn(g, base, x, z, c);
      let ore = false, gas = false, cave = false, salt = false;
      for (let d = 2; d < ANCHOR_DEPTH; d += 4) {
        evalCell(g, c, c.surface - d, info);
        if (d === 10) out.host[k * n + i] = info.host;
        if (!ore && info.ore && exotic.has(oreSlot(info.ore)) && info.host !== REGOLITH && info.layer !== BUILT_LAYER) {
          // The rock that holds the ore (impact melt, kimberlite), not the stack rock before the deposit altered it.
          out.rareOre.push({ x, z, depth: d, material: info.material, ore: info.ore });
          ore = true;
        }
        if (!gas && info.material === GAS) {
          out.gas.push({ x, z, depth: d, material: info.host });
          gas = true;
        }
        if (!cave && (info.cave === CAVE.karst || info.cave === CAVE.lavaTube)) {
          out.caves.push({ x, z, depth: d, material: info.host });
          cave = true;
        }
        if (!salt && info.host === SALT) {
          out.salt.push({ x, z, depth: d, material: SALT });
          salt = true;
        }
      }
    }
  return out;
}
