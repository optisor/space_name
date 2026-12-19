import { TUNING as T } from '../data/tuning';
import { AIR, FLAG_FRACTURED, REGOLITH, oreGrade } from '../geology/materials';
import type { VolumeGrid } from '../geology/model';
import type { HeightField } from '../planetgen/heightField';
import { BROKEN, NO_BLOCKS, PLACED, type BlockLookup } from './blocks';
import { blendCells, isOpen, oreShare, roughness, wallWave, type CellLookup } from './detail';

/** Side of a carvable chunk in 1 m voxels. */
export const CHUNK = T.voxel.chunk;
/** Samples of margin past a chunk's own on each side: the mesher builds a ring of triangles past its own, for cut faces. */
export const MARGIN = 2;
/** Samples per axis of a chunk: local −MARGIN to CHUNK + MARGIN − 1. */
export const N = CHUNK + 2 * MARGIN;
/** Index of local sample (lx, ly, lz), each −MARGIN to CHUNK + MARGIN − 1, with x fastest. */
export const sampleIndex = (lx: number, ly: number, lz: number): number => ((lz + MARGIN) * N + (ly + MARGIN)) * N + (lx + MARGIN);

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface NaturalSample {
  /** −1 open to +1 solid, before digging. */
  solidity: number;
  /** The true material of a sample in a solid cell; 0 in an open cell or in the air. */
  material: number;
  /** Material byte of the sample's own 4 m cell (air below the surface filled from the cell under it), fluids included. */
  cell: number;
  /** Ore byte of its cell (solid cells only). */
  ore: number;
  /** How much of this voxel carries the cell's ore, 0 to 1. */
  share: number;
  /** Flags byte of its cell. */
  flags: number;
}

export const newSample = (): NaturalSample => ({ solidity: -1, material: 0, cell: 0, ore: 0, share: 0, flags: 0 });

const own = new Uint8Array(3);
const near = { open: 0 };
// Numeric method, not behaviour: the voxels a SolidityField remembers (a power of two).
const MEMO = 8192;

/** max(a, b), rounded over a band k wide so the crease where one takes over from the other does not show. */
function smoothMax(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + (h * h * k) / 4;
}

/**
 * Natural solidity and material at a point (digging-engine design, section 4). Above the surface height is air. Below
 * it, open cells are open; solid cells are solid except within a blend of nearby open cells, where the wall is rounded
 * and roughened into the rock. So the material of a solid sample is always its own cell's: detail adds texture and
 * never moves material between cells. Returns false when a tile it needs is not loaded.
 */
export function naturalSample(heights: HeightField, cells: CellLookup, seed: number, x: number, y: number, z: number, out: NaturalSample): boolean {
  out.solidity = -1;
  out.material = out.cell = out.ore = out.flags = 0;
  out.share = 0;
  const surf = Math.max(-1, Math.min(1, (heights.height(x, z) - y) / T.voxel.surfaceRamp));
  if (surf <= -1) return true;
  const g = cells.grid;
  const ci = Math.floor(x / g.cell), ck = Math.floor(z / g.cell);
  let j = Math.min(g.ny - 1, Math.floor((g.yTop - y) / g.cell));
  if (!cells.cell(ci, ck, j, own)) return false;
  // A cell is air when its centre is above its column's ground, so ground that rises inside it takes the cell below.
  for (let n = 0; own[0] === AIR && n < 2 && j + 1 < g.ny; n++) if (!cells.cell(ci, ck, ++j, own)) return false;
  const m = own[0] === AIR ? REGOLITH : own[0];
  out.cell = m;
  out.flags = own[2];
  if (isOpen(m)) return true;
  const b = blendCells(cells, x, y, z, near);
  if (Number.isNaN(b)) return false;
  let s = 1;
  if (b < 1) {
    const r = roughness(x, y, z, seed, (own[2] & FLAG_FRACTURED) !== 0);
    const wave = wallWave(x, y, z, seed);
    s = b + (r - T.voxel.wallBias - wave) * Math.min(1, 1 - b);
    // A solid cell keeps a rough core: open space eats at most wallMaxEat into it, so detail never empties a solid cell.
    // The limit follows the slow wave down to wallMinEat, so walls the core holds still bulge and hollow, not flat.
    const k = Math.max(0, Math.min(1, (wave / T.voxel.wallWave - 0.35) / 0.3));
    const eat = T.voxel.wallMinEat + (T.voxel.wallMaxEat - T.voxel.wallMinEat) * k;
    const core = (near.open - eat + T.voxel.coreRough * r) / T.voxel.coreRamp;
    s = Math.min(1, smoothMax(s, Math.min(1, core), 0.2));
  }
  out.solidity = Math.max(-1, Math.min(surf, s));
  out.material = m;
  out.ore = own[1];
  out.share = own[1] ? oreShare(x, y, z, seed, oreGrade(own[1])) : 0;
  return true;
}

/**
 * Solidity with blocks (block-digging design, section 3): inside a placed block solid, inside a broken block air,
 * elsewhere the natural solidity, interpolated between voxel centres the way the mesh does. It is the collision query.
 */
export class SolidityField {
  private readonly s = newSample();
  /**
   * Voxels read before, remembered (natural ground never changes; blocks are looked at before it): a point blends the
   * eight voxels round it, each blending 27 cells, and nearby points (a ground scan's) share them. Keyed by voxel, one
   * per slot; a voxel whose tiles are not loaded is not kept.
   */
  private readonly mx = new Int32Array(MEMO);
  private readonly my = new Int32Array(MEMO);
  private readonly mz = new Int32Array(MEMO);
  private readonly mv = new Float64Array(MEMO);
  private readonly mk = new Uint8Array(MEMO);

  constructor(readonly heights: HeightField, readonly cells: CellLookup, readonly seed: number, readonly blocks: BlockLookup = NO_BLOCKS) {}

  natural(x: number, y: number, z: number, out: NaturalSample): boolean {
    return naturalSample(this.heights, this.cells, this.seed, x, y, z, out);
  }

  /** Natural solidity of voxel (ix, iy, iz) at its centre; NaN when its tiles are not loaded. */
  voxel(ix: number, iy: number, iz: number): number {
    const i = (Math.imul(ix, 73856093) ^ Math.imul(iy, 19349663) ^ Math.imul(iz, 83492791)) & (MEMO - 1);
    if (this.mk[i] === 1 && this.mx[i] === ix && this.my[i] === iy && this.mz[i] === iz) return this.mv[i];
    if (!this.natural(ix + 0.5, iy + 0.5, iz + 0.5, this.s)) return NaN;
    this.mx[i] = ix;
    this.my[i] = iy;
    this.mz[i] = iz;
    this.mv[i] = this.s.solidity;
    this.mk[i] = 1;
    return this.s.solidity;
  }

  /** Solidity at any point: +1 in a placed block, −1 in a broken one, else naturalAt. NaN when not loaded. */
  solidity(x: number, y: number, z: number): number {
    const st = this.blocks.state(Math.floor(x), Math.floor(y), Math.floor(z));
    if (st >= PLACED) return 1;
    if (st === BROKEN) return -1;
    return this.naturalAt(x, y, z);
  }

  /** Natural solidity at any point: trilinear between the eight voxel centres around it, as the mesh sees it. NaN when not loaded. */
  naturalAt(x: number, y: number, z: number): number {
    const u = x - 0.5, v = y - 0.5, w = z - 0.5;
    const i = Math.floor(u), j = Math.floor(v), k = Math.floor(w);
    const fx = u - i, fy = v - j, fz = w - k;
    let sum = 0;
    for (let c = 0; c < 8; c++) {
      const a = c & 1, b = (c >> 1) & 1, d = (c >> 2) & 1;
      const wgt = (a ? fx : 1 - fx) * (b ? fy : 1 - fy) * (d ? fz : 1 - fz);
      if (wgt === 0) continue;
      const s = this.voxel(i + a, j + b, k + d);
      if (Number.isNaN(s)) return NaN;
      sum += wgt * s;
    }
    return sum;
  }
}

/** The cells around one chunk, read once, so a chunk's samples do not walk column runs. Gives the same answers as its source. */
export class CellBlock implements CellLookup {
  private readonly data: Uint8Array;

  private constructor(private readonly src: CellLookup, readonly ci0: number, readonly ck0: number, readonly j0: number, readonly w: number, readonly d: number) {
    this.data = new Uint8Array(w * w * d * 3);
  }

  get grid(): VolumeGrid {
    return this.src.grid;
  }

  /** The block for chunk (cx, cy, cz): the blend reaches blendReach cells (6 m) past each sample, and air below the surface 2 cells down. Null when a tile is missing. */
  static forChunk(src: CellLookup, cx: number, cy: number, cz: number): CellBlock | null {
    // Metres past the chunk's voxels: the blend's reach, plus the margin samples on each side.
    const g = src.grid, pad = Math.ceil(T.voxel.blendReach * g.cell) + MARGIN;
    const ci0 = Math.floor((cx * CHUNK - pad) / g.cell), ci1 = Math.floor((cx * CHUNK + CHUNK + pad) / g.cell);
    const ck0 = Math.floor((cz * CHUNK - pad) / g.cell);
    const j0 = Math.floor((g.yTop - (cy * CHUNK + CHUNK + pad)) / g.cell);
    const j1 = Math.floor((g.yTop - (cy * CHUNK - pad)) / g.cell) + 2;
    const b = new CellBlock(src, ci0, ck0, j0, ci1 - ci0 + 1, j1 - j0 + 1);
    return b.fill() ? b : null;
  }

  private fill(): boolean {
    const one = new Uint8Array(3);
    for (let dk = 0; dk < this.w; dk++)
      for (let di = 0; di < this.w; di++)
        for (let dj = 0; dj < this.d; dj++) {
          if (!this.src.cell(this.ci0 + di, this.ck0 + dk, this.j0 + dj, one)) return false;
          this.data.set(one, ((dk * this.w + di) * this.d + dj) * 3);
        }
    return true;
  }

  /** True when any cell of the block is open (cave, water, brine or gas). */
  hasOpen(): boolean {
    for (let o = 0; o < this.data.length; o += 3) if (isOpen(this.data[o])) return true;
    return false;
  }

  cell(ci: number, ck: number, j: number, out: Uint8Array): boolean {
    const di = ci - this.ci0, dk = ck - this.ck0, dj = j - this.j0;
    if (di < 0 || dk < 0 || dj < 0 || di >= this.w || dk >= this.w || dj >= this.d) return this.src.cell(ci, ck, j, out);
    const o = ((dk * this.w + di) * this.d + dj) * 3;
    out[0] = this.data[o];
    out[1] = this.data[o + 1];
    out[2] = this.data[o + 2];
    return true;
  }
}

/** Natural samples of one chunk, N³ each, in sampleIndex order. */
export interface ChunkSamples {
  natural: Float32Array;
  material: Uint8Array;
  cell: Uint8Array;
  ore: Uint8Array;
  /** Ore share, 0 to 255. */
  share: Uint8Array;
}

export const newChunkSamples = (): ChunkSamples => {
  const n = N ** 3;
  return { natural: new Float32Array(n), material: new Uint8Array(n), cell: new Uint8Array(n), ore: new Uint8Array(n), share: new Uint8Array(n) };
};

/** Natural samples of chunk (cx, cy, cz) at its voxel centres, local −MARGIN to CHUNK + MARGIN − 1. False when a tile is not loaded. */
export function fillChunkSamples(
  heights: HeightField, cells: CellLookup, seed: number, cx: number, cy: number, cz: number, out: ChunkSamples, block?: CellBlock,
): boolean {
  const b = block ?? CellBlock.forChunk(cells, cx, cy, cz);
  if (!b) return false;
  const s = newSample();
  const x0 = cx * CHUNK + 0.5, y0 = cy * CHUNK + 0.5, z0 = cz * CHUNK + 0.5;
  let i = 0;
  for (let lz = -MARGIN; lz < CHUNK + MARGIN; lz++)
    for (let ly = -MARGIN; ly < CHUNK + MARGIN; ly++)
      for (let lx = -MARGIN; lx < CHUNK + MARGIN; lx++, i++) {
        if (!naturalSample(heights, b, seed, x0 + lx, y0 + ly, z0 + lz, s)) return false;
        out.natural[i] = s.solidity;
        out.material[i] = s.material;
        out.cell[i] = s.cell;
        out.ore[i] = s.ore;
        out.share[i] = Math.round(s.share * 255);
      }
  return true;
}

/**
 * The first solid point along a ray from o in unit direction d, within maxDist: probes every `step` metres, then
 * bisects. Null when nothing is hit or the ray reaches ground whose tiles are not loaded.
 */
export function raycastSolid(
  field: { solidity(x: number, y: number, z: number): number }, o: Vec3, d: Vec3, maxDist: number, step: number = T.voxel.raymarchStep,
): (Vec3 & { dist: number }) | null {
  const at = (t: number) => field.solidity(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t);
  const first = at(0);
  if (Number.isNaN(first)) return null;
  if (first > 0) return { x: o.x, y: o.y, z: o.z, dist: 0 };
  let lo = 0;
  for (let t = step; t <= maxDist + 1e-9; t += step) {
    const s = at(t);
    if (Number.isNaN(s)) return null;
    if (s > 0) {
      let a = lo, b = t;
      for (let k = 0; k < 12; k++) {
        const m = (a + b) / 2;
        if (at(m) > 0) b = m;
        else a = m;
      }
      return { x: o.x + d.x * b, y: o.y + d.y * b, z: o.z + d.z * b, dist: b };
    }
    lo = t;
  }
  return null;
}
