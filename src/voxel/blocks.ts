import { TUNING as T } from '../data/tuning';

/** Side of a chunk in blocks (solidity.CHUNK; read here from tuning so solidity can import this module). */
const CHUNK = T.voxel.chunk;

/** State of the 1 m block with low corner (ix, iy, iz): 0 untouched, 1 broken, 2 + material placed. */
export interface BlockLookup {
  state(ix: number, iy: number, iz: number): number;
}

export const NO_BLOCKS: BlockLookup = { state: () => 0 };

/** Bytes in one chunk's block-state grid: one per 1 m block. */
export const GRID_BYTES = CHUNK ** 3;
/** Block states (block-digging design, section 3): untouched natural ground, broken (all air), or placed material id + 2. */
export const UNTOUCHED = 0, BROKEN = 1, PLACED = 2;
export const placedState = (material: number): number => material + PLACED;
/** The material of a placed state; 0 for untouched and broken. */
export const placedMaterial = (state: number): number => (state >= PLACED ? state - PLACED : 0);
/** Block-state margin each chunk mesh reads past its own blocks (mesher.blockInput): its ring triangles and their neighbourhood. */
export const STATE_MARGIN = 4;

/** A block, by its low corner in planet coordinates (whole metres). */
export interface BlockPos {
  x: number;
  y: number;
  z: number;
}

export const blockKey = (p: BlockPos): string => `${p.x},${p.y},${p.z}`;
export const chunkKey = (cx: number, cy: number, cz: number): string => `${cx},${cy},${cz}`;
export const columnKey = (cx: number, cz: number): string => `${cx},${cz}`;
export const blockIndex = (lx: number, ly: number, lz: number): number => (lz * CHUNK + ly) * CHUNK + lx;

export function parseChunkKey(key: string): [number, number, number] {
  if (!/^-?\d+,-?\d+,-?\d+$/.test(key)) throw new Error(`Bad chunk key "${key}"`);
  const p = key.split(',').map(Number);
  return [p[0], p[1], p[2]];
}

/** The block-state grids of one planet, by chunk key. Only chunks with a changed block have one. */
export class BlockGrids implements BlockLookup {
  private readonly chunks = new Map<string, Uint8Array>();
  private lastKey = '';
  private last: Uint8Array | undefined;

  get size(): number {
    return this.chunks.size;
  }

  keys(): string[] {
    return [...this.chunks.keys()];
  }

  has(key: string): boolean {
    return this.chunks.has(key);
  }

  chunk(key: string): Uint8Array | undefined {
    return this.chunks.get(key);
  }

  put(key: string, grid: Uint8Array): void {
    if (grid.length !== GRID_BYTES) throw new Error(`A block grid holds ${GRID_BYTES} bytes`);
    parseChunkKey(key);
    this.chunks.set(key, grid);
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

  /** The grid holding a block, remembered for the next call (patterns walk blocks in order); created on request. */
  private find(ix: number, iy: number, iz: number, create: boolean): Uint8Array | undefined {
    const key = chunkKey(Math.floor(ix / CHUNK), Math.floor(iy / CHUNK), Math.floor(iz / CHUNK));
    if (key !== this.lastKey) {
      this.lastKey = key;
      this.last = this.chunks.get(key);
    }
    if (!this.last && create) {
      this.last = new Uint8Array(GRID_BYTES);
      this.chunks.set(key, this.last);
    }
    return this.last;
  }

  private local(ix: number, iy: number, iz: number): number {
    const m = (i: number) => i - Math.floor(i / CHUNK) * CHUNK;
    return blockIndex(m(ix), m(iy), m(iz));
  }

  state(ix: number, iy: number, iz: number): number {
    const g = this.find(ix, iy, iz, false);
    return g ? g[this.local(ix, iy, iz)] : UNTOUCHED;
  }

  /** Sets a block's state; true when it changed. A grid left all untouched is dropped, so saving deletes it. */
  set(ix: number, iy: number, iz: number, state: number): boolean {
    if (!Number.isInteger(state) || state < 0 || state > 255) throw new Error(`Bad block state ${state}`);
    if (this.state(ix, iy, iz) === state) return false;
    const g = this.find(ix, iy, iz, true)!;
    g[this.local(ix, iy, iz)] = state;
    if (state === UNTOUCHED && g.every((v) => v === UNTOUCHED)) this.delete(chunkKey(Math.floor(ix / CHUNK), Math.floor(iy / CHUNK), Math.floor(iz / CHUNK)));
    return true;
  }

  /** Keys of every chunk whose mesh may read a block grid: each changed chunk and its 26 neighbours. */
  meshKeys(): Set<string> {
    const out = new Set<string>();
    for (const key of this.chunks.keys()) {
      const [cx, cy, cz] = parseChunkKey(key);
      for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) out.add(chunkKey(cx + dx, cy + dy, cz + dz));
    }
    return out;
  }

  /** Column keys ("cx,cz") of every changed chunk: where blocks were changed (the map's edit markers). */
  changedColumns(): Set<string> {
    const out = new Set<string>();
    for (const key of this.chunks.keys()) {
      const [cx, , cz] = parseChunkKey(key);
      out.add(columnKey(cx, cz));
    }
    return out;
  }

  /**
   * Column keys ("cx,cz") whose meshes draw changed blocks: each changed chunk's column, and the column on its +x
   * (+z) side when a block at local x (z) = 31 changed, as a face belongs to the chunk of its + side block (mesher
   * emitFaces), so that column draws the block's +x (+z) face. Every chunk these name is one of meshKeys.
   */
  columns(): Set<string> {
    const out = new Set<string>();
    const last = CHUNK - 1;
    for (const [key, g] of this.chunks) {
      const [cx, , cz] = parseChunkKey(key);
      out.add(columnKey(cx, cz));
      let edgeX = false, edgeZ = false;
      for (let lz = 0; lz < CHUNK && !(edgeX && edgeZ); lz++)
        for (let ly = 0; ly < CHUNK; ly++) {
          const row = blockIndex(0, ly, lz);
          if (!edgeX && g[row + last]) edgeX = true;
          if (!edgeZ && lz === last) for (let lx = 0; lx < CHUNK && !edgeZ; lx++) if (g[row + lx]) edgeZ = true;
        }
      if (edgeX) out.add(columnKey(cx + 1, cz));
      if (edgeZ) out.add(columnKey(cx, cz + 1));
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
  if (b.length % 2) throw new Error('Block grid is corrupt: odd length');
  const out = new Uint8Array(length);
  let o = 0;
  for (let i = 0; i < b.length; i += 2) {
    const n = b[i + 1] + 1;
    if (o + n > length) throw new Error('Block grid is corrupt: too long');
    out.fill(b[i], o, o + n);
    o += n;
  }
  if (o !== length) throw new Error('Block grid is corrupt: too short');
  return out;
}

/** Stored format of a block grid. Format 1 was the smooth-carving dig grid (removal and tool bytes). */
export const BLOCK_FORMAT = 2;

/** Stored form of a chunk's block states: the format byte, then the run code. */
export function encodeChunk(grid: Uint8Array): Uint8Array {
  const r = compressGrid(grid);
  const out = new Uint8Array(1 + r.length);
  out[0] = BLOCK_FORMAT;
  out.set(r, 1);
  return out;
}

export function decodeChunk(b: Uint8Array): Uint8Array {
  if (b[0] !== BLOCK_FORMAT) throw new Error(`Block chunk format ${b[0]} is not supported`);
  return decompressGrid(b.subarray(1));
}

/**
 * Adds the keys of every chunk whose mesh reads block (ix, iy, iz): its own, and each neighbour whose STATE_MARGIN
 * reaches it.
 */
export function meshesUsing(ix: number, iy: number, iz: number, out: Set<string>): void {
  const near = (i: number): number[] => {
    const c = Math.floor(i / CHUNK), l = i - c * CHUNK;
    return l < STATE_MARGIN ? [c, c - 1] : l >= CHUNK - STATE_MARGIN ? [c, c + 1] : [c];
  };
  for (const cz of near(iz)) for (const cy of near(iy)) for (const cx of near(ix)) out.add(chunkKey(cx, cy, cz));
}
