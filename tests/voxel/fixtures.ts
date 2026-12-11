import type { VolumeGrid } from '../../src/geology/model';
import { AIR, FLAG_FRACTURED, GAS, GRANITE, REGOLITH, SANDSTONE, VOID, WATER, packOre } from '../../src/geology/materials';
import { tileOf } from '../../src/geology/volume';
import { HeightField } from '../../src/planetgen/heightField';

export const SEED = 1234;
export const SIZE = 256;

/** Gently rolling ground between 57.5 and 62.5 m. */
export const groundHeight = (x: number, z: number) => 60 + 2.5 * Math.sin(x / 23) * Math.cos(z / 31);

export function makeHeights(): HeightField {
  const h = new HeightField(SIZE, 2);
  for (let k = 0; k < h.n; k++) for (let i = 0; i < h.n; i++) h.setHeight(i, k, groundHeight(i * 2, k * 2));
  return h;
}

/** 64 × 64 columns of 20 cells, in 16 tiles of 16 × 16 columns. */
export const GRID: VolumeGrid = { cell: 4, nx: 64, nz: 64, ny: 20, yTop: 64, yBottom: -16, tile: 16, tilesX: 4, tilesZ: 4 };

const inBox = (v: number, lo: number, hi: number) => v >= lo && v <= hi;

/**
 * Known cells. Air above the surface (cell centre over the column centre's ground), then regolith to 4 m, sandstone
 * to 16 m and granite below, with these boxes (cell indices; j = 0 is the top cell, y 60 to 64):
 * - void cave: ci 20–23, ck 20–23, j 6–7 (x, z 80–96, y 32–40)
 * - fractured granite beside it: ci 24–25, ck 20–23, j 6–7 (x 96–104)
 * - gas: ci 30–31, ck 30–31, j 6 (x, z 120–128, y 36–40); water: ci 34, ck 30–31, j 6 (x 136–140)
 * - ore in sandstone, j 3 (y 48–52): grade 12 slot 1 at ci, ck 40–41 (x, z 160–168); grade 3 slot 2 at ci 44, ck 40
 * - a granite wall up to the surface: ci, ck 10–11, j 0–3 (x, z 40–48)
 */
export function pickCell(heights: HeightField, ci: number, ck: number, j: number): [number, number, number] {
  const yc = GRID.yTop - (j + 0.5) * GRID.cell;
  const hc = heights.height((ci + 0.5) * GRID.cell, (ck + 0.5) * GRID.cell);
  if (yc > hc) return [AIR, 0, 0];
  if (inBox(ci, 20, 23) && inBox(ck, 20, 23) && inBox(j, 6, 7)) return [VOID, 0, 0];
  if (inBox(ci, 24, 25) && inBox(ck, 20, 23) && inBox(j, 6, 7)) return [GRANITE, 0, FLAG_FRACTURED];
  if (inBox(ci, 30, 31) && inBox(ck, 30, 31) && j === 6) return [GAS, 0, 0];
  if (ci === 34 && inBox(ck, 30, 31) && j === 6) return [WATER, 0, 0];
  if (inBox(ci, 40, 41) && inBox(ck, 40, 41) && j === 3) return [SANDSTONE, packOre(1, 12), 0];
  if (ci === 44 && ck === 40 && j === 3) return [SANDSTONE, packOre(2, 3), 0];
  if (inBox(ci, 10, 11) && inBox(ck, 10, 11) && inBox(j, 0, 3)) return [GRANITE, 0, 0];
  const d = hc - yc;
  return d < 4 ? [REGOLITH, 0, 0] : d < 16 ? [SANDSTONE, 0, 0] : [GRANITE, 0, 0];
}

/** A volume over pickCell that behaves like VolumeReader: tiles can be marked not loaded, and load() loads them. */
export class FakeVolume {
  readonly grid = GRID;
  readonly unloaded = new Set<number>();
  readonly loads: number[][] = [];
  constructor(readonly heights: HeightField) {}
  isLoaded(t: number): boolean {
    return !this.unloaded.has(t);
  }
  async load(tiles: number[]): Promise<void> {
    this.loads.push([...tiles]);
    for (const t of tiles) this.unloaded.delete(t);
  }
  cell(ci: number, ck: number, j: number, out: Uint8Array): boolean {
    out[0] = out[1] = out[2] = 0;
    const g = this.grid;
    if (ci < 0 || ck < 0 || ci >= g.nx || ck >= g.nz || j < 0 || j >= g.ny) return true;
    if (this.unloaded.has(tileOf(g, ci, ck))) return false;
    const c = pickCell(this.heights, ci, ck, j);
    out[0] = c[0];
    out[1] = c[1];
    out[2] = c[2];
    return true;
  }
  column(ci: number, ck: number, out: Uint8Array): boolean {
    out.fill(0, 0, this.grid.ny * 3);
    const one = new Uint8Array(3);
    for (let j = 0; j < this.grid.ny; j++) {
      if (!this.cell(ci, ck, j, one)) return false;
      out.set(one, j * 3);
    }
    return true;
  }
}
