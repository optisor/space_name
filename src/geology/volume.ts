import { TUNING as T } from '../data/tuning';
import type { HeightField } from '../planetgen/heightField';
import type { LandingArea } from '../planetgen/landing';
import { fillColumn, newCellInfo, newColumn } from './column';
import { BRINE, GAS, VOID, WATER, oreGrade, oreSlot } from './materials';
import type { GeologyMeta, VolumeGrid } from './model';

export interface VolumeStats {
  /** Ore tonnes per commodity slot − 1. */
  oreTonnes: number[];
  /** Deepest ore below the surface, m. */
  deepestOre: number;
  caveVolume: number;
  gasVolume: number;
  waterVolume: number;
  /** Ore tonnes within TUNING.planet.nearbyRadius of each landing area, per commodity slot − 1. */
  nearby: Record<string, number[]>;
}

export const tileCount = (g: VolumeGrid) => g.tilesX * g.tilesZ;
export const tileOf = (g: VolumeGrid, ci: number, ck: number) => Math.floor(ck / g.tile) * g.tilesX + Math.floor(ci / g.tile);

export function tileRect(g: VolumeGrid, t: number): { ci0: number; ck0: number; w: number; h: number } {
  const ci0 = (t % g.tilesX) * g.tile, ck0 = Math.floor(t / g.tilesX) * g.tile;
  return { ci0, ck0, w: Math.min(g.tile, g.nx - ci0), h: Math.min(g.tile, g.nz - ck0) };
}

/** A growable little-endian byte buffer. */
export class ByteWriter {
  private buf = new Uint8Array(1 << 16);
  length = 0;

  private ensure(n: number): void {
    if (this.length + n <= this.buf.length) return;
    let size = this.buf.length * 2;
    while (size < this.length + n) size *= 2;
    const next = new Uint8Array(size);
    next.set(this.buf.subarray(0, this.length));
    this.buf = next;
  }

  u8(v: number): void {
    this.ensure(1);
    this.buf[this.length++] = v;
  }

  u16(v: number): void {
    this.ensure(2);
    this.buf[this.length++] = v & 255;
    this.buf[this.length++] = (v >> 8) & 255;
  }

  setU16(at: number, v: number): void {
    this.buf[at] = v & 255;
    this.buf[at + 1] = (v >> 8) & 255;
  }

  bytes(): Uint8Array {
    return this.buf.slice(0, this.length);
  }
}

/** Appends a column as a u16 run count and 4-byte runs (material, ore, flags, length 1 to 255). */
export function encodeColumn(cells: Uint8Array, ny: number, w: ByteWriter): void {
  const at = w.length;
  w.u16(0);
  let runs = 0;
  for (let j = 0; j < ny; ) {
    const m = cells[j * 3], o = cells[j * 3 + 1], f = cells[j * 3 + 2];
    let n = 1;
    while (j + n < ny && n < 255 && cells[(j + n) * 3] === m && cells[(j + n) * 3 + 1] === o && cells[(j + n) * 3 + 2] === f) n++;
    w.u8(m);
    w.u8(o);
    w.u8(f);
    w.u8(n);
    runs++;
    j += n;
  }
  w.setU16(at, runs);
}

/** Expands the column starting at `offset` into `out` (ny × 3 bytes). Returns the offset just past it. */
export function decodeColumn(bytes: Uint8Array, offset: number, ny: number, out: Uint8Array): number {
  const runs = bytes[offset] | (bytes[offset + 1] << 8);
  let o = offset + 2, j = 0;
  for (let r = 0; r < runs; r++, o += 4) {
    const n = bytes[o + 3];
    for (let k = 0; k < n && j < ny; k++, j++) {
      out[j * 3] = bytes[o];
      out[j * 3 + 1] = bytes[o + 1];
      out[j * 3 + 2] = bytes[o + 2];
    }
  }
  return o;
}

/** Raw stats for a range of tiles, before rounding, so ranges can be added together. */
export interface PartialStats {
  oreTonnes: number[];
  nearby: Record<string, number[]>;
  deepestOre: number;
  caveVolume: number;
  gasVolume: number;
  waterVolume: number;
}

/** Fills tiles [from, to) and counts what each holds, one entry per tile, so totals never depend on how tiles were split. */
export function buildTiles(
  g: GeologyMeta, heights: HeightField, areas: LandingArea[], from: number, to: number, onTile?: () => void,
  talus: Float32Array | null = null,
): { tiles: Uint8Array[]; stats: PartialStats[] } {
  const { cell, ny, yTop } = g.grid;
  const c = newColumn(g), info = newCellInfo();
  const cells = new Uint8Array(ny * 3);
  const cellVolume = cell ** 3;
  const tiles: Uint8Array[] = [];
  const stats: PartialStats[] = [];
  const n = g.commodities.length;
  for (let t = from; t < to; t++) {
    const s: PartialStats = {
      oreTonnes: new Array<number>(n).fill(0), nearby: Object.fromEntries(areas.map((a) => [a.id, new Array<number>(n).fill(0)])),
      deepestOre: 0, caveVolume: 0, gasVolume: 0, waterVolume: 0,
    };
    const { ci0, ck0, w, h } = tileRect(g.grid, t);
    const out = new ByteWriter();
    for (let ck = ck0; ck < ck0 + h; ck++)
      for (let ci = ci0; ci < ci0 + w; ci++) {
        fillColumn(g, heights, ci, ck, c, info, cells, talus);
        encodeColumn(cells, ny, out);
        const near = areas.filter((a) => Math.hypot(a.x - c.x, a.z - c.z) <= T.planet.nearbyRadius);
        for (let j = 0; j < ny; j++) {
          const m = cells[j * 3], o = cells[j * 3 + 1];
          if (o) {
            const i = oreSlot(o) - 1;
            const tonnes = oreGrade(o) * T.geology.tonnesPerGrade;
            s.oreTonnes[i] += tonnes;
            for (const a of near) s.nearby[a.id][i] += tonnes;
            s.deepestOre = Math.max(s.deepestOre, c.surface - (yTop - (j + 0.5) * cell));
          }
          if (m === VOID) s.caveVolume += cellVolume;
          else if (m === GAS) s.gasVolume += cellVolume;
          else if (m === WATER || m === BRINE) s.waterVolume += cellVolume;
        }
      }
    tiles.push(out.bytes());
    stats.push(s);
    onTile?.();
  }
  return { tiles, stats };
}

/** Adds per-tile stats in tile order and rounds them. */
export function finishStats(parts: PartialStats[]): VolumeStats {
  const slots = parts[0]?.oreTonnes.length ?? 0;
  const sum = (pick: (p: PartialStats) => number[]) =>
    Array.from({ length: slots }, (_, i) => Math.round(parts.reduce((n, p) => n + pick(p)[i], 0)));
  const ids = Object.keys(parts[0]?.nearby ?? {});
  return {
    oreTonnes: sum((p) => p.oreTonnes),
    deepestOre: Math.round(Math.max(0, ...parts.map((p) => p.deepestOre)) * 10) / 10,
    caveVolume: parts.reduce((n, p) => n + p.caveVolume, 0),
    gasVolume: parts.reduce((n, p) => n + p.gasVolume, 0),
    waterVolume: parts.reduce((n, p) => n + p.waterVolume, 0),
    nearby: Object.fromEntries(ids.map((id) => [id, sum((p) => p.nearby[id])])),
  };
}

/** Fills every column of the volume, tile by tile, and counts what it holds. */
export function buildVolume(
  g: GeologyMeta, heights: HeightField, areas: LandingArea[], onTile?: (done: number, total: number) => void,
  talus: Float32Array | null = null,
): { tiles: Uint8Array[]; stats: VolumeStats } {
  const total = tileCount(g.grid);
  let done = 0;
  const { tiles, stats } = buildTiles(g, heights, areas, 0, total, () => onTile?.(++done, total), talus);
  return { tiles, stats: finishStats(stats) };
}

/** Where uncompressed tiles come from: memory after generation, or a blob. */
export interface TileSource {
  readonly count: number;
  raw(index: number): Promise<Uint8Array>;
}

export class MemoryTileSource implements TileSource {
  constructor(private readonly tiles: Uint8Array[]) {}
  get count(): number {
    return this.tiles.length;
  }
  async raw(index: number): Promise<Uint8Array> {
    const t = this.tiles[index];
    if (!t) throw new Error(`No tile ${index}`);
    return t;
  }
}

interface DecodedTile {
  bytes: Uint8Array;
  offsets: Uint32Array;
  ci0: number;
  ck0: number;
  w: number;
}

/** Reads cells from tiles, unpacking each tile on demand and keeping at most `maxTiles` unpacked. */
export class VolumeReader {
  private decoded = new Map<number, DecodedTile>();
  private pending = new Map<number, Promise<void>>();

  constructor(readonly grid: VolumeGrid, readonly source: TileSource, public maxTiles: number = T.geology.maxTiles) {}

  get loadedCount(): number {
    return this.decoded.size;
  }

  /** Rises with every tile decoded, also once memory is full (when each load drops a tile and the count stays). */
  loadRevision = 0;

  isLoaded(t: number): boolean {
    return this.decoded.has(t);
  }

  async load(indices: number[]): Promise<void> {
    await Promise.all(indices.map((t) => this.loadOne(t)));
  }

  /** Unpacks every tile, raising maxTiles so none is dropped. */
  async loadAll(onProgress?: (done: number, total: number) => void): Promise<void> {
    const total = tileCount(this.grid);
    this.maxTiles = Math.max(this.maxTiles, total);
    for (let t = 0; t < total; t++) {
      await this.loadOne(t);
      onProgress?.(t + 1, total);
    }
  }

  private loadOne(t: number): Promise<void> {
    const have = this.decoded.get(t);
    if (have) {
      this.decoded.delete(t);
      this.decoded.set(t, have);
      return Promise.resolve();
    }
    let p = this.pending.get(t);
    if (!p) {
      p = this.source
        .raw(t)
        .then((raw) => {
          this.decoded.set(t, this.index(t, raw));
          this.loadRevision++;
          while (this.decoded.size > this.maxTiles) this.decoded.delete(this.decoded.keys().next().value as number);
        })
        .finally(() => this.pending.delete(t));
      this.pending.set(t, p);
    }
    return p;
  }

  private index(t: number, raw: Uint8Array): DecodedTile {
    const { ci0, ck0, w, h } = tileRect(this.grid, t);
    const offsets = new Uint32Array(w * h);
    let o = 0;
    for (let col = 0; col < w * h; col++) {
      if (o + 2 > raw.length) throw new Error(`Planet blob is truncated or corrupt: tile ${t} ends early`);
      offsets[col] = o;
      o += 2 + (raw[o] | (raw[o + 1] << 8)) * 4;
    }
    if (o !== raw.length) throw new Error(`Planet blob is truncated or corrupt: tile ${t} does not match its columns`);
    return { bytes: raw, offsets, ci0, ck0, w };
  }

  private tileFor(ci: number, ck: number): DecodedTile | null | undefined {
    const g = this.grid;
    if (ci < 0 || ck < 0 || ci >= g.nx || ck >= g.nz) return null;
    return this.decoded.get(tileOf(g, ci, ck));
  }

  /** Writes cell j (0 = top) of column (ci, ck) into out as [material, ore, flags]. */
  cell(ci: number, ck: number, j: number, out: Uint8Array): boolean {
    out[0] = out[1] = out[2] = 0;
    const d = this.tileFor(ci, ck);
    if (d === null || j < 0 || j >= this.grid.ny) return true;
    if (!d) return false;
    const b = d.bytes;
    let o = d.offsets[(ck - d.ck0) * d.w + (ci - d.ci0)];
    const runs = b[o] | (b[o + 1] << 8);
    o += 2;
    let end = 0;
    for (let r = 0; r < runs; r++, o += 4) {
      end += b[o + 3];
      if (j < end) {
        out[0] = b[o];
        out[1] = b[o + 1];
        out[2] = b[o + 2];
        return true;
      }
    }
    return true;
  }

  /** Writes the whole column (ny × 3 bytes, top first) into out. */
  column(ci: number, ck: number, out: Uint8Array): boolean {
    out.fill(0, 0, this.grid.ny * 3);
    const d = this.tileFor(ci, ck);
    if (d === null) return true;
    if (!d) return false;
    decodeColumn(d.bytes, d.offsets[(ck - d.ck0) * d.w + (ci - d.ci0)], this.grid.ny, out);
    return true;
  }

  /** The cell containing world point (x, y, z). */
  cellAt(x: number, y: number, z: number, out: Uint8Array): boolean {
    const g = this.grid;
    return this.cell(Math.floor(x / g.cell), Math.floor(z / g.cell), Math.floor((g.yTop - y) / g.cell), out);
  }
}
