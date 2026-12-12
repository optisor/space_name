import { TUNING as T } from '../data/tuning';
import type { PlanetTypeId } from '../data/planetTypes';
import { resource } from '../data/resources';
import { AIR, REGOLITH } from '../geology/materials';
import type { VolumeGrid } from '../geology/model';
import { valueNoise3 } from '../world/noise';
import { tileOf } from '../geology/volume';
import type { PlanetData } from '../planetgen/generate';
import type { HeightField } from '../planetgen/heightField';
import { MATERIAL_WARP, materialWarp } from '../render/chunkGeometry';
import { srgbToLinear } from '../render/colour';
import { lookOf } from '../render/presets';
import { SurfaceSampler, type ColumnSource, type SurfaceSample } from '../render/surfaceSampler';
import { ChunkStreamer, type ChunkKind } from './chunks';
import { chunkKey, parseChunkKey, type BlockGrids } from './blocks';
import { isOpen, rotated, type CellLookup } from './detail';
import { blockInput, meshChunk, type GroundLook, type GroundSample, type MeshData } from './mesher';
import { CHUNK, CellBlock, MARGIN, fillChunkSamples, newChunkSamples, type ChunkSamples } from './solidity';

export interface VoxelVolume extends ColumnSource {
  isLoaded(t: number): boolean;
  load(tiles: number[]): Promise<void>;
  cell(ci: number, ck: number, j: number, out: Uint8Array): boolean;
}

/** Everything the voxel engine needs from a planet. */
export interface VoxelWorld {
  heights: HeightField;
  volume: VoxelVolume;
  seed: number;
  typeId: PlanetTypeId;
  /** Linear rgb of each commodity, by ore slot − 1. */
  glint: [number, number, number][];
}

export function voxelWorld(p: PlanetData): VoxelWorld {
  return {
    heights: p.heights, volume: p.volume, seed: p.meta.seed, typeId: p.meta.typeId,
    glint: p.meta.geology.commodities.map((id) => srgbToLinear(resource(id).color)),
  };
}

/**
 * Metres past a chunk that its samples and ground look read: the cell blend's reach with the margin samples (the same
 * pad as CellBlock.forChunk), then the ground look's material warp and one height node for its blur.
 */
const tilePad = (grid: VolumeGrid): number => Math.ceil(T.voxel.blendReach * grid.cell) + MARGIN + MATERIAL_WARP + T.planet.spacing;

/** Volume tiles a chunk's samples and ground look read. */
export function tilesForChunk(grid: VolumeGrid, cx: number, _cy: number, cz: number): number[] {
  const out = new Set<number>(), pad = tilePad(grid);
  const ci0 = Math.max(0, Math.floor((cx * CHUNK - pad) / grid.cell)), ci1 = Math.min(grid.nx - 1, Math.floor((cx * CHUNK + CHUNK + pad) / grid.cell));
  const ck0 = Math.max(0, Math.floor((cz * CHUNK - pad) / grid.cell)), ck1 = Math.min(grid.nz - 1, Math.floor((cz * CHUNK + CHUNK + pad) / grid.cell));
  for (let ck = ck0; ck <= ck1; ck++) for (let ci = ci0; ci <= ci1; ci++) out.add(tileOf(grid, ci, ck));
  return [...out];
}

const KERNEL = [1, 2, 1];
/** Rock look: the seed of its three warp axes. */
const ROCK_SEED = 9151;
const rp = new Float64Array(3);
const cellOut = new Uint8Array(3);
/** One axis of the rock look's warp, −amp to amp metres. */
const warpAxis = (u: number, v: number, w: number, seed: number, amp: number) =>
  ((2 / 3) * valueNoise3(u, v, w, seed) + (1 / 3) * valueNoise3(u * 2.1, v * 2.1, w * 2.1, seed + 1) - 0.5) * 2 * amp;
/** Sharpens a cell fraction, so a neighbour cell's look reaches only about 0.8 m past the (warped) shared face. */
const sharpen = (f: number) => {
  const t = Math.max(0, Math.min(1, (f - 0.3) / 0.4));
  return t * t * (3 - 2 * t);
};
/** The rock look tries the full warp, then half of it, then none, until it finds solid rock round the point. */
const WARP_TRIES = [1, 0.5, 0];
const NODE_CACHE = T.voxel.lookCache;

/** The ground look of one height node: its blurred materials and weights, and its regolith tint (linear rgb, stain). */
interface NodeLook {
  mats: number[];
  weights: number[];
  under: [number, number, number, number];
}

/**
 * The undug ground look as the height-grid tiles build it at full detail (chunkGeometry.buildChunkData, step 1): a
 * material per height node sampled at a warped point, blurred 1-2-1 over the node's neighbours, and the regolith tint
 * of the node; between nodes both are interpolated, as the tiles' triangles do. Each node's blurred look is kept, so a
 * ground point blends four cached nodes.
 */
export class GroundGrid implements GroundLook {
  private readonly sampler: SurfaceSampler;
  private readonly nodes = new Map<number, number>();
  private readonly looks = new Map<number, NodeLook>();
  private readonly colours = new Map<number, readonly [number, number, number]>();
  private readonly s: SurfaceSample = { material: 0, under: 0 };
  private readonly cells = new Map<number, number>();

  constructor(private readonly heights: HeightField, private readonly volume: ColumnSource & CellLookup, private readonly typeId: PlanetTypeId) {
    this.sampler = new SurfaceSampler(volume);
  }

  /**
   * Material of rock cell (ci, ck, j), else 0 (open, fluid, outside the grid or not loaded). Resolved the way
   * naturalSample resolves it: a cell labelled air (its centre is above its column's ground, though ground may rise
   * inside it) takes the cell below, up to two cells, else regolith. Only resolved materials are cached; a cell that is
   * not loaded is not, so it is read again once it is.
   */
  private rockCell(ci: number, ck: number, j0: number): number {
    const g = this.volume.grid;
    if (ci < 0 || ck < 0 || j0 < 0 || ci >= g.nx || ck >= g.nz || j0 >= g.ny) return 0;
    const key = (ck * g.nx + ci) * g.ny + j0;
    let m = this.cells.get(key);
    if (m === undefined) {
      let j = j0;
      if (!this.volume.cell(ci, ck, j, cellOut)) return 0;
      for (let n = 0; cellOut[0] === AIR && n < 2 && j + 1 < g.ny; n++) if (!this.volume.cell(ci, ck, ++j, cellOut)) return 0;
      const c = cellOut[0] === AIR ? REGOLITH : cellOut[0];
      m = isOpen(c) ? 0 : c;
      if (this.cells.size > NODE_CACHE) this.cells.clear();
      this.cells.set(key, m);
    }
    return m;
  }

  /**
   * The rock look at a point: the materials of the eight cells whose centres surround a warped point, weighted
   * trilinearly with sharpened fractions, so the look changes smoothly with position (no step between neighbouring
   * vertices), two cells meet, evenly mixed, on their shared face bent by the warp, and a cell's look reaches only
   * about rockWarp + 0.8 m past its face: the look never shows rock that is not near. Open cells weigh nothing. Every solid point of the surface
   * finds rock: if the eight cells round the warped point are all open, the warp is halved, then dropped, and the cells
   * round the point itself include the solid cell it sits in.
   */
  rock(x: number, y: number, z: number, out: GroundSample): boolean {
    // Warp in 3D, in the rotated domain, so vertical boundaries are no more straight than horizontal ones.
    const sc = T.voxel.rockWarpScale, amp = T.voxel.rockWarp;
    rotated(x * sc, y * sc, z * sc, rp);
    const wx = warpAxis(rp[0], rp[1], rp[2], ROCK_SEED, amp);
    const wy = warpAxis(rp[0], rp[1], rp[2], ROCK_SEED + 31, amp);
    const wz = warpAxis(rp[0], rp[1], rp[2], ROCK_SEED + 62, amp);
    for (const k of WARP_TRIES) if (this.blend(x + k * wx, y + k * wy, z + k * wz, out)) return true;
    return false;
  }

  private blend(qx: number, qy: number, qz: number, out: GroundSample): boolean {
    out.mats.length = out.weights.length = 0;
    const g = this.volume.grid;
    // Cell (ci, ck, j) has its centre at ((ci + 0.5)·cell, yTop − (j + 0.5)·cell, (ck + 0.5)·cell).
    const u = qx / g.cell - 0.5, v = (g.yTop - qy) / g.cell - 0.5, w = qz / g.cell - 0.5;
    const i0 = Math.floor(u), j0 = Math.floor(v), k0 = Math.floor(w), fu = sharpen(u - i0), fv = sharpen(v - j0), fw = sharpen(w - k0);
    let total = 0;
    for (let c = 0; c < 8; c++) {
      const a = c & 1, b = (c >> 1) & 1, d = (c >> 2) & 1;
      const wt = (a ? fu : 1 - fu) * (b ? fv : 1 - fv) * (d ? fw : 1 - fw);
      if (wt <= 0) continue;
      const m = this.rockCell(i0 + a, k0 + d, j0 + b);
      if (!m) continue;
      total += wt;
      const at = out.mats.indexOf(m);
      if (at >= 0) out.weights[at] += wt;
      else {
        out.mats.push(m);
        out.weights.push(wt);
      }
    }
    if (total <= 0) return false;
    for (let i = 0; i < out.weights.length; i++) out.weights[i] /= total;
    return true;
  }

  height(x: number, z: number): number {
    return this.heights.height(x, z);
  }

  colour(m: number): readonly [number, number, number] {
    let c = this.colours.get(m);
    if (!c) this.colours.set(m, (c = srgbToLinear(lookOf(m, this.typeId).color)));
    return c;
  }

  private static key(i: number, k: number): number {
    return (k + 1) * 65536 + i + 1;
  }

  /** Material (low 16 bits) and under material (high bits) of height node (i, k). */
  private node(i: number, k: number): number {
    const key = GroundGrid.key(i, k);
    let v = this.nodes.get(key);
    if (v === undefined) {
      const h = this.heights, gx = i * h.spacing, gz = k * h.spacing;
      const wx = Math.max(0, Math.min(h.size, gx + materialWarp(gx, gz, 0)));
      const wz = Math.max(0, Math.min(h.size, gz + materialWarp(gx, gz, 1)));
      this.sampler.sample(wx, h.height(wx, wz), wz, this.s);
      v = this.s.material + this.s.under * 65536;
      if (this.nodes.size > NODE_CACHE) this.nodes.clear();
      this.nodes.set(key, v);
    }
    return v;
  }

  /** The blurred look of height node (i, k). */
  private look(i: number, k: number): NodeLook {
    const key = GroundGrid.key(i, k);
    let l = this.looks.get(key);
    if (!l) {
      const mats: number[] = [], weights: number[] = [];
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const m = this.node(i + a, k + b) % 65536, wt = (KERNEL[a + 1] * KERNEL[b + 1]) / 16;
          const at = mats.indexOf(m);
          if (at >= 0) weights[at] += wt;
          else {
            mats.push(m);
            weights.push(wt);
          }
        }
      const under = Math.floor(this.node(i, k) / 65536), rgb = this.colour(under);
      l = { mats, weights, under: [rgb[0], rgb[1], rgb[2], lookOf(under, this.typeId).stain] };
      if (this.looks.size > NODE_CACHE) this.looks.clear();
      this.looks.set(key, l);
    }
    return l;
  }

  at(x: number, z: number, out: GroundSample): void {
    out.mats.length = out.weights.length = 0;
    out.under[0] = out.under[1] = out.under[2] = out.under[3] = 0;
    const sp = this.heights.spacing, u = x / sp, w = z / sp;
    const i0 = Math.floor(u), k0 = Math.floor(w), fu = u - i0, fw = w - k0;
    for (let c = 0; c < 4; c++) {
      const di = c & 1, dk = c >> 1;
      const wn = (di ? fu : 1 - fu) * (dk ? fw : 1 - fw);
      if (wn === 0) continue;
      const l = this.look(i0 + di, k0 + dk);
      for (let n = 0; n < l.mats.length; n++) {
        const m = l.mats[n], wt = wn * l.weights[n];
        const at = out.mats.indexOf(m);
        if (at >= 0) out.weights[at] += wt;
        else {
          out.mats.push(m);
          out.weights.push(wt);
        }
      }
      out.under[0] += wn * l.under[0];
      out.under[1] += wn * l.under[1];
      out.under[2] += wn * l.under[2];
      out.under[3] += wn * l.under[3];
    }
  }
}

export interface BuiltMesh {
  key: string;
  mesh: MeshData | null;
  /** Milliseconds spent meshing, sampling excluded. */
  ms: number;
  /** True when the chunk was dropped before its mesh arrived; the caller ignores such a result. */
  dropped?: boolean;
}

/** Builds carvable chunk meshes; keeps the natural samples of recent chunks so a re-mesh after a carve is fast. */
export class ChunkBuilder {
  readonly streamer: ChunkStreamer;
  private readonly ground: GroundGrid;
  private readonly cache = new Map<string, ChunkSamples>();

  constructor(private readonly world: VoxelWorld, private readonly blocks: BlockGrids) {
    this.streamer = new ChunkStreamer(world.heights, world.volume.grid.yBottom);
    this.ground = new GroundGrid(world.heights, world.volume, world.typeId);
  }

  /**
   * Loads the tiles the chunk needs, then meshes it. All of them are loaded, not only the missing ones, so the reader
   * counts them as just used and loading one cannot push out another this chunk needs.
   */
  async build(key: string): Promise<BuiltMesh> {
    const [cx, cy, cz] = parseChunkKey(key);
    if (this.kind(cx, cy, cz) !== 'air') await this.world.volume.load(tilesForChunk(this.world.volume.grid, cx, cy, cz));
    const r = this.mesh(key);
    if (!r) throw new Error(`Chunk ${key}: its tiles did not load`);
    return r;
  }

  /**
   * Meshes the chunk now; undefined when a tile it needs is not loaded. That is checked even when its samples are
   * cached, as a broken block can bring untouched ground into view whose look reads those tiles.
   */
  mesh(key: string): BuiltMesh | undefined {
    const [cx, cy, cz] = parseChunkKey(key);
    const kind = this.kind(cx, cy, cz);
    if (kind === 'air') return { key, mesh: null, ms: 0 };
    const changed = blockInput(this.blocks, cx, cy, cz);
    // Above the surface span only blocks are drawn: with none in reach there is nothing.
    if (!changed.any && this.streamer.kind(cx, cy, cz) === 'air') return { key, mesh: null, ms: 0 };
    const v = this.world.volume;
    for (const t of tilesForChunk(v.grid, cx, cy, cz)) if (!v.isLoaded(t)) return undefined;
    let samples = this.cache.get(key);
    if (samples) {
      this.cache.delete(key);
      this.cache.set(key, samples);
    } else {
      const w = this.world;
      const block = CellBlock.forChunk(w.volume, cx, cy, cz);
      if (!block) return undefined;
      if (kind === 'under' && !changed.any && !block.hasOpen()) return { key, mesh: null, ms: 0 };
      samples = newChunkSamples();
      if (!fillChunkSamples(w.heights, w.volume, w.seed, cx, cy, cz, samples, block)) return undefined;
      this.cache.set(key, samples);
      if (this.cache.size > T.voxel.sampleCache) this.cache.delete(this.cache.keys().next().value!);
    }
    // performance.now is a global in Node, workers and pages alike, so it is not one of the browser APIs kept out of src/voxel.
    const t0 = performance.now();
    const mesh = meshChunk({ cx, cy, cz, samples, blocks: changed, ground: this.ground, glint: this.world.glint });
    return { key, mesh, ms: performance.now() - t0 };
  }

  /**
   * The streamer's kind, except that a chunk above its column's surface span counts as surface while it or a
   * neighbour has a block grid: its mesh may draw placed blocks, or the top face of a block in the row below.
   */
  private kind(cx: number, cy: number, cz: number): ChunkKind {
    const kind = this.streamer.kind(cx, cy, cz), s = this.streamer.span(cx, cz);
    if (kind !== 'air' || !s || cy <= s.hi) return kind;
    for (let dz = -1; dz <= 1; dz++)
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.blocks.has(chunkKey(cx + dx, cy + dy, cz + dz))) return 'surface';
    return 'air';
  }

  drop(key: string): void {
    this.cache.delete(key);
  }

  cached(): number {
    return this.cache.size;
  }
}
