import { TUNING as T } from '../data/tuning';
import { BROKEN, PLACED, UNTOUCHED, blockIndex, parseChunkKey, type BlockGrids } from '../voxel/blocks';
import type { PathGround } from './mulePath';

const G = T.gear;
const CHUNK = T.voxel.chunk;

/** The natural ground: the planet's height field. */
export interface Heights {
  height(x: number, z: number): number;
}

/** The base's collision shapes, as far as the planner needs them. */
export interface Covers {
  covers(x: number, z: number, margin: number): boolean;
}

// Numeric method, not behaviour: a chunk as one number (planet chunk indices stay far inside ±2048, so no two share
// one), and a block's place within its chunk.
const SPAN = 4096;
const chunkId = (cx: number, cy: number, cz: number): number => (cx * SPAN + cy) * SPAN + cz;
const inChunk = (i: number): number => i - Math.floor(i / CHUNK) * CHUNK;

/**
 * The ground for the mule's route planner (mule path design, 2; plan ruling 1), cheap per cell: under a machine, a
 * hatch or the builder, a wall; elsewhere the planet's height field, except in a chunk column with changed blocks,
 * where the column's 1 m blocks are walked from mulePathAbove blocks over the natural ground down to mulePathBelow
 * under it, by block state alone: a placed block's top; broken blocks passed through; untouched ground under them at
 * its block's top (or the natural height inside its block). A column built higher is a wall (+∞), one dug deeper a hole
 * (−∞). Caves and the fine shape of the natural ground between voxels are not seen; the mule's own steering checks
 * those. Lookups build no keys: the changed chunks' grids are held by number, rebuilt when blocks change.
 *
 * It holds the block grids by reference but keeps its own map of changed chunk columns, so blocksChanged() must be
 * called after every block change (dig, place, collapse: anything that creates or changes a chunk) and whenever the
 * grids are loaded or replaced after it was built; setShape() after every change of the base's shapes.
 */
export class MuleGround implements PathGround {
  private readonly grids = new Map<number, Uint8Array>();
  /** Chunk columns (chunkId with cy 0) holding any changed chunk. */
  private readonly changed = new Set<number>();

  constructor(private readonly heights: Heights, private readonly blocks: BlockGrids | null, private shape: Covers) {
    this.blocksChanged();
  }

  /** Blocks were dug or placed: the changed chunks again. */
  blocksChanged(): void {
    this.grids.clear();
    this.changed.clear();
    if (!this.blocks) return;
    for (const key of this.blocks.keys()) {
      const [cx, cy, cz] = parseChunkKey(key), grid = this.blocks.chunk(key);
      if (!grid) continue;
      this.grids.set(chunkId(cx, cy, cz), grid);
      this.changed.add(chunkId(cx, 0, cz));
    }
  }

  /** The base's collision shapes changed (a machine set down or taken up). */
  setShape(shape: Covers): void {
    this.shape = shape;
  }

  height(x: number, z: number): number {
    if (this.shape.covers(x, z, 0)) return Infinity;
    const h = this.heights.height(x, z), ix = Math.floor(x), iz = Math.floor(z);
    const cx = Math.floor(ix / CHUNK), cz = Math.floor(iz / CHUNK);
    if (!this.changed.has(chunkId(cx, 0, cz))) return h;
    const top = Math.floor(h) + G.mulePathAbove;
    for (let iy = top; iy >= Math.floor(h) - G.mulePathBelow; iy--) {
      const st = this.state(cx, ix, iy, cz, iz);
      if (st >= PLACED) return iy === top ? Infinity : iy + 1;
      if (st !== BROKEN && iy < h) return Math.min(h, iy + 1);
    }
    return -Infinity;
  }

  private state(cx: number, ix: number, iy: number, cz: number, iz: number): number {
    const grid = this.grids.get(chunkId(cx, Math.floor(iy / CHUNK), cz));
    return grid ? grid[blockIndex(inChunk(ix), inChunk(iy), inChunk(iz))] : UNTOUCHED;
  }
}
