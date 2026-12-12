import { TUNING as T } from '../data/tuning';
import { BRINE, GAS, MATERIALS, WATER, oreGrade, oreSlot } from '../geology/materials';
import { BROKEN, PLACED, UNTOUCHED, chunkKey, meshesUsing, placedState, type BlockGrids } from './blocks';
import { blockInfo, naturalBlock, type BlockInfo, type NaturalField } from './blockInfo';
import { breakTime } from './breaking';
import { CHUNK, type Vec3 } from './solidity';

export type ToolId = 'laser' | 'charge' | 'borer' | 'vehicle';

/** A block, by its low corner in planet coordinates (whole metres). */
export interface BlockPos {
  x: number;
  y: number;
  z: number;
}

export const blockKey = (p: BlockPos): string => `${p.x},${p.y},${p.z}`;

/**
 * Charge: every block whose centre is within the sphere `size` blocks across (blockDig.chargeMin to chargeMax),
 * centred on the centre of block `at`. Sorted top down, then by z and x.
 */
export function chargeBlocks(at: BlockPos, size: number): BlockPos[] {
  const d = Math.max(T.blockDig.chargeMin, Math.min(T.blockDig.chargeMax, Math.round(size)));
  const r = d / 2, n = Math.ceil(r), out: BlockPos[] = [];
  for (let dy = n; dy >= -n; dy--)
    for (let dz = -n; dz <= n; dz++)
      for (let dx = -n; dx <= n; dx++) if (dx * dx + dy * dy + dz * dz <= r * r + 1e-9) out.push({ x: at.x + dx, y: at.y + dy, z: at.z + dz });
  return out;
}

/** Borer: the borerSize × borerSize layer of blocks at height y, centred on column (x, z). */
export function borerLayer(x: number, z: number, y: number): BlockPos[] {
  const s = T.blockDig.borerSize, lo = -Math.floor((s - 1) / 2), out: BlockPos[] = [];
  for (let dz = lo; dz < lo + s; dz++) for (let dx = lo; dx < lo + s; dx++) out.push({ x: x + dx, y, z: z + dz });
  return out;
}

/**
 * Vehicle: slice `n` (1 = the blocks just ahead) of the tunnel vehicleSize blocks wide and tall in front of the eye.
 * The tunnel runs along the horizontal axis the view points along most; the eye sits in the third block from the
 * tunnel's floor, and in the middle of its width (the block left of centre for an even width).
 */
export function vehicleSlice(eye: Vec3, dir: Vec3, n: number): BlockPos[] {
  const s = T.blockDig.vehicleSize, alongX = Math.abs(dir.x) >= Math.abs(dir.z);
  const sign = (alongX ? dir.x : dir.z) >= 0 ? 1 : -1;
  const a = (alongX ? Math.floor(eye.x) : Math.floor(eye.z)) + sign * n;
  const side0 = (alongX ? Math.floor(eye.z) : Math.floor(eye.x)) - Math.floor((s - 1) / 2);
  const y0 = Math.floor(eye.y) - 2;
  const out: BlockPos[] = [];
  for (let dy = s - 1; dy >= 0; dy--)
    for (let w = 0; w < s; w++) out.push(alongX ? { x: a, y: y0 + dy, z: side0 + w } : { x: side0 + w, y: y0 + dy, z: a });
  return out;
}

/**
 * Seconds a pattern takes: the break time of its hardest existing block. Null when a block's tiles are not loaded;
 * Infinity when a block is too hard for the tier, unless `skipHard`, when such blocks are left out; 0 when nothing in
 * it exists.
 */
export function patternTime(infos: (BlockInfo | null)[], tier: number, skipHard = false): number | null {
  let t = 0;
  for (const b of infos) {
    if (!b) return null;
    if (!b.exists) continue;
    const s = breakTime(b.hardness, tier, b.fractured);
    if (!Number.isFinite(s) && skipHard) continue;
    t = Math.max(t, s);
  }
  return t;
}

/** What a break removed (block-digging design, section 5). */
export interface DigReport {
  tool: ToolId;
  tier: number;
  /** Blocks broken (cubic metres) per true material id. */
  removed: Record<number, number>;
  /** Tonnes of ore removed per commodity, by ore slot − 1. */
  ore: number[];
  gas: boolean;
  water: boolean;
  brine: boolean;
  fractured: boolean;
  /** Blocks left standing because they are harder than the tier. Merged reports sum it. */
  blocked: number;
  /** The hardest material left standing; 0 for none. */
  hardest: number;
  /** Chunks whose block grids changed. */
  changed: string[];
  /** Chunks whose meshes read a changed block. */
  remesh: string[];
  /** A block's tiles were not loaded, so it was skipped. */
  incomplete: boolean;
}

export const newReport = (tool: ToolId, tier: number, commodities: number): DigReport => ({
  tool, tier, removed: {}, ore: new Array<number>(commodities).fill(0),
  gas: false, water: false, brine: false, fractured: false, blocked: 0, hardest: 0, changed: [], remesh: [], incomplete: false,
});

/** A broken block, for its drops. */
export interface BrokenBlock extends BlockPos {
  material: number;
  /** Ore byte (natural blocks only). */
  ore: number;
  /** Tonnes of ore it held. */
  tonnes: number;
  /** False when a charge blast lost its drops. */
  drops: boolean;
}

export interface BreakResult {
  report: DigReport;
  broken: BrokenBlock[];
}

/** Tonnes of ore in a natural block: its grade and fine-detail share, the cell's tonnes spread over its blocks. */
export const blockTonnes = (b: BlockInfo): number =>
  b.ore && !b.placed ? (oreGrade(b.ore) * b.share * T.geology.tonnesPerGrade) / T.geology.cell ** 3 : 0;

/** Whether a charge blast keeps a block's drops: a hash of its position against chargeDropShare, so it is deterministic. */
export function chargeKeeps(x: number, y: number, z: number): boolean {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(z | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296 >= T.blockDig.chargeDropShare;
}

const hardnessOf = (m: number) => (m ? MATERIALS[m].hardness : 0);

/**
 * Breaks the named blocks: each that exists and that the tier can cut becomes broken (a placed block with no natural
 * ground in its cube becomes untouched again). Blocks below the underground's floor are left alone.
 */
export function breakBlocks(
  tool: ToolId, tier: number, at: BlockPos[], field: NaturalField, grids: BlockGrids, commodities: number,
): BreakResult {
  const r = newReport(tool, tier, commodities), broken: BrokenBlock[] = [];
  const changed = new Set<string>(), remesh = new Set<string>();
  const floor = field.cells.grid.yBottom;
  for (const p of at) {
    if (p.y < floor) continue;
    const b = blockInfo(field, grids, p.x, p.y, p.z);
    if (!b) {
      r.incomplete = true;
      continue;
    }
    if (!b.exists) continue;
    if (b.hardness > tier) {
      r.blocked++;
      if (b.hardness > hardnessOf(r.hardest)) r.hardest = b.material;
      continue;
    }
    let next = BROKEN;
    if (b.placed) {
      const n = naturalBlock(field, p.x, p.y, p.z);
      if (!n) {
        r.incomplete = true;
        continue;
      }
      if (!n.exists) next = UNTOUCHED;
    }
    grids.set(p.x, p.y, p.z, next);
    changed.add(chunkKey(Math.floor(p.x / CHUNK), Math.floor(p.y / CHUNK), Math.floor(p.z / CHUNK)));
    meshesUsing(p.x, p.y, p.z, remesh);
    r.removed[b.material] = (r.removed[b.material] ?? 0) + 1;
    const tonnes = blockTonnes(b), slot = oreSlot(b.ore);
    if (tonnes > 0 && slot >= 1 && slot <= commodities) r.ore[slot - 1] += tonnes;
    if (b.hazard === GAS) r.gas = true;
    else if (b.hazard === WATER) r.water = true;
    else if (b.hazard === BRINE) r.brine = true;
    if (b.fractured) r.fractured = true;
    broken.push({ ...p, material: b.material, ore: b.placed ? 0 : b.ore, tonnes, drops: tool !== 'charge' || chargeKeeps(p.x, p.y, p.z) });
  }
  r.changed = [...changed].sort();
  r.remesh = [...remesh].sort();
  return { report: r, broken };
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

export type PlaceResult =
  | { ok: true; changed: string[]; remesh: string[] }
  | { ok: false; reason: 'empty' | 'occupied' | 'camera' | 'loading' };

/**
 * Places one block of `material` at `p` (block-digging design, section 6): only into air (a broken block, or a cube with
 * no natural ground in it), only when the stock has one (`have`), and not over the sphere cameraRadius round the eye.
 */
export function placeBlock(field: NaturalField, grids: BlockGrids, p: BlockPos, material: number, eye: Vec3, have: boolean): PlaceResult {
  if (!have) return { ok: false, reason: 'empty' };
  const st = grids.state(p.x, p.y, p.z);
  if (st >= PLACED) return { ok: false, reason: 'occupied' };
  if (st !== BROKEN) {
    const n = naturalBlock(field, p.x, p.y, p.z);
    if (!n) return { ok: false, reason: 'loading' };
    if (n.exists) return { ok: false, reason: 'occupied' };
  }
  const near = (v: number, lo: number) => Math.max(lo, Math.min(lo + 1, v));
  const d = Math.hypot(eye.x - near(eye.x, p.x), eye.y - near(eye.y, p.y), eye.z - near(eye.z, p.z));
  if (d < T.blockDig.cameraRadius) return { ok: false, reason: 'camera' };
  grids.set(p.x, p.y, p.z, placedState(material));
  const remesh = new Set<string>();
  meshesUsing(p.x, p.y, p.z, remesh);
  return { ok: true, changed: [chunkKey(Math.floor(p.x / CHUNK), Math.floor(p.y / CHUNK), Math.floor(p.z / CHUNK))], remesh: [...remesh].sort() };
}
