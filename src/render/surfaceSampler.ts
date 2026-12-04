import { material as materialDef, REGOLITH, TALUS } from '../geology/materials';
import type { VolumeGrid } from '../geology/model';

export interface ColumnSource {
  readonly grid: VolumeGrid;
  column(ci: number, ck: number, out: Uint8Array): boolean;
}

export interface SurfaceSample {
  /** What the ground at this point is made of. */
  material: number;
  /** The solid rock under regolith or talus; the material itself for anything else. */
  under: number;
}

const solid = (m: number) => m !== 0 && materialDef(m).solid;

/** Answers what material the ground is at a terrain point, reading the baked volume. Decoded columns are cached. */
export class SurfaceSampler {
  private cache = new Map<number, Uint8Array | null>();

  constructor(private src: ColumnSource, private maxColumns = 20000) {}

  sample(x: number, y: number, z: number, out: SurfaceSample): SurfaceSample {
    const g = this.src.grid;
    out.material = out.under = REGOLITH;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return out;
    // Clamp so terrain on the far edge (x or z = nx·cell) reads the last column, not the fallback.
    const ci = Math.max(0, Math.min(g.nx - 1, Math.floor(x / g.cell)));
    const ck = Math.max(0, Math.min(g.nz - 1, Math.floor(z / g.cell)));
    const col = this.columnOf(ci, ck);
    if (!col) return out;
    let j = Math.max(0, Math.min(g.ny - 1, Math.floor((g.yTop - (y - 0.5)) / g.cell)));
    while (j < g.ny && !solid(col[j * 3])) j++;
    if (j >= g.ny) return out;
    out.material = out.under = col[j * 3];
    if (out.material === REGOLITH || out.material === TALUS) {
      for (let k = j + 1; k < g.ny; k++) {
        const m = col[k * 3];
        if (m !== REGOLITH && m !== TALUS && solid(m)) {
          out.under = m;
          break;
        }
      }
    }
    return out;
  }

  clear(): void {
    this.cache.clear();
  }

  private columnOf(ci: number, ck: number): Uint8Array | null {
    const key = ck * this.src.grid.nx + ci;
    const have = this.cache.get(key);
    if (have !== undefined) {
      this.cache.delete(key);
      this.cache.set(key, have);
      return have;
    }
    const buf = new Uint8Array(this.src.grid.ny * 3);
    const col = this.src.column(ci, ck, buf) ? buf : null;
    this.cache.set(key, col);
    while (this.cache.size > this.maxColumns) this.cache.delete(this.cache.keys().next().value as number);
    return col;
  }
}
