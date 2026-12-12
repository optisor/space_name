import { BRINE, FLAG_FRACTURED, GAS, MATERIALS, WATER } from '../geology/materials';
import { BROKEN, placedMaterial, type BlockLookup } from './blocks';
import { newSample, type NaturalSample, type SolidityField } from './solidity';

/** What block queries read from the solidity field: natural samples, and the cells for the underground's floor. */
export type NaturalField = Pick<SolidityField, 'natural' | 'cells'>;

/** What a block is (block-digging design, section 3). */
export interface BlockInfo {
  /** Natural ground is inside the cube, or a block was placed there. */
  exists: boolean;
  /** A placed block. */
  placed: boolean;
  /** True material id; 0 when the block does not exist. */
  material: number;
  /** Ore byte of the block's sample (natural blocks only). */
  ore: number;
  /** How much of the block carries that ore, 0 to 1. */
  share: number;
  /** GAS, WATER or BRINE when the block's centre or a face neighbour's centre is in such a cell, else 0. */
  hazard: number;
  fractured: boolean;
  /** Tool tier needed to break it; 0 when it does not exist. */
  hardness: number;
  /**
   * A natural block the smooth ground passes through, part rock and part air (the surface, or a cave wall). It has no
   * strength of its own: when the block under it breaks, it comes down too.
   */
  surface: boolean;
}

/** The 26 neighbour offsets, nearest first (6 faces, 12 edges, 8 corners), each group in a fixed order. */
export const NEIGHBOURS: readonly (readonly [number, number, number])[] = (() => {
  const out: [number, number, number][] = [];
  for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy || dz) out.push([dx, dy, dz]);
  const d2 = (o: readonly number[]) => o[0] * o[0] + o[1] * o[1] + o[2] * o[2];
  return out.sort((a, b) => d2(a) - d2(b));
})();

const FLUIDS = new Set([GAS, WATER, BRINE]);
/** Index of offset (dx, dy, dz) in a 3 × 3 × 3 block of samples, x fastest. */
const at = (dx: number, dy: number, dz: number) => (dz + 1) * 9 + (dy + 1) * 3 + (dx + 1);
const sol = new Float64Array(27);
const ring: NaturalSample[] = Array.from({ length: 27 }, newSample);

/**
 * True when natural ground is anywhere inside the cube, given the 27 natural solidities round it (x fastest, centre
 * at 13). Solidity inside the cube is trilinear between voxel centres, so its largest value is at one of 27 points:
 * the centre (the sample itself), the face centres (means of 2 samples), edge middles (4) and corners (8).
 */
export function cubeHasGround(s: ArrayLike<number>): boolean {
  return cubePoints(s, (v) => v > 0);
}

/** Whether any of the same 27 points of the cube is air: with ground too, the smooth surface passes through it. */
export function cubeHasAir(s: ArrayLike<number>): boolean {
  return cubePoints(s, (v) => v <= 0);
}

/** Whether `test` holds at any of the cube's 27 points (centre, face centres, edges, corners), averaged from the samples. */
function cubePoints(s: ArrayLike<number>, test: (v: number) => boolean): boolean {
  for (let pz = -1; pz <= 1; pz++)
    for (let py = -1; py <= 1; py++)
      for (let px = -1; px <= 1; px++) {
        let sum = 0, n = 0;
        for (let dz = Math.min(0, pz); dz <= Math.max(0, pz); dz++)
          for (let dy = Math.min(0, py); dy <= Math.max(0, py); dy++)
            for (let dx = Math.min(0, px); dx <= Math.max(0, px); dx++, n++) sum += s[at(dx, dy, dz)];
        if (test(sum / n)) return true;
      }
  return false;
}

/**
 * Index (0 to 26) of the sample that names a block's material: the centre when it is solid, else the nearest solid
 * neighbour in NEIGHBOURS order; −1 when none is solid.
 */
export function namingSample(solidity: (i: number) => number, material: (i: number) => number): number {
  if (solidity(13) > 0 && material(13)) return 13;
  for (const [dx, dy, dz] of NEIGHBOURS) {
    const i = at(dx, dy, dz);
    if (solidity(i) > 0 && material(i)) return i;
  }
  return -1;
}

const NONE: BlockInfo = { exists: false, placed: false, material: 0, ore: 0, share: 0, hazard: 0, fractured: false, hardness: 0, surface: false };

/** The natural block at (ix, iy, iz), whatever its state; null when its tiles are not loaded. */
export function naturalBlock(field: NaturalField, ix: number, iy: number, iz: number): BlockInfo | null {
  for (let dz = -1; dz <= 1; dz++)
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const i = at(dx, dy, dz);
        if (!field.natural(ix + dx + 0.5, iy + dy + 0.5, iz + dz + 0.5, ring[i])) return null;
        sol[i] = ring[i].solidity;
      }
  if (!cubeHasGround(sol)) return { ...NONE };
  const k = namingSample((i) => sol[i], (i) => ring[i].material);
  if (k < 0) return { ...NONE };
  const s = ring[k];
  let hazard = 0;
  for (const i of [13, at(-1, 0, 0), at(1, 0, 0), at(0, -1, 0), at(0, 1, 0), at(0, 0, -1), at(0, 0, 1)])
    if (FLUIDS.has(ring[i].cell)) {
      hazard = ring[i].cell;
      break;
    }
  return {
    exists: true, placed: false, material: s.material, ore: s.ore, share: s.share, hazard,
    fractured: (s.flags & FLAG_FRACTURED) !== 0, hardness: MATERIALS[s.material].hardness, surface: cubeHasAir(sol),
  };
}

/** The block at (ix, iy, iz) as it is now: broken blocks do not exist, placed ones are their material. Null when not loaded. */
export function blockInfo(field: NaturalField, blocks: BlockLookup, ix: number, iy: number, iz: number): BlockInfo | null {
  const st = blocks.state(ix, iy, iz);
  if (st === BROKEN) return { ...NONE };
  const m = placedMaterial(st);
  if (m) return { ...NONE, exists: true, placed: true, material: m, hardness: MATERIALS[m].hardness };
  return naturalBlock(field, ix, iy, iz);
}
