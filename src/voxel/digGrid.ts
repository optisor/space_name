import { CHUNK, type RemovalLookup } from './solidity';

export const GRID_BYTES = CHUNK ** 3;
export type ToolId = 'laser' | 'charge' | 'borer' | 'vehicle';
/** Tool byte stored per voxel with the last tool that cut it, for the tool marks; 0 for none. */
export const TOOL_CODE: Record<ToolId, number> = { laser: 1, charge: 2, borer: 3, vehicle: 4 };

/** A dug chunk: removal 0 to 255 per 1 m voxel, and which tool cut it. */
export interface DigChunk {
  removal: Uint8Array;
  tool: Uint8Array;
}

export const newDigChunk = (): DigChunk => ({ removal: new Uint8Array(GRID_BYTES), tool: new Uint8Array(GRID_BYTES) });
export const chunkKey = (cx: number, cy: number, cz: number): string => `${cx},${cy},${cz}`;
export const columnKey = (cx: number, cz: number): string => `${cx},${cz}`;
export const voxelIndex = (lx: number, ly: number, lz: number): number => (lz * CHUNK + ly) * CHUNK + lx;

export function parseChunkKey(key: string): [number, number, number] {
  if (!/^-?\d+,-?\d+,-?\d+$/.test(key)) throw new Error(`Bad chunk key "${key}"`);
  const p = key.split(',').map(Number);
  return [p[0], p[1], p[2]];
}

/** The dig grids of one planet, by chunk key. Only dug chunks have one. */
export class DigGrids implements RemovalLookup {
  private readonly chunks = new Map<string, DigChunk>();
  private lastKey = '';
  private last: DigChunk | undefined;

  get size(): number {
    return this.chunks.size;
  }

  keys(): string[] {
    return [...this.chunks.keys()];
  }

  has(key: string): boolean {
    return this.chunks.has(key);
  }

  chunk(key: string): DigChunk | undefined {
    return this.chunks.get(key);
  }

  put(key: string, c: DigChunk): void {
    if (c.removal.length !== GRID_BYTES || c.tool.length !== GRID_BYTES) throw new Error(`A dig grid holds ${GRID_BYTES} bytes`);
    parseChunkKey(key);
    this.chunks.set(key, c);
    this.lastKey = '';
  }

  delete(key: string): void {
    this.chunks.delete(key);
    this.lastKey = '';
  }

  clear(): void {
    this.chunks.clear();
    this.lastKey = '';
  }

  /** The chunk holding a voxel, remembered for the next call (cuts walk voxels in order); created on request. */
  private find(ix: number, iy: number, iz: number, create: boolean): DigChunk | undefined {
    const key = chunkKey(Math.floor(ix / CHUNK), Math.floor(iy / CHUNK), Math.floor(iz / CHUNK));
    if (key !== this.lastKey) {
      this.lastKey = key;
      this.last = this.chunks.get(key);
    }
    if (!this.last && create) {
      this.last = newDigChunk();
      this.chunks.set(key, this.last);
    }
    return this.last;
  }

  private local(ix: number, iy: number, iz: number): number {
    const m = (i: number) => i - Math.floor(i / CHUNK) * CHUNK;
    return voxelIndex(m(ix), m(iy), m(iz));
  }

  removal(ix: number, iy: number, iz: number): number {
    const c = this.find(ix, iy, iz, false);
    return c ? c.removal[this.local(ix, iy, iz)] : 0;
  }

  tool(ix: number, iy: number, iz: number): number {
    const c = this.find(ix, iy, iz, false);
    return c ? c.tool[this.local(ix, iy, iz)] : 0;
  }

  /** Raises a voxel's removal to at least `value`, marking the tool; true when it changed. */
  raise(ix: number, iy: number, iz: number, value: number, tool: number): boolean {
    if (value <= this.removal(ix, iy, iz)) return false;
    const c = this.find(ix, iy, iz, true)!;
    const i = this.local(ix, iy, iz);
    c.removal[i] = value;
    c.tool[i] = tool;
    return true;
  }

  /**
   * Keys of every chunk whose mesh may read a dig grid: each dug chunk and its 26 neighbours, which mesh its edge voxels
   * (see meshesUsing).
   */
  meshKeys(): Set<string> {
    const out = new Set<string>();
    for (const key of this.chunks.keys()) {
      const [cx, cy, cz] = parseChunkKey(key);
      for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) out.add(chunkKey(cx + dx, cy + dy, cz + dz));
    }
    return out;
  }

  /** Column keys ("cx,cz") of every dug chunk. */
  columns(): Set<string> {
    const out = new Set<string>();
    for (const key of this.chunks.keys()) {
      const [cx, , cz] = parseChunkKey(key);
      out.add(columnKey(cx, cz));
    }
    return out;
  }
}

/** Run-length code: pairs of (value, run length − 1), runs of up to 256. A full or empty grid is 256 bytes. */
export function compressGrid(g: Uint8Array): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < g.length; ) {
    const v = g[i];
    let n = 1;
    while (i + n < g.length && n < 256 && g[i + n] === v) n++;
    out.push(v, n - 1);
    i += n;
  }
  return Uint8Array.from(out);
}

export function decompressGrid(b: Uint8Array, length: number = GRID_BYTES): Uint8Array {
  if (b.length % 2) throw new Error('Dig grid is corrupt: odd length');
  const out = new Uint8Array(length);
  let o = 0;
  for (let i = 0; i < b.length; i += 2) {
    const n = b[i + 1] + 1;
    if (o + n > length) throw new Error('Dig grid is corrupt: too long');
    out.fill(b[i], o, o + n);
    o += n;
  }
  if (o !== length) throw new Error('Dig grid is corrupt: too short');
  return out;
}

const CHUNK_FORMAT = 1;

/** Stored form of a dug chunk: format byte, u32 length of the removal run code, then the removal and tool run codes. */
export function encodeChunk(c: DigChunk): Uint8Array {
  const r = compressGrid(c.removal), t = compressGrid(c.tool);
  const out = new Uint8Array(5 + r.length + t.length);
  out[0] = CHUNK_FORMAT;
  new DataView(out.buffer).setUint32(1, r.length, true);
  out.set(r, 5);
  out.set(t, 5 + r.length);
  return out;
}

export function decodeChunk(b: Uint8Array): DigChunk {
  if (b[0] !== CHUNK_FORMAT) throw new Error(`Dig chunk format ${b[0]} is not supported`);
  if (b.length < 5) throw new Error('Dig chunk is corrupt: too short');
  const n = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(1, true);
  if (5 + n > b.length) throw new Error('Dig chunk is corrupt: removal runs past the end');
  return { removal: decompressGrid(b.subarray(5, 5 + n)), tool: decompressGrid(b.subarray(5 + n)) };
}

/** Adds the keys of every chunk whose mesh reads voxel (ix, iy, iz): its own, and neighbours whose margin holds it. */
export function meshesUsing(ix: number, iy: number, iz: number, out: Set<string>): void {
  const near = (i: number): number[] => {
    const c = Math.floor(i / CHUNK), l = i - c * CHUNK;
    return l === 0 ? [c, c - 1] : l === CHUNK - 1 ? [c, c + 1] : [c];
  };
  for (const cz of near(iz)) for (const cy of near(iy)) for (const cx of near(ix)) out.add(chunkKey(cx, cy, cz));
}
