# Digging Engine Implementation Plan

> Work through the tasks in order. Each task ends with passing tests (or a passing build and a browser check for visual tasks) and a commit. Steps use checkboxes (`- [ ]`) for tracking.

**Goal:** Ground you can carve anywhere down to the bottom of the 500 m underground with the four dig tools, wearing the approved ground look with a fresh-cut finish on rock you cut, with the planet's natural caves, lava tubes and gas pockets visible and enterable, tried first in the viewer's 3D fly mode.

**Architecture:** A new `src/voxel/` module answers the solidity and material of any 1 m sample from the 2 m surface grid, the 4 m cells, deterministic fine detail and per-chunk dig grids; meshes 32 m chunks with naive surface nets in a background worker (main-thread fallback); and saves dig grids in IndexedDB. The terrain shader gains three-sided projection, fresh-cut, cave-wall and ore-glint terms and a hole mask, and one shader program serves both the carvable chunks (within about 100 m) and the height-grid tiles (beyond, with a skirt at the seam). The viewer's `View3D` streams carvable chunks around the camera and adds a dig toolbar, a dig report panel and the map's Player edits layer.

**Tech Stack:** TypeScript 5.7 (strict), Three.js 0.171 (WebGL2, `onBeforeCompile` shader injection), Vite 6 (ES module workers), Vitest 2, IndexedDB.

**Spec:** docs/design/digging-engine.md

## Global Constraints

- Carvable chunks are 32 m cubes sampled every 1 m, with one sample of margin on each side.
- Each dug chunk has a dig grid of 32 × 32 × 32 bytes: how much of each 1 m voxel has been removed, 0 to 255. Partial values keep cut surfaces smooth.
- Hand laser: 1.3 m bite at the hit point, up to 7 m away (the bite is the cut radius, as `TUNING.dig.radius` already has it). Charge: sphere of 4 to 8 m. Shaft borer: vertical cylinder 3 m across, cut downward over time. Mining vehicle: 4 m tunnel swept along its path.
- A cut removes only materials whose hardness is at or below the tool's tier; harder voxels stay.
- Dig report: volume of each material removed, ore units of each commodity (from the voxels' grade and fine-detail share), and whether the cut broke into gas, water or brine, or dug in fractured rock.
- Fine detail never moves material from one 4 m cell to another: the planet file decides what is where, and detail only adds texture. Same planet, same sample, same answer.
- The same solidity function answers collision queries on the main thread, so what collides is what is drawn.
- Every chunk mesh is closed (each triangle edge shared by exactly two triangles), and neighbouring chunks share their boundary vertices exactly.
- Chunks within about 100 m of the camera are meshed, nearest first. Chunks fully below the surface are only built within about 64 m. Chunks are dropped beyond about 130 m.
- The height-grid tiles draw from about 100 m out to the horizon, with a skirt where they meet the carvable chunks, so no gap shows.
- A chunk whose underground tiles are not loaded waits rather than meshing wrong.
- 8 material slots per chunk. When a chunk holds more, the rarest extras borrow the look of their most similar material in the chunk. The dig report still names the true material.
- Up-facing ground that has not been dug looks the same on carvable chunks as on height-grid tiles.
- Cut rock: true, brighter colour, no dust, no regolith tint, faint marks sized to the tool (laser cups, smooth borer and vehicle curves, shattered charge faces). Natural cave walls: plain rock without surface dust. Ore glints in the commodity colour on exposed rock, denser at higher grade; buried ore stays hidden.
- Surface rocks whose ground is cut away are removed.
- Dig grids are compressed per chunk and stored in IndexedDB, keyed by planet id, generator version and chunk. The planet file is never changed. Digs saved under an older generator version are set aside, not applied, and the viewer says so and offers to clear them.
- Worker fails or times out: meshing falls back to the main thread and the reason is logged. IndexedDB unavailable: digging works but is not saved, and the viewer says so once.
- The shader keeps its compile discipline: per-slot GLSL is unrolled, noise calls are shared, one Voronoi call per pixel.
- Budgets: 60 fps on the laptop GTX 1650 Ti at High; shader compile time no more than 10% above today's 8.2 s on storm-1002, measured with the compile timing script the controller provides; re-meshing one chunk after a carve under 5 ms in the worker; a carve shows on screen within 2 frames.
- "There is no such thing as straight lines in nature": no straight seams, planes or bands in anything visible.
- Deterministic: no `Math.random` in anything that affects solidity, materials or ore.
- All tuning numbers live in `src/data/tuning.ts`.
- `src/voxel/` imports nothing from `src/viewer/`, and uses no browser APIs outside `worker.ts`, `client.ts` and `store.ts`.
- Stage files by name; never `git add -A` or `git add .`.
- No attribution to any assistant or tool anywhere: no Co-Authored-By lines, no "generated with" lines, no tool-named folders.
- Commits go on `main` with plain conventional messages. The last task pushes `main` to origin.

## File map

| File | Job |
|---|---|
| Modify `src/data/tuning.ts` | `voxel`, `tools` and `carvedLook` tuning blocks |
| Create `src/voxel/detail.ts` | `CellLookup`, `isOpen`, smooth cell blending, wall roughness, ore share |
| Create `src/voxel/solidity.ts` | `naturalSample`, `SolidityField` (collision query), `CellBlock`, `fillChunkSamples`, `raycastSolid`, chunk sample layout |
| Create `src/voxel/digGrid.ts` | Chunk keys, `DigGrids`, tool codes, grid compression, `meshesUsing` |
| Create `src/voxel/tools.ts` | The four cut shapes, coverage, hardness, `applyCut` and the dig report, `mergeReports` |
| Create `src/voxel/mesher.ts` | `digInput`, naive surface nets `meshChunk` with slot weights, fresh-cut, cave, glint and under-tint attributes |
| Create `src/voxel/chunks.ts` | `ChunkStreamer` (which chunks around the camera, nearest first, when to drop), `seamSkirt`, `holeMask` |
| Create `src/voxel/builder.ts` | `VoxelWorld`, `GroundGrid` (undug ground look as the height-grid tiles build it), `ChunkBuilder` with cached natural samples, `tilesForChunk` |
| Create `src/voxel/worker.ts` | The background worker: owns its tiles and dig grid copies, builds meshes |
| Create `src/voxel/client.ts` | `VoxelClient`: main-thread side of the worker, timeout and main-thread fallback |
| Create `src/voxel/store.ts` | `KvBackend`, `MemoryKv`, `openIdbKv`, `DigStore` |
| Modify `src/render/chunkGeometry.ts` | Export `materialWarp`; zero `cut` and `glint` arrays for height-grid chunks |
| Modify `src/render/terrainShader.ts` | Three-sided projection, fresh cut, tool marks, cave walls, ore glints, hole test |
| Modify `src/render/terrainMaterial.ts` | True-colour slot uniforms, carved-look world uniforms, hole uniforms, `holeMaterial`, `createHoleDepthMaterial` |
| Create `src/viewer/carvable.ts` | `CarvableLayer` (carvable meshes, ready columns, hole texture, seam skirt), `meshGeometry`, `keepRocks` |
| Create `src/viewer/digReport.ts` | `reportLines` for the dig report panel, `editPoints` for the map |
| Modify `src/viewer/view3d.ts` | Carvable chunks, hole-aware height grid, cave mode, carving, rocks over cut ground, dig toolbar input, borer and vehicle |
| Modify `src/viewer/mapView.ts` | Player edits layer |
| Modify `src/viewer/main.ts` | Planet bytes and dig grids per planet, toolbar, report panel, edits layer, saving and messages |
| Modify `viewer.html`, `src/viewer/viewer.css` | Dig toolbar, report panel, dig message banner, Player edits checkbox |
| Modify `README.md` | Digging section |
| Tests `tests/voxel/*.test.ts`, `tests/voxel/fixtures.ts` | One test file per voxel module, plus a small known world |
| Tests `tests/render/terrainMaterial.test.ts`, `tests/render/chunkGeometry.test.ts` | Shader inputs and discipline, height-grid attributes |
| Tests `tests/viewer/carvable.test.ts`, `tests/viewer/digReport.test.ts` | Carvable layer streaming and hole mask, rock removal, report lines |

---

### Task 1: Tuning, fine detail and solidity

**Files:**
- Modify: `src/data/tuning.ts` (add three blocks before the closing `} as const;` at line 61)
- Create: `src/voxel/detail.ts`, `src/voxel/solidity.ts`
- Test: `tests/voxel/fixtures.ts`, `tests/voxel/solidity.test.ts`

**Interfaces:**
- Consumes:
  - `HeightField` (`src/planetgen/heightField.ts:12`): `height(x, z): number`, `size`, `spacing`, `n`, `setHeight(i, k, m)`
  - `VolumeGrid` (`src/geology/model.ts:16`): `{ cell, nx, nz, ny, yTop, yBottom, tile, tilesX, tilesZ }`; cell j of a column spans `yTop − (j+1)·cell` to `yTop − j·cell`
  - `VolumeReader.cell(ci, ck, j, out): boolean` (`src/geology/volume.ts:275`): writes `[material, ore, flags]`, returns false when the tile is not loaded, writes zeros (air) outside the grid
  - Materials (`src/geology/materials.ts`): `AIR`, `REGOLITH`, `MATERIALS`, `FLAG_FRACTURED`, `oreGrade`, `packOre`
  - `valueNoise3(x, y, z, seed): number` in [0, 1] (`src/world/noise.ts:28`)
- Produces:
  - `TUNING.voxel`, `TUNING.tools`, `TUNING.carvedLook`
  - `detail.ts`: `interface CellLookup { readonly grid: VolumeGrid; cell(ci: number, ck: number, j: number, out: Uint8Array): boolean }`, `isOpen(m: number): boolean`, `blendCells(cells: CellLookup, x: number, y: number, z: number): number`, `roughness(x: number, y: number, z: number, seed: number, fractured: boolean): number`, `oreShare(x: number, y: number, z: number, seed: number, grade: number): number`
  - `solidity.ts`: `CHUNK` (32), `N` (34), `sampleIndex(lx: number, ly: number, lz: number): number`, `interface Vec3 { x: number; y: number; z: number }`, `interface RemovalLookup { removal(ix: number, iy: number, iz: number): number }`, `NO_DIGS`, `interface NaturalSample { solidity: number; material: number; cell: number; ore: number; share: number; flags: number }`, `newSample(): NaturalSample`, `naturalSample(heights: HeightField, cells: CellLookup, seed: number, x: number, y: number, z: number, out: NaturalSample): boolean`, `class SolidityField { constructor(heights: HeightField, cells: CellLookup, seed: number, digs?: RemovalLookup); natural(x, y, z, out): boolean; voxel(ix, iy, iz): number; solidity(x, y, z): number }`, `class CellBlock implements CellLookup { static forChunk(src: CellLookup, cx: number, cy: number, cz: number): CellBlock | null; hasOpen(): boolean }`, `interface ChunkSamples { natural: Float32Array; material: Uint8Array; cell: Uint8Array; ore: Uint8Array; share: Uint8Array }`, `newChunkSamples(): ChunkSamples`, `fillChunkSamples(heights, cells, seed, cx, cy, cz, out: ChunkSamples, block?: CellBlock): boolean`, `raycastSolid(field: { solidity(x: number, y: number, z: number): number }, o: Vec3, d: Vec3, maxDist: number, step?: number): (Vec3 & { dist: number }) | null`

Sample layout used by every later task: voxel (ix, iy, iz) is the 1 m cube with its low corner at (ix, iy, iz), sampled at its centre (ix + 0.5, iy + 0.5, iz + 0.5). Chunk (cx, cy, cz) owns voxels `cx·32 … cx·32 + 31` on each axis. A chunk's samples run over local indices −1 to 32 on each axis (`N = 34`), stored with x fastest: `sampleIndex(lx, ly, lz) = ((lz + 1)·N + (ly + 1))·N + (lx + 1)`.

- [ ] **Step 1: Add the tuning blocks**

In `src/data/tuning.ts`, insert before the closing `} as const;` (after `ui: { toastCooldown: 2.5 },`):

```ts
  voxel: {
    chunk: 32,              // m, side of a carvable chunk, sampled every 1 m
    surfaceRamp: 2,         // m over which solidity goes from +1 to −1 across the surface (at least 1 m, so the surface stays exact)
    roughness: 0.5,         // wall roughness beside open cells, solidity units (tune by eye)
    fracturedRoughness: 0.8, // the same on fractured rock (tune by eye)
    wallBias: 0.15,         // how far open space eats into the rock beside it, solidity units (tune by eye)
    roughScale: 0.55,       // 1/m, frequency of the wall roughness noise (tune by eye)
    oreScale: 0.7,          // 1/m, frequency of the ore texture noise (tune by eye)
    oreBase: 0.25,          // share of an ore cell's voxels that carry ore before grade counts
    orePerGrade: 0.04,      // extra share per grade point
    oreSoft: 0.15,          // noise width over which a voxel goes from no ore to full
    buildRadius: 100,       // m, carvable chunks are meshed within this distance, nearest first
    undergroundRadius: 64,  // m, chunks fully below the surface are only meshed within this distance
    dropRadius: 130,        // m, chunks are dropped beyond this distance
    dugRadius: 300,         // m, surface chunks of dug columns stay carvable within this distance, so digs show from afar
    caveDepth: 1.5,         // m below the surface where a natural wall counts as a cave wall
    seamSkirt: 3,           // m, depth of the skirt where the height-grid tiles meet the carvable chunks
    holeWindow: 32,         // chunk columns per side of the height-grid hole mask around the camera
    workerTimeoutMs: 8000,  // ms of worker silence, with requests waiting, before meshing falls back to the main thread
    remeshMs: 5,            // ms, budget for re-meshing one chunk after a carve
    raymarchStep: 0.25,     // m between solidity probes when aiming a tool
  },
  tools: {
    edge: 1,                                          // m over which a cut shape's edge removes partially
    tiers: 5,                                         // hardness tiers a tool can have
    laser: { radius: 1.3, reach: 7 },                 // m: 1.3 m bite (radius) at the hit point, up to 7 m away
    charge: { minSize: 4, maxSize: 8, reach: 60 },    // m: sphere diameter 4 to 8; how far a charge can be placed
    borer: { radius: 1.5, rate: 2, maxDepth: 500 },   // m: 3 m across; m per second of boring in the viewer; deepest shaft
    vehicle: { radius: 2, step: 1 },                  // m: 4 m tunnel; travel between cuts
  },
  carvedLook: {
    freshBright: 1.25,   // cut rock brightness over its true colour (tune by eye)
    markStrength: 1,     // relief of the tool marks on cut rock (tune by eye)
    glintScale: 9,       // ore glint specks per metre (tune by eye)
  },
```

- [ ] **Step 2: Write the test world and the failing test**

Create `tests/voxel/fixtures.ts`:

```ts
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
```

Create `tests/voxel/solidity.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/core/random';
import { AIR } from '../../src/geology/materials';
import { tileOf } from '../../src/geology/volume';
import { blendCells, isOpen, oreShare } from '../../src/voxel/detail';
import {
  CHUNK, CellBlock, N, SolidityField, fillChunkSamples, naturalSample, newChunkSamples, newSample, raycastSolid, sampleIndex,
} from '../../src/voxel/solidity';
import { FakeVolume, GRID, SEED, makeHeights, pickCell } from './fixtures';

const heights = makeHeights();
const vol = new FakeVolume(heights);

/** The cell a sample belongs to, with air below the surface filled from the cells under it. */
function ownCell(x: number, y: number, z: number): [number, number, number] {
  const ci = Math.floor(x / GRID.cell), ck = Math.floor(z / GRID.cell);
  let j = Math.floor((GRID.yTop - y) / GRID.cell);
  let c = pickCell(heights, ci, ck, j);
  for (let n = 0; c[0] === AIR && n < 2; n++) c = pickCell(heights, ci, ck, ++j);
  return c;
}

/** Where a line of samples first turns open, scanning from `from` towards `to` along x at height y. */
function crossing(from: number, to: number, y: number, z: number): number {
  const s = newSample(), dir = Math.sign(to - from);
  for (let x = from; dir > 0 ? x <= to : x >= to; x += 0.05 * dir) {
    naturalSample(heights, vol, SEED, x, y, z, s);
    if (s.solidity <= 0) return x;
  }
  return NaN;
}

const std = (v: number[]) => {
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length);
};

describe('natural solidity', () => {
  it('is air above the ground, rock below it, and crosses zero at the surface height', () => {
    const s = newSample();
    for (const [x, z] of [[17.5, 33.5], [100.5, 200.5], [233.5, 9.5]]) {
      const h = heights.height(x, z);
      expect(naturalSample(heights, vol, SEED, x, h + 3, z, s)).toBe(true);
      expect(s.solidity).toBe(-1);
      naturalSample(heights, vol, SEED, x, h - 3, z, s);
      expect(s.solidity).toBe(1);
      naturalSample(heights, vol, SEED, x, h - 0.5, z, s);
      expect(s.solidity).toBeCloseTo(0.25, 6);
    }
  });

  it('gives the same answer every time, from any instance', () => {
    const other = new FakeVolume(makeHeights());
    const a = newSample(), b = newSample(), r = mulberry32(3);
    for (let n = 0; n < 3000; n++) {
      const x = r() * 250, y = 20 + r() * 45, z = r() * 250;
      naturalSample(heights, vol, SEED, x, y, z, a);
      naturalSample(other.heights, other, SEED, x, y, z, b);
      expect(b).toEqual(a);
    }
  });

  it('never moves material from one 4 m cell to another', () => {
    const s = newSample(), r = mulberry32(7);
    let open = 0, solid = 0;
    for (let n = 0; n < 20000; n++) {
      const wide = n % 2 === 0;
      const x = wide ? 4 + r() * 248 : 74 + r() * 30;
      const z = wide ? 4 + r() * 248 : 74 + r() * 30;
      const y = wide ? 10 + r() * 55 : 28 + r() * 16;
      naturalSample(heights, vol, SEED, x, y, z, s);
      const c = ownCell(x, y, z);
      if (isOpen(c[0])) {
        expect(s.solidity).toBe(-1);
        expect(s.material).toBe(0);
        open++;
      } else if (s.solidity > 0) {
        expect(s.material).toBe(c[0]);
        expect(s.ore).toBe(c[1]);
        solid++;
      }
    }
    expect(open).toBeGreaterThan(500);
    expect(solid).toBeGreaterThan(5000);
  });

  it('keeps rock exactly solid where no open cell is near', () => {
    const s = newSample();
    for (const [x, y, z] of [[30.5, 30.5, 200.5], [210.5, 10.5, 60.5], [150.5, 45.5, 30.5]]) {
      expect(blendCells(vol, x, y, z)).toBe(1);
      naturalSample(heights, vol, SEED, x, y, z, s);
      expect(s.solidity).toBe(1);
    }
  });

  it('rounds and roughens walls beside a void, only on the rock side', () => {
    const plain: number[] = [];
    for (let z = 80.2; z < 96; z += 0.3) plain.push(crossing(74, 80, 35.5, z));
    expect(plain.every((x) => x >= 76 && x <= 80.001)).toBe(true);
    expect(Math.max(...plain) - Math.min(...plain)).toBeGreaterThan(0.3);
  });

  it('gives fractured rock rougher walls', () => {
    const plain: number[] = [], broken: number[] = [];
    for (const y of [33.5, 37.5])
      for (let z = 80.2; z < 96; z += 0.3) {
        plain.push(80 - crossing(74, 80, y, z));
        broken.push(crossing(102, 96, y, z) - 96);
      }
    expect(broken.every((d) => d >= 0 && d <= 4)).toBe(true);
    expect(std(broken)).toBeGreaterThan(std(plain));
  });

  it('puts ore only in ore cells, more and fuller at higher grade', () => {
    const s = newSample();
    const count = (x0: number, z0: number) => {
      let n = 0, sum = 0;
      for (let x = x0 + 0.5; x < x0 + 4; x++)
        for (let z = z0 + 0.5; z < z0 + 4; z++)
          for (let y = 48.5; y < 52; y++) {
            naturalSample(heights, vol, SEED, x, y, z, s);
            expect(s.ore).not.toBe(0);
            if (s.share > 0) n++;
            sum += s.share;
          }
      return { n, sum };
    };
    const rich = count(160, 160), poor = count(176, 160);
    expect(rich.n).toBeGreaterThan(poor.n);
    expect(rich.sum).toBeGreaterThan(poor.sum);
    for (const [x, y, z] of [[158.5, 50.5, 161.5], [165.5, 50.5, 168.5]]) {
      naturalSample(heights, vol, SEED, x, y, z, s);
      expect(s.ore).toBe(0);
      expect(s.share).toBe(0);
    }
    const r = mulberry32(9);
    for (let n = 0; n < 200; n++) {
      const x = r() * 200, y = r() * 60, z = r() * 200;
      expect(oreShare(x, y, z, SEED, 12)).toBeGreaterThanOrEqual(oreShare(x, y, z, SEED, 3));
    }
  });

  it('waits for tiles that are not loaded', () => {
    const v2 = new FakeVolume(heights);
    v2.unloaded.add(tileOf(GRID, 5, 5));
    const s = newSample();
    expect(naturalSample(heights, v2, SEED, 22.5, 40.5, 22.5, s)).toBe(false);
    expect(new SolidityField(heights, v2, SEED).solidity(22.5, 40.5, 22.5)).toBeNaN();
    expect(fillChunkSamples(heights, v2, SEED, 0, 1, 0, newChunkSamples())).toBe(false);
    expect(CellBlock.forChunk(v2, 0, 1, 0)).toBeNull();
    expect(naturalSample(heights, v2, SEED, 22.5, 80, 22.5, s)).toBe(true);
  });

  it('subtracts digging and interpolates between voxel centres as the mesh does', () => {
    const digs = { removal: (ix: number, iy: number, iz: number) => (iy === 40 && iz === 30 ? (ix === 30 ? 255 : ix === 31 ? 128 : 0) : 0) };
    const f = new SolidityField(heights, vol, SEED, digs);
    expect(f.voxel(30, 40, 30)).toBe(-1);
    const s = newSample();
    f.natural(31.5, 40.5, 30.5, s);
    expect(f.voxel(31, 40, 30)).toBeCloseTo(Math.max(-1, s.solidity - 256 / 255), 9);
    expect(f.solidity(30.5, 40.5, 30.5)).toBe(f.voxel(30, 40, 30));
    expect(f.solidity(31, 40.5, 30.5)).toBeCloseTo((f.voxel(30, 40, 30) + f.voxel(31, 40, 30)) / 2, 9);
  });

  it('fills chunk samples exactly as point samples', () => {
    const out = newChunkSamples();
    expect(fillChunkSamples(heights, vol, SEED, 2, 1, 2, out)).toBe(true);
    const s = newSample(), r = mulberry32(11);
    for (let n = 0; n < 400; n++) {
      const lx = Math.floor(r() * N) - 1, ly = Math.floor(r() * N) - 1, lz = Math.floor(r() * N) - 1;
      naturalSample(heights, vol, SEED, 2 * CHUNK + lx + 0.5, CHUNK + ly + 0.5, 2 * CHUNK + lz + 0.5, s);
      const i = sampleIndex(lx, ly, lz);
      expect(out.natural[i]).toBe(Math.fround(s.solidity));
      expect(out.material[i]).toBe(s.material);
      expect(out.cell[i]).toBe(s.cell);
      expect(out.ore[i]).toBe(s.ore);
      expect(out.share[i]).toBe(Math.round(s.share * 255));
    }
  });

  it('finds the ground with a ray where the mesh puts it', () => {
    const f = new SolidityField(heights, vol, SEED);
    const hit = raycastSolid(f, { x: 50.5, y: 80, z: 70.5 }, { x: 0, y: -1, z: 0 }, 40);
    expect(hit).not.toBeNull();
    expect(hit!.y).toBeCloseTo(heights.height(50.5, 70.5), 2);
    expect(raycastSolid(f, { x: 50.5, y: 80, z: 70.5 }, { x: 0, y: 1, z: 0 }, 40)).toBeNull();
  });
});
```

- [ ] **Step 3: Run it to see it fail**

Run: `npx vitest run tests/voxel/solidity.test.ts`
Expected: FAIL, `Failed to resolve import "../../src/voxel/detail"` (the module does not exist yet).

- [ ] **Step 4: Write `src/voxel/detail.ts`**

```ts
import { TUNING as T } from '../data/tuning';
import { MATERIALS } from '../geology/materials';
import type { VolumeGrid } from '../geology/model';
import { valueNoise3 } from '../world/noise';

/** Reads one 4 m cell. VolumeReader and CellBlock both do. */
export interface CellLookup {
  readonly grid: VolumeGrid;
  /** Writes [material, ore, flags] of cell j (0 = top) of column (ci, ck) into out; false when its tile is not loaded. */
  cell(ci: number, ck: number, j: number, out: Uint8Array): boolean;
}

const OPEN = new Uint8Array(256);
for (const m of Object.values(MATERIALS)) if (m.id !== 0 && !m.solid) OPEN[m.id] = 1;

/** Open space inside the ground: caves, water, brine and gas. Air is not: above the surface, the surface grid decides. */
export const isOpen = (m: number): boolean => OPEN[m] === 1;

const SEED_ROUGH = 0x5f3759df;
const SEED_ORE = 0x2c1b3c6d;
/** Cells within this many cell widths of a point share in its blend, weighted by a tent, so the blend is smooth. */
const REACH = 1.5;
const tmp = new Uint8Array(3);
const wx = new Float64Array(3), wy = new Float64Array(3), wz = new Float64Array(3);

function tent(out: Float64Array, u: number, i0: number): void {
  for (let a = 0; a < 3; a++) out[a] = Math.max(0, 1 - Math.abs(i0 - 1 + a - u) / REACH);
}

/**
 * The cells around a point, blended: each of the 27 nearest cells counts +1 when solid (air counts as solid, as the
 * surface grid trims it) and −1 when open, weighted by a tent 1.5 cells wide around the point. Exactly 1 when no open
 * cell has any weight, so rock far from caves stays exactly solid; NaN when a tile is not loaded.
 */
export function blendCells(cells: CellLookup, x: number, y: number, z: number): number {
  const g = cells.grid;
  const u = x / g.cell - 0.5, v = (g.yTop - y) / g.cell - 0.5, w = z / g.cell - 0.5;
  const i0 = Math.round(u), j0 = Math.round(v), k0 = Math.round(w);
  tent(wx, u, i0);
  tent(wy, v, j0);
  tent(wz, w, k0);
  let sum = 0, total = 0, open = false;
  for (let c = 0; c < 3; c++)
    for (let b = 0; b < 3; b++)
      for (let a = 0; a < 3; a++) {
        const wgt = wx[a] * wy[b] * wz[c];
        if (wgt === 0) continue;
        if (!cells.cell(i0 - 1 + a, k0 - 1 + c, j0 - 1 + b, tmp)) return NaN;
        total += wgt;
        if (OPEN[tmp[0]] === 1) {
          open = true;
          sum -= wgt;
        } else sum += wgt;
      }
  return open ? sum / total : 1;
}

/** Signed wall roughness at a point in solidity units: two octaves of seeded noise, stronger on fractured rock. */
export function roughness(x: number, y: number, z: number, seed: number, fractured: boolean): number {
  const f = T.voxel.roughScale, s = (seed ^ SEED_ROUGH) | 0;
  const n = 0.65 * valueNoise3(x * f, y * f, z * f, s) + 0.35 * valueNoise3(x * f * 2.3, y * f * 2.3, z * f * 2.3, s + 1);
  return (n - 0.5) * 2 * (fractured ? T.voxel.fracturedRoughness : T.voxel.roughness);
}

/**
 * How much of the voxel at a point inside an ore cell of this grade carries ore, 0 to 1. Seeded noise picks the
 * voxels; a higher grade lowers the threshold, so a rich cell has more ore voxels and fuller ones, at every point.
 */
export function oreShare(x: number, y: number, z: number, seed: number, grade: number): number {
  if (grade <= 0) return 0;
  const f = T.voxel.oreScale;
  const q = valueNoise3(x * f, y * f, z * f, (seed ^ SEED_ORE) | 0);
  const t = 1 - (T.voxel.oreBase + T.voxel.orePerGrade * grade);
  const k = Math.max(0, Math.min(1, (q - t) / T.voxel.oreSoft));
  return k * k * (3 - 2 * k);
}
```

- [ ] **Step 5: Write `src/voxel/solidity.ts`**

```ts
import { TUNING as T } from '../data/tuning';
import { AIR, FLAG_FRACTURED, REGOLITH, oreGrade } from '../geology/materials';
import type { VolumeGrid } from '../geology/model';
import type { HeightField } from '../planetgen/heightField';
import { blendCells, isOpen, oreShare, roughness, type CellLookup } from './detail';

/** Side of a carvable chunk in 1 m voxels. */
export const CHUNK = T.voxel.chunk;
/** Samples per axis of a chunk: local −1 to CHUNK, one sample of margin on each side. */
export const N = CHUNK + 2;
/** Index of local sample (lx, ly, lz), each −1 to CHUNK, with x fastest. */
export const sampleIndex = (lx: number, ly: number, lz: number): number => ((lz + 1) * N + (ly + 1)) * N + (lx + 1);

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Removal (0 to 255) of the 1 m voxel with world index (ix, iy, iz). DigGrids implements it. */
export interface RemovalLookup {
  removal(ix: number, iy: number, iz: number): number;
}

export const NO_DIGS: RemovalLookup = { removal: () => 0 };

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
  const b = blendCells(cells, x, y, z);
  if (Number.isNaN(b)) return false;
  const s = b >= 1 ? 1 : b + (roughness(x, y, z, seed, (own[2] & FLAG_FRACTURED) !== 0) - T.voxel.wallBias) * Math.min(1, 1 - b);
  out.solidity = Math.max(-1, Math.min(surf, s));
  out.material = m;
  out.ore = own[1];
  out.share = own[1] ? oreShare(x, y, z, seed, oreGrade(own[1])) : 0;
  return true;
}

/** Solidity with digging. Its point query interpolates voxel centres the way the mesh does, so it is the collision query. */
export class SolidityField {
  private readonly s = newSample();

  constructor(readonly heights: HeightField, readonly cells: CellLookup, readonly seed: number, readonly digs: RemovalLookup = NO_DIGS) {}

  natural(x: number, y: number, z: number, out: NaturalSample): boolean {
    return naturalSample(this.heights, this.cells, this.seed, x, y, z, out);
  }

  /** Solidity of voxel (ix, iy, iz) at its centre after digging; NaN when its tiles are not loaded. */
  voxel(ix: number, iy: number, iz: number): number {
    if (!this.natural(ix + 0.5, iy + 0.5, iz + 0.5, this.s)) return NaN;
    return Math.max(-1, this.s.solidity - (2 * this.digs.removal(ix, iy, iz)) / 255);
  }

  /** Solidity at any point: trilinear between the eight voxel centres around it, as the mesh sees it. NaN when not loaded. */
  solidity(x: number, y: number, z: number): number {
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

  /** The block for chunk (cx, cy, cz): the blend reaches 1.5 cells (6 m) past each sample, and air below the surface 2 cells down. Null when a tile is missing. */
  static forChunk(src: CellLookup, cx: number, cy: number, cz: number): CellBlock | null {
    const g = src.grid, pad = 7;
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

/** Natural samples of chunk (cx, cy, cz) at its voxel centres, local −1 to CHUNK. False when a tile is not loaded. */
export function fillChunkSamples(
  heights: HeightField, cells: CellLookup, seed: number, cx: number, cy: number, cz: number, out: ChunkSamples, block?: CellBlock,
): boolean {
  const b = block ?? CellBlock.forChunk(cells, cx, cy, cz);
  if (!b) return false;
  const s = newSample();
  const x0 = cx * CHUNK + 0.5, y0 = cy * CHUNK + 0.5, z0 = cz * CHUNK + 0.5;
  let i = 0;
  for (let lz = -1; lz <= CHUNK; lz++)
    for (let ly = -1; ly <= CHUNK; ly++)
      for (let lx = -1; lx <= CHUNK; lx++, i++) {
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
```

- [ ] **Step 6: Run the test to see it pass**

Run: `npx vitest run tests/voxel/solidity.test.ts`
Expected: PASS, 11 tests. If "rounds and roughens walls" or "fractured rock" fails only on the spread numbers, raise `TUNING.voxel.roughness` / `fracturedRoughness` slightly rather than loosening the test; never let samples in an open cell turn solid.

- [ ] **Step 7: Run the whole suite and the type check**

Run: `npx vitest run` then `npx tsc --noEmit`
Expected: all tests pass; no type errors.

- [ ] **Step 8: Commit**

```bash
git add src/data/tuning.ts src/voxel/detail.ts src/voxel/solidity.ts tests/voxel/fixtures.ts tests/voxel/solidity.test.ts
git commit -m "feat(voxel): solidity of any 1 m sample with fine detail and ore share"
```

---

### Task 2: Dig grids, the four tools and the dig report

**Files:**
- Create: `src/voxel/digGrid.ts`, `src/voxel/tools.ts`
- Test: `tests/voxel/digGrid.test.ts`, `tests/voxel/tools.test.ts`

**Interfaces:**
- Consumes (Task 1): `CHUNK`, `Vec3`, `RemovalLookup`, `SolidityField` (`natural`, `cells.grid.yBottom`), `newSample`; `tests/voxel/fixtures.ts` (`FakeVolume`, `SEED`, `makeHeights`); materials `MATERIALS` (`hardness`), `GAS`, `WATER`, `BRINE`, `FLAG_FRACTURED`, `oreSlot`, `oreGrade`; `TUNING.tools`, `TUNING.geology.tonnesPerGrade`, `TUNING.geology.cell`; `firstDiff` from `tests/helpers.ts`
- Produces:
  - `digGrid.ts`: `GRID_BYTES` (32768), `type ToolId = 'laser' | 'charge' | 'borer' | 'vehicle'`, `TOOL_CODE: Record<ToolId, number>` (laser 1, charge 2, borer 3, vehicle 4), `interface DigChunk { removal: Uint8Array; tool: Uint8Array }`, `newDigChunk(): DigChunk`, `chunkKey(cx, cy, cz): string`, `parseChunkKey(key): [number, number, number]`, `columnKey(cx, cz): string`, `voxelIndex(lx, ly, lz): number`, `class DigGrids implements RemovalLookup { size; keys(): string[]; has(key): boolean; chunk(key): DigChunk | undefined; put(key, c: DigChunk): void; delete(key): void; clear(): void; removal(ix, iy, iz): number; tool(ix, iy, iz): number; raise(ix, iy, iz, value: number, tool: number): boolean; columns(): Set<string> }`, `compressGrid(g: Uint8Array): Uint8Array`, `decompressGrid(b: Uint8Array, length?: number): Uint8Array`, `encodeChunk(c: DigChunk): Uint8Array`, `decodeChunk(b: Uint8Array): DigChunk`, `meshesUsing(ix, iy, iz, out: Set<string>): void`
  - `tools.ts`: `type CutShape = { kind: 'sphere'; c: Vec3; r: number } | { kind: 'cylinder'; x: number; z: number; r: number; top: number; bottom: number } | { kind: 'capsule'; a: Vec3; b: Vec3; r: number }`, `interface Cut { tool: ToolId; tier: number; shape: CutShape }`, `laserCut(hit: Vec3, tier: number): Cut`, `chargeCut(centre: Vec3, size: number, tier: number): Cut`, `borerCut(x: number, z: number, top: number, bottom: number, tier: number): Cut`, `vehicleCut(a: Vec3, b: Vec3, tier: number): Cut`, `coverage(s: CutShape, x: number, y: number, z: number): number`, `shapeBounds(s: CutShape): { min: Vec3; max: Vec3 }`, `interface DigReport { tool: ToolId; tier: number; removed: Record<number, number>; ore: number[]; gas: boolean; water: boolean; brine: boolean; fractured: boolean; blocked: number; hardest: number; changed: string[]; remesh: string[]; incomplete: boolean }`, `applyCut(cut: Cut, field: SolidityField, digs: DigGrids, commodities: number): DigReport`, `mergeReports(a: DigReport, b: DigReport): DigReport`

Chunk key format everywhere: `"cx,cy,cz"`; column key: `"cx,cz"`. Within a dig grid, local voxel (lx, ly, lz) is at `(lz·32 + ly)·32 + lx`.

- [ ] **Step 1: Write the failing tests**

Create `tests/voxel/digGrid.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/core/random';
import {
  DigGrids, GRID_BYTES, TOOL_CODE, chunkKey, compressGrid, decodeChunk, decompressGrid, encodeChunk, meshesUsing, newDigChunk, parseChunkKey, voxelIndex,
} from '../../src/voxel/digGrid';
import { firstDiff } from '../helpers';

describe('dig grids', () => {
  it('names chunks by key, negative ones too', () => {
    expect(chunkKey(-1, 0, 3)).toBe('-1,0,3');
    expect(parseChunkKey('-1,0,3')).toEqual([-1, 0, 3]);
    expect(() => parseChunkKey('1,2')).toThrow(/chunk key/);
  });

  it('raises removal per voxel, across chunk edges', () => {
    const d = new DigGrids();
    expect(d.removal(-1, 5, 40)).toBe(0);
    expect(d.raise(-1, 5, 40, 200, TOOL_CODE.laser)).toBe(true);
    expect(d.raise(-1, 5, 40, 100, TOOL_CODE.charge)).toBe(false);
    expect(d.removal(-1, 5, 40)).toBe(200);
    expect(d.tool(-1, 5, 40)).toBe(TOOL_CODE.laser);
    expect(d.keys()).toEqual(['-1,0,1']);
    expect(d.chunk('-1,0,1')!.removal[voxelIndex(31, 5, 8)]).toBe(200);
    expect(d.removal(0, 5, 40)).toBe(0);
    expect([...d.columns()]).toEqual(['-1,1']);
    expect(() => d.put('0,0,0', { removal: new Uint8Array(3), tool: new Uint8Array(3) })).toThrow(/32768/);
  });

  it('compresses grids without loss', () => {
    const r = mulberry32(5);
    const sparse = new Uint8Array(GRID_BYTES);
    for (let i = 0; i < 2000; i++) sparse[Math.floor(r() * GRID_BYTES)] = 1 + Math.floor(r() * 255);
    for (const g of [new Uint8Array(GRID_BYTES), new Uint8Array(GRID_BYTES).fill(255), sparse]) expect(firstDiff(decompressGrid(compressGrid(g)), g)).toBe(-1);
    expect(compressGrid(new Uint8Array(GRID_BYTES)).length).toBeLessThanOrEqual(256);
    expect(() => decompressGrid(new Uint8Array([0, 255]))).toThrow(/corrupt/);
    expect(() => decompressGrid(new Uint8Array([0]))).toThrow(/corrupt/);
  });

  it('encodes a whole chunk, removal and tool marks', () => {
    const c = newDigChunk();
    c.removal[7] = 9;
    c.tool[7] = TOOL_CODE.charge;
    const back = decodeChunk(encodeChunk(c));
    expect(firstDiff(back.removal, c.removal)).toBe(-1);
    expect(firstDiff(back.tool, c.tool)).toBe(-1);
    expect(() => decodeChunk(new Uint8Array([9, 0, 0, 0, 0]))).toThrow(/format/);
  });

  it('lists every chunk mesh that reads a voxel', () => {
    const s = new Set<string>();
    meshesUsing(5, 40, 70, s);
    expect([...s]).toEqual(['0,1,2']);
    s.clear();
    meshesUsing(32, 40, 70, s);
    expect([...s].sort()).toEqual(['0,1,2', '1,1,2']);
    s.clear();
    meshesUsing(31, 63, 64, s);
    expect(s.size).toBe(8);
  });
});
```

Create `tests/voxel/tools.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { GRANITE, REGOLITH, SANDSTONE, oreGrade, oreSlot } from '../../src/geology/materials';
import { DigGrids } from '../../src/voxel/digGrid';
import { SolidityField, newSample } from '../../src/voxel/solidity';
import { applyCut, borerCut, chargeCut, coverage, laserCut, mergeReports, shapeBounds, vehicleCut } from '../../src/voxel/tools';
import { FakeVolume, SEED, makeHeights } from './fixtures';

const heights = makeHeights();
const vol = new FakeVolume(heights);
const fresh = () => {
  const digs = new DigGrids();
  return { digs, field: new SolidityField(heights, vol, SEED, digs) };
};
const at = (x: number, z: number) => ({ x, y: heights.height(x, z), z });
const total = (r: { removed: Record<number, number> }) => Object.values(r.removed).reduce((a, b) => a + b, 0);
const fill = (v: number) => Math.max(0, Math.min(1, (v + 1) / 2));

describe('cut shapes', () => {
  it('cover fully inside, half at the edge and not at all outside', () => {
    const s = laserCut({ x: 0, y: 0, z: 0 }, 1).shape;
    expect(coverage(s, 0, 0, 0)).toBe(1);
    expect(coverage(s, T.tools.laser.radius, 0, 0)).toBeCloseTo(0.5, 9);
    expect(coverage(s, 3, 0, 0)).toBe(0);
    const b = shapeBounds(vehicleCut({ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, 1).shape);
    expect(b.min.x).toBeLessThanOrEqual(-T.tools.vehicle.radius);
    expect(b.max.x).toBeGreaterThanOrEqual(10 + T.tools.vehicle.radius);
    expect(chargeCut({ x: 0, y: 0, z: 0 }, 20, 5).shape).toMatchObject({ r: T.tools.charge.maxSize / 2 });
    expect(chargeCut({ x: 0, y: 0, z: 0 }, 1, 5).shape).toMatchObject({ r: T.tools.charge.minSize / 2 });
  });

  it('laser takes a bite at the hit point', () => {
    const { digs, field } = fresh();
    const hit = at(30.5, 30.5);
    const r = applyCut(laserCut(hit, 1), field, digs, 2);
    expect(total(r)).toBeGreaterThan(2);
    expect(total(r)).toBeLessThan(7);
    expect(Object.keys(r.removed).map(Number)).toEqual([REGOLITH]);
    expect(digs.removal(30, Math.floor(hit.y - 0.5), 30)).toBeGreaterThanOrEqual(204);
    expect(digs.removal(33, Math.floor(hit.y - 0.5), 30)).toBe(0);
    expect(r.tool).toBe('laser');
  });

  it('charge blows out a sphere', () => {
    const { digs, field } = fresh();
    const r = applyCut(chargeCut({ x: 48, y: 16, z: 48 }, 6, 5), field, digs, 2);
    const sphere = (4 / 3) * Math.PI * 27;
    expect(r.removed[GRANITE]).toBeGreaterThan(sphere * 0.9);
    expect(r.removed[GRANITE]).toBeLessThan(sphere * 1.1);
  });

  it('borer cuts a 3 m shaft down to rock its tier cannot cut', () => {
    const { digs, field } = fresh();
    const r = applyCut(borerCut(100, 150, 64, 40, 2), field, digs, 2);
    expect(r.removed[REGOLITH]).toBeGreaterThan(0);
    expect(r.removed[SANDSTONE]).toBeGreaterThan(0);
    expect(r.removed[GRANITE]).toBeUndefined();
    expect(r.blocked).toBeGreaterThan(0);
    expect(r.hardest).toBe(GRANITE);
    expect(digs.removal(100, 50, 150)).toBe(255);
    expect(digs.removal(103, 50, 150)).toBe(0);
  });

  it('vehicle sweeps a 4 m tunnel along its path', () => {
    const { digs, field } = fresh();
    const r = applyCut(vehicleCut({ x: 60, y: 30, z: 60 }, { x: 70, y: 30, z: 60 }, 5), field, digs, 2);
    const tunnel = Math.PI * 4 * 10 + (4 / 3) * Math.PI * 8;
    expect(r.removed[GRANITE]).toBeGreaterThan(tunnel * 0.88);
    expect(r.removed[GRANITE]).toBeLessThan(tunnel * 1.12);
    expect(digs.removal(65, 30, 60)).toBe(255);
  });

  it('stops at material its tier cannot cut', () => {
    const soft = fresh();
    const a = applyCut(laserCut(at(44, 44), 2), soft.field, soft.digs, 2);
    expect(a.removed[GRANITE]).toBeUndefined();
    expect(a.blocked).toBeGreaterThan(0);
    expect(a.hardest).toBe(GRANITE);
    expect(soft.digs.size).toBe(0);
    const hard = fresh();
    expect(applyCut(laserCut(at(44, 44), 4), hard.field, hard.digs, 2).removed[GRANITE]).toBeGreaterThan(1);
  });
});

describe('dig report', () => {
  it('pays ore by the grades and shares of the voxels removed', () => {
    const { digs, field } = fresh();
    const r = applyCut(chargeCut({ x: 162, y: 50, z: 162 }, 8, 2), field, digs, 2);
    const s = newSample();
    let expected = 0;
    for (let iz = 156; iz < 168; iz++)
      for (let iy = 44; iy < 56; iy++)
        for (let ix = 156; ix < 168; ix++) {
          field.natural(ix + 0.5, iy + 0.5, iz + 0.5, s);
          if (!s.ore || oreSlot(s.ore) !== 1) continue;
          const rem = digs.removal(ix, iy, iz);
          expected += (fill(s.solidity) - fill(Math.max(-1, s.solidity - (2 * rem) / 255))) * oreGrade(s.ore) * s.share * T.geology.tonnesPerGrade / T.geology.cell ** 3;
        }
    expect(expected).toBeGreaterThan(0);
    expect(r.ore[0]).toBeCloseTo(expected, 6);
    expect(r.ore[1]).toBe(0);
    const barren = fresh();
    expect(applyCut(chargeCut({ x: 100, y: 50, z: 150 }, 8, 2), barren.field, barren.digs, 2).ore).toEqual([0, 0]);
  });

  it('reports breaking into gas or water, and digging in fractured rock', () => {
    const g = fresh();
    const gas = applyCut(chargeCut({ x: 124, y: 42, z: 124 }, 6, 5), g.field, g.digs, 2);
    expect(gas.gas).toBe(true);
    expect(gas.water).toBe(false);
    const w = fresh();
    const water = applyCut(chargeCut({ x: 138, y: 42, z: 124 }, 6, 5), w.field, w.digs, 2);
    expect(water.water).toBe(true);
    expect(water.gas).toBe(false);
    const f = fresh();
    expect(applyCut(chargeCut({ x: 100, y: 36, z: 88 }, 4, 5), f.field, f.digs, 2).fractured).toBe(true);
    const p = fresh();
    expect(applyCut(chargeCut({ x: 48, y: 16, z: 48 }, 6, 5), p.field, p.digs, 2).fractured).toBe(false);
  });

  it('names the chunks to re-mesh, neighbours included', () => {
    const { digs, field } = fresh();
    const r = applyCut(laserCut(at(64, 40), 1), field, digs, 2);
    expect(r.remesh).toContain('1,1,1');
    expect(r.remesh).toContain('2,1,1');
    expect(r.changed.every((k) => digs.has(k))).toBe(true);
  });

  it('merges reports of a tool working over time', () => {
    const { digs, field } = fresh();
    const a = applyCut(borerCut(100, 150, 64, 55, 2), field, digs, 2);
    const b = applyCut(borerCut(100, 150, 57, 40, 2), field, digs, 2);
    const m = mergeReports(a, b);
    expect(m.removed[SANDSTONE]).toBeCloseTo((a.removed[SANDSTONE] ?? 0) + (b.removed[SANDSTONE] ?? 0), 9);
    expect(m.blocked).toBe(a.blocked + b.blocked);
    expect(m.hardest).toBe(GRANITE);
    expect(m.changed).toEqual([...new Set([...a.changed, ...b.changed])].sort());
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run tests/voxel/digGrid.test.ts tests/voxel/tools.test.ts`
Expected: FAIL, `Failed to resolve import "../../src/voxel/digGrid"`.

- [ ] **Step 3: Write `src/voxel/digGrid.ts`**

```ts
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
  const p = key.split(',').map(Number);
  if (p.length !== 3 || p.some((v) => !Number.isInteger(v))) throw new Error(`Bad chunk key "${key}"`);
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
```

- [ ] **Step 4: Write `src/voxel/tools.ts`**

```ts
import { TUNING as T } from '../data/tuning';
import { BRINE, FLAG_FRACTURED, GAS, MATERIALS, WATER, oreGrade, oreSlot } from '../geology/materials';
import { TOOL_CODE, chunkKey, meshesUsing, type DigGrids, type ToolId } from './digGrid';
import { CHUNK, newSample, type SolidityField, type Vec3 } from './solidity';

export type CutShape =
  | { kind: 'sphere'; c: Vec3; r: number }
  | { kind: 'cylinder'; x: number; z: number; r: number; top: number; bottom: number }
  | { kind: 'capsule'; a: Vec3; b: Vec3; r: number };

export interface Cut {
  tool: ToolId;
  tier: number;
  shape: CutShape;
}

const v3 = (p: Vec3): Vec3 => ({ x: p.x, y: p.y, z: p.z });

/** Hand laser: a bite at the hit point. */
export const laserCut = (hit: Vec3, tier: number): Cut => ({ tool: 'laser', tier, shape: { kind: 'sphere', c: v3(hit), r: T.tools.laser.radius } });

/** Charge: a sphere `size` metres across (4 to 8). */
export function chargeCut(centre: Vec3, size: number, tier: number): Cut {
  const d = Math.max(T.tools.charge.minSize, Math.min(T.tools.charge.maxSize, size));
  return { tool: 'charge', tier, shape: { kind: 'sphere', c: v3(centre), r: d / 2 } };
}

/** Shaft borer: a vertical cylinder 3 m across from `top` down to `bottom`. */
export const borerCut = (x: number, z: number, top: number, bottom: number, tier: number): Cut => ({
  tool: 'borer', tier, shape: { kind: 'cylinder', x, z, r: T.tools.borer.radius, top, bottom },
});

/** Mining vehicle: a 4 m tunnel swept from a to b. */
export const vehicleCut = (a: Vec3, b: Vec3, tier: number): Cut => ({ tool: 'vehicle', tier, shape: { kind: 'capsule', a: v3(a), b: v3(b), r: T.tools.vehicle.radius } });

/** How much of a voxel centred at (x, y, z) a shape removes: 1 well inside, 0 outside, a ramp TUNING.tools.edge wide across the edge. */
export function coverage(s: CutShape, x: number, y: number, z: number): number {
  const ramp = (inside: number) => Math.max(0, Math.min(1, inside / T.tools.edge + 0.5));
  switch (s.kind) {
    case 'sphere':
      return ramp(s.r - Math.hypot(x - s.c.x, y - s.c.y, z - s.c.z));
    case 'cylinder':
      return Math.min(ramp(s.r - Math.hypot(x - s.x, z - s.z)), ramp(s.top - y), ramp(y - s.bottom));
    case 'capsule': {
      const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y, dz = s.b.z - s.a.z;
      const len2 = dx * dx + dy * dy + dz * dz;
      const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - s.a.x) * dx + (y - s.a.y) * dy + (z - s.a.z) * dz) / len2)) : 0;
      return ramp(s.r - Math.hypot(x - s.a.x - dx * t, y - s.a.y - dy * t, z - s.a.z - dz * t));
    }
  }
}

/** A box holding every voxel centre the shape can touch. */
export function shapeBounds(s: CutShape): { min: Vec3; max: Vec3 } {
  const pad = T.tools.edge;
  switch (s.kind) {
    case 'sphere': {
      const r = s.r + pad;
      return { min: { x: s.c.x - r, y: s.c.y - r, z: s.c.z - r }, max: { x: s.c.x + r, y: s.c.y + r, z: s.c.z + r } };
    }
    case 'cylinder': {
      const r = s.r + pad;
      return { min: { x: s.x - r, y: s.bottom - pad, z: s.z - r }, max: { x: s.x + r, y: s.top + pad, z: s.z + r } };
    }
    case 'capsule': {
      const r = s.r + pad;
      return {
        min: { x: Math.min(s.a.x, s.b.x) - r, y: Math.min(s.a.y, s.b.y) - r, z: Math.min(s.a.z, s.b.z) - r },
        max: { x: Math.max(s.a.x, s.b.x) + r, y: Math.max(s.a.y, s.b.y) + r, z: Math.max(s.a.z, s.b.z) + r },
      };
    }
  }
}

/** What a cut removed (digging-engine design, section 5). */
export interface DigReport {
  tool: ToolId;
  tier: number;
  /** Cubic metres removed per true material id. */
  removed: Record<number, number>;
  /** Tonnes of ore removed per commodity, by ore slot − 1. */
  ore: number[];
  gas: boolean;
  water: boolean;
  brine: boolean;
  fractured: boolean;
  /** Voxels left standing because they are harder than the tier. */
  blocked: number;
  /** The hardest material left standing; 0 for none. */
  hardest: number;
  /** Chunks whose dig grids changed. */
  changed: string[];
  /** Chunks whose meshes read a changed voxel. */
  remesh: string[];
  /** A tile the cut needed was not loaded, so that part was skipped. */
  incomplete: boolean;
}

const fill = (s: number) => Math.max(0, Math.min(1, (s + 1) / 2));
const hardnessOf = (m: number) => (m ? MATERIALS[m].hardness : 0);

/** Applies a cut to the dig grids and reports what it removed. Only voxels at or below the tool's tier are cut. */
export function applyCut(cut: Cut, field: SolidityField, digs: DigGrids, commodities: number): DigReport {
  const r: DigReport = {
    tool: cut.tool, tier: cut.tier, removed: {}, ore: new Array<number>(commodities).fill(0),
    gas: false, water: false, brine: false, fractured: false, blocked: 0, hardest: 0, changed: [], remesh: [], incomplete: false,
  };
  const { min, max } = shapeBounds(cut.shape);
  const yBottom = field.cells.grid.yBottom;
  const perCell = T.geology.cell ** 3;
  const code = TOOL_CODE[cut.tool];
  const s = newSample();
  const changed = new Set<string>(), remesh = new Set<string>();
  for (let iz = Math.floor(min.z); iz <= Math.floor(max.z); iz++)
    for (let iy = Math.floor(min.y); iy <= Math.floor(max.y); iy++)
      for (let ix = Math.floor(min.x); ix <= Math.floor(max.x); ix++) {
        const x = ix + 0.5, y = iy + 0.5, z = iz + 0.5;
        const cov = coverage(cut.shape, x, y, z);
        if (cov <= 0 || y < yBottom) continue;
        if (!field.natural(x, y, z, s)) {
          r.incomplete = true;
          continue;
        }
        if (s.cell === GAS) r.gas = true;
        else if (s.cell === WATER) r.water = true;
        else if (s.cell === BRINE) r.brine = true;
        if (s.material === 0 || s.solidity <= -1) continue;
        const hard = hardnessOf(s.material);
        if (hard > cut.tier) {
          r.blocked++;
          if (hard > hardnessOf(r.hardest)) r.hardest = s.material;
          continue;
        }
        const old = digs.removal(ix, iy, iz), next = Math.round(cov * 255);
        if (next <= old) continue;
        const vol = fill(Math.max(-1, s.solidity - (2 * old) / 255)) - fill(Math.max(-1, s.solidity - (2 * next) / 255));
        digs.raise(ix, iy, iz, next, code);
        changed.add(chunkKey(Math.floor(ix / CHUNK), Math.floor(iy / CHUNK), Math.floor(iz / CHUNK)));
        meshesUsing(ix, iy, iz, remesh);
        if (s.flags & FLAG_FRACTURED) r.fractured = true;
        if (vol <= 0) continue;
        r.removed[s.material] = (r.removed[s.material] ?? 0) + vol;
        const slot = oreSlot(s.ore);
        if (slot >= 1 && slot <= commodities) r.ore[slot - 1] += (vol * oreGrade(s.ore) * s.share * T.geology.tonnesPerGrade) / perCell;
      }
  r.changed = [...changed].sort();
  r.remesh = [...remesh].sort();
  return r;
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
```

- [ ] **Step 5: Run the tests to see them pass**

Run: `npx vitest run tests/voxel/digGrid.test.ts tests/voxel/tools.test.ts`
Expected: PASS, 5 + 10 tests.

- [ ] **Step 6: Commit**

```bash
git add src/voxel/digGrid.ts src/voxel/tools.ts tests/voxel/digGrid.test.ts tests/voxel/tools.test.ts
git commit -m "feat(voxel): dig grids and the four cut shapes with hardness and dig reports"
```

---

### Task 3: Mesher

**Files:**
- Create: `src/voxel/mesher.ts`
- Test: `tests/voxel/mesher.test.ts`

**Interfaces:**
- Consumes (Tasks 1–2): `CHUNK`, `N`, `sampleIndex`, `ChunkSamples`, `fillChunkSamples`, `newChunkSamples`, `SolidityField`; `DigGrids.chunk`, `chunkKey`, `voxelIndex`; `applyCut`, `chargeCut`, `laserCut`; materials `oreGrade`, `oreSlot`; `TUNING.voxel.caveDepth`
- Produces:
  - `interface DigInput { removal: Uint8Array; tool: Uint8Array; any: boolean }` (N³ each, `sampleIndex` order)
  - `digInput(digs: DigGrids, cx: number, cy: number, cz: number): DigInput`
  - `interface GroundSample { mats: number[]; weights: number[]; under: [number, number, number, number] }`, `newGroundSample(): GroundSample`
  - `interface GroundLook { height(x: number, z: number): number; at(x: number, z: number, out: GroundSample): void; colour(m: number): readonly [number, number, number] }`
  - `interface MeshInput { cx: number; cy: number; cz: number; samples: ChunkSamples; digs: DigInput; ground: GroundLook; glint: readonly (readonly [number, number, number])[] }`
  - `interface MeshData { positions: Float32Array; normals: Float32Array; index: Uint32Array; weights0: Float32Array; weights1: Float32Array; under: Float32Array; cut: Float32Array; glint: Float32Array; slots: number[] }`
  - `meshChunk(input: MeshInput): MeshData | null`

Ownership: a chunk's mesh has a vertex in every surface cell whose low corner is local sample −1 to 31 (33 cells per axis, all emitted, used or not), and a quad for every sign-changing lattice edge whose start sample is local 0 to 31. Each lattice edge belongs to exactly one chunk, and a vertex is computed only from the eight samples of its cell with its world position built from integers first, so neighbouring chunks produce bit-identical boundary vertices and the union of all chunks is closed.

Per-vertex attributes:
- `weights0/1`: slot weights summing to 1. Undug ground near the surface (no dug corner, less than `caveDepth` below the surface height) takes the `GroundLook` weights, the same warped, blurred materials the height-grid tiles use; everything else takes its solid corners' true materials, weighted by nearness.
- `under`: the regolith tint (linear rgb, alpha = stain) for undug ground; zero on cut rock and cave walls.
- `cut`: (fresh 0–1, cave 0–1, mark kind, 0). Mark kind: 0 none, 1 laser cups, 2 broad smooth curves (borer, vehicle), 3 shattered faces (charge).
- `glint`: (commodity linear rgb, density) on bare rock only (fresh or cave), from the grade and share of the corners' ore; zero on undug natural ground so the seam with the height grid stays invisible.

- [ ] **Step 1: Write the failing test**

Create `tests/voxel/mesher.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { BASALT, BRECCIA, GRANITE, GRAVEL, LIMESTONE, REGOLITH, SALT, SANDSTONE, SHALE, SILTSTONE } from '../../src/geology/materials';
import { DigGrids } from '../../src/voxel/digGrid';
import { digInput, meshChunk, type GroundLook, type MeshData } from '../../src/voxel/mesher';
import { CHUNK, N, SolidityField, fillChunkSamples, newChunkSamples, sampleIndex } from '../../src/voxel/solidity';
import { applyCut, chargeCut, laserCut, type Cut } from '../../src/voxel/tools';
import { FakeVolume, SEED, makeHeights } from './fixtures';

const heights = makeHeights();
const vol = new FakeVolume(heights);

const testColour = (m: number): [number, number, number] => [((m * 37) % 251) / 251, ((m * 91) % 251) / 251, ((m * 53) % 251) / 251];

const ground = (height: (x: number, z: number) => number): GroundLook => ({
  height,
  at: (_x, _z, out) => {
    out.mats.length = out.weights.length = 0;
    out.mats.push(REGOLITH);
    out.weights.push(1);
    out.under[0] = 0.3;
    out.under[1] = 0.25;
    out.under[2] = 0.2;
    out.under[3] = 0.5;
  },
  colour: testColour,
});
const realGround = ground((x, z) => heights.height(x, z));
const GLINT: [number, number, number][] = [[1, 0.8, 0.2], [0.2, 0.6, 1]];

function build(cx: number, cy: number, cz: number, digs = new DigGrids()): MeshData | null {
  const samples = newChunkSamples();
  expect(fillChunkSamples(heights, vol, SEED, cx, cy, cz, samples)).toBe(true);
  return meshChunk({ cx, cy, cz, samples, digs: digInput(digs, cx, cy, cz), ground: realGround, glint: GLINT });
}

function cut(...cuts: Cut[]): DigGrids {
  const digs = new DigGrids();
  const field = new SolidityField(heights, vol, SEED, digs);
  for (const c of cuts) applyCut(c, field, digs, 2);
  return digs;
}

/** Each undirected edge with the number of triangles using it, welding vertices by exact position. */
function edgeUses(meshes: MeshData[]): Map<string, number> {
  const uses = new Map<string, number>();
  for (const m of meshes) {
    const id = (v: number) => `${m.positions[v * 3]},${m.positions[v * 3 + 1]},${m.positions[v * 3 + 2]}`;
    for (let t = 0; t < m.index.length; t += 3)
      for (let e = 0; e < 3; e++) {
        const a = id(m.index[t + e]), b = id(m.index[t + ((e + 1) % 3)]);
        const k = a < b ? `${a}|${b}` : `${b}|${a}`;
        uses.set(k, (uses.get(k) ?? 0) + 1);
      }
  }
  return uses;
}

const verticesIn = (m: MeshData, lo: number, hi: number) => {
  const out: string[] = [];
  for (let v = 0; v < m.positions.length / 3; v++) {
    const x = m.positions[v * 3];
    if (x > lo && x < hi) out.push(`${x},${m.positions[v * 3 + 1]},${m.positions[v * 3 + 2]}`);
  }
  return out.sort();
};

describe('chunk mesher', () => {
  it('gives no mesh for a chunk of solid rock', () => {
    expect(build(1, 0, 1)).toBeNull();
  });

  it('closes the hole of a carve inside one chunk', () => {
    const m = build(1, 0, 1, cut(chargeCut({ x: 48, y: 16, z: 48 }, 8, 5)))!;
    expect(m.index.length).toBeGreaterThan(300);
    expect([...edgeUses([m]).values()].every((n) => n === 2)).toBe(true);
  });

  it('closes a carve across four chunks once they are put together', () => {
    const digs = cut(chargeCut({ x: 32, y: 16, z: 32 }, 8, 5));
    const meshes = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([cx, cz]) => build(cx, 0, cz, digs)!);
    for (const m of meshes) expect(m).not.toBeNull();
    const uses = edgeUses(meshes);
    expect(uses.size).toBeGreaterThan(300);
    expect([...uses.values()].every((n) => n === 2)).toBe(true);
  });

  it('shares boundary vertices exactly with its neighbour, before and after a cut', () => {
    for (const digs of [new DigGrids(), cut(laserCut({ x: 64, y: heights.height(64, 40), z: 40 }, 2))]) {
      const a = build(1, 1, 1, digs)!, b = build(2, 1, 1, digs)!;
      const va = verticesIn(a, 63.5, 64.5), vb = verticesIn(b, 63.5, 64.5);
      expect(va.length).toBeGreaterThan(20);
      expect(va).toEqual(vb);
    }
  });

  it('faces its triangles out of the rock', () => {
    const m = build(1, 0, 1, cut(chargeCut({ x: 48, y: 16, z: 48 }, 8, 5)))!;
    let out = 0;
    const p = (v: number, c: number) => m.positions[v * 3 + c];
    for (let t = 0; t < m.index.length; t += 3) {
      const [a, b, c] = [m.index[t], m.index[t + 1], m.index[t + 2]];
      const u = [p(b, 0) - p(a, 0), p(b, 1) - p(a, 1), p(b, 2) - p(a, 2)];
      const w = [p(c, 0) - p(a, 0), p(c, 1) - p(a, 1), p(c, 2) - p(a, 2)];
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      let d = 0;
      for (const v of [a, b, c]) for (let k = 0; k < 3; k++) d += n[k] * m.normals[v * 3 + k];
      if (d > 0) out++;
    }
    expect(out / (m.index.length / 3)).toBeGreaterThan(0.99);
  });

  it('keeps 8 slots and lends the rarest materials the look of the most similar one', () => {
    const stripes = [REGOLITH, SANDSTONE, SHALE, LIMESTONE, BASALT, SILTSTONE, SALT, GRAVEL];
    const samples = newChunkSamples();
    for (let lz = -1; lz <= CHUNK; lz++)
      for (let ly = -1; ly <= CHUNK; ly++)
        for (let lx = -1; lx <= CHUNK; lx++) {
          const i = sampleIndex(lx, ly, lz);
          const s = Math.max(-1, Math.min(1, (16 - (ly + 0.5)) / 2));
          samples.natural[i] = s;
          if (s <= 0) continue;
          samples.material[i] = lx === 3 && lz === 5 ? GRANITE : lx === 20 && lz === 9 ? BRECCIA : stripes[Math.max(0, Math.min(7, Math.floor(lx / 4)))];
        }
    const none = { removal: new Uint8Array(N ** 3), tool: new Uint8Array(N ** 3), any: false };
    const m = meshChunk({ cx: 0, cy: 0, cz: 0, samples, digs: none, ground: ground(() => 1000), glint: GLINT })!;
    expect(m.slots).toHaveLength(8);
    expect(m.slots).not.toContain(GRANITE);
    expect(m.slots).not.toContain(BRECCIA);
    const count = m.positions.length / 3;
    for (let v = 0; v < count; v++) {
      let sum = 0;
      for (let c = 0; c < 4; c++) sum += m.weights0[v * 4 + c] + m.weights1[v * 4 + c];
      expect(sum).toBeCloseTo(1, 5);
    }
    const g = testColour(GRANITE);
    let lend = 0, best = Infinity;
    m.slots.forEach((s, i) => {
      const c = testColour(s), d = (c[0] - g[0]) ** 2 + (c[1] - g[1]) ** 2 + (c[2] - g[2]) ** 2;
      if (d < best) [best, lend] = [d, i];
    });
    let near = 0, nd = Infinity;
    for (let v = 0; v < count; v++) {
      const d = Math.hypot(m.positions[v * 3] - 3.5, m.positions[v * 3 + 2] - 5.5);
      if (d < nd) [nd, near] = [d, v];
    }
    expect((lend < 4 ? m.weights0 : m.weights1)[near * 4 + (lend % 4)]).toBeGreaterThan(0);
  });

  it('marks cut rock fresh, untinted and with the tool that cut it', () => {
    const m = build(1, 1, 1, cut(laserCut({ x: 50.5, y: heights.height(50.5, 50.5), z: 50.5 }, 2)))!;
    let fresh = 0, plain = 0;
    for (let v = 0; v < m.positions.length / 3; v++) {
      if (m.cut[v * 4] > 0.5) {
        fresh++;
        expect(m.cut[v * 4 + 2]).toBe(1);
        expect(m.under[v * 4 + 3]).toBe(0);
      } else if (m.cut[v * 4] === 0 && m.cut[v * 4 + 1] === 0 && m.under[v * 4 + 3] > 0) {
        plain++;
        expect(m.under[v * 4 + 3]).toBe(0.5);
        expect(m.glint[v * 4 + 3]).toBe(0);
      }
    }
    expect(fresh).toBeGreaterThan(3);
    expect(plain).toBeGreaterThan(500);
    const c = build(1, 0, 1, cut(chargeCut({ x: 48, y: 16, z: 48 }, 8, 5)))!;
    for (let v = 0; v < c.positions.length / 3; v++) if (c.cut[v * 4] > 0.5) expect(c.cut[v * 4 + 2]).toBe(3);
  });

  it('shows denser ore glints at higher grade, in the commodity colour', () => {
    const m = build(5, 1, 5, cut(chargeCut({ x: 164, y: 50, z: 162 }, 6, 2), chargeCut({ x: 178, y: 50, z: 162 }, 6, 2)))!;
    let rich = 0, poor = 0;
    for (let v = 0; v < m.positions.length / 3; v++) {
      const d = m.glint[v * 4 + 3];
      if (d === 0) continue;
      const rgb = [m.glint[v * 4], m.glint[v * 4 + 1], m.glint[v * 4 + 2]];
      if (m.positions[v * 3] < 171) {
        rich += d;
        expect(rgb).toEqual(GLINT[0].map(Math.fround));
      } else {
        poor += d;
        expect(rgb).toEqual(GLINT[1].map(Math.fround));
      }
    }
    expect(poor).toBeGreaterThan(0);
    expect(rich).toBeGreaterThan(poor * 2);
  });

  it('draws natural cave walls as plain rock without surface dust', () => {
    const m = build(2, 1, 2)!;
    let walls = 0;
    for (let v = 0; v < m.positions.length / 3; v++) {
      if (m.positions[v * 3 + 1] > 42) continue;
      walls++;
      expect(m.cut[v * 4 + 1]).toBe(1);
      expect(m.cut[v * 4]).toBe(0);
      expect(m.under[v * 4 + 3]).toBe(0);
    }
    expect(walls).toBeGreaterThan(200);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/voxel/mesher.test.ts`
Expected: FAIL, `Failed to resolve import "../../src/voxel/mesher"`.

- [ ] **Step 3: Write `src/voxel/mesher.ts`**

```ts
import { TUNING as T } from '../data/tuning';
import { oreGrade, oreSlot } from '../geology/materials';
import { chunkKey, voxelIndex, type DigGrids } from './digGrid';
import { CHUNK, N, sampleIndex, type ChunkSamples } from './solidity';

const SLOTS = 8;
/** Mark kind per tool code: 0 none, 1 laser cups, 2 broad smooth curves (borer, vehicle), 3 shattered faces (charge). */
const MARK = [0, 1, 3, 2, 2];
/** Removal at which a corner counts as fully fresh-cut. */
const FRESH_FULL = 64;

export interface DigInput {
  removal: Uint8Array;
  tool: Uint8Array;
  any: boolean;
}

/** Removal and tool bytes of a chunk's samples, margin included, copied from its own and its neighbours' dig grids. */
export function digInput(digs: DigGrids, cx: number, cy: number, cz: number): DigInput {
  const removal = new Uint8Array(N ** 3), tool = new Uint8Array(N ** 3);
  let any = false;
  const range = (d: number): [number, number] => (d < 0 ? [-1, -1] : d > 0 ? [CHUNK, CHUNK] : [0, CHUNK - 1]);
  for (let dz = -1; dz <= 1; dz++)
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const c = digs.chunk(chunkKey(cx + dx, cy + dy, cz + dz));
        if (!c) continue;
        const [x0, x1] = range(dx), [y0, y1] = range(dy), [z0, z1] = range(dz);
        for (let lz = z0; lz <= z1; lz++)
          for (let ly = y0; ly <= y1; ly++)
            for (let lx = x0; lx <= x1; lx++) {
              const v = voxelIndex(lx - dx * CHUNK, ly - dy * CHUNK, lz - dz * CHUNK);
              if (!c.removal[v]) continue;
              const i = sampleIndex(lx, ly, lz);
              removal[i] = c.removal[v];
              tool[i] = c.tool[v];
              any = true;
            }
      }
  return { removal, tool, any };
}

export interface GroundSample {
  mats: number[];
  weights: number[];
  /** Regolith tint: linear rgb and stain. */
  under: [number, number, number, number];
}

export const newGroundSample = (): GroundSample => ({ mats: [], weights: [], under: [0, 0, 0, 0] });

/** The undug ground look, the way the height-grid tiles draw it. */
export interface GroundLook {
  height(x: number, z: number): number;
  /** Slot materials and weights (summing to 1) and the regolith tint at a ground point. */
  at(x: number, z: number, out: GroundSample): void;
  /** Linear rgb of a material's look, for lending a slot to a material that has none. */
  colour(m: number): readonly [number, number, number];
}

export interface MeshInput {
  cx: number;
  cy: number;
  cz: number;
  samples: ChunkSamples;
  digs: DigInput;
  ground: GroundLook;
  /** Linear rgb of each commodity, by ore slot − 1. */
  glint: readonly (readonly [number, number, number])[];
}

export interface MeshData {
  positions: Float32Array;
  normals: Float32Array;
  index: Uint32Array;
  weights0: Float32Array;
  weights1: Float32Array;
  under: Float32Array;
  /** fresh, cave, mark kind, 0 */
  cut: Float32Array;
  /** commodity rgb, density */
  glint: Float32Array;
  slots: number[];
}

/** Corner k of a cell is at offset (k & 1, k >> 1 & 1, k >> 2 & 1); the twelve cell edges join corners one bit apart. */
const EDGES: [number, number][] = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

/** Naive surface nets over a chunk's samples after digging. Null when the chunk has no surface. */
export function meshChunk(inp: MeshInput): MeshData | null {
  const { samples, digs, ground } = inp;
  const NN = N * N, total = NN * N;
  const s = new Float32Array(total);
  let pos = false, neg = false;
  for (let i = 0; i < total; i++) {
    const v = digs.any ? Math.max(-1, samples.natural[i] - (2 * digs.removal[i]) / 255) : samples.natural[i];
    s[i] = v;
    if (v > 0) pos = true;
    else neg = true;
  }
  if (!pos || !neg) return null;

  const M = N - 1;
  const vert = new Int32Array(M * M * M).fill(-1);
  const P: number[] = [], NR: number[] = [], CUT: number[] = [], GL: number[] = [], UN: number[] = [];
  const vMats: number[][] = [], vWts: number[][] = [];
  const tally = new Map<number, number>();
  const corner = new Int32Array(8), cs = new Float64Array(8), cw = new Float64Array(8);
  const gs = newGroundSample();
  let count = 0;

  for (let c = 0; c < M; c++)
    for (let b = 0; b < M; b++)
      for (let a = 0; a < M; a++) {
        const base = (c * N + b) * N + a;
        let mask = 0;
        for (let k = 0; k < 8; k++) {
          const idx = base + (k & 1) + ((k >> 1) & 1) * N + ((k >> 2) & 1) * NN;
          corner[k] = idx;
          cs[k] = s[idx];
          if (cs[k] > 0) mask |= 1 << k;
        }
        if (mask === 0 || mask === 255) continue;
        let ox = 0, oy = 0, oz = 0, n = 0;
        for (const [p, q] of EDGES) {
          if (((mask >> p) & 1) === ((mask >> q) & 1)) continue;
          const t = cs[p] / (cs[p] - cs[q]);
          ox += (p & 1) + ((q & 1) - (p & 1)) * t;
          oy += ((p >> 1) & 1) + (((q >> 1) & 1) - ((p >> 1) & 1)) * t;
          oz += ((p >> 2) & 1) + (((q >> 2) & 1) - ((p >> 2) & 1)) * t;
          n++;
        }
        ox /= n;
        oy /= n;
        oz /= n;
        // World position from integers first, so a neighbouring chunk computes the same bits.
        const x = inp.cx * CHUNK + a - 1 + 0.5 + ox;
        const y = inp.cy * CHUNK + b - 1 + 0.5 + oy;
        const z = inp.cz * CHUNK + c - 1 + 0.5 + oz;
        const gx = cs[1] + cs[3] + cs[5] + cs[7] - cs[0] - cs[2] - cs[4] - cs[6];
        const gy = cs[2] + cs[3] + cs[6] + cs[7] - cs[0] - cs[1] - cs[4] - cs[5];
        const gz = cs[4] + cs[5] + cs[6] + cs[7] - cs[0] - cs[1] - cs[2] - cs[3];
        const len = Math.hypot(gx, gy, gz) || 1;
        vert[(c * M + b) * M + a] = count++;
        P.push(x, y, z);
        NR.push(-gx / len, -gy / len, -gz / len);

        let maxRem = 0, tool = 0;
        for (let k = 0; k < 8; k++) {
          cw[k] = (k & 1 ? ox : 1 - ox) * ((k >> 1) & 1 ? oy : 1 - oy) * ((k >> 2) & 1 ? oz : 1 - oz);
          const r = digs.removal[corner[k]];
          if (r > maxRem) {
            maxRem = r;
            tool = digs.tool[corner[k]];
          }
        }
        const depth = ground.height(x, z) - y;
        const fresh = Math.min(1, maxRem / FRESH_FULL);
        const cave = maxRem > 0 ? 0 : Math.max(0, Math.min(1, depth - T.voxel.caveDepth));
        const mats: number[] = [], wts: number[] = [];
        if (maxRem === 0 && depth < T.voxel.caveDepth) {
          ground.at(x, z, gs);
          mats.push(...gs.mats);
          wts.push(...gs.weights);
          UN.push(gs.under[0], gs.under[1], gs.under[2], gs.under[3]);
        } else {
          let sum = 0;
          for (let k = 0; k < 8; k++) if (samples.material[corner[k]]) sum += cw[k];
          for (let k = 0; k < 8; k++) {
            const m = samples.material[corner[k]];
            if (!m) continue;
            const w = sum > 0 ? cw[k] / sum : 1;
            const at = mats.indexOf(m);
            if (at >= 0) wts[at] += w;
            else {
              mats.push(m);
              wts.push(w);
            }
          }
          if (sum <= 0) {
            const t = wts.reduce((p, q) => p + q, 0);
            for (let i = 0; i < wts.length; i++) wts[i] /= t;
          }
          UN.push(0, 0, 0, 0);
        }
        for (let i = 0; i < mats.length; i++) tally.set(mats[i], (tally.get(mats[i]) ?? 0) + wts[i]);
        vMats.push(mats);
        vWts.push(wts);
        CUT.push(fresh, cave, maxRem > 0 ? (MARK[tool] ?? 0) : 0, 0);

        const bare = Math.max(fresh, cave);
        let density = 0, bestSlot = 0, bestAmount = 0;
        if (bare > 0) {
          const amount = new Map<number, number>();
          for (let k = 0; k < 8; k++) {
            const ore = samples.ore[corner[k]];
            if (!ore || !samples.material[corner[k]]) continue;
            const d = ((oreGrade(ore) / 15) * (samples.share[corner[k]] / 255)) / 8;
            if (d <= 0) continue;
            density += d;
            const slot = oreSlot(ore), t = (amount.get(slot) ?? 0) + d;
            amount.set(slot, t);
            if (t > bestAmount) [bestAmount, bestSlot] = [t, slot];
          }
        }
        const col = density > 0 ? (inp.glint[bestSlot - 1] ?? [1, 1, 1]) : [0, 0, 0];
        GL.push(col[0], col[1], col[2], density * bare);
      }

  const index: number[] = [];
  const V = (a: number, b: number, c: number) => vert[(c * M + b) * M + a];
  const quad = (q0: number, q1: number, q2: number, q3: number, flip: boolean) => {
    if (q0 < 0 || q1 < 0 || q2 < 0 || q3 < 0) return;
    if (flip) index.push(q0, q2, q1, q0, q3, q2);
    else index.push(q0, q1, q2, q0, q2, q3);
  };
  // Owned lattice edges start at local sample 0 to 31 (array index 1 to 32). The four cells round each edge are
  // listed counter-clockwise seen from the edge's + end, so the quad faces + when the start sample is solid.
  for (let c = 1; c <= CHUNK; c++)
    for (let b = 1; b <= CHUNK; b++)
      for (let a = 1; a <= CHUNK; a++) {
        const i0 = (c * N + b) * N + a, s0 = s[i0] > 0;
        if (s[i0 + 1] > 0 !== s0) quad(V(a, b - 1, c - 1), V(a, b, c - 1), V(a, b, c), V(a, b - 1, c), !s0);
        if (s[i0 + N] > 0 !== s0) quad(V(a - 1, b, c - 1), V(a - 1, b, c), V(a, b, c), V(a, b, c - 1), !s0);
        if (s[i0 + NN] > 0 !== s0) quad(V(a - 1, b - 1, c), V(a, b - 1, c), V(a, b, c), V(a - 1, b, c), !s0);
      }
  if (index.length === 0) return null;

  // Slots: the eight most used materials; the rest borrow the slot of the nearest colour.
  const slots = [...tally.entries()].sort((p, q) => q[1] - p[1] || p[0] - q[0]).slice(0, SLOTS).map((e) => e[0]);
  const slotOf = new Map<number, number>(slots.map((m, i) => [m, i]));
  const slotFor = (m: number): number => {
    const known = slotOf.get(m);
    if (known !== undefined) return known;
    const c = ground.colour(m);
    let best = Infinity, slot = 0;
    slots.forEach((sm, i) => {
      const o = ground.colour(sm), d = (o[0] - c[0]) ** 2 + (o[1] - c[1]) ** 2 + (o[2] - c[2]) ** 2;
      if (d < best) [best, slot] = [d, i];
    });
    slotOf.set(m, slot);
    return slot;
  };
  const weights0 = new Float32Array(count * 4), weights1 = new Float32Array(count * 4);
  for (let v = 0; v < count; v++) {
    const mats = vMats[v], wts = vWts[v];
    for (let i = 0; i < mats.length; i++) {
      const slot = slotFor(mats[i]);
      (slot < 4 ? weights0 : weights1)[v * 4 + (slot % 4)] += wts[i];
    }
  }
  return {
    positions: Float32Array.from(P), normals: Float32Array.from(NR), index: Uint32Array.from(index),
    weights0, weights1, under: Float32Array.from(UN), cut: Float32Array.from(CUT), glint: Float32Array.from(GL), slots,
  };
}
```

- [ ] **Step 4: Run the test to see it pass**

Run: `npx vitest run tests/voxel/mesher.test.ts`
Expected: PASS, 9 tests. If a closure test finds edges used 4 times, a checkerboard face appeared; first confirm the carve sits in exactly-solid granite (natural solidity 1 all round), then look at the mesher.

- [ ] **Step 5: Commit**

```bash
git add src/voxel/mesher.ts tests/voxel/mesher.test.ts
git commit -m "feat(voxel): closed surface-nets chunk meshes with slots, fresh cut, cave walls and ore glints"
```

---

### Task 4: Chunk streaming, seam skirt and hole mask

**Files:**
- Create: `src/voxel/chunks.ts`
- Test: `tests/voxel/chunks.test.ts`

**Interfaces:**
- Consumes: `HeightField` (`get`, `n`, `spacing`, `size`, `height`); `CHUNK`, `Vec3`; `chunkKey`, `columnKey`; `TUNING.voxel` (`buildRadius`, `undergroundRadius`, `dropRadius`, `dugRadius`, `surfaceRamp`, `seamSkirt`)
- Produces:
  - `boxDistance(p: Vec3, cx: number, cy: number, cz: number): number` (distance from p to the chunk's box, 0 inside)
  - `type ChunkKind = 'air' | 'surface' | 'under'`
  - `interface WantedChunk { key: string; cx: number; cy: number; cz: number; kind: ChunkKind; dist: number }`
  - `class ChunkStreamer { constructor(heights: HeightField, yBottom: number); readonly columnsX: number; readonly columnsZ: number; span(cx: number, cz: number): { lo: number; hi: number; bottom: number } | null; kind(cx: number, cy: number, cz: number): ChunkKind; wanted(eye: Vec3, dug: ReadonlySet<string>): WantedChunk[]; keep(cx: number, cy: number, cz: number, eye: Vec3, dug: ReadonlySet<string>): boolean }`
  - `interface SkirtData { positions: Float32Array; normals: Float32Array; index: Uint32Array }`
  - `seamSkirt(heights: HeightField, ready: (cx: number, cz: number) => boolean, columns: Iterable<[number, number]>): SkirtData`
  - `holeMask(ready: (cx: number, cz: number) => boolean, ocx: number, ocz: number, n: number): Uint8Array`

A column's surface chunks run from `floor((min − ramp − 1) / 32)` to `floor((max + ramp + 1) / 32)` over the ground heights inside it (one node of margin); below them, down to `floor(yBottom / 32)`, are underground chunks; above, air (never meshed). Surface chunks are wanted within `buildRadius`, underground ones within `undergroundRadius`; surface chunks of dug columns within `dugRadius`, and underground chunks of dug columns within `buildRadius`. Chunks are kept until `dropRadius` (dug columns: `dugRadius + 30`).

- [ ] **Step 1: Write the failing test**

Create `tests/voxel/chunks.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { HeightField } from '../../src/planetgen/heightField';
import { ChunkStreamer, boxDistance, holeMask, seamSkirt } from '../../src/voxel/chunks';
import { columnKey } from '../../src/voxel/digGrid';

const heights = new HeightField(1024, 4);
for (let k = 0; k < heights.n; k++)
  for (let i = 0; i < heights.n; i++) heights.setHeight(i, k, 40 + 30 * Math.exp(-((i * 4 - 512) ** 2 + (k * 4 - 512) ** 2) / 20000));
const st = new ChunkStreamer(heights, -200);

describe('chunk streaming', () => {
  it('measures distance to a chunk box', () => {
    expect(boxDistance({ x: 10, y: 10, z: 10 }, 0, 0, 0)).toBe(0);
    expect(boxDistance({ x: 40, y: 10, z: 10 }, 0, 0, 0)).toBe(8);
    expect(boxDistance({ x: -3, y: 36, z: 10 }, 0, 0, 0)).toBe(5);
  });

  it('knows which chunks of a column hold the surface', () => {
    expect(st.span(2, 2)).toEqual({ lo: 1, hi: 1, bottom: -7 });
    expect(st.span(16, 16)!.hi).toBe(2);
    expect(st.kind(2, 1, 2)).toBe('surface');
    expect(st.kind(2, 0, 2)).toBe('under');
    expect(st.kind(2, 3, 2)).toBe('air');
    expect(st.kind(2, -8, 2)).toBe('air');
    expect(st.span(-1, 0)).toBeNull();
    expect(st.span(32, 0)).toBeNull();
  });

  it('wants surface chunks within about 100 m, nearest first, and underground ones within 64 m', () => {
    const w = st.wanted({ x: 200, y: 50, z: 200 }, new Set());
    expect(w.length).toBeGreaterThan(20);
    for (let i = 1; i < w.length; i++) expect(w[i].dist).toBeGreaterThanOrEqual(w[i - 1].dist);
    for (const c of w) {
      expect(c.kind).not.toBe('air');
      expect(c.dist).toBeLessThanOrEqual(c.kind === 'surface' ? T.voxel.buildRadius : T.voxel.undergroundRadius);
    }
    expect(w[0].key).toBe('6,1,6');
    expect(w.some((c) => c.kind === 'under')).toBe(true);
  });

  it('keeps dug columns carvable from further away, and drops chunks past 130 m', () => {
    const eye = { x: 200, y: 50, z: 200 };
    const far = st.wanted(eye, new Set([columnKey(12, 6)]));
    expect(far.some((c) => c.cx === 12 && c.cz === 6 && c.kind === 'surface')).toBe(true);
    expect(st.keep(6, 1, 6, eye, new Set())).toBe(true);
    expect(st.keep(11, 1, 6, eye, new Set())).toBe(false);
    expect(st.keep(12, 1, 6, eye, new Set([columnKey(12, 6)]))).toBe(true);
  });
});

describe('seam with the height grid', () => {
  it('hangs a skirt only along edges between ready and waiting columns', () => {
    const sk = seamSkirt(heights, (cx, cz) => cx === 5 && cz === 5, [[5, 5]]);
    expect(sk.index.length).toBeGreaterThan(0);
    let low = Infinity;
    for (let v = 0; v < sk.positions.length / 3; v++) {
      const x = sk.positions[v * 3], y = sk.positions[v * 3 + 1], z = sk.positions[v * 3 + 2];
      expect(x === 160 || x === 192 || z === 160 || z === 192).toBe(true);
      const h = heights.height(x, z);
      expect(y === Math.fround(h) || y === Math.fround(h - T.voxel.seamSkirt)).toBe(true);
      low = Math.min(low, y - h);
    }
    expect(low).toBeCloseTo(-T.voxel.seamSkirt, 4);
    const both = seamSkirt(heights, (cx, cz) => (cx === 5 || cx === 6) && cz === 5, [[5, 5], [6, 5]]);
    for (let v = 0; v < both.positions.length / 3; v++)
      if (both.positions[v * 3] === 192) expect([160, 192]).toContain(both.positions[v * 3 + 2]);
  });

  it('masks the height grid under ready columns around the camera', () => {
    const m = holeMask((cx, cz) => cx === 3 && cz === 4, 2, 2, 4);
    expect(m.length).toBe(16);
    expect(m[2 * 4 + 1]).toBe(255);
    expect([...m].filter((v) => v).length).toBe(1);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/voxel/chunks.test.ts`
Expected: FAIL, `Failed to resolve import "../../src/voxel/chunks"`.

- [ ] **Step 3: Write `src/voxel/chunks.ts`**

```ts
import { TUNING as T } from '../data/tuning';
import type { HeightField } from '../planetgen/heightField';
import { chunkKey, columnKey } from './digGrid';
import { CHUNK, type Vec3 } from './solidity';

export function boxDistance(p: Vec3, cx: number, cy: number, cz: number): number {
  const d = (v: number, c: number) => Math.max(c * CHUNK - v, 0, v - (c + 1) * CHUNK);
  return Math.hypot(d(p.x, cx), d(p.y, cy), d(p.z, cz));
}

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

  kind(cx: number, cy: number, cz: number): ChunkKind {
    const s = this.span(cx, cz);
    if (!s || cy > s.hi || cy < s.bottom) return 'air';
    return cy >= s.lo ? 'surface' : 'under';
  }

  wanted(eye: Vec3, dug: ReadonlySet<string>): WantedChunk[] {
    const v = T.voxel, reach = Math.max(v.buildRadius, v.dugRadius);
    const out: WantedChunk[] = [];
    const c0x = Math.floor((eye.x - reach) / CHUNK), c1x = Math.floor((eye.x + reach) / CHUNK);
    const c0z = Math.floor((eye.z - reach) / CHUNK), c1z = Math.floor((eye.z + reach) / CHUNK);
    for (let cz = c0z; cz <= c1z; cz++)
      for (let cx = c0x; cx <= c1x; cx++) {
        const s = this.span(cx, cz);
        if (!s) continue;
        const isDug = dug.has(columnKey(cx, cz));
        for (let cy = s.bottom; cy <= s.hi; cy++) {
          const kind: ChunkKind = cy >= s.lo ? 'surface' : 'under';
          const limit = kind === 'surface' ? (isDug ? v.dugRadius : v.buildRadius) : isDug ? v.buildRadius : v.undergroundRadius;
          const dist = boxDistance(eye, cx, cy, cz);
          if (dist <= limit) out.push({ key: chunkKey(cx, cy, cz), cx, cy, cz, kind, dist });
        }
      }
    return out.sort((a, b) => a.dist - b.dist || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  }

  keep(cx: number, cy: number, cz: number, eye: Vec3, dug: ReadonlySet<string>): boolean {
    if (this.kind(cx, cy, cz) === 'air') return false;
    const limit = dug.has(columnKey(cx, cz)) ? T.voxel.dugRadius + 30 : T.voxel.dropRadius;
    return boxDistance(eye, cx, cy, cz) <= limit;
  }
}

export interface SkirtData {
  positions: Float32Array;
  normals: Float32Array;
  index: Uint32Array;
}

/**
 * Strips hanging seamSkirt metres down from the ground along every edge between a ready column (drawn by carvable
 * chunks) and one that is not (drawn by the height grid), facing the waiting column, so no gap shows at the seam.
 * The strips follow the ground, so they bend with it; they sit under the surface where they are seen at all.
 */
export function seamSkirt(heights: HeightField, ready: (cx: number, cz: number) => boolean, columns: Iterable<[number, number]>): SkirtData {
  const P: number[] = [], NR: number[] = [], I: number[] = [];
  const step = heights.spacing, depth = T.voxel.seamSkirt;
  const strip = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step));
    const first = P.length / 3;
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n, h = heights.height(x, z);
      P.push(x, h, z, x, h - depth, z);
      NR.push(nx, 0, nz, nx, 0, nz);
    }
    for (let i = 0; i < n; i++) {
      const a = first + i * 2;
      I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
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

/** One byte per column of an n × n window starting at column (ocx, ocz): 255 where carvable chunks draw the ground. */
export function holeMask(ready: (cx: number, cz: number) => boolean, ocx: number, ocz: number, n: number): Uint8Array {
  const m = new Uint8Array(n * n);
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) if (ready(ocx + i, ocz + k)) m[k * n + i] = 255;
  return m;
}
```

- [ ] **Step 4: Run the test to see it pass**

Run: `npx vitest run tests/voxel/chunks.test.ts`
Expected: PASS, 6 tests. (The seam skirt is drawn double-sided in Task 7, so its winding cannot open a gap.)

- [ ] **Step 5: Commit**

```bash
git add src/voxel/chunks.ts tests/voxel/chunks.test.ts
git commit -m "feat(voxel): stream carvable chunks nearest first, with a seam skirt and a height-grid hole mask"
```

---

### Task 5: Builder, worker and client

**Files:**
- Modify: `src/render/chunkGeometry.ts` (export the material warp), `src/data/tuning.ts` (sample cache size)
- Create: `src/voxel/builder.ts`, `src/voxel/worker.ts`, `src/voxel/client.ts`
- Test: `tests/voxel/builder.test.ts`, `tests/voxel/client.test.ts`

**Interfaces:**
- Consumes: Tasks 1–4; `PlanetData` (`meta.seed`, `meta.typeId`, `meta.geology.commodities`, `heights`, `volume`) from `src/planetgen/generate.ts`; `blobToPlanet(bytes): Promise<PlanetData>` (`src/blob/planetBlob.ts:11`); `VolumeReader` (`isLoaded`, `load`, `cell`, `column`, `grid`); `tileOf` (`src/geology/volume.ts:21`); `SurfaceSampler`, `ColumnSource` (`src/render/surfaceSampler.ts`); `lookOf` (`src/render/presets.ts`); `srgbToLinear` (`src/render/colour.ts`); `resource(id).color` (`src/data/resources.ts`); `buildChunkData`, `MAX_SLOTS` (`src/render/chunkGeometry.ts`)
- Produces:
  - `chunkGeometry.ts`: `export function materialWarp(x: number, z: number, axis: number): number` (the former private `warp`, unchanged)
  - `builder.ts`: `interface VoxelVolume extends ColumnSource { isLoaded(t: number): boolean; load(tiles: number[]): Promise<void>; cell(ci: number, ck: number, j: number, out: Uint8Array): boolean }`, `interface VoxelWorld { heights: HeightField; volume: VoxelVolume; seed: number; typeId: PlanetTypeId; glint: [number, number, number][] }`, `voxelWorld(p: PlanetData): VoxelWorld`, `tilesForChunk(grid: VolumeGrid, cx: number, cy: number, cz: number): number[]`, `class GroundGrid implements GroundLook { constructor(heights: HeightField, volume: ColumnSource, typeId: PlanetTypeId) }`, `interface BuiltMesh { key: string; mesh: MeshData | null; ms: number }`, `class ChunkBuilder { constructor(world: VoxelWorld, digs: DigGrids); readonly streamer: ChunkStreamer; build(key: string): Promise<BuiltMesh>; mesh(key: string): BuiltMesh | undefined; drop(key: string): void; cached(): number }`
  - `worker.ts`: `interface GridEntry { key: string; removal?: Uint8Array; tool?: Uint8Array }`, `type ToWorker = { type: 'init'; bytes: Uint8Array } | { type: 'grids'; grids: GridEntry[] } | { type: 'build'; id: number; key: string; urgent: boolean } | { type: 'drop'; key: string }`, `type FromWorker = { type: 'ready' } | { type: 'mesh'; id: number; key: string; mesh: MeshData | null; ms: number } | { type: 'error'; id?: number; message: string }`
  - `client.ts`: `interface WorkerLike { postMessage(msg: ToWorker, transfer?: Transferable[]): void; onmessage: ((e: { data: FromWorker }) => void) | null; onerror: ((e: { message?: string }) => void) | null; terminate(): void }`, `interface ClientOptions { bytes: Uint8Array; world: VoxelWorld; digs: DigGrids; createWorker?: () => WorkerLike | null; timeoutMs?: number; log?: (message: string) => void }`, `class VoxelClient { constructor(o: ClientOptions); readonly usingWorker: boolean; request(key: string, urgent?: boolean): Promise<BuiltMesh>; sendGrids(keys: Iterable<string>): void; drop(key: string): void; dispose(): void }`, `defaultWorker(): WorkerLike | null`

The main thread owns the dig grids: it applies cuts (Task 7), then sends the changed grids to the worker (`sendGrids`) and asks for urgent re-meshes. The worker keeps its own copy of the planet (decoded from the same blob bytes) and of the dig grids. In fallback, the main-thread `ChunkBuilder` reads the main `DigGrids` directly. `BuiltMesh.ms` is meshing time only (sampling a chunk the first time is not counted), which is what the 5 ms re-mesh budget measures.

- [ ] **Step 1: Export the material warp**

In `src/render/chunkGeometry.ts`, replace the private function at the bottom:

```ts
/** Sideways push for material sampling, metres; axis 0 is x, 1 is z. Carvable chunks use it to match this ground. */
export function materialWarp(x: number, z: number, axis: number): number {
  return (fbm2(x * WARP_SCALE, z * WARP_SCALE, 4241 + axis * 31, 3) - 0.5) * 2 * WARP;
}
```

and its two uses in `buildChunkData`:

```ts
      const wx = Math.max(0, Math.min(heights.size, gx + materialWarp(gx, gz, 0)));
      const wz = Math.max(0, Math.min(heights.size, gz + materialWarp(gx, gz, 1)));
```

Run: `npx vitest run tests/render/chunkGeometry.test.ts`
Expected: PASS (no behaviour change).

- [ ] **Step 2: Add the sample cache size to tuning**

In `src/data/tuning.ts`, inside `voxel`, after `remeshMs: 5,`:

```ts
    sampleCache: 128,       // chunks whose natural samples are kept for fast re-meshing (about 0.3 MB each)
```

- [ ] **Step 3: Write the failing tests**

Create `tests/voxel/builder.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/core/random';
import { tileOf } from '../../src/geology/volume';
import { MAX_SLOTS, buildChunkData } from '../../src/render/chunkGeometry';
import { SurfaceSampler } from '../../src/render/surfaceSampler';
import { ChunkBuilder, GroundGrid, tilesForChunk, type VoxelWorld } from '../../src/voxel/builder';
import { DigGrids } from '../../src/voxel/digGrid';
import { newGroundSample } from '../../src/voxel/mesher';
import { SolidityField, raycastSolid } from '../../src/voxel/solidity';
import { applyCut, laserCut } from '../../src/voxel/tools';
import { FakeVolume, GRID, SEED, makeHeights } from './fixtures';

const heights = makeHeights();
const world = (vol = new FakeVolume(heights)): VoxelWorld => ({ heights, volume: vol, seed: SEED, typeId: 'moon', glint: [[1, 0.8, 0.2], [0.2, 0.6, 1]] });

describe('chunk builder', () => {
  it('names the tiles a chunk needs, margin included', () => {
    expect(tilesForChunk(GRID, 0, 1, 0)).toEqual([0]);
    expect(tilesForChunk(GRID, 1, 1, 0).sort()).toEqual([0, 1]);
  });

  it('waits for missing tiles, loads them, then meshes', async () => {
    const vol = new FakeVolume(heights);
    vol.unloaded.add(tileOf(GRID, 0, 0));
    const b = new ChunkBuilder(world(vol), new DigGrids());
    expect(b.mesh('0,1,0')).toBeUndefined();
    const built = await b.build('0,1,0');
    expect(vol.loads).toEqual([[0]]);
    expect(built.mesh).not.toBeNull();
    expect(b.cached()).toBe(1);
    b.drop('0,1,0');
    expect(b.cached()).toBe(0);
  });

  it('returns no mesh for air and buried rock without sampling', () => {
    const b = new ChunkBuilder(world(), new DigGrids());
    expect(b.mesh('1,4,1')!.mesh).toBeNull();
    expect(b.mesh('1,0,1')!.mesh).toBeNull();
    expect(b.cached()).toBe(0);
  });

  it('collides where it draws', () => {
    const digs = new DigGrids();
    const w = world();
    const field = new SolidityField(heights, w.volume, SEED, digs);
    applyCut(laserCut({ x: 50, y: heights.height(50, 50), z: 50 }, 2), field, digs, 2);
    const m = new ChunkBuilder(w, digs).mesh('1,1,1')!.mesh!;
    let agree = 0;
    const count = m.positions.length / 3;
    for (let v = 0; v < count; v++) {
      const s = field.solidity(m.positions[v * 3], m.positions[v * 3 + 1], m.positions[v * 3 + 2]);
      if (Math.abs(s) < 0.1) agree++;
    }
    expect(agree / count).toBeGreaterThan(0.95);
    const hit = raycastSolid(field, { x: 40.5, y: 80, z: 40.5 }, { x: 0, y: -1, z: 0 }, 40)!;
    expect(Math.abs(field.solidity(hit.x, hit.y, hit.z))).toBeLessThan(0.02);
  });

  it('re-meshes one chunk after a carve in under 5 ms', () => {
    const digs = new DigGrids();
    const w = world();
    const b = new ChunkBuilder(w, digs);
    b.mesh('1,1,1');
    const field = new SolidityField(heights, w.volume, SEED, digs);
    const r = mulberry32(2), times: number[] = [];
    for (let n = 0; n < 15; n++) {
      const x = 36 + r() * 24, z = 36 + r() * 24;
      applyCut(laserCut({ x, y: heights.height(x, z), z }, 2), field, digs, 2);
      times.push(b.mesh('1,1,1')!.ms);
    }
    times.sort((p, q) => p - q);
    expect(times[7]).toBeLessThan(5);
  });
});

describe('undug ground look', () => {
  it('matches the height-grid tiles at their vertices', () => {
    const vol = new FakeVolume(heights);
    const data = buildChunkData(heights, new SurfaceSampler(vol), 'moon', 0, 0, 1, 100);
    const g = new GroundGrid(heights, vol, 'moon');
    const gs = newGroundSample();
    const per = 101;
    // Edge vertices of a height chunk sit exactly on height nodes (interior ones are jittered).
    for (const v of [0, 1, 37, 100, per * 50, per * 100 + 3]) {
      const x = data.positions[v * 3], z = data.positions[v * 3 + 2];
      g.at(x, z, gs);
      const bySlot = new Array<number>(MAX_SLOTS).fill(0);
      gs.mats.forEach((m, i) => {
        const slot = data.slots.indexOf(m);
        expect(slot).toBeGreaterThanOrEqual(0);
        bySlot[slot] += gs.weights[i];
      });
      for (let s = 0; s < MAX_SLOTS; s++) expect(bySlot[s]).toBeCloseTo((s < 4 ? data.weights0 : data.weights1)[v * 4 + (s % 4)], 5);
      for (let c = 0; c < 4; c++) expect(gs.under[c]).toBeCloseTo(data.under[v * 4 + c], 5);
    }
  });
});
```

Create `tests/voxel/client.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { ChunkBuilder, type VoxelWorld } from '../../src/voxel/builder';
import { VoxelClient, type WorkerLike } from '../../src/voxel/client';
import { DigGrids } from '../../src/voxel/digGrid';
import type { FromWorker, ToWorker } from '../../src/voxel/worker';
import { FakeVolume, SEED, makeHeights } from './fixtures';

const heights = makeHeights();
const world: VoxelWorld = { heights, volume: new FakeVolume(heights), seed: SEED, typeId: 'moon', glint: [] };
const bytes = new Uint8Array([1, 2, 3]);

class StubWorker implements WorkerLike {
  onmessage: ((e: { data: FromWorker }) => void) | null = null;
  onerror: ((e: { message?: string }) => void) | null = null;
  sent: ToWorker[] = [];
  terminated = false;
  constructor(private mode: 'answer' | 'fail' | 'silent') {}
  postMessage(msg: ToWorker): void {
    this.sent.push(msg);
    queueMicrotask(() => {
      if (this.mode === 'silent') return;
      if (msg.type === 'init') this.onmessage?.({ data: { type: 'ready' } });
      if (msg.type === 'build') {
        if (this.mode === 'fail') this.onerror?.({ message: 'boom' });
        else this.onmessage?.({ data: { type: 'mesh', id: msg.id, key: msg.key, mesh: null, ms: 1 } });
      }
    });
  }
  terminate(): void {
    this.terminated = true;
  }
}

describe('voxel client', () => {
  it('builds in the worker when it answers', async () => {
    const w = new StubWorker('answer');
    const c = new VoxelClient({ bytes, world, digs: new DigGrids(), createWorker: () => w, log: () => {} });
    expect(await c.request('1,1,1', true)).toEqual({ key: '1,1,1', mesh: null, ms: 1 });
    expect(c.usingWorker).toBe(true);
    expect(w.sent.map((m) => m.type)).toEqual(['init', 'build']);
    expect(w.sent[1]).toMatchObject({ urgent: true });
    c.dispose();
  });

  it('sends changed dig grids to the worker', () => {
    const w = new StubWorker('answer');
    const digs = new DigGrids();
    digs.raise(40, 40, 40, 255, 1);
    const c = new VoxelClient({ bytes, world, digs, createWorker: () => w, log: () => {} });
    c.sendGrids(['1,1,1', '9,9,9']);
    const g = w.sent.filter((m) => m.type === 'grids').pop() as Extract<ToWorker, { type: 'grids' }>;
    expect(g.grids[0].key).toBe('1,1,1');
    expect(g.grids[0].removal!.length).toBe(32768);
    expect(g.grids[1]).toEqual({ key: '9,9,9' });
    c.dispose();
  });

  it('falls back to the main thread when the worker fails, and says why', async () => {
    const logs: string[] = [];
    const w = new StubWorker('fail');
    const digs = new DigGrids();
    const c = new VoxelClient({ bytes, world, digs, createWorker: () => w, log: (m) => logs.push(m) });
    const r = await c.request('1,1,1');
    expect(c.usingWorker).toBe(false);
    expect(w.terminated).toBe(true);
    expect(logs.join(' ')).toMatch(/boom/);
    expect(r.mesh!.positions).toEqual((await new ChunkBuilder(world, digs).build('1,1,1')).mesh!.positions);
  });

  it('falls back when the worker goes silent', async () => {
    const logs: string[] = [];
    const c = new VoxelClient({ bytes, world, digs: new DigGrids(), createWorker: () => new StubWorker('silent'), timeoutMs: 30, log: (m) => logs.push(m) });
    expect((await c.request('1,1,1')).mesh).not.toBeNull();
    expect(logs.join(' ')).toMatch(/timed out/);
  });

  it('falls back at once when there is no worker', async () => {
    const logs: string[] = [];
    const c = new VoxelClient({ bytes, world, digs: new DigGrids(), createWorker: () => null, log: (m) => logs.push(m) });
    expect(c.usingWorker).toBe(false);
    expect((await c.request('1,4,1')).mesh).toBeNull();
    expect(logs.join(' ')).toMatch(/not available/);
  });
});
```

- [ ] **Step 4: Run them to see them fail**

Run: `npx vitest run tests/voxel/builder.test.ts tests/voxel/client.test.ts`
Expected: FAIL, `Failed to resolve import "../../src/voxel/builder"`.

- [ ] **Step 5: Write `src/voxel/builder.ts`**

```ts
import { TUNING as T } from '../data/tuning';
import type { PlanetTypeId } from '../data/planetTypes';
import { resource } from '../data/resources';
import type { VolumeGrid } from '../geology/model';
import { tileOf } from '../geology/volume';
import type { PlanetData } from '../planetgen/generate';
import type { HeightField } from '../planetgen/heightField';
import { materialWarp } from '../render/chunkGeometry';
import { srgbToLinear } from '../render/colour';
import { lookOf } from '../render/presets';
import { SurfaceSampler, type ColumnSource, type SurfaceSample } from '../render/surfaceSampler';
import { ChunkStreamer } from './chunks';
import { parseChunkKey, type DigGrids } from './digGrid';
import { digInput, meshChunk, type GroundLook, type GroundSample, type MeshData } from './mesher';
import { CHUNK, CellBlock, fillChunkSamples, newChunkSamples, type ChunkSamples } from './solidity';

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

/** Metres past a chunk that its samples read: the cell blend (6 m), the ground look's warp (3.5 m) and a node. */
const TILE_PAD = 12;

/** Volume tiles a chunk's samples and ground look read. */
export function tilesForChunk(grid: VolumeGrid, cx: number, _cy: number, cz: number): number[] {
  const out = new Set<number>();
  const ci0 = Math.max(0, Math.floor((cx * CHUNK - TILE_PAD) / grid.cell)), ci1 = Math.min(grid.nx - 1, Math.floor((cx * CHUNK + CHUNK + TILE_PAD) / grid.cell));
  const ck0 = Math.max(0, Math.floor((cz * CHUNK - TILE_PAD) / grid.cell)), ck1 = Math.min(grid.nz - 1, Math.floor((cz * CHUNK + CHUNK + TILE_PAD) / grid.cell));
  for (let ck = ck0; ck <= ck1; ck++) for (let ci = ci0; ci <= ci1; ci++) out.add(tileOf(grid, ci, ck));
  return [...out];
}

const KERNEL = [1, 2, 1];

/**
 * The undug ground look as the height-grid tiles build it at full detail (chunkGeometry.buildChunkData, step 1): a
 * material per height node sampled at a warped point, blurred 1-2-1 over the node's neighbours, and the regolith tint
 * of the node; between nodes both are interpolated, as the tiles' triangles do.
 */
export class GroundGrid implements GroundLook {
  private readonly sampler: SurfaceSampler;
  private readonly nodes = new Map<number, number>();
  private readonly colours = new Map<number, readonly [number, number, number]>();
  private readonly s: SurfaceSample = { material: 0, under: 0 };

  constructor(private readonly heights: HeightField, volume: ColumnSource, private readonly typeId: PlanetTypeId) {
    this.sampler = new SurfaceSampler(volume);
  }

  height(x: number, z: number): number {
    return this.heights.height(x, z);
  }

  colour(m: number): readonly [number, number, number] {
    let c = this.colours.get(m);
    if (!c) this.colours.set(m, (c = srgbToLinear(lookOf(m, this.typeId).color)));
    return c;
  }

  /** Material (low 16 bits) and under material (high bits) of height node (i, k). */
  private node(i: number, k: number): number {
    const key = (k + 1) * 65536 + i + 1;
    let v = this.nodes.get(key);
    if (v === undefined) {
      const h = this.heights, gx = i * h.spacing, gz = k * h.spacing;
      const wx = Math.max(0, Math.min(h.size, gx + materialWarp(gx, gz, 0)));
      const wz = Math.max(0, Math.min(h.size, gz + materialWarp(gx, gz, 1)));
      this.sampler.sample(wx, h.height(wx, wz), wz, this.s);
      v = this.s.material + this.s.under * 65536;
      if (this.nodes.size > 200000) this.nodes.clear();
      this.nodes.set(key, v);
    }
    return v;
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
      const i = i0 + di, k = k0 + dk;
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const m = this.node(i + a, k + b) % 65536, wt = (wn * KERNEL[a + 1] * KERNEL[b + 1]) / 16;
          const at = out.mats.indexOf(m);
          if (at >= 0) out.weights[at] += wt;
          else {
            out.mats.push(m);
            out.weights.push(wt);
          }
        }
      const under = Math.floor(this.node(i, k) / 65536), rgb = this.colour(under);
      out.under[0] += wn * rgb[0];
      out.under[1] += wn * rgb[1];
      out.under[2] += wn * rgb[2];
      out.under[3] += wn * lookOf(under, this.typeId).stain;
    }
  }
}

export interface BuiltMesh {
  key: string;
  mesh: MeshData | null;
  /** Milliseconds spent meshing, sampling excluded. */
  ms: number;
}

/** Builds carvable chunk meshes; keeps the natural samples of recent chunks so a re-mesh after a carve is fast. */
export class ChunkBuilder {
  readonly streamer: ChunkStreamer;
  private readonly ground: GroundGrid;
  private readonly cache = new Map<string, ChunkSamples>();

  constructor(private readonly world: VoxelWorld, private readonly digs: DigGrids) {
    this.streamer = new ChunkStreamer(world.heights, world.volume.grid.yBottom);
    this.ground = new GroundGrid(world.heights, world.volume, world.typeId);
  }

  /** Loads the tiles the chunk needs, then meshes it. */
  async build(key: string): Promise<BuiltMesh> {
    const [cx, cy, cz] = parseChunkKey(key);
    const v = this.world.volume;
    const missing = tilesForChunk(v.grid, cx, cy, cz).filter((t) => !v.isLoaded(t));
    if (missing.length) await v.load(missing);
    const r = this.mesh(key);
    if (!r) throw new Error(`Chunk ${key}: its tiles did not load`);
    return r;
  }

  /** Meshes the chunk now; undefined when a tile it needs is not loaded. */
  mesh(key: string): BuiltMesh | undefined {
    const [cx, cy, cz] = parseChunkKey(key);
    const kind = this.streamer.kind(cx, cy, cz);
    if (kind === 'air') return { key, mesh: null, ms: 0 };
    const dug = digInput(this.digs, cx, cy, cz);
    let samples = this.cache.get(key);
    if (samples) {
      this.cache.delete(key);
      this.cache.set(key, samples);
    } else {
      const w = this.world;
      const block = CellBlock.forChunk(w.volume, cx, cy, cz);
      if (!block) return undefined;
      if (kind === 'under' && !dug.any && !block.hasOpen()) return { key, mesh: null, ms: 0 };
      samples = newChunkSamples();
      if (!fillChunkSamples(w.heights, w.volume, w.seed, cx, cy, cz, samples, block)) return undefined;
      this.cache.set(key, samples);
      if (this.cache.size > T.voxel.sampleCache) this.cache.delete(this.cache.keys().next().value!);
    }
    const t0 = performance.now();
    const mesh = meshChunk({ cx, cy, cz, samples, digs: dug, ground: this.ground, glint: this.world.glint });
    return { key, mesh, ms: performance.now() - t0 };
  }

  drop(key: string): void {
    this.cache.delete(key);
  }

  cached(): number {
    return this.cache.size;
  }
}
```

- [ ] **Step 6: Write `src/voxel/worker.ts`**

```ts
import { blobToPlanet } from '../blob/planetBlob';
import { ChunkBuilder, voxelWorld } from './builder';
import { DigGrids } from './digGrid';
import type { MeshData } from './mesher';

export interface GridEntry {
  key: string;
  /** Absent when the chunk's dig grid was removed. */
  removal?: Uint8Array;
  tool?: Uint8Array;
}

export type ToWorker =
  | { type: 'init'; bytes: Uint8Array }
  | { type: 'grids'; grids: GridEntry[] }
  | { type: 'build'; id: number; key: string; urgent: boolean }
  | { type: 'drop'; key: string };

export type FromWorker =
  | { type: 'ready' }
  | { type: 'mesh'; id: number; key: string; mesh: MeshData | null; ms: number }
  | { type: 'error'; id?: number; message: string };

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<ToWorker>) => void) | null;
  postMessage(m: FromWorker, transfer?: Transferable[]): void;
};
const digs = new DigGrids();
let builder: ChunkBuilder | null = null;
let ready: Promise<void> = Promise.resolve();
const queue: { id: number; key: string }[] = [];
let running = false;
const say = (err: unknown) => (err instanceof Error ? err.message : String(err));

const transfers = (m: MeshData | null): Transferable[] =>
  m ? [m.positions.buffer, m.normals.buffer, m.index.buffer, m.weights0.buffer, m.weights1.buffer, m.under.buffer, m.cut.buffer, m.glint.buffer] : [];

async function run(): Promise<void> {
  if (running) return;
  running = true;
  try {
    await ready;
    while (queue.length && builder) {
      const job = queue.shift()!;
      try {
        const r = await builder.build(job.key);
        scope.postMessage({ type: 'mesh', id: job.id, key: job.key, mesh: r.mesh, ms: r.ms }, transfers(r.mesh));
      } catch (err) {
        scope.postMessage({ type: 'error', id: job.id, message: say(err) });
      }
    }
  } finally {
    running = false;
  }
}

scope.onmessage = (e) => {
  const msg = e.data;
  switch (msg.type) {
    case 'init':
      ready = blobToPlanet(msg.bytes).then(
        (p) => {
          builder = new ChunkBuilder(voxelWorld(p), digs);
          scope.postMessage({ type: 'ready' });
        },
        (err) => scope.postMessage({ type: 'error', message: `the planet did not load in the worker: ${say(err)}` }),
      );
      break;
    case 'grids':
      for (const g of msg.grids) {
        if (g.removal && g.tool) digs.put(g.key, { removal: g.removal, tool: g.tool });
        else digs.delete(g.key);
      }
      break;
    case 'build':
      if (msg.urgent) queue.unshift({ id: msg.id, key: msg.key });
      else queue.push({ id: msg.id, key: msg.key });
      void run();
      break;
    case 'drop':
      builder?.drop(msg.key);
      for (let i = queue.length - 1; i >= 0; i--) if (queue[i].key === msg.key) queue.splice(i, 1);
      break;
  }
};
```

A dropped job's promise is settled by the client (see `drop` there), so the worker forgets it silently. Grids arrive before the urgent build that needs them because messages are handled in order.

- [ ] **Step 7: Write `src/voxel/client.ts`**

```ts
import { TUNING as T } from '../data/tuning';
import { ChunkBuilder, type BuiltMesh, type VoxelWorld } from './builder';
import type { DigGrids } from './digGrid';
import type { FromWorker, GridEntry, ToWorker } from './worker';

export interface WorkerLike {
  postMessage(msg: ToWorker, transfer?: Transferable[]): void;
  onmessage: ((e: { data: FromWorker }) => void) | null;
  onerror: ((e: { message?: string }) => void) | null;
  terminate(): void;
}

export interface ClientOptions {
  /** The planet blob, as saved; the worker decodes its own copy. */
  bytes: Uint8Array;
  world: VoxelWorld;
  digs: DigGrids;
  createWorker?: () => WorkerLike | null;
  timeoutMs?: number;
  log?: (message: string) => void;
}

interface Pending {
  key: string;
  urgent: boolean;
  resolve(r: BuiltMesh): void;
  reject(e: Error): void;
}

export function defaultWorker(): WorkerLike | null {
  try {
    return new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike;
  } catch {
    return null;
  }
}

/** The main-thread side of meshing: a worker when it can, the main thread when the worker fails or goes silent. */
export class VoxelClient {
  private worker: WorkerLike | null = null;
  private fallback: ChunkBuilder | null = null;
  private readonly pending = new Map<number, Pending>();
  private nextId = 1;
  private lastHeard = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly timeoutMs: number;
  private readonly log: (m: string) => void;
  private local: Promise<void> = Promise.resolve();

  constructor(private readonly o: ClientOptions) {
    this.timeoutMs = o.timeoutMs ?? T.voxel.workerTimeoutMs;
    this.log = o.log ?? ((m) => console.warn(m));
    const w = (o.createWorker ?? defaultWorker)();
    if (!w) {
      this.fail('a background worker is not available');
      return;
    }
    this.worker = w;
    w.onmessage = (e) => this.heard(e.data);
    w.onerror = (e) => this.fail(`the worker failed: ${e.message ?? 'unknown error'}`);
    this.lastHeard = performance.now();
    w.postMessage({ type: 'init', bytes: o.bytes.slice() });
    this.sendGrids(o.digs.keys());
    this.timer = setInterval(() => {
      if (this.worker && this.pending.size && performance.now() - this.lastHeard > this.timeoutMs) this.fail(`the worker timed out after ${this.timeoutMs} ms`);
    }, Math.min(1000, this.timeoutMs / 2));
  }

  get usingWorker(): boolean {
    return this.worker !== null;
  }

  request(key: string, urgent = false): Promise<BuiltMesh> {
    return new Promise<BuiltMesh>((resolve, reject) => {
      const p: Pending = { key, urgent, resolve, reject };
      if (!this.worker) {
        this.runLocal(p);
        return;
      }
      const id = this.nextId++;
      if (!this.pending.size) this.lastHeard = performance.now();
      this.pending.set(id, p);
      this.worker.postMessage({ type: 'build', id, key, urgent });
    });
  }

  /** Copies the named dig grids (or their removal) to the worker; the fallback reads the shared grids directly. */
  sendGrids(keys: Iterable<string>): void {
    if (!this.worker) return;
    const grids: GridEntry[] = [];
    for (const key of keys) {
      const c = this.o.digs.chunk(key);
      grids.push(c ? { key, removal: c.removal.slice(), tool: c.tool.slice() } : { key });
    }
    if (grids.length) this.worker.postMessage({ type: 'grids', grids });
  }

  /** Forgets a chunk: its cached samples, and any non-urgent request for it (settled with no mesh). */
  drop(key: string): void {
    this.worker?.postMessage({ type: 'drop', key });
    this.fallback?.drop(key);
    for (const [id, p] of this.pending)
      if (p.key === key && !p.urgent) {
        this.pending.delete(id);
        p.resolve({ key, mesh: null, ms: 0 });
      }
  }

  dispose(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.worker?.terminate();
    this.worker = null;
    for (const p of this.pending.values()) p.reject(new Error('Voxel client closed'));
    this.pending.clear();
  }

  private heard(m: FromWorker): void {
    this.lastHeard = performance.now();
    if (m.type === 'ready') return;
    if (m.type === 'error' && m.id === undefined) {
      this.fail(m.message);
      return;
    }
    const p = this.pending.get(m.id!);
    if (!p) return;
    this.pending.delete(m.id!);
    if (m.type === 'mesh') p.resolve({ key: m.key, mesh: m.mesh, ms: m.ms });
    else p.reject(new Error(m.message));
  }

  private fail(reason: string): void {
    this.log(`Carvable meshing runs on the main thread: ${reason}.`);
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.worker?.terminate();
    this.worker = null;
    const waiting = [...this.pending.values()];
    this.pending.clear();
    for (const p of waiting) this.runLocal(p);
  }

  private runLocal(p: Pending): void {
    this.fallback ??= new ChunkBuilder(this.o.world, this.o.digs);
    const b = this.fallback;
    // One chunk per macrotask, so the main thread keeps drawing frames while it meshes.
    this.local = this.local.then(
      () =>
        new Promise<void>((done) =>
          setTimeout(() => {
            b.build(p.key).then(p.resolve, p.reject).finally(done);
          }, 0),
        ),
    );
  }
}
```

- [ ] **Step 8: Run the tests to see them pass**

Run: `npx vitest run tests/voxel/builder.test.ts tests/voxel/client.test.ts`
Expected: PASS, 6 + 5 tests. If the 5 ms re-mesh test fails, profile `meshChunk` (the per-vertex `ground.at` and the material lists are the likely cost) and keep the threshold.

- [ ] **Step 9: Build check**

Run: `npm run build`
Expected: the type check passes and Vite emits a separate worker chunk for `src/voxel/worker.ts`.

- [ ] **Step 10: Commit**

```bash
git add src/render/chunkGeometry.ts src/data/tuning.ts src/voxel/builder.ts src/voxel/worker.ts src/voxel/client.ts tests/voxel/builder.test.ts tests/voxel/client.test.ts
git commit -m "feat(voxel): chunk builder with cached samples, background worker and main-thread fallback"
```

---

### Task 6: Carvable look in the terrain shader

**Files:**
- Modify: `src/render/terrainShader.ts` (whole file below), `src/render/terrainMaterial.ts` (whole file below), `src/render/chunkGeometry.ts` (cut and glint arrays)
- Test: `tests/render/terrainMaterial.test.ts`, `tests/render/chunkGeometry.test.ts`

**Interfaces:**
- Consumes: `TUNING.carvedLook` (`freshBright`, `markStrength`, `glintScale`), `TUNING.voxel.holeWindow`; `MATERIAL_LOOKS` (untinted colours) and `lookOf` from `src/render/presets.ts`; the mesh attributes of Task 3 (`aCut` = cut, `aGlint` = glint)
- Produces:
  - `terrainShader.ts`: `VERTEX_HEAD`, `CURVE`, `PROJECT_CURVED`, `VERTEX_BODY`, `FRAGMENT_HEAD`, `FRAGMENT_COLOUR`, `FRAGMENT_NORMAL` (as before, extended), plus `HOLE_TEST`, `FRAGMENT_ROUGHNESS`, `FRAGMENT_METALNESS`, `FRAGMENT_EMISSIVE`
  - `terrainMaterial.ts`: `WorldUniforms` gains `uFresh`, `uMark`, `uGlintScale`; `interface HoleUniforms { uHole: { value: THREE.DataTexture }; uHoleRect: { value: THREE.Vector4 } }`; `createHoleUniforms(n?: number): HoleUniforms`; `holeMaterial<M extends THREE.Material>(mat: M, hole: HoleUniforms, world: WorldUniforms | null, key: string): M`; `createHoleDepthMaterial(world: WorldUniforms, hole: HoleUniforms): THREE.MeshDepthMaterial`; `createTerrainMaterial(world: WorldUniforms, slots: number[], typeId: PlanetTypeId, hole?: HoleUniforms): THREE.MeshStandardMaterial` (program key `terrain-look-3`; `uHoleOn` is 1 only when `hole` is given)
  - `chunkGeometry.ts`: `ChunkData` gains `cut: Float32Array` and `glint: Float32Array` (4 floats per vertex, all zero)

Height-grid tiles and carvable chunks use the same program. Height-grid materials get the hole (`uHoleOn = 1`), so wherever a column is drawn by carvable chunks the tiles discard their pixels. The hole texture holds one byte per 32 m column of a window around the camera; `uHoleRect` = (window origin x − 0.5, origin z − 0.5, window size in metres, 0): the half-metre shift matches the carvable mesh, whose owned quads run from −0.5 m to +31.5 m in each column.

Three-sided projection: pixels whose world normal is within about 23° of up (`tw.y ≥ 0.97`) keep the top projection, so all undug up-facing ground is unchanged. Steeper pixels choose one wall plane per pixel by comparing a value-noise dither with the facing weights, which keeps a single pattern evaluation (one Voronoi call) and breaks the switch between planes into ragged patches rather than a straight seam. This also applies to height-grid cliffs, so both sides of the seam agree.

- [ ] **Step 1: Write the failing tests**

Append to `tests/render/terrainMaterial.test.ts` after the existing `describe` (move the two import lines up to the file's other imports):

```ts
import { FRAGMENT_COLOUR } from '../../src/render/terrainShader';
import { addHoleTestFor, createHoleDepthMaterial, createHoleUniforms, holeMaterial } from '../../src/render/terrainMaterial';

describe('carvable look', () => {
  const count = (s: string, call: string) => s.split(call).length - 1;

  it('keeps the compile discipline: shared noise, one Voronoi, unrolled slots', () => {
    expect(count(FRAGMENT_COLOUR, 'fbm(')).toBe(9);
    expect(count(FRAGMENT_COLOUR, 'vn(')).toBe(6);
    expect(count(FRAGMENT_COLOUR, 'vor(')).toBe(1);
    expect(count(FRAGMENT_COLOUR, 'tiny(')).toBe(1);
    expect(FRAGMENT_COLOUR).not.toMatch(/\bfor\s*\(/);
  });

  it('reads the cut and glint attributes and the true slot colours', () => {
    const sh = shaderOf();
    injectTerrain(sh, {});
    expect(sh.vertexShader).toContain('attribute vec4 aCut');
    expect(sh.vertexShader).toContain('attribute vec4 aGlint');
    expect(sh.vertexShader).toContain('vWn = normalize(mat3(modelMatrix) * objectNormal)');
    expect(sh.fragmentShader).toContain('uniform vec3 uSlotTrue[8]');
    expect(sh.fragmentShader).toContain('discard');
    expect(sh.fragmentShader).toContain('roughnessFactor = mix(roughnessFactor');
    expect(sh.fragmentShader).toContain('totalEmissiveRadiance += vGlint.rgb');
  });

  it('gives height-grid materials the hole and carvable ones none, on one program', () => {
    const world = createWorldUniforms(WORLD_LOOKS.storm);
    const hole = createHoleUniforms(4);
    const grid = createTerrainMaterial(world, [REGOLITH], 'storm', hole);
    const carved = createTerrainMaterial(world, [REGOLITH], 'storm');
    expect(grid.customProgramCacheKey()).toBe('terrain-look-3');
    expect(carved.customProgramCacheKey()).toBe('terrain-look-3');
    const sg = shaderOf(), sc = shaderOf();
    grid.onBeforeCompile(sg as never, undefined as never);
    carved.onBeforeCompile(sc as never, undefined as never);
    expect(sg.uniforms.uHoleOn.value).toBe(1);
    expect(sc.uniforms.uHoleOn.value).toBe(0);
    expect(sg.uniforms.uHole).toBe(hole.uHole);
    expect(sc.uniforms.uHole).toBeDefined();
    expect((sg.uniforms.uSlotTrue.value as THREE.Vector3[]).length).toBe(8);
    expect(sg.uniforms.uFresh).toBe(world.uFresh);
    expect(hole.uHole.value.image.width).toBe(4);
  });

  it('cuts the hole into skirts, the plain and shadow depth too', () => {
    const world = createWorldUniforms(WORLD_LOOKS.asteroid);
    const hole = createHoleUniforms(4);
    const lambert = holeMaterial(new THREE.MeshLambertMaterial(), hole, null, 'plain');
    const sh = { vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader, uniforms: {} as Record<string, THREE.IUniform> };
    lambert.onBeforeCompile(sh as never, undefined as never);
    expect(sh.fragmentShader).toContain('discard');
    expect(sh.uniforms.uHoleRect).toBe(hole.uHoleRect);
    expect(lambert.customProgramCacheKey()).toBe('plain-hole');
    const depth = createHoleDepthMaterial(world, hole);
    const ds = { vertexShader: THREE.ShaderLib.depth.vertexShader, fragmentShader: THREE.ShaderLib.depth.fragmentShader, uniforms: {} as Record<string, THREE.IUniform> };
    depth.onBeforeCompile(ds as never, undefined as never);
    expect(ds.vertexShader).toContain('instanceMatrix * mvPosition');
    expect(ds.fragmentShader).toContain('discard');
    expect(depth.customProgramCacheKey()).toBe('hole-curve-depth-1');
    expect(typeof addHoleTestFor).toBe('function');
  });
});
```

Append to `tests/render/chunkGeometry.test.ts`, inside `describe('buildChunkData', …)` (which already has `d`, `per` and `verts`):

```ts
  it('gives height-grid vertices no cut and no glint', () => {
    expect(d.cut.length).toBe(verts * 4);
    expect(d.glint.length).toBe(verts * 4);
    expect(d.cut.every((v) => v === 0)).toBe(true);
    expect(d.glint.every((v) => v === 0)).toBe(true);
  });
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run tests/render/terrainMaterial.test.ts tests/render/chunkGeometry.test.ts`
Expected: FAIL, `createHoleUniforms` is not exported, the `vn(` count is 5, and `d.cut` is undefined.

- [ ] **Step 3: Replace `src/render/terrainShader.ts`**

```ts
/** GLSL for the ground. Ported from the approved look C prototype; see docs/design/look.md section 4. */

export const VERTEX_HEAD = /* glsl */ `
attribute vec4 aW0; attribute vec4 aW1; attribute vec4 aUnder; attribute vec4 aCut; attribute vec4 aGlint;
varying vec3 vWp; varying vec4 vW0; varying vec4 vW1; varying vec4 vUnder; varying vec4 vCut; varying vec4 vGlint; varying vec3 vWn;
uniform float uCurve; uniform vec3 uEye;`;

/**
 * Horizon drop for the terrain, applied at begin_vertex (before instancing) and measured from the main camera.
 * It lowers object-space y, so it relies on chunk meshes having no rotation or scale.
 */
export const CURVE = /* glsl */ `
if (uCurve > 0.0) {
  vec4 wp = modelMatrix * vec4(transformed, 1.0);
  vec2 d = wp.xz - uEye.xz;
  transformed.y -= dot(d, d) / (2.0 * uCurve);
}`;

/** Full replacement for #include <project_vertex>: drops each vertex in world space (so rotated meshes drop straight down), measured from the main camera. */
export const PROJECT_CURVED = /* glsl */ `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
vec4 wp = modelMatrix * mvPosition;
if ( uCurve > 0.0 ) { vec2 cd = wp.xz - uEye.xz; wp.y -= dot( cd, cd ) / ( 2.0 * uCurve ); }
mvPosition = viewMatrix * wp;
gl_Position = projectionMatrix * mvPosition;`;

export const VERTEX_BODY = /* glsl */ `
vWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vW0 = aW0; vW1 = aW1; vUnder = aUnder; vCut = aCut; vGlint = aGlint;
vWn = normalize(mat3(modelMatrix) * objectNormal);`;

export const FRAGMENT_HEAD = /* glsl */ `
uniform vec3 uSlotCol[8]; uniform vec3 uSlotTrue[8]; uniform float uSlotPat[8]; uniform float uSlotRelief[8];
uniform float uTiny; uniform float uBump; uniform vec2 uWind;
uniform float uFresh; uniform float uMark; uniform float uGlintScale;
uniform sampler2D uHole; uniform vec4 uHoleRect; uniform float uHoleOn;
varying vec3 vWp; varying vec4 vW0; varying vec4 vW1; varying vec4 vUnder; varying vec4 vCut; varying vec4 vGlint; varying vec3 vWn;
// Hash that stays precise at planet coordinates (thousands of metres): the first fract keeps the numbers small.
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p+n+17.0)); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
// Each octave is rotated so value-noise contours do not line up with the axes.
float fbm(vec2 p){ float s=0.0,a=0.5; mat2 r = mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<4;i++){ s+=a*vn(p); p=r*p+17.1; a*=0.5; } return s/0.9375; }
vec2 vor(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=8.0,d2=8.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); vec2 r=o+h22(i+o)*0.9-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d; }
  return vec2(sqrt(d1), sqrt(d2)-sqrt(d1)); }
vec2 tiny(vec2 p, float px){ vec2 acc = vec2(0.0); float sc = 1.2;
  for(int s=0;s<3;s++){ float fw = 1.0 - smoothstep(sc*0.08, sc*0.35, px); vec2 q = p/sc; vec2 i = floor(q);
    // The four nearest cells (not all nine) keep the compiled shader small; radii are capped so rims stay inside them.
    vec2 o = step(0.5, fract(q)) - 1.0;
    for(int y=0;y<=1;y++) for(int x=0;x<=1;x++){ vec2 c = i+o+vec2(x,y); float on = step(h21(c+3.1*float(s)), 0.3);
      vec2 ctr = c + 0.25 + 0.5*h22(c+7.0); float R = 0.12 + 0.2*pow(h21(c+11.0), 2.0); float d = length(q-ctr)/R;
      float fresh = h21(c+19.0); fresh = fresh*fresh*fresh;
      float depth = (0.05+0.15*fresh)*2.0*R*sc, rim = (0.01+0.03*fresh)*2.0*R*sc;
      acc.x += on*fw*(d < 1.0 ? -depth + (depth+rim)*d*d : rim*max(0.0, pow(d,-3.0) - 0.244)/0.756); // the rim tail reaches zero smoothly at 1.6 R
      acc.y = max(acc.y, on*fw*fresh*exp(-pow((d-1.0)/0.18,2.0))); }
    sc *= 2.8; }
  return acc; }`;

/**
 * Discards height-grid pixels over columns drawn by carvable chunks. Injected after clipping_planes_fragment.
 * uHoleOn is a per-material uniform, so carvable chunks share this program without the hole.
 */
export const HOLE_TEST = /* glsl */ `
if (uHoleOn > 0.5) { vec2 hu = (vWp.xz - uHoleRect.xy) / uHoleRect.z;
  if (hu.x >= 0.0 && hu.y >= 0.0 && hu.x < 1.0 && hu.y < 1.0 && texture2D(uHole, hu).r > 0.5) discard; }`;

/** Unrolled per-slot code: GLSL compilers on Windows (D3D) take many seconds over loops that index arrays. */
const SLOTS = [0, 1, 2, 3, 4, 5, 6, 7];
const W = (i: number) => `${i < 4 ? 'vW0' : 'vW1'}.${'xyzw'[i % 4]}`;
/** A slot's colour: the planet-tinted look, or its true brighter colour on fresh-cut rock. */
const C = (i: number) => `mix(uSlotCol[${i}], uSlotTrue[${i}]*uFresh, vCut.x)`;

export const FRAGMENT_COLOUR = /* glsl */ `
// Three-sided projection. Gentle slopes keep the top projection, so undug ground looks exactly as before. Steeper
// pixels pick one wall plane by a noise dither weighted by facing: one pattern evaluation, and the switch between
// planes breaks into ragged patches instead of a straight seam.
vec3 nw = normalize(vWn); vec3 tw = pow(abs(nw), vec3(4.0)); tw /= tw.x + tw.y + tw.z;
float pxTop = length(fwidth(vWp.xz)), pxSide = 0.8165 * length(fwidth(vWp));
float dz = clamp((vn(vec2(vWp.x + 0.71*vWp.y, vWp.z - 0.53*vWp.y) * 1.7) - 0.5) * 1.8 + 0.5, 0.0, 1.0);
vec2 P = vWp.xz; float px = pxTop;
if (tw.y < 0.97) { px = pxSide; P = dz < tw.x ? vWp.zy : dz < tw.x + tw.z ? vWp.xy : vWp.xz; }
// Bare rock: fresh cuts and natural cave walls carry no surface dust.
float bare = max(vCut.x, vCut.y);
float near = 1.0 - smoothstep(0.04, 0.25, px); float mid = 1.0 - smoothstep(0.3, 1.5, px);
// Edge noise: three pairs of fields, computed once. Each slot mixes each pair at its own angle (seeded by its colour,
// so neighbouring chunks agree), which gives every material its own ragged boundary without per-slot noise calls.
vec2 nA = vec2(fbm(P*0.22), fbm(P*0.22 + 41.3)) - 0.5;
vec2 nB = vec2(fbm(P*0.7 + 13.1), fbm(P*0.7 + 77.7)) - 0.5;
mat2 rot = mat2(0.8,0.6,-0.6,0.8);
vec2 nC = vec2(vn(rot*P*2.3), vn(rot*P*2.3 + 29.9)) - 0.5;
// Fine edge noise fades out once it is smaller than a pixel, or the boundary breaks into speckled steps.
float fB = 1.0 - smoothstep(0.35, 1.4, px), fC = 1.0 - smoothstep(0.1, 0.45, px);
int m = 0, m2 = 0; float best = -9.0, best2 = -9.0; float sc; float th;
${SLOTS.map((i) => `th = fract(dot(uSlotCol[${i}], vec3(91.7, 37.3, 17.9))) * 6.2832;
sc = ${W(i)} < 0.001 ? -9.0 : ${W(i)} + 0.85*dot(nA, vec2(cos(th), sin(th))) + 0.55*fB*dot(nB, vec2(cos(th*1.7+1.0), sin(th*1.7+1.0))) + 0.28*fC*dot(nC, vec2(cos(th*2.3+2.0), sin(th*2.3+2.0)));
if(sc > best){ best2 = best; m2 = m; best = sc; m = ${i}; } else if(sc > best2){ best2 = sc; m2 = ${i}; }`).join('\n')}
vec3 col = vec3(0.5); vec3 col2 = vec3(0.5); float pat = 0.0; float relief = 1.0;
${SLOTS.map((i) => `if(m == ${i}){ col = ${C(i)}; pat = uSlotPat[${i}]; relief = uSlotRelief[${i}]; } if(m2 == ${i}) col2 = ${C(i)};`).join('\n')}
// Antialias the edge: within about a pixel of the boundary, blend half-way toward the runner-up's base colour.
float gap = best - best2; float gapW = fwidth(gap);
float edgeMix = best2 > -8.0 && gap < 0.06 ? 0.5 * (1.0 - clamp(gap / max(min(gapW, 0.06), 1e-4), 0.0, 1.0)) : 0.0;
if(best2 <= -8.0) col2 = col;
col = mix(col, col2, edgeMix);
float bumpH = 0.0;
// Shared noise for the patterns, computed once: separate noise calls in every branch made the shader take
// several seconds to compile on Windows. nA and nB (from the edge noise) are the 0.22 and 0.7 per-metre scales.
vec2 L = vec2(fbm(P*0.05), fbm(P.yx*0.05 + 5.0));
float H = fbm(P*4.0);
float A1 = nA.x + 0.5, A2 = nA.y + 0.5, B1 = nB.x + 0.5, B2 = nB.y + 0.5;
// One Voronoi call for whichever pattern this pixel uses.
vec2 vin = pat < 0.5 ? P*7.0
  : pat < 2.5 ? P*0.45 + 0.8*L
  : pat < 3.5 ? P*0.18 + 0.4*L
  : P*0.05 + 0.6*L;
vec2 v = vor(vin);
if(pat < 0.5){ col = mix(col, vUnder.rgb, vUnder.a); col *= 0.88 + 0.24*B1;
  float peb = 1.0-smoothstep(0.05,0.16,v.x);
  float has = step(0.7,h21(floor(P*7.0))) * (h21(floor(P*7.0)+3.0) > 0.5 ? -0.6 : 1.0);
  col *= 1.0 - 0.3*peb*has*near*(1.0 - bare); bumpH = A1*0.25 + H*0.03*near; }
else if(pat < 1.5){ float r1 = sin(dot(P, uWind)*6.0 + 2.0*A2); float r2 = sin(dot(P, uWind)*1.6 + 3.0*L.x);
  col *= 0.95 + 0.05*r2*mid + 0.03*r1*near; bumpH = r1*0.02*near + r2*0.08*mid; }
else if(pat < 2.5){ float crack = (1.0-smoothstep(0.02, 0.1 + px*0.45, v.y)) * (1.0 - smoothstep(0.15, 0.6, px));
  col *= 0.8 + 0.4*h21(floor(vin)+v.x)*mid + 0.2*(1.0-mid); col = mix(col, col*0.35, crack*mid); col *= mix(0.85, 1.0, mid); col += 0.06*pow(vn(P*7.0),8.0)*near;
  bumpH = -crack*0.35*mid + vn(P*1.5)*0.5*mid + H*0.08*near; }
else if(pat < 3.5){ float lw = 0.07 + 3.0*px*0.18; float rimL = (1.0-smoothstep(0.0,lw,v.y)) * (0.07/lw); // widen thin lines to a pixel and dim them to match, so they never break into dots
  col = mix(col, col*0.72, rimL*0.8); col *= 0.96 + 0.06*B2; bumpH = rimL*0.12 + H*0.02; }
else if(pat < 4.5){ float lam = sin((vWp.y + 0.035*P.x + 6.0*L.x)*5.0);
  col *= 0.94 + 0.03*lam*near + 0.12*fbm(P*0.4 + vWp.y*0.1);
  float jw = 0.05 + 3.0*px*0.09; float joint = (1.0-smoothstep(0.0,jw,abs(fract((P.x*0.7+P.y*0.7)/11.0 + 0.3*L.y + vWp.y*0.006)-0.5))) * (0.05/jw);
  col *= 1.0 - joint*0.18*mid; // Bedding shows in colour only: a bump that follows height jumps at every triangle edge, and one of x + z alone draws straight streaks.
  bumpH = -joint*0.2*mid + (fbm(rot*P*0.5 + 0.3*L) - 0.5)*0.35*mid; }
else { float fw = 0.012 + 3.0*px*0.05; float fr = (1.0-smoothstep(0.0,fw,v.y)) * (0.012/fw) * step(0.55, L.y) * mid;
  col *= 0.95 + 0.07*B1; col = mix(col, col*0.75, fr*0.7); col += 0.25*pow(vn(P*9.0),14.0)*near; bumpH = -fr*0.08 + B2*0.2; }
// Tool marks on fresh-cut rock, from the shared noise: laser cups, broad smooth curves from the borer and the
// vehicle (bent by A1, so never straight), and shattered faces from a charge.
float mk = vCut.z < 0.5 ? 0.0
  : vCut.z < 1.5 ? -0.1 * (1.0 - smoothstep(0.0, 0.3, length(nC)))
  : vCut.z < 2.5 ? 0.08 * sin(dot(vWp, vec3(0.9, 1.3, 0.7)) * 1.2 + 4.0 * A1)
  : 0.18 * (H - 0.5) + 0.1 * (abs(fract(A2 * 5.0) - 0.5) - 0.25);
bumpH = mix(bumpH, 0.3 * bumpH + mk * uMark, vCut.x);
col *= 1.0 + 0.6 * mk * uMark * vCut.x;
vec2 tc = tiny(P, px); float tiw = uTiny * (pat > 0.5 && pat < 2.5 ? 0.0 : 1.0) * (pat > 3.5 && pat < 4.5 ? 0.0 : 1.0) * (1.0 - bare);
// Each material has its own bumps, so bump height jumps at a boundary; fade it to zero over a few pixels there,
// or the lighting draws a dark stepped outline along the edge.
float edgeFlat = best2 > -8.0 ? clamp(gap / max(8.0 * gapW, 1e-4), 0.0, 1.0) : 1.0;
bumpH = (bumpH + tc.x * tiw) * relief * edgeFlat; col *= 1.0 + 0.35*tc.y*tiw;
// Ore glints on exposed rock, in the commodity colour; denser where the grade is higher. Specks sit at jittered
// points of a fine grid, so they never line up, and fade out before they are smaller than a pixel.
vec2 gq = P * uGlintScale; vec2 gi = floor(gq);
float glintSpeck = vGlint.a > 0.0
  ? step(h21(gi + 5.3), vGlint.a * 2.5) * (1.0 - smoothstep(0.12, 0.3, length(fract(gq) - 0.25 - 0.5 * h22(gi + 1.7)))) * (1.0 - smoothstep(0.5, 1.0, px * uGlintScale))
  : 0.0;
col = mix(col, vGlint.rgb, glintSpeck * 0.8);
diffuseColor.rgb = col;`;

/** Glints are glossy and a little metallic, and catch a touch of light of their own. */
export const FRAGMENT_ROUGHNESS = /* glsl */ `
roughnessFactor = mix(roughnessFactor, 0.3, glintSpeck);`;
export const FRAGMENT_METALNESS = /* glsl */ `
metalnessFactor = mix(metalnessFactor, 0.7, glintSpeck);`;
export const FRAGMENT_EMISSIVE = /* glsl */ `
totalEmissiveRadiance += vGlint.rgb * glintSpeck * 0.3;`;

export const FRAGMENT_NORMAL = /* glsl */ `
{ vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition); float bx = dFdx(bumpH), by = dFdy(bumpH);
  vec3 r1 = cross(dpdy, normal), r2 = cross(normal, dpdx); float det = dot(dpdx, r1);
  vec3 gr = sign(det) * (bx * r1 + by * r2) * uBump;
  // Cap the tilt at about 30 degrees: a sharp bump edge inside one 2x2 pixel block otherwise turns into black dots.
  float cap = 0.6 * abs(det), gl = length(gr); if (gl > cap) gr *= cap / gl;
  normal = normalize(abs(det) * normal - gr); }`;
```

- [ ] **Step 4: Replace `src/render/terrainMaterial.ts`**

```ts
import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import type { PlanetTypeId } from '../data/planetTypes';
import { MAX_SLOTS } from './chunkGeometry';
import { srgbToLinear } from './colour';
import { MATERIAL_LOOKS, lookOf, type WorldLook } from './presets';
import {
  CURVE, FRAGMENT_COLOUR, FRAGMENT_EMISSIVE, FRAGMENT_HEAD, FRAGMENT_METALNESS, FRAGMENT_NORMAL, FRAGMENT_ROUGHNESS, HOLE_TEST,
  PROJECT_CURVED, VERTEX_BODY, VERTEX_HEAD,
} from './terrainShader';

export interface WorldUniforms {
  uTiny: { value: number };
  uBump: { value: number };
  uWind: { value: THREE.Vector2 };
  uCurve: { value: number };
  /** Main camera position; the viewer updates it every frame. */
  uEye: { value: THREE.Vector3 };
  /** Brightness of fresh-cut rock over its true colour. */
  uFresh: { value: number };
  /** Relief of the tool marks. */
  uMark: { value: number };
  /** Ore glint specks per metre. */
  uGlintScale: { value: number };
}

export function createWorldUniforms(look: WorldLook): WorldUniforms {
  return {
    uTiny: { value: look.tiny },
    uBump: { value: look.bump },
    uWind: { value: new THREE.Vector2(...look.wind).normalize() },
    uCurve: { value: look.atmosphere.curveRadius },
    uEye: { value: new THREE.Vector3() },
    uFresh: { value: T.carvedLook.freshBright },
    uMark: { value: T.carvedLook.markStrength },
    uGlintScale: { value: T.carvedLook.glintScale },
  };
}

/** Where the height grid gives way to carvable chunks: one byte per 32 m column of a window around the camera. */
export interface HoleUniforms {
  uHole: { value: THREE.DataTexture };
  /** Window origin x and z (shifted half a metre to match the carvable mesh), window size in metres, unused. */
  uHoleRect: { value: THREE.Vector4 };
}

export function createHoleUniforms(n: number = T.voxel.holeWindow): HoleUniforms {
  const tex = new THREE.DataTexture(new Uint8Array(n * n), n, n, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return { uHole: { value: tex }, uHoleRect: { value: new THREE.Vector4(0, 0, n * T.voxel.chunk, 0) } };
}

let noHole: HoleUniforms | null = null;
/** A one-texel empty hole, for terrain materials that never discard; the shared program still declares the uniforms. */
const emptyHole = (): HoleUniforms => (noHole ??= createHoleUniforms(1));

type Shader = { vertexShader: string; fragmentShader: string; uniforms: Record<string, THREE.IUniform> };

function put(src: string, at: string, add: string): string {
  if (!src.includes(at)) throw new Error(`Terrain shader injection point missing: ${at}`);
  return src.replace(at, `${at}\n${add}`);
}

/**
 * Vertex shader text with the horizon drop applied at project_vertex, so each instance drops from its own position.
 * For rocks and depth materials. The terrain does not use this; it drops at begin_vertex instead (see CURVE).
 */
export function curveVertex(vertexShader: string): string {
  const withUniforms = put(vertexShader, '#include <common>', 'uniform float uCurve;\nuniform vec3 uEye;');
  const at = '#include <project_vertex>';
  if (!withUniforms.includes(at)) throw new Error(`Terrain shader injection point missing: ${at}`);
  return withUniforms.replace(at, () => PROJECT_CURVED);
}

/** Depth material for shadow maps of curved worlds. Terrain and instanced rocks both use it. */
export function createCurveDepthMaterial(world: WorldUniforms): THREE.MeshDepthMaterial {
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uCurve: world.uCurve, uEye: world.uEye });
    shader.vertexShader = curveVertex(shader.vertexShader);
  };
  mat.customProgramCacheKey = () => 'curve-depth-1';
  return mat;
}

/** Adds the hole test to any built-in material's shader: a world-position varying and a discard. */
export function addHoleTestFor(shader: Shader, hole: HoleUniforms): void {
  Object.assign(shader.uniforms, hole);
  shader.vertexShader = put(shader.vertexShader, '#include <common>', 'varying vec2 vHoleP;');
  shader.vertexShader = put(shader.vertexShader, '#include <begin_vertex>', 'vHoleP = (modelMatrix * vec4(transformed, 1.0)).xz;');
  shader.fragmentShader = put(shader.fragmentShader, '#include <common>', 'varying vec2 vHoleP; uniform sampler2D uHole; uniform vec4 uHoleRect;');
  shader.fragmentShader = put(
    shader.fragmentShader,
    '#include <clipping_planes_fragment>',
    `{ vec2 hu = (vHoleP - uHoleRect.xy) / uHoleRect.z;
  if (hu.x >= 0.0 && hu.y >= 0.0 && hu.x < 1.0 && hu.y < 1.0 && texture2D(uHole, hu).r > 0.5) discard; }`,
  );
}

/** Gives a built-in material (skirts, the plain) the hole, and the horizon drop when the world is curved. */
export function holeMaterial<M extends THREE.Material>(mat: M, hole: HoleUniforms, world: WorldUniforms | null, key: string): M {
  const curved = !!world && world.uCurve.value > 0;
  mat.onBeforeCompile = (shader) => {
    if (curved) {
      Object.assign(shader.uniforms, { uCurve: world!.uCurve, uEye: world!.uEye });
      shader.vertexShader = curveVertex(shader.vertexShader);
    }
    addHoleTestFor(shader as unknown as Shader, hole);
  };
  mat.customProgramCacheKey = () => `${key}-hole${curved ? '-curve' : ''}`;
  mat.needsUpdate = true;
  return mat;
}

/** Shadow depth for height-grid tiles: the same hole, so tiles over a dug pit cast no shadow into it. */
export function createHoleDepthMaterial(world: WorldUniforms, hole: HoleUniforms): THREE.MeshDepthMaterial {
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  const curved = world.uCurve.value > 0;
  mat.onBeforeCompile = (shader) => {
    if (curved) {
      Object.assign(shader.uniforms, { uCurve: world.uCurve, uEye: world.uEye });
      shader.vertexShader = curveVertex(shader.vertexShader);
    }
    addHoleTestFor(shader as unknown as Shader, hole);
  };
  mat.customProgramCacheKey = () => (curved ? 'hole-curve-depth-1' : 'hole-depth-1');
  return mat;
}

export function injectTerrain(shader: Shader, uniforms: Record<string, THREE.IUniform>): void {
  Object.assign(shader.uniforms, uniforms);
  let v = put(shader.vertexShader, '#include <common>', VERTEX_HEAD);
  v = put(v, '#include <begin_vertex>', VERTEX_BODY + CURVE);
  shader.vertexShader = v;
  let f = put(shader.fragmentShader, '#include <common>', FRAGMENT_HEAD);
  f = put(f, '#include <clipping_planes_fragment>', HOLE_TEST);
  f = put(f, '#include <color_fragment>', FRAGMENT_COLOUR);
  f = put(f, '#include <roughnessmap_fragment>', FRAGMENT_ROUGHNESS);
  f = put(f, '#include <metalnessmap_fragment>', FRAGMENT_METALNESS);
  f = put(f, '#include <normal_fragment_maps>', FRAGMENT_NORMAL);
  f = put(f, '#include <emissivemap_fragment>', FRAGMENT_EMISSIVE);
  shader.fragmentShader = f;
}

/**
 * A terrain material for one chunk: its own slot colours and patterns, the world's shared uniforms, one shared
 * program for height-grid tiles and carvable chunks alike. Height-grid tiles pass the hole; carvable chunks do not.
 */
export function createTerrainMaterial(world: WorldUniforms, slots: number[], typeId: PlanetTypeId, hole?: HoleUniforms): THREE.MeshStandardMaterial {
  const slot = (i: number) => slots[i] ?? slots[0];
  const col = Array.from({ length: MAX_SLOTS }, (_, i) => new THREE.Vector3(...srgbToLinear(lookOf(slot(i), typeId).color)));
  const trueCol = Array.from({ length: MAX_SLOTS }, (_, i) => new THREE.Vector3(...srgbToLinear((MATERIAL_LOOKS[slot(i)] ?? lookOf(slot(i), typeId)).color)));
  const pat = Array.from({ length: MAX_SLOTS }, (_, i) => lookOf(slot(i), typeId).pattern);
  const relief = Array.from({ length: MAX_SLOTS }, (_, i) => lookOf(slot(i), typeId).relief);
  const h = hole ?? emptyHole();
  const own = {
    uSlotCol: { value: col }, uSlotTrue: { value: trueCol }, uSlotPat: { value: pat }, uSlotRelief: { value: relief },
    uHole: h.uHole, uHoleRect: h.uHoleRect, uHoleOn: { value: hole ? 1 : 0 },
  };
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  mat.onBeforeCompile = (shader) => injectTerrain(shader as unknown as Shader, { ...world, ...own });
  mat.customProgramCacheKey = () => 'terrain-look-3';
  return mat;
}
```

- [ ] **Step 5: Give height-grid chunks zero cut and glint arrays**

In `src/render/chunkGeometry.ts`, add to `ChunkData`:

```ts
  /** fresh, cave, mark, 0 per vertex: always zero on height-grid tiles (undug natural ground). */
  cut: Float32Array;
  /** Ore glint colour and density per vertex: always zero on height-grid tiles. */
  glint: Float32Array;
```

and change the return line of `buildChunkData` to:

```ts
  return { positions: pos, normals, index: Uint32Array.from(index), weights0, weights1, under, cut: new Float32Array(count * 4), glint: new Float32Array(count * 4), slots, surfaceCount };
```

In `src/viewer/view3d.ts`, in `buildChunk` after the `aUnder` line:

```ts
    g.setAttribute('aCut', new THREE.BufferAttribute(d.cut, 4));
    g.setAttribute('aGlint', new THREE.BufferAttribute(d.glint, 4));
```

and in `prewarm` after the `aUnder` line:

```ts
    g.setAttribute('aCut', new THREE.BufferAttribute(new Float32Array(12), 4));
    g.setAttribute('aGlint', new THREE.BufferAttribute(new Float32Array(12), 4));
```

- [ ] **Step 6: Run the tests to see them pass**

Run: `npx vitest run tests/render`
Expected: PASS, including the new tests and every existing terrain and chunk test (the old `terrain-look-2` key is not asserted anywhere; if a test asserts it, update it to `terrain-look-3`).

- [ ] **Step 7: Build and browser check**

Run: `npm run build`
Expected: no type errors.

Browser check (real GPU, ANGLE on D3D11; software rendering hides compile stalls): run `npm run dev`, open `http://localhost:5173/viewer.html`, open `storm-1002`, press Open in 3D and fly over cliffs and flat ground.
Expected:
- Flat and gently sloping ground looks exactly as before (compare with a screenshot taken on `main` before this task at the same camera spot).
- Cliffs show the pattern from their facing plane, with no stretched streaks; the switch between planes is ragged, never a straight seam.
- The compile timing script the controller provides reports no more than 9.02 s (10% over 8.2 s) on storm-1002.
- No console errors.

- [ ] **Step 8: Commit**

```bash
git add src/render/terrainShader.ts src/render/terrainMaterial.ts src/render/chunkGeometry.ts src/viewer/view3d.ts tests/render/terrainMaterial.test.ts tests/render/chunkGeometry.test.ts
git commit -m "feat(render): three-sided projection, fresh cut, tool marks, ore glints and a height-grid hole in the terrain shader"
```

---

### Task 7: Carvable chunks in the 3D view

**Files:**
- Create: `src/viewer/carvable.ts`
- Modify: `src/viewer/view3d.ts`, `src/viewer/main.ts`
- Test: `tests/viewer/carvable.test.ts`

**Interfaces:**
- Consumes: Tasks 1–6 (`ChunkStreamer`, `seamSkirt`, `holeMask`, `VoxelClient`, `BuiltMesh`, `MeshData`, `voxelWorld`, `SolidityField`, `applyCut`, `shapeBounds`, `Cut`, `DigReport`, `DigGrids`, `columnKey`, `parseChunkKey`, `CHUNK`, `HoleUniforms`, `createHoleUniforms`, `holeMaterial`, `createHoleDepthMaterial`, `createTerrainMaterial`); `ROCK_STRIDE`, `scatterRocks`, `buildRockMeshes` (`src/render/rocks.ts`)
- Produces:
  - `carvable.ts`: `meshGeometry(m: MeshData): THREE.BufferGeometry`; `keepRocks(rocks: Float32Array, solidity: (x: number, y: number, z: number) => number, check: (x: number, z: number) => boolean): Float32Array`; `interface CarvableClient { request(key: string, urgent?: boolean): Promise<BuiltMesh>; drop(key: string): void }`; `interface CarvableOptions { scene: THREE.Scene; streamer: ChunkStreamer; heights: HeightField; client: CarvableClient; material(slots: number[]): THREE.MeshStandardMaterial; seamMaterial: THREE.Material; hole: HoleUniforms; depthMaterial: THREE.Material | null; onInstalled?(r: BuiltMesh, urgent: boolean): void; log?(message: string): void }`; `class CarvableLayer { constructor(o: CarvableOptions); readonly meshTimes: number[]; update(eye: Vec3, dug: ReadonlySet<string>, budget?: number): void; remesh(keys: Iterable<string>): string[]; readyAt(cx: number, cz: number): boolean; restyle(style: (m: THREE.MeshStandardMaterial) => void): void; setSeamVisible(on: boolean): void; count(): number; dispose(): void }`
  - `view3d.ts`: `interface VoxelOptions { bytes: Uint8Array; digs: DigGrids; log?: (message: string) => void }`; `interface DigStats { chunks: number; meshMsMedian: number; lastCarveFrames: number; usingWorker: boolean }`; `View3D.open(p, cx, cz, ghost, ore, palette, describe?, voxel?: VoxelOptions)`; `View3D.carve(cut: Cut, emit?: boolean): DigReport | null`; `View3D.onDug: (r: DigReport) => void`; `View3D.digStats(): DigStats`; `FlyStatus.cave: boolean`
  - `main.ts`: keeps the open planet's blob bytes and a `DigGrids` per planet and passes them to `view3d.open`

Behaviour:
- A column (32 × 32 m) is ready when every one of its surface chunks has a built result (a mesh or none). Ready columns are cut out of the height grid by the hole texture and its shadow depth, and a seam skirt (double-sided, never cut) hangs along every edge between a ready and a waiting column.
- A re-mesh keeps the old mesh on screen until the new one arrives, so a column never flickers back to the height grid.
- Cave mode: below the surface with the camera in open carvable space (a natural cave or a dug tunnel), the ground stays opaque and single-sided and the lamp lights the walls. Inside rock, or with Ghost ground on, the old see-through x-ray view applies.
- Rocks are dropped where their ground has been cut away, checked only in dug columns (so building rocks stays cheap).

- [ ] **Step 1: Write the failing test**

Create `tests/viewer/carvable.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ROCK_STRIDE } from '../../src/render/rocks';
import { createHoleUniforms } from '../../src/render/terrainMaterial';
import { CarvableLayer, keepRocks, meshGeometry } from '../../src/viewer/carvable';
import type { BuiltMesh } from '../../src/voxel/builder';
import { ChunkStreamer } from '../../src/voxel/chunks';
import { parseChunkKey } from '../../src/voxel/digGrid';
import type { MeshData } from '../../src/voxel/mesher';
import { GRID, makeHeights } from '../voxel/fixtures';

const heights = makeHeights();
const fakeMesh = (tag = 0): MeshData => ({
  positions: new Float32Array([0, tag, 0, 1, tag, 0, 0, tag, 1]), normals: new Float32Array(9), index: new Uint32Array([0, 1, 2]),
  weights0: new Float32Array(12), weights1: new Float32Array(12), under: new Float32Array(12), cut: new Float32Array(12), glint: new Float32Array(12), slots: [16],
});

class StubClient {
  asked: { key: string; urgent: boolean }[] = [];
  dropped: string[] = [];
  tag = 0;
  async request(key: string, urgent = false): Promise<BuiltMesh> {
    this.asked.push({ key, urgent });
    return { key, mesh: parseChunkKey(key)[1] >= 1 ? fakeMesh(this.tag) : null, ms: 1 };
  }
  drop(key: string): void {
    this.dropped.push(key);
  }
}

const flush = () => new Promise((r) => setTimeout(r, 0));

function layer() {
  const scene = new THREE.Scene();
  const client = new StubClient();
  const hole = createHoleUniforms(8);
  const l = new CarvableLayer({
    scene, streamer: new ChunkStreamer(heights, GRID.yBottom), heights, client, hole,
    material: () => new THREE.MeshStandardMaterial(), seamMaterial: new THREE.MeshBasicMaterial(), depthMaterial: null,
  });
  return { scene, client, hole, l };
}

async function settle(l: CarvableLayer, eye: { x: number; y: number; z: number }) {
  for (let i = 0; i < 40; i++) {
    l.update(eye, new Set(), 50);
    await flush();
  }
}

describe('carvable layer', () => {
  it('builds chunks nearest first and marks their columns ready in the hole texture', async () => {
    const { client, hole, l } = layer();
    const eye = { x: 100, y: 50, z: 100 };
    await settle(l, eye);
    expect(client.asked[0].key).toBe('3,1,3');
    expect(l.count()).toBeGreaterThan(4);
    expect(l.readyAt(3, 3)).toBe(true);
    const rect = hole.uHoleRect.value, n = hole.uHole.value.image.width;
    const i = Math.floor((3 * 32 + 16 - rect.x) / 32), k = Math.floor((3 * 32 + 16 - rect.y) / 32);
    expect((hole.uHole.value.image.data as Uint8Array)[k * n + i]).toBe(255);
    expect(rect.z).toBe(n * 32);
  });

  it('drops far chunks and gives their columns back to the height grid', async () => {
    const { client, hole, l, scene } = layer();
    await settle(l, { x: 100, y: 50, z: 100 });
    const before = scene.children.length;
    await settle(l, { x: 100, y: 50, z: 2000 });
    expect(client.dropped.length).toBeGreaterThan(0);
    expect(l.readyAt(3, 3)).toBe(false);
    expect(scene.children.length).toBeLessThan(before);
    expect([...(hole.uHole.value.image.data as Uint8Array)].every((v) => v === 0)).toBe(true);
  });

  it('keeps the old mesh until the re-mesh arrives', async () => {
    const { client, l, scene } = layer();
    await settle(l, { x: 100, y: 50, z: 100 });
    const old = scene.children.filter((o) => o instanceof THREE.Mesh && (o as THREE.Mesh).geometry.getAttribute('position')?.getY(0) === 0).length;
    client.tag = 5;
    const asked = l.remesh(['3,1,3', '99,99,99']);
    expect(asked).toEqual(['3,1,3']);
    expect(l.readyAt(3, 3)).toBe(true);
    expect(client.asked[client.asked.length - 1]).toEqual({ key: '3,1,3', urgent: true });
    await flush();
    const now = scene.children.filter((o) => o instanceof THREE.Mesh && (o as THREE.Mesh).geometry.getAttribute('position')?.getY(0) === 0).length;
    expect(now).toBe(old - 1);
  });

  it('turns mesh data into geometry with every terrain attribute', () => {
    const g = meshGeometry(fakeMesh());
    for (const a of ['position', 'normal', 'aW0', 'aW1', 'aUnder', 'aCut', 'aGlint']) expect(g.getAttribute(a)).toBeDefined();
    expect(g.getIndex()!.count).toBe(3);
  });
});

describe('rocks over cut ground', () => {
  it('drops rocks whose ground is gone, only where asked to look', () => {
    const rocks = new Float32Array(ROCK_STRIDE * 3);
    rocks.set([10, 5, 10, 1], 0);
    rocks.set([20, 5, 20, 1], ROCK_STRIDE);
    rocks.set([30, 5, 30, 1], ROCK_STRIDE * 2);
    const solidity = (x: number) => (x === 10 ? -1 : x === 20 ? 1 : NaN);
    expect([...keepRocks(rocks, solidity, () => true)].filter((_, i) => i % ROCK_STRIDE === 0)).toEqual([20, 30]);
    expect(keepRocks(rocks, solidity, () => false).length).toBe(rocks.length);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/viewer/carvable.test.ts`
Expected: FAIL, `Failed to resolve import "../../src/viewer/carvable"`.

- [ ] **Step 3: Write `src/viewer/carvable.ts`**

```ts
import * as THREE from 'three';
import type { HeightField } from '../planetgen/heightField';
import { ROCK_STRIDE } from '../render/rocks';
import type { HoleUniforms } from '../render/terrainMaterial';
import type { BuiltMesh } from '../voxel/builder';
import { holeMask, seamSkirt, type ChunkStreamer } from '../voxel/chunks';
import { columnKey } from '../voxel/digGrid';
import type { MeshData } from '../voxel/mesher';
import { CHUNK, type Vec3 } from '../voxel/solidity';

export function meshGeometry(m: MeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(m.normals, 3));
  g.setAttribute('aW0', new THREE.BufferAttribute(m.weights0, 4));
  g.setAttribute('aW1', new THREE.BufferAttribute(m.weights1, 4));
  g.setAttribute('aUnder', new THREE.BufferAttribute(m.under, 4));
  g.setAttribute('aCut', new THREE.BufferAttribute(m.cut, 4));
  g.setAttribute('aGlint', new THREE.BufferAttribute(m.glint, 4));
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  g.computeBoundingSphere();
  return g;
}

/**
 * Rocks (ROCK_STRIDE floats each: x, y, z, size, …) whose ground is still there. Only rocks where `check` says so
 * are tested (half a metre under the rock's centre must be solid); unknown solidity (NaN) keeps the rock.
 */
export function keepRocks(rocks: Float32Array, solidity: (x: number, y: number, z: number) => number, check: (x: number, z: number) => boolean): Float32Array {
  const keep: number[] = [];
  let dropped = false;
  for (let o = 0; o < rocks.length; o += ROCK_STRIDE) {
    const x = rocks[o], z = rocks[o + 2];
    if (check(x, z) && solidity(x, rocks[o + 1] - 0.5, z) <= 0) {
      dropped = true;
      continue;
    }
    for (let k = 0; k < ROCK_STRIDE; k++) keep.push(rocks[o + k]);
  }
  return dropped ? Float32Array.from(keep) : rocks;
}

export interface CarvableClient {
  request(key: string, urgent?: boolean): Promise<BuiltMesh>;
  drop(key: string): void;
}

export interface CarvableOptions {
  scene: THREE.Scene;
  streamer: ChunkStreamer;
  heights: HeightField;
  client: CarvableClient;
  /** A terrain material for a chunk's slots, styled for the current view mode; no hole. */
  material(slots: number[]): THREE.MeshStandardMaterial;
  seamMaterial: THREE.Material;
  hole: HoleUniforms;
  depthMaterial: THREE.Material | null;
  onInstalled?(r: BuiltMesh, urgent: boolean): void;
  log?(message: string): void;
}

interface Slot {
  cx: number;
  cy: number;
  cz: number;
  state: 'waiting' | 'ready' | 'failed';
  version: number;
  mesh: THREE.Mesh | null;
}

/** The carvable chunks around the camera, the columns they cover in the height grid's hole, and the seam skirt. */
export class CarvableLayer {
  readonly meshTimes: number[] = [];
  private readonly chunks = new Map<string, Slot>();
  private readyCols = new Set<string>();
  private seam: THREE.Mesh | null = null;
  private seamOn = true;
  private eye: Vec3 = { x: 0, y: 0, z: 0 };
  private origin = { x: NaN, z: NaN };
  private dirty = true;

  constructor(private readonly o: CarvableOptions) {}

  update(eye: Vec3, dug: ReadonlySet<string>, budget = 6): void {
    this.eye = { x: eye.x, y: eye.y, z: eye.z };
    const st = this.o.streamer;
    for (const [key, c] of this.chunks) if (!st.keep(c.cx, c.cy, c.cz, eye, dug)) this.remove(key);
    let room = budget;
    for (const c of this.chunks.values()) if (c.state === 'waiting') room--;
    for (const w of st.wanted(eye, dug)) {
      if (room <= 0) break;
      if (this.chunks.has(w.key)) continue;
      const slot: Slot = { cx: w.cx, cy: w.cy, cz: w.cz, state: 'waiting', version: 0, mesh: null };
      this.chunks.set(w.key, slot);
      this.ask(w.key, slot, false);
      room--;
    }
    this.refresh();
  }

  /** Urgent re-meshes of the named chunks this layer holds; returns the keys it asked for. */
  remesh(keys: Iterable<string>): string[] {
    const asked: string[] = [];
    for (const key of keys) {
      const slot = this.chunks.get(key);
      if (!slot) continue;
      this.ask(key, slot, true);
      asked.push(key);
    }
    return asked;
  }

  readyAt(cx: number, cz: number): boolean {
    return this.readyCols.has(columnKey(cx, cz));
  }

  restyle(style: (m: THREE.MeshStandardMaterial) => void): void {
    for (const c of this.chunks.values()) if (c.mesh) style(c.mesh.material as THREE.MeshStandardMaterial);
  }

  setSeamVisible(on: boolean): void {
    this.seamOn = on;
    if (this.seam) this.seam.visible = on;
  }

  count(): number {
    let n = 0;
    for (const c of this.chunks.values()) if (c.mesh) n++;
    return n;
  }

  dispose(): void {
    for (const key of [...this.chunks.keys()]) this.remove(key);
    if (this.seam) {
      this.o.scene.remove(this.seam);
      this.seam.geometry.dispose();
      this.seam = null;
    }
  }

  private ask(key: string, slot: Slot, urgent: boolean): void {
    const version = ++slot.version;
    this.o.client.request(key, urgent).then(
      (r) => this.install(key, version, r, urgent),
      (err: unknown) => {
        const s = this.chunks.get(key);
        if (!s || s.version !== version) return;
        s.state = 'failed';
        this.o.log?.(`Chunk ${key} could not be built: ${err instanceof Error ? err.message : String(err)}`);
      },
    );
  }

  private install(key: string, version: number, r: BuiltMesh, urgent: boolean): void {
    const slot = this.chunks.get(key);
    if (!slot || slot.version !== version) return;
    this.free(slot);
    if (r.mesh) {
      const mesh = new THREE.Mesh(meshGeometry(r.mesh), this.o.material(r.mesh.slots));
      mesh.castShadow = mesh.receiveShadow = true;
      if (this.o.depthMaterial) mesh.customDepthMaterial = this.o.depthMaterial;
      this.o.scene.add(mesh);
      slot.mesh = mesh;
      this.meshTimes.push(r.ms);
      if (this.meshTimes.length > 64) this.meshTimes.shift();
    }
    if (slot.state !== 'ready') this.dirty = true;
    slot.state = 'ready';
    this.o.onInstalled?.(r, urgent);
    this.refresh();
  }

  private free(slot: Slot): void {
    if (!slot.mesh) return;
    this.o.scene.remove(slot.mesh);
    slot.mesh.geometry.dispose();
    (slot.mesh.material as THREE.Material).dispose();
    slot.mesh = null;
  }

  private remove(key: string): void {
    const slot = this.chunks.get(key);
    if (!slot) return;
    this.free(slot);
    this.chunks.delete(key);
    this.o.client.drop(key);
    this.dirty = true;
  }

  /** Recomputes ready columns; when they or the window moved, rewrites the hole texture and the seam skirt. */
  private refresh(): void {
    const n = this.o.hole.uHole.value.image.width;
    const ox = Math.floor(this.eye.x / CHUNK) - (n >> 1), oz = Math.floor(this.eye.z / CHUNK) - (n >> 1);
    if (!this.dirty && ox === this.origin.x && oz === this.origin.z) return;
    this.dirty = false;
    this.origin = { x: ox, z: oz };
    const st = this.o.streamer;
    const cols = new Map<string, [number, number]>();
    for (const c of this.chunks.values()) cols.set(columnKey(c.cx, c.cz), [c.cx, c.cz]);
    const ready = new Set<string>();
    for (const [key, [cx, cz]] of cols) {
      const s = st.span(cx, cz);
      if (!s) continue;
      let all = true;
      for (let cy = s.lo; cy <= s.hi && all; cy++) all = this.chunks.get(`${cx},${cy},${cz}`)?.state === 'ready';
      if (all) ready.add(key);
    }
    this.readyCols = ready;
    const isReady = (cx: number, cz: number) => ready.has(columnKey(cx, cz));
    const tex = this.o.hole.uHole.value;
    (tex.image.data as Uint8Array).set(holeMask(isReady, ox, oz, n));
    tex.needsUpdate = true;
    this.o.hole.uHoleRect.value.set(ox * CHUNK - 0.5, oz * CHUNK - 0.5, n * CHUNK, 0);
    const pairs = [...ready].map((k) => k.split(',').map(Number) as [number, number]);
    const sk = seamSkirt(this.o.heights, isReady, pairs);
    if (this.seam) {
      this.o.scene.remove(this.seam);
      this.seam.geometry.dispose();
      this.seam = null;
    }
    if (sk.index.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(sk.positions, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(sk.normals, 3));
      g.setIndex(new THREE.BufferAttribute(sk.index, 1));
      g.computeBoundingSphere();
      this.seam = new THREE.Mesh(g, this.o.seamMaterial);
      this.seam.receiveShadow = true;
      this.seam.visible = this.seamOn;
      this.o.scene.add(this.seam);
    }
  }
}

```

- [ ] **Step 4: Run the test to see it pass**

Run: `npx vitest run tests/viewer/carvable.test.ts`
Expected: PASS, 5 tests.

- [ ] **Step 5: Wire carvable chunks into `src/viewer/view3d.ts`**

Imports: replace the terrainMaterial import line and add the voxel imports:

```ts
import {
  createCurveDepthMaterial, createHoleDepthMaterial, createHoleUniforms, createTerrainMaterial, curveVertex, createWorldUniforms, holeMaterial,
  type HoleUniforms, type WorldUniforms,
} from '../render/terrainMaterial';
import { voxelWorld, type BuiltMesh } from '../voxel/builder';
import { ChunkStreamer } from '../voxel/chunks';
import { VoxelClient } from '../voxel/client';
import { columnKey, type DigGrids } from '../voxel/digGrid';
import { CHUNK as VOXEL_CHUNK, SolidityField } from '../voxel/solidity';
import { applyCut, shapeBounds, type Cut, type DigReport } from '../voxel/tools';
import { CarvableLayer, keepRocks } from './carvable';
```

After `FlyStatus`, add `cave: boolean;` to it (below `underground`), and add:

```ts
/** What carvable digging needs from the viewer: the planet blob (for the worker) and the planet's dig grids. */
export interface VoxelOptions {
  bytes: Uint8Array;
  digs: DigGrids;
  log?: (message: string) => void;
}

/** Numbers for checking the digging budgets from the browser console. */
export interface DigStats {
  chunks: number;
  meshMsMedian: number;
  lastCarveFrames: number;
  usingWorker: boolean;
}
```

Add `rockData: Float32Array | null;` to `interface Chunk`, and `rockData: null` to the object pushed in `open` (`{ ci, ck, step: 0, mesh: null, rocks: [], rockData: null, material: null }`).

New fields in the class (after `private resizeObs …`):

```ts
  onDug: (r: DigReport) => void = () => {};
  private hole: HoleUniforms | null = null;
  private holeDepth: THREE.MeshDepthMaterial | null = null;
  private field: SolidityField | null = null;
  private client: VoxelClient | null = null;
  private carvable: CarvableLayer | null = null;
  private seamMat: THREE.MeshStandardMaterial | null = null;
  private digs: DigGrids | null = null;
  private dugColumns = new Set<string>();
  private cave = false;
  private frame = 0;
  private carveFrame = -1;
  private lastCarveFrames = -1;
  private readonly pendingCarve = new Set<string>();
```

`open`: change the signature to

```ts
  open(p: PlanetData, cx: number, cz: number, ghost: boolean, ore: OreCell[], palette: OrePalette, describe?: (x: number, y: number, z: number) => string | null, voxel?: VoxelOptions): void {
```

and set `this.cave = false;` next to `this.underground = false;`. Replace the four skirt lines after `this.skirtMat.color.set(…)`:

```ts
    this.skirtMat.onBeforeCompile = () => {};
    this.skirtMat.customProgramCacheKey = () => 'skirt-flat';
    if (voxel) this.hole = createHoleUniforms();
    if (this.hole) holeMaterial(this.skirtMat, this.hole, this.world, 'skirt');
    else if (this.world.uCurve.value > 0) this.curve(this.skirtMat, 'skirt-curve');
    this.skirtMat.needsUpdate = true;
```

After `this.curveDepth = …;` add:

```ts
    if (voxel && this.hole) {
      this.digs = voxel.digs;
      this.dugColumns = voxel.digs.columns();
      this.field = new SolidityField(p.heights, p.volume, p.meta.seed, voxel.digs);
      this.client = new VoxelClient({ bytes: voxel.bytes, world: voxelWorld(p), digs: voxel.digs, log: voxel.log });
      this.holeDepth = createHoleDepthMaterial(this.world, this.hole);
      this.seamMat = this.curved(new THREE.MeshStandardMaterial({ roughness: 1, color: lookOf(REGOLITH, type.id).color, side: THREE.DoubleSide }), 'seam-curve');
      this.carvable = new CarvableLayer({
        scene: this.scene, streamer: new ChunkStreamer(p.heights, p.volume.grid.yBottom), heights: p.heights, client: this.client,
        material: (slots) => {
          const m = createTerrainMaterial(this.world, slots, type.id);
          this.styleTerrain(m);
          return m;
        },
        seamMaterial: this.seamMat, hole: this.hole, depthMaterial: this.curveDepth,
        onInstalled: (r, urgent) => this.onVoxelMesh(r, urgent),
        log: voxel.log,
      });
    }
```

Plain: replace its material argument so it takes the hole:

```ts
    const plainMat = new THREE.MeshLambertMaterial({ color: lookOf(REGOLITH, type.id).color });
    if (this.hole) holeMaterial(plainMat, this.hole, null, 'plain');
    const plain = (this.plain = new THREE.Mesh(new THREE.PlaneGeometry(f.size + 16000, f.size + 16000), plainMat));
```

`buildChunk`: pass the hole and use its depth material:

```ts
    const mat = createTerrainMaterial(this.world, d.slots, typeId, this.hole ?? undefined);
```

and in the `else` branch:

```ts
      const depth = this.holeDepth ?? this.curveDepth;
      if (depth) c.mesh.customDepthMaterial = depth;
```

`close`: before `this.scene.background = null;` add:

```ts
    this.carvable?.dispose();
    this.carvable = null;
    this.client?.dispose();
    this.client = null;
    this.hole?.uHole.value.dispose();
    this.hole = null;
    this.holeDepth?.dispose();
    this.holeDepth = null;
    this.seamMat?.dispose();
    this.seamMat = null;
    this.field = null;
    this.digs = null;
    this.pendingCarve.clear();
    this.carveFrame = this.lastCarveFrames = -1;
```

`styleTerrain`: replace the body:

```ts
    mat.transparent = this.see;
    mat.opacity = !this.see ? 1 : this.underground ? 0.16 : 0.4;
    mat.depthWrite = !this.see;
    mat.side = this.see && this.underground ? THREE.DoubleSide : THREE.FrontSide;
    mat.needsUpdate = true;
```

`freeRocks`: add `c.rockData = null;` at the end.

`updateRocks`: replace the two lines that scatter and build rocks:

```ts
      let rocks = scatterRocks(p.meta.seed, c.ci * span, c.ck * span, span, look.rocks, rockSite(p, this.sampler), p.meta.geology.landforms, q.rockMin);
      if (this.field && this.dugColumns.size) rocks = keepRocks(rocks, (x, y, z) => this.field!.solidity(x, y, z), (x, z) => this.isDug(x, z));
      c.rockData = rocks;
      c.rocks = buildRockMeshes(rocks, kit);
```

New private methods (after `updateRocks`):

```ts
  private isDug(x: number, z: number): boolean {
    return this.dugColumns.has(columnKey(Math.floor(x / VOXEL_CHUNK), Math.floor(z / VOXEL_CHUNK)));
  }

  /** Rebuilds the rocks of height chunks a cut reached, without the rocks whose ground is gone. */
  private cutRocks(cut: Cut): void {
    const kit = this.rockKit, field = this.field, p = this.planet;
    if (!kit || !field || !p) return;
    const { min, max } = shapeBounds(cut.shape);
    const span = CHUNK * p.heights.spacing;
    const inside = (x: number, z: number) => x >= min.x - 1 && x <= max.x + 1 && z >= min.z - 1 && z <= max.z + 1;
    for (const c of this.chunks) {
      if (!c.rockData || !c.rocks.length) continue;
      if (max.x < c.ci * span || min.x > (c.ci + 1) * span || max.z < c.ck * span || min.z > (c.ck + 1) * span) continue;
      const kept = keepRocks(c.rockData, (x, y, z) => field.solidity(x, y, z), inside);
      if (kept === c.rockData) continue;
      for (const m of c.rocks) {
        this.scene.remove(m);
        m.dispose();
      }
      c.rockData = kept;
      c.rocks = buildRockMeshes(kept, kit);
      for (const m of c.rocks) {
        m.visible = !this.see;
        this.scene.add(m);
      }
    }
  }

  /**
   * Cuts the ground: applies the cut to the dig grids, sends the changed grids to the worker, asks for urgent
   * re-meshes, removes rocks over cut ground and reports what was removed. Null when digging is not available.
   */
  carve(cut: Cut, emit = true): DigReport | null {
    const p = this.planet;
    if (!p || !this.field || !this.digs || !this.client || !this.carvable) return null;
    const r = applyCut(cut, this.field, this.digs, p.meta.geology.commodities.length);
    if (r.changed.length) {
      this.client.sendGrids(r.changed);
      this.dugColumns = this.digs.columns();
      const asked = this.carvable.remesh(r.remesh);
      if (asked.length) {
        this.carveFrame = this.frame;
        for (const k of asked) this.pendingCarve.add(k);
      }
      this.carvable.update(this.camera.position, this.dugColumns);
      this.cutRocks(cut);
    }
    if (emit) this.onDug(r);
    return r;
  }

  /** Counts the frames from a carve to its last urgent re-mesh landing in the scene. */
  private onVoxelMesh(r: BuiltMesh, urgent: boolean): void {
    if (!urgent || !this.pendingCarve.delete(r.key)) return;
    if (!this.pendingCarve.size && this.carveFrame >= 0) {
      this.lastCarveFrames = this.frame - this.carveFrame;
      this.carveFrame = -1;
    }
  }

  digStats(): DigStats {
    const t = [...(this.carvable?.meshTimes ?? [])].sort((a, b) => a - b);
    return {
      chunks: this.carvable?.count() ?? 0,
      meshMsMedian: t.length ? t[t.length >> 1] : 0,
      lastCarveFrames: this.lastCarveFrames,
      usingWorker: this.client?.usingWorker ?? false,
    };
  }
```

`applyMode`: replace from `const cam = …` through `const see = under || this.ghost;` with:

```ts
    const cam = this.camera.position;
    const under = cam.y < p.heights.height(cam.x, cam.z) - 0.3;
    // In open carvable space below the surface (a natural cave or a dug tunnel) the walls stay solid and lit.
    const cave = under && !this.ghost && !!this.field && this.field.solidity(cam.x, cam.y, cam.z) <= 0;
    if (under === this.underground && cave === this.cave && !force) return;
    this.underground = under;
    this.cave = cave;
    const type = typeOf(p);
    const see = (under && !cave) || this.ghost;
```

and after `for (const c of this.chunks) if (c.material) this.styleTerrain(c.material);` add:

```ts
    this.carvable?.restyle((m) => this.styleTerrain(m));
    this.carvable?.setSeamVisible(!see);
```

`tick`: first line of the method body, add `this.frame++;`. Inside the `if (this.sinceLod > 0.2)` block, after `this.updateLod(8);`, add:

```ts
      this.carvable?.update(cam, this.dugColumns);
```

`status`: add `cave: this.cave` to the returned object.

- [ ] **Step 6: Pass the planet bytes and dig grids from `src/viewer/main.ts`**

Imports: add `import { DigGrids } from '../voxel/digGrid';`.

State, after `let worker: Worker | null = null;`:

```ts
/** The open planet's blob, for the voxel worker, and its dig grids (the Player edits layer). */
let planetBytes: Uint8Array | null = null;
let digs = new DigGrids();
```

`show`: add a `bytes: Uint8Array` parameter (`async function show(p: PlanetData, id: string | null, bytes: Uint8Array, token: number)`), use `bytes.length` where `size` was used, and set at the top:

```ts
  planetBytes = bytes;
  digs = new DigGrids();
```

Update its three callers: `await show(p, id, bytes, token);` in `openBlob`, `await show(p, m.id, m.bytes, token)` in `generate`, `await show(p, null, bytes, token);` in `openFile`.

`open3d`: replace the last line with:

```ts
  view3d.open(p, pt.x, pt.z, $<HTMLInputElement>('xray').checked, ore, palette(p), describe, planetBytes ? { bytes: planetBytes, digs, log: (m) => console.warn(m) } : undefined);
```

HUD: in `view3d.onStatus`, change the depth text to tell caves apart:

```ts
  hud.textContent = `x ${f.x.toFixed(0)} · z ${f.z.toFixed(0)} · ${f.cave ? `in open space, ${(-f.above).toFixed(1)} m deep` : f.underground ? `inside the ground, ${(-f.above).toFixed(1)} m deep` : `${f.above.toFixed(0)} m above the ground`} · ${f.speed.toFixed(0)} m/s`;
```

At the end of the file, for the browser checks:

```ts
if (import.meta.env.DEV) Object.assign(window, { view3d });
```

- [ ] **Step 7: Run all tests and the build**

Run: `npx vitest run` then `npm run build`
Expected: all tests pass (fix `tests/viewer/view3dParts.test.ts` only if it constructs `FlyStatus` objects: add `cave: false`); no type errors.

- [ ] **Step 8: Browser check**

Real GPU (ANGLE D3D11). `npm run dev`, open `http://localhost:5173/viewer.html`, open storm-1002, Open in 3D.
Expected:
- `window.view3d.digStats()` in the console shows `chunks` above 20 within a few seconds and `usingWorker: true`.
- No visible seam, step or colour change where carvable chunks meet the height grid, from the air and at ground level; no gaps or flicker when flying 300 m away and back.
- Find a natural cave or lava tube (map: Landforms layer, or the depth slice) and fly into it: the walls are opaque, lit by the lamp, plain rock without dust; the HUD says "in open space".
- Flying into solid rock still gives the see-through x-ray view.
- 60 fps on the GTX 1650 Ti at High; no console errors.

- [ ] **Step 9: Commit**

```bash
git add src/viewer/carvable.ts src/viewer/view3d.ts src/viewer/main.ts tests/viewer/carvable.test.ts
git commit -m "feat(viewer): carvable chunks near the camera with a hidden seam, cave mode and rocks over cut ground"
```

---

### Task 8: Dig toolbar, dig report and the Player edits layer

**Files:**
- Create: `src/viewer/digReport.ts`
- Modify: `src/data/tuning.ts`, `src/viewer/view3d.ts`, `src/viewer/mapView.ts`, `src/viewer/main.ts`, `viewer.html`, `src/viewer/viewer.css`
- Test: `tests/viewer/digReport.test.ts`

**Interfaces:**
- Consumes: Task 7 (`View3D.carve`, `onDug`, `field`, `digs`); `raycastSolid`; `laserCut`, `chargeCut`, `borerCut`, `vehicleCut`, `mergeReports`, `DigReport`; `ToolId`; `DigGrids.columns`, `parseChunkKey`/`columnKey`; `material(id).name`, `material(id).hardness`; `resource(id).name`; `formatVolume`, `formatTonnes` (`src/core/format.ts`); `TUNING.tools`, `TUNING.dig.interval`
- Produces:
  - `digReport.ts`: `interface ReportLine { text: string; warn?: boolean }`, `reportLines(r: DigReport, commodities: readonly CommodityId[]): ReportLine[]`, `editPoints(digs: DigGrids): { x: number; z: number }[]`
  - `view3d.ts`: `type DigTool = 'fly' | ToolId`, `View3D.setTool(t: DigTool)`, `setTier(n: number)`, `setChargeSize(m: number)`, `useTool()`
  - `mapView.ts`: `MapLayers.edits: boolean` (default on), `MapView.setEdits(points: { x: number; z: number }[])`
  - `TUNING.voxel.editMarker` (m, radius of an edit marker on the map)

Controls: pick a tool in the 3D bar. With the mouse captured, a click fires it at the crosshair: the laser cuts every `TUNING.dig.interval` seconds while held (a 1.3 m bite up to 7 m away); a charge blows a sphere of the chosen size where the crosshair meets rock, half its radius in; the borer starts a 3 m shaft at the crosshair and bores down at `TUNING.tools.borer.rate` m/s until it reaches rock its tier cannot cut, its maximum depth or the bottom of the underground (click again to stop it); the vehicle cuts a 4 m tunnel along the camera's path, 3 m ahead of it, while F is held. The dig report shows the latest cut, or the running total of the borer's shaft or the vehicle's drive.

- [ ] **Step 1: Write the failing test**

Create `tests/viewer/digReport.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { GRANITE, REGOLITH, SANDSTONE } from '../../src/geology/materials';
import { editPoints, reportLines } from '../../src/viewer/digReport';
import { DigGrids } from '../../src/voxel/digGrid';
import type { DigReport } from '../../src/voxel/tools';

const report = (over: Partial<DigReport> = {}): DigReport => ({
  tool: 'laser', tier: 2, removed: { [REGOLITH]: 3.24, [SANDSTONE]: 1.1 }, ore: [0.4213, 0], gas: false, water: false, brine: false,
  fractured: false, blocked: 0, hardest: 0, changed: ['1,1,1'], remesh: ['1,1,1'], incomplete: false, ...over,
});

describe('dig report', () => {
  it('names the tool, the materials and the ore removed', () => {
    const lines = reportLines(report(), ['iron', 'copper']).map((l) => l.text);
    expect(lines[0]).toBe('Hand laser · tier 2');
    expect(lines[1]).toBe('Removed 4.3 m³: Regolith 3.2 m³, Sandstone 1.1 m³');
    expect(lines).toContain('Ore: Iron 0.42 t');
    expect(lines.some((l) => l.startsWith('Ore: Copper'))).toBe(false);
  });

  it('warns about gas, water, brine, fractured rock and rock too hard to cut', () => {
    const lines = reportLines(report({ gas: true, water: true, brine: true, fractured: true, blocked: 12, hardest: GRANITE, removed: {} }), ['iron', 'copper']);
    const warn = lines.filter((l) => l.warn).map((l) => l.text);
    expect(lines[1].text).toBe('Removed nothing');
    expect(warn).toContain('Broke into a gas pocket');
    expect(warn).toContain('Broke into water');
    expect(warn).toContain('Broke into brine');
    expect(warn).toContain('Dug in fractured rock');
    expect(warn).toContain('Granite needs tier 4: left standing');
  });

  it('says when part of a cut waited for the underground to load', () => {
    expect(reportLines(report({ incomplete: true }), []).some((l) => /still loading/.test(l.text))).toBe(true);
  });

  it('marks each dug column on the map at its centre', () => {
    const digs = new DigGrids();
    digs.raise(40, 50, 70, 255, 1);
    digs.raise(40, 10, 70, 255, 1);
    digs.raise(-3, 50, 5, 255, 1);
    expect(editPoints(digs).sort((a, b) => a.x - b.x)).toEqual([{ x: -16, z: 16 }, { x: 48, z: 80 }]);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/viewer/digReport.test.ts`
Expected: FAIL, `Failed to resolve import "../../src/viewer/digReport"`.

- [ ] **Step 3: Write `src/viewer/digReport.ts`**

```ts
import { formatTonnes, formatVolume } from '../core/format';
import { resource, type CommodityId } from '../data/resources';
import { material } from '../geology/materials';
import type { DigGrids } from '../voxel/digGrid';
import { CHUNK } from '../voxel/solidity';
import type { DigReport } from '../voxel/tools';

export interface ReportLine {
  text: string;
  warn?: boolean;
}

const TOOL_NAMES: Record<DigReport['tool'], string> = { laser: 'Hand laser', charge: 'Charge', borer: 'Shaft borer', vehicle: 'Mining vehicle' };
/** Small cuts need a decimal; large ones read like the rest of the viewer. */
const vol = (m3: number) => (m3 < 100 ? `${m3.toFixed(1)} m³` : formatVolume(m3));
const tonnes = (t: number) => (t < 100 ? `${t.toFixed(2)} t` : formatTonnes(t));

/** The dig report panel's lines for one cut, or for the running total of a borer shaft or a vehicle drive. */
export function reportLines(r: DigReport, commodities: readonly CommodityId[]): ReportLine[] {
  const lines: ReportLine[] = [{ text: `${TOOL_NAMES[r.tool]} · tier ${r.tier}` }];
  const removed = Object.entries(r.removed)
    .map(([m, v]) => [Number(m), v] as const)
    .filter(([, v]) => v >= 0.05)
    .sort((a, b) => b[1] - a[1]);
  const total = removed.reduce((s, [, v]) => s + v, 0);
  lines.push({ text: total > 0 ? `Removed ${vol(total)}: ${removed.map(([m, v]) => `${material(m).name} ${vol(v)}`).join(', ')}` : 'Removed nothing' });
  r.ore.forEach((t, i) => {
    if (t >= 0.005 && commodities[i]) lines.push({ text: `Ore: ${resource(commodities[i]).name} ${tonnes(t)}` });
  });
  if (r.gas) lines.push({ text: 'Broke into a gas pocket', warn: true });
  if (r.water) lines.push({ text: 'Broke into water', warn: true });
  if (r.brine) lines.push({ text: 'Broke into brine', warn: true });
  if (r.fractured) lines.push({ text: 'Dug in fractured rock', warn: true });
  if (r.blocked > 0 && r.hardest) lines.push({ text: `${material(r.hardest).name} needs tier ${material(r.hardest).hardness}: left standing`, warn: true });
  if (r.incomplete) lines.push({ text: 'Part of the cut was skipped: the underground there is still loading', warn: true });
  return lines;
}

/** One map marker per dug 32 m column, at its centre. */
export function editPoints(digs: DigGrids): { x: number; z: number }[] {
  return [...digs.columns()].map((k) => {
    const [cx, cz] = k.split(',').map(Number);
    return { x: (cx + 0.5) * CHUNK, z: (cz + 0.5) * CHUNK };
  });
}
```

- [ ] **Step 4: Run the test to see it pass**

Run: `npx vitest run tests/viewer/digReport.test.ts`
Expected: PASS, 4 tests. (Granite's hardness is 4 and the material names come from `src/geology/materials.ts`; if a name differs in case, the table is the authority: change the test's expected text, not the table.)

- [ ] **Step 5: Add the edit marker size to tuning**

In `src/data/tuning.ts`, inside `voxel`, after `sampleCache: 128,`:

```ts
    editMarker: 18,         // m, radius of a dug-column marker in the map's Player edits layer
```

- [ ] **Step 6: Tools in `src/viewer/view3d.ts`**

Imports: add `import { TUNING as T } from '../data/tuning';`, add `raycastSolid` to the `../voxel/solidity` import, `borerCut, chargeCut, laserCut, mergeReports, vehicleCut` to the `../voxel/tools` import, and `type ToolId` to the `../voxel/digGrid` import.

After the `DigStats` interface:

```ts
export type DigTool = 'fly' | ToolId;
```

New fields:

```ts
  private tool: DigTool = 'fly';
  private tier = 1;
  private chargeSize = 6;
  private firing = false;
  private laserTimer = 0;
  private borer: { x: number; z: number; top: number; bottom: number; target: number; floor: number; report: DigReport | null } | null = null;
  private drive: THREE.Vector3 | null = null;
  private driveReport: DigReport | null = null;
  private readonly ahead = new THREE.Vector3();
```

New public and private methods (after `digStats`):

```ts
  setTool(t: DigTool): void {
    this.tool = t;
    this.firing = false;
    this.borer = null;
    this.drive = null;
    this.driveReport = null;
  }

  setTier(n: number): void {
    this.tier = Math.max(1, Math.min(T.tools.tiers, Math.round(n)));
  }

  setChargeSize(m: number): void {
    this.chargeSize = Math.max(T.tools.charge.minSize, Math.min(T.tools.charge.maxSize, m));
  }

  /** Where the crosshair meets solid ground within reach, as the collision query sees it. */
  private aimHit(reach: number) {
    if (!this.field) return null;
    return raycastSolid(this.field, this.camera.position, this.camera.getWorldDirection(this.aim), reach);
  }

  /** Fires the selected tool once at the crosshair (the borer starts, or stops when it is already boring). */
  useTool(): void {
    switch (this.tool) {
      case 'laser': {
        const hit = this.aimHit(T.tools.laser.reach);
        if (hit) this.carve(laserCut(hit, this.tier));
        break;
      }
      case 'charge': {
        const hit = this.aimHit(T.tools.charge.reach);
        if (!hit) break;
        const d = this.aim, push = this.chargeSize / 4;
        this.carve(chargeCut({ x: hit.x + d.x * push, y: hit.y + d.y * push, z: hit.z + d.z * push }, this.chargeSize, this.tier));
        break;
      }
      case 'borer': {
        if (this.borer) {
          this.borer = null;
          break;
        }
        const hit = this.aimHit(T.tools.charge.reach);
        if (!hit || !this.planet) break;
        const top = hit.y + 1;
        const floor = Math.max(this.planet.volume.grid.yBottom, top - T.tools.borer.maxDepth);
        this.borer = { x: hit.x, z: hit.z, top, bottom: top, target: top, floor, report: null };
        break;
      }
      default:
        break;
    }
  }

  /** Bores the shaft down; each step re-cuts 1.5 m above its new bottom so the walls stay smooth. */
  private stepBorer(dt: number): void {
    const b = this.borer;
    if (!b) return;
    b.target = Math.max(b.floor, b.target - T.tools.borer.rate * dt);
    if (b.bottom - b.target < 0.25 && b.target > b.floor) return;
    const r = this.carve(borerCut(b.x, b.z, Math.min(b.top, b.bottom + 1.5), b.target, this.tier), false);
    b.bottom = b.target;
    if (!r) {
      this.borer = null;
      return;
    }
    b.report = b.report ? mergeReports(b.report, r) : r;
    this.onDug(b.report);
    const stuck = r.blocked > 0 && Object.keys(r.removed).length === 0;
    if (stuck || b.bottom <= b.floor) this.borer = null;
  }

  /** While F is held with the vehicle, sweeps a 4 m tunnel along the path 3 m ahead of the camera. */
  private stepDrive(): void {
    if (this.tool !== 'vehicle' || !this.keys.has('KeyF') || !this.field) {
      this.drive = null;
      this.driveReport = null;
      return;
    }
    const at = this.ahead.copy(this.camera.position).addScaledVector(this.camera.getWorldDirection(this.aim), 3);
    if (this.drive && this.drive.distanceTo(at) < T.tools.vehicle.step) return;
    const from = this.drive ?? at;
    const r = this.carve(vehicleCut(from, at, this.tier), false);
    this.drive = (this.drive ?? new THREE.Vector3()).copy(at);
    if (!r) return;
    this.driveReport = this.driveReport ? mergeReports(this.driveReport, r) : r;
    this.onDug(this.driveReport);
  }
```

`bindInput`: replace `press` and `release`:

```ts
    const press = (e: MouseEvent) => {
      el.focus();
      if (e.button !== 0) return;
      if (document.pointerLockElement === el && this.tool !== 'fly') {
        this.firing = true;
        this.laserTimer = 0;
        this.useTool();
        return;
      }
      if (document.pointerLockElement !== el) {
        this.dragging = true;
        Promise.resolve(el.requestPointerLock?.()).catch(() => {});
      }
    };
    const release = () => {
      this.dragging = false;
      this.firing = false;
    };
```

`tick`: after `this.camera.rotation.set(…)`, add:

```ts
    if (this.firing && this.tool === 'laser') {
      this.laserTimer += dt;
      while (this.laserTimer >= T.dig.interval) {
        this.laserTimer -= T.dig.interval;
        this.useTool();
      }
    }
    this.stepBorer(dt);
    this.stepDrive();
```

- [ ] **Step 7: Player edits layer in `src/viewer/mapView.ts`**

Add `edits: boolean;` to `MapLayers`, and `edits: true` to the default `layers` object. Add the field and method:

```ts
  private edits: { x: number; z: number }[] = [];

  /** Centres of dug columns, drawn by the Player edits layer. */
  setEdits(points: { x: number; z: number }[]): void {
    this.edits = points;
    this.draw();
  }
```

In `draw`, just before `if (this.layers.areas) {` (the one that draws landing areas, after the landforms block), add:

```ts
    if (this.layers.edits && this.edits.length) {
      ctx.strokeStyle = '#ff8c42';
      ctx.fillStyle = 'rgba(255, 140, 66, 0.25)';
      ctx.lineWidth = 1.5 * dpr;
      for (const e of this.edits) {
        ctx.beginPath();
        ctx.arc(sx(e.x), sy(e.z), Math.max(4 * dpr, T.voxel.editMarker * this.scale), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
```

(`mapView.ts` already imports `TUNING as T`, `ctx`, `dpr`, `sx` and `sy` are in scope in `draw`.)

- [ ] **Step 8: Toolbar, report panel and styles**

In `viewer.html`, replace the disabled Player edits checkbox line with:

```html
            <label><input type="checkbox" id="layer-edits" checked> Player edits</label>
```

In the 3D bar, after the Quality label:

```html
            <div class="v-seg v-tools" id="dig-tools" role="group" aria-label="Dig tool">
              <button type="button" data-tool="fly" class="on">Fly</button>
              <button type="button" data-tool="laser">Laser</button>
              <button type="button" data-tool="charge">Charge</button>
              <button type="button" data-tool="borer">Borer</button>
              <button type="button" data-tool="vehicle">Vehicle</button>
            </div>
            <label>Tier <select id="dig-tier"><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5</option></select></label>
            <label id="charge-size-label" hidden>Charge size <input type="range" id="charge-size" min="4" max="8" step="0.5" value="6"> <span id="charge-size-value">6 m</span></label>
```

Inside `<div class="v-3dview" id="view-3d">`, after the `fly-target` div:

```html
            <div class="v-report" id="dig-report" hidden></div>
```

and change the keys hint to:

```html
            <div class="v-hud v-keys">Click to look around (Esc frees the mouse) · <b>W A S D</b> fly · <b>Space</b> / <b>C</b> up and down · <b>Arrows</b> look · <b>Shift</b> fast · wheel sets speed · fly below the ground to go inside · pick a tool, then click to dig (hold for the laser) · hold <b>F</b> to drive the vehicle</div>
```

In `src/viewer/viewer.css`, after the `.v-target` rule:

```css
.v-report { position: absolute; right: 12px; top: 12px; z-index: 1; max-width: 340px; background: rgba(7, 9, 18, 0.85); border: 1px solid #2a3142; border-radius: 8px; padding: 8px 12px; pointer-events: none; font-variant-numeric: tabular-nums; line-height: 1.5; }
.v-report .warn { color: #ffd166; }
.v-3dbar input[type='range'] { width: 90px; }
```

- [ ] **Step 9: Wire it in `src/viewer/main.ts`**

Imports: add `import { editPoints, reportLines } from './digReport';` and change the view3d import to `import { View3D, type DigTool } from './view3d';`.

After the `view3d.onStatus = …` block:

```ts
view3d.onDug = (r) => {
  const p = planet;
  if (!p) return;
  const el = $('dig-report');
  el.hidden = false;
  el.innerHTML = reportLines(r, p.meta.geology.commodities)
    .map((l, i) => (i === 0 ? `<b>${esc(l.text)}</b>` : l.warn ? `<span class="warn">${esc(l.text)}</span>` : esc(l.text)))
    .join('<br>');
  map.setEdits(editPoints(digs));
};

function setDigTool(t: DigTool): void {
  view3d.setTool(t);
  document.querySelectorAll<HTMLButtonElement>('#dig-tools button').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
  $('charge-size-label').hidden = t !== 'charge';
}
```

In `show`, after `digs = new DigGrids();`, add `map.setEdits([]);`.

At the end of `open3d` (after `view3d.open(…)`):

```ts
  $('dig-report').hidden = true;
  setDigTool('fly');
  view3d.setTier(Number($<HTMLSelectElement>('dig-tier').value));
  view3d.setChargeSize(Number($<HTMLInputElement>('charge-size').value));
```

In the wiring section, add `['layer-edits', 'edits']` to the layer list of the `for … of` loop, and:

```ts
document.querySelectorAll<HTMLButtonElement>('#dig-tools button').forEach((b) => (b.onclick = () => setDigTool(b.dataset.tool as DigTool)));
$<HTMLSelectElement>('dig-tier').onchange = (e) => view3d.setTier(Number((e.target as HTMLSelectElement).value));
$<HTMLInputElement>('charge-size').oninput = (e) => {
  const v = Number((e.target as HTMLInputElement).value);
  $('charge-size-value').textContent = `${v} m`;
  view3d.setChargeSize(v);
};
```

- [ ] **Step 10: Run all tests and the build**

Run: `npx vitest run` then `npm run build`
Expected: all pass (if a viewer test builds a `MapLayers` object, add `edits: true` to it); no type errors.

- [ ] **Step 11: Browser check**

Real GPU (ANGLE D3D11), `npm run dev`, storm-1002, Open in 3D, fly down to the ground.
Expected:
- Laser at tier 1 on regolith: a 1.3 m bite appears within 2 frames (`view3d.digStats().lastCarveFrames` ≤ 2), fresh brighter rock with laser cups, no dust; holding the mouse keeps cutting; the report names the tool, the materials and m³.
- Laser at tier 1 on granite: nothing is removed and the report says what tier it needs.
- Charge 8 m at tier 5: a rough sphere with shattered faces; surface rocks over it disappear.
- Borer at tier 2: a smooth 3 m shaft goes down and stops at hard rock; the report shows the running total.
- Vehicle: hold F while flying forward and down: a smooth 4 m tunnel follows; flying inside it switches to cave mode.
- Cutting into ore shows glints in the commodity colour, denser in richer ore; the report lists ore tonnes.
- The map's Player edits layer marks the dug columns.
- `view3d.digStats().meshMsMedian` under 5; no console errors.

- [ ] **Step 12: Commit**

```bash
git add src/viewer/digReport.ts src/data/tuning.ts src/viewer/view3d.ts src/viewer/mapView.ts src/viewer/main.ts viewer.html src/viewer/viewer.css tests/viewer/digReport.test.ts
git commit -m "feat(viewer): dig toolbar with the four tools, dig report panel and the Player edits layer"
```

---

### Task 9: Saving digs per planet

**Files:**
- Create: `src/voxel/store.ts`
- Modify: `src/data/tuning.ts`, `src/viewer/main.ts`, `viewer.html`, `src/viewer/viewer.css`
- Test: `tests/voxel/store.test.ts`

**Interfaces:**
- Consumes: `DigGrids`, `encodeChunk`, `decodeChunk`, `parseChunkKey` (Task 2); `PlanetMeta.id`, `PlanetMeta.generatorVersion`; `editPoints` (Task 8)
- Produces:
  - `store.ts`: `interface KvBackend { get(key: string): Promise<Uint8Array | undefined>; put(key: string, value: Uint8Array): Promise<void>; delete(key: string): Promise<void>; keys(prefix: string): Promise<string[]> }`, `class MemoryKv implements KvBackend`, `openIdbKv(name?: string): Promise<KvBackend | null>`, `interface LoadedDigs { grids: DigGrids; stale: number; corrupt: string[] }`, `class DigStore { constructor(kv: KvBackend); static key(planetId: string, version: number, chunk: string): string; load(planetId: string, version: number): Promise<LoadedDigs>; save(planetId: string, version: number, digs: DigGrids, chunks: Iterable<string>): Promise<void>; clearStale(planetId: string, version: number): Promise<number> }`
  - `TUNING.voxel.saveDelayMs`

Keys are `planetId/generatorVersion/cx,cy,cz`; values are `encodeChunk` bytes. The planet file is never touched. `openIdbKv` returns null when IndexedDB is missing or refuses a test write (private windows), and the viewer then says once that digging works but is not saved.

- [ ] **Step 1: Write the failing test**

Create `tests/voxel/store.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { DigGrids } from '../../src/voxel/digGrid';
import { DigStore, MemoryKv, openIdbKv } from '../../src/voxel/store';
import { firstDiff } from '../helpers';

function dug(): DigGrids {
  const d = new DigGrids();
  for (let x = 30; x < 36; x++) d.raise(x, 40, 40, 200, 1);
  d.raise(-5, 3, 70, 255, 2);
  return d;
}

describe('dig store', () => {
  it('saves and loads dig grids per planet and version', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), d = dug();
    await store.save('storm-1', 7, d, d.keys());
    await store.save('storm-10', 7, new DigGrids(), []);
    const back = await store.load('storm-1', 7);
    expect(back.stale).toBe(0);
    expect(back.grids.keys().sort()).toEqual(d.keys().sort());
    for (const k of d.keys()) {
      expect(firstDiff(back.grids.chunk(k)!.removal, d.chunk(k)!.removal)).toBe(-1);
      expect(firstDiff(back.grids.chunk(k)!.tool, d.chunk(k)!.tool)).toBe(-1);
    }
    expect((await store.load('storm-10', 7)).grids.size).toBe(0);
    expect(await kv.keys('storm-1/')).toContain(DigStore.key('storm-1', 7, '0,1,1'));
  });

  it('removes a chunk that has no dig grid any more', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), d = dug();
    await store.save('moon-3', 7, d, d.keys());
    d.delete('0,1,1');
    await store.save('moon-3', 7, d, ['0,1,1']);
    expect((await store.load('moon-3', 7)).grids.keys()).toEqual(['-1,0,2']);
  });

  it('sets aside digs saved under another generator version, and clears them on request', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), d = dug();
    await store.save('ice-9', 6, d, d.keys());
    const now = await store.load('ice-9', 7);
    expect(now.grids.size).toBe(0);
    expect(now.stale).toBe(2);
    expect(await store.clearStale('ice-9', 7)).toBe(2);
    expect((await store.load('ice-9', 7)).stale).toBe(0);
  });

  it('skips damaged entries and loads the rest', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), d = dug();
    await store.save('giant-2', 7, d, d.keys());
    await kv.put(DigStore.key('giant-2', 7, '5,5,5'), new Uint8Array([9, 1, 2]));
    const back = await store.load('giant-2', 7);
    expect(back.corrupt).toEqual([DigStore.key('giant-2', 7, '5,5,5')]);
    expect(back.grids.size).toBe(2);
  });

  it('has no IndexedDB backend where the browser has none', async () => {
    expect(await openIdbKv('test-digs')).toBeNull();
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/voxel/store.test.ts`
Expected: FAIL, `Failed to resolve import "../../src/voxel/store"`.

- [ ] **Step 3: Write `src/voxel/store.ts`**

```ts
import { DigGrids, decodeChunk, encodeChunk, parseChunkKey } from './digGrid';

/** A tiny async key-value store: IndexedDB in the browser, memory in tests. */
export interface KvBackend {
  get(key: string): Promise<Uint8Array | undefined>;
  put(key: string, value: Uint8Array): Promise<void>;
  delete(key: string): Promise<void>;
  /** Keys that start with prefix, sorted. */
  keys(prefix: string): Promise<string[]>;
}

export class MemoryKv implements KvBackend {
  private readonly m = new Map<string, Uint8Array>();
  async get(key: string): Promise<Uint8Array | undefined> {
    return this.m.get(key);
  }
  async put(key: string, value: Uint8Array): Promise<void> {
    this.m.set(key, value.slice());
  }
  async delete(key: string): Promise<void> {
    this.m.delete(key);
  }
  async keys(prefix: string): Promise<string[]> {
    return [...this.m.keys()].filter((k) => k.startsWith(prefix)).sort();
  }
}

const STORE = 'chunks';

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

/** IndexedDB, or null when it is missing or refuses a test write (as private windows can). */
export async function openIdbKv(name = 'deepcore-digs'): Promise<KvBackend | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open(name, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.onblocked = () => reject(new Error('the dig database is blocked by another tab'));
    });
    const store = (mode: IDBTransactionMode) => db.transaction(STORE, mode).objectStore(STORE);
    const kv: KvBackend = {
      async get(key) {
        const v: unknown = await req(store('readonly').get(key));
        return v instanceof Uint8Array ? v : v instanceof ArrayBuffer ? new Uint8Array(v) : undefined;
      },
      async put(key, value) {
        await req(store('readwrite').put(value, key));
      },
      async delete(key) {
        await req(store('readwrite').delete(key));
      },
      async keys(prefix) {
        const all = await req(store('readonly').getAllKeys(IDBKeyRange.bound(prefix, `${prefix}￿`)));
        return all.map(String).sort();
      },
    };
    await kv.put('__probe__', new Uint8Array([1]));
    await kv.delete('__probe__');
    return kv;
  } catch {
    return null;
  }
}

export interface LoadedDigs {
  grids: DigGrids;
  /** Chunks saved under another generator version: set aside, not applied. */
  stale: number;
  /** Keys whose bytes did not decode; skipped. */
  corrupt: string[];
}

/** Dig grids per planet, keyed by planet id, generator version and chunk. */
export class DigStore {
  constructor(private readonly kv: KvBackend) {}

  static key(planetId: string, version: number, chunk: string): string {
    return `${planetId}/${version}/${chunk}`;
  }

  async load(planetId: string, version: number): Promise<LoadedDigs> {
    const grids = new DigGrids();
    const corrupt: string[] = [];
    let stale = 0;
    for (const key of await this.kv.keys(`${planetId}/`)) {
      const [, v, chunk] = key.split('/');
      if (Number(v) !== version) {
        stale++;
        continue;
      }
      try {
        parseChunkKey(chunk);
        const bytes = await this.kv.get(key);
        if (bytes) grids.put(chunk, decodeChunk(bytes));
      } catch {
        corrupt.push(key);
      }
    }
    return { grids, stale, corrupt };
  }

  /** Writes the named chunks; a chunk without a dig grid any more is deleted. */
  async save(planetId: string, version: number, digs: DigGrids, chunks: Iterable<string>): Promise<void> {
    for (const chunk of chunks) {
      const c = digs.chunk(chunk), key = DigStore.key(planetId, version, chunk);
      if (c) await this.kv.put(key, encodeChunk(c));
      else await this.kv.delete(key);
    }
  }

  async clearStale(planetId: string, version: number): Promise<number> {
    let n = 0;
    for (const key of await this.kv.keys(`${planetId}/`)) {
      if (Number(key.split('/')[1]) === version) continue;
      await this.kv.delete(key);
      n++;
    }
    return n;
  }
}
```

- [ ] **Step 4: Run the test to see it pass**

Run: `npx vitest run tests/voxel/store.test.ts`
Expected: PASS, 5 tests.

- [ ] **Step 5: Add the save delay to tuning**

In `src/data/tuning.ts`, inside `voxel`, after `editMarker: 18,`:

```ts
    saveDelayMs: 600,       // ms of quiet after a cut before changed dig grids are written to IndexedDB
```

- [ ] **Step 6: Load and save in `src/viewer/main.ts`**

Imports: add `import { TUNING as T } from '../data/tuning';` and `import { DigStore, openIdbKv } from '../voxel/store';`.

State, after `let digs = new DigGrids();`:

```ts
const digStore: Promise<DigStore | null> = openIdbKv().then((kv) => (kv ? new DigStore(kv) : null));
/** Resolves once the open planet's saved digs are loaded; opening 3D waits for it. */
let digsReady: Promise<void> = Promise.resolve();
let toSave = new Set<string>();
let saveFor: { id: string; version: number; digs: DigGrids } | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let toldNoSave = false;
```

Functions (after `status`):

```ts
/** A message over the map and the 3D view, with buttons that close it. */
function digNote(text: string, buttons: [string, () => void][]): void {
  const el = $('dig-note');
  el.innerHTML = `<span>${esc(text)}</span>`;
  for (const [label, act] of buttons) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = () => {
      el.hidden = true;
      act();
    };
    el.appendChild(b);
  }
  el.hidden = false;
}

function tellNoSave(): void {
  if (toldNoSave) return;
  toldNoSave = true;
  digNote('Digging works, but this browser cannot save it: storage is not available here.', [['OK', () => {}]]);
}

async function loadDigs(p: PlanetData, into: DigGrids, token: number): Promise<void> {
  const ds = await digStore;
  if (!ds || token !== loadToken) return;
  try {
    const r = await ds.load(p.meta.id, p.meta.generatorVersion);
    if (token !== loadToken) return;
    for (const k of r.grids.keys()) into.put(k, r.grids.chunk(k)!);
    map.setEdits(editPoints(into));
    if (r.corrupt.length) console.warn(`Skipped ${r.corrupt.length} damaged saved dig chunks: ${r.corrupt.join(', ')}`);
    if (r.stale)
      digNote(`${r.stale} dug chunks saved under an older version of this planet are set aside and not shown.`, [
        ['Clear them', () => void ds.clearStale(p.meta.id, p.meta.generatorVersion).then((n) => status(`Cleared ${n} old dug chunks.`))],
        ['Keep them', () => {}],
      ]);
  } catch (err) {
    console.warn(`Could not load saved digs: ${errText(err)}`);
  }
}

function queueSave(keys: string[]): void {
  const p = planet;
  if (!p || !keys.length) return;
  if (!saveFor || saveFor.digs !== digs) {
    void flushSaves();
    saveFor = { id: p.meta.id, version: p.meta.generatorVersion, digs };
  }
  for (const k of keys) toSave.add(k);
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void flushSaves(), T.voxel.saveDelayMs);
}

async function flushSaves(): Promise<void> {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  const target = saveFor, keys = [...toSave];
  toSave = new Set();
  if (!target || !keys.length) return;
  const ds = await digStore;
  if (!ds) return tellNoSave();
  try {
    await ds.save(target.id, target.version, target.digs, keys);
  } catch (err) {
    console.warn(`Could not save digs: ${errText(err)}`);
    tellNoSave();
  }
}
```

`show`: at its top add `void flushSaves();`, and after `map.setEdits([]);` add `digsReady = loadDigs(p, digs, token);`.

`view3d.onDug`: add `queueSave(r.changed);` as its last line.

`open3d`: make it wait for the saved digs. Change its first lines to:

```ts
async function open3d(): Promise<void> {
  const p = planet;
  if (!p) return;
  await digsReady;
  if (planet !== p) return;
```

and the button wiring to `$('open-3d').onclick = () => void open3d();`.

At the end of the wiring section:

```ts
window.addEventListener('pagehide', () => void flushSaves());
```

- [ ] **Step 7: Message element**

In `viewer.html`, after `<div class="v-cursor" id="cursor-card" hidden></div>`:

```html
        <div class="v-dignote" id="dig-note" role="status" hidden></div>
```

In `src/viewer/viewer.css`, after the `.v-report` rules (the name differs from the existing `.v-note`):

```css
.v-dignote { position: absolute; left: 50%; top: 56px; transform: translateX(-50%); z-index: 5; display: flex; gap: 10px; align-items: center; max-width: 640px; background: rgba(7, 9, 18, 0.94); border: 1px solid #ffd166; border-radius: 8px; padding: 8px 12px; }
.v-dignote button { height: 28px; padding: 0 10px; border-radius: 6px; border: 1px solid #2a3142; background: #161b28; cursor: pointer; white-space: nowrap; }
```

- [ ] **Step 8: Run all tests and the build**

Run: `npx vitest run` then `npm run build`
Expected: all pass; no type errors.

- [ ] **Step 9: Browser check**

Real GPU (ANGLE D3D11), `npm run dev`.
Expected:
- Dig on storm-1002, close 3D, reload the page, reopen storm-1002 and Open in 3D: the digs are there, and the Player edits layer shows them on the map before 3D opens.
- Another planet shows none of storm-1002's digs.
- Stale digs: in the console, `indexedDB.open('deepcore-digs', 1).onsuccess = (e) => e.target.result.transaction('chunks', 'readwrite').objectStore('chunks').put(new Uint8Array([1]), 'storm-1002/6/0,1,0')` (stale entries are counted, never decoded), then reopen storm-1002: the message says 1 dug chunk is set aside, Clear them removes it, and reopening shows no message.
- In a private window: digging works and the "cannot save" message shows once, at the first dig.
- No console errors.

- [ ] **Step 10: Commit**

```bash
git add src/voxel/store.ts src/data/tuning.ts src/viewer/main.ts viewer.html src/viewer/viewer.css tests/voxel/store.test.ts
git commit -m "feat(voxel): save dig grids per planet in IndexedDB, set aside stale digs and say when saving is not possible"
```

---

### Task 10: README, final check on every world, push

**Files:**
- Modify: `README.md`

**Interfaces:**
- Consumes: everything above; `View3D.digStats()` through the dev-only `window.view3d`
- Produces: the README's Digging section; the screenshots artifact (published by the controller from the check below); `main` pushed to origin

- [ ] **Step 1: Write the README section**

In `README.md`, add after the `### Real geology` section (before `## Planet viewer`):

```markdown
### Digging

The ground can be carved anywhere, down to the bottom of the 500 m underground. Near the camera (about 100 m) the
ground is drawn from 32 m carvable chunks sampled every metre; beyond that the height-grid tiles draw it as before,
and the two meet without a visible seam. The solidity of any 1 m sample comes from the surface grid, the 4 m cells of
the planet file and deterministic fine detail that rounds and roughens cave walls and spreads ore through its cells;
fine detail never moves material from one cell to another. The same answer drives collisions and the mesh.

Four tools, each with a hardness tier from 1 to 5 (a tool only cuts rock at or below its tier):

- **Hand laser**: a 1.3 m bite up to 7 m away; hold to keep cutting.
- **Charge**: blows out a rough sphere 4 to 8 m across.
- **Shaft borer**: bores a 3 m shaft straight down until it meets rock it cannot cut.
- **Mining vehicle**: cuts a 4 m tunnel along its path (hold F in the viewer).

Each cut reports the volume of every material removed, the ore removed per commodity (from grade and the fine-detail
share of each voxel) and whether it broke into gas, water or brine or dug in fractured rock. Cut rock shows its true,
brighter colour with faint tool marks; natural caves and lava tubes are open and can be flown into; ore glints on
exposed rock. Meshing runs in a background worker (falling back to the main thread if the worker fails).

Digs are saved per planet in the browser (IndexedDB), keyed by planet id, generator version and chunk; the planet
file is never changed. Digs saved under an older generator version are set aside and the viewer offers to clear them.
In the viewer, open a planet in 3D, pick a tool in the 3D bar and click to dig; the map's Player edits layer shows
where the ground has been dug.
```

- [ ] **Step 2: Full test suite and build**

Run: `npx vitest run` then `npm run build`
Expected: every test passes; type check and build succeed.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: digging section in the README"
```

- [ ] **Step 4: Final browser check on every world (real GPU)**

Run on the laptop's GTX 1650 Ti with Chromium using ANGLE on D3D11 (software rendering hides the shader compile stall), `npm run dev`, `http://localhost:5173/viewer.html`, quality High. For each of the five worlds (moon, storm, asteroid, giant, ice; storm-1002 among them):
- Use all four tools: laser, charge (4 m and 8 m), borer to its stop, vehicle drive into a tunnel and through it.
- Fly into a natural cave or lava tube where the planet has one.
- Take screenshots: a fresh laser bite, a charge crater, a borer shaft from above and from inside, a vehicle tunnel from inside, a natural cave, ore glints, the carvable/height-grid seam at ground level, and the map's Player edits layer.

Expected, on every world:
- No console errors, and `view3d.digStats().usingWorker` is true.
- 60 fps at High while flying and while digging.
- The compile timing script the controller provides reports no more than 9.02 s on storm-1002.
- `view3d.digStats().lastCarveFrames` ≤ 2 after a laser bite, and `meshMsMedian` < 5.
- No visible seam, gap or colour change between carvable chunks and the height grid; no straight seams, planes or bands anywhere on cut or natural rock.
- Saved digs come back after a reload; the stale-digs message and Clear work; a private window shows the "cannot save" message once.

The controller publishes the screenshots as the screenshots artifact.

- [ ] **Step 5: Push**

```bash
git push origin main
```

Expected: `main` is pushed to origin (github.com/optisor/space_name).
