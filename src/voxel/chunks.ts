import { TUNING as T } from '../data/tuning';
import type { HeightField } from '../planetgen/heightField';
import { chunkKey, columnKey, parseChunkKey } from './blocks';
import { CHUNK, type Vec3 } from './solidity';

export function boxDistance(p: Vec3, cx: number, cy: number, cz: number): number {
  const d = (v: number, c: number) => Math.max(c * CHUNK - v, 0, v - (c + 1) * CHUNK);
  return Math.hypot(d(p.x, cx), d(p.y, cy), d(p.z, cz));
}

const NONE: ReadonlySet<string> = new Set();

export type ChunkKind = 'air' | 'surface' | 'under';

export interface WantedChunk {
  key: string;
  cx: number;
  cy: number;
  cz: number;
  kind: ChunkKind;
  dist: number;
}

/** Which carvable chunks to build around the camera, nearest first, and when to drop them. */
export class ChunkStreamer {
  readonly columnsX: number;
  readonly columnsZ: number;
  private readonly lo: Int32Array;
  private readonly hi: Int32Array;
  private readonly bottom: number;
  private topsOf: ReadonlySet<string> | null = null;
  private topsMap: ReadonlyMap<string, number> = new Map();

  constructor(readonly heights: HeightField, yBottom: number) {
    this.columnsX = this.columnsZ = Math.floor(heights.size / CHUNK);
    this.bottom = Math.floor(yBottom / CHUNK);
    const n = this.columnsX * this.columnsZ;
    this.lo = new Int32Array(n);
    this.hi = new Int32Array(n);
    const s = heights.spacing, last = heights.n - 1, pad = T.voxel.surfaceRamp + 1;
    for (let cz = 0; cz < this.columnsZ; cz++)
      for (let cx = 0; cx < this.columnsX; cx++) {
        let mn = Infinity, mx = -Infinity;
        const i0 = Math.max(0, Math.floor((cx * CHUNK) / s) - 1), i1 = Math.min(last, Math.ceil(((cx + 1) * CHUNK) / s) + 1);
        const k0 = Math.max(0, Math.floor((cz * CHUNK) / s) - 1), k1 = Math.min(last, Math.ceil(((cz + 1) * CHUNK) / s) + 1);
        for (let k = k0; k <= k1; k++)
          for (let i = i0; i <= i1; i++) {
            const h = heights.get(i, k);
            if (h < mn) mn = h;
            if (h > mx) mx = h;
          }
        this.lo[cz * this.columnsX + cx] = Math.floor((mn - pad) / CHUNK);
        this.hi[cz * this.columnsX + cx] = Math.floor((mx + pad) / CHUNK);
      }
  }

  /** Surface chunk range and lowest underground chunk of a column; null outside the map. */
  span(cx: number, cz: number): { lo: number; hi: number; bottom: number } | null {
    if (cx < 0 || cz < 0 || cx >= this.columnsX || cz >= this.columnsZ) return null;
    const i = cz * this.columnsX + cx;
    return { lo: this.lo[i], hi: this.hi[i], bottom: this.bottom };
  }

  /**
   * A chunk above a column's surface span is air unless `dugChunks` (BlockGrids.meshKeys) names it: then its mesh may
   * draw placed blocks, or the top face of a block in the row below, and it counts as surface.
   */
  kind(cx: number, cy: number, cz: number, dugChunks: ReadonlySet<string> = NONE): ChunkKind {
    const s = this.span(cx, cz);
    if (!s || cy < s.bottom) return 'air';
    if (cy > s.hi) return dugChunks.has(chunkKey(cx, cy, cz)) ? 'surface' : 'air';
    return cy >= s.lo ? 'surface' : 'under';
  }

  /** The highest chunk of `dugChunks` in each column, by column key; remembered for the last set asked. */
  private tops(dugChunks: ReadonlySet<string>): ReadonlyMap<string, number> {
    if (dugChunks !== this.topsOf) {
      const m = new Map<string, number>();
      for (const key of dugChunks) {
        const [cx, cy, cz] = parseChunkKey(key), col = columnKey(cx, cz), t = m.get(col);
        if (t === undefined || cy > t) m.set(col, cy);
      }
      this.topsOf = dugChunks;
      this.topsMap = m;
    }
    return this.topsMap;
  }

  /**
   * `dug` holds the column keys of dug columns; `dugChunks` the keys of chunks whose mesh reads a dig grid (see
   * BlockGrids.meshKeys). Those are built out to the dug radius whatever their kind, so a cut that reaches below a dug
   * column's surface chunks still shows from as far as the column itself, rather than as a hole through its floor.
   */
  wanted(eye: Vec3, dug: ReadonlySet<string>, dugChunks: ReadonlySet<string> = NONE): WantedChunk[] {
    const v = T.voxel, reach = Math.max(v.buildRadius, v.dugRadius);
    const out: WantedChunk[] = [], tops = this.tops(dugChunks);
    const c0x = Math.floor((eye.x - reach) / CHUNK), c1x = Math.floor((eye.x + reach) / CHUNK);
    const c0z = Math.floor((eye.z - reach) / CHUNK), c1z = Math.floor((eye.z + reach) / CHUNK);
    for (let cz = c0z; cz <= c1z; cz++)
      for (let cx = c0x; cx <= c1x; cx++) {
        const s = this.span(cx, cz);
        if (!s) continue;
        const isDug = dug.has(columnKey(cx, cz));
        // A dug column also builds the chunks above its span that read a block grid (placed blocks standing higher).
        const top = isDug ? Math.max(s.hi, tops.get(columnKey(cx, cz)) ?? s.hi) : s.hi;
        for (let cy = s.bottom; cy <= top; cy++) {
          const key = chunkKey(cx, cy, cz);
          if (cy > s.hi && !dugChunks.has(key)) continue;
          const kind: ChunkKind = cy >= s.lo ? 'surface' : 'under';
          const limit = kind === 'surface' ? (isDug ? v.dugRadius : v.buildRadius)
            : isDug && dugChunks.has(key) ? v.dugRadius : isDug ? v.buildRadius : v.undergroundRadius;
          const dist = boxDistance(eye, cx, cy, cz);
          if (dist <= limit) out.push({ key, cx, cy, cz, kind, dist });
        }
      }
    return out.sort((a, b) => a.dist - b.dist || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  }

  keep(cx: number, cy: number, cz: number, eye: Vec3, dug: ReadonlySet<string>, dugChunks: ReadonlySet<string> = NONE): boolean {
    const kind = this.kind(cx, cy, cz, dugChunks);
    if (kind === 'air') return false;
    // The surface chunks of dug columns, and their underground chunks that read a dig grid, stay out to the long keep
    // radius; their other underground chunks use the normal one.
    const long = dug.has(columnKey(cx, cz)) && (kind === 'surface' || dugChunks.has(chunkKey(cx, cy, cz)));
    const limit = long ? T.voxel.dugRadius + T.voxel.dugKeepMargin : T.voxel.dropRadius;
    return boxDistance(eye, cx, cy, cz) <= limit;
  }
}

export interface SkirtData {
  positions: Float32Array;
  normals: Float32Array;
  index: Uint32Array;
}

/**
 * Strips hanging along every edge between a ready column (drawn by carvable chunks) and one that is not (drawn by the
 * height grid), from seamSkirtTop to seamSkirt metres under the ground, so no gap shows below the surface at the seam.
 * At the surface itself the height-grid tiles reach holeInset into the ready column, so the strip starts a little
 * under the ground, where no sliver of it can show between the two surfaces as a line. Each strip has two faces, so a
 * one-sided material draws it from either side: first the face toward the waiting column, then the face toward the
 * ready one (with its own vertices, normals reversed). The strips follow the ground, so they bend with it; they sit
 * under the surface where they are seen at all.
 */
export function seamSkirt(heights: HeightField, ready: (cx: number, cz: number) => boolean, columns: Iterable<[number, number]>): SkirtData {
  const P: number[] = [], NR: number[] = [], I: number[] = [];
  const step = heights.spacing, depth = T.voxel.seamSkirt, top = T.voxel.seamSkirtTop;
  const strip = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step));
    const first = P.length / 3;
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n, h = heights.height(x, z);
      P.push(x, h - top, z, x, h - depth, z);
      NR.push(nx, 0, nz, nx, 0, nz);
    }
    for (let i = 0; i < n; i++) {
      const a = first + i * 2;
      I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
    const back = P.length / 3;
    for (let v = first; v < back; v++) {
      P.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
      NR.push(-nx, 0, -nz);
    }
    for (let i = 0; i < n; i++) {
      const a = back + i * 2;
      I.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
    }
  };
  for (const [cx, cz] of columns) {
    if (!ready(cx, cz)) continue;
    const x0 = cx * CHUNK, x1 = x0 + CHUNK, z0 = cz * CHUNK, z1 = z0 + CHUNK;
    // Each strip runs so that its triangles face out of the ready column.
    if (!ready(cx - 1, cz)) strip(x0, z0, x0, z1, -1, 0);
    if (!ready(cx + 1, cz)) strip(x1, z1, x1, z0, 1, 0);
    if (!ready(cx, cz - 1)) strip(x1, z0, x0, z0, 0, -1);
    if (!ready(cx, cz + 1)) strip(x0, z1, x1, z1, 0, 1);
  }
  return { positions: Float32Array.from(P), normals: Float32Array.from(NR), index: Uint32Array.from(I) };
}

/**
 * One byte per column of an n × n window starting at column (ocx, ocz): 255 where carvable chunks draw the ground.
 * Column edges lie exactly on the column lines (cx·32), where the seam skirt hangs; callers must not shift them by 0.5 m.
 */
export function holeMask(ready: (cx: number, cz: number) => boolean, ocx: number, ocz: number, n: number): Uint8Array {
  const m = new Uint8Array(n * n);
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) if (ready(ocx + i, ocz + k)) m[k * n + i] = 255;
  return m;
}
