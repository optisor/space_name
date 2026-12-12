# Block Digging Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace smooth carving with 1 m block digging: blocks that always exist, hold-to-break timed by hardness, drops that the camera picks up into a saved stock, blocks placed back from the stock, the four tools as block patterns, and a mesh in which nature stays smooth and every change is an exact cube, in the viewer's 3D view now and in the game later.

**Architecture:** One state byte per 1 m block (`blocks.ts`) replaces the dig grid; the solidity field reads it (placed is solid, broken is air, the rest is natural). The mesher keeps surface nets over the natural samples, splits the triangles that reach into changed blocks at every whole-metre plane and drops the pieces inside them, and closes the holes with cut faces (the natural ground's part of each face square, whose rim is the kept pieces' own edges, refined every `faceStep`) and placed-block faces; a ring of triangles one sample past each chunk lets faces on the chunk's edge see every piece that borders them. Pure modules (`blockInfo`, `breaking`, `tools`, `aim`, `drops`, `stock`) hold the rules; the viewer wires them to the mouse, keys and panels; the terrain shader loses the fresh-cut tint and tool marks and gains block-edge darkening and a crack overlay.

**Tech Stack:** TypeScript 5.7 (strict), Three.js 0.171 (WebGL2, `onBeforeCompile` shader injection), Vite 6 (ES module workers), Vitest 2, IndexedDB.

**Spec:** docs/design/block-digging.md

## Global Constraints

- No AI or tool attribution anywhere: no Co-Authored-By lines, no 'Generated with' lines, no mention of AI tools in commits, code, comments or docs, and no tool-named folders.
- Stage files by name (`git add path/one path/two`); never `git add -A` or `git add .`. Deleted files are staged with `git rm path`.
- Commit messages in the repo's style: `feat(voxel): ...`, `fix(viewer): ...`, `refactor(render): ...`, `docs: ...`. Commits go on `main`.
- Browser checks run only on the real GPU (the laptop's GTX 1650 Ti) with Chrome flags `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`; never swiftshader.
- The dev server already runs on port 5199 (`npx vite --port 5199`). Do not start another; use `http://localhost:5199/viewer.html`.
- Visual results go into a local self-contained HTML page on the Desktop (`C:\Users\user\Desktop`), with screenshots embedded as data URLs; not a hosted artifact.
- Planets live in the git-ignored `planets/` folder: moon-1001, storm-1002, asteroid-1003, giant-1004, ice-1005. Open one with `http://localhost:5199/viewer.html?blob=<id>`.
- Tuning values exactly as the spec names them, in `TUNING.blockDig`: `reach` 7, `breakTime` [0, 0.3, 0.8, 1.5, 2.5, 4.0], `tierSpeedup` 0.7, `fracturedSpeedup` 0.7, `chargeFuse` 2, `chargeDropShare` 0.5, `dropLife` 300, `pickupRadius` 2, `faceStep` 0.25; charge sphere 2 to 4 blocks across (`chargeMin` 2, `chargeMax` 4); borer 3 x 3 (`borerSize` 3); vehicle 4 x 4 (`vehicleSize` 4); camera sphere 0.4 m (`cameraRadius` 0.4). All tuning numbers live in `src/data/tuning.ts`.
- Block states: 0 untouched, 1 broken, 2 to 255 placed (material id + 2). Only non-zero states are stored; the planet file is never changed.
- Budgets: re-meshing a chunk after a break under 5 ms (median, warm; `T.voxel.remeshMs`); a broken block on screen within 2 frames (`digStats().lastCarveFrames` ≤ 2); shader compile no more than 9.0 s on storm-1002; 60 fps on the GTX 1650 Ti at High.
- Every mesh is closed where the chunk owns it: every directed edge, welded by exact position, has a partner running the other way. Cut and placed faces lie exactly on the 1 m grid. Neighbouring chunks share boundary points bit for bit.
- Deterministic: no `Math.random` in anything that affects blocks, solidity, materials, ore or drops lost to a charge.
- `src/voxel/` imports nothing from `src/viewer/`, and uses no browser APIs outside `worker.ts`, `client.ts` and `store.ts`.
- Remove dead smooth-carving code as its replacement lands (fresh-cut weights, tool codes per voxel, removal amounts, cut shapes) together with its tests; leave nothing unused behind.
- Tasks 3 to 8 replace the engine under the 3D view. `npx vitest run` must pass at the end of every task. `npx tsc --noEmit` must be clean from Task 9 on; before that its errors are limited to files a later task rewrites (`src/viewer/view3d.ts`, `src/viewer/main.ts`, and in Task 3 the old `tests/voxel/tools.test.ts`). From Task 4 until Task 9 the viewer page does not load (`view3d.ts` imports cut functions that no longer exist); Task 9 rewires it, so no browser check is possible in Tasks 4 to 8.

## File Structure

| File | Job |
|---|---|
| Modify `src/data/tuning.ts` | `blockDig` block (Task 1); drop `carvedLook.freshDrop` (Task 3); `dig` and the cut-shape `tools` fields (Task 4); fresh-cut look numbers, add `edgeWidth`, `edgeDark` (Task 9) |
| Create `src/voxel/blocks.ts` (replaces `digGrid.ts`) | `BlockLookup`, state constants, `BlockGrids`, keys, run-length compression, `encodeChunk`/`decodeChunk` with format byte 2, `meshesUsing` with a 4-block margin |
| Create `src/voxel/blockInfo.ts` | `naturalBlock`, `blockInfo`, `cubeHasGround`, `namingSample`, `NEIGHBOURS`, `NaturalField` |
| Create `src/voxel/breaking.ts` | `breakTime`, `crackStage`, `BreakProgress` (hold, reset, done), `PatternTimer` |
| Modify `src/voxel/solidity.ts` | `MARGIN` 2 (`N` 36), `SolidityField` over `BlockLookup`, `naturalAt` |
| Rewrite `src/voxel/mesher.ts` | `blockInput`, `stateIndex`, `meshChunk`: surface nets, triangle splitting at whole-metre planes, cut faces, placed faces, rim refinement |
| Modify `src/voxel/builder.ts`, `workerCore.ts`, `client.ts` | Block grids through the meshing pipeline (`GridEntry.state`) |
| Rewrite `src/voxel/tools.ts` | `ToolId`, `BlockPos`, `chargeBlocks`, `borerLayer`, `vehicleSlice`, `patternTime`, `breakBlocks`, `placeBlock`, `DigReport`, `mergeReports`, `chargeKeeps`, `blockTonnes` |
| Modify `src/voxel/store.ts`, `saveQueue.ts`, `chunks.ts` | Block grids under a `blocks` format marker in the key; stock under `<planet>#stock` |
| Create `src/voxel/aim.ts` | `aimBlock`: first block a camera ray hits, and the face it entered |
| Create `src/voxel/drops.ts` | `Drops`: spawn, fall, rest, spin, lifetime, pickup flight |
| Create `src/voxel/stock.ts` | `Stock`: blocks per material, ore per commodity, encode and decode |
| Delete `src/voxel/digGrid.ts`, `tests/voxel/digGrid.test.ts` | Replaced by `blocks.ts` |
| Rewrite `src/viewer/borer.ts`, `src/viewer/digReport.ts` | Block-layer stepper; report lines in blocks |
| Create `src/viewer/blockUi.ts` | `stockRows`, `materialForKey`, `outlineColour` |
| Modify `src/viewer/view3d.ts`, `main.ts`, `carvable.ts`, `viewer.html`, `src/viewer/viewer.css` | Aim outline, cracks, hold-to-break, charges with a fuse, borer and vehicle steppers, drops and pickup, placing (right click, keys 1 to 9), stock panel, saving |
| Modify `src/render/terrainShader.ts`, `terrainMaterial.ts`, `chunkGeometry.ts` | Remove fresh-cut tint and tool marks; add block-edge darkening and the crack overlay |
| Modify `README.md` | Digging section rewritten for blocks |
| Tests | `tests/voxel/{blocks,blockInfo,breaking,mesher,tools,aim,drops,stock,store}.test.ts`, edits to `builder`, `solidity`, `workerCore`, `client`, `saveQueue`, `chunks` tests; `tests/viewer/{borer,digReport,blockUi}.test.ts`, `carvable.test.ts` import; `tests/render/terrainMaterial.test.ts` |

Coordinates used by every task: block (x, y, z) is the 1 m cube with its low corner at whole-metre (x, y, z); chunk (cx, cy, cz) owns blocks `cx·32 … cx·32 + 31` on each axis. Natural samples sit at block centres (x + 0.5, …); a chunk's samples now run over local −2 to 33 (`MARGIN` 2, `N` 36). A chunk's block-state input runs over local −4 to 35 (`STATE_MARGIN` 4, `SB` 40). A face between blocks k − 1 and k on an axis belongs to the chunk that owns block k (its + side block).

---

### Task 1: Block-state grids and blockDig tuning

**Files:**
- Modify: `src/data/tuning.ts` (insert the `blockDig` block before `  carvedLook: {`)
- Create: `src/voxel/blocks.ts`
- Test: `tests/voxel/blocks.test.ts`

`digGrid.ts` stays until Task 5 (its importers move one by one); `blocks.ts` reads the chunk size from tuning rather than from `solidity.ts`, so `solidity.ts` can import it in Task 3 without an import cycle (a value cycle leaves `CHUNK` undefined in whichever module loads second).

**Interfaces:**
- Consumes: `TUNING.voxel.chunk` (32)
- Produces (`src/voxel/blocks.ts`):
  - `interface BlockLookup { state(ix: number, iy: number, iz: number): number }`, `NO_BLOCKS: BlockLookup`
  - `GRID_BYTES` (32768), `UNTOUCHED` 0, `BROKEN` 1, `PLACED` 2, `placedState(material: number): number`, `placedMaterial(state: number): number`, `STATE_MARGIN` 4
  - `chunkKey(cx, cy, cz): string`, `columnKey(cx, cz): string`, `blockIndex(lx, ly, lz): number`, `parseChunkKey(key: string): [number, number, number]`
  - `class BlockGrids implements BlockLookup { size; keys(): string[]; has(key): boolean; chunk(key): Uint8Array | undefined; put(key, grid: Uint8Array): void; delete(key): void; clear(): void; state(ix, iy, iz): number; set(ix, iy, iz, state: number): boolean; meshKeys(): Set<string>; columns(): Set<string> }`
  - `compressGrid(g: Uint8Array): Uint8Array`, `decompressGrid(b: Uint8Array, length?: number): Uint8Array`, `BLOCK_FORMAT` (2), `encodeChunk(grid: Uint8Array): Uint8Array`, `decodeChunk(b: Uint8Array): Uint8Array`
  - `meshesUsing(ix, iy, iz, out: Set<string>): void` (a block's own chunk, and each neighbour within 4 blocks)
  - `TUNING.blockDig` with the fields below

- [ ] **Step 1: Add the blockDig tuning block**

In `src/data/tuning.ts`, insert before the line `  carvedLook: {`:

```ts
  blockDig: {
    reach: 7,                               // m, the hand tool targets the first block a ray from the camera hits within this
    breakTime: [0, 0.3, 0.8, 1.5, 2.5, 4.0], // s to break a block, by hardness 1 to 5 (index 0 unused)
    tierSpeedup: 0.7,                       // break time multiplier per tool tier above the block's hardness
    fracturedSpeedup: 0.7,                  // break time multiplier on fractured rock
    crackStages: 5,                         // stages of the crack overlay while a block breaks
    chargeFuse: 2,                          // s from placing a charge to its blast
    chargeMin: 2,                           // blocks, smallest charge sphere diameter
    chargeMax: 4,                           // blocks, largest charge sphere diameter
    chargeDropShare: 0.5,                   // share of a charge blast's drops that are lost
    borerSize: 3,                           // blocks, side of the borer's square column
    vehicleSize: 4,                         // blocks, width and height of the vehicle's tunnel
    vehicleAhead: 3,                        // slices ahead of the camera the vehicle looks for blocks to break
    dropLife: 300,                          // s a drop lies before it vanishes
    dropSize: 0.25,                         // m, side of a dropped block item
    dropPop: 1.5,                           // m/s, upward speed a drop pops out of its block with
    dropSpin: 0.8,                          // rad/s, how fast a resting drop turns
    pickupRadius: 2,                        // m, drops this close to the camera fly to it
    pickupTime: 0.2,                        // s a picked-up drop takes to reach the camera
    faceStep: 0.25,                         // m, longest step of a cut face's rim along the natural surface
    cameraRadius: 0.4,                      // m, a placed block may not overlap this sphere round the camera
  },
```

- [ ] **Step 2: Write the failing test**

Create `tests/voxel/blocks.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/core/random';
import { GRANITE } from '../../src/geology/materials';
import {
  BLOCK_FORMAT, BROKEN, BlockGrids, GRID_BYTES, UNTOUCHED, blockIndex, chunkKey, compressGrid, decodeChunk, decompressGrid, encodeChunk, meshesUsing,
  parseChunkKey, placedMaterial, placedState,
} from '../../src/voxel/blocks';
import { firstDiff } from '../helpers';

describe('block-state grids', () => {
  it('names chunks by key, negative ones too', () => {
    expect(chunkKey(-1, 0, 3)).toBe('-1,0,3');
    expect(parseChunkKey('-1,0,3')).toEqual([-1, 0, 3]);
    for (const bad of ['1,2', '1,,2', ' 1,2,3', '1.0,2,3', '1,2,3,4', '']) expect(() => parseChunkKey(bad)).toThrow(/chunk key/);
  });

  it('sets and gets one state byte per block, across chunk edges', () => {
    const b = new BlockGrids();
    expect(b.state(-1, 5, 40)).toBe(UNTOUCHED);
    expect(b.set(-1, 5, 40, BROKEN)).toBe(true);
    expect(b.set(-1, 5, 40, BROKEN)).toBe(false);
    expect(b.state(-1, 5, 40)).toBe(BROKEN);
    expect(b.keys()).toEqual(['-1,0,1']);
    expect(b.chunk('-1,0,1')![blockIndex(31, 5, 8)]).toBe(BROKEN);
    expect(b.state(0, 5, 40)).toBe(UNTOUCHED);
    expect([...b.columns()]).toEqual(['-1,1']);
    expect(b.meshKeys().size).toBe(27);
    expect(() => b.put('0,0,0', new Uint8Array(3))).toThrow(/32768/);
    expect(() => b.set(0, 0, 0, 256)).toThrow(/state/);
  });

  it('keeps placed materials, and drops a grid that is all untouched again', () => {
    const b = new BlockGrids();
    b.set(3, 4, 5, placedState(GRANITE));
    expect(placedMaterial(b.state(3, 4, 5))).toBe(GRANITE);
    expect(placedMaterial(BROKEN)).toBe(0);
    b.set(3, 4, 5, UNTOUCHED);
    expect(b.size).toBe(0);
  });

  it('compresses grids without loss', () => {
    const r = mulberry32(5);
    const sparse = new Uint8Array(GRID_BYTES);
    for (let i = 0; i < 2000; i++) sparse[Math.floor(r() * GRID_BYTES)] = 1 + Math.floor(r() * 255);
    for (const g of [new Uint8Array(GRID_BYTES), new Uint8Array(GRID_BYTES).fill(1), sparse]) expect(firstDiff(decompressGrid(compressGrid(g)), g)).toBe(-1);
    expect(compressGrid(new Uint8Array(GRID_BYTES)).length).toBeLessThanOrEqual(256);
    expect(() => decompressGrid(new Uint8Array([0, 255]))).toThrow(/corrupt/);
    expect(() => decompressGrid(new Uint8Array([0]))).toThrow(/corrupt/);
  });

  it('encodes a grid with its format byte and refuses the smooth-carving format', () => {
    const g = new Uint8Array(GRID_BYTES);
    g[7] = BROKEN;
    g[9] = placedState(GRANITE);
    const bytes = encodeChunk(g);
    expect(bytes[0]).toBe(BLOCK_FORMAT);
    expect(firstDiff(decodeChunk(bytes), g)).toBe(-1);
    // Format 1 was a smooth-carving dig grid: removal and tool bytes.
    expect(() => decodeChunk(new Uint8Array([1, 0, 0, 0, 0]))).toThrow(/format/);
  });

  it('lists every chunk mesh that reads a block, four blocks into each neighbour', () => {
    const s = new Set<string>();
    meshesUsing(10, 40, 70, s);
    expect([...s]).toEqual(['0,1,2']);
    s.clear();
    meshesUsing(35, 40, 70, s);
    expect([...s].sort()).toEqual(['0,1,2', '1,1,2']);
    s.clear();
    meshesUsing(28, 40, 70, s);
    expect([...s].sort()).toEqual(['0,1,2', '1,1,2']);
    s.clear();
    meshesUsing(27, 36, 64, s);
    expect([...s].sort()).toEqual(['0,1,1', '0,1,2']);
  });
});
```

- [ ] **Step 3: Run it to see it fail**

Run: `npx vitest run tests/voxel/blocks.test.ts`
Expected: FAIL, the suite cannot load `../../src/voxel/blocks` (the module does not exist yet).

- [ ] **Step 4: Write blocks.ts**

Create `src/voxel/blocks.ts`:

```ts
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

  /** Column keys ("cx,cz") of every changed chunk. */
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
```

- [ ] **Step 5: Run it to see it pass**

Run: `npx vitest run tests/voxel/blocks.test.ts`
Expected: PASS, 6 tests. Then `npx vitest run` — every test passes (nothing else uses `blocks.ts` yet).

- [ ] **Step 6: Commit**

```bash
git add src/data/tuning.ts src/voxel/blocks.ts tests/voxel/blocks.test.ts
git commit -m "feat(voxel): block-state grids with a format byte, and blockDig tuning"
```

---

### Task 2: Block info and break timing

**Files:**
- Create: `src/voxel/blockInfo.ts`, `src/voxel/breaking.ts`
- Test: `tests/voxel/blockInfo.test.ts`, `tests/voxel/breaking.test.ts`

**Interfaces:**
- Consumes: Task 1 `BlockLookup`, `BROKEN`, `placedMaterial`, `TUNING.blockDig`; `SolidityField.natural(x, y, z, out: NaturalSample): boolean` and `SolidityField.cells` (`src/voxel/solidity.ts`), `newSample()`, `NaturalSample { solidity, material, cell, ore, share, flags }`; materials `MATERIALS`, `FLAG_FRACTURED`, `GAS`, `WATER`, `BRINE`
- Produces:
  - `blockInfo.ts`: `type NaturalField = Pick<SolidityField, 'natural' | 'cells'>`; `interface BlockInfo { exists: boolean; placed: boolean; material: number; ore: number; share: number; hazard: number; fractured: boolean; hardness: number }`; `NEIGHBOURS: readonly (readonly [number, number, number])[]` (26 offsets, faces, then edges, then corners); `cubeHasGround(s: ArrayLike<number>): boolean` (27 solidities, x fastest, centre at 13); `namingSample(solidity: (i: number) => number, material: (i: number) => number): number` (index 0 to 26, or −1); `naturalBlock(field: NaturalField, ix, iy, iz): BlockInfo | null`; `blockInfo(field: NaturalField, blocks: BlockLookup, ix, iy, iz): BlockInfo | null`
  - `breaking.ts`: `breakTime(hardness: number, tier: number, fractured: boolean): number`; `crackStage(elapsed: number, total: number): number`; `interface BreakTarget { key: string; seconds: number }`; `type BreakEvent = 'idle' | 'blocked' | 'breaking' | 'done'`; `class BreakProgress { step(target: BreakTarget | null, holding: boolean, dt: number): BreakEvent; reset(): void; get stage(): number }`; `class PatternTimer { step(key: string, seconds: number, dt: number): boolean; reset(): void }`

A block exists when natural ground is anywhere inside its cube. Solidity inside the cube is trilinear between the 27 voxel centres round it, so its largest value is at one of 27 points: the centre, the six face centres (means of two samples), the twelve edge middles (four) and the eight corners (eight); `cubeHasGround` checks those. Its material, ore, share and fractured flag are those of its centre sample when that is solid, else of the nearest solid neighbour sample (`namingSample`; the mesher names cut faces the same way). Its hazard is a gas, water or brine cell at its centre or a face neighbour's centre: breaking it opens into that.

- [ ] **Step 1: Write the failing tests**

Create `tests/voxel/blockInfo.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { FLAG_FRACTURED, GAS, GRANITE, MATERIALS, REGOLITH, SANDSTONE, VOID, oreGrade, oreSlot } from '../../src/geology/materials';
import { BROKEN, BlockGrids, placedState } from '../../src/voxel/blocks';
import { NEIGHBOURS, blockInfo, cubeHasGround, naturalBlock } from '../../src/voxel/blockInfo';
import { SolidityField } from '../../src/voxel/solidity';
import { FakeVolume, SEED, makeHeights } from './fixtures';

const heights = makeHeights();
const vol = new FakeVolume(heights);
const field = new SolidityField(heights, vol, SEED);
const top = (x: number, z: number) => Math.floor(heights.height(x + 0.5, z + 0.5));

describe('block info', () => {
  it('lists neighbours nearest first', () => {
    expect(NEIGHBOURS).toHaveLength(26);
    const d = NEIGHBOURS.map(([x, y, z]) => x * x + y * y + z * z);
    expect(d.slice(0, 6).every((v) => v === 1)).toBe(true);
    expect(d.slice(6, 18).every((v) => v === 2)).toBe(true);
    expect(d.slice(18).every((v) => v === 3)).toBe(true);
  });

  it('finds ground anywhere inside a cube from its 27 samples', () => {
    const s = new Array<number>(27).fill(-1);
    expect(cubeHasGround(s)).toBe(false);
    // Only a corner neighbour solid: the cube's corner is the mean of 8 samples, still not above zero.
    s[26] = 1;
    expect(cubeHasGround(s)).toBe(false);
    // A face neighbour at +0.5 with the centre at -0.4: the face centre is their mean, 0.05, above zero.
    s.fill(-1);
    s[14] = 0.5;
    s[13] = -0.4;
    expect(cubeHasGround(s)).toBe(true);
  });

  it('names a surface block, and the air above it is no block', () => {
    const x = 30, z = 30, y = top(x, z);
    const b = naturalBlock(field, x, y, z)!;
    expect(b.exists).toBe(true);
    expect(b.material).toBe(REGOLITH);
    expect(b.hardness).toBe(MATERIALS[REGOLITH].hardness);
    expect(naturalBlock(field, x, y + 3, z)!.exists).toBe(false);
  });

  it('names a cave wall block by its nearest solid sample, and marks fractured rock', () => {
    // The void cave spans x, z 80–96 and y 32–40; fractured granite lies at x 96–104 beside it.
    const wall = naturalBlock(field, 96, 36, 88)!;
    expect(wall.exists).toBe(true);
    expect(wall.material).toBe(GRANITE);
    expect(wall.fractured).toBe(true);
    expect(naturalBlock(field, 88, 36, 88)!.exists).toBe(false);
    expect(VOID).toBeGreaterThan(0);
    expect(FLAG_FRACTURED).toBe(1);
  });

  it('carries an ore block\'s ore byte and share', () => {
    const b = naturalBlock(field, 162, 50, 162)!;
    expect(b.material).toBe(SANDSTONE);
    expect(oreSlot(b.ore)).toBe(1);
    expect(oreGrade(b.ore)).toBe(12);
    expect(b.share).toBeGreaterThanOrEqual(0);
    expect(b.share).toBeLessThanOrEqual(1);
  });

  it('marks a block beside a gas pocket as a hazard', () => {
    // Gas cells at x, z 120–128, y 36–40: the sandstone block just above them touches gas through its bottom face.
    expect(naturalBlock(field, 122, 40, 122)!.hazard).toBe(GAS);
    expect(naturalBlock(field, 122, 45, 122)!.hazard).toBe(0);
  });

  it('reads block states over the natural ground', () => {
    const blocks = new BlockGrids();
    const y = top(30, 30);
    blocks.set(30, y, 30, BROKEN);
    blocks.set(30, y + 3, 30, placedState(GRANITE));
    expect(blockInfo(field, blocks, 30, y, 30)!.exists).toBe(false);
    const placed = blockInfo(field, blocks, 30, y + 3, 30)!;
    expect(placed).toMatchObject({ exists: true, placed: true, material: GRANITE, ore: 0, hardness: MATERIALS[GRANITE].hardness });
    expect(blockInfo(field, blocks, 31, y, 30)!.material).toBe(REGOLITH);
  });

  it('waits for tiles that are not loaded', () => {
    const v2 = new FakeVolume(heights);
    v2.unloaded.add(0);
    expect(naturalBlock(new SolidityField(heights, v2, SEED), 10, 50, 10)).toBeNull();
  });
});
```

Create `tests/voxel/breaking.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { BreakProgress, PatternTimer, breakTime, crackStage } from '../../src/voxel/breaking';

describe('breaking', () => {
  it('takes the tuned time per hardness at the matching tier', () => {
    expect([1, 2, 3, 4, 5].map((h) => breakTime(h, h, false))).toEqual([0.3, 0.8, 1.5, 2.5, 4.0]);
    expect(breakTime(0, 1, false)).toBe(0);
  });

  it('speeds up by tierSpeedup per tier above the hardness, and on fractured rock', () => {
    expect(breakTime(2, 4, false)).toBeCloseTo(0.8 * T.blockDig.tierSpeedup ** 2, 12);
    expect(breakTime(3, 3, true)).toBeCloseTo(1.5 * T.blockDig.fracturedSpeedup, 12);
    expect(breakTime(1, 5, true)).toBeCloseTo(0.3 * 0.7 ** 4 * 0.7, 12);
  });

  it('cannot break a block harder than the tier', () => {
    expect(breakTime(4, 3, false)).toBe(Infinity);
    expect(new BreakProgress().step({ key: 'a', seconds: Infinity }, true, 1)).toBe('blocked');
  });

  it('shows five crack stages over the break', () => {
    expect(crackStage(0, 1)).toBe(0);
    expect(crackStage(0.01, 1)).toBe(1);
    expect(crackStage(0.5, 1)).toBe(3);
    expect(crackStage(0.99, 1)).toBe(5);
    expect(crackStage(5, 1)).toBe(5);
    expect(crackStage(1, Infinity)).toBe(0);
  });

  it('breaks after the full time while held on one block, then starts over', () => {
    const p = new BreakProgress();
    const t = { key: '1,2,3', seconds: 0.8 };
    expect(p.step(t, true, 0.3)).toBe('breaking');
    expect(p.stage).toBe(2);
    expect(p.step(t, true, 0.3)).toBe('breaking');
    expect(p.step(t, true, 0.3)).toBe('done');
    expect(p.stage).toBe(0);
    expect(p.step(t, true, 0.3)).toBe('breaking');
  });

  it('resets when let go, when the aim moves, and on reset()', () => {
    const p = new BreakProgress();
    const a = { key: 'a', seconds: 1 }, b = { key: 'b', seconds: 1 };
    p.step(a, true, 0.6);
    expect(p.step(a, false, 0.1)).toBe('idle');
    expect(p.step(a, true, 0.6)).toBe('breaking');
    expect(p.step(b, true, 0.6)).toBe('breaking');
    expect(p.step(a, true, 0.6)).toBe('breaking');
    p.reset();
    expect(p.stage).toBe(0);
    expect(p.step(a, true, 0.6)).toBe('breaking');
    expect(p.step(null, true, 0.1)).toBe('idle');
  });

  it('times a pattern until its seconds have passed on the same key', () => {
    const t = new PatternTimer();
    expect(t.step('layer 10', 1, 0.6)).toBe(false);
    expect(t.step('layer 10', 1, 0.6)).toBe(true);
    expect(t.step('layer 9', 1, 0.6)).toBe(false);
    expect(t.step('layer 8', 1, 0.6)).toBe(false);
    expect(t.step('layer 8', 0, 0)).toBe(true);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run tests/voxel/blockInfo.test.ts tests/voxel/breaking.test.ts`
Expected: FAIL, the suites cannot load `../../src/voxel/blockInfo` and `../../src/voxel/breaking`.

- [ ] **Step 3: Write blockInfo.ts**

Create `src/voxel/blockInfo.ts`:

```ts
import { BRINE, FLAG_FRACTURED, GAS, MATERIALS, WATER } from '../geology/materials';
import { BROKEN, placedMaterial, type BlockLookup } from './blocks';
import { newSample, type NaturalSample, type SolidityField } from './solidity';

/** What block queries read from the solidity field: natural samples, and the cells for the underground's floor. */
export type NaturalField = Pick<SolidityField, 'natural' | 'cells'>;

/** What a block is (block-digging design, section 3). */
export interface BlockInfo {
  /** Natural ground is inside the cube, or a block was placed there. */
  exists: boolean;
  /** A placed block. */
  placed: boolean;
  /** True material id; 0 when the block does not exist. */
  material: number;
  /** Ore byte of the block's sample (natural blocks only). */
  ore: number;
  /** How much of the block carries that ore, 0 to 1. */
  share: number;
  /** GAS, WATER or BRINE when the block's centre or a face neighbour's centre is in such a cell, else 0. */
  hazard: number;
  fractured: boolean;
  /** Tool tier needed to break it; 0 when it does not exist. */
  hardness: number;
}

/** The 26 neighbour offsets, nearest first (6 faces, 12 edges, 8 corners), each group in a fixed order. */
export const NEIGHBOURS: readonly (readonly [number, number, number])[] = (() => {
  const out: [number, number, number][] = [];
  for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy || dz) out.push([dx, dy, dz]);
  const d2 = (o: readonly number[]) => o[0] * o[0] + o[1] * o[1] + o[2] * o[2];
  return out.sort((a, b) => d2(a) - d2(b));
})();

const FLUIDS = new Set([GAS, WATER, BRINE]);
/** Index of offset (dx, dy, dz) in a 3 × 3 × 3 block of samples, x fastest. */
const at = (dx: number, dy: number, dz: number) => (dz + 1) * 9 + (dy + 1) * 3 + (dx + 1);
const ring: NaturalSample[] = Array.from({ length: 27 }, newSample);

/**
 * True when natural ground is anywhere inside the cube, given the 27 natural solidities round it (x fastest, centre
 * at 13). Solidity inside the cube is trilinear between voxel centres, so its largest value is at one of 27 points:
 * the centre (the sample itself), the face centres (means of 2 samples), edge middles (4) and corners (8).
 */
export function cubeHasGround(s: ArrayLike<number>): boolean {
  for (let pz = -1; pz <= 1; pz++)
    for (let py = -1; py <= 1; py++)
      for (let px = -1; px <= 1; px++) {
        let sum = 0, n = 0;
        for (let dz = Math.min(0, pz); dz <= Math.max(0, pz); dz++)
          for (let dy = Math.min(0, py); dy <= Math.max(0, py); dy++)
            for (let dx = Math.min(0, px); dx <= Math.max(0, px); dx++, n++) sum += s[at(dx, dy, dz)];
        if (sum / n > 0) return true;
      }
  return false;
}

/**
 * Index (0 to 26) of the sample that names a block's material: the centre when it is solid, else the nearest solid
 * neighbour in NEIGHBOURS order; −1 when none is solid.
 */
export function namingSample(solidity: (i: number) => number, material: (i: number) => number): number {
  if (solidity(13) > 0 && material(13)) return 13;
  for (const [dx, dy, dz] of NEIGHBOURS) {
    const i = at(dx, dy, dz);
    if (solidity(i) > 0 && material(i)) return i;
  }
  return -1;
}

const NONE: BlockInfo = { exists: false, placed: false, material: 0, ore: 0, share: 0, hazard: 0, fractured: false, hardness: 0 };

/** The natural block at (ix, iy, iz), whatever its state; null when its tiles are not loaded. */
export function naturalBlock(field: NaturalField, ix: number, iy: number, iz: number): BlockInfo | null {
  const sol = new Array<number>(27);
  for (let dz = -1; dz <= 1; dz++)
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const i = at(dx, dy, dz);
        if (!field.natural(ix + dx + 0.5, iy + dy + 0.5, iz + dz + 0.5, ring[i])) return null;
        sol[i] = ring[i].solidity;
      }
  if (!cubeHasGround(sol)) return { ...NONE };
  const k = namingSample((i) => sol[i], (i) => ring[i].material);
  if (k < 0) return { ...NONE };
  const s = ring[k];
  let hazard = 0;
  for (const i of [13, at(-1, 0, 0), at(1, 0, 0), at(0, -1, 0), at(0, 1, 0), at(0, 0, -1), at(0, 0, 1)])
    if (FLUIDS.has(ring[i].cell)) {
      hazard = ring[i].cell;
      break;
    }
  return {
    exists: true, placed: false, material: s.material, ore: s.ore, share: s.share, hazard,
    fractured: (s.flags & FLAG_FRACTURED) !== 0, hardness: MATERIALS[s.material].hardness,
  };
}

/** The block at (ix, iy, iz) as it is now: broken blocks do not exist, placed ones are their material. Null when not loaded. */
export function blockInfo(field: NaturalField, blocks: BlockLookup, ix: number, iy: number, iz: number): BlockInfo | null {
  const st = blocks.state(ix, iy, iz);
  if (st === BROKEN) return { ...NONE };
  const m = placedMaterial(st);
  if (m) return { ...NONE, exists: true, placed: true, material: m, hardness: MATERIALS[m].hardness };
  return naturalBlock(field, ix, iy, iz);
}
```

- [ ] **Step 4: Write breaking.ts**

Create `src/voxel/breaking.ts`:

```ts
import { TUNING as T } from '../data/tuning';

/**
 * Seconds to break a block (block-digging design, section 4): breakTime by hardness, times tierSpeedup for each tool
 * tier above the hardness, times fracturedSpeedup on fractured rock. Infinity when the tier is below the hardness;
 * 0 when there is no block (hardness 0).
 */
export function breakTime(hardness: number, tier: number, fractured: boolean): number {
  if (hardness <= 0) return 0;
  if (tier < hardness) return Infinity;
  const b = T.blockDig;
  return b.breakTime[hardness] * b.tierSpeedup ** (tier - hardness) * (fractured ? b.fracturedSpeedup : 1);
}

/** Crack stage shown after `elapsed` of `total` seconds: 0 before any progress, then 1 to crackStages. */
export function crackStage(elapsed: number, total: number): number {
  if (!(elapsed > 0) || !(total > 0) || !Number.isFinite(total)) return 0;
  const n = T.blockDig.crackStages;
  return Math.min(n, 1 + Math.floor((elapsed / total) * n));
}

/** The block the hand tool is aimed at: a key naming it and its break time (Infinity when the tier is too low). */
export interface BreakTarget {
  key: string;
  seconds: number;
}

/** idle: nothing aimed or not held; blocked: too hard for the tier; breaking: in progress; done: it broke this step. */
export type BreakEvent = 'idle' | 'blocked' | 'breaking' | 'done';

/**
 * Hold-to-break progress on one block. Progress resets when the button is let go, the aim moves to another block, or
 * reset() is called (pointer lock or window focus lost). After a block breaks, progress starts over for the next one.
 */
export class BreakProgress {
  private key: string | null = null;
  private elapsed = 0;
  private seconds = 0;

  step(target: BreakTarget | null, holding: boolean, dt: number): BreakEvent {
    if (target && !Number.isFinite(target.seconds)) {
      this.reset();
      return 'blocked';
    }
    if (!target || !holding) {
      this.reset();
      return 'idle';
    }
    if (target.key !== this.key) {
      this.reset();
      this.key = target.key;
    }
    this.seconds = target.seconds;
    this.elapsed += dt;
    if (this.elapsed >= this.seconds) {
      this.reset();
      return 'done';
    }
    return 'breaking';
  }

  reset(): void {
    this.key = null;
    this.elapsed = 0;
    this.seconds = 0;
  }

  /** Crack stage of the block being broken, 0 to crackStages. */
  get stage(): number {
    return this.key ? crackStage(this.elapsed, this.seconds) : 0;
  }
}

/** Times a borer layer or a vehicle slice: done once `seconds` have passed on the same pattern key. */
export class PatternTimer {
  private key = '';
  private elapsed = 0;

  step(key: string, seconds: number, dt: number): boolean {
    if (key !== this.key) {
      this.key = key;
      this.elapsed = 0;
    }
    this.elapsed += dt;
    if (this.elapsed < seconds) return false;
    this.key = '';
    this.elapsed = 0;
    return true;
  }

  reset(): void {
    this.key = '';
    this.elapsed = 0;
  }
}
```

- [ ] **Step 5: Run them to see them pass**

Run: `npx vitest run tests/voxel/blockInfo.test.ts tests/voxel/breaking.test.ts`
Expected: PASS, 15 tests. Then `npx vitest run`: all pass.

- [ ] **Step 6: Commit**

```bash
git add src/voxel/blockInfo.ts src/voxel/breaking.ts tests/voxel/blockInfo.test.ts tests/voxel/breaking.test.ts
git commit -m "feat(voxel): block info and hold-to-break timing"
```

---

### Task 3: Solidity over blocks, and the block mesher

**Files:**
- Modify: `src/voxel/solidity.ts` (sample margin 2, `SolidityField` over `BlockLookup`, `naturalAt`)
- Rewrite: `src/voxel/mesher.ts`
- Modify: `src/voxel/builder.ts`, `src/voxel/workerCore.ts`, `src/voxel/client.ts` (block grids through the meshing pipeline)
- Modify: `src/data/tuning.ts` (remove `carvedLook.freshDrop`)
- Test: rewrite `tests/voxel/mesher.test.ts`; edit `tests/voxel/builder.test.ts`, `tests/voxel/solidity.test.ts`, `tests/voxel/workerCore.test.ts`, `tests/voxel/client.test.ts`

**Interfaces:**
- Consumes: Task 1 `BlockGrids`, `BlockLookup`, `NO_BLOCKS`, `BROKEN`, `PLACED`, `UNTOUCHED`, `STATE_MARGIN`, `chunkKey`, `placedState`; Task 2 `cubeHasGround`, `namingSample`; `TUNING.blockDig.faceStep`, `TUNING.voxel.caveDepth`, `TUNING.voxel.remeshMs`
- Produces:
  - `solidity.ts`: `MARGIN` (2), `N` (36), `sampleIndex(lx, ly, lz)` over local −2 to 33; `class SolidityField { constructor(heights, cells, seed, blocks: BlockLookup = NO_BLOCKS); readonly blocks: BlockLookup; natural(x, y, z, out): boolean; voxel(ix, iy, iz): number /* natural */; solidity(x, y, z): number /* +1 placed, −1 broken, else naturalAt */; naturalAt(x, y, z): number }`. `RemovalLookup` and `NO_DIGS` are gone.
  - `mesher.ts`: `SB` (40), `stateIndex(lx, ly, lz): number`; `interface BlockInput { state: Uint8Array; any: boolean }`; `blockInput(blocks: BlockGrids, cx, cy, cz): BlockInput`; `GroundSample`, `newGroundSample()`, `GroundLook` (unchanged); `interface MeshInput { cx; cy; cz; samples: ChunkSamples; blocks: BlockInput; ground: GroundLook; glint }`; `MeshData` (same fields; `cut` is now block face 0 or 1, cave 0 to 1, 0, 0); `meshChunk(inp: MeshInput): MeshData | null`. `digInput`/`DigInput` are gone.
  - `builder.ts`: `new ChunkBuilder(world: VoxelWorld, blocks: BlockGrids)`
  - `workerCore.ts`: `interface GridEntry { key: string; state?: Uint8Array }`
  - `client.ts`: `ClientOptions.blocks: BlockGrids` (was `digs`); `sendGrids(keys)` sends each grid's `state`

How the mesher works (block-digging design, section 7):

1. **Surface nets as before, over natural samples only**, now for every cell from local −2 to 32 (one ring of cells past the old ones; `MARGIN` grows from 1 to 2 so those cells have their samples). A chunk without changed blocks near it (`blocks.any` false) meshes its own lattice edges exactly as before.
2. **Ring triangles.** With changed blocks, triangles are also made for the lattice edges at local −1 and 32. They are never drawn by this chunk; they exist so a face on the chunk's edge sees every smooth piece that borders it.
3. **Splitting.** A triangle whose box reaches into or touches a changed block (broken or placed) is split at every whole-metre plane it crosses, x planes first, then y, then z, each rising. Ground points from surface nets sit on whole-metre x and z (the field is linear in y over the ground), so "touches" matters: a triangle lying against a broken block's face must be split for its edge on that face to join the rim. Pieces whose centre is in a changed block are dropped. Each split point is made once per edge (keyed by the edge's two point ids) from the edge's points in sorted order, so every triangle that shares an edge gets the same point, bit for bit, and its neighbours (triangles that are not split themselves) take the split points of the edges they share with a split triangle, fanned from a centre point. No crack and no T-junction opens.
4. **Rims.** Every kept piece edge that lies on a face of its block whose far block is changed belongs to that face's rim. Rim edges longer than `faceStep` (0.25 m) get points every `faceStep`, each moved within the face plane to where the natural solidity crosses zero, so the rim follows the ground's curve; the piece and the face both use those points.
5. **Faces** (each owned by the chunk of its + side block): a broken block against natural ground gets a cut face, the part of the square where the ground is (the region left of the reversed rim edges, walked counter-clockwise round the square, with holes bridged and ear-clipped without skipping a point on its edges); a placed block gets a face against air or a broken block (the whole square, with the smooth surface's crossings of its edges inserted), or against natural ground (the air part of the square, the same walk with the rim edges as they are). A square no rim crosses is all in or all out by the natural solidity at its centre. Faces have flat normals, the look of their block's material (named as `blockInfo` names it, so a cut face shows the rock behind it), its ore glints and no dust.
6. **Looks.** Surface-nets points take the smooth look (ground look fading into the rock look below the cave depth); split, rim and centre points blend their parents' looks, as the triangle would have interpolated them, which keeps a re-mesh cheap.

- [ ] **Step 1: Write the failing mesher test**

Replace `tests/voxel/mesher.test.ts` with:

```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { BASALT, BRECCIA, GRANITE, GRAVEL, LIMESTONE, REGOLITH, SALT, SANDSTONE, SHALE, SILTSTONE } from '../../src/geology/materials';
import { BROKEN, BlockGrids, placedState } from '../../src/voxel/blocks';
import { blockInput, meshChunk, SB, type GroundLook, type MeshData } from '../../src/voxel/mesher';
import { CHUNK, MARGIN, SolidityField, fillChunkSamples, newChunkSamples, sampleIndex } from '../../src/voxel/solidity';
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

function build(cx: number, cy: number, cz: number, blocks = new BlockGrids()): MeshData | null {
  const samples = newChunkSamples();
  expect(fillChunkSamples(heights, vol, SEED, cx, cy, cz, samples)).toBe(true);
  return meshChunk({ cx, cy, cz, samples, blocks: blockInput(blocks, cx, cy, cz), ground: realGround, glint: GLINT });
}

/** Sets every block in the box [x0, x1] × [y0, y1] × [z0, z1] (inclusive) to `state`. */
function fill(b: BlockGrids, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, state = BROKEN): BlockGrids {
  for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) b.set(x, y, z, state);
  return b;
}

const posKey = (m: MeshData, v: number) => `${m.positions[v * 3]},${m.positions[v * 3 + 1]},${m.positions[v * 3 + 2]}`;

/**
 * Directed edges, welded by exact position, that have no partner running the other way: an empty list is a closed,
 * consistently wound mesh. `keep` limits the check to edges whose two ends it accepts.
 */
function openEdges(meshes: MeshData[], keep: (p: number[]) => boolean = () => true): string[] {
  const count = new Map<string, number>();
  for (const m of meshes)
    for (let t = 0; t < m.index.length; t += 3)
      for (let e = 0; e < 3; e++) {
        const a = m.index[t + e], b = m.index[t + ((e + 1) % 3)];
        const pa = [0, 1, 2].map((c) => m.positions[a * 3 + c]), pb = [0, 1, 2].map((c) => m.positions[b * 3 + c]);
        if (!keep(pa) || !keep(pb)) continue;
        const ka = posKey(m, a), kb = posKey(m, b);
        if (ka === kb) continue;
        count.set(`${ka}|${kb}`, (count.get(`${ka}|${kb}`) ?? 0) + 1);
      }
  const open: string[] = [];
  for (const [k, n] of count) {
    const [a, b] = k.split('|');
    if ((count.get(`${b}|${a}`) ?? 0) !== n) open.push(k);
  }
  return open;
}

/** Twice the area of each triangle, summed, for triangles whose three vertices pass `pick`. */
function area(m: MeshData, pick: (v: number) => boolean): number {
  let s = 0;
  for (let t = 0; t < m.index.length; t += 3) {
    const [a, b, c] = [m.index[t], m.index[t + 1], m.index[t + 2]];
    if (!pick(a) || !pick(b) || !pick(c)) continue;
    const p = (v: number, k: number) => m.positions[v * 3 + k];
    const u = [0, 1, 2].map((k) => p(b, k) - p(a, k)), w = [0, 1, 2].map((k) => p(c, k) - p(a, k));
    s += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]);
  }
  return s / 2;
}

const isFace = (m: MeshData) => (v: number) => m.cut[v * 4] === 1;
const isSmooth = (m: MeshData) => (v: number) => m.cut[v * 4] === 0;
/** Keeps points at least `pad` metres inside the box [lo, hi) on x and z. */
const inside = (lo: number, hi: number, pad = 2) => (p: number[]) => p[0] > lo + pad && p[0] < hi - pad && p[2] > lo + pad && p[2] < hi - pad;

/** The surface block row under (x, z): the block holding the ground height. */
const top = (x: number, z: number) => Math.floor(heights.height(x + 0.5, z + 0.5));

describe('block mesher', () => {
  it('gives no mesh for a chunk of solid rock with nothing broken', () => {
    expect(build(1, 0, 1)).toBeNull();
  });

  it('draws a box of broken blocks in solid rock as a closed box of cut faces on the grid', () => {
    const m = build(1, 0, 1, fill(new BlockGrids(), 40, 44, 10, 14, 40, 44))!;
    expect(openEdges([m])).toEqual([]);
    expect(area(m, isFace(m))).toBeCloseTo(6 * 25, 6);
    expect(area(m, isSmooth(m))).toBe(0);
    for (let v = 0; v < m.positions.length / 3; v++) {
      const n = [0, 1, 2].map((k) => m.normals[v * 3 + k]);
      const axis = n.findIndex((c) => Math.abs(c) === 1);
      expect(axis).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(m.positions[v * 3 + axis])).toBe(true);
      // Faces look into the hole: the normal points to the box's middle.
      const mid = [42.5, 12.5, 42.5][axis];
      expect(Math.sign(mid - m.positions[v * 3 + axis])).toBe(n[axis]);
    }
  });

  it('cuts a pit at the surface: closed, faces on the grid, no smooth ground inside a broken block', () => {
    const blocks = new BlockGrids();
    for (let z = 44; z <= 50; z++) for (let x = 44; x <= 50; x++) fill(blocks, x, x, top(x, z) - 3, top(x, z) + 1, z, z);
    const m = build(1, 1, 1, blocks)!;
    expect(openEdges([m], inside(32, 64))).toEqual([]);
    expect(area(m, isFace(m))).toBeGreaterThan(7 * 7);
    for (let t = 0; t < m.index.length; t += 3) {
      const vs = [m.index[t], m.index[t + 1], m.index[t + 2]];
      if (!vs.every(isSmooth(m))) continue;
      const c = [0, 1, 2].map((k) => vs.reduce((s, v) => s + m.positions[v * 3 + k], 0) / 3);
      expect(blocks.state(Math.floor(c[0]), Math.floor(c[1]), Math.floor(c[2]))).toBe(0);
    }
    for (let v = 0; v < m.positions.length / 3; v++) {
      if (!isFace(m)(v)) continue;
      const axis = [0, 1, 2].find((k) => Math.abs(m.normals[v * 3 + k]) === 1)!;
      expect(Number.isInteger(m.positions[v * 3 + axis])).toBe(true);
    }
  });

  it('follows the natural surface along the rim of a cut to within faceStep', () => {
    const blocks = new BlockGrids();
    for (let z = 44; z <= 50; z++) for (let x = 44; x <= 50; x++) fill(blocks, x, x, top(x, z) - 3, top(x, z) + 1, z, z);
    const m = build(1, 1, 1, blocks)!;
    let rim = 0;
    for (let v = 0; v < m.positions.length / 3; v++) {
      if (!isFace(m)(v)) continue;
      const [x, y, z] = [0, 1, 2].map((k) => m.positions[v * 3 + k]);
      // Rim points of side faces: not on a whole-metre height, so on the ground's curve.
      if (m.normals[v * 3 + 1] !== 0 || Number.isInteger(y)) continue;
      rim++;
      expect(Math.abs(y - heights.height(x, z))).toBeLessThan(T.blockDig.faceStep);
    }
    expect(rim).toBeGreaterThan(40);
    // Rim points come at least every faceStep along each side face.
    const xs = new Set<number>();
    for (let v = 0; v < m.positions.length / 3; v++)
      if (isFace(m)(v) && m.normals[v * 3 + 2] === 1 && m.positions[v * 3 + 2] === 51 && !Number.isInteger(m.positions[v * 3 + 1])) xs.add(m.positions[v * 3]);
    const sorted = [...xs].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i] - sorted[i - 1]).toBeLessThanOrEqual(T.blockDig.faceStep + 1e-6);
  });

  it('closes a pit that crosses a chunk boundary once both chunks are put together', () => {
    const blocks = new BlockGrids();
    for (let z = 44; z <= 50; z++) for (let x = 60; x <= 67; x++) fill(blocks, x, x, top(x, z) - 3, top(x, z) + 1, z, z);
    const a = build(1, 1, 1, blocks)!, b = build(2, 1, 1, blocks)!;
    const near = (p: number[]) => p[0] > 56 && p[0] < 72 && p[2] > 40 && p[2] < 56;
    expect(openEdges([a], near).length).toBeGreaterThan(0);
    expect(openEdges([a, b], near)).toEqual([]);
  });

  it('draws a placed block in the air as a closed unit cube', () => {
    const y = top(40, 40) + 2;
    const m = build(1, 1, 1, fill(new BlockGrids(), 40, 40, y, y, 40, 40, placedState(GRANITE)))!;
    const cube = (v: number) => isFace(m)(v) && m.positions[v * 3 + 1] >= y;
    expect(area(m, cube)).toBeCloseTo(6, 6);
    expect(openEdges([m], (p) => p[1] >= y)).toEqual([]);
    expect(m.slots).toContain(GRANITE);
  });

  it('draws a placed block in a cave and on the ground without gaps', () => {
    const cave = build(2, 1, 2, fill(new BlockGrids(), 88, 88, 35, 35, 88, 88, placedState(SANDSTONE)))!;
    expect(area(cave, (v) => isFace(cave)(v) && cave.positions[v * 3] >= 88 && cave.positions[v * 3] <= 89 && cave.positions[v * 3 + 2] >= 88 && cave.positions[v * 3 + 2] <= 89)).toBeCloseTo(6, 6);
    const y = top(40, 40);
    const onGround = build(1, 1, 1, fill(new BlockGrids(), 40, 40, y, y + 1, 40, 40, placedState(GRANITE)))!;
    expect(openEdges([onGround], inside(32, 64))).toEqual([]);
  });

  it('puts a placed block back into a broken row', () => {
    const blocks = fill(new BlockGrids(), 40, 44, 12, 12, 42, 42);
    blocks.set(42, 12, 42, placedState(BASALT));
    const m = build(1, 0, 1, blocks)!;
    expect(openEdges([m])).toEqual([]);
    // Two broken pockets of two blocks, each with 9 cut faces, and the placed block's face into each.
    expect(area(m, isFace(m))).toBeCloseTo(20, 6);
  });

  it('keeps 8 slots and lends the rarest materials the look of the most similar one', () => {
    const stripes = [REGOLITH, SANDSTONE, SHALE, LIMESTONE, BASALT, SILTSTONE, SALT, GRAVEL];
    const samples = newChunkSamples();
    for (let lz = -MARGIN; lz < CHUNK + MARGIN; lz++)
      for (let ly = -MARGIN; ly < CHUNK + MARGIN; ly++)
        for (let lx = -MARGIN; lx < CHUNK + MARGIN; lx++) {
          const i = sampleIndex(lx, ly, lz);
          const s = Math.max(-1, Math.min(1, (16 - (ly + 0.5)) / 2));
          samples.natural[i] = s;
          if (s <= 0) continue;
          samples.material[i] = lx === 3 && lz === 5 ? GRANITE : lx === 20 && lz === 9 ? BRECCIA : stripes[Math.max(0, Math.min(7, Math.floor(lx / 4)))];
        }
    const blocks = { state: new Uint8Array(SB ** 3), any: false };
    // Cave look everywhere (ground height far above), so each vertex takes its corner samples' materials.
    const m = meshChunk({ cx: 0, cy: 0, cz: 0, samples, blocks, ground: ground(() => 1000), glint: GLINT })!;
    expect(m.slots).toHaveLength(8);
    expect(m.slots).not.toContain(GRANITE);
    expect(m.slots).not.toContain(BRECCIA);
    for (let v = 0; v < m.positions.length / 3; v++) {
      let sum = 0;
      for (let c = 0; c < 4; c++) sum += m.weights0[v * 4 + c] + m.weights1[v * 4 + c];
      expect(sum).toBeCloseTo(1, 5);
    }
  });

  it('gives cut faces their block material and ore glints, and no dust', () => {
    // Ore cells (grade 12, slot 1) at x, z 160–168, y 48–52; break into them from the side. The faces at x = 160
    // belong to the chunk of the block on their + side, chunk (5, 1, 5).
    const blocks = fill(new BlockGrids(), 158, 159, 48, 51, 160, 167);
    const m = build(5, 1, 5, blocks)!;
    let faces = 0, glints = 0;
    for (let v = 0; v < m.positions.length / 3; v++) {
      if (!isFace(m)(v)) continue;
      faces++;
      expect(m.under[v * 4 + 3]).toBe(0);
      if (m.glint[v * 4 + 3] > 0) {
        glints++;
        expect([m.glint[v * 4], m.glint[v * 4 + 1], m.glint[v * 4 + 2]]).toEqual(GLINT[0].map(Math.fround));
      }
    }
    expect(faces).toBeGreaterThan(20);
    expect(glints).toBeGreaterThan(0);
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

  it('shares boundary vertices exactly with its neighbour', () => {
    const verticesIn = (m: MeshData, lo: number, hi: number) => {
      const out: string[] = [];
      for (let v = 0; v < m.positions.length / 3; v++) if (m.positions[v * 3] > lo && m.positions[v * 3] < hi) out.push(posKey(m, v));
      return out.sort();
    };
    const a = build(1, 1, 1)!, b = build(2, 1, 1)!;
    const va = verticesIn(a, 63.5, 64.5), vb = verticesIn(b, 63.5, 64.5);
    expect(va.length).toBeGreaterThan(20);
    expect(va).toEqual(vb);
  });

  it('agrees with the collision query: just off each face into the hole is air', () => {
    const blocks = new BlockGrids();
    for (let z = 44; z <= 50; z++) for (let x = 44; x <= 50; x++) fill(blocks, x, x, top(x, z) - 3, top(x, z) + 1, z, z);
    const field = new SolidityField(heights, vol, SEED, blocks);
    const m = build(1, 1, 1, blocks)!;
    let checked = 0;
    for (let t = 0; t < m.index.length; t += 3) {
      const vs = [m.index[t], m.index[t + 1], m.index[t + 2]];
      if (!vs.every(isFace(m))) continue;
      // The centre of a face triangle, a centimetre along its normal.
      const p = [0, 1, 2].map((k) => vs.reduce((s, v) => s + m.positions[v * 3 + k] + m.normals[v * 3 + k] * 0.01, 0) / 3);
      expect(field.solidity(p[0], p[1], p[2])).toBeLessThanOrEqual(0);
      checked++;
    }
    expect(checked).toBeGreaterThan(100);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/voxel/mesher.test.ts`
Expected: FAIL: `blockInput` and `SB` are not exported by `src/voxel/mesher.ts` (and `MARGIN` not by `solidity.ts`), so every test errors.

- [ ] **Step 3: Solidity over blocks, sample margin 2**

In `src/voxel/solidity.ts`, replace:

```ts
import type { HeightField } from '../planetgen/heightField';
import { blendCells, isOpen, oreShare, roughness, wallWave, type CellLookup } from './detail';
```

with:

```ts
import type { HeightField } from '../planetgen/heightField';
import { BROKEN, NO_BLOCKS, PLACED, type BlockLookup } from './blocks';
import { blendCells, isOpen, oreShare, roughness, wallWave, type CellLookup } from './detail';
```

In `src/voxel/solidity.ts`, replace:

```ts
export const CHUNK = T.voxel.chunk;
/** Samples per axis of a chunk: local −1 to CHUNK, one sample of margin on each side. */
export const N = CHUNK + 2;
/** Index of local sample (lx, ly, lz), each −1 to CHUNK, with x fastest. */
export const sampleIndex = (lx: number, ly: number, lz: number): number => ((lz + 1) * N + (ly + 1)) * N + (lx + 1);

```

with:

```ts
export const CHUNK = T.voxel.chunk;
/** Samples of margin past a chunk's own on each side: the mesher builds a ring of triangles past its own, for cut faces. */
export const MARGIN = 2;
/** Samples per axis of a chunk: local −MARGIN to CHUNK + MARGIN − 1. */
export const N = CHUNK + 2 * MARGIN;
/** Index of local sample (lx, ly, lz), each −MARGIN to CHUNK + MARGIN − 1, with x fastest. */
export const sampleIndex = (lx: number, ly: number, lz: number): number => ((lz + MARGIN) * N + (ly + MARGIN)) * N + (lx + MARGIN);

```

In `src/voxel/solidity.ts`, replace:

```ts
}

/** Removal (0 to 255) of the 1 m voxel with world index (ix, iy, iz). DigGrids implements it. */
export interface RemovalLookup {
  removal(ix: number, iy: number, iz: number): number;
}

export const NO_DIGS: RemovalLookup = { removal: () => 0 };

```

with:

```ts
}

```

In `src/voxel/solidity.ts`, replace:

```ts

/** Solidity with digging. Its point query interpolates voxel centres the way the mesh does, so it is the collision query. */
export class SolidityField {
  private readonly s = newSample();

  constructor(readonly heights: HeightField, readonly cells: CellLookup, readonly seed: number, readonly digs: RemovalLookup = NO_DIGS) {}

```

with:

```ts

/**
 * Solidity with blocks (block-digging design, section 3): inside a placed block solid, inside a broken block air,
 * elsewhere the natural solidity, interpolated between voxel centres the way the mesh does. It is the collision query.
 */
export class SolidityField {
  private readonly s = newSample();

  constructor(readonly heights: HeightField, readonly cells: CellLookup, readonly seed: number, readonly blocks: BlockLookup = NO_BLOCKS) {}

```

In `src/voxel/solidity.ts`, replace:

```ts

  /** Solidity of voxel (ix, iy, iz) at its centre after digging; NaN when its tiles are not loaded. */
  voxel(ix: number, iy: number, iz: number): number {
    if (!this.natural(ix + 0.5, iy + 0.5, iz + 0.5, this.s)) return NaN;
    return Math.max(-1, this.s.solidity - (2 * this.digs.removal(ix, iy, iz)) / 255);
  }

  /** Solidity at any point: trilinear between the eight voxel centres around it, as the mesh sees it. NaN when not loaded. */
  solidity(x: number, y: number, z: number): number {
    const u = x - 0.5, v = y - 0.5, w = z - 0.5;
```

with:

```ts

  /** Natural solidity of voxel (ix, iy, iz) at its centre; NaN when its tiles are not loaded. */
  voxel(ix: number, iy: number, iz: number): number {
    if (!this.natural(ix + 0.5, iy + 0.5, iz + 0.5, this.s)) return NaN;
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
```

In `src/voxel/solidity.ts`, replace:

```ts
  static forChunk(src: CellLookup, cx: number, cy: number, cz: number): CellBlock | null {
    // Metres past the chunk's voxels: the blend's reach, plus 1 m for the margin sample on each side.
    const g = src.grid, pad = Math.ceil(T.voxel.blendReach * g.cell) + 1;
    const ci0 = Math.floor((cx * CHUNK - pad) / g.cell), ci1 = Math.floor((cx * CHUNK + CHUNK + pad) / g.cell);
```

with:

```ts
  static forChunk(src: CellLookup, cx: number, cy: number, cz: number): CellBlock | null {
    // Metres past the chunk's voxels: the blend's reach, plus the margin samples on each side.
    const g = src.grid, pad = Math.ceil(T.voxel.blendReach * g.cell) + MARGIN;
    const ci0 = Math.floor((cx * CHUNK - pad) / g.cell), ci1 = Math.floor((cx * CHUNK + CHUNK + pad) / g.cell);
```

In `src/voxel/solidity.ts`, replace:

```ts

/** Natural samples of chunk (cx, cy, cz) at its voxel centres, local −1 to CHUNK. False when a tile is not loaded. */
export function fillChunkSamples(
```

with:

```ts

/** Natural samples of chunk (cx, cy, cz) at its voxel centres, local −MARGIN to CHUNK + MARGIN − 1. False when a tile is not loaded. */
export function fillChunkSamples(
```

In `src/voxel/solidity.ts`, replace:

```ts
  let i = 0;
  for (let lz = -1; lz <= CHUNK; lz++)
    for (let ly = -1; ly <= CHUNK; ly++)
      for (let lx = -1; lx <= CHUNK; lx++, i++) {
        if (!naturalSample(heights, b, seed, x0 + lx, y0 + ly, z0 + lz, s)) return false;
```

with:

```ts
  let i = 0;
  for (let lz = -MARGIN; lz < CHUNK + MARGIN; lz++)
    for (let ly = -MARGIN; ly < CHUNK + MARGIN; ly++)
      for (let lx = -MARGIN; lx < CHUNK + MARGIN; lx++, i++) {
        if (!naturalSample(heights, b, seed, x0 + lx, y0 + ly, z0 + lz, s)) return false;
```

In `src/voxel/solidity.ts`, replace:

```ts
  return null;
}

```

with:

```ts
  return null;
}
```

- [ ] **Step 4: Write the block mesher**

Replace `src/voxel/mesher.ts` with:

```ts
import { TUNING as T } from '../data/tuning';
import { REGOLITH, oreGrade, oreSlot } from '../geology/materials';
import { cubeHasGround, namingSample } from './blockInfo';
import { PLACED, STATE_MARGIN, UNTOUCHED, chunkKey, type BlockGrids } from './blocks';
import { CHUNK, MARGIN, N, sampleIndex, type ChunkSamples } from './solidity';

const SLOTS = 8;
/** Side of a chunk's block-state input: STATE_MARGIN blocks past its own on each side. */
export const SB = CHUNK + 2 * STATE_MARGIN;
/** Index of local block (lx, ly, lz), each −STATE_MARGIN to CHUNK + STATE_MARGIN − 1, in a BlockInput, x fastest. */
export const stateIndex = (lx: number, ly: number, lz: number): number =>
  ((lz + STATE_MARGIN) * SB + (ly + STATE_MARGIN)) * SB + (lx + STATE_MARGIN);

export interface BlockInput {
  /** States of the chunk's blocks and STATE_MARGIN blocks round it, in stateIndex order. */
  state: Uint8Array;
  /** Any state is not untouched. */
  any: boolean;
}

/** Indices (stateIndex) of the changed blocks in a block input. */
function changedIn(state: Uint8Array): number[] {
  const out: number[] = [];
  for (let i = 0; i < state.length; i++) if (state[i]) out.push(i);
  return out;
}

/** The block states a chunk's mesh reads, copied from its own and its neighbours' grids. */
export function blockInput(blocks: BlockGrids, cx: number, cy: number, cz: number): BlockInput {
  const state = new Uint8Array(SB ** 3);
  let any = false;
  const ch = CH, sm = SM, sb = SB;
  const range = (d: number): [number, number] => (d < 0 ? [-sm, -1] : d > 0 ? [ch, ch + sm - 1] : [0, ch - 1]);
  for (let dz = -1; dz <= 1; dz++)
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const g = blocks.chunk(chunkKey(cx + dx, cy + dy, cz + dz));
        if (!g) continue;
        const [x0, x1] = range(dx), [y0, y1] = range(dy), [z0, z1] = range(dz);
        for (let lz = z0; lz <= z1; lz++)
          for (let ly = y0; ly <= y1; ly++) {
            const src = ((lz - dz * ch) * ch + (ly - dy * ch)) * ch - dx * ch, dst = ((lz + sm) * sb + (ly + sm)) * sb + sm;
            for (let lx = x0; lx <= x1; lx++) {
              const v = g[src + lx];
              if (!v) continue;
              state[dst + lx] = v;
              any = true;
            }
          }
      }
  return { state, any };
}

export interface GroundSample {
  mats: number[];
  weights: number[];
  /** Regolith tint: linear rgb and stain. */
  under: [number, number, number, number];
}

export const newGroundSample = (): GroundSample => ({ mats: [], weights: [], under: [0, 0, 0, 0] });

/** The untouched ground look, the way the height-grid tiles draw it. */
export interface GroundLook {
  height(x: number, z: number): number;
  /** Slot materials and weights (summing to 1) and the regolith tint at a ground point. */
  at(x: number, z: number, out: GroundSample): void;
  /** Linear rgb of a material's look, for lending a slot to a material that has none. */
  colour(m: number): readonly [number, number, number];
  /**
   * The look of bare rock (natural cave walls) at a point: materials and weights from the cells around a warped point,
   * so boundaries between 4 m cells are wavy and soft rather than planes. False when no solid cell was found, and the
   * vertex uses its corner samples' materials.
   */
  rock?(x: number, y: number, z: number, out: GroundSample): boolean;
}

export interface MeshInput {
  cx: number;
  cy: number;
  cz: number;
  samples: ChunkSamples;
  blocks: BlockInput;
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
  /** block face (1 on cut and placed faces, 0 on smooth ground), cave (0 to 1), 0, 0 */
  cut: Float32Array;
  /** commodity rgb, density */
  glint: Float32Array;
  slots: number[];
}

/** Corner k of a cell is at offset (k & 1, k >> 1 & 1, k >> 2 & 1); the twelve cell edges join corners one bit apart. */
const EDGE_P = Int8Array.from([0, 2, 4, 6, 0, 1, 4, 5, 0, 1, 2, 3]);
const EDGE_Q = Int8Array.from([1, 3, 5, 7, 2, 3, 6, 7, 4, 5, 6, 7]);
const MATERIAL_IDS = 256;
const ORE_SLOTS = 16;

/**
 * Local copies of the imported sizes and ore unpackers, read in the hot loops: under the test runner's module transform
 * an imported binding is a property getter on every read.
 */
const R = N, CH = CHUNK, MG = MARGIN, SM = STATE_MARGIN, gradeOf = oreGrade, slotIn = oreSlot;
const NN = R * R, TOTAL = NN * R, M = R - 1;
/** Scratch reused by every call (meshing is synchronous, one chunk at a time). */
const SIGN = new Uint8Array(TOTAL);
const VERT = new Int32Array(M * M * M);
const CORNER = new Int32Array(8), CS = new Float64Array(8), CW = new Float64Array(8);
const TALLY = new Float64Array(MATERIAL_IDS);
const SLOT_OF = new Int16Array(MATERIAL_IDS);
const AMOUNT = new Float64Array(ORE_SLOTS);
const NEAR = new Uint8Array(SB ** 3);
const P: number[] = [], NR: number[] = [], CUT: number[] = [], GL: number[] = [], UN: number[] = [], INDEX: number[] = [];
const V_MAT: number[] = [], V_WT: number[] = [], V_START: number[] = [], SEEN: number[] = [];
const GS = newGroundSample();

// ---------- the vertex pool: surface-nets vertices, then split points, in world coordinates ----------

const PX: number[] = [], PY: number[] = [], PZ: number[] = [], PN: number[] = [];
/** Square corners made so far, by whole-metre position (intKey). */
const CORNERS = new Map<number, number>();
/** A number naming whole-metre values (planet coordinates, −4096 to 4095) as one key. */
const intKey = (a: number, b: number, c: number, d = 0) => ((d * 8192 + a + 4096) * 8192 + b + 4096) * 8192 + c + 4096;
const coord = (id: number, axis: number) => (axis === 0 ? PX[id] : axis === 1 ? PY[id] : PZ[id]);

/** Of each pool point made on an edge: the edge's two points and how far along it lies; −1 for surface-nets points. */
const PA: number[] = [], PB: number[] = [], PT: number[] = [];

/** A point between pool points a and b, t of the way from a: it takes its look from them, as the triangle would have. */
function addBetween(x: number, y: number, z: number, a: number, b: number, t: number): number {
  const id = addRaw(x, y, z, PN[a * 3] + (PN[b * 3] - PN[a * 3]) * t, PN[a * 3 + 1] + (PN[b * 3 + 1] - PN[a * 3 + 1]) * t, PN[a * 3 + 2] + (PN[b * 3 + 2] - PN[a * 3 + 2]) * t);
  PA[id] = a;
  PB[id] = b;
  PT[id] = t;
  return id;
}

/** A surface-nets point (one per cell, so it needs no lookup), or a square corner. */
function addRaw(x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
  const id = PX.length;
  PA[id] = -1;
  PX.push(x);
  PY.push(y);
  PZ.push(z);
  const l = Math.hypot(nx, ny, nz) || 1;
  PN.push(nx / l, ny / l, nz / l);
  return id;
}

/** A square corner (whole-metre x, y, z): the same corner always gives the same id, so the faces round it link by id. */
function addCorner(x: number, y: number, z: number): number {
  const key = intKey(x, y, z);
  const known = CORNERS.get(key);
  if (known !== undefined) return known;
  const id = addRaw(x, y, z, 0, 0, 0);
  CORNERS.set(key, id);
  return id;
}

/** True when point a sorts before point b (x, then y, then z): edges are always split from their first point. */
const before = (a: number, b: number) => PX[a] < PX[b] || (PX[a] === PX[b] && (PY[a] < PY[b] || (PY[a] === PY[b] && PZ[a] < PZ[b])));

/** Split points made so far, by edge (low id · 2^20 + high id): a flat list of axis, plane and point id. */
const SPLITS = new Map<number, number[]>();

/**
 * Where edge (a, b) crosses the plane `axis` = k, exactly on the plane. The edge's points are taken in sorted order,
 * and each crossing is made once per edge, so every polygon that holds the edge, either way round, gets the same point.
 */
function cross(a: number, b: number, axis: number, k: number): number {
  const key = edgeKey(a, b);
  let list = SPLITS.get(key);
  if (list) for (let i = 0; i < list.length; i += 3) if (list[i] === axis && list[i + 1] === k) return list[i + 2];
  const [p, q] = before(a, b) ? [a, b] : [b, a];
  const t = (k - coord(p, axis)) / (coord(q, axis) - coord(p, axis));
  const x = axis === 0 ? k : PX[p] + (PX[q] - PX[p]) * t;
  const y = axis === 1 ? k : PY[p] + (PY[q] - PY[p]) * t;
  const z = axis === 2 ? k : PZ[p] + (PZ[q] - PZ[p]) * t;
  const id = addBetween(x, y, z, p, q, t);
  if (!list) SPLITS.set(key, (list = []));
  list.push(axis, k, id);
  return id;
}

/** Splits convex polygons (point ids) by the plane `axis` = k; pieces keep their winding. */
function splitPolys(polys: number[][], axis: number, k: number): number[][] {
  const out: number[][] = [];
  for (const poly of polys) {
    let lo = false, hi = false;
    for (const v of poly) {
      const d = coord(v, axis) - k;
      if (d < 0) lo = true;
      else if (d > 0) hi = true;
    }
    if (!lo || !hi) {
      out.push(poly);
      continue;
    }
    const below: number[] = [], above: number[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const da = coord(a, axis) - k, db = coord(b, axis) - k;
      if (da <= 0) below.push(a);
      if (da >= 0) above.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
        const c = cross(a, b, axis, k);
        below.push(c);
        above.push(c);
      }
    }
    if (below.length >= 3) out.push(below);
    if (above.length >= 3) out.push(above);
  }
  return out;
}

/** Splits a polygon at every whole-metre plane that crosses it, x planes first, then y, then z, each in rising order. */
function splitAtGrid(poly: number[]): number[][] {
  let polys = [poly];
  for (let axis = 0; axis < 3; axis++) {
    let lo = Infinity, hi = -Infinity;
    for (const v of poly) {
      const c = coord(v, axis);
      if (c < lo) lo = c;
      if (c > hi) hi = c;
    }
    for (let k = Math.floor(lo) + 1; k < hi; k++) polys = splitPolys(polys, axis, k);
  }
  return polys;
}

/** The points where edge (a, b) crosses whole-metre planes, from a to b, split in the same order as splitAtGrid. */
function edgePoints(a: number, b: number): number[] {
  let pts = [a, b];
  for (let axis = 0; axis < 3; axis++) {
    const lo = Math.min(coord(a, axis), coord(b, axis)), hi = Math.max(coord(a, axis), coord(b, axis));
    for (let k = Math.floor(lo) + 1; k < hi; k++) {
      const next: number[] = [pts[0]];
      for (let i = 0; i + 1 < pts.length; i++) {
        const p = pts[i], q = pts[i + 1], dp = coord(p, axis) - k, dq = coord(q, axis) - k;
        if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) next.push(cross(p, q, axis, k));
        next.push(q);
      }
      pts = next;
    }
  }
  return pts.slice(1, -1);
}

// ---------- looks ----------

/** Adds weight w of material m to the vertex whose list starts at v0, merging a material already listed. */
function addMat(v0: number, m: number, w: number): void {
  if (w <= 0) return;
  for (let i = v0; i < V_MAT.length; i++)
    if (V_MAT[i] === m) {
      V_WT[i] += w;
      return;
    }
  V_MAT.push(m);
  V_WT.push(w);
}

function closeVertex(v0: number): void {
  let total = 0;
  for (let i = v0; i < V_MAT.length; i++) total += V_WT[i];
  if (total > 0 && Math.abs(total - 1) > 1e-9) for (let i = v0; i < V_MAT.length; i++) V_WT[i] /= total;
  for (let i = v0; i < V_MAT.length; i++) {
    const m = V_MAT[i];
    if (TALLY[m] === 0 && SEEN.indexOf(m) < 0) SEEN.push(m);
    TALLY[m] += V_WT[i];
  }
  V_START.push(V_MAT.length);
}

/**
 * Look of a smooth-ground vertex at (x, y, z): the ground look, fading into the rock look below the cave depth (a
 * natural cave wall). Its cell's corners are found from the position, so split points get their look the same way.
 */
function smoothLook(inp: MeshInput, x: number, y: number, z: number): void {
  const { samples, ground } = inp;
  const corner = CORNER, cw = CW, gs = GS, amount = AMOUNT;
  const fx = x - inp.cx * CH - 0.5 + MG, fy = y - inp.cy * CH - 0.5 + MG, fz = z - inp.cz * CH - 0.5 + MG;
  const a = Math.max(0, Math.min(M - 1, Math.floor(fx))), b = Math.max(0, Math.min(M - 1, Math.floor(fy))), c = Math.max(0, Math.min(M - 1, Math.floor(fz)));
  const ox = Math.max(0, Math.min(1, fx - a)), oy = Math.max(0, Math.min(1, fy - b)), oz = Math.max(0, Math.min(1, fz - c));
  for (let k = 0; k < 8; k++) {
    corner[k] = (c + ((k >> 2) & 1)) * NN + (b + ((k >> 1) & 1)) * R + a + (k & 1);
    cw[k] = (k & 1 ? ox : 1 - ox) * ((k >> 1) & 1 ? oy : 1 - oy) * ((k >> 2) & 1 ? oz : 1 - oz);
  }
  const cave = Math.max(0, Math.min(1, ground.height(x, z) - y - T.voxel.caveDepth));
  const v0 = V_MAT.length;
  if (cave < 1) {
    ground.at(x, z, gs);
    for (let i = 0; i < gs.mats.length; i++) addMat(v0, gs.mats[i], gs.weights[i] * (1 - cave));
    UN.push(gs.under[0], gs.under[1], gs.under[2], gs.under[3] * (1 - cave));
  } else UN.push(0, 0, 0, 0);
  if (cave > 0) {
    if (ground.rock && ground.rock(x, y, z, gs)) {
      for (let i = 0; i < gs.mats.length; i++) addMat(v0, gs.mats[i], gs.weights[i] * cave);
    } else {
      let sum = 0;
      for (let k = 0; k < 8; k++) if (samples.material[corner[k]]) sum += cw[k];
      for (let k = 0; k < 8; k++) {
        const m = samples.material[corner[k]];
        if (m && sum > 0) addMat(v0, m, (cw[k] / sum) * cave);
      }
      if (sum <= 0) addMat(v0, REGOLITH, cave);
    }
  }
  closeVertex(v0);
  CUT.push(0, cave, 0, 0);
  let density = 0, bestSlot = 0, bestAmount = 0;
  if (cave > 0) {
    amount.fill(0);
    for (let k = 0; k < 8; k++) {
      const ore = samples.ore[corner[k]];
      if (!ore || !samples.material[corner[k]]) continue;
      const d = ((gradeOf(ore) / 15) * (samples.share[corner[k]] / 255)) / 8;
      if (d <= 0) continue;
      density += d;
      const slot = slotIn(ore), t = amount[slot] + d;
      amount[slot] = t;
      if (t > bestAmount) {
        bestAmount = t;
        bestSlot = slot;
      }
    }
  }
  const col = density > 0 ? inp.glint[bestSlot - 1] : undefined;
  GL.push(col ? col[0] : density > 0 ? 1 : 0, col ? col[1] : density > 0 ? 1 : 0, col ? col[2] : density > 0 ? 1 : 0, density * cave);
}

/** Look of a cut or placed face vertex: the block's own material, its ore glints, no dust. */
function faceLook(inp: MeshInput, material: number, ore: number, share: number): void {
  const v0 = V_MAT.length;
  addMat(v0, material, 1);
  closeVertex(v0);
  UN.push(0, 0, 0, 0);
  CUT.push(1, 0, 0, 0);
  const density = ore ? (gradeOf(ore) / 15) * (share / 255) : 0;
  const col = density > 0 ? inp.glint[slotIn(ore) - 1] : undefined;
  GL.push(col ? col[0] : density > 0 ? 1 : 0, col ? col[1] : density > 0 ? 1 : 0, col ? col[2] : density > 0 ? 1 : 0, density);
}

// ---------- faces ----------

/** One directed edge of a kept smooth piece lying on a face whose far block is broken or placed. */
interface FaceEdges {
  axis: number;
  /** The face's plane coordinate on `axis`. */
  k: number;
  /** Block coordinates of the face square on the two other axes ((axis + 1) % 3 and (axis + 2) % 3). */
  j: number;
  l: number;
  /** Piece edges, as [from, to] point ids, in the pieces' winding. */
  edges: number[];
}

const FACES = new Map<number, FaceEdges>();
/** Point ids on each 1 m block edge line, by line key (free axis, the two fixed coordinates, the line's start). */
const LINES = new Map<number, number[]>();
/** Points inserted into a face edge (keyed by its two ids, low first) so the rim follows the natural surface. */
const REFINED = new Map<number, number[]>();

const faceKey = (axis: number, k: number, j: number, l: number) => intKey(k, j, l, axis);
/** Key of edge (a, b), either way round. */
const edgeKey = (a: number, b: number) => (a < b ? a * 1048576 + b : b * 1048576 + a);
const lineKey = (free: number, a: number, b: number, start: number) => intKey(a, b, start, free);

function notePoint(id: number): void {
  const c = [PX[id], PY[id], PZ[id]];
  const whole = [Number.isInteger(c[0]), Number.isInteger(c[1]), Number.isInteger(c[2])];
  if (whole[0] && whole[1] && whole[2]) return;
  for (let free = 0; free < 3; free++) {
    const a = (free + 1) % 3, b = (free + 2) % 3;
    if (whole[a] && whole[b] && !whole[free]) {
      const key = lineKey(free, c[a], c[b], Math.floor(c[free]));
      const list = LINES.get(key);
      if (!list) LINES.set(key, [id]);
      else if (list.indexOf(id) < 0) list.push(id);
    }
  }
}

/** Natural solidity at a world point from the chunk's samples, trilinear as the mesh sees it. */
function fieldAt(inp: MeshInput, x: number, y: number, z: number): number {
  const nat = inp.samples.natural;
  const fx = x - inp.cx * CH - 0.5 + MG, fy = y - inp.cy * CH - 0.5 + MG, fz = z - inp.cz * CH - 0.5 + MG;
  const a = Math.max(0, Math.min(M - 1, Math.floor(fx))), b = Math.max(0, Math.min(M - 1, Math.floor(fy))), c = Math.max(0, Math.min(M - 1, Math.floor(fz)));
  const ox = Math.max(0, Math.min(1, fx - a)), oy = Math.max(0, Math.min(1, fy - b)), oz = Math.max(0, Math.min(1, fz - c));
  let s = 0;
  for (let k = 0; k < 8; k++) {
    const w = (k & 1 ? ox : 1 - ox) * ((k >> 1) & 1 ? oy : 1 - oy) * ((k >> 2) & 1 ? oz : 1 - oz);
    if (w) s += w * nat[(c + ((k >> 2) & 1)) * NN + (b + ((k >> 1) & 1)) * R + a + (k & 1)];
  }
  return s;
}

/**
 * Splits a rim edge longer than TUNING.blockDig.faceStep into equal steps and moves each new point, within the face
 * plane and the face square, to where the natural solidity crosses zero (if it does within half a step), so the rim
 * follows the ground's curve between the mesh's own points. Both the smooth piece and the cut face use the points.
 */
function refine(inp: MeshInput, f: FaceEdges, a: number, b: number): number[] {
  const key = edgeKey(a, b);
  const known = REFINED.get(key);
  if (known) return a < b ? known : [...known].reverse();
  const [p, q] = a < b ? [a, b] : [b, a];
  const step = T.blockDig.faceStep, len = Math.hypot(PX[q] - PX[p], PY[q] - PY[p], PZ[q] - PZ[p]);
  const out: number[] = [];
  const n = Math.ceil(len / step - 1e-9);
  if (n > 1) {
    const u = (f.axis + 1) % 3, v = (f.axis + 2) % 3;
    // In-plane direction across the edge.
    const du = coord(q, u) - coord(p, u), dv = coord(q, v) - coord(p, v), dl = Math.hypot(du, dv) || 1;
    const wu = -dv / dl, wv = du / dl, h = step / 2;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const base = [PX[p] + (PX[q] - PX[p]) * t, PY[p] + (PY[q] - PY[p]) * t, PZ[p] + (PZ[q] - PZ[p]) * t];
      const at = (s: number) => {
        const pt = [...base];
        pt[u] = Math.max(f.j, Math.min(f.j + 1, base[u] + wu * s));
        pt[v] = Math.max(f.l, Math.min(f.l + 1, base[v] + wv * s));
        return pt;
      };
      const val = (s: number) => {
        const pt = at(s);
        return fieldAt(inp, pt[0], pt[1], pt[2]);
      };
      let lo = -h, hi = h, flo = val(lo);
      let s = 0;
      if (flo > 0 !== val(hi) > 0) {
        for (let it = 0; it < 8; it++) {
          const mid = (lo + hi) / 2, fm = val(mid);
          if (fm > 0 === flo > 0) {
            lo = mid;
            flo = fm;
          } else hi = mid;
        }
        s = (lo + hi) / 2;
      }
      const pt = at(s);
      out.push(addBetween(pt[0], pt[1], pt[2], p, q, t));
    }
  }
  REFINED.set(key, out);
  return a < b ? out : [...out].reverse();
}

/** Twice the signed area of 2D triangle (a, b, c). */
const area2 = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);

interface Pt2 {
  id: number;
  x: number;
  y: number;
}

function signedArea(poly: Pt2[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    s += a.x * b.y - b.x * a.y;
  }
  return s / 2;
}

/** Ear clipping of a simple counter-clockwise polygon that may hold collinear points; no ear skips over a point. */
function earClip(poly: Pt2[], out: number[]): void {
  const v = poly.slice();
  const blocked = (a: Pt2, b: Pt2, c: Pt2) => {
    for (const p of v) {
      if (p === a || p === b || p === c || (p.x === a.x && p.y === a.y) || (p.x === b.x && p.y === b.y) || (p.x === c.x && p.y === c.y)) continue;
      if (area2(a.x, a.y, b.x, b.y, p.x, p.y) >= 0 && area2(b.x, b.y, c.x, c.y, p.x, p.y) >= 0 && area2(c.x, c.y, a.x, a.y, p.x, p.y) >= 0) return true;
    }
    return false;
  };
  while (v.length > 3) {
    let best = -1, bestArea = -Infinity;
    for (let i = 0; i < v.length; i++) {
      const a = v[(i + v.length - 1) % v.length], b = v[i], c = v[(i + 1) % v.length];
      const ar = area2(a.x, a.y, b.x, b.y, c.x, c.y);
      if (ar > 0 && !blocked(a, b, c)) {
        best = i;
        break;
      }
      // A collinear point is clipped as a flat triangle only when nothing better is left; that keeps its edges.
      if (ar === 0 && bestArea < 0 && !blocked(a, b, c)) [best, bestArea] = [i, 0];
    }
    if (best < 0) best = 0;
    const a = v[(best + v.length - 1) % v.length], b = v[best], c = v[(best + 1) % v.length];
    out.push(a.id, b.id, c.id);
    v.splice(best, 1);
  }
  if (v.length === 3) out.push(v[0].id, v[1].id, v[2].id);
}

/** Joins each hole (clockwise) into the outer polygon (counter-clockwise) by a doubled bridge edge. */
function bridge(outer: Pt2[], holes: Pt2[][]): Pt2[] {
  let poly = outer;
  for (const hole of [...holes].sort((p, q) => Math.max(...q.map((h) => h.x)) - Math.max(...p.map((h) => h.x)))) {
    let hi = 0;
    for (let i = 1; i < hole.length; i++) if (hole[i].x > hole[hi].x) hi = i;
    const h = hole[hi];
    const segs = (pts: Pt2[]) => pts.map((p, i) => [p, pts[(i + 1) % pts.length]] as const);
    const all = [...segs(poly), ...holes.flatMap(segs)];
    const crosses = (a: Pt2, b: Pt2) =>
      all.some(([c, d]) => {
        if (c === a || d === a || c === b || d === b) return false;
        const d1 = area2(a.x, a.y, b.x, b.y, c.x, c.y), d2 = area2(a.x, a.y, b.x, b.y, d.x, d.y);
        const d3 = area2(c.x, c.y, d.x, d.y, a.x, a.y), d4 = area2(c.x, c.y, d.x, d.y, b.x, b.y);
        return d1 * d2 < 0 && d3 * d4 < 0;
      });
    let oi = -1, od = Infinity;
    poly.forEach((o, i) => {
      const d = (o.x - h.x) ** 2 + (o.y - h.y) ** 2;
      if (d < od && !crosses(h, o)) [oi, od] = [i, d];
    });
    if (oi < 0) continue;
    const ring = [...hole.slice(hi), ...hole.slice(0, hi), h];
    poly = [...poly.slice(0, oi + 1), ...ring, poly[oi], ...poly.slice(oi + 1)];
  }
  return poly;
}

/**
 * Triangles of one face square: the part on the left of its chains (and of the square's edges between them), as point
 * ids in counter-clockwise order in the frame (U, V). `full` says whether the square counts as all inside when no
 * chain or loop crosses it.
 */
function faceTriangles(
  edges: number[], U: (id: number) => number, V: (id: number) => number, box: [number, number, number, number], boundary: number[], full: () => boolean,
): number[] {
  const [u0, v0, u1, v1] = box;
  const perim = (id: number): number => {
    const x = U(id), y = V(id);
    if (y === v0 && x >= u0 && x < u1) return x - u0;
    if (x === u1 && y >= v0 && y < v1) return 1 + (y - v0);
    if (y === v1 && x > u0 && x <= u1) return 2 + (u1 - x);
    if (x === u0 && y > v0 && y <= v1) return 3 + (v1 - y);
    return -1;
  };
  const pt = (id: number): Pt2 => ({ id, x: U(id), y: V(id) });
  const rim = boundary.map((id) => ({ id, t: perim(id) })).filter((b) => b.t >= 0).sort((a, b) => a.t - b.t);
  const next = new Map<number, number>();
  for (let i = 0; i < edges.length; i += 2) next.set(edges[i], edges[i + 1]);
  const used = new Set<number>();
  type Chain = { pts: number[]; t0: number; t1: number };
  const chains: Chain[] = [];
  for (let i = 0; i < edges.length; i += 2) {
    const s = edges[i];
    if (perim(s) < 0 || used.has(s)) continue;
    const pts = [s];
    let cur = s, ok = false;
    for (let n = 0; n < edges.length; n++) {
      used.add(cur);
      const nx = next.get(cur);
      if (nx === undefined) break;
      pts.push(nx);
      cur = nx;
      if (perim(nx) >= 0) {
        ok = true;
        break;
      }
    }
    if (ok) chains.push({ pts, t0: perim(s), t1: perim(cur) });
  }
  const loops: Pt2[][] = [];
  for (let i = 0; i < edges.length; i += 2) {
    const s = edges[i];
    if (used.has(s)) continue;
    const ids: number[] = [];
    let cur = s;
    for (let n = 0; n <= edges.length && !used.has(cur); n++) {
      used.add(cur);
      ids.push(cur);
      const nx = next.get(cur);
      if (nx === undefined) break;
      cur = nx;
    }
    if (cur === s && ids.length >= 3) loops.push(ids.map(pt));
  }
  const outers: Pt2[][] = [];
  const holes: Pt2[][] = [];
  for (const l of loops) (signedArea(l) > 0 ? outers : holes).push(l);
  if (chains.length) {
    const done = new Set<Chain>();
    for (const c0 of chains) {
      if (done.has(c0)) continue;
      const ids: number[] = [];
      let c = c0;
      for (let guard = 0; guard <= chains.length; guard++) {
        done.add(c);
        for (const id of c.pts) if (ids[ids.length - 1] !== id) ids.push(id);
        // Walk the square's edge counter-clockwise to the next chain that starts on it.
        let best: Chain | null = null, bd = Infinity;
        for (const o of chains) {
          if (done.has(o) && o !== c0) continue;
          const d = (o.t0 - c.t1 + 4) % 4;
          if (d < bd) [best, bd] = [o, d];
        }
        if (!best) break;
        const passed = rim.map((r) => ({ id: r.id, d: (r.t - c.t1 + 4) % 4 })).filter((r) => r.d > 0 && r.d < bd).sort((p, q) => p.d - q.d);
        for (const r of passed) if (ids[ids.length - 1] !== r.id) ids.push(r.id);
        if (best === c0) break;
        c = best;
      }
      if (ids[ids.length - 1] === ids[0]) ids.pop();
      if (ids.length >= 3) outers.push(ids.map(pt));
    }
  } else if (!holes.length && !outers.length) {
    // No rim crosses the square: all of it or none. A plain square is two triangles.
    if (!full()) return [];
    if (rim.length === 4) return [rim[0].id, rim[1].id, rim[2].id, rim[0].id, rim[2].id, rim[3].id];
    outers.push(rim.map((r) => pt(r.id)));
  } else if (holes.length) outers.push(rim.map((r) => pt(r.id)));
  const out: number[] = [];
  for (const o of outers) {
    const inside = holes.filter((h) => pointIn(h[0], o));
    earClip(inside.length ? bridge(o, inside) : o, out);
  }
  return out;
}

function pointIn(p: Pt2, poly: Pt2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Triangles as point ids, three per triangle, and whether this chunk owns each (ring triangles only shape faces). */
const TRIS: number[] = [], OWNED: number[] = [];
/** Output vertex of each pool point on the smooth surface; −1 until it is used. */
let OUT_OF = new Int32Array(0);
/** Per pool point: 1 when its block is within 2 blocks of a changed one. */
let POINT_NEAR = new Uint8Array(0);
let COUNT = 0;

/** Surface-nets points of every cell (local −MARGIN to CHUNK + MARGIN − 2), the ring included. */
function surfacePoints(nat: Float32Array, bx: number, by: number, bz: number): void {
  const sg = SIGN, vert = VERT, corner = CORNER, cs = CS;
  for (let c = 0; c < M; c++)
    for (let b = 0; b < M; b++)
      for (let a = 0; a < M; a++) {
        const base = (c * R + b) * R + a;
        // Most cells are all solid or all empty: skip them on the sign bytes before touching the floats.
        const s0 = sg[base];
        if (
          sg[base + 1] === s0 && sg[base + R] === s0 && sg[base + R + 1] === s0 &&
          sg[base + NN] === s0 && sg[base + NN + 1] === s0 && sg[base + NN + R] === s0 && sg[base + NN + R + 1] === s0
        )
          continue;
        let mask = 0;
        for (let k = 0; k < 8; k++) {
          const idx = base + (k & 1) + ((k >> 1) & 1) * R + ((k >> 2) & 1) * NN;
          corner[k] = idx;
          cs[k] = nat[idx];
          if (cs[k] > 0) mask |= 1 << k;
        }
        let ox = 0, oy = 0, oz = 0, n = 0;
        for (let e = 0; e < 12; e++) {
          const p = EDGE_P[e], q = EDGE_Q[e];
          if (((mask >> p) & 1) === ((mask >> q) & 1)) continue;
          const t = cs[p] / (cs[p] - cs[q]);
          ox += (p & 1) + ((q & 1) - (p & 1)) * t;
          oy += ((p >> 1) & 1) + (((q >> 1) & 1) - ((p >> 1) & 1)) * t;
          oz += ((p >> 2) & 1) + (((q >> 2) & 1) - ((p >> 2) & 1)) * t;
          n++;
        }
        // World position from integers first, so a neighbouring chunk computes the same bits.
        const x = bx + a - MG + 0.5 + ox / n, y = by + b - MG + 0.5 + oy / n, z = bz + c - MG + 0.5 + oz / n;
        const gx = cs[1] + cs[3] + cs[5] + cs[7] - cs[0] - cs[2] - cs[4] - cs[6];
        const gy = cs[2] + cs[3] + cs[6] + cs[7] - cs[0] - cs[1] - cs[4] - cs[5];
        const gz = cs[4] + cs[5] + cs[6] + cs[7] - cs[0] - cs[1] - cs[2] - cs[3];
        vert[(c * M + b) * M + a] = addRaw(x, y, z, -gx, -gy, -gz);
      }
}

/**
 * Two triangles per lattice edge whose ends differ in sign. Owned lattice edges start at local samples 0 to 31; with
 * `ring` the edges starting at −1 and 32 are added too, so faces on the chunk's edge see every piece that borders them.
 * The four cells round each edge are listed counter-clockwise seen from the edge's + end, so the quad faces + when the
 * start sample is solid: every triangle faces out of the rock.
 */
function lattice(ring: number): void {
  const sg = SIGN, vert = VERT, tris = TRIS, owned = OWNED;
  const lo = MG - ring, hi = MG + CH - 1 + ring;
  for (let c = lo; c <= hi; c++)
    for (let b = lo; b <= hi; b++)
      for (let a = lo; a <= hi; a++) {
        const i0 = (c * R + b) * R + a, s0 = sg[i0];
        const dx = sg[i0 + 1] !== s0, dy = sg[i0 + R] !== s0, dz = sg[i0 + NN] !== s0;
        if (!dx && !dy && !dz) continue;
        const own = a >= MG && b >= MG && c >= MG && a < MG + CH && b < MG + CH && c < MG + CH ? 1 : 0;
        for (let axis = 0; axis < 3; axis++) {
          if (!(axis === 0 ? dx : axis === 1 ? dy : dz)) continue;
          let q0: number, q1: number, q2: number, q3: number;
          if (axis === 0) {
            q0 = vert[((c - 1) * M + b - 1) * M + a]; q1 = vert[((c - 1) * M + b) * M + a]; q2 = vert[(c * M + b) * M + a]; q3 = vert[(c * M + b - 1) * M + a];
          } else if (axis === 1) {
            q0 = vert[((c - 1) * M + b) * M + a - 1]; q1 = vert[(c * M + b) * M + a - 1]; q2 = vert[(c * M + b) * M + a]; q3 = vert[((c - 1) * M + b) * M + a];
          } else {
            q0 = vert[(c * M + b - 1) * M + a - 1]; q1 = vert[(c * M + b - 1) * M + a]; q2 = vert[(c * M + b) * M + a]; q3 = vert[(c * M + b) * M + a - 1];
          }
          if (q0 < 0 || q1 < 0 || q2 < 0 || q3 < 0) continue;
          if (!s0) tris.push(q0, q2, q1, q0, q3, q2);
          else tris.push(q0, q1, q2, q0, q2, q3);
          owned.push(own, own);
        }
      }
}

/**
 * Blends the looks of output vertices `from` (weights `w`, summing to 1) into a new vertex's look: materials, tint,
 * cave amount and glint, as the triangle between them would have interpolated them.
 */
function blendLook(from: number[], w: number[]): void {
  const v0 = V_MAT.length;
  const un = [0, 0, 0, 0], cut = [0, 0, 0, 0], gl = [0, 0, 0, 0];
  for (let k = 0; k < from.length; k++) {
    const o = from[k], wk = w[k];
    for (let i = V_START[o]; i < V_START[o + 1]; i++) addMat(v0, V_MAT[i], V_WT[i] * wk);
    for (let c = 0; c < 4; c++) {
      un[c] += UN[o * 4 + c] * wk;
      cut[c] += CUT[o * 4 + c] * wk;
      gl[c] += GL[o * 4 + c] * wk;
    }
  }
  closeVertex(v0);
  UN.push(...un);
  CUT.push(...cut);
  GL.push(...gl);
}

/**
 * The output vertex of a smooth-surface point, made on first use: a surface-nets point takes the smooth look; a point
 * made on an edge blends its two points' looks.
 */
function smoothVertex(inp: MeshInput, id: number): number {
  if (id >= OUT_OF.length) {
    const grown = new Int32Array(id * 2).fill(-1);
    grown.set(OUT_OF);
    OUT_OF = grown;
  }
  let o = OUT_OF[id];
  if (o < 0) {
    if (PA[id] >= 0) {
      const a = smoothVertex(inp, PA[id]), b = smoothVertex(inp, PB[id]);
      blendLook([a, b], [1 - PT[id], PT[id]]);
    } else smoothLook(inp, PX[id], PY[id], PZ[id]);
    o = OUT_OF[id] = COUNT++;
    P.push(PX[id], PY[id], PZ[id]);
    NR.push(PN[id * 3], PN[id * 3 + 1], PN[id * 3 + 2]);
  }
  return o;
}

/**
 * A smooth polygon. A strictly convex one (a piece of a split triangle: no three points in a line) is fanned from its
 * first point; one with points inserted along its edges is fanned from a new centre point, so no point is skipped.
 */
function smoothPolygon(inp: MeshInput, poly: number[], convex: boolean): void {
  if (poly.length === 3 || convex) {
    const a = smoothVertex(inp, poly[0]);
    for (let i = 1; i + 1 < poly.length; i++) INDEX.push(a, smoothVertex(inp, poly[i]), smoothVertex(inp, poly[i + 1]));
    return;
  }
  let sx = 0, sy = 0, sz = 0, nx = 0, ny = 0, nz = 0;
  for (const v of poly) {
    sx += PX[v];
    sy += PY[v];
    sz += PZ[v];
    nx += PN[v * 3];
    ny += PN[v * 3 + 1];
    nz += PN[v * 3 + 2];
  }
  const k = poly.length, l = Math.hypot(nx, ny, nz) || 1;
  const outs = poly.map((v) => smoothVertex(inp, v));
  blendLook(outs, outs.map(() => 1 / k));
  const centre = COUNT++;
  P.push(sx / k, sy / k, sz / k);
  NR.push(nx / l, ny / l, nz / l);
  for (let i = 0; i < k; i++) INDEX.push(centre, outs[i], outs[(i + 1) % k]);
}

/** Marks every block within 2 blocks of a changed one, and each surface-nets point that lies in such a block. */
function markNear(changed: number[], bx: number, by: number, bz: number): void {
  const near = NEAR.fill(0);
  for (const i of changed) {
    const x = i % SB, y = Math.floor(i / SB) % SB, z = Math.floor(i / (SB * SB));
    for (let dz = Math.max(0, z - 2); dz <= Math.min(SB - 1, z + 2); dz++)
      for (let dy = Math.max(0, y - 2); dy <= Math.min(SB - 1, y + 2); dy++)
        for (let dx = Math.max(0, x - 2); dx <= Math.min(SB - 1, x + 2); dx++) near[(dz * SB + dy) * SB + dx] = 1;
  }
  const n = PX.length;
  if (POINT_NEAR.length < n) POINT_NEAR = new Uint8Array(n * 2);
  for (let id = 0; id < n; id++) {
    const lx = Math.floor(PX[id]) - bx, ly = Math.floor(PY[id]) - by, lz = Math.floor(PZ[id]) - bz;
    POINT_NEAR[id] = lx < -SM || ly < -SM || lz < -SM || lx >= CH + SM || ly >= CH + SM || lz >= CH + SM ? 0 : near[stateIndex(lx, ly, lz)];
  }
}

/**
 * The smooth surface where blocks changed. A triangle whose box reaches into a changed block is split at every
 * whole-metre plane that crosses it, and its pieces inside broken or placed blocks are dropped; kept pieces' edges on
 * the face of a changed block are gathered as that face's rim. Its neighbours take the split points of the edges they
 * share with it, so no crack opens between them. Only points near a changed block (within 2 blocks: a triangle spans
 * under 2 m on each axis) are checked. Owned polygons are emitted.
 */
function clipNear(inp: MeshInput, bx: number, by: number, bz: number): void {
  const st = inp.blocks.state;
  const stateAt = (wx: number, wy: number, wz: number) => {
    const lx = wx - bx, ly = wy - by, lz = wz - bz;
    if (lx < -SM || ly < -SM || lz < -SM || lx >= CH + SM || ly >= CH + SM || lz >= CH + SM) return UNTOUCHED;
    return st[stateIndex(lx, ly, lz)];
  };
  const tris = TRIS, near = POINT_NEAR, kept: number[][] = [];
  // Pass 1: the triangles to split, and their edges.
  const clip = new Uint8Array(tris.length / 3);
  const splitEdges = new Set<number>();
  for (let t = 0; t < tris.length; t += 3) {
    const t0 = tris[t], t1 = tris[t + 1], t2 = tris[t + 2];
    // A triangle that touches a changed block has all three points near one.
    if (!near[t0] || !near[t1] || !near[t2]) continue;
    // Every block the triangle's box reaches into or touches: a triangle lying against a changed block's face (ground
    // points sit on whole-metre x and z) is split too, so its edges on that face join the face's rim.
    const x0 = Math.ceil(Math.min(PX[t0], PX[t1], PX[t2])) - 1 - bx, x1 = Math.floor(Math.max(PX[t0], PX[t1], PX[t2])) - bx;
    const y0 = Math.ceil(Math.min(PY[t0], PY[t1], PY[t2])) - 1 - by, y1 = Math.floor(Math.max(PY[t0], PY[t1], PY[t2])) - by;
    const z0 = Math.ceil(Math.min(PZ[t0], PZ[t1], PZ[t2])) - 1 - bz, z1 = Math.floor(Math.max(PZ[t0], PZ[t1], PZ[t2])) - bz;
    let hit = false;
    if (x0 < -SM || y0 < -SM || z0 < -SM || x1 >= CH + SM || y1 >= CH + SM || z1 >= CH + SM) continue; // past the ring: never output
    for (let z = z0; z <= z1 && !hit; z++)
      for (let y = y0; y <= y1 && !hit; y++)
        for (let x = x0; x <= x1 && !hit; x++) if (st[((z + SM) * SB + (y + SM)) * SB + (x + SM)] !== UNTOUCHED) hit = true;
    if (!hit) continue;
    clip[t / 3] = 1;
    splitEdges.add(edgeKey(t0, t1)).add(edgeKey(t1, t2)).add(edgeKey(t2, t0));
  }
  // Pass 2: split triangles into pieces; neighbours take the split points on shared edges; the rest as they are.
  for (let t = 0; t < tris.length; t += 3) {
    const t0 = tris[t], t1 = tris[t + 1], t2 = tris[t + 2];
    const own = OWNED[t / 3] === 1;
    if (!clip[t / 3]) {
      if (!own) continue;
      // Only an edge with both ends near can belong to a split triangle.
      const n0 = near[t0] === 1, n1 = near[t1] === 1, n2 = near[t2] === 1;
      const s01 = n0 && n1 && splitEdges.has(edgeKey(t0, t1)), s12 = n1 && n2 && splitEdges.has(edgeKey(t1, t2)), s20 = n2 && n0 && splitEdges.has(edgeKey(t2, t0));
      if (!s01 && !s12 && !s20) {
        INDEX.push(smoothVertex(inp, t0), smoothVertex(inp, t1), smoothVertex(inp, t2));
        continue;
      }
      const poly = [t0];
      if (s01) poly.push(...edgePoints(t0, t1));
      poly.push(t1);
      if (s12) poly.push(...edgePoints(t1, t2));
      poly.push(t2);
      if (s20) poly.push(...edgePoints(t2, t0));
      smoothPolygon(inp, poly, poly.length === 3);
      continue;
    }
    for (const piece of splitAtGrid([t0, t1, t2])) {
      let sx = 0, sy = 0, sz = 0;
      for (const v of piece) {
        sx += PX[v];
        sy += PY[v];
        sz += PZ[v];
      }
      const ix = Math.floor(sx / piece.length), iy = Math.floor(sy / piece.length), iz = Math.floor(sz / piece.length);
      if (stateAt(ix, iy, iz) !== UNTOUCHED) continue;
      for (let i = 0; i < piece.length; i++) {
        const a = piece[i], b = piece[(i + 1) % piece.length];
        notePoint(a);
        for (let axis = 0; axis < 3; axis++) {
          const ca = coord(a, axis), lo = axis === 0 ? ix : axis === 1 ? iy : iz;
          if (ca !== coord(b, axis) || (ca !== lo && ca !== lo + 1)) continue;
          const step = ca === lo ? -1 : 1;
          if (stateAt(ix + (axis === 0 ? step : 0), iy + (axis === 1 ? step : 0), iz + (axis === 2 ? step : 0)) === UNTOUCHED) continue;
          // The face square's block coordinates on the two other axes, (axis + 1) % 3 and (axis + 2) % 3.
          const j = axis === 0 ? iy : axis === 1 ? iz : ix, l = axis === 0 ? iz : axis === 1 ? ix : iy;
          const key = faceKey(axis, ca, j, l);
          let f = FACES.get(key);
          if (!f) FACES.set(key, (f = { axis, k: ca, j, l, edges: [] }));
          f.edges.push(a, b);
        }
      }
      if (own) kept.push(piece);
    }
  }
  // Rim edges longer than faceStep get points on the natural surface, in the pieces and the faces alike.
  for (const f of FACES.values()) {
    const out: number[] = [];
    for (let i = 0; i < f.edges.length; i += 2) {
      const a = f.edges[i], b = f.edges[i + 1];
      let prev = a;
      for (const p of refine(inp, f, a, b)) {
        out.push(prev, p);
        prev = p;
      }
      out.push(prev, b);
    }
    f.edges = out;
  }
  for (const piece of kept) {
    const poly: number[] = [];
    let convex = true;
    for (let i = 0; i < piece.length; i++) {
      const a = piece[i], b = piece[(i + 1) % piece.length];
      poly.push(a);
      const extra = REFINED.size ? REFINED.get(edgeKey(a, b)) : undefined;
      if (extra?.length) {
        poly.push(...(a < b ? extra : [...extra].reverse()));
        convex = false;
      }
    }
    smoothPolygon(inp, poly, convex);
  }
}

/** Faces owned by this chunk, each once: those whose + side block is one of the chunk's own. */
function emitFaces(inp: MeshInput, changed: number[], bx: number, by: number, bz: number): void {
  const seen = new Set<number>();
  for (const i of changed) {
    const l3 = [(i % SB) - SM, (Math.floor(i / SB) % SB) - SM, Math.floor(i / (SB * SB)) - SM];
    if (l3[0] < -1 || l3[1] < -1 || l3[2] < -1 || l3[0] >= CH || l3[1] >= CH || l3[2] >= CH) continue;
    for (let axis = 0; axis < 3; axis++)
      for (let side = 0; side <= 1; side++) {
        const plus = [l3[0], l3[1], l3[2]];
        plus[axis] += side;
        if (plus[0] < 0 || plus[1] < 0 || plus[2] < 0 || plus[0] >= CH || plus[1] >= CH || plus[2] >= CH) continue;
        const key = stateIndex(plus[0], plus[1], plus[2]) * 3 + axis;
        if (seen.has(key)) continue;
        seen.add(key);
        emitFace(inp, axis, plus, bx, by, bz);
      }
  }
}

/**
 * Surface nets over a chunk's natural samples, with the block states laid over it (block-digging design, section 7):
 * smooth triangles clipped against broken and placed cubes, cut faces where a broken block meets natural ground, and
 * the faces of placed blocks. Null when the chunk draws nothing.
 */
export function meshChunk(inp: MeshInput): MeshData | null {
  const { samples, blocks, ground } = inp;
  const nat = samples.natural, sg = SIGN, st = blocks.state;
  let pos = false, neg = false;
  for (let i = 0; i < TOTAL; i++) {
    if (nat[i] > 0) {
      sg[i] = 1;
      pos = true;
    } else {
      sg[i] = 0;
      neg = true;
    }
  }
  const surface = pos && neg;
  if (!surface && !blocks.any) return null;

  VERT.fill(-1);
  P.length = NR.length = CUT.length = GL.length = UN.length = INDEX.length = 0;
  V_MAT.length = V_WT.length = SEEN.length = 0;
  V_START.length = 1;
  V_START[0] = 0;
  TALLY.fill(0);
  PX.length = PY.length = PZ.length = PN.length = PA.length = PB.length = PT.length = 0;
  TRIS.length = OWNED.length = 0;
  CORNERS.clear();
  SPLITS.clear();
  FACES.clear();
  LINES.clear();
  REFINED.clear();
  COUNT = 0;
  const bx = inp.cx * CH, by = inp.cy * CH, bz = inp.cz * CH;
  if (surface) {
    surfacePoints(nat, bx, by, bz);
    lattice(blocks.any ? 1 : 0);
  }
  // Split points join the pool as they are made; smoothVertex grows OUT_OF to hold them.
  if (OUT_OF.length < PX.length * 2) OUT_OF = new Int32Array(PX.length * 2);
  OUT_OF.fill(-1);
  if (!blocks.any) {
    const tris = TRIS;
    for (let t = 0; t < tris.length; t += 3) INDEX.push(smoothVertex(inp, tris[t]), smoothVertex(inp, tris[t + 1]), smoothVertex(inp, tris[t + 2]));
  } else {
    const changed = changedIn(st);
    markNear(changed, bx, by, bz);
    clipNear(inp, bx, by, bz);
    emitFaces(inp, changed, bx, by, bz);
  }
  if (INDEX.length === 0) return null;

  // Slots: the eight most used materials; the rest borrow the slot of the nearest colour.
  const slots = SEEN.slice().sort((p, q) => TALLY[q] - TALLY[p] || p - q).slice(0, SLOTS);
  const slotOf = SLOT_OF.fill(-1);
  slots.forEach((m, i) => (slotOf[m] = i));
  const slotFor = (m: number): number => {
    const known = slotOf[m];
    if (known >= 0) return known;
    const c = ground.colour(m);
    let best = Infinity, slot = 0;
    slots.forEach((sm, i) => {
      const o = ground.colour(sm), d = (o[0] - c[0]) ** 2 + (o[1] - c[1]) ** 2 + (o[2] - c[2]) ** 2;
      if (d < best) [best, slot] = [d, i];
    });
    slotOf[m] = slot;
    return slot;
  };
  const count = COUNT;
  const weights0 = new Float32Array(count * 4), weights1 = new Float32Array(count * 4);
  for (let v = 0; v < count; v++)
    for (let i = V_START[v]; i < V_START[v + 1]; i++) {
      const slot = slotFor(V_MAT[i]);
      (slot < 4 ? weights0 : weights1)[v * 4 + (slot % 4)] += V_WT[i];
    }
  return {
    positions: Float32Array.from(P), normals: Float32Array.from(NR), index: Uint32Array.from(INDEX),
    weights0, weights1, under: Float32Array.from(UN), cut: Float32Array.from(CUT), glint: Float32Array.from(GL), slots,
  };
}

/** The material, ore byte and ore share (0 to 255) of local block (lx, ly, lz), named as blockInfo names it. */
function blockLook(inp: MeshInput, lx: number, ly: number, lz: number): [number, number, number] {
  const s = inp.samples;
  const idx = (i: number) => sampleIndex(lx + (i % 3) - 1, ly + (Math.floor(i / 3) % 3) - 1, lz + Math.floor(i / 9) - 1);
  const k = namingSample((i) => s.natural[idx(i)], (i) => s.material[idx(i)]);
  if (k < 0) return [s.material[idx(13)] || REGOLITH, 0, 0];
  const i = idx(k);
  return [s.material[i], s.ore[i], s.share[i]];
}

/**
 * One face square of this chunk, between local blocks `plus` and the one below it on `axis`: a cut face (a broken
 * block against natural ground, the ground's part of the square), or a placed block's face (against air, a broken
 * block, or the air part of natural ground). Faces lie exactly on the 1 m grid; their rims are the smooth pieces' edges.
 */
function emitFace(
  inp: MeshInput, axis: number, plus: number[], bx: number, by: number, bz: number,
): void {
  const st = inp.blocks.state;
  const minus = [...plus];
  minus[axis] -= 1;
  const sPlus = st[stateIndex(plus[0], plus[1], plus[2])], sMinus = st[stateIndex(minus[0], minus[1], minus[2])];
  const u = (axis + 1) % 3, v = (axis + 2) % 3;
  const base = [bx, by, bz];
  const k = base[axis] + plus[axis], j = base[u] + plus[u], l = base[v] + plus[v];
  let material: number, ore = 0, share = 0, normalSign: number, region: 'ground' | 'air' | 'full';
  let natural: number[] | null = null;
  if (sPlus && sMinus) {
    // Two changed blocks: only a placed block against a broken one shows a face, drawn by the placed block.
    const placedPlus = sPlus >= PLACED, placedMinus = sMinus >= PLACED;
    if (placedPlus === placedMinus) return;
    material = (placedPlus ? sPlus : sMinus) - PLACED;
    normalSign = placedPlus ? -1 : 1;
    region = 'full';
  } else {
    const changedPlus = sPlus !== UNTOUCHED;
    const changed = changedPlus ? sPlus : sMinus;
    natural = changedPlus ? minus : plus;
    if (changed >= PLACED) {
      material = changed - PLACED;
      normalSign = changedPlus ? -1 : 1;
      region = 'air';
    } else {
      [material, ore, share] = blockLook(inp, natural[0], natural[1], natural[2]);
      normalSign = changedPlus ? 1 : -1;
      region = 'ground';
    }
  }
  // Points of the square's corners and the smooth surface's crossings of its four edges.
  const corner = (du: number, dv: number) => {
    const c = [0, 0, 0];
    c[axis] = k;
    c[u] = j + du;
    c[v] = l + dv;
    return addCorner(c[0], c[1], c[2]);
  };
  const boundary = [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)];
  for (const [free, fixedFree, fixedOther, start] of [
    [u, v, l, j], [u, v, l + 1, j], [v, u, j, l], [v, u, j + 1, l],
  ] as const) {
    // A line is keyed by its free axis f and the coordinates on (f + 1) % 3 and (f + 2) % 3.
    const fa = (free + 1) % 3, fb = (free + 2) % 3;
    const c = [0, 0, 0];
    c[axis] = k;
    c[fixedFree] = fixedOther;
    const list = LINES.get(lineKey(free, c[fa], c[fb], start));
    if (list) boundary.push(...list);
  }
  // The frame (U, V) has the region on the left of the rim: the natural block's side decides the mirror.
  const naturalPlus = natural !== null && natural[axis] === plus[axis];
  const flip = naturalPlus;
  const U = (id: number) => coord(id, u);
  const Vf = (id: number) => (flip ? -coord(id, v) : coord(id, v));
  const box: [number, number, number, number] = flip ? [j, -l - 1, j + 1, -l] : [j, l, j + 1, l + 1];
  const f = FACES.get(faceKey(axis, k, j, l));
  let edges: number[] = [];
  if (f && region !== 'full') {
    // Rim edges with the ground on their left: the pieces' edges reversed. The air part uses them as they are.
    edges = f.edges.slice();
    if (region === 'ground') for (let i = 0; i < edges.length; i += 2) [edges[i], edges[i + 1]] = [edges[i + 1], edges[i]];
  }
  const nat = inp.samples.natural;
  const groundAtCentre = () => {
    const pi = sampleIndex(plus[0], plus[1], plus[2]), mi = sampleIndex(minus[0], minus[1], minus[2]);
    return (nat[pi] + nat[mi]) / 2 > 0;
  };
  const full = region === 'full' ? () => true : region === 'ground' ? groundAtCentre : () => !groundAtCentre();
  const tris = faceTriangles(edges, U, Vf, box, boundary, full);
  if (!tris.length) return;
  // Counter-clockwise in the frame is +axis unmirrored; turn the triangles to face along normalSign.
  const reverse = (flip ? -1 : 1) !== normalSign;
  const n = [0, 0, 0];
  n[axis] = normalSign;
  const local = new Map<number, number>();
  const out = (id: number) => {
    let o = local.get(id);
    if (o === undefined) {
      o = COUNT++;
      local.set(id, o);
      P.push(PX[id], PY[id], PZ[id]);
      NR.push(n[0], n[1], n[2]);
      faceLook(inp, material, ore, share);
    }
    return o;
  };
  for (let i = 0; i < tris.length; i += 3) {
    const a = out(tris[i]), b = out(tris[i + 1]), c = out(tris[i + 2]);
    if (reverse) INDEX.push(a, c, b);
    else INDEX.push(a, b, c);
  }
}
```

- [ ] **Step 5: Block grids through the builder, the worker and the client**

In `src/voxel/builder.ts`, replace:

```ts
import { ChunkStreamer } from './chunks';
import { parseChunkKey, type DigGrids } from './digGrid';
import { isOpen, rotated, type CellLookup } from './detail';
import { digInput, meshChunk, type GroundLook, type GroundSample, type MeshData } from './mesher';
import { CHUNK, CellBlock, fillChunkSamples, newChunkSamples, type ChunkSamples } from './solidity';

```

with:

```ts
import { ChunkStreamer } from './chunks';
import { parseChunkKey, type BlockGrids } from './blocks';
import { isOpen, rotated, type CellLookup } from './detail';
import { blockInput, meshChunk, type GroundLook, type GroundSample, type MeshData } from './mesher';
import { CHUNK, CellBlock, MARGIN, fillChunkSamples, newChunkSamples, type ChunkSamples } from './solidity';

```

In `src/voxel/builder.ts`, replace:

```ts
/**
 * Metres past a chunk that its samples and ground look read: the cell blend's reach with the margin sample (the same
 * pad as CellBlock.forChunk), then the ground look's material warp and one height node for its blur.
 */
const tilePad = (grid: VolumeGrid): number => Math.ceil(T.voxel.blendReach * grid.cell) + 1 + MATERIAL_WARP + T.planet.spacing;

```

with:

```ts
/**
 * Metres past a chunk that its samples and ground look read: the cell blend's reach with the margin samples (the same
 * pad as CellBlock.forChunk), then the ground look's material warp and one height node for its blur.
 */
const tilePad = (grid: VolumeGrid): number => Math.ceil(T.voxel.blendReach * grid.cell) + MARGIN + MATERIAL_WARP + T.planet.spacing;

```

In `src/voxel/builder.ts`, replace:

```ts

  constructor(private readonly world: VoxelWorld, private readonly digs: DigGrids) {
    this.streamer = new ChunkStreamer(world.heights, world.volume.grid.yBottom);
```

with:

```ts

  constructor(private readonly world: VoxelWorld, private readonly blocks: BlockGrids) {
    this.streamer = new ChunkStreamer(world.heights, world.volume.grid.yBottom);
```

In `src/voxel/builder.ts`, replace:

```ts
   * Meshes the chunk now; undefined when a tile it needs is not loaded. That is checked even when its samples are
   * cached, as a carve can bring undug ground into view whose look reads those tiles.
   */
```

with:

```ts
   * Meshes the chunk now; undefined when a tile it needs is not loaded. That is checked even when its samples are
   * cached, as a broken block can bring untouched ground into view whose look reads those tiles.
   */
```

In `src/voxel/builder.ts`, replace:

```ts
    for (const t of tilesForChunk(v.grid, cx, cy, cz)) if (!v.isLoaded(t)) return undefined;
    const dug = digInput(this.digs, cx, cy, cz);
    let samples = this.cache.get(key);
```

with:

```ts
    for (const t of tilesForChunk(v.grid, cx, cy, cz)) if (!v.isLoaded(t)) return undefined;
    const changed = blockInput(this.blocks, cx, cy, cz);
    let samples = this.cache.get(key);
```

In `src/voxel/builder.ts`, replace:

```ts
      if (!block) return undefined;
      if (kind === 'under' && !dug.any && !block.hasOpen()) return { key, mesh: null, ms: 0 };
      samples = newChunkSamples();
```

with:

```ts
      if (!block) return undefined;
      if (kind === 'under' && !changed.any && !block.hasOpen()) return { key, mesh: null, ms: 0 };
      samples = newChunkSamples();
```

In `src/voxel/builder.ts`, replace:

```ts
    const t0 = performance.now();
    const mesh = meshChunk({ cx, cy, cz, samples, digs: dug, ground: this.ground, glint: this.world.glint });
    return { key, mesh, ms: performance.now() - t0 };
```

with:

```ts
    const t0 = performance.now();
    const mesh = meshChunk({ cx, cy, cz, samples, blocks: changed, ground: this.ground, glint: this.world.glint });
    return { key, mesh, ms: performance.now() - t0 };
```

In `src/voxel/builder.ts`, replace:

```ts
    return this.cache.size;
  }
}

```

with:

```ts
    return this.cache.size;
  }
}
```

In `src/voxel/workerCore.ts`, replace:

```ts
import { BuildQueue } from './buildQueue';
import { DigGrids } from './digGrid';
import type { MeshData } from './mesher';
```

with:

```ts
import { BuildQueue } from './buildQueue';
import { BlockGrids } from './blocks';
import type { MeshData } from './mesher';
```

In `src/voxel/workerCore.ts`, replace:

```ts
  key: string;
  /** Absent when the chunk's dig grid was removed. */
  removal?: Uint8Array;
  tool?: Uint8Array;
}
```

with:

```ts
  key: string;
  /** The chunk's block states; absent when its grid was removed (all untouched again). */
  state?: Uint8Array;
}
```

In `src/voxel/workerCore.ts`, replace:

```ts
/**
 * The worker's message handling, apart from the worker scope so it runs in tests: it keeps its own planet and dig
 * grids, and builds one queued chunk at a time. A dropped job is forgotten silently; the client settles its requests.
 */
export class WorkerCore {
  private readonly digs = new DigGrids();
  private builder: ChunkBuilder | null = null;
```

with:

```ts
/**
 * The worker's message handling, apart from the worker scope so it runs in tests: it keeps its own planet and block
 * grids, and builds one queued chunk at a time. A dropped job is forgotten silently; the client settles its requests.
 */
export class WorkerCore {
  private readonly blocks = new BlockGrids();
  private builder: ChunkBuilder | null = null;
```

In `src/voxel/workerCore.ts`, replace:

```ts
          (world) => {
            this.builder = new ChunkBuilder(world, this.digs);
            this.post({ type: 'ready' });
```

with:

```ts
          (world) => {
            this.builder = new ChunkBuilder(world, this.blocks);
            this.post({ type: 'ready' });
```

In `src/voxel/workerCore.ts`, replace:

```ts
        for (const g of msg.grids) {
          if (g.removal && g.tool) this.digs.put(g.key, { removal: g.removal, tool: g.tool });
          else this.digs.delete(g.key);
        }
```

with:

```ts
        for (const g of msg.grids) {
          if (g.state) this.blocks.put(g.key, g.state);
          else this.blocks.delete(g.key);
        }
```

In `src/voxel/workerCore.ts`, replace:

```ts
  }
}

```

with:

```ts
  }
}
```

In `src/voxel/client.ts`, replace:

```ts
import { BuildQueue } from './buildQueue';
import type { DigGrids } from './digGrid';
import type { FromWorker, GridEntry, ToWorker } from './workerCore';
```

with:

```ts
import { BuildQueue } from './buildQueue';
import type { BlockGrids } from './blocks';
import type { FromWorker, GridEntry, ToWorker } from './workerCore';
```

In `src/voxel/client.ts`, replace:

```ts
  world: VoxelWorld;
  digs: DigGrids;
  createWorker?: () => WorkerLike | null;
```

with:

```ts
  world: VoxelWorld;
  blocks: BlockGrids;
  createWorker?: () => WorkerLike | null;
```

In `src/voxel/client.ts`, replace:

```ts
    w.postMessage({ type: 'init', bytes }, [bytes.buffer]);
    this.sendGrids(o.digs.keys());
    this.timer = setInterval(() => this.watch(), Math.min(T.voxel.watchMs, this.timeoutMs / 2, this.initTimeoutMs / 2));
```

with:

```ts
    w.postMessage({ type: 'init', bytes }, [bytes.buffer]);
    this.sendGrids(o.blocks.keys());
    this.timer = setInterval(() => this.watch(), Math.min(T.voxel.watchMs, this.timeoutMs / 2, this.initTimeoutMs / 2));
```

In `src/voxel/client.ts`, replace:

```ts

  /** Copies the named dig grids (or their removal) to the worker; the fallback reads the shared grids directly. */
  sendGrids(keys: Iterable<string>): void {
```

with:

```ts

  /** Copies the named block grids (or their removal) to the worker; the fallback reads the shared grids directly. */
  sendGrids(keys: Iterable<string>): void {
```

In `src/voxel/client.ts`, replace:

```ts
    for (const key of keys) {
      const c = this.o.digs.chunk(key);
      if (!c) {
        grids.push({ key });
        continue;
      }
      const removal = c.removal.slice(), tool = c.tool.slice();
      grids.push({ key, removal, tool });
      move.push(removal.buffer, tool.buffer);
    }
```

with:

```ts
    for (const key of keys) {
      const g = this.o.blocks.chunk(key);
      if (!g) {
        grids.push({ key });
        continue;
      }
      const state = g.slice();
      grids.push({ key, state });
      move.push(state.buffer);
    }
```

In `src/voxel/client.ts`, replace:

```ts
      }
      this.fallback ??= new ChunkBuilder(this.o.world, this.o.digs);
      this.current = job;
```

with:

```ts
      }
      this.fallback ??= new ChunkBuilder(this.o.world, this.o.blocks);
      this.current = job;
```

In `src/voxel/client.ts`, replace:

```ts
    }, 0);
  }
}

```

with:

```ts
    }, 0);
  }
}
```

In `src/data/tuning.ts`, delete the line:

```ts
    freshDrop: 0.5,      // solidity units digging must lower a vertex by (interpolated between its corners) for fully fresh cut rock
```

- [ ] **Step 6: Update the solidity, builder, worker and client tests**

In `tests/voxel/solidity.test.ts`, replace:

```ts
import { AIR, FLAG_FRACTURED, GRANITE, VOID } from '../../src/geology/materials';
import { tileOf } from '../../src/geology/volume';
import { blendCells, isOpen, oreShare, type CellLookup } from '../../src/voxel/detail';
import {
  CHUNK, CellBlock, N, SolidityField, fillChunkSamples, naturalSample, newChunkSamples, newSample, raycastSolid, sampleIndex,
} from '../../src/voxel/solidity';
```

with:

```ts
import { AIR, FLAG_FRACTURED, GRANITE, VOID } from '../../src/geology/materials';
import { BROKEN, BlockGrids, placedState } from '../../src/voxel/blocks';
import { tileOf } from '../../src/geology/volume';
import { blendCells, isOpen, oreShare, type CellLookup } from '../../src/voxel/detail';
import {
  CHUNK, CellBlock, MARGIN, N, SolidityField, fillChunkSamples, naturalSample, newChunkSamples, newSample, raycastSolid, sampleIndex,
} from '../../src/voxel/solidity';
```

In `tests/voxel/solidity.test.ts`, replace:

```ts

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
```

with:

```ts

  it('is solid in placed blocks, open in broken ones, and natural elsewhere, interpolated as the mesh does', () => {
    const blocks = new BlockGrids();
    blocks.set(30, 40, 30, BROKEN);
    blocks.set(30, 70, 30, placedState(GRANITE));
    const f = new SolidityField(heights, vol, SEED, blocks);
    expect(f.solidity(30.5, 40.5, 30.5)).toBe(-1);
    expect(f.solidity(30.01, 40.99, 30.99)).toBe(-1);
    expect(f.solidity(30.5, 70.5, 30.5)).toBe(1);
    expect(f.solidity(31.5, 70.5, 30.5)).toBeLessThan(0);
    const s = newSample();
    f.natural(31.5, 40.5, 30.5, s);
    expect(f.voxel(31, 40, 30)).toBe(s.solidity);
    expect(f.voxel(30, 40, 30)).toBeGreaterThan(0);
    expect(f.solidity(31.5, 40.5, 30.5)).toBe(f.voxel(31, 40, 30));
    expect(f.solidity(32, 40.5, 30.5)).toBeCloseTo((f.voxel(31, 40, 30) + f.voxel(32, 40, 30)) / 2, 9);
    expect(f.naturalAt(30.5, 40.5, 30.5)).toBe(f.voxel(30, 40, 30));
  });
```

In `tests/voxel/solidity.test.ts`, replace:

```ts
    for (let n = 0; n < 400; n++) {
      const lx = Math.floor(r() * N) - 1, ly = Math.floor(r() * N) - 1, lz = Math.floor(r() * N) - 1;
      naturalSample(heights, vol, SEED, 2 * CHUNK + lx + 0.5, CHUNK + ly + 0.5, 2 * CHUNK + lz + 0.5, s);
```

with:

```ts
    for (let n = 0; n < 400; n++) {
      const lx = Math.floor(r() * N) - MARGIN, ly = Math.floor(r() * N) - MARGIN, lz = Math.floor(r() * N) - MARGIN;
      naturalSample(heights, vol, SEED, 2 * CHUNK + lx + 0.5, CHUNK + ly + 0.5, 2 * CHUNK + lz + 0.5, s);
```

In `tests/voxel/solidity.test.ts`, replace:

```ts
  });
});

```

with:

```ts
  });
});
```

In `tests/voxel/builder.test.ts`, replace:

```ts
import { ChunkBuilder, GroundGrid, tilesForChunk, type VoxelWorld } from '../../src/voxel/builder';
import { DigGrids } from '../../src/voxel/digGrid';
import { newGroundSample } from '../../src/voxel/mesher';
import { SolidityField, raycastSolid } from '../../src/voxel/solidity';
import { applyCut, laserCut, vehicleCut } from '../../src/voxel/tools';
import { FakeVolume, GRID, SEED, makeHeights } from './fixtures';

const heights = makeHeights();
const world = (vol = new FakeVolume(heights)): VoxelWorld => ({ heights, volume: vol, seed: SEED, typeId: 'moon', glint: [[1, 0.8, 0.2], [0.2, 0.6, 1]] });
```

with:

```ts
import { ChunkBuilder, GroundGrid, tilesForChunk, type VoxelWorld } from '../../src/voxel/builder';
import { BROKEN, BlockGrids } from '../../src/voxel/blocks';
import { newGroundSample } from '../../src/voxel/mesher';
import { SolidityField, raycastSolid } from '../../src/voxel/solidity';
import { FakeVolume, GRID, SEED, makeHeights } from './fixtures';

const heights = makeHeights();
const top = (x: number, z: number) => Math.floor(heights.height(x + 0.5, z + 0.5));
const world = (vol = new FakeVolume(heights)): VoxelWorld => ({ heights, volume: vol, seed: SEED, typeId: 'moon', glint: [[1, 0.8, 0.2], [0.2, 0.6, 1]] });
```

In `tests/voxel/builder.test.ts`, replace:

```ts
    vol.unloaded.add(tileOf(GRID, 0, 0));
    const b = new ChunkBuilder(world(vol), new DigGrids());
    expect(b.mesh('0,1,0')).toBeUndefined();
```

with:

```ts
    vol.unloaded.add(tileOf(GRID, 0, 0));
    const b = new ChunkBuilder(world(vol), new BlockGrids());
    expect(b.mesh('0,1,0')).toBeUndefined();
```

In `tests/voxel/builder.test.ts`, replace:

```ts
    const vol = new EvictingVolume();
    const b = new ChunkBuilder(world(vol), new DigGrids());
    const need = tilesForChunk(GRID, 1, 1, 1).sort();
```

with:

```ts
    const vol = new EvictingVolume();
    const b = new ChunkBuilder(world(vol), new BlockGrids());
    const need = tilesForChunk(GRID, 1, 1, 1).sort();
```

In `tests/voxel/builder.test.ts`, replace:

```ts
  it('returns no mesh for air and buried rock without sampling', () => {
    const b = new ChunkBuilder(world(), new DigGrids());
    expect(b.mesh('1,4,1')!.mesh).toBeNull();
```

with:

```ts
  it('returns no mesh for air and buried rock without sampling', () => {
    const b = new ChunkBuilder(world(), new BlockGrids());
    expect(b.mesh('1,4,1')!.mesh).toBeNull();
```

In `tests/voxel/builder.test.ts`, replace:

```ts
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

  it('re-meshes one chunk after a carve in under 5 ms (warm)', () => {
    const digs = new DigGrids();
    const w = world();
    const b = new ChunkBuilder(w, digs);
    // The budget is for a long-running worker, which is warm: let the JIT settle first.
    for (let n = 0; n < 20; n++) b.mesh('1,1,1');
    const field = new SolidityField(heights, w.volume, SEED, digs);
    const r = mulberry32(2), times: number[] = [];
    for (let n = 0; n < 15; n++) {
      const x = 36 + r() * 24, z = 36 + r() * 24;
      applyCut(laserCut({ x, y: heights.height(x, z), z }, 2), field, digs, 2);
      times.push(b.mesh('1,1,1')!.ms);
    }
```

with:

```ts
  it('collides where it draws', () => {
    const blocks = new BlockGrids();
    const w = world();
    for (let x = 48; x <= 51; x++) for (let z = 48; z <= 51; z++) blocks.set(x, top(x, z), z, BROKEN);
    const field = new SolidityField(heights, w.volume, SEED, blocks);
    const m = new ChunkBuilder(w, blocks).mesh('1,1,1')!.mesh!;
    let agree = 0, smooth = 0;
    for (let v = 0; v < m.positions.length / 3; v++) {
      if (m.cut[v * 4] === 1) continue;
      smooth++;
      const s = field.naturalAt(m.positions[v * 3], m.positions[v * 3 + 1], m.positions[v * 3 + 2]);
      if (Math.abs(s) < 0.1) agree++;
    }
    expect(agree / smooth).toBeGreaterThan(0.95);
    // Straight down into the broken square, the ray stops on the cut floor, a whole metre below the old surface.
    const hit = raycastSolid(field, { x: 49.5, y: 80, z: 49.5 }, { x: 0, y: -1, z: 0 }, 40)!;
    expect(hit.y).toBeCloseTo(top(49, 49), 3);
  });

  it('re-meshes one chunk after a broken block in under 5 ms (warm)', () => {
    const blocks = new BlockGrids();
    const b = new ChunkBuilder(world(), blocks);
    // The budget is for a long-running worker, which is warm: run every path (a few broken blocks) until the JIT settles.
    for (const [x, z] of [[40, 40], [50, 52], [44, 58]]) blocks.set(x, top(x, z), z, BROKEN);
    for (let n = 0; n < 40; n++) b.mesh('1,1,1');
    blocks.clear();
    const r = mulberry32(2), times: number[] = [];
    for (let n = 0; n < 15; n++) {
      const x = 36 + Math.floor(r() * 24), z = 36 + Math.floor(r() * 24);
      blocks.set(x, top(x, z), z, BROKEN);
      // Best of three, so the other test files running at the same time do not count against the chunk.
      times.push(Math.min(b.mesh('1,1,1')!.ms, b.mesh('1,1,1')!.ms, b.mesh('1,1,1')!.ms));
    }
```

In `tests/voxel/builder.test.ts`, replace:

```ts

  it('gives every vertex of a vehicle tunnel 1 to 5 m deep a warped rock look over two materials, never the corner fallback', () => {
    const digs = new DigGrids();
    const w = world();
    const field = new SolidityField(heights, w.volume, SEED, digs);
    const y = heights.height(48, 56) - 3;
    applyCut(vehicleCut({ x: 36, y, z: 56 }, { x: 60, y, z: 56 }, 5), field, digs, 2);
    const m = new ChunkBuilder(w, digs).mesh('1,1,1')!.mesh!;
    const g = new GroundGrid(heights, new FakeVolume(heights), 'moon');
    const gs = newGroundSample();
    let checked = 0;
    const seen = new Set<number>();
    for (let v = 0; v < m.positions.length / 3; v++) {
      if (m.cut[v * 4] <= 0 && m.cut[v * 4 + 1] <= 0) continue;
      checked++;
      // The mesher takes the corner fallback exactly when rock() finds nothing.
      expect(g.rock(m.positions[v * 3], m.positions[v * 3 + 1], m.positions[v * 3 + 2], gs)).toBe(true);
      for (const mat of gs.mats) seen.add(mat);
    }
    expect(checked).toBeGreaterThan(100);
    expect(seen.has(REGOLITH)).toBe(true);
```

with:

```ts

  it('gives the faces of a vehicle tunnel 1 to 5 m deep the materials of the blocks behind them', () => {
    const blocks = new BlockGrids();
    const w = world();
    // A tunnel 4 blocks wide and tall along x, its roof about 1 m under the ground.
    const y0 = Math.floor(heights.height(48, 56) - 2.5) - 2;
    for (let x = 37; x <= 60; x++) for (let y = y0; y < y0 + 4; y++) for (let z = 55; z <= 58; z++) blocks.set(x, y, z, BROKEN);
    const m = new ChunkBuilder(w, blocks).mesh('1,1,1')!.mesh!;
    const seen = new Set<number>();
    let faces = 0;
    for (let v = 0; v < m.positions.length / 3; v++) {
      if (m.cut[v * 4] !== 1) continue;
      faces++;
      // A face vertex carries one material at full weight.
      const w8 = [...m.weights0.slice(v * 4, v * 4 + 4), ...m.weights1.slice(v * 4, v * 4 + 4)];
      expect(w8.filter((x) => x === 1)).toHaveLength(1);
      seen.add(m.slots[w8.indexOf(1)]);
    }
    expect(faces).toBeGreaterThan(100);
    expect(seen.has(REGOLITH)).toBe(true);
```

In `tests/voxel/builder.test.ts`, replace:

```ts
    expect(seen.has(SANDSTONE)).toBe(true);
  });
});

```

with:

```ts
    expect(seen.has(SANDSTONE)).toBe(true);
  });
});
```

In `tests/voxel/workerCore.test.ts`, replace:

```ts
import type { VoxelWorld } from '../../src/voxel/builder';
import { WorkerCore, type FromWorker } from '../../src/voxel/workerCore';
```

with:

```ts
import type { VoxelWorld } from '../../src/voxel/builder';
import { BROKEN } from '../../src/voxel/blocks';
import { WorkerCore, type FromWorker } from '../../src/voxel/workerCore';
```

In `tests/voxel/workerCore.test.ts`, replace:

```ts

  it('forgets a dropped job and applies dig grids in order', async () => {
    const { core, posts } = setup();
    core.handle({ type: 'grids', grids: [{ key: '1,1,1', removal: new Uint8Array(32768).fill(255), tool: new Uint8Array(32768).fill(1) }] });
    core.handle({ type: 'build', id: 1, key: '2,1,2', urgent: false });
```

with:

```ts

  it('forgets a dropped job and applies block grids in order', async () => {
    const { core, posts } = setup();
    core.handle({ type: 'grids', grids: [{ key: '1,1,1', state: new Uint8Array(32768).fill(BROKEN) }] });
    core.handle({ type: 'build', id: 1, key: '2,1,2', urgent: false });
```

In `tests/voxel/workerCore.test.ts`, replace:

```ts
    expect(m.map((x) => x.id)).toEqual([2]);
    // The chunk is dug out, so its mesh is not the undug one.
    const plain = setup();
```

with:

```ts
    expect(m.map((x) => x.id)).toEqual([2]);
    // Every block of the chunk is broken, so its mesh is not the untouched one.
    const plain = setup();
```

In `tests/voxel/workerCore.test.ts`, replace:

```ts
  });
});

```

with:

```ts
  });
});
```

In `tests/voxel/client.test.ts`, replace:

```ts
import { VoxelClient, type WorkerLike } from '../../src/voxel/client';
import { DigGrids } from '../../src/voxel/digGrid';
import type { FromWorker, ToWorker } from '../../src/voxel/worker';
```

with:

```ts
import { VoxelClient, type WorkerLike } from '../../src/voxel/client';
import { BROKEN, BlockGrids } from '../../src/voxel/blocks';
import type { FromWorker, ToWorker } from '../../src/voxel/worker';
```

In `tests/voxel/client.test.ts`, replace:

```ts
    const w = new StubWorker('answer');
    const c = new VoxelClient({ bytes, world, digs: new DigGrids(), createWorker: () => w, log: () => {} });
    expect(await c.request('1,1,1', true)).toEqual({ key: '1,1,1', mesh: null, ms: 1 });
```

with:

```ts
    const w = new StubWorker('answer');
    const c = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => w, log: () => {} });
    expect(await c.request('1,1,1', true)).toEqual({ key: '1,1,1', mesh: null, ms: 1 });
```

In `tests/voxel/client.test.ts`, replace:

```ts
    const w = new StubWorker('answer');
    const digs = new DigGrids();
    digs.raise(40, 40, 40, 255, 1);
    const c = new VoxelClient({ bytes, world, digs, createWorker: () => w, log: () => {} });
    c.sendGrids(['1,1,1', '9,9,9']);
    const g = w.sent.filter((m) => m.type === 'grids').pop() as Extract<ToWorker, { type: 'grids' }>;
    expect(g.grids[0].key).toBe('1,1,1');
    expect(g.grids[0].removal!.length).toBe(32768);
    expect(g.grids[1]).toEqual({ key: '9,9,9' });
```

with:

```ts
    const w = new StubWorker('answer');
    const blocks = new BlockGrids();
    blocks.set(40, 40, 40, BROKEN);
    const c = new VoxelClient({ bytes, world, blocks, createWorker: () => w, log: () => {} });
    c.sendGrids(['1,1,1', '9,9,9']);
    const g = w.sent.filter((m) => m.type === 'grids').pop() as Extract<ToWorker, { type: 'grids' }>;
    expect(g.grids[0].key).toBe('1,1,1');
    expect(g.grids[0].state!.length).toBe(32768);
    expect(g.grids[1]).toEqual({ key: '9,9,9' });
```

In `tests/voxel/client.test.ts`, replace:

```ts
    const w = new StubWorker('fail');
    const digs = new DigGrids();
    const c = new VoxelClient({ bytes, world, digs, createWorker: () => w, log: (m) => logs.push(m) });
    const r = await c.request('1,1,1');
```

with:

```ts
    const w = new StubWorker('fail');
    const blocks = new BlockGrids();
    const c = new VoxelClient({ bytes, world, blocks, createWorker: () => w, log: (m) => logs.push(m) });
    const r = await c.request('1,1,1');
```

In `tests/voxel/client.test.ts`, replace:

```ts
    expect(logs.join(' ')).toMatch(/boom/);
    expect(r.mesh!.positions).toEqual((await new ChunkBuilder(world, digs).build('1,1,1')).mesh!.positions);
  });
```

with:

```ts
    expect(logs.join(' ')).toMatch(/boom/);
    expect(r.mesh!.positions).toEqual((await new ChunkBuilder(world, blocks).build('1,1,1')).mesh!.positions);
  });
```

In `tests/voxel/client.test.ts`, replace:

```ts
    const logs: string[] = [];
    const c = new VoxelClient({ bytes, world, digs: new DigGrids(), createWorker: () => new StubWorker('silent'), timeoutMs: 30, log: (m) => logs.push(m) });
    expect((await c.request('1,1,1')).mesh).not.toBeNull();
```

with:

```ts
    const logs: string[] = [];
    const c = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => new StubWorker('silent'), timeoutMs: 30, log: (m) => logs.push(m) });
    expect((await c.request('1,1,1')).mesh).not.toBeNull();
```

In `tests/voxel/client.test.ts`, replace:

```ts
    const logs: string[] = [];
    const c = new VoxelClient({ bytes, world, digs: new DigGrids(), createWorker: () => null, log: (m) => logs.push(m) });
    expect(c.usingWorker).toBe(false);
```

with:

```ts
    const logs: string[] = [];
    const c = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => null, log: (m) => logs.push(m) });
    expect(c.usingWorker).toBe(false);
```

In `tests/voxel/client.test.ts`, replace:

```ts
    const w = new StubWorker('silent');
    const c = new VoxelClient({ bytes, world, digs: new DigGrids(), createWorker: () => w, timeoutMs: 30, log: (m) => logs.push(m) });
    const urgent = c.request('1,1,1', true), normal = c.request('1,1,1');
```

with:

```ts
    const w = new StubWorker('silent');
    const c = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => w, timeoutMs: 30, log: (m) => logs.push(m) });
    const urgent = c.request('1,1,1', true), normal = c.request('1,1,1');
```

In `tests/voxel/client.test.ts`, replace:

```ts
    const logs: string[] = [];
    const slow = new VoxelClient({ bytes, world, digs: new DigGrids(), createWorker: () => new StubWorker('mute'), timeoutMs: 30, log: (m) => logs.push(m) });
    void slow.request('1,1,1').catch(() => {});
```

with:

```ts
    const logs: string[] = [];
    const slow = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => new StubWorker('mute'), timeoutMs: 30, log: (m) => logs.push(m) });
    void slow.request('1,1,1').catch(() => {});
```

In `tests/voxel/client.test.ts`, replace:

```ts
    slow.dispose();
    const stuck = new VoxelClient({ bytes, world, digs: new DigGrids(), createWorker: () => new StubWorker('mute'), initTimeoutMs: 30, log: (m) => logs.push(m) });
    expect((await stuck.request('1,4,1')).mesh).toBeNull();
```

with:

```ts
    slow.dispose();
    const stuck = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => new StubWorker('mute'), initTimeoutMs: 30, log: (m) => logs.push(m) });
    expect((await stuck.request('1,4,1')).mesh).toBeNull();
```

In `tests/voxel/client.test.ts`, replace:

```ts

  it('moves its own copies of the blob and the dig grids to the worker', () => {
    const w = new StubWorker('answer');
    const digs = new DigGrids();
    digs.raise(40, 40, 40, 255, 1);
    const c = new VoxelClient({ bytes, world, digs, createWorker: () => w, log: () => {} });
    const init = w.sent[0] as Extract<ToWorker, { type: 'init' }>;
```

with:

```ts

  it('moves its own copies of the blob and the block grids to the worker', () => {
    const w = new StubWorker('answer');
    const blocks = new BlockGrids();
    blocks.set(40, 40, 40, BROKEN);
    const c = new VoxelClient({ bytes, world, blocks, createWorker: () => w, log: () => {} });
    const init = w.sent[0] as Extract<ToWorker, { type: 'init' }>;
```

In `tests/voxel/client.test.ts`, replace:

```ts
    const g = (w.sent[1] as Extract<ToWorker, { type: 'grids' }>).grids[0];
    expect(w.moved[1]).toEqual([g.removal!.buffer, g.tool!.buffer]);
    expect(g.removal).not.toBe(digs.chunk('1,1,1')!.removal);
    c.dispose();
```

with:

```ts
    const g = (w.sent[1] as Extract<ToWorker, { type: 'grids' }>).grids[0];
    expect(w.moved[1]).toEqual([g.state!.buffer]);
    expect(g.state).not.toBe(blocks.chunk('1,1,1'));
    c.dispose();
```

In `tests/voxel/client.test.ts`, replace:

```ts
  it('rejects a request the worker answers with an error, and stays on the worker', async () => {
    const c = new VoxelClient({ bytes, world, digs: new DigGrids(), createWorker: () => new StubWorker('reject'), log: () => {} });
    await expect(c.request('1,1,1')).rejects.toThrow(/no such chunk/);
```

with:

```ts
  it('rejects a request the worker answers with an error, and stays on the worker', async () => {
    const c = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => new StubWorker('reject'), log: () => {} });
    await expect(c.request('1,1,1')).rejects.toThrow(/no such chunk/);
```

In `tests/voxel/client.test.ts`, replace:

```ts
    const logs: string[] = [];
    const c = new VoxelClient({ bytes, world, digs: new DigGrids(), createWorker: () => new StubWorker('broken'), log: (m) => logs.push(m) });
    expect((await c.request('1,4,1')).mesh).toBeNull();
```

with:

```ts
    const logs: string[] = [];
    const c = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => new StubWorker('broken'), log: (m) => logs.push(m) });
    expect((await c.request('1,4,1')).mesh).toBeNull();
```

In `tests/voxel/client.test.ts`, replace:

```ts
    const w = new StubWorker('silent');
    const c = new VoxelClient({ bytes, world, digs: new DigGrids(), createWorker: () => w, log: () => {} });
    const p = c.request('1,1,1');
```

with:

```ts
    const w = new StubWorker('silent');
    const c = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => w, log: () => {} });
    const p = c.request('1,1,1');
```

In `tests/voxel/client.test.ts`, replace:

```ts
  it('on the main thread builds urgent chunks first, settles dropped ones, and stops on dispose', async () => {
    const c = new VoxelClient({ bytes, world, digs: new DigGrids(), createWorker: () => null, log: () => {} });
    const order: string[] = [];
```

with:

```ts
  it('on the main thread builds urgent chunks first, settles dropped ones, and stops on dispose', async () => {
    const c = new VoxelClient({ bytes, world, blocks: new BlockGrids(), createWorker: () => null, log: () => {} });
    const order: string[] = [];
```

In `tests/voxel/client.test.ts`, replace:

```ts
  });
});

```

with:

```ts
  });
});
```

- [ ] **Step 7: Run the voxel tests to see them pass**

Run: `npx vitest run tests/voxel`
Expected: PASS. `tests/voxel/tools.test.ts` still tests the smooth cut shapes, which only read natural samples and still pass; Task 4 replaces them. Then run `npx vitest run` — all pass. If the 5 ms test in `builder.test.ts` fails, run `npx vitest run tests/voxel/builder.test.ts` alone: it must pass there with room to spare (about 3 ms on the laptop); if it does not, profile `meshChunk` before going on, do not raise the budget.

- [ ] **Step 8: Commit**

```bash
git add src/voxel/solidity.ts src/voxel/mesher.ts src/voxel/builder.ts src/voxel/workerCore.ts src/voxel/client.ts src/data/tuning.ts tests/voxel/mesher.test.ts tests/voxel/builder.test.ts tests/voxel/solidity.test.ts tests/voxel/workerCore.test.ts tests/voxel/client.test.ts
git commit -m "feat(voxel): block mesher: smooth ground clipped at changed blocks, cut and placed faces"
```

---

### Task 4: The four tools as block patterns, and the dig report

**Files:**
- Rewrite: `src/voxel/tools.ts` (the smooth cut shapes, `applyCut` and `coverage` are deleted)
- Rewrite: `src/viewer/digReport.ts`, `src/viewer/borer.ts`
- Modify: `src/data/tuning.ts` (remove `dig`; `tools` keeps only `tiers`, `charge.reach`, `borer.reach`, `borer.maxDepth`, `borer.retries`)
- Test: rewrite `tests/voxel/tools.test.ts`, `tests/viewer/digReport.test.ts`, `tests/viewer/borer.test.ts`

**Interfaces:**
- Consumes: Task 1 `BlockGrids`, `BROKEN`, `PLACED`, `UNTOUCHED`, `chunkKey`, `meshesUsing`, `placedState`; Task 2 `blockInfo`, `naturalBlock`, `BlockInfo`, `NaturalField`, `breakTime`; `CHUNK`, `Vec3` from `solidity.ts`; `TUNING.blockDig`, `TUNING.geology.tonnesPerGrade`, `TUNING.geology.cell`, `TUNING.tools.borer.retries`
- Produces:
  - `tools.ts`: `type ToolId = 'laser' | 'charge' | 'borer' | 'vehicle'`; `interface BlockPos { x: number; y: number; z: number }`; `blockKey(p: BlockPos): string`; `chargeBlocks(at: BlockPos, size: number): BlockPos[]`; `borerLayer(x: number, z: number, y: number): BlockPos[]`; `vehicleSlice(eye: Vec3, dir: Vec3, n: number): BlockPos[]`; `patternTime(infos: (BlockInfo | null)[], tier: number, skipHard?: boolean): number | null`; `interface DigReport { tool; tier; removed: Record<number, number>; ore: number[]; gas; water; brine; fractured; blocked: number; hardest: number; changed: string[]; remesh: string[]; incomplete: boolean }`; `newReport(tool: ToolId, tier: number, commodities: number): DigReport`; `interface BrokenBlock extends BlockPos { material: number; ore: number; tonnes: number; drops: boolean }`; `interface BreakResult { report: DigReport; broken: BrokenBlock[] }`; `blockTonnes(b: BlockInfo): number`; `chargeKeeps(x: number, y: number, z: number): boolean`; `breakBlocks(tool: ToolId, tier: number, at: BlockPos[], field: NaturalField, grids: BlockGrids, commodities: number): BreakResult`; `mergeReports(a: DigReport, b: DigReport): DigReport`; `type PlaceResult = { ok: true; changed: string[]; remesh: string[] } | { ok: false; reason: 'empty' | 'occupied' | 'camera' | 'loading' }`; `placeBlock(field: NaturalField, grids: BlockGrids, p: BlockPos, material: number, eye: Vec3, have: boolean): PlaceResult`
  - `digReport.ts`: `interface ReportLine { text: string; warn?: boolean }`; `reportLines(r: DigReport, commodities: readonly CommodityId[], note?: ReportLine): ReportLine[]`; `editPoints(grids: { columns(): Set<string> }): { x: number; z: number }[]`
  - `borer.ts`: `interface Borer { x: number; z: number; y: number; floor: number; elapsed: number; retries: number }`; `type BorerStep = 'floor' | 'retry' | 'loading' | 'stuck' | 'wait' | 'break'`; `borerStep(b: Borer, seconds: number | null, dt: number): BorerStep`

Patterns (block-digging design, section 5): the charge takes every block whose centre is within a sphere 2 to 4 blocks across centred on the aimed block's centre (7, 19 or 33 blocks); the borer a 3 x 3 layer round its column, one layer at a time, each taking the time of its hardest block, stopping at its floor, at a block its tier cannot cut, or after `retries` frames waiting for tiles; the vehicle a 4 x 4 slice across the horizontal axis it faces, the eye in the third row from the floor, each slice taking the time of its hardest block it can cut (harder ones are left standing and reported). Each block broken counts as 1 m³ of its material; a natural ore block adds `grade · share · tonnesPerGrade / 64` tonnes (the 4 m cell's tonnes spread over its 64 blocks). Half of a charge blast's drops are lost by a hash of the block position against `chargeDropShare`. Breaking a placed block leaves it untouched again if its cube holds no natural ground, broken if it does. Placing needs a block in stock, an air cube (broken, or no natural ground in it) and keeps clear of the 0.4 m camera sphere.

The view still calls the old cut functions until Task 9; between now and then the 3D view does not dig (see Global Constraints).

- [ ] **Step 1: Write the failing tests**

Replace `tests/voxel/tools.test.ts` with:

```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { GAS, GRANITE, REGOLITH, SANDSTONE } from '../../src/geology/materials';
import { BROKEN, BlockGrids, UNTOUCHED, placedState } from '../../src/voxel/blocks';
import { naturalBlock } from '../../src/voxel/blockInfo';
import { breakTime } from '../../src/voxel/breaking';
import { SolidityField } from '../../src/voxel/solidity';
import {
  blockKey, blockTonnes, borerLayer, breakBlocks, chargeBlocks, chargeKeeps, mergeReports, patternTime, placeBlock, vehicleSlice,
} from '../../src/voxel/tools';
import { FakeVolume, GRID, SEED, makeHeights } from './fixtures';

const heights = makeHeights();
const vol = new FakeVolume(heights);
const field = new SolidityField(heights, vol, SEED);
const top = (x: number, z: number) => Math.floor(heights.height(x + 0.5, z + 0.5));
const keys = (ps: { x: number; y: number; z: number }[]) => ps.map(blockKey).sort();

describe('tool patterns', () => {
  it('charge breaks the blocks whose centres are in a sphere 2 to 4 blocks across', () => {
    const at = { x: 10, y: 20, z: 30 };
    expect(chargeBlocks(at, 2)).toHaveLength(7);
    expect(chargeBlocks(at, 3)).toHaveLength(19);
    expect(chargeBlocks(at, 4)).toHaveLength(33);
    expect(chargeBlocks(at, 9)).toHaveLength(33);
    expect(chargeBlocks(at, 1)).toHaveLength(7);
    expect(keys(chargeBlocks(at, 2))).toEqual(keys([at, { x: 9, y: 20, z: 30 }, { x: 11, y: 20, z: 30 }, { x: 10, y: 19, z: 30 }, { x: 10, y: 21, z: 30 }, { x: 10, y: 20, z: 29 }, { x: 10, y: 20, z: 31 }]));
  });

  it('borer breaks a 3 x 3 layer round its column', () => {
    const l = borerLayer(5, -2, 40);
    expect(l).toHaveLength(9);
    expect(new Set(l.map((p) => p.x))).toEqual(new Set([4, 5, 6]));
    expect(new Set(l.map((p) => p.z))).toEqual(new Set([-3, -2, -1]));
    expect(l.every((p) => p.y === 40)).toBe(true);
  });

  it('vehicle breaks a 4 x 4 slice ahead of the eye along the axis it faces', () => {
    const s = vehicleSlice({ x: 10.5, y: 61.3, z: 20.5 }, { x: 0.9, y: -0.1, z: 0.3 }, 1);
    expect(s).toHaveLength(16);
    expect(s.every((p) => p.x === 11)).toBe(true);
    expect(new Set(s.map((p) => p.y))).toEqual(new Set([59, 60, 61, 62]));
    expect(new Set(s.map((p) => p.z))).toEqual(new Set([19, 20, 21, 22]));
    const back = vehicleSlice({ x: 10.5, y: 61.3, z: 20.5 }, { x: 0.1, y: 0, z: -1 }, 2);
    expect(back.every((p) => p.z === 18)).toBe(true);
    expect(new Set(back.map((p) => p.x))).toEqual(new Set([9, 10, 11, 12]));
  });

  it('times a pattern by its hardest block, waits for tiles, and stops at rock too hard', () => {
    const soft = naturalBlock(field, 30, top(30, 30), 30)!;
    const hard = { ...soft, material: GRANITE, hardness: 4 };
    const air = { ...soft, exists: false, hardness: 0 };
    expect(patternTime([soft, air], 2)).toBeCloseTo(breakTime(1, 2, false), 12);
    expect(patternTime([soft, hard], 5)).toBeCloseTo(breakTime(4, 5, false), 12);
    expect(patternTime([soft, hard], 2)).toBe(Infinity);
    expect(patternTime([soft, hard], 2, true)).toBeCloseTo(breakTime(1, 2, false), 12);
    expect(patternTime([air], 2)).toBe(0);
    expect(patternTime([soft, null], 2)).toBeNull();
  });

  it('loses half of a charge blast\'s drops, the same ones every time', () => {
    let kept = 0;
    for (let x = 0; x < 40; x++) for (let z = 0; z < 50; z++) if (chargeKeeps(x, 7, z)) kept++;
    expect(kept / 2000).toBeGreaterThan(0.45);
    expect(kept / 2000).toBeLessThan(0.55);
    expect(chargeKeeps(3, 4, 5)).toBe(chargeKeeps(3, 4, 5));
    expect(T.blockDig.chargeDropShare).toBe(0.5);
  });
});

describe('breaking blocks', () => {
  it('breaks a surface block and reports it', () => {
    const grids = new BlockGrids(), y = top(30, 30);
    const { report, broken } = breakBlocks('laser', 1, [{ x: 30, y, z: 30 }, { x: 30, y: y + 4, z: 30 }], field, grids, 2);
    expect(grids.state(30, y, 30)).toBe(BROKEN);
    expect(report.removed).toEqual({ [REGOLITH]: 1 });
    expect(report.changed).toEqual(['0,1,0']);
    expect(report.remesh).toContain('0,1,0');
    expect(broken).toEqual([{ x: 30, y, z: 30, material: REGOLITH, ore: 0, tonnes: 0, drops: true }]);
  });

  it('leaves rock harder than the tier and names the hardest', () => {
    const grids = new BlockGrids();
    // The granite wall reaches the surface at x, z 40–48.
    const { report } = breakBlocks('borer', 2, borerLayer(44, 44, top(44, 44)), field, grids, 2);
    expect(report.blocked).toBe(9);
    expect(report.hardest).toBe(GRANITE);
    expect(report.removed).toEqual({});
    expect(grids.size).toBe(0);
  });

  it('counts the ore tonnes of ore blocks', () => {
    const grids = new BlockGrids();
    const at = [{ x: 162, y: 50, z: 162 }, { x: 163, y: 50, z: 162 }];
    const want = at.reduce((s, p) => s + blockTonnes(naturalBlock(field, p.x, p.y, p.z)!), 0);
    const { report, broken } = breakBlocks('laser', 2, at, field, grids, 2);
    expect(report.removed).toEqual({ [SANDSTONE]: 2 });
    expect(report.ore[0]).toBeCloseTo(want, 12);
    expect(broken.reduce((s, b) => s + b.tonnes, 0)).toBeCloseTo(want, 12);
    expect(want).toBeGreaterThan(0);
  });

  it('warns about breaking into gas', () => {
    const { report } = breakBlocks('laser', 5, [{ x: 122, y: 40, z: 122 }], field, new BlockGrids(), 2);
    expect(report.gas).toBe(true);
    expect(GAS).toBeGreaterThan(0);
  });

  it('marks a charge blast\'s lost drops', () => {
    const grids = new BlockGrids(), y = top(60, 60) - 2;
    const { broken } = breakBlocks('charge', 5, chargeBlocks({ x: 60, y, z: 60 }, 4), field, grids, 2);
    expect(broken.length).toBe(33);
    expect(broken.filter((b) => b.drops).length).toBe(broken.filter((b) => chargeKeeps(b.x, b.y, b.z)).length);
  });

  it('returns a placed block to untouched where its cube has no ground, and to broken where it has', () => {
    const grids = new BlockGrids(), y = top(30, 30);
    grids.set(30, y + 3, 30, placedState(GRANITE));
    grids.set(30, y, 30, placedState(GRANITE));
    const { report, broken } = breakBlocks('laser', 4, [{ x: 30, y: y + 3, z: 30 }, { x: 30, y, z: 30 }], field, grids, 2);
    expect(grids.state(30, y + 3, 30)).toBe(UNTOUCHED);
    expect(grids.state(30, y, 30)).toBe(BROKEN);
    expect(report.removed).toEqual({ [GRANITE]: 2 });
    expect(broken.every((b) => b.ore === 0 && b.tonnes === 0)).toBe(true);
  });

  it('skips blocks whose tiles are not loaded, and blocks below the floor', () => {
    const v2 = new FakeVolume(heights);
    v2.unloaded.add(0);
    const f2 = new SolidityField(heights, v2, SEED);
    expect(breakBlocks('laser', 5, [{ x: 10, y: 50, z: 10 }], f2, new BlockGrids(), 2).report.incomplete).toBe(true);
    const r = breakBlocks('borer', 5, borerLayer(100, 100, GRID.yBottom - 1), field, new BlockGrids(), 2);
    expect(r.report.removed).toEqual({});
    expect(r.report.incomplete).toBe(false);
  });

  it('adds up running reports', () => {
    const grids = new BlockGrids();
    const a = breakBlocks('borer', 2, borerLayer(100, 100, top(100, 100)), field, grids, 2).report;
    const b = breakBlocks('borer', 2, borerLayer(100, 100, top(100, 100) - 1), field, grids, 2).report;
    const m = mergeReports(a, b);
    expect(Object.values(m.removed).reduce((s, v) => s + v, 0)).toBe(18);
  });
});

describe('placing blocks', () => {
  it('places into air and into broken blocks only', () => {
    const grids = new BlockGrids(), y = top(30, 30), eye = { x: 0, y: 200, z: 0 };
    expect(placeBlock(field, grids, { x: 30, y: y + 2, z: 30 }, GRANITE, eye, true)).toMatchObject({ ok: true, changed: ['0,1,0'] });
    expect(grids.state(30, y + 2, 30)).toBe(placedState(GRANITE));
    expect(placeBlock(field, grids, { x: 30, y: y + 2, z: 30 }, GRANITE, eye, true)).toEqual({ ok: false, reason: 'occupied' });
    expect(placeBlock(field, grids, { x: 30, y, z: 30 }, GRANITE, eye, true)).toEqual({ ok: false, reason: 'occupied' });
    grids.set(30, y, 30, BROKEN);
    expect(placeBlock(field, grids, { x: 30, y, z: 30 }, GRANITE, eye, true).ok).toBe(true);
    // An open cave cube is air too.
    expect(placeBlock(field, grids, { x: 88, y: 35, z: 88 }, GRANITE, eye, true).ok).toBe(true);
  });

  it('needs a block in stock and keeps clear of the camera', () => {
    const grids = new BlockGrids(), y = top(30, 30) + 2;
    expect(placeBlock(field, grids, { x: 30, y, z: 30 }, GRANITE, { x: 0, y: 200, z: 0 }, false)).toEqual({ ok: false, reason: 'empty' });
    expect(placeBlock(field, grids, { x: 30, y, z: 30 }, GRANITE, { x: 31.3, y: y + 0.5, z: 30.5 }, true)).toEqual({ ok: false, reason: 'camera' });
    expect(placeBlock(field, grids, { x: 30, y, z: 30 }, GRANITE, { x: 31.5, y: y + 0.5, z: 30.5 }, true).ok).toBe(true);
  });
});
```

Replace `tests/viewer/digReport.test.ts` with:

```ts
import { describe, expect, it } from 'vitest';
import { GRANITE, REGOLITH, SANDSTONE } from '../../src/geology/materials';
import { editPoints, reportLines } from '../../src/viewer/digReport';
import { BROKEN, BlockGrids } from '../../src/voxel/blocks';
import { newReport, type DigReport } from '../../src/voxel/tools';

const report = (over: Partial<DigReport> = {}): DigReport => ({
  ...newReport('laser', 2, 2), removed: { [REGOLITH]: 3, [SANDSTONE]: 1 }, ore: [0.4213, 0], changed: ['1,1,1'], remesh: ['1,1,1'], ...over,
});

describe('dig report', () => {
  it('names the tool, the blocks broken per material and the ore removed', () => {
    const lines = reportLines(report(), ['iron', 'copper']).map((l) => l.text);
    expect(lines[0]).toBe('Hand laser · tier 2');
    expect(lines[1]).toBe('Broke 4 blocks (4 m³): Regolith 3, Sandstone 1');
    expect(lines).toContain('Ore: Iron 0.42 t');
    expect(lines.some((l) => l.startsWith('Ore: Copper'))).toBe(false);
    expect(reportLines(report({ removed: { [GRANITE]: 1 } }), [])[1].text).toBe('Broke 1 block (1 m³): Granite 1');
  });

  it('warns about gas, water, brine, fractured rock and rock too hard to break', () => {
    const lines = reportLines(report({ gas: true, water: true, brine: true, fractured: true, blocked: 12, hardest: GRANITE, removed: {} }), ['iron', 'copper']);
    const warn = lines.filter((l) => l.warn).map((l) => l.text);
    expect(lines[1].text).toBe('Broke nothing');
    expect(warn).toContain('Broke into a gas pocket');
    expect(warn).toContain('Broke into water');
    expect(warn).toContain('Broke into brine');
    expect(warn).toContain('Dug in fractured rock');
    expect(warn).toContain('Granite needs tier 4: left standing');
  });

  it('says when blocks waited for the underground to load', () => {
    expect(reportLines(report({ incomplete: true }), []).some((l) => /still loading/.test(l.text))).toBe(true);
  });

  it('ends with the note on why the borer stopped', () => {
    const lines = reportLines(report({ tool: 'borer' }), [], { text: "Reached the bottom of the shaft's range" });
    expect(lines[0].text).toBe('Shaft borer · tier 2');
    expect(lines[lines.length - 1]).toEqual({ text: "Reached the bottom of the shaft's range" });
  });

  it('marks each changed column on the map at its centre', () => {
    const b = new BlockGrids();
    b.set(40, 50, 70, BROKEN);
    b.set(40, 10, 70, BROKEN);
    b.set(-3, 50, 5, BROKEN);
    expect(editPoints(b).sort((p, q) => p.x - q.x)).toEqual([{ x: -16, z: 16 }, { x: 48, z: 80 }]);
  });
});
```

Replace `tests/viewer/borer.test.ts` with:

```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { borerStep, type Borer } from '../../src/viewer/borer';

const borer = (over: Partial<Borer> = {}): Borer => ({ x: 10, z: 20, y: 50, floor: -100, elapsed: 0, retries: 0, ...over });

describe('borer step', () => {
  it('breaks a layer once its time is up, then starts the next', () => {
    const b = borer();
    expect(borerStep(b, 0.8, 0.5)).toBe('wait');
    expect(borerStep(b, 0.8, 0.5)).toBe('break');
    expect(b.elapsed).toBe(0);
    expect(borerStep(b, 0.8, 0.5)).toBe('wait');
  });

  it('goes straight through an empty layer', () => {
    expect(borerStep(borer(), 0, 1 / 60)).toBe('break');
  });

  it('stops at a layer with a block too hard for its tier', () => {
    expect(borerStep(borer(), Infinity, 1)).toBe('stuck');
  });

  it('stops below its floor', () => {
    expect(borerStep(borer({ y: -101 }), 0.3, 1)).toBe('floor');
    expect(borerStep(borer({ y: -100 }), 0.3, 1)).toBe('break');
  });

  it('waits for the layer to load, then gives up after the tuned number of tries', () => {
    const b = borer();
    for (let i = 1; i < T.tools.borer.retries; i++) expect(borerStep(b, null, 0.1)).toBe('retry');
    expect(borerStep(b, null, 0.1)).toBe('loading');
    const c = borer({ retries: 3 });
    borerStep(c, 0.3, 0.1);
    expect(c.retries).toBe(0);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run tests/voxel/tools.test.ts tests/viewer/digReport.test.ts tests/viewer/borer.test.ts`
Expected: FAIL: `chargeBlocks`, `borerLayer`, `vehicleSlice`, `breakBlocks`, `placeBlock` and `newReport` are not exported by `src/voxel/tools.ts`; `borerStep` takes the old arguments.

- [ ] **Step 3: Write tools.ts**

Replace `src/voxel/tools.ts` with:

```ts
import { TUNING as T } from '../data/tuning';
import { BRINE, GAS, MATERIALS, WATER, oreGrade, oreSlot } from '../geology/materials';
import { BROKEN, PLACED, UNTOUCHED, chunkKey, meshesUsing, placedState, type BlockGrids } from './blocks';
import { blockInfo, naturalBlock, type BlockInfo, type NaturalField } from './blockInfo';
import { breakTime } from './breaking';
import { CHUNK, type Vec3 } from './solidity';

export type ToolId = 'laser' | 'charge' | 'borer' | 'vehicle';

/** A block, by its low corner in planet coordinates (whole metres). */
export interface BlockPos {
  x: number;
  y: number;
  z: number;
}

export const blockKey = (p: BlockPos): string => `${p.x},${p.y},${p.z}`;

/**
 * Charge: every block whose centre is within the sphere `size` blocks across (blockDig.chargeMin to chargeMax),
 * centred on the centre of block `at`. Sorted top down, then by z and x.
 */
export function chargeBlocks(at: BlockPos, size: number): BlockPos[] {
  const d = Math.max(T.blockDig.chargeMin, Math.min(T.blockDig.chargeMax, Math.round(size)));
  const r = d / 2, n = Math.ceil(r), out: BlockPos[] = [];
  for (let dy = n; dy >= -n; dy--)
    for (let dz = -n; dz <= n; dz++)
      for (let dx = -n; dx <= n; dx++) if (dx * dx + dy * dy + dz * dz <= r * r + 1e-9) out.push({ x: at.x + dx, y: at.y + dy, z: at.z + dz });
  return out;
}

/** Borer: the borerSize × borerSize layer of blocks at height y, centred on column (x, z). */
export function borerLayer(x: number, z: number, y: number): BlockPos[] {
  const s = T.blockDig.borerSize, lo = -Math.floor((s - 1) / 2), out: BlockPos[] = [];
  for (let dz = lo; dz < lo + s; dz++) for (let dx = lo; dx < lo + s; dx++) out.push({ x: x + dx, y, z: z + dz });
  return out;
}

/**
 * Vehicle: slice `n` (1 = the blocks just ahead) of the tunnel vehicleSize blocks wide and tall in front of the eye.
 * The tunnel runs along the horizontal axis the view points along most; the eye sits in the third block from the
 * tunnel's floor, and in the middle of its width (the block left of centre for an even width).
 */
export function vehicleSlice(eye: Vec3, dir: Vec3, n: number): BlockPos[] {
  const s = T.blockDig.vehicleSize, alongX = Math.abs(dir.x) >= Math.abs(dir.z);
  const sign = (alongX ? dir.x : dir.z) >= 0 ? 1 : -1;
  const a = (alongX ? Math.floor(eye.x) : Math.floor(eye.z)) + sign * n;
  const side0 = (alongX ? Math.floor(eye.z) : Math.floor(eye.x)) - Math.floor((s - 1) / 2);
  const y0 = Math.floor(eye.y) - 2;
  const out: BlockPos[] = [];
  for (let dy = s - 1; dy >= 0; dy--)
    for (let w = 0; w < s; w++) out.push(alongX ? { x: a, y: y0 + dy, z: side0 + w } : { x: side0 + w, y: y0 + dy, z: a });
  return out;
}

/**
 * Seconds a pattern takes: the break time of its hardest existing block. Null when a block's tiles are not loaded;
 * Infinity when a block is too hard for the tier, unless `skipHard`, when such blocks are left out; 0 when nothing in
 * it exists.
 */
export function patternTime(infos: (BlockInfo | null)[], tier: number, skipHard = false): number | null {
  let t = 0;
  for (const b of infos) {
    if (!b) return null;
    if (!b.exists) continue;
    const s = breakTime(b.hardness, tier, b.fractured);
    if (!Number.isFinite(s) && skipHard) continue;
    t = Math.max(t, s);
  }
  return t;
}

/** What a break removed (block-digging design, section 5). */
export interface DigReport {
  tool: ToolId;
  tier: number;
  /** Blocks broken (cubic metres) per true material id. */
  removed: Record<number, number>;
  /** Tonnes of ore removed per commodity, by ore slot − 1. */
  ore: number[];
  gas: boolean;
  water: boolean;
  brine: boolean;
  fractured: boolean;
  /** Blocks left standing because they are harder than the tier. Merged reports sum it. */
  blocked: number;
  /** The hardest material left standing; 0 for none. */
  hardest: number;
  /** Chunks whose block grids changed. */
  changed: string[];
  /** Chunks whose meshes read a changed block. */
  remesh: string[];
  /** A block's tiles were not loaded, so it was skipped. */
  incomplete: boolean;
}

export const newReport = (tool: ToolId, tier: number, commodities: number): DigReport => ({
  tool, tier, removed: {}, ore: new Array<number>(commodities).fill(0),
  gas: false, water: false, brine: false, fractured: false, blocked: 0, hardest: 0, changed: [], remesh: [], incomplete: false,
});

/** A broken block, for its drops. */
export interface BrokenBlock extends BlockPos {
  material: number;
  /** Ore byte (natural blocks only). */
  ore: number;
  /** Tonnes of ore it held. */
  tonnes: number;
  /** False when a charge blast lost its drops. */
  drops: boolean;
}

export interface BreakResult {
  report: DigReport;
  broken: BrokenBlock[];
}

/** Tonnes of ore in a natural block: its grade and fine-detail share, the cell's tonnes spread over its blocks. */
export const blockTonnes = (b: BlockInfo): number =>
  b.ore && !b.placed ? (oreGrade(b.ore) * b.share * T.geology.tonnesPerGrade) / T.geology.cell ** 3 : 0;

/** Whether a charge blast keeps a block's drops: a hash of its position against chargeDropShare, so it is deterministic. */
export function chargeKeeps(x: number, y: number, z: number): boolean {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(z | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296 >= T.blockDig.chargeDropShare;
}

const hardnessOf = (m: number) => (m ? MATERIALS[m].hardness : 0);

/**
 * Breaks the named blocks: each that exists and that the tier can cut becomes broken (a placed block with no natural
 * ground in its cube becomes untouched again). Blocks below the underground's floor are left alone.
 */
export function breakBlocks(
  tool: ToolId, tier: number, at: BlockPos[], field: NaturalField, grids: BlockGrids, commodities: number,
): BreakResult {
  const r = newReport(tool, tier, commodities), broken: BrokenBlock[] = [];
  const changed = new Set<string>(), remesh = new Set<string>();
  const floor = field.cells.grid.yBottom;
  for (const p of at) {
    if (p.y < floor) continue;
    const b = blockInfo(field, grids, p.x, p.y, p.z);
    if (!b) {
      r.incomplete = true;
      continue;
    }
    if (!b.exists) continue;
    if (b.hardness > tier) {
      r.blocked++;
      if (b.hardness > hardnessOf(r.hardest)) r.hardest = b.material;
      continue;
    }
    let next = BROKEN;
    if (b.placed) {
      const n = naturalBlock(field, p.x, p.y, p.z);
      if (!n) {
        r.incomplete = true;
        continue;
      }
      if (!n.exists) next = UNTOUCHED;
    }
    grids.set(p.x, p.y, p.z, next);
    changed.add(chunkKey(Math.floor(p.x / CHUNK), Math.floor(p.y / CHUNK), Math.floor(p.z / CHUNK)));
    meshesUsing(p.x, p.y, p.z, remesh);
    r.removed[b.material] = (r.removed[b.material] ?? 0) + 1;
    const tonnes = blockTonnes(b), slot = oreSlot(b.ore);
    if (tonnes > 0 && slot >= 1 && slot <= commodities) r.ore[slot - 1] += tonnes;
    if (b.hazard === GAS) r.gas = true;
    else if (b.hazard === WATER) r.water = true;
    else if (b.hazard === BRINE) r.brine = true;
    if (b.fractured) r.fractured = true;
    broken.push({ ...p, material: b.material, ore: b.placed ? 0 : b.ore, tonnes, drops: tool !== 'charge' || chargeKeeps(p.x, p.y, p.z) });
  }
  r.changed = [...changed].sort();
  r.remesh = [...remesh].sort();
  return { report: r, broken };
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

export type PlaceResult =
  | { ok: true; changed: string[]; remesh: string[] }
  | { ok: false; reason: 'empty' | 'occupied' | 'camera' | 'loading' };

/**
 * Places one block of `material` at `p` (block-digging design, section 6): only into air (a broken block, or a cube with
 * no natural ground in it), only when the stock has one (`have`), and not over the sphere cameraRadius round the eye.
 */
export function placeBlock(field: NaturalField, grids: BlockGrids, p: BlockPos, material: number, eye: Vec3, have: boolean): PlaceResult {
  if (!have) return { ok: false, reason: 'empty' };
  const st = grids.state(p.x, p.y, p.z);
  if (st >= PLACED) return { ok: false, reason: 'occupied' };
  if (st !== BROKEN) {
    const n = naturalBlock(field, p.x, p.y, p.z);
    if (!n) return { ok: false, reason: 'loading' };
    if (n.exists) return { ok: false, reason: 'occupied' };
  }
  const near = (v: number, lo: number) => Math.max(lo, Math.min(lo + 1, v));
  const d = Math.hypot(eye.x - near(eye.x, p.x), eye.y - near(eye.y, p.y), eye.z - near(eye.z, p.z));
  if (d < T.blockDig.cameraRadius) return { ok: false, reason: 'camera' };
  grids.set(p.x, p.y, p.z, placedState(material));
  const remesh = new Set<string>();
  meshesUsing(p.x, p.y, p.z, remesh);
  return { ok: true, changed: [chunkKey(Math.floor(p.x / CHUNK), Math.floor(p.y / CHUNK), Math.floor(p.z / CHUNK))], remesh: [...remesh].sort() };
}
```

- [ ] **Step 4: Write digReport.ts and borer.ts**

Replace `src/viewer/digReport.ts` with:

```ts
import { formatTonnes, formatVolume } from '../core/format';
import { resource, type CommodityId } from '../data/resources';
import { material } from '../geology/materials';
import { CHUNK } from '../voxel/solidity';
import type { DigReport } from '../voxel/tools';

export interface ReportLine {
  text: string;
  warn?: boolean;
}

const TOOL_NAMES: Record<DigReport['tool'], string> = { laser: 'Hand laser', charge: 'Charge', borer: 'Shaft borer', vehicle: 'Mining vehicle' };
/** Blocks are 1 m cubes: a count is a volume. Large ones read like the rest of the viewer. */
const vol = (m3: number) => (m3 < 100 ? `${m3} m³` : formatVolume(m3));
const tonnes = (t: number) => (t < 100 ? `${t.toFixed(2)} t` : formatTonnes(t));

/**
 * The dig report panel's lines for one break, a charge blast, or the running total of a borer shaft or a vehicle
 * drive; `note` (why the borer stopped) goes last.
 */
export function reportLines(r: DigReport, commodities: readonly CommodityId[], note?: ReportLine): ReportLine[] {
  const lines: ReportLine[] = [{ text: `${TOOL_NAMES[r.tool]} · tier ${r.tier}` }];
  const removed = Object.entries(r.removed)
    .map(([m, n]) => [Number(m), n] as const)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const total = removed.reduce((s, [, n]) => s + n, 0);
  lines.push({
    text: total > 0 ? `Broke ${total} block${total === 1 ? '' : 's'} (${vol(total)}): ${removed.map(([m, n]) => `${material(m).name} ${n}`).join(', ')}` : 'Broke nothing',
  });
  r.ore.forEach((t, i) => {
    if (t >= 0.005 && commodities[i]) lines.push({ text: `Ore: ${resource(commodities[i]).name} ${tonnes(t)}` });
  });
  if (r.gas) lines.push({ text: 'Broke into a gas pocket', warn: true });
  if (r.water) lines.push({ text: 'Broke into water', warn: true });
  if (r.brine) lines.push({ text: 'Broke into brine', warn: true });
  if (r.fractured) lines.push({ text: 'Dug in fractured rock', warn: true });
  if (r.blocked > 0 && r.hardest) lines.push({ text: `${material(r.hardest).name} needs tier ${material(r.hardest).hardness}: left standing`, warn: true });
  if (r.incomplete) lines.push({ text: 'Some blocks were skipped: the underground there is still loading', warn: true });
  if (note) lines.push(note);
  return lines;
}

/** One map marker per changed 32 m column, at its centre. */
export function editPoints(grids: { columns(): Set<string> }): { x: number; z: number }[] {
  return [...grids.columns()].map((k) => {
    const [cx, cz] = k.split(',').map(Number);
    return { x: (cx + 0.5) * CHUNK, z: (cz + 0.5) * CHUNK };
  });
}
```

Replace `src/viewer/borer.ts` with:

```ts
import { TUNING as T } from '../data/tuning';

/** A borer at work: its column, the layer it is on, the lowest layer it may reach, and its time on this layer. */
export interface Borer {
  x: number;
  z: number;
  y: number;
  floor: number;
  elapsed: number;
  /** Steps in a row the layer's tiles were not loaded. */
  retries: number;
}

/**
 * What the borer does this frame (block-digging design, section 5), given the seconds its layer takes (patternTime:
 * null while the layer's tiles load, Infinity when a block is too hard for its tier):
 * - floor: it is below its lowest layer; stop;
 * - retry: the layer is still loading; wait and try again;
 * - loading: it waited TUNING.tools.borer.retries steps in a row; stop;
 * - stuck: a block of the layer is too hard for its tier; stop;
 * - wait: still breaking the layer;
 * - break: the layer's time is up; break it and move down one.
 */
export type BorerStep = 'floor' | 'retry' | 'loading' | 'stuck' | 'wait' | 'break';

export function borerStep(b: Borer, seconds: number | null, dt: number): BorerStep {
  if (b.y < b.floor) return 'floor';
  if (seconds === null) return ++b.retries >= T.tools.borer.retries ? 'loading' : 'retry';
  b.retries = 0;
  if (!Number.isFinite(seconds)) return 'stuck';
  b.elapsed += dt;
  if (b.elapsed < seconds) return 'wait';
  b.elapsed = 0;
  return 'break';
}
```

- [ ] **Step 5: Drop the smooth-carving tool tuning**

In `src/data/tuning.ts`, delete the line:

```ts
  dig: { interval: 0.11, radius: 1.3, reach: 7, maxDepth: 60 },
```

and replace:

```ts
  tools: {
    edge: 1,                                          // m over which a cut shape's edge removes partially
    edgeNoise: 0.4,                                   // m, how far noise pushes a cut's edge in or out
    edgeNoiseScale: 0.7,                              // 1/m, frequency of that noise
    tiers: 5,                                         // hardness tiers a tool can have
    // The hand laser's bite and reach are dig.radius and dig.reach.
    charge: { minSize: 4, maxSize: 8, reach: 60, depth: 0.5 },          // m: sphere diameter 4 to 8; how far a charge can be placed; share of the radius pushed into the rock
    // m: 3 m across; m per second of boring in the viewer; deepest shaft; depth re-cut each step; how far it can be aimed;
    // depth bored between cuts; how far above the aimed point the shaft starts. retries: steps in a row the borer waits
    // for the underground to load before it stops (one step is `step` of travel, about 0.13 s).
    borer: { radius: 1.5, rate: 2, maxDepth: 500, recut: 1.5, reach: 60, step: 0.25, startAbove: 1, retries: 16 },
    vehicle: { radius: 2, step: 1, ahead: 3 },                          // m: 4 m tunnel; travel between cuts; how far ahead of the vehicle it cuts
  },
```

with:

```ts
  tools: {
    tiers: 5,                          // hardness tiers a tool can have
    charge: { reach: 60 },             // m, how far away a charge can be set
    // m: how far the borer can be aimed; how deep a shaft may go. retries: frames in a row the borer waits for its
    // layer's underground to load before it stops.
    borer: { reach: 60, maxDepth: 500, retries: 16 },
  },
```

- [ ] **Step 6: Run the tests to see them pass**

Run: `npx vitest run tests/voxel/tools.test.ts tests/viewer/digReport.test.ts tests/viewer/borer.test.ts`
Expected: PASS, 15 + 5 + 5 tests. Then `npx vitest run`: all pass.

- [ ] **Step 7: Commit**

```bash
git add src/voxel/tools.ts src/viewer/digReport.ts src/viewer/borer.ts src/data/tuning.ts tests/voxel/tools.test.ts tests/viewer/digReport.test.ts tests/viewer/borer.test.ts
git commit -m "feat(voxel): the four tools as block patterns, breaking, placing and the dig report"
```

---

### Task 5: Saving block grids under a format marker; digGrid.ts removed

**Files:**
- Modify: `src/voxel/store.ts`, `src/voxel/saveQueue.ts`, `src/voxel/chunks.ts`, `src/viewer/carvable.ts`
- Modify: `src/viewer/view3d.ts` (one import line only, so `tests/viewer/view3dParts.test.ts` still loads; Task 9 rewires the rest)
- Delete: `src/voxel/digGrid.ts`, `tests/voxel/digGrid.test.ts`
- Test: rewrite `tests/voxel/store.test.ts`; edit `tests/voxel/saveQueue.test.ts`, `tests/voxel/chunks.test.ts`, `tests/viewer/carvable.test.ts`

**Interfaces:**
- Consumes: Task 1 `BlockGrids`, `encodeChunk`, `decodeChunk`, `parseChunkKey`, `chunkKey`, `columnKey`
- Produces:
  - `store.ts`: `DigStore.key(planetId: string, version: number, chunk: string): string` → `"<planet>/<version>/blocks/<chunk>"`; `load(planetId, version): Promise<LoadedDigs>` with `LoadedDigs { grids: BlockGrids; stale: number; corrupt: string[] }` (keys of another version or without the `blocks` marker, which are smooth-carving digs, count as stale); `save(planetId, version, blocks: BlockGrids, chunks: Iterable<string>)`; `clearStale(planetId, version): Promise<number>`
  - `saveQueue.ts`: `SaveQueue.queue(id: string, version: number, blocks: BlockGrids, keys: Iterable<string>): void`

- [ ] **Step 1: Write the failing store test**

Replace `tests/voxel/store.test.ts` with:

```ts
import { describe, expect, it } from 'vitest';
import { GRANITE } from '../../src/geology/materials';
import { BROKEN, BlockGrids, placedState } from '../../src/voxel/blocks';
import { DigStore, MemoryKv, openIdbKv } from '../../src/voxel/store';
import { firstDiff } from '../helpers';

function dug(): BlockGrids {
  const b = new BlockGrids();
  for (let x = 24; x < 30; x++) b.set(x, 40, 40, BROKEN);
  b.set(-5, 3, 70, placedState(GRANITE));
  return b;
}

describe('dig store', () => {
  it('saves and loads block grids per planet and version, under the block format marker', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), b = dug();
    await store.save('storm-1', 7, b, b.keys());
    await store.save('storm-10', 7, new BlockGrids(), []);
    const back = await store.load('storm-1', 7);
    expect(back.stale).toBe(0);
    expect(back.grids.keys().sort()).toEqual(b.keys().sort());
    for (const k of b.keys()) expect(firstDiff(back.grids.chunk(k)!, b.chunk(k)!)).toBe(-1);
    expect((await store.load('storm-10', 7)).grids.size).toBe(0);
    expect(DigStore.key('storm-1', 7, '0,1,1')).toBe('storm-1/7/blocks/0,1,1');
    expect(await kv.keys('storm-1/')).toContain(DigStore.key('storm-1', 7, '0,1,1'));
  });

  it('removes a chunk that has no block grid any more', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), b = dug();
    await store.save('moon-3', 7, b, b.keys());
    b.delete('0,1,1');
    await store.save('moon-3', 7, b, ['0,1,1']);
    expect((await store.load('moon-3', 7)).grids.keys()).toEqual(['-1,0,2']);
  });

  it('sets aside digs of another generator version and smooth-carving digs, and clears them on request', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), b = dug();
    await store.save('ice-9', 6, b, b.keys());
    // A smooth-carving dig grid: no format marker in its key, format byte 1.
    await kv.put('ice-9/7/0,1,1', new Uint8Array([1, 0, 0, 0, 0]));
    const now = await store.load('ice-9', 7);
    expect(now.grids.size).toBe(0);
    expect(now.stale).toBe(3);
    expect(now.corrupt).toEqual([]);
    expect(await store.clearStale('ice-9', 7)).toBe(3);
    expect((await store.load('ice-9', 7)).stale).toBe(0);
  });

  it('skips damaged entries and loads the rest', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), b = dug();
    await store.save('giant-2', 7, b, b.keys());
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
Expected: FAIL: `DigStore.key` has no `blocks` marker, the smooth-carving key is loaded rather than counted stale, and `save` reads `removal` from a block grid.

- [ ] **Step 3: Block grids in the store, the save queue and the chunk keys**

In `src/voxel/store.ts`, replace:

```ts
import { DigGrids, decodeChunk, encodeChunk, parseChunkKey } from './digGrid';

```

with:

```ts
import { BlockGrids, decodeChunk, encodeChunk, parseChunkKey } from './blocks';

```

In `src/voxel/store.ts`, replace:

```ts
export interface LoadedDigs {
  grids: DigGrids;
  /** Chunks saved under another generator version: set aside, not applied. */
  stale: number;
```

with:

```ts
export interface LoadedDigs {
  grids: BlockGrids;
  /** Chunks saved under another generator version or an older format (smooth-carving digs): set aside, not applied. */
  stale: number;
```

In `src/voxel/store.ts`, replace:

```ts

/** Dig grids per planet, keyed by planet id, generator version and chunk. */
export class DigStore {
```

with:

```ts

/** The key's format marker: block-state grids. Keys without it hold smooth-carving digs. */
const FORMAT = 'blocks';

/** Block grids per planet, keyed by planet id, generator version, format marker and chunk. */
export class DigStore {
```

In `src/voxel/store.ts`, replace:

```ts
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
```

with:

```ts
  static key(planetId: string, version: number, chunk: string): string {
    return `${planetId}/${version}/${FORMAT}/${chunk}`;
  }

  /** A key of this planet that is current: this generator version and the block format. */
  private static current(key: string, version: number): string | null {
    const p = key.split('/');
    return p.length === 4 && Number(p[1]) === version && p[2] === FORMAT ? p[3] : null;
  }

  async load(planetId: string, version: number): Promise<LoadedDigs> {
    const grids = new BlockGrids();
    const corrupt: string[] = [];
    let stale = 0;
    for (const key of await this.kv.keys(`${planetId}/`)) {
      const chunk = DigStore.current(key, version);
      if (chunk === null) {
        stale++;
```

In `src/voxel/store.ts`, replace:

```ts

  /** Writes the named chunks; a chunk without a dig grid any more is deleted. */
  async save(planetId: string, version: number, digs: DigGrids, chunks: Iterable<string>): Promise<void> {
    const entries: [string, Uint8Array | null][] = [];
    for (const chunk of chunks) {
      const c = digs.chunk(chunk);
      entries.push([DigStore.key(planetId, version, chunk), c ? encodeChunk(c) : null]);
    }
```

with:

```ts

  /** Writes the named chunks; a chunk without a block grid any more is deleted. */
  async save(planetId: string, version: number, blocks: BlockGrids, chunks: Iterable<string>): Promise<void> {
    const entries: [string, Uint8Array | null][] = [];
    for (const chunk of chunks) {
      const g = blocks.chunk(chunk);
      entries.push([DigStore.key(planetId, version, chunk), g ? encodeChunk(g) : null]);
    }
```

In `src/voxel/store.ts`, replace:

```ts

  async clearStale(planetId: string, version: number): Promise<number> {
    let n = 0;
    for (const key of await this.kv.keys(`${planetId}/`)) {
      if (Number(key.split('/')[1]) === version) continue;
      await this.kv.delete(key);
```

with:

```ts

  /** Deletes this planet's stale chunks (another version, or smooth-carving digs); returns how many. */
  async clearStale(planetId: string, version: number): Promise<number> {
    let n = 0;
    for (const key of await this.kv.keys(`${planetId}/`)) {
      if (DigStore.current(key, version) !== null) continue;
      await this.kv.delete(key);
```

In `src/voxel/saveQueue.ts`, replace:

```ts
import type { DigGrids } from './digGrid';
import type { DigStore } from './store';
```

with:

```ts
import type { BlockGrids } from './blocks';
import type { DigStore } from './store';
```

In `src/voxel/saveQueue.ts`, replace:

```ts
  version: number;
  digs: DigGrids;
  keys: Set<string>;
```

with:

```ts
  version: number;
  blocks: BlockGrids;
  keys: Set<string>;
```

In `src/voxel/saveQueue.ts`, replace:

```ts

  queue(id: string, version: number, digs: DigGrids, keys: Iterable<string>): void {
    let t = this.target;
    if (!t || t.digs !== digs) {
      if (t) void this.flushTarget(t);
      t = this.target = { id, version, digs, keys: new Set(), since: 0, timer: null, fails: 0 };
    }
```

with:

```ts

  queue(id: string, version: number, blocks: BlockGrids, keys: Iterable<string>): void {
    let t = this.target;
    if (!t || t.blocks !== blocks) {
      if (t) void this.flushTarget(t);
      t = this.target = { id, version, blocks, keys: new Set(), since: 0, timer: null, fails: 0 };
    }
```

In `src/voxel/saveQueue.ts`, replace:

```ts
    try {
      await ds.save(t.id, t.version, t.digs, keys);
      t.fails = 0;
```

with:

```ts
    try {
      await ds.save(t.id, t.version, t.blocks, keys);
      t.fails = 0;
```

In `src/voxel/saveQueue.ts`, replace:

```ts
  }
}

```

with:

```ts
  }
}
```

In `src/voxel/chunks.ts`, replace:

```ts
import type { HeightField } from '../planetgen/heightField';
import { chunkKey, columnKey } from './digGrid';
import { CHUNK, type Vec3 } from './solidity';
```

with:

```ts
import type { HeightField } from '../planetgen/heightField';
import { chunkKey, columnKey } from './blocks';
import { CHUNK, type Vec3 } from './solidity';
```

In `src/voxel/chunks.ts`, replace:

```ts
   * `dug` holds the column keys of dug columns; `dugChunks` the keys of chunks whose mesh reads a dig grid (see
   * DigGrids.meshKeys). Those are built out to the dug radius whatever their kind, so a cut that reaches below a dug
   * column's surface chunks still shows from as far as the column itself, rather than as a hole through its floor.
```

with:

```ts
   * `dug` holds the column keys of dug columns; `dugChunks` the keys of chunks whose mesh reads a dig grid (see
   * BlockGrids.meshKeys). Those are built out to the dug radius whatever their kind, so a cut that reaches below a dug
   * column's surface chunks still shows from as far as the column itself, rather than as a hole through its floor.
```

In `src/voxel/chunks.ts`, replace:

```ts
  return m;
}

```

with:

```ts
  return m;
}
```

In `src/viewer/carvable.ts`, replace:

```ts
import { holeMask, seamSkirt, type ChunkStreamer } from '../voxel/chunks';
import { columnKey } from '../voxel/digGrid';
import type { MeshData } from '../voxel/mesher';
```

with:

```ts
import { holeMask, seamSkirt, type ChunkStreamer } from '../voxel/chunks';
import { columnKey } from '../voxel/blocks';
import type { MeshData } from '../voxel/mesher';
```

In `src/viewer/carvable.ts`, replace:

```ts
    }
  }
}

```

with:

```ts
    }
  }
}
```

In `src/viewer/view3d.ts`, replace:

```ts
import { VoxelClient } from '../voxel/client';
import { columnKey, type DigGrids, type ToolId } from '../voxel/digGrid';
import { CHUNK as VOXEL_CHUNK, SolidityField, raycastSolid } from '../voxel/solidity';
```

with:

```ts
import { VoxelClient } from '../voxel/client';
import { columnKey, type BlockGrids as DigGrids } from '../voxel/blocks';
import type { ToolId } from '../voxel/tools';
import { CHUNK as VOXEL_CHUNK, SolidityField, raycastSolid } from '../voxel/solidity';
```

In `tests/voxel/saveQueue.test.ts`, replace:

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DigGrids } from '../../src/voxel/digGrid';
import { SaveQueue } from '../../src/voxel/saveQueue';
```

with:

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BROKEN, BlockGrids } from '../../src/voxel/blocks';
import { SaveQueue } from '../../src/voxel/saveQueue';
```

In `tests/voxel/saveQueue.test.ts`, replace:

```ts
  const ds = {
    save: (id: string, _v: number, _d: DigGrids, keys: Iterable<string>) =>
      new Promise<void>((resolve, reject) => {
```

with:

```ts
  const ds = {
    save: (id: string, _v: number, _d: BlockGrids, keys: Iterable<string>) =>
      new Promise<void>((resolve, reject) => {
```

In `tests/voxel/saveQueue.test.ts`, replace:

```ts
  it('runs flushes one after another', async () => {
    const f = fakeStore(), q = new SaveQueue(Promise.resolve(f.ds), opts()), d = new DigGrids();
    q.queue('a', 1, d, ['1,1,1']);
```

with:

```ts
  it('runs flushes one after another', async () => {
    const f = fakeStore(), q = new SaveQueue(Promise.resolve(f.ds), opts()), d = new BlockGrids();
    q.queue('a', 1, d, ['1,1,1']);
```

In `tests/voxel/saveQueue.test.ts`, replace:

```ts
  it('idle() waits for a flush that is still writing', async () => {
    const f = fakeStore(), q = new SaveQueue(Promise.resolve(f.ds), opts()), d = new DigGrids();
    q.queue('a', 1, d, ['1,1,1']);
```

with:

```ts
  it('idle() waits for a flush that is still writing', async () => {
    const f = fakeStore(), q = new SaveQueue(Promise.resolve(f.ds), opts()), d = new BlockGrids();
    q.queue('a', 1, d, ['1,1,1']);
```

In `tests/voxel/saveQueue.test.ts`, replace:

```ts
  it('puts the keys of a failed write back and writes them again', async () => {
    const f = fakeStore(), onNoSave = vi.fn(), q = new SaveQueue(Promise.resolve(f.ds), opts(onNoSave)), d = new DigGrids();
    q.queue('a', 1, d, ['1,1,1', '2,2,2']);
```

with:

```ts
  it('puts the keys of a failed write back and writes them again', async () => {
    const f = fakeStore(), onNoSave = vi.fn(), q = new SaveQueue(Promise.resolve(f.ds), opts(onNoSave)), d = new BlockGrids();
    q.queue('a', 1, d, ['1,1,1', '2,2,2']);
```

In `tests/voxel/saveQueue.test.ts`, replace:

```ts
  it('reports once a write keeps failing', async () => {
    const f = fakeStore(), onNoSave = vi.fn(), q = new SaveQueue(Promise.resolve(f.ds), opts(onNoSave)), d = new DigGrids();
    q.queue('a', 1, d, ['1,1,1']);
```

with:

```ts
  it('reports once a write keeps failing', async () => {
    const f = fakeStore(), onNoSave = vi.fn(), q = new SaveQueue(Promise.resolve(f.ds), opts(onNoSave)), d = new BlockGrids();
    q.queue('a', 1, d, ['1,1,1']);
```

In `tests/voxel/saveQueue.test.ts`, replace:

```ts
  it('writes during continuous cutting once the maximum wait passes', async () => {
    const f = fakeStore(), q = new SaveQueue(Promise.resolve(f.ds), opts()), d = new DigGrids();
    for (let i = 0; i < 12; i++) {
```

with:

```ts
  it('writes during continuous cutting once the maximum wait passes', async () => {
    const f = fakeStore(), q = new SaveQueue(Promise.resolve(f.ds), opts()), d = new BlockGrids();
    for (let i = 0; i < 12; i++) {
```

In `tests/voxel/saveQueue.test.ts`, replace:

```ts
    const onNoSave = vi.fn(), q = new SaveQueue(Promise.resolve(null), opts(onNoSave));
    q.queue('a', 1, new DigGrids(), ['1,1,1']);
    await q.flush();
```

with:

```ts
    const onNoSave = vi.fn(), q = new SaveQueue(Promise.resolve(null), opts(onNoSave));
    q.queue('a', 1, new BlockGrids(), ['1,1,1']);
    await q.flush();
```

In `tests/voxel/saveQueue.test.ts`, replace:

```ts
  it('counts grids put back after a failed write, so a reader can flush them before loading', async () => {
    const f = fakeStore(), q = new SaveQueue(Promise.resolve(f.ds), opts()), d = new DigGrids();
    q.queue('a', 1, d, ['1,1,1']);
```

with:

```ts
  it('counts grids put back after a failed write, so a reader can flush them before loading', async () => {
    const f = fakeStore(), q = new SaveQueue(Promise.resolve(f.ds), opts()), d = new BlockGrids();
    q.queue('a', 1, d, ['1,1,1']);
```

In `tests/voxel/saveQueue.test.ts`, replace:

```ts
  it('drain waits for grids put back after a failed write, on their backoff', async () => {
    const f = fakeStore(), q = new SaveQueue(Promise.resolve(f.ds), opts()), d = new DigGrids();
    q.queue('a', 1, d, ['1,1,1']);
```

with:

```ts
  it('drain waits for grids put back after a failed write, on their backoff', async () => {
    const f = fakeStore(), q = new SaveQueue(Promise.resolve(f.ds), opts()), d = new BlockGrids();
    q.queue('a', 1, d, ['1,1,1']);
```

In `tests/voxel/saveQueue.test.ts`, replace:

```ts
    const q = new SaveQueue(Promise.resolve(null), opts(onNoSave));
    q.queue('a', 1, new DigGrids(), ['1,1,1']);
    await q.flush();
    q.queue('a', 1, new DigGrids(), ['2,2,2']);
    await q.flush();
```

with:

```ts
    const q = new SaveQueue(Promise.resolve(null), opts(onNoSave));
    q.queue('a', 1, new BlockGrids(), ['1,1,1']);
    await q.flush();
    q.queue('a', 1, new BlockGrids(), ['2,2,2']);
    await q.flush();
```

In `tests/voxel/saveQueue.test.ts`, replace:

```ts
  it('writes a flush with every chunk in one backend call', async () => {
    const kv = new MemoryKv(), write = vi.spyOn(kv, 'write'), ds = new DigStore(kv), d = new DigGrids();
    d.raise(24, 40, 40, 200, 1);
    d.raise(-5, 3, 70, 255, 2);
    await ds.save('p', 1, d, d.keys());
```

with:

```ts
  it('writes a flush with every chunk in one backend call', async () => {
    const kv = new MemoryKv(), write = vi.spyOn(kv, 'write'), ds = new DigStore(kv), d = new BlockGrids();
    d.set(24, 40, 40, BROKEN);
    d.set(-5, 3, 70, BROKEN);
    await ds.save('p', 1, d, d.keys());
```

In `tests/voxel/saveQueue.test.ts`, replace:

```ts
  });
});

```

with:

```ts
  });
});
```

In `tests/voxel/chunks.test.ts`, replace:

```ts
import { ChunkStreamer, boxDistance, holeMask, seamSkirt } from '../../src/voxel/chunks';
import { columnKey } from '../../src/voxel/digGrid';

```

with:

```ts
import { ChunkStreamer, boxDistance, holeMask, seamSkirt } from '../../src/voxel/chunks';
import { columnKey } from '../../src/voxel/blocks';

```

In `tests/voxel/chunks.test.ts`, replace:

```ts
    expect(Math.max(...xs)).toBe((4 + 2) * 32);
  });
});

```

with:

```ts
    expect(Math.max(...xs)).toBe((4 + 2) * 32);
  });
});
```

In `tests/viewer/carvable.test.ts`, replace:

```ts
import { ChunkStreamer } from '../../src/voxel/chunks';
import { parseChunkKey } from '../../src/voxel/digGrid';
import type { MeshData } from '../../src/voxel/mesher';
```

with:

```ts
import { ChunkStreamer } from '../../src/voxel/chunks';
import { parseChunkKey } from '../../src/voxel/blocks';
import type { MeshData } from '../../src/voxel/mesher';
```

In `tests/viewer/carvable.test.ts`, replace:

```ts
    expect(calls).toEqual([]);
  });
});

```

with:

```ts
    expect(calls).toEqual([]);
  });
});
```

- [ ] **Step 4: Delete the dig grid**

```bash
git rm src/voxel/digGrid.ts tests/voxel/digGrid.test.ts
```

Then check nothing outside the 3D view still names it: `git grep -n "digGrid" -- src tests` must list only `src/viewer/main.ts` (rewired in Task 9).

- [ ] **Step 5: Run the tests to see them pass**

Run: `npx vitest run tests/voxel tests/viewer`
Expected: PASS. Then `npx vitest run`: all pass.

- [ ] **Step 6: Commit**

```bash
git add src/voxel/store.ts src/voxel/saveQueue.ts src/voxel/chunks.ts src/viewer/carvable.ts src/viewer/view3d.ts tests/voxel/store.test.ts tests/voxel/saveQueue.test.ts tests/voxel/chunks.test.ts tests/viewer/carvable.test.ts
git commit -m "feat(voxel): save block grids under a format marker; smooth-carving digs count as stale"
```

---

### Task 6: Aim ray

**Files:**
- Create: `src/voxel/aim.ts`
- Test: `tests/voxel/aim.test.ts`

**Interfaces:**
- Consumes: `raycastSolid`, `Vec3` (`solidity.ts`); `BlockPos` (Task 4); `TUNING.blockDig.reach`; `SolidityField.solidity` honouring block states (Task 3)
- Produces: `interface AimHit { block: BlockPos; normal: BlockPos; place: BlockPos; point: Vec3; dist: number }`; `aimBlock(field: { solidity(x: number, y: number, z: number): number }, o: Vec3, d: Vec3, reach?: number): AimHit | null`

The ray marches the collision query, so it stops on whatever is drawn: smooth ground, a cut face or a placed block. The hit block is the one holding the point just past the surface; the entered face is the slab the ray entered last (the classic slab test), and `place` is the cube in front of it.

- [ ] **Step 1: Write the failing test**

Create `tests/voxel/aim.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { GRANITE } from '../../src/geology/materials';
import { aimBlock } from '../../src/voxel/aim';
import { BROKEN, BlockGrids, placedState } from '../../src/voxel/blocks';
import { SolidityField } from '../../src/voxel/solidity';
import { FakeVolume, SEED, makeHeights } from './fixtures';

const heights = makeHeights();
const vol = new FakeVolume(heights);
const top = (x: number, z: number) => Math.floor(heights.height(x + 0.5, z + 0.5));
const DOWN = { x: 0, y: -1, z: 0 };

describe('aim', () => {
  it('hits the ground block below and its top face', () => {
    const f = new SolidityField(heights, vol, SEED);
    const h = heights.height(30.5, 30.5);
    const a = aimBlock(f, { x: 30.5, y: h + 3, z: 30.5 }, DOWN)!;
    expect(a.block).toEqual({ x: 30, y: Math.floor(h), z: 30 });
    expect(a.normal).toEqual({ x: 0, y: 1, z: 0 });
    expect(a.place).toEqual({ x: 30, y: Math.floor(h) + 1, z: 30 });
    expect(a.dist).toBeCloseTo(3, 2);
  });

  it('reaches only blockDig.reach', () => {
    const f = new SolidityField(heights, vol, SEED);
    const h = heights.height(30.5, 30.5);
    expect(aimBlock(f, { x: 30.5, y: h + 8, z: 30.5 }, DOWN)).toBeNull();
    expect(aimBlock(f, { x: 30.5, y: h + 8, z: 30.5 }, DOWN, 9)).not.toBeNull();
  });

  it('hits a cut face side on, and the block behind it', () => {
    const blocks = new BlockGrids(), y = top(30, 30) - 1;
    for (let x = 28; x <= 31; x++) blocks.set(x, y, 30, BROKEN);
    const f = new SolidityField(heights, vol, SEED, blocks);
    const a = aimBlock(f, { x: 28.2, y: y + 0.5, z: 30.5 }, { x: 1, y: 0, z: 0 })!;
    expect(a.block).toEqual({ x: 32, y, z: 30 });
    expect(a.normal).toEqual({ x: -1, y: 0, z: 0 });
    expect(a.place).toEqual({ x: 31, y, z: 30 });
    expect(a.point.x).toBeCloseTo(32, 3);
  });

  it('hits a placed block in the air on the face it looks at', () => {
    const blocks = new BlockGrids(), y = top(30, 30) + 3;
    blocks.set(30, y, 30, placedState(GRANITE));
    const f = new SolidityField(heights, vol, SEED, blocks);
    const a = aimBlock(f, { x: 30.5, y: y + 0.5, z: 26 }, { x: 0, y: 0, z: 1 })!;
    expect(a.block).toEqual({ x: 30, y, z: 30 });
    expect(a.normal).toEqual({ x: 0, y: 0, z: -1 });
    expect(a.place).toEqual({ x: 30, y, z: 29 });
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/voxel/aim.test.ts`
Expected: FAIL, the suite cannot load `../../src/voxel/aim`.

- [ ] **Step 3: Write aim.ts**

Create `src/voxel/aim.ts`:

```ts
import { TUNING as T } from '../data/tuning';
import { raycastSolid, type Vec3 } from './solidity';
import type { BlockPos } from './tools';

/** Where the hand tool points (block-digging design, section 4). */
export interface AimHit {
  /** The block the ray hits first: the one holding the surface it reached (smooth ground, a cut face or a placed block). */
  block: BlockPos;
  /** The face the ray entered that block through, as a unit step on one axis. */
  normal: BlockPos;
  /** The cube in front of that face, where a placed block goes. */
  place: BlockPos;
  /** The surface point hit, and its distance from the eye. */
  point: Vec3;
  dist: number;
}

/**
 * The first block a ray from `o` along unit direction `d` hits within `reach`, and the face it entered through. The
 * ray marches the collision query, so it hits what is drawn. Null when it hits nothing or reaches unloaded ground.
 */
export function aimBlock(
  field: { solidity(x: number, y: number, z: number): number }, o: Vec3, d: Vec3, reach: number = T.blockDig.reach,
): AimHit | null {
  const hit = raycastSolid(field, o, d, reach);
  if (!hit) return null;
  // The block holding the point just past the surface along the ray.
  const e = 1e-4;
  const b = [Math.floor(hit.x + d.x * e), Math.floor(hit.y + d.y * e), Math.floor(hit.z + d.z * e)];
  const oa = [o.x, o.y, o.z], da = [d.x, d.y, d.z];
  // The face the ray came in by: the slab it entered last.
  let axis = -1, last = -Infinity;
  for (let a = 0; a < 3; a++) {
    if (da[a] === 0) continue;
    const t = ((da[a] > 0 ? b[a] : b[a] + 1) - oa[a]) / da[a];
    if (t > last) [last, axis] = [t, a];
  }
  if (axis < 0 || last < 0) {
    // The eye is inside the block: the face against the view.
    axis = 0;
    for (let a = 1; a < 3; a++) if (Math.abs(da[a]) > Math.abs(da[axis])) axis = a;
  }
  const n = [0, 0, 0];
  n[axis] = da[axis] > 0 ? -1 : 1;
  return {
    block: { x: b[0], y: b[1], z: b[2] },
    normal: { x: n[0], y: n[1], z: n[2] },
    place: { x: b[0] + n[0], y: b[1] + n[1], z: b[2] + n[2] },
    point: { x: hit.x, y: hit.y, z: hit.z },
    dist: hit.dist,
  };
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `npx vitest run tests/voxel/aim.test.ts`
Expected: PASS, 4 tests.

- [ ] **Step 5: Commit**

```bash
git add src/voxel/aim.ts tests/voxel/aim.test.ts
git commit -m "feat(voxel): aim ray to the first block and the face it entered"
```

---

### Task 7: Drops, pickup and the stock

**Files:**
- Create: `src/voxel/drops.ts`, `src/voxel/stock.ts`
- Modify: `src/voxel/store.ts` (the stock, saved under the planet id)
- Test: `tests/voxel/drops.test.ts`, `tests/voxel/stock.test.ts`; add one test to `tests/voxel/store.test.ts`

**Interfaces:**
- Consumes: Task 4 `BrokenBlock`; `oreSlot`; `TUNING.blockDig` (`dropLife`, `dropSize`, `dropPop`, `dropSpin`, `pickupRadius`, `pickupTime`)
- Produces:
  - `drops.ts`: `interface Drop { id; kind: 'block' | 'ore'; material; slot; tonnes; x; y; z; vy; age; resting: boolean; spin; flight: number; from: Vec3 }`; `interface Pickup { kind: 'block' | 'ore'; material: number; slot: number; tonnes: number }`; `class Drops { readonly items: Drop[]; constructor(solidity: (x: number, y: number, z: number) => number, gravity: number); spawn(b: BrokenBlock): void; step(dt: number, eye: Vec3): Pickup[] }`
  - `stock.ts`: `class Stock { readonly ore: number[]; add(p: Pickup): void; addBlocks(material: number, n: number): void; count(material: number): number; take(material: number): boolean; materials(): number[]; encode(): Uint8Array; static decode(bytes: Uint8Array): Stock }`
  - `store.ts`: `DigStore.stockKey(planetId: string): string` → `"<planet>#stock"` (no `/`, so it never counts among the planet's chunks); `loadStock(planetId): Promise<Stock>` (empty when missing or corrupt); `saveStock(planetId, stock: Stock): Promise<void>`

- [ ] **Step 1: Write the failing tests**

Create `tests/voxel/drops.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { GRANITE, SANDSTONE, packOre } from '../../src/geology/materials';
import { Drops } from '../../src/voxel/drops';
import type { BrokenBlock } from '../../src/voxel/tools';

/** Flat ground: solid below y = 10, except a hole at x 20–21 that `open` can make. */
function world() {
  const w = { open: false };
  const solidity = (x: number, y: number, _z: number) => (w.open && x >= 20 && x < 21 ? -1 : y < 10 ? 1 : -1);
  return { w, solidity };
}
const far = { x: 500, y: 500, z: 500 };
const block = (over: Partial<BrokenBlock> = {}): BrokenBlock => ({ x: 20, y: 12, z: 5, material: GRANITE, ore: 0, tonnes: 0, drops: true, ...over });
const run = (d: Drops, seconds: number, eye = far) => {
  const got = [];
  for (let t = 0; t < seconds; t += 1 / 60) got.push(...d.step(1 / 60, eye));
  return got;
};

describe('drops', () => {
  it('drops one block item, and an ore lump for an ore block', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6);
    d.spawn(block());
    d.spawn(block({ material: SANDSTONE, ore: packOre(2, 9), tonnes: 0.4 }));
    d.spawn(block({ drops: false }));
    expect(d.items.map((i) => i.kind)).toEqual(['block', 'block', 'ore']);
    expect(d.items[2]).toMatchObject({ slot: 2, tonnes: 0.4, material: SANDSTONE });
  });

  it('falls under gravity and rests on the ground, and falls again when the ground goes', () => {
    const { w, solidity } = world(), d = new Drops(solidity, 3.8);
    d.spawn(block());
    run(d, 4);
    const i = d.items[0];
    expect(i.resting).toBe(true);
    expect(i.y - T.blockDig.dropSize / 2).toBeGreaterThanOrEqual(10);
    expect(i.y - T.blockDig.dropSize / 2).toBeLessThan(10.05);
    w.open = true;
    run(d, 0.5);
    expect(i.resting).toBe(false);
    expect(i.y).toBeLessThan(10);
  });

  it('vanishes after dropLife', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6);
    d.spawn(block());
    d.step(T.blockDig.dropLife - 1, far);
    expect(d.items).toHaveLength(1);
    d.step(1, far);
    expect(d.items).toHaveLength(0);
  });

  it('flies to a camera within pickupRadius over pickupTime and is collected', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6);
    d.spawn(block());
    run(d, 3);
    const lying = d.items[0];
    const eye = { x: lying.x + T.blockDig.pickupRadius + 0.1, y: lying.y, z: lying.z };
    expect(run(d, 0.5, eye)).toEqual([]);
    const near = { x: lying.x + T.blockDig.pickupRadius - 0.1, y: lying.y, z: lying.z };
    expect(d.step(T.blockDig.pickupTime / 2, near)).toEqual([]);
    expect(d.items[0].x).toBeGreaterThan(lying.from.x);
    expect(d.step(T.blockDig.pickupTime, near)).toEqual([{ kind: 'block', material: GRANITE, slot: 0, tonnes: 0 }]);
    expect(d.items).toHaveLength(0);
  });
});
```

Create `tests/voxel/stock.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { GRANITE, SANDSTONE } from '../../src/geology/materials';
import { Stock } from '../../src/voxel/stock';

describe('stock', () => {
  it('counts blocks per material and ore per commodity', () => {
    const s = new Stock();
    s.add({ kind: 'block', material: GRANITE, slot: 0, tonnes: 0 });
    s.add({ kind: 'block', material: GRANITE, slot: 0, tonnes: 0 });
    s.add({ kind: 'block', material: SANDSTONE, slot: 0, tonnes: 0 });
    s.add({ kind: 'ore', material: SANDSTONE, slot: 2, tonnes: 0.25 });
    expect(s.count(GRANITE)).toBe(2);
    expect(s.materials()).toEqual([SANDSTONE, GRANITE].sort((a, b) => a - b));
    expect(s.ore[1]).toBeCloseTo(0.25, 12);
  });

  it('places from stock one block at a time, never ore', () => {
    const s = new Stock();
    s.addBlocks(GRANITE, 1);
    expect(s.take(GRANITE)).toBe(true);
    expect(s.take(GRANITE)).toBe(false);
    expect(s.materials()).toEqual([]);
  });

  it('saves and loads', () => {
    const s = new Stock();
    s.addBlocks(GRANITE, 3);
    s.ore[0] = 1.5;
    const back = Stock.decode(s.encode());
    expect(back.count(GRANITE)).toBe(3);
    expect(back.ore).toEqual([1.5]);
    expect(() => Stock.decode(new TextEncoder().encode('{"v":2}'))).toThrow(/corrupt/);
  });
});
```

In `tests/voxel/store.test.ts`, add the import `import { Stock } from '../../src/voxel/stock';` after the `blocks` import, and add this test before `it('has no IndexedDB backend where the browser has none'`:

```ts
  it('keeps the stock under the planet id, apart from its chunks', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), b = dug();
    await store.save('moon-1', 7, b, b.keys());
    expect((await store.loadStock('moon-1')).materials()).toEqual([]);
    const s = new Stock();
    s.addBlocks(GRANITE, 4);
    s.ore[1] = 2.5;
    await store.saveStock('moon-1', s);
    const back = await store.loadStock('moon-1');
    expect(back.count(GRANITE)).toBe(4);
    expect(back.ore[1]).toBe(2.5);
    expect((await store.load('moon-1', 7)).stale).toBe(0);
    await kv.put(DigStore.stockKey('moon-1'), new Uint8Array([1, 2, 3]));
    expect((await store.loadStock('moon-1')).materials()).toEqual([]);
  });
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run tests/voxel/drops.test.ts tests/voxel/stock.test.ts tests/voxel/store.test.ts`
Expected: FAIL: the suites cannot load `../../src/voxel/drops` and `../../src/voxel/stock`.

- [ ] **Step 3: Write drops.ts and stock.ts**

Create `src/voxel/drops.ts`:

```ts
import { TUNING as T } from '../data/tuning';
import { oreSlot } from '../geology/materials';
import type { Vec3 } from './solidity';
import type { BrokenBlock } from './tools';

/** An item a broken block dropped (block-digging design, section 6). Drops are not saved. */
export interface Drop {
  id: number;
  /** A block of its material, or an ore lump carrying tonnes of its commodity. */
  kind: 'block' | 'ore';
  material: number;
  /** Ore slot (1 to 15) of an ore lump; 0 for a block. */
  slot: number;
  tonnes: number;
  x: number;
  y: number;
  z: number;
  vy: number;
  /** Seconds since it dropped. */
  age: number;
  resting: boolean;
  /** Its turn about the vertical, radians. */
  spin: number;
  /** Seconds since it started flying to the camera; −1 while it lies. */
  flight: number;
  from: Vec3;
}

/** What a pickup adds to the stock. */
export interface Pickup {
  kind: 'block' | 'ore';
  material: number;
  slot: number;
  tonnes: number;
}

/**
 * The drops lying in the world: they pop out of their block, fall under the planet's gravity, rest on the first solid
 * surface, turn slowly, vanish after dropLife, and fly to the camera over pickupTime once it comes within pickupRadius.
 */
export class Drops {
  readonly items: Drop[] = [];
  private next = 1;

  constructor(private readonly solidity: (x: number, y: number, z: number) => number, private readonly gravity: number) {}

  /** A block item for every broken block that keeps its drops, and an ore lump for one that held ore. */
  spawn(b: BrokenBlock): void {
    if (!b.drops) return;
    const make = (kind: Drop['kind'], dx: number, slot: number, tonnes: number) => {
      const x = b.x + 0.5 + dx, y = b.y + 0.5, z = b.z + 0.5;
      this.items.push({
        id: this.next++, kind, material: b.material, slot, tonnes, x, y, z, vy: T.blockDig.dropPop, age: 0, resting: false,
        spin: (b.x * 0.7 + b.z * 1.3) % (2 * Math.PI), flight: -1, from: { x, y, z },
      });
    };
    make('block', 0, 0, 0);
    const slot = oreSlot(b.ore);
    if (b.tonnes > 0 && slot > 0) make('ore', 0.25, slot, b.tonnes);
  }

  /** Moves every drop on by dt seconds; returns the drops that reached the camera this step. */
  step(dt: number, eye: Vec3): Pickup[] {
    const b = T.blockDig, half = b.dropSize / 2, got: Pickup[] = [];
    // Unknown solidity (NaN: tiles not loaded) counts as ground, so nothing falls through unloaded rock.
    const ground = (x: number, y: number, z: number) => !(this.solidity(x, y, z) <= 0);
    for (let i = this.items.length - 1; i >= 0; i--) {
      const d = this.items[i];
      d.age += dt;
      if (d.age >= b.dropLife) {
        this.items.splice(i, 1);
        continue;
      }
      d.spin += b.dropSpin * dt;
      if (d.flight < 0 && Math.hypot(d.x - eye.x, d.y - eye.y, d.z - eye.z) <= b.pickupRadius) {
        d.flight = 0;
        d.from = { x: d.x, y: d.y, z: d.z };
      }
      if (d.flight >= 0) {
        d.flight += dt;
        const t = Math.min(1, d.flight / b.pickupTime);
        d.x = d.from.x + (eye.x - d.from.x) * t;
        d.y = d.from.y + (eye.y - d.from.y) * t;
        d.z = d.from.z + (eye.z - d.from.z) * t;
        if (t >= 1) {
          this.items.splice(i, 1);
          got.push({ kind: d.kind, material: d.material, slot: d.slot, tonnes: d.tonnes });
        }
        continue;
      }
      if (d.resting) {
        // Ground broken away under a resting drop lets it fall again.
        if (!ground(d.x, d.y - half - 0.02, d.z)) d.resting = false;
        else continue;
      }
      d.vy -= this.gravity * dt;
      const y = d.y + d.vy * dt;
      if (d.vy < 0 && ground(d.x, y - half, d.z)) {
        // Rest on the surface: climb back out of the ground in small steps.
        let top = y;
        for (let k = 0; k < 40 && ground(d.x, top - half, d.z); k++) top += 0.025;
        d.y = top;
        d.vy = 0;
        d.resting = true;
      } else d.y = y;
    }
    return got;
  }
}
```

Create `src/voxel/stock.ts`:

```ts
import type { Pickup } from './drops';

/** The player's stock (block-digging design, section 6): blocks per material and ore tonnes per commodity. */
export class Stock {
  private readonly blocks = new Map<number, number>();
  /** Tonnes per commodity, by ore slot − 1. */
  readonly ore: number[] = [];

  add(p: Pickup): void {
    if (p.kind === 'block') this.addBlocks(p.material, 1);
    else if (p.slot > 0) this.ore[p.slot - 1] = (this.ore[p.slot - 1] ?? 0) + p.tonnes;
  }

  addBlocks(material: number, n: number): void {
    this.blocks.set(material, (this.blocks.get(material) ?? 0) + n);
  }

  count(material: number): number {
    return this.blocks.get(material) ?? 0;
  }

  /** Takes one block of a material; false when there is none. */
  take(material: number): boolean {
    const n = this.count(material);
    if (n <= 0) return false;
    if (n === 1) this.blocks.delete(material);
    else this.blocks.set(material, n - 1);
    return true;
  }

  /** Materials in stock, by material id: keys 1 to 9 choose the first nine. Ore lumps cannot be placed. */
  materials(): number[] {
    return [...this.blocks.keys()].sort((a, b) => a - b);
  }

  /** JSON in UTF-8: blocks as [material, count] pairs and ore tonnes by slot. */
  encode(): Uint8Array {
    const ore = Array.from({ length: this.ore.length }, (_, i) => this.ore[i] ?? 0);
    return new TextEncoder().encode(JSON.stringify({ v: 1, blocks: this.materials().map((m) => [m, this.count(m)]), ore }));
  }

  static decode(bytes: Uint8Array): Stock {
    const j = JSON.parse(new TextDecoder().decode(bytes)) as { v: number; blocks: [number, number][]; ore: number[] };
    if (j.v !== 1 || !Array.isArray(j.blocks) || !Array.isArray(j.ore)) throw new Error('Stock is corrupt');
    const s = new Stock();
    for (const [m, n] of j.blocks) if (Number.isInteger(m) && Number.isInteger(n) && n > 0) s.addBlocks(m, n);
    j.ore.forEach((t, i) => (s.ore[i] = Number(t) || 0));
    return s;
  }
}
```

- [ ] **Step 4: Save the stock beside the blocks**

In `src/voxel/store.ts`, replace:

```ts
import { BlockGrids, decodeChunk, encodeChunk, parseChunkKey } from './blocks';

```

with:

```ts
import { BlockGrids, decodeChunk, encodeChunk, parseChunkKey } from './blocks';
import { Stock } from './stock';

```

In `src/voxel/store.ts`, replace:

```ts

/** Block grids per planet, keyed by planet id, generator version, format marker and chunk. */
export class DigStore {
```

with:

```ts

/**
 * Block grids per planet, keyed by planet id, generator version, format marker and chunk, and each planet's stock,
 * keyed by planet id alone (no "/", so it never shows among the planet's chunks).
 */
export class DigStore {
```

In `src/voxel/store.ts`, replace:

```ts
    return `${planetId}/${version}/${FORMAT}/${chunk}`;
  }
```

with:

```ts
    return `${planetId}/${version}/${FORMAT}/${chunk}`;
  }

  static stockKey(planetId: string): string {
    return `${planetId}#stock`;
  }
```

In `src/voxel/store.ts`, replace:

```ts
    return n;
  }
}

```

with:

```ts
    return n;
  }

  /** The planet's stock; empty when none was saved or it does not decode. */
  async loadStock(planetId: string): Promise<Stock> {
    const bytes = await this.kv.get(DigStore.stockKey(planetId));
    if (!bytes) return new Stock();
    try {
      return Stock.decode(bytes);
    } catch {
      return new Stock();
    }
  }

  async saveStock(planetId: string, stock: Stock): Promise<void> {
    await this.kv.put(DigStore.stockKey(planetId), stock.encode());
  }
}
```

- [ ] **Step 5: Run them to see them pass**

Run: `npx vitest run tests/voxel/drops.test.ts tests/voxel/stock.test.ts tests/voxel/store.test.ts`
Expected: PASS, 4 + 3 + 6 tests. Then `npx vitest run`: all pass.

- [ ] **Step 6: Commit**

```bash
git add src/voxel/drops.ts src/voxel/stock.ts src/voxel/store.ts tests/voxel/drops.test.ts tests/voxel/stock.test.ts tests/voxel/store.test.ts
git commit -m "feat(voxel): drops that fall, rest and fly to the camera, and a saved stock"
```

---

### Task 8: Terrain shader: no fresh-cut look, block edges and cracks

**Files:**
- Modify: `src/render/terrainShader.ts`, `src/render/terrainMaterial.ts`, `src/render/chunkGeometry.ts` (one comment)
- Modify: `src/data/tuning.ts` (`carvedLook`: remove `freshBright`, `freshMax`, `markStrength`; add `edgeWidth`, `edgeDark`)
- Test: `tests/render/terrainMaterial.test.ts`

**Interfaces:**
- Consumes: `MeshData.cut` from Task 3 (x: 1 on cut and placed faces, y: cave amount); `TUNING.blockDig.crackStages`
- Produces: `WorldUniforms.uEdge: { value: THREE.Vector2 }` (line width in metres, darkness) and `WorldUniforms.uCrack: { value: THREE.Vector4 }` (low corner of the block being broken, and its crack stage, 0 for none); `uFresh`, `uMark` and the `uSlotTrue` slot uniform are gone; program cache key `terrain-look-5`

Block faces wear the planet-tinted look of their material (`uSlotCol`), projected flat by the existing three-sided projection (a flat face picks its own plane), with no dust or ripples (`bare` is the block-face flag or the cave amount) and ore glints as before. Edge darkening uses the distance to the nearest whole metre on the face's two in-plane axes; cracks are the valleys of two octaves of the shared value noise, so neither adds a Voronoi call (the compile discipline: one per pixel).

- [ ] **Step 1: Write the failing tests**

In `tests/render/terrainMaterial.test.ts`, replace:

```ts
    expect(count(FRAGMENT_COLOUR, 'fbm(')).toBe(9);
    expect(count(FRAGMENT_COLOUR, 'vn(')).toBe(8);
    expect(count(FRAGMENT_COLOUR, 'vor(')).toBe(1);
```

with:

```ts
    expect(count(FRAGMENT_COLOUR, 'fbm(')).toBe(9);
    expect(count(FRAGMENT_COLOUR, 'vn(')).toBe(9);
    expect(count(FRAGMENT_COLOUR, 'vor(')).toBe(1);
```

In `tests/render/terrainMaterial.test.ts`, replace:

```ts

  it('blends tool marks by weight and roughens the fresh edge, so no category is interpolated as a number', () => {
    expect(FRAGMENT_COLOUR).not.toMatch(/vCut\.z < /);
    expect(FRAGMENT_COLOUR).toContain('float freshE = clamp(');
    expect(FRAGMENT_COLOUR).not.toMatch(/uSlotTrue\[\d\]\*uFresh, vCut\.x\)/);
    // Plane-free noise (no P-based fields) and a wandering outer limit; the bump blends by the smooth amount.
    const fe = FRAGMENT_COLOUR.slice(FRAGMENT_COLOUR.indexOf('float freshE'), FRAGMENT_COLOUR.indexOf('float bare'));
    expect(fe).not.toMatch(/\bH\b|nB|nA|\bP\b/);
    expect(fe).toContain('smoothstep(0.0, 0.35, vCut.x + 0.3 * (dz - 0.5))');
    expect(FRAGMENT_COLOUR).toContain('smoothstep(0.0, 1.0, vCut.x)');
    expect(FRAGMENT_COLOUR).toContain('bumpH = (A1 - 0.5)*0.25');
  });

  it('caps the brightest channel of every fresh-cut colour, keeping its hue', () => {
    const world = createWorldUniforms(WORLD_LOOKS.storm);
    expect(world.uFresh.value).toBe(1);
    const m = createTerrainMaterial(world, [SALT, SAND, REGOLITH], 'storm');
    const sh = shaderOf();
    m.onBeforeCompile(sh as never, undefined as never);
    for (const c of sh.uniforms.uSlotTrue.value as THREE.Vector3[]) expect(Math.max(c.x, c.y, c.z)).toBeLessThanOrEqual(T.carvedLook.freshMax + 1e-6);
  });

  it('reads the cut and glint attributes and the true slot colours', () => {
    const sh = shaderOf();
```

with:

```ts

  it('has no fresh-cut tint or tool marks: block faces wear the look of their material', () => {
    expect(FRAGMENT_COLOUR).not.toMatch(/freshE|uFresh|uMark|uSlotTrue|mkS|mkC/);
    expect(FRAGMENT_HEAD).not.toMatch(/uSlotTrue|uFresh|uMark/);
    expect(FRAGMENT_COLOUR).toContain('float bare = max(vCut.x, vCut.y);');
    expect(FRAGMENT_COLOUR).toContain('bumpH = (A1 - 0.5)*0.25');
  });

  it('darkens block edges on cut and placed faces only, and draws cracks inside the block being broken', () => {
    expect(FRAGMENT_HEAD).toContain('uniform vec2 uEdge; uniform vec4 uCrack;');
    expect(FRAGMENT_COLOUR).toContain('vec3 fe = abs(fract(vWp + 0.5) - 0.5);');
    expect(FRAGMENT_COLOUR).toContain('step(0.5, vCut.x)');
    expect(FRAGMENT_COLOUR).toContain('vec3 cq = vWp - uCrack.xyz;');
    // Cracks and edges add no Voronoi call: one per pixel stays the rule.
    expect(FRAGMENT_COLOUR.split('vor(').length - 1).toBe(1);
    const world = createWorldUniforms(WORLD_LOOKS.storm);
    expect(world.uEdge.value.x).toBe(T.carvedLook.edgeWidth);
    expect(world.uEdge.value.y).toBe(T.carvedLook.edgeDark);
    expect(world.uCrack.value.w).toBe(0);
  });

  it('reads the cut and glint attributes', () => {
    const sh = shaderOf();
```

In `tests/render/terrainMaterial.test.ts`, replace:

```ts
    expect(sh.vertexShader).toContain('vWn = normalize(mat3(modelMatrix) * objectNormal)');
    expect(sh.fragmentShader).toContain('uniform vec3 uSlotTrue[8]');
    expect(sh.fragmentShader).toContain('discard');
```

with:

```ts
    expect(sh.vertexShader).toContain('vWn = normalize(mat3(modelMatrix) * objectNormal)');
    expect(sh.fragmentShader).not.toContain('uSlotTrue');
    expect(sh.fragmentShader).toContain('discard');
```

In `tests/render/terrainMaterial.test.ts`, replace:

```ts
    const surface = createTerrainMaterial(world, [REGOLITH], 'storm', hole, -1);
    expect(grid.customProgramCacheKey()).toBe('terrain-look-4');
    expect(carved.customProgramCacheKey()).toBe('terrain-look-4');
    expect(surface.customProgramCacheKey()).toBe('terrain-look-4');
    const sg = shaderOf(), sc = shaderOf(), ss = shaderOf();
```

with:

```ts
    const surface = createTerrainMaterial(world, [REGOLITH], 'storm', hole, -1);
    expect(grid.customProgramCacheKey()).toBe('terrain-look-5');
    expect(carved.customProgramCacheKey()).toBe('terrain-look-5');
    expect(surface.customProgramCacheKey()).toBe('terrain-look-5');
    const sg = shaderOf(), sc = shaderOf(), ss = shaderOf();
```

In `tests/render/terrainMaterial.test.ts`, replace:

```ts
    expect(sc.uniforms.uHole).toBeDefined();
    expect((sg.uniforms.uSlotTrue.value as THREE.Vector3[]).length).toBe(8);
    expect(sg.uniforms.uFresh).toBe(world.uFresh);
    expect(hole.uHole.value.image.width).toBe(4);
```

with:

```ts
    expect(sc.uniforms.uHole).toBeDefined();
    expect((sg.uniforms.uSlotCol.value as THREE.Vector3[]).length).toBe(8);
    expect(sg.uniforms.uCrack).toBe(world.uCrack);
    expect(hole.uHole.value.image.width).toBe(4);
```

In `tests/render/terrainMaterial.test.ts`, replace:

```ts
    expect(typeof addHoleTestFor).toBe('function');
  });
});

```

with:

```ts
    expect(typeof addHoleTestFor).toBe('function');
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run tests/render/terrainMaterial.test.ts`
Expected: FAIL: the fragment code still has `freshE`, `uFresh`, `uMark` and `uSlotTrue`; `uEdge` and `uCrack` are missing; the cache key is `terrain-look-4`; `vn(` appears 8 times.

- [ ] **Step 3: Change the shader and the material**

In `src/render/terrainShader.ts`, replace:

```ts
export const FRAGMENT_HEAD = /* glsl */ `
uniform vec3 uSlotCol[8]; uniform vec3 uSlotTrue[8]; uniform float uSlotPat[8]; uniform float uSlotRelief[8];
uniform float uTiny; uniform float uBump; uniform vec2 uWind;
uniform float uFresh; uniform float uMark; uniform float uGlintScale;
uniform float uGlintSize; uniform float uGlintDensity;
uniform sampler2D uHole; uniform vec4 uHoleRect; uniform float uHoleOn;
```

with:

```ts
export const FRAGMENT_HEAD = /* glsl */ `
uniform vec3 uSlotCol[8]; uniform float uSlotPat[8]; uniform float uSlotRelief[8];
uniform float uTiny; uniform float uBump; uniform vec2 uWind;
uniform float uGlintScale; uniform float uGlintSize; uniform float uGlintDensity;
uniform vec2 uEdge; uniform vec4 uCrack;
uniform sampler2D uHole; uniform vec4 uHoleRect; uniform float uHoleOn;
```

In `src/render/terrainShader.ts`, replace:

```ts
const W = (i: number) => `${i < 4 ? 'vW0' : 'vW1'}.${'xyzw'[i % 4]}`;
/** A slot's colour: the planet-tinted look, or its true brighter colour on fresh-cut rock. */
const C = (i: number) => `mix(uSlotCol[${i}], uSlotTrue[${i}]*uFresh, freshE)`;

```

with:

```ts
const W = (i: number) => `${i < 4 ? 'vW0' : 'vW1'}.${'xyzw'[i % 4]}`;
/** A slot's colour: the planet-tinted look, on smooth ground and block faces alike. */
const C = (i: number) => `uSlotCol[${i}]`;

```

In `src/render/terrainShader.ts`, replace:

```ts
float H = fbm(P*4.0);
// Fresh cut, roughened: the interpolated amount is sharpened round its middle and pushed about by noise at two
// scales, so the edge of cut rock wanders and never follows the triangle edges of the 1 m lattice. The noise is
// plane-free (two skewed planar coordinates, each blind along a different wall direction), so the projection patches
// cannot flip a pixel between weathered and fresh; its outer limit wanders too, instead of a straight contour.
vec2 fq = vec2(vWp.x - 0.62*vWp.y, vWp.z + 0.77*vWp.y);
float freshE = clamp((vCut.x - 0.5) * 2.5 + (vn(fq * 1.3 + 31.7) - 0.5) * 1.6 + (dz - 0.5) * 0.8 + 0.5, 0.0, 1.0)
  * smoothstep(0.0, 0.35, vCut.x + 0.3 * (dz - 0.5));
// Bare rock: fresh cuts and natural cave walls carry no surface dust.
float bare = max(freshE, vCut.y);
mat2 rot = mat2(0.8,0.6,-0.6,0.8);
```

with:

```ts
float H = fbm(P*4.0);
// Bare rock: cut and placed block faces (vCut.x) and natural cave walls (vCut.y) carry no surface dust.
float bare = max(vCut.x, vCut.y);
mat2 rot = mat2(0.8,0.6,-0.6,0.8);
```

In `src/render/terrainShader.ts`, replace:

```ts
vec2 v = vor(vin);
if(pat < 0.5){ col = mix(col, vUnder.rgb, vUnder.a * (1.0 - freshE)); col *= 0.88 + 0.24*B1;
  float peb = 1.0-smoothstep(0.05,0.16,v.x);
```

with:

```ts
vec2 v = vor(vin);
if(pat < 0.5){ col = mix(col, vUnder.rgb, vUnder.a); col *= 0.88 + 0.24*B1;
  float peb = 1.0-smoothstep(0.05,0.16,v.x);
```

In `src/render/terrainShader.ts`, replace:

```ts
  col *= 0.95 + 0.07*B1; col = mix(col, col*0.75, fr*0.7); col += 0.25*pow(vn(P*9.0),14.0)*near; bumpH = -fr*0.08 + B2*0.2; }
// Tool marks on fresh-cut rock, from the shared noise: laser cups, broad smooth curves from the borer and the
// vehicle, and shattered faces from a charge. The curves' direction is not fixed: two slow waves (about 50 m across)
// add to the phase a slope as large as the base one, so the band direction swings right round across the world and
// pits a few tens of metres apart get different directions; A1 and B1 then bend each band by a further 15-20 degrees.
// The kinds arrive as weights premultiplied by fresh (vCut.z curves, vCut.w shattered, the rest of fresh laser cups),
// so the share of each is a ratio that interpolates smoothly and never passes through another tool's marks.
float mkS = vCut.z / max(vCut.x, 1e-4), mkC = vCut.w / max(vCut.x, 1e-4), mkL = max(0.0, 1.0 - mkS - mkC);
float mk = mkL * -0.1 * (1.0 - smoothstep(0.0, 0.3, length(nC)))
  + mkS * 0.08 * sin(dot(vWp, vec3(0.9, 1.3, 0.7)) * 1.2 + 12.0 * (sin(dot(vWp, vec3(0.083, 0.031, 0.079)) + 1.7) + sin(dot(vWp, vec3(-0.061, 0.088, 0.072)) + 4.1)) + 6.0 * A1 + 3.0 * B1)
  + mkC * (0.18 * (H - 0.5) + 0.1 * (abs(fract(A2 * 5.0) - 0.5) - 0.25))
  + 0.05 * (H - 0.5); // a fine grain on every cut face, whatever the material's own pattern
// The bump blends by the smooth fresh amount, not the sharpened one, so it does not step across the fresh edge.
bumpH = mix(bumpH, 0.3 * bumpH + mk * uMark, smoothstep(0.0, 1.0, vCut.x));
col *= (1.0 + 0.6 * mk * uMark * freshE) * (1.0 + 0.15 * (H - 0.5) * freshE);
vec2 tc = tiny(P, px); float tiw = uTiny * (pat > 0.5 && pat < 2.5 ? 0.0 : 1.0) * (pat > 3.5 && pat < 4.5 ? 0.0 : 1.0) * (1.0 - bare);
```

with:

```ts
  col *= 0.95 + 0.07*B1; col = mix(col, col*0.75, fr*0.7); col += 0.25*pow(vn(P*9.0),14.0)*near; bumpH = -fr*0.08 + B2*0.2; }
vec2 tc = tiny(P, px); float tiw = uTiny * (pat > 0.5 && pat < 2.5 ? 0.0 : 1.0) * (pat > 3.5 && pat < 4.5 ? 0.0 : 1.0) * (1.0 - bare);
```

In `src/render/terrainShader.ts`, replace:

```ts
vec3 gFacet = vec3(gj.x - 0.5, fract(gj.x * 7.13 + gj.y * 3.71) - 0.5, gj.y - 0.5) * 1.6;
col = mix(col, vGlint.rgb * 1.5, min(1.0, glintSpeck * 1.2));
```

with:

```ts
vec3 gFacet = vec3(gj.x - 0.5, fract(gj.x * 7.13 + gj.y * 3.71) - 0.5, gj.y - 0.5) * 1.6;
// Block edges: a thin darkening along every whole-metre line of a cut or placed face, so blocks can be counted. The
// face's flat normal names its axis; the distance is to the nearest whole metre on the other two. Widened to half a
// pixel at least, so far edges stay one soft line instead of breaking into dashes.
vec3 fe = abs(fract(vWp + 0.5) - 0.5);
float eD = an.x > 0.9 ? min(fe.y, fe.z) : an.y > 0.9 ? min(fe.x, fe.z) : min(fe.x, fe.y);
float eW = uEdge.x + 0.5 * pxSide;
col *= 1.0 - uEdge.y * step(0.5, vCut.x) * (1.0 - smoothstep(0.5 * eW, eW, eD));
// Cracks on the block being broken (uCrack: its low corner, and the stage 1 to 5; 0 for none): the valleys of two
// octaves of value noise, wider at each stage, on every surface inside that cube.
vec3 cq = vWp - uCrack.xyz;
float inCrack = uCrack.w > 0.5 && min(min(cq.x, cq.y), cq.z) > -0.01 && max(max(cq.x, cq.y), cq.z) < 1.01 ? 1.0 : 0.0;
float cn = min(abs(vn(P * 3.1 + 17.0) - 0.5), 1.4 * abs(vn(P * 6.7 + 3.0) - 0.5));
float crack = inCrack * (1.0 - smoothstep(0.0, 0.012 * uCrack.w + 0.5 * px, cn));
col *= 1.0 - 0.75 * crack;
col = mix(col, vGlint.rgb * 1.5, min(1.0, glintSpeck * 1.2));
```

In `src/render/terrainShader.ts`, replace:

```ts
  normal = normalize(normal + glintSpeck * (viewMatrix * vec4(gFacet, 0.0)).xyz); }`;

```

with:

```ts
  normal = normalize(normal + glintSpeck * (viewMatrix * vec4(gFacet, 0.0)).xyz); }`;
```

In `src/render/terrainMaterial.ts`, replace:

```ts
import { srgbToLinear } from './colour';
import { MATERIAL_LOOKS, lookOf, type WorldLook } from './presets';
import {
```

with:

```ts
import { srgbToLinear } from './colour';
import { lookOf, type WorldLook } from './presets';
import {
```

In `src/render/terrainMaterial.ts`, replace:

```ts
  uEye: { value: THREE.Vector3 };
  /** Extra brightness of fresh-cut rock; 1, as freshBright and freshMax are applied to each material's true colour. */
  uFresh: { value: number };
  /** Relief of the tool marks. */
  uMark: { value: number };
  /** Ore glint specks per metre. */
```

with:

```ts
  uEye: { value: THREE.Vector3 };
  /** Ore glint specks per metre. */
```

In `src/render/terrainMaterial.ts`, replace:

```ts
  uGlintDensity: { value: number };
}
```

with:

```ts
  uGlintDensity: { value: number };
  /** Block edge darkening on cut and placed faces: line width in metres, and how much it darkens. */
  uEdge: { value: THREE.Vector2 };
  /** The block being broken: its low corner, and its crack stage (0 for none, else 1 to TUNING.blockDig.crackStages). */
  uCrack: { value: THREE.Vector4 };
}
```

In `src/render/terrainMaterial.ts`, replace:

```ts
    uEye: { value: new THREE.Vector3() },
    uFresh: { value: 1 },
    uMark: { value: T.carvedLook.markStrength },
    uGlintScale: { value: T.carvedLook.glintScale },
    uGlintSize: { value: T.carvedLook.glintSize },
    uGlintDensity: { value: T.carvedLook.glintDensity },
  };
```

with:

```ts
    uEye: { value: new THREE.Vector3() },
    uGlintScale: { value: T.carvedLook.glintScale },
    uGlintSize: { value: T.carvedLook.glintSize },
    uGlintDensity: { value: T.carvedLook.glintDensity },
    uEdge: { value: new THREE.Vector2(T.carvedLook.edgeWidth, T.carvedLook.edgeDark) },
    uCrack: { value: new THREE.Vector4(0, 0, 0, 0) },
  };
```

In `src/render/terrainMaterial.ts`, replace:

```ts
  const col = Array.from({ length: MAX_SLOTS }, (_, i) => new THREE.Vector3(...srgbToLinear(lookOf(slot(i), typeId).color)));
  // Fresh-cut colours: the true colour brightened by freshBright, but with its brightest channel at most freshMax, so a
  // pale rock never clips to flat white under the sun (scaling keeps the hue).
  const trueCol = Array.from({ length: MAX_SLOTS }, (_, i) => {
    const c = srgbToLinear((MATERIAL_LOOKS[slot(i)] ?? lookOf(slot(i), typeId)).color), top = Math.max(c[0], c[1], c[2], 1e-6);
    return new THREE.Vector3(...c).multiplyScalar(Math.min(T.carvedLook.freshBright, T.carvedLook.freshMax / top));
  });
  const pat = Array.from({ length: MAX_SLOTS }, (_, i) => lookOf(slot(i), typeId).pattern);
```

with:

```ts
  const col = Array.from({ length: MAX_SLOTS }, (_, i) => new THREE.Vector3(...srgbToLinear(lookOf(slot(i), typeId).color)));
  const pat = Array.from({ length: MAX_SLOTS }, (_, i) => lookOf(slot(i), typeId).pattern);
```

In `src/render/terrainMaterial.ts`, replace:

```ts
  const own = {
    uSlotCol: { value: col }, uSlotTrue: { value: trueCol }, uSlotPat: { value: pat }, uSlotRelief: { value: relief },
    uHole: h.uHole, uHoleRect: h.uHoleRect, uHoleOn: { value: hole ? holeMode : 0 },
```

with:

```ts
  const own = {
    uSlotCol: { value: col }, uSlotPat: { value: pat }, uSlotRelief: { value: relief },
    uHole: h.uHole, uHoleRect: h.uHoleRect, uHoleOn: { value: hole ? holeMode : 0 },
```

In `src/render/terrainMaterial.ts`, replace:

```ts
  mat.onBeforeCompile = (shader) => injectTerrain(shader as unknown as Shader, { ...world, ...own });
  mat.customProgramCacheKey = () => 'terrain-look-4';
  return mat;
}

```

with:

```ts
  mat.onBeforeCompile = (shader) => injectTerrain(shader as unknown as Shader, { ...world, ...own });
  mat.customProgramCacheKey = () => 'terrain-look-5';
  return mat;
}
```

In `src/render/chunkGeometry.ts`, replace:

```ts
  /** fresh, cave, mark, 0 per vertex: always zero on height-grid tiles (undug natural ground). */
```

with:

```ts
  /** block face, cave, 0, 0 per vertex: always zero on height-grid tiles (untouched natural ground). */
```

In `src/data/tuning.ts`, delete these three lines of `carvedLook`:

```ts
    freshBright: 1.25,   // cut rock brightness over its true colour (tune by eye)
    freshMax: 0.8,       // linear brightest channel a fresh-cut colour may reach, so pale rock does not clip to white
    markStrength: 1,     // relief of the tool marks on cut rock (tune by eye)
```

and after `    glintDensity: 0.4,   // share of grid cells that hold a speck at the richest grade; it falls in proportion to grade` add:

```ts
    edgeWidth: 0.03,     // m, width of the darkened line along each block edge on cut and placed faces (tune by eye)
    edgeDark: 0.35,      // how much that line darkens the face, 0 to 1 (tune by eye)
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `npx vitest run tests/render`
Expected: PASS. Then `npx vitest run`: all pass. `git grep -n "freshE\|uFresh\|uMark\|uSlotTrue\|freshBright\|freshMax\|markStrength\|freshDrop" -- src` prints nothing (the render test names them only to assert they are gone). (The compile-time budget is checked in the browser in Task 9, once the view loads again.)

- [ ] **Step 5: Commit**

```bash
git add src/render/terrainShader.ts src/render/terrainMaterial.ts src/render/chunkGeometry.ts src/data/tuning.ts tests/render/terrainMaterial.test.ts
git commit -m "feat(render): block faces wear their material's look, with darkened block edges and a crack overlay"
```

---

### Task 9: Block digging in the 3D view

**Files:**
- Create: `src/viewer/blockUi.ts`
- Modify: `src/viewer/view3d.ts`, `src/viewer/main.ts`, `viewer.html`, `src/viewer/viewer.css`
- Test: `tests/viewer/blockUi.test.ts`; `npx tsc --noEmit`; a real-GPU browser check

**Interfaces:**
- Consumes: Task 2 `blockInfo`, `breakTime`, `BreakProgress`, `PatternTimer`, `BreakTarget`; Task 3 `SolidityField` over blocks; Task 4 `breakBlocks`, `placeBlock`, `chargeBlocks`, `borerLayer`, `vehicleSlice`, `patternTime`, `mergeReports`, `newReport`, `blockKey`, `BlockPos`, `DigReport`, `PlaceResult`, `ToolId`, `borerStep`, `Borer`, `reportLines`, `editPoints`; Task 5 `DigStore`, `SaveQueue`; Task 6 `aimBlock`, `AimHit`; Task 7 `Drops`, `Stock`, `DigStore.loadStock`/`saveStock`; Task 8 `WorldUniforms.uCrack`
- Produces:
  - `blockUi.ts`: `interface StockRow { text: string; colour: number; key?: number }`; `stockRows(stock: Stock, commodities: readonly CommodityId[]): StockRow[]`; `materialForKey(stock: Stock, n: number): number`; `outlineColour(blocked: boolean): number`
  - `View3D`: `VoxelOptions { bytes: Uint8Array; blocks: BlockGrids; stock: Stock; log?(m: string): void }`; callbacks `onDug(r: DigReport, note?: ReportLine)`, `onBlocks(changed: string[])`, `onStock(stock: Stock)`, `onMaterial(material: number)`; methods `breakBlocks(tool: ToolId, at: BlockPos[], emit?: boolean, tier?: number): DigReport | null`, `placeAimed(): PlaceResult | null`, `selectMaterial(m: number): void`, `useTool(): void`, `setTool(t: DigTool)`, `setTier(n)`, `setChargeSize(n: number)` (blocks, 2 to 4), `digStats(): DigStats` (now with `frames`); for browser checks only: `setCamera(x, y, z, yaw, pitch)`, `holdTool(on: boolean)`, `probe(): { aimed: AimHit | null; ground: number; stock: Record<number, number>; drops: number }`, `blockState(x, y, z): number`

What the view does each frame (`tick`): `updateAim` (with a block tool chosen and the view active: the aimed block, a thin outline, red when the tier is too low, and a highlight on the entered face); `stepHand` (laser: hold-to-break with `BreakProgress`, cracks through `uCrack`; resets when let go, when the aim moves, or when pointer lock or focus is lost); `stepCharges` (each charge burns its `chargeFuse`, then breaks its sphere at the tier it was set with; drops of a blast are halved); `stepBorer` (a layer at a time through `borerStep`, with a note why it stopped); `stepDrive` (F held: the nearest slice ahead with a block it can break, after its time); `stepDrops` (fall, rest, pickup into the stock, drawn as one instanced mesh). Right-click places the chosen material in front of the highlighted face; keys 1 to 9 choose it from the stock (the 3D bar's Place menu too). Every change of block grids goes through `blocksChanged`: the existing `CarveBatch` sends grids then urgent re-meshes (so `lastCarveFrames` still counts frames to screen), rocks over broken ground are dropped, and `onBlocks` lets the page save them.

- [ ] **Step 1: Write the failing test**

Create `tests/viewer/blockUi.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { resource } from '../../src/data/resources';
import { GRANITE, REGOLITH, SANDSTONE, material } from '../../src/geology/materials';
import { materialForKey, outlineColour, stockRows } from '../../src/viewer/blockUi';
import { Stock } from '../../src/voxel/stock';

describe('block UI', () => {
  it('lists blocks per material with their number keys, then ore per commodity', () => {
    const s = new Stock();
    s.addBlocks(GRANITE, 2);
    s.addBlocks(REGOLITH, 5);
    s.ore[1] = 0.4213;
    const rows = stockRows(s, ['iron', 'copper']);
    expect(rows).toEqual([
      { text: 'Regolith × 5', colour: material(REGOLITH).color, key: 1 },
      { text: 'Granite × 2', colour: material(GRANITE).color, key: 2 },
      { text: 'Copper ore 0.42 t', colour: resource('copper').color },
    ]);
  });

  it('chooses materials with keys 1 to 9, and nothing past the stock', () => {
    const s = new Stock();
    s.addBlocks(SANDSTONE, 1);
    s.addBlocks(REGOLITH, 1);
    expect(materialForKey(s, 1)).toBe(REGOLITH);
    expect(materialForKey(s, 2)).toBe(SANDSTONE);
    expect(materialForKey(s, 3)).toBe(0);
  });

  it('turns the outline red on a block too hard for the tier', () => {
    expect(outlineColour(true)).toBe(0xff4d4d);
    expect(outlineColour(false)).toBe(0xffffff);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/viewer/blockUi.test.ts`
Expected: FAIL, the suite cannot load `../../src/viewer/blockUi`.

- [ ] **Step 3: Write blockUi.ts**

Create `src/viewer/blockUi.ts`:

```ts
import { resource, type CommodityId } from '../data/resources';
import { material } from '../geology/materials';
import type { Stock } from '../voxel/stock';

export interface StockRow {
  text: string;
  /** Swatch colour (0xrrggbb): the material's colour for blocks, the commodity's for ore. */
  colour: number;
  /** The number key (1 to 9) that chooses this material for placing; absent for ore and past the ninth material. */
  key?: number;
}

/** The stock panel's rows: blocks per material, in the order keys 1 to 9 choose them, then ore tonnes per commodity. */
export function stockRows(stock: Stock, commodities: readonly CommodityId[]): StockRow[] {
  const rows: StockRow[] = stock.materials().map((m, i) => ({
    text: `${material(m).name} × ${stock.count(m)}`, colour: material(m).color, ...(i < 9 ? { key: i + 1 } : {}),
  }));
  stock.ore.forEach((t, i) => {
    if (t >= 0.005 && commodities[i]) rows.push({ text: `${resource(commodities[i]).name} ore ${t < 100 ? t.toFixed(2) : t.toFixed(0)} t`, colour: resource(commodities[i]).color });
  });
  return rows;
}

/** The material number key n (1 to 9) chooses for placing, or 0 when the stock has none there. */
export function materialForKey(stock: Stock, n: number): number {
  return stock.materials()[n - 1] ?? 0;
}

/** Outline colour of the aimed block: red when the tool's tier cannot break it. */
export const outlineColour = (blocked: boolean): number => (blocked ? 0xff4d4d : 0xffffff);
```

Run: `npx vitest run tests/viewer/blockUi.test.ts`
Expected: PASS, 3 tests.

- [ ] **Step 4: Rewire the 3D view**

Apply these edits to `src/viewer/view3d.ts`, in order (the file as Task 5 left it):

In `src/viewer/view3d.ts`, replace:

```ts
import { TUNING as T } from '../data/tuning';
import { REGOLITH } from '../geology/materials';
import type { PlanetData } from '../planetgen/generate';
```

with:

```ts
import { TUNING as T } from '../data/tuning';
import { REGOLITH, material } from '../geology/materials';
import type { PlanetData } from '../planetgen/generate';
```

In `src/viewer/view3d.ts`, replace:

```ts
} from '../render/terrainMaterial';
import { voxelWorld, type BuiltMesh } from '../voxel/builder';
import { ChunkStreamer } from '../voxel/chunks';
import { VoxelClient } from '../voxel/client';
import { columnKey, type BlockGrids as DigGrids } from '../voxel/blocks';
import type { ToolId } from '../voxel/tools';
import { CHUNK as VOXEL_CHUNK, SolidityField, raycastSolid } from '../voxel/solidity';
import { applyCut, borerCut, chargeCut, laserCut, mergeReports, shapeBounds, vehicleCut, type Cut, type DigReport } from '../voxel/tools';
import { borerStep } from './borer';
import { CarvableLayer, CarveBatch, keepRocks } from './carvable';
```

with:

```ts
} from '../render/terrainMaterial';
import { aimBlock, type AimHit } from '../voxel/aim';
import { blockInfo } from '../voxel/blockInfo';
import { columnKey, type BlockGrids } from '../voxel/blocks';
import { BreakProgress, PatternTimer, breakTime, type BreakTarget } from '../voxel/breaking';
import { voxelWorld, type BuiltMesh } from '../voxel/builder';
import { ChunkStreamer } from '../voxel/chunks';
import { VoxelClient } from '../voxel/client';
import { Drops } from '../voxel/drops';
import { CHUNK as VOXEL_CHUNK, SolidityField, raycastSolid } from '../voxel/solidity';
import type { Stock } from '../voxel/stock';
import {
  blockKey, borerLayer, breakBlocks, chargeBlocks, mergeReports, newReport, patternTime, placeBlock, vehicleSlice,
  type BlockPos, type DigReport, type PlaceResult, type ToolId,
} from '../voxel/tools';
import { materialForKey, outlineColour } from './blockUi';
import { borerStep, type Borer } from './borer';
import { CarvableLayer, CarveBatch, keepRocks } from './carvable';
```

In `src/viewer/view3d.ts`, replace:

```ts

/** What carvable digging needs from the viewer: the planet blob (for the worker) and the planet's dig grids. */
export interface VoxelOptions {
  bytes: Uint8Array;
  digs: DigGrids;
  log?: (message: string) => void;
```

with:

```ts

/** What block digging needs from the viewer: the planet blob (for the worker), its block grids and the stock. */
export interface VoxelOptions {
  bytes: Uint8Array;
  blocks: BlockGrids;
  stock: Stock;
  log?: (message: string) => void;
```

In `src/viewer/view3d.ts`, replace:

```ts
  usingWorker: boolean;
}

/** The 3D bar's tool choice: flying only, or one of the four dig tools. */
export type DigTool = 'fly' | ToolId;
```

with:

```ts
  usingWorker: boolean;
  /** Frames drawn since the view opened. */
  frames: number;
}

/** The 3D bar's tool choice: flying only, or one of the four block tools. */
export type DigTool = 'fly' | ToolId;
```

In `src/viewer/view3d.ts`, replace:

```ts
  private resizeObs = new ResizeObserver(() => this.resize());
  /** A cut's report, or the running total of a borer shaft or a vehicle drive; `note` says why the borer stopped. */
  onDug: (r: DigReport, note?: ReportLine) => void = () => {};
  private hole: HoleUniforms | null = null;
```

with:

```ts
  private resizeObs = new ResizeObserver(() => this.resize());
  /** A break's report, or the running total of a borer shaft or a vehicle drive; `note` says why the borer stopped. */
  onDug: (r: DigReport, note?: ReportLine) => void = () => {};
  /** Chunks whose block grids changed (a break or a placement), for saving and the map. */
  onBlocks: (changed: string[]) => void = () => {};
  /** The stock changed (a pickup or a placement). */
  onStock: (stock: Stock) => void = () => {};
  /** The material chosen for placing changed (keys 1 to 9). */
  onMaterial: (material: number) => void = () => {};
  private hole: HoleUniforms | null = null;
```

In `src/viewer/view3d.ts`, replace:

```ts
  private seamMat: THREE.MeshStandardMaterial | null = null;
  private digs: DigGrids | null = null;
  private dugColumns = new Set<string>();
```

with:

```ts
  private seamMat: THREE.MeshStandardMaterial | null = null;
  private blocks: BlockGrids | null = null;
  private stock: Stock | null = null;
  private drops: Drops | null = null;
  private dropMesh: THREE.InstancedMesh | null = null;
  private readonly breaking = new BreakProgress();
  private readonly slicer = new PatternTimer();
  /** The block the tool points at, and whether the tool's tier is too low for it. */
  private aimed: AimHit | null = null;
  private aimBlocked = false;
  private outline: THREE.LineSegments | null = null;
  private faceMark: THREE.Mesh | null = null;
  /** The material right-click places; 0 for none. */
  private placeMaterial = 0;
  /** Charges set and burning: the block each sits on, its size, its tier and the seconds left on its fuse. */
  private charges: { at: BlockPos; size: number; tier: number; fuse: number; mark: THREE.Mesh }[] = [];
  /** A browser check holding the tool down without pointer lock (holdTool). */
  private held = false;
  private chargeMark: THREE.Mesh | null = null;
  private dugColumns = new Set<string>();
```

In `src/viewer/view3d.ts`, replace:

```ts
  private tier = 1;
  private chargeSize = (T.tools.charge.minSize + T.tools.charge.maxSize) / 2;
  /** The mouse button is held with a tool selected (the laser keeps cutting). */
  private firing = false;
  private laserTimer = 0;
  /**
   * The shaft being bored: its axis, top, cut bottom, the depth it is heading for, its deepest point, the running report
   * and the incomplete steps in a row.
   */
  private borer: { x: number; z: number; top: number; bottom: number; target: number; floor: number; report: DigReport | null; retries: number } | null = null;
  /** Where the vehicle last cut while F is held, and the drive's running report. */
  private drive: THREE.Vector3 | null = null;
  private driveReport: DigReport | null = null;
  private readonly ahead = new THREE.Vector3();

```

with:

```ts
  private tier = 1;
  private chargeSize = Math.round((T.blockDig.chargeMin + T.blockDig.chargeMax) / 2);
  /** The mouse button is held with a tool selected (the laser breaks the aimed block). */
  private firing = false;
  /** The shaft being bored, and its running report. */
  private borer: Borer | null = null;
  private borerReport: DigReport | null = null;
  /** The vehicle drive's running report while F is held. */
  private driveReport: DigReport | null = null;

```

In `src/viewer/view3d.ts`, replace:

```ts
    if (voxel && this.hole) {
      this.digs = voxel.digs;
      this.dugColumns = voxel.digs.columns();
      this.dugChunks = voxel.digs.meshKeys();
      this.field = new SolidityField(p.heights, p.volume, p.meta.seed, voxel.digs);
      this.client = new VoxelClient({ bytes: voxel.bytes, world: voxelWorld(p), digs: voxel.digs, log: voxel.log });
      // Flat worlds get it too, or height tiles over a dug pit would cast their shadow into it.
```

with:

```ts
    if (voxel && this.hole) {
      this.blocks = voxel.blocks;
      this.stock = voxel.stock;
      this.dugColumns = voxel.blocks.columns();
      this.dugChunks = voxel.blocks.meshKeys();
      const field = (this.field = new SolidityField(p.heights, p.volume, p.meta.seed, voxel.blocks));
      this.drops = new Drops((x, y, z) => field.solidity(x, y, z), type.gravity);
      this.client = new VoxelClient({ bytes: voxel.bytes, world: voxelWorld(p), blocks: voxel.blocks, log: voxel.log });
      this.buildBlockMarks();
      // Flat worlds get it too, or height tiles over a dug pit would cast their shadow into it.
```

In `src/viewer/view3d.ts`, replace:

```ts
    this.field = null;
    this.digs = null;
    this.dugColumns = new Set();
```

with:

```ts
    this.field = null;
    this.blocks = null;
    this.stock = null;
    this.drops = null;
    this.dropMesh = null;
    this.outline = null;
    this.faceMark = null;
    this.chargeMark = null;
    this.aimed = null;
    this.charges = [];
    this.breaking.reset();
    this.slicer.reset();
    this.world.uCrack.value.set(0, 0, 0, 0);
    this.dugColumns = new Set();
```

In `src/viewer/view3d.ts`, replace:

```ts
    this.carveFrame = this.lastCarveFrames = -1;
    this.firing = false;
    this.borer = null;
    this.drive = null;
    this.driveReport = null;
```

with:

```ts
    this.carveFrame = this.lastCarveFrames = -1;
    this.firing = this.held = false;
    this.borer = null;
    this.borerReport = null;
    this.driveReport = null;
```

In `src/viewer/view3d.ts`, replace:

```ts

  /** Rebuilds the rocks of height chunks a cut reached, without the rocks whose ground is gone. */
  private cutRocks(cut: Cut): void {
    const kit = this.rockKit, field = this.field, p = this.planet;
    if (!kit || !field || !p) return;
    const { min, max } = shapeBounds(cut.shape);
    const span = CHUNK * p.heights.spacing;
```

with:

```ts

  /** Rebuilds the rocks of height chunks over broken blocks, without the rocks whose ground is gone. */
  private cutRocks(at: BlockPos[]): void {
    const kit = this.rockKit, field = this.field, p = this.planet;
    if (!kit || !field || !p || !at.length) return;
    const min = { x: Math.min(...at.map((b) => b.x)), z: Math.min(...at.map((b) => b.z)) };
    const max = { x: Math.max(...at.map((b) => b.x)) + 1, z: Math.max(...at.map((b) => b.z)) + 1 };
    const span = CHUNK * p.heights.spacing;
```

In `src/viewer/view3d.ts`, replace:

```ts

  /**
   * Cuts the ground: applies the cut to the dig grids, sends the changed grids to the worker, asks for urgent
   * re-meshes, removes rocks over cut ground and reports what was removed. Null when digging is not available.
   */
  carve(cut: Cut, emit = true): DigReport | null {
    const p = this.planet;
    if (!p || !this.field || !this.digs || !this.client || !this.carvable) return null;
    const r = applyCut(cut, this.field, this.digs, p.meta.geology.commodities.length);
    if (r.changed.length) {
      // The frame count starts at the first cut of a batch.
      if (this.carves.add(r.changed, r.remesh)) this.carveFrame = this.frame;
      this.cutRocks(cut);
    }
    if (emit) this.onDug(r);
    return r;
  }

  /** The re-meshes of one batch of carves, after its grids went to the worker. */
  private remeshCarved(keys: string[]): void {
    if (!this.carvable || !this.digs) return;
    this.dugColumns = this.digs.columns();
    this.dugChunks = this.digs.meshKeys();
    const asked = this.carvable.remesh(keys);
```

with:

```ts

  /** Sends changed block grids and their re-meshes in one batch, drops rocks over broken ground, and tells the page. */
  private blocksChanged(changed: string[], remesh: string[], at: BlockPos[]): void {
    if (!changed.length) return;
    // The frame count starts at the first change of a batch.
    if (this.carves.add(changed, remesh)) this.carveFrame = this.frame;
    this.cutRocks(at);
    this.onBlocks(changed);
  }

  /**
   * Breaks blocks with a tool at a tier (the toolbar's by default): block grids, re-meshes, rocks, drops, and the
   * report (emitted unless `emit` is false). Null when digging is not available.
   */
  breakBlocks(tool: ToolId, at: BlockPos[], emit = true, tier = this.tier): DigReport | null {
    const p = this.planet;
    if (!p || !this.field || !this.blocks || !this.carvable) return null;
    const { report, broken } = breakBlocks(tool, tier, at, this.field, this.blocks, p.meta.geology.commodities.length);
    this.blocksChanged(report.changed, report.remesh, broken);
    for (const b of broken) this.drops?.spawn(b);
    if (emit) this.onDug(report);
    return report;
  }

  /** Places the chosen material in front of the aimed face (right click). Null when nothing is aimed or chosen. */
  placeAimed(): PlaceResult | null {
    const a = this.aimed ?? this.aimNow(T.blockDig.reach);
    const m = this.placeMaterial, s = this.stock;
    if (!a || !this.field || !this.blocks || !s || !m) return null;
    const r = placeBlock(this.field, this.blocks, a.place, m, this.camera.position, s.count(m) > 0);
    if (r.ok) {
      s.take(m);
      this.onStock(s);
      this.blocksChanged(r.changed, r.remesh, []);
    }
    return r;
  }

  /** Chooses the material right-click places (0 for none). */
  selectMaterial(m: number): void {
    this.placeMaterial = m;
    this.onMaterial(m);
  }

  /** The re-meshes of one batch of block changes, after its grids went to the worker. */
  private remeshCarved(keys: string[]): void {
    if (!this.carvable || !this.blocks) return;
    this.dugColumns = this.blocks.columns();
    this.dugChunks = this.blocks.meshKeys();
    const asked = this.carvable.remesh(keys);
```

In `src/viewer/view3d.ts`, replace:

```ts
      usingWorker: this.client?.usingWorker ?? false,
    };
```

with:

```ts
      usingWorker: this.client?.usingWorker ?? false,
      frames: this.frame,
    };
```

In `src/viewer/view3d.ts`, replace:

```ts
    this.tool = t;
    this.firing = false;
    this.borer = null;
    this.drive = null;
    this.driveReport = null;
  }
```

with:

```ts
    this.tool = t;
    this.firing = false;
    this.breaking.reset();
    this.slicer.reset();
    this.borer = null;
    this.driveReport = null;
  }
```

In `src/viewer/view3d.ts`, replace:

```ts

  /** Charge diameter in metres, kept within the charge's size range. */
  setChargeSize(m: number): void {
    this.chargeSize = Math.max(T.tools.charge.minSize, Math.min(T.tools.charge.maxSize, m));
  }

  /** Where the crosshair meets solid ground within reach, as the collision query sees it; leaves the view direction in `aim`. */
  private aimHit(reach: number) {
    if (!this.field) return null;
    return raycastSolid(this.field, this.camera.position, this.camera.getWorldDirection(this.aim), reach);
  }

  /** Fires the selected tool once at the crosshair (the borer starts, or stops when it is already boring). */
  useTool(): void {
    switch (this.tool) {
      case 'laser': {
        const hit = this.aimHit(T.dig.reach);
        if (hit) this.carve(laserCut(hit, this.tier));
        break;
      }
      case 'charge': {
        const hit = this.aimHit(T.tools.charge.reach);
        if (!hit) break;
        // The charge sits part of its radius into the rock, along the line of sight.
        const d = this.aim, push = (this.chargeSize / 2) * T.tools.charge.depth;
        this.carve(chargeCut({ x: hit.x + d.x * push, y: hit.y + d.y * push, z: hit.z + d.z * push }, this.chargeSize, this.tier));
        break;
```

with:

```ts

  /** Charge sphere diameter in blocks, kept within the charge's size range. */
  setChargeSize(n: number): void {
    this.chargeSize = Math.max(T.blockDig.chargeMin, Math.min(T.blockDig.chargeMax, Math.round(n)));
  }

  /** The block the crosshair meets within reach, as the collision query sees it; leaves the view direction in `aim`. */
  private aimNow(reach: number): AimHit | null {
    if (!this.field) return null;
    return aimBlock(this.field, this.camera.position, this.camera.getWorldDirection(this.aim), reach);
  }

  /** How far the current tool reaches. */
  private reach(): number {
    return this.tool === 'charge' ? T.tools.charge.reach : this.tool === 'borer' ? T.tools.borer.reach : T.blockDig.reach;
  }

  /**
   * Fires the selected tool once at the crosshair: a charge is set on the aimed block with a fuse; the borer starts
   * on the aimed block's column, or stops when it is already boring. The laser breaks by holding (stepHand).
   */
  useTool(): void {
    const p = this.planet;
    if (!p) return;
    switch (this.tool) {
      case 'charge': {
        const a = this.aimNow(T.tools.charge.reach);
        if (!a || !this.chargeMark) break;
        const mark = new THREE.Mesh(this.chargeMark.geometry, this.chargeMark.material);
        mark.position.set(a.block.x + 0.5 + a.normal.x * 0.5, a.block.y + 0.5 + a.normal.y * 0.5, a.block.z + 0.5 + a.normal.z * 0.5);
        this.scene.add(mark);
        this.charges.push({ at: a.block, size: this.chargeSize, tier: this.tier, fuse: T.blockDig.chargeFuse, mark });
        break;
```

In `src/viewer/view3d.ts`, replace:

```ts
        }
        const hit = this.aimHit(T.tools.borer.reach);
        if (!hit || !this.planet) break;
        const top = hit.y + T.tools.borer.startAbove;
        const floor = Math.max(this.planet.volume.grid.yBottom, top - T.tools.borer.maxDepth);
        this.borer = { x: hit.x, z: hit.z, top, bottom: top, target: top, floor, report: null, retries: 0 };
        break;
```

with:

```ts
        }
        const a = this.aimNow(T.tools.borer.reach);
        if (!a) break;
        const floor = Math.max(p.volume.grid.yBottom, a.block.y - T.tools.borer.maxDepth);
        this.borer = { x: a.block.x, z: a.block.z, y: a.block.y, floor, elapsed: 0, retries: 0 };
        this.borerReport = null;
        break;
```

In `src/viewer/view3d.ts`, replace:

```ts

  /**
   * Bores the shaft down; each step re-cuts a little above its new bottom so the walls stay smooth. A step that waited
   * for the underground to load keeps the bottom where it was, so the next step cuts that slice again.
   */
  private stepBorer(dt: number): void {
    const b = this.borer;
    if (!b) return;
    b.target = Math.max(b.floor, b.target - T.tools.borer.rate * dt);
    if (b.bottom - b.target < T.tools.borer.step && b.target > b.floor) return;
    const r = this.carve(borerCut(b.x, b.z, Math.min(b.top, b.bottom + T.tools.borer.recut), b.target, this.tier), false);
    if (!r) {
      this.borer = null;
      return;
    }
    b.report = b.report ? mergeReports(b.report, r) : r;
    // The running total is incomplete only while the latest step is: a retried slice that went through is whole.
    b.report.incomplete = r.incomplete;
    const next = borerStep(r, b.target, b.floor, b.retries);
    if (next === 'retry') {
      b.retries++;
      b.target = b.bottom;
    } else {
      b.retries = 0;
      b.bottom = b.target;
    }
    let note: ReportLine | undefined;
    if (next === 'floor') note = { text: "Reached the bottom of the shaft's range" };
    else if (next === 'loading') note = { text: 'Borer stopped: the underground below is still loading', warn: true };
    if (next !== 'retry' && next !== 'advance') this.borer = null;
    this.onDug(b.report, note);
  }

  /** The mouse is captured by the 3D view, as the laser and the vehicle need. */
  private locked(): boolean {
    return !!this.renderer && document.pointerLockElement === this.renderer.domElement;
  }

  /** While F is held with the vehicle, sweeps a 4 m tunnel along the camera's path, a little ahead of it. */
  private stepDrive(): void {
    if (this.tool !== 'vehicle' || !this.keys.has('KeyF') || !this.field || !this.locked()) {
      this.drive = null;
      this.driveReport = null;
      return;
    }
    const at = this.ahead.copy(this.camera.position).addScaledVector(this.camera.getWorldDirection(this.aim), T.tools.vehicle.ahead);
    if (this.drive && this.drive.distanceTo(at) < T.tools.vehicle.step) return;
    const from = this.drive ?? at;
    const r = this.carve(vehicleCut(from, at, this.tier), false);
    this.drive = (this.drive ?? new THREE.Vector3()).copy(at);
    if (!r) return;
    this.driveReport = this.driveReport ? mergeReports(this.driveReport, r) : r;
    this.onDug(this.driveReport);
  }
```

with:

```ts

  /** The mouse is captured by the 3D view (or a browser check holds the tool), as breaking and the vehicle need. */
  private active(): boolean {
    return this.held || (!!this.renderer && document.pointerLockElement === this.renderer.domElement);
  }

  /** The aimed block and its outline and entry face, shown while a block tool is chosen and the view is active. */
  private updateAim(): void {
    const on = this.tool !== 'fly' && this.active() && !!this.field;
    this.aimed = on ? this.aimNow(this.reach()) : null;
    const a = this.aimed, o = this.outline, f = this.faceMark;
    if (!o || !f) return;
    o.visible = f.visible = !!a;
    if (!a) return;
    o.position.set(a.block.x + 0.5, a.block.y + 0.5, a.block.z + 0.5);
    (o.material as THREE.LineBasicMaterial).color.setHex(outlineColour(this.aimBlocked));
    f.position.set(a.block.x + 0.5 + a.normal.x * 0.501, a.block.y + 0.5 + a.normal.y * 0.501, a.block.z + 0.5 + a.normal.z * 0.501);
    f.lookAt(f.position.x + a.normal.x, f.position.y + a.normal.y, f.position.z + a.normal.z);
  }

  /** Hold-to-break with the hand laser: progress, cracks, the red outline on rock too hard for the tier. */
  private stepHand(dt: number): void {
    const a = this.tool === 'laser' ? this.aimed : null;
    let target: BreakTarget | null = null;
    if (a && this.field && this.blocks) {
      const b = blockInfo(this.field, this.blocks, a.block.x, a.block.y, a.block.z);
      if (b?.exists) target = { key: blockKey(a.block), seconds: breakTime(b.hardness, this.tier, b.fractured) };
    }
    const ev = this.breaking.step(target, this.firing && this.active(), dt);
    this.aimBlocked = ev === 'blocked';
    if (ev === 'done' && a) this.breakBlocks('laser', [a.block]);
    const crack = this.world.uCrack.value;
    if (a && this.breaking.stage > 0) crack.set(a.block.x, a.block.y, a.block.z, this.breaking.stage);
    else crack.w = 0;
  }

  /** Burns down the charges' fuses; each blast breaks its sphere of blocks at the tier it was set with. */
  private stepCharges(dt: number): void {
    for (const c of [...this.charges]) {
      c.fuse -= dt;
      if (c.fuse > 0) continue;
      this.charges.splice(this.charges.indexOf(c), 1);
      this.scene.remove(c.mark);
      this.breakBlocks('charge', chargeBlocks(c.at, c.size), true, c.tier);
    }
  }

  /** The borer breaks its column one 3 x 3 layer at a time, each taking the time of its hardest block. */
  private stepBorer(dt: number): void {
    const b = this.borer, field = this.field, blocks = this.blocks, p = this.planet;
    if (!b || !field || !blocks || !p) return;
    const layer = borerLayer(b.x, b.z, b.y);
    const infos = layer.map((q) => blockInfo(field, blocks, q.x, q.y, q.z));
    const step = borerStep(b, patternTime(infos, this.tier), dt);
    if (step === 'wait' || step === 'retry') return;
    if (step === 'break') {
      const r = this.breakBlocks('borer', layer, false);
      b.y--;
      if (r && (Object.keys(r.removed).length || r.blocked)) {
        this.borerReport = this.borerReport ? mergeReports(this.borerReport, r) : r;
        this.onDug(this.borerReport);
      }
      return;
    }
    let note: ReportLine;
    if (step === 'floor') note = { text: "Reached the bottom of the shaft's range" };
    else if (step === 'loading') note = { text: 'Borer stopped: the underground below is still loading', warn: true };
    else {
      const hard = infos.filter((i) => i && i.exists && i.hardness > this.tier).sort((x, y) => y!.hardness - x!.hardness)[0]!;
      note = { text: `Borer stopped: ${material(hard.material).name} needs tier ${hard.hardness}`, warn: true };
    }
    this.borer = null;
    this.onDug(this.borerReport ?? newReport('borer', this.tier, p.meta.geology.commodities.length), note);
  }

  /**
   * While F is held with the vehicle, breaks the tunnel ahead one 4 x 4 slice at a time: the nearest slice (up to
   * vehicleAhead) with a block the tier can break, after the time of its hardest such block. Harder blocks stay.
   */
  private stepDrive(dt: number): void {
    const field = this.field, blocks = this.blocks;
    if (this.tool !== 'vehicle' || !this.keys.has('KeyF') || !field || !blocks || !this.active()) {
      this.slicer.reset();
      this.driveReport = null;
      return;
    }
    const eye = this.camera.position, dir = this.camera.getWorldDirection(this.aim);
    for (let n = 1; n <= T.blockDig.vehicleAhead; n++) {
      const slice = vehicleSlice(eye, dir, n);
      const infos = slice.map((q) => blockInfo(field, blocks, q.x, q.y, q.z));
      const seconds = patternTime(infos, this.tier, true);
      if (seconds === null) return;
      if (!infos.some((i) => i && i.exists && i.hardness <= this.tier)) continue;
      if (!this.slicer.step(`${n}:${blockKey(slice[0])}`, seconds, dt)) return;
      const r = this.breakBlocks('vehicle', slice, false);
      if (r) {
        this.driveReport = this.driveReport ? mergeReports(this.driveReport, r) : r;
        this.onDug(this.driveReport);
      }
      return;
    }
  }

  /** Moves the drops and hands what reaches the camera to the stock. */
  private stepDrops(dt: number): void {
    const d = this.drops, s = this.stock;
    if (!d || !s) return;
    const got = d.step(dt, this.camera.position);
    if (got.length) {
      for (const g of got) s.add(g);
      this.onStock(s);
    }
    this.drawDrops();
  }

  /** One instance per drop: a small cube in its material's colour, or a smaller lump in its commodity's colour. */
  private drawDrops(): void {
    const d = this.drops, mesh = this.dropMesh, p = this.planet;
    if (!d || !mesh || !p) return;
    const n = Math.min(d.items.length, mesh.instanceMatrix.count);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), at = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) {
      const it = d.items[i], s = it.kind === 'ore' ? 0.7 : 1;
      mesh.setMatrixAt(i, m.compose(at.set(it.x, it.y, it.z), q.setFromAxisAngle(up, it.spin), sc.set(s, s, s)));
      mesh.setColorAt(i, c.set(it.kind === 'ore' ? (this.orePalette[it.slot - 1]?.color ?? 0xffffff) : lookOf(it.material, p.meta.typeId).color));
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  /** The aim outline, the entry-face highlight, the charge marker and the drop instances. */
  private buildBlockMarks(): void {
    const box = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004));
    this.outline = new THREE.LineSegments(box, this.curved(new THREE.LineBasicMaterial({ color: 0xffffff }), 'aim-outline-curve'));
    this.faceMark = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      this.curved(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false }), 'aim-face-curve'),
    );
    this.chargeMark = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), this.curved(new THREE.MeshBasicMaterial({ color: 0xff5533 }), 'charge-curve'));
    const size = T.blockDig.dropSize;
    this.dropMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(size, size, size), this.curved(new THREE.MeshLambertMaterial(), 'drop-curve'), 1024);
    this.dropMesh.count = 0;
    this.dropMesh.frustumCulled = false;
    this.outline.visible = this.faceMark.visible = false;
    this.scene.add(this.outline, this.faceMark, this.dropMesh);
  }

  /** For browser checks: puts the camera at a point, looking along yaw and pitch (radians). */
  setCamera(x: number, y: number, z: number, yaw: number, pitch: number): void {
    this.camera.position.set(x, y, z);
    this.yaw = yaw;
    this.pitch = pitch;
    this.camera.rotation.set(pitch, yaw, 0, 'YXZ');
  }

  /** For browser checks: holds the tool down (and F for the vehicle) without pointer lock; false lets go. */
  holdTool(on: boolean): void {
    this.held = this.firing = on;
    if (on && this.tool === 'vehicle') this.keys.add('KeyF');
    if (!on) {
      this.keys.delete('KeyF');
      this.breaking.reset();
    }
  }

  /** For browser checks: the aimed block now, the ground height under the camera, the stock and the drops lying. */
  probe(): { aimed: AimHit | null; ground: number; stock: Record<number, number>; drops: number } {
    const stock: Record<number, number> = {};
    for (const m of this.stock?.materials() ?? []) stock[m] = this.stock!.count(m);
    const c = this.camera.position;
    return { aimed: this.aimNow(this.reach()), ground: this.planet?.heights.height(c.x, c.z) ?? NaN, stock, drops: this.drops?.items.length ?? 0 };
  }

  /** For browser checks: a block's state (0 untouched, 1 broken, 2 + material placed); −1 without digging. */
  blockState(x: number, y: number, z: number): number {
    return this.blocks?.state(x, y, z) ?? -1;
  }
```

In `src/viewer/view3d.ts`, replace:

```ts
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
```

with:

```ts
      this.keys.add(e.code);
      // Keys 1 to 9 choose the material to place, from the stock in material order.
      const digit = /^Digit([1-9])$/.exec(e.code);
      if (digit && this.stock) this.selectMaterial(materialForKey(this.stock, Number(digit[1])));
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
```

In `src/viewer/view3d.ts`, replace:

```ts
      el.focus();
      if (e.button !== 0) return;
      if (document.pointerLockElement === el && this.tool !== 'fly') {
        this.firing = true;
        this.laserTimer = 0;
        this.useTool();
```

with:

```ts
      el.focus();
      if (e.button === 2 && document.pointerLockElement === el) {
        this.placeAimed();
        return;
      }
      if (e.button !== 0) return;
      if (document.pointerLockElement === el && this.tool !== 'fly') {
        this.firing = true;
        this.useTool();
```

In `src/viewer/view3d.ts`, replace:

```ts
    };
    // Freeing the mouse or leaving the window stops the tools: the laser, and a borer that would bore on unseen.
    const stopTools = () => {
      this.firing = false;
      this.borer = null;
    };
    const blur = () => {
```

with:

```ts
    };
    // Freeing the mouse or leaving the window stops the tools and resets break progress (block-digging design, 4).
    const stopTools = () => {
      this.firing = false;
      this.breaking.reset();
      this.slicer.reset();
      this.borer = null;
    };
    const menu = (e: MouseEvent) => e.preventDefault();
    const blur = () => {
```

In `src/viewer/view3d.ts`, replace:

```ts
    el.addEventListener('mousedown', press);
    el.addEventListener('wheel', wheel, { passive: false });
```

with:

```ts
    el.addEventListener('mousedown', press);
    el.addEventListener('contextmenu', menu);
    el.addEventListener('wheel', wheel, { passive: false });
```

In `src/viewer/view3d.ts`, replace:

```ts
      el.removeEventListener('mousedown', press);
      el.removeEventListener('wheel', wheel);
```

with:

```ts
      el.removeEventListener('mousedown', press);
      el.removeEventListener('contextmenu', menu);
      el.removeEventListener('wheel', wheel);
```

In `src/viewer/view3d.ts`, replace:

```ts
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    if (this.firing && this.tool === 'laser' && this.locked()) {
      this.laserTimer += dt;
      while (this.laserTimer >= T.dig.interval) {
        this.laserTimer -= T.dig.interval;
        this.useTool();
      }
    }
    this.stepBorer(dt);
    this.stepDrive();
    this.lamp.position.copy(cam);
```

with:

```ts
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    this.updateAim();
    this.stepHand(dt);
    this.stepCharges(dt);
    this.stepBorer(dt);
    this.stepDrive(dt);
    this.stepDrops(dt);
    this.lamp.position.copy(cam);
```

In `src/viewer/view3d.ts`, replace:

```ts
  }
}

```

with:

```ts
  }
}
```

- [ ] **Step 5: Rewire the page**

In `src/viewer/main.ts`, replace:

```ts
import { editPoints, reportLines } from './digReport';
import { DigGrids } from '../voxel/digGrid';
import { DigStore, openIdbKv } from '../voxel/store';
```

with:

```ts
import { editPoints, reportLines } from './digReport';
import { stockRows } from './blockUi';
import { BlockGrids } from '../voxel/blocks';
import { Stock } from '../voxel/stock';
import { DigStore, openIdbKv } from '../voxel/store';
```

In `src/viewer/main.ts`, replace:

```ts
let worker: Worker | null = null;
/** The open planet's blob, for the voxel worker, and its dig grids (the Player edits layer). */
let planetBytes: Uint8Array | null = null;
let digs = new DigGrids();
const digStore: Promise<DigStore | null> = openIdbKv(undefined, T.voxel.idbOpenTimeoutMs).then((kv) => (kv ? new DigStore(kv) : null));
```

with:

```ts
let worker: Worker | null = null;
/** The open planet's blob, for the voxel worker, its block grids (the Player edits layer) and the player's stock. */
let planetBytes: Uint8Array | null = null;
let blocks = new BlockGrids();
let stock = new Stock();
let stockTimer: ReturnType<typeof setTimeout> | null = null;
const digStore: Promise<DigStore | null> = openIdbKv(undefined, T.voxel.idbOpenTimeoutMs).then((kv) => (kv ? new DigStore(kv) : null));
```

In `src/viewer/main.ts`, replace:

```ts

async function loadDigs(p: PlanetData, into: DigGrids, seq: number): Promise<void> {
  const ds = await digStore;
```

with:

```ts

async function loadDigs(p: PlanetData, into: BlockGrids, seq: number): Promise<void> {
  const ds = await digStore;
```

In `src/viewer/main.ts`, replace:

```ts
    map.setEdits(editPoints(into));
    if (r.corrupt.length) console.warn(`Skipped ${r.corrupt.length} damaged saved dig chunks: ${r.corrupt.join(', ')}`);
    if (r.stale)
      digNote(`${r.stale} dug chunks saved under an older version of this planet are set aside and not shown.`, [
        ['Clear them', () => void ds.clearStale(p.meta.id, p.meta.generatorVersion).then((n) => status(`Cleared ${n} old dug chunks.`), (err) => status(`Could not clear old digs: ${errText(err)}`, true))],
```

with:

```ts
    map.setEdits(editPoints(into));
    const saved = await ds.loadStock(p.meta.id);
    if (seq !== showSeq) return;
    stock = saved;
    if (r.corrupt.length) console.warn(`Skipped ${r.corrupt.length} damaged saved dig chunks: ${r.corrupt.join(', ')}`);
    if (r.stale)
      digNote(`${r.stale} dug chunks saved under an older version of this planet or of digging are set aside and not shown.`, [
        ['Clear them', () => void ds.clearStale(p.meta.id, p.meta.generatorVersion).then((n) => status(`Cleared ${n} old dug chunks.`), (err) => status(`Could not clear old digs: ${errText(err)}`, true))],
```

In `src/viewer/main.ts`, replace:

```ts
  const p = planet;
  if (p) saves.queue(p.meta.id, p.meta.generatorVersion, digs, keys);
}
```

with:

```ts
  const p = planet;
  if (p) saves.queue(p.meta.id, p.meta.generatorVersion, blocks, keys);
}

/** Saves the stock a moment after it last changed; a store that is missing or failing is told once, as for blocks. */
function queueStockSave(): void {
  const p = planet;
  if (!p) return;
  if (stockTimer) clearTimeout(stockTimer);
  const s = stock, id = p.meta.id;
  stockTimer = setTimeout(() => {
    stockTimer = null;
    void digStore
      .then((ds) => (ds ? ds.saveStock(id, s) : tellNoSave()))
      .catch((err) => {
        console.warn(`Could not save the stock: ${errText(err)}`);
        tellNoSave();
      });
  }, T.voxel.saveDelayMs);
}

/** The stock panel in the 3D view, and the 3D bar's choice of material to place. */
function renderStock(s: Stock): void {
  const p = planet;
  if (!p) return;
  const rows = stockRows(s, p.meta.geology.commodities);
  const el = $('stock-panel');
  el.hidden = rows.length === 0;
  el.innerHTML = `<b>Stock</b><br>${rows.map((r) => `<span class="v-dot" style="background:${hex(r.colour)}"></span>${r.key ? `<b>${r.key}</b> ` : ''}${esc(r.text)}`).join('<br>')}`;
  const sel = $<HTMLSelectElement>('place-material');
  const keep = sel.value;
  sel.innerHTML = `<option value="0">None</option>${s.materials().map((m) => `<option value="${m}">${esc(material(m).name)}</option>`).join('')}`;
  sel.value = s.count(Number(keep)) > 0 ? keep : '0';
  if (sel.value === '0') view3d.selectMaterial(0);
}
```

In `src/viewer/main.ts`, replace:

```ts
    .join('<br>');
  map.setEdits(editPoints(digs));
  queueSave(r.changed);
};
```

with:

```ts
    .join('<br>');
};
view3d.onBlocks = (keys) => {
  map.setEdits(editPoints(blocks));
  queueSave(keys);
};
view3d.onStock = (s) => {
  renderStock(s);
  queueStockSave();
};
view3d.onMaterial = (m) => {
  $<HTMLSelectElement>('place-material').value = String(m);
};
```

In `src/viewer/main.ts`, replace:

```ts
  planetBytes = bytes;
  digs = new DigGrids();
  map.setEdits([]);
  digsReady = loadDigs(p, digs, seq);
  openId = id;
```

with:

```ts
  planetBytes = bytes;
  blocks = new BlockGrids();
  stock = new Stock();
  map.setEdits([]);
  digsReady = loadDigs(p, blocks, seq);
  openId = id;
```

In `src/viewer/main.ts`, replace:

```ts
  };
  const voxel = planetBytes ? { bytes: planetBytes, digs, log: (m: string) => console.warn(m) } : undefined;
  view3d.open(p, pt.x, pt.z, $<HTMLInputElement>('xray').checked, ore, palette(p), describe, voxel);
```

with:

```ts
  };
  const voxel = planetBytes ? { bytes: planetBytes, blocks, stock, log: (m: string) => console.warn(m) } : undefined;
  view3d.open(p, pt.x, pt.z, $<HTMLInputElement>('xray').checked, ore, palette(p), describe, voxel);
```

In `src/viewer/main.ts`, replace:

```ts
  const size = Number($<HTMLInputElement>('charge-size').value);
  $('charge-size-value').textContent = `${size} m`;
  view3d.setChargeSize(size);
}
```

with:

```ts
  const size = Number($<HTMLInputElement>('charge-size').value);
  $('charge-size-value').textContent = `${size} blocks`;
  view3d.setChargeSize(size);
  renderStock(stock);
}
```

In `src/viewer/main.ts`, replace:

```ts
  const s = $<HTMLInputElement>('charge-size');
  s.min = String(T.tools.charge.minSize);
  s.max = String(T.tools.charge.maxSize);
  s.value = String((T.tools.charge.minSize + T.tools.charge.maxSize) / 2);
  $('charge-size-value').textContent = `${s.value} m`;
}
```

with:

```ts
  const s = $<HTMLInputElement>('charge-size');
  s.min = String(T.blockDig.chargeMin);
  s.max = String(T.blockDig.chargeMax);
  s.value = String(Math.round((T.blockDig.chargeMin + T.blockDig.chargeMax) / 2));
  $('charge-size-value').textContent = `${s.value} blocks`;
}
```

In `src/viewer/main.ts`, replace:

```ts
  const v = Number((e.target as HTMLInputElement).value);
  $('charge-size-value').textContent = `${v} m`;
  view3d.setChargeSize(v);
};
$<HTMLInputElement>('slice-depth').oninput = (e) => {
```

with:

```ts
  const v = Number((e.target as HTMLInputElement).value);
  $('charge-size-value').textContent = `${v} blocks`;
  view3d.setChargeSize(v);
};
$<HTMLSelectElement>('place-material').onchange = (e) => view3d.selectMaterial(Number((e.target as HTMLSelectElement).value));
$<HTMLInputElement>('slice-depth').oninput = (e) => {
```

In `src/viewer/main.ts`, replace:

```ts

// Dev builds only: lets browser checks reach the 3D view (carve, useTool, digStats) from the console.
if (import.meta.env.DEV) Object.assign(window, { view3d });

```

with:

```ts

// Dev builds only: lets browser checks reach the 3D view (setCamera, holdTool, useTool, placeAimed, probe, digStats).
if (import.meta.env.DEV) Object.assign(window, { view3d });
```

In `viewer.html`, replace:

```html
            <label>Tier <select id="dig-tier"></select></label>
            <label id="charge-size-label" hidden>Charge size <input type="range" id="charge-size" step="0.5"> <span id="charge-size-value"></span></label>
```

with:

```html
            <label>Tier <select id="dig-tier"></select></label>
            <label>Place <select id="place-material"><option value="0">None</option></select></label>
            <label id="charge-size-label" hidden>Charge size <input type="range" id="charge-size" step="1"> <span id="charge-size-value"></span></label>
```

then replace:

```html
            <div class="v-hud v-keys">Click to look around (Esc frees the mouse) · <b>W A S D</b> fly · <b>Space</b> / <b>C</b> up and down · <b>Arrows</b> look · <b>Shift</b> fast · wheel sets speed · fly below the ground to go inside · pick a tool, then click to dig (hold for the laser) · hold <b>F</b> to drive the vehicle</div>
```

with:

```html
            <div class="v-hud v-keys">Click to look around (Esc frees the mouse) · <b>W A S D</b> fly · <b>Space</b> / <b>C</b> up and down · <b>Arrows</b> look · <b>Shift</b> fast · wheel sets speed · fly below the ground to go inside · pick a tool: hold the mouse to break the outlined block with the laser, click to set a charge or start the borer · hold <b>F</b> to drive the vehicle · <b>right-click</b> places a block, <b>1</b>–<b>9</b> choose which</div>
```

and replace:

```html
            <div class="v-report" id="dig-report" hidden></div>
```

with:

```html
            <div class="v-report" id="dig-report" hidden></div>
            <div class="v-stock" id="stock-panel" hidden></div>
```

In `src/viewer/viewer.css`, after the line `.v-report .warn { color: #ffd166; }` add:

```css
.v-stock { position: absolute; right: 12px; bottom: 12px; z-index: 1; max-width: 280px; background: rgba(7, 9, 18, 0.85); border: 1px solid #2a3142; border-radius: 8px; padding: 8px 12px; pointer-events: none; font-variant-numeric: tabular-nums; line-height: 1.5; }
```

- [ ] **Step 6: Type check and tests**

Run: `npx tsc --noEmit`
Expected: no errors (the red window of Tasks 3 to 8 closes here). `git grep -n "digGrid\|applyCut\|laserCut\|chargeCut\|borerCut\|vehicleCut\|shapeBounds\|TOOL_CODE\|T\.dig\." -- src tests` prints nothing.

Run: `npx vitest run`
Expected: all pass.

- [ ] **Step 7: Browser check on storm-1002 (real GPU)**

Set up the check once, outside the repo (it is not committed):

```bash
mkdir -p "$TEMP/block-check" && cd "$TEMP/block-check" && npm init -y >/dev/null && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm i playwright@1.56.0
```

Save the script from Task 10, Step 3 as `$TEMP/block-check/block-check.mjs`, then with the dev server on 5199 running:

Run: `cd "$TEMP/block-check" && node block-check.mjs storm-1002`
Expected: `All checks passed.` and `C:\Users\user\Desktop\block-digging-check.html` written. Open the page and look at the screenshots: an outlined block, a single clean cube cut with crisp edges whose rim follows the ground, the placed block with darkened edges, a charge crater, a borer shaft, a vehicle tunnel; no fresh-cut tint, no tool marks, no cracks or gaps where faces meet the smooth ground.

Then by hand in the same Chrome (`chrome.exe --use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist http://localhost:5199/viewer.html?blob=storm-1002`), Open 3D, choose Laser and hold the mouse on a block: cracks grow in 5 stages; letting go or looking away resets them; on granite at tier 3 the outline is red and nothing happens. Right-click places, keys 1 to 9 choose. Esc during a break resets it.

- [ ] **Step 8: Commit**

```bash
git add src/viewer/blockUi.ts src/viewer/view3d.ts src/viewer/main.ts viewer.html src/viewer/viewer.css tests/viewer/blockUi.test.ts
git commit -m "feat(viewer): block digging in the 3D view: hold to break, cracks, drops, stock and placing"
```

---

### Task 10: README and the final check on every world

**Files:**
- Modify: `README.md`
- Check script (not committed): `$TEMP/block-check/block-check.mjs`; result page `C:\Users\user\Desktop\block-digging-check.html`

**Interfaces:**
- Consumes: everything above; the dev-only `window.view3d` (`setCamera`, `holdTool`, `useTool`, `setChargeSize`, `selectMaterial`, `placeAimed`, `probe`, `blockState`, `digStats`)
- Produces: the README's Digging section; the Desktop check page

- [ ] **Step 1: Rewrite the README's Digging section**

In `README.md`, replace the whole `### Digging` section (from `### Digging` up to, not including, `## Planet viewer`):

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

with:

```markdown
### Digging

The ground is made of 1 m blocks that always exist, down to the bottom of the 500 m underground. Untouched ground,
caves and lava tubes keep their smooth natural shape; what the player changes is an exact cube. Near the camera
(about 100 m) the ground is drawn from 32 m chunks; beyond that the height-grid tiles draw it as before, and the two
meet without a visible seam. Each block holds one state byte (untouched, broken, or a placed material); only changed
blocks are stored, and the planet file is never changed.

A block exists where any natural ground is inside its cube; its material, ore, hazard and fractured flag are those of
the natural ground there. Breaking is hold-to-break: 0.3 s for regolith, sand, salt and ice up to 4 s for
iron-nickel, faster for each tool tier above the block's hardness and on fractured rock; a tool below the hardness
cannot break it. Cracks show the progress, which resets when you let go or look away. Four tools, each with a tier
from 1 to 5:

- **Hand laser**: the outlined block, up to 7 m away; hold to break.
- **Charge**: after a 2 s fuse, every block in a sphere 2 to 4 blocks across; half of its drops are lost.
- **Shaft borer**: a 3 x 3 column downward, one layer at a time, until the floor or rock it cannot cut.
- **Mining vehicle**: a 4 x 4 tunnel ahead, one slice at a time, slower in hard rock (hold F in the viewer).

A broken block drops a small block of its material, and an ore lump carrying its ore tonnes; drops fall, rest and
fly to the camera within 2 m, into the stock (blocks per material, ore per commodity). Blocks from the stock can be
placed back into any air cube. Each break reports the blocks per material, the ore per commodity and whether it broke
into gas, water or brine or dug in fractured rock. Cut faces and placed blocks show their material's rock look with a
thin dark line along each block edge, and ore glints on exposed rock. Meshing runs in a background worker (falling
back to the main thread if the worker fails).

Blocks and the stock are saved per planet in the browser (IndexedDB), keyed by planet id, generator version and
chunk. Digs saved by an older generator version or by the earlier smooth carving are set aside, and the viewer offers
to clear them. In the viewer, open a planet in 3D and pick a tool in the 3D bar: hold the mouse to break the outlined
block, click to set a charge or start the borer, hold F to drive the vehicle, right-click to place the block chosen
with keys 1 to 9 or the Place menu. The map's Player edits layer shows where the ground has been changed.
```

- [ ] **Step 2: Full test suite and build**

Run: `npx vitest run` then `npm run build`
Expected: every test passes (about 540); type check and build succeed.

- [ ] **Step 3: The check script**

If Task 9 did not set it up, run the setup command from Task 9, Step 7. The script, `$TEMP/block-check/block-check.mjs`:

```js
// Real-GPU browser check of block digging: every tool, drops and pickup, placing, reload, budgets and console
// errors, on each world given (all five by default). Writes C:\Users\user\Desktop\block-digging-check.html.
// Run from this folder: node block-check.mjs [planet-id ...]
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const WORLDS = ['moon-1001', 'storm-1002', 'asteroid-1003', 'giant-1004', 'ice-1005'];
const worlds = process.argv.length > 2 ? process.argv.slice(2) : WORLDS;
const OUT = 'C:\\Users\\user\\Desktop\\block-digging-check.html';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  executablePath: 'C:\\Users\\user\\AppData\\Local\\ms-playwright\\chromium-1194\\chrome-win\\chrome.exe',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});

const results = [];
for (const id of worlds) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  const v = (fn, arg) => page.evaluate(fn, arg);
  const shots = [];
  const shot = async (label) => shots.push({ label, png: (await page.locator('#view-3d').screenshot()).toString('base64') });
  const checks = [];
  const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail: String(detail) });

  const open = async () => {
    await page.goto(`http://localhost:5199/viewer.html?blob=${id}`);
    await page.waitForFunction((pid) => document.getElementById('current')?.textContent?.includes(pid), id, { timeout: 180000 });
    const t0 = Date.now();
    await page.click('#open-3d');
    // Two frames drawn: the first render, which compiles the terrain program, has finished.
    await page.waitForFunction(() => (window.view3d?.digStats().frames ?? 0) >= 2, null, { timeout: 120000 });
    const firstFrame = (Date.now() - t0) / 1000;
    await page.waitForFunction(() => window.view3d.digStats().chunks > 20, null, { timeout: 120000 });
    return firstFrame;
  };

  const renderer = await (async () => {
    await page.goto('http://localhost:5199/viewer.html');
    return v(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      const e = gl.getExtension('WEBGL_debug_renderer_info');
      return gl.getParameter(e.UNMASKED_RENDERER_WEBGL);
    });
  })();
  check('Real GPU (not SwiftShader)', !/swiftshader/i.test(renderer), renderer);

  const firstFrame = await open();
  check('First frame (shader compile) within 9.0 s', firstFrame <= 9.0, `${firstFrame.toFixed(2)} s`);

  // Stand 2.5 m over the ground at the start point, looking almost straight down, with the laser at tier 5.
  await page.click('#dig-tools button[data-tool="laser"]');
  await page.selectOption('#dig-tier', '5');
  // The start point: the view opens 60 m south-west of it, looking at it from 45 m up.
  const cam = await v(() => {
    const c = window.view3d.camera.position;
    return { x: Math.floor(c.x + 60) + 0.5, z: Math.floor(c.z - 60) + 0.5 };
  });
  await v(({ x, z }) => window.view3d.setCamera(x, 300, z, 0, -1.55), cam);
  const ground = await v(() => window.view3d.probe().ground);
  await v(({ x, z, g }) => window.view3d.setCamera(x, g + 2.5, z, 0, -1.55), { ...cam, g: ground });
  await sleep(1500);
  const aimed = await v(() => window.view3d.probe().aimed);
  check('Aims at a block below', aimed !== null, JSON.stringify(aimed?.block));
  await shot('Aimed block outline');

  // Hold to break: the block breaks after its time, shows within 2 frames, and drops an item.
  const t1 = Date.now();
  await v(() => window.view3d.holdTool(true));
  await page.waitForFunction((b) => window.view3d.blockState(b.x, b.y, b.z) !== 0, aimed.block, { timeout: 10000 });
  const breakSeconds = (Date.now() - t1) / 1000;
  await v(() => window.view3d.holdTool(false));
  await sleep(600);
  const stats1 = await v(() => window.view3d.digStats());
  check('Hold-to-break finished', breakSeconds < 5, `${breakSeconds.toFixed(2)} s`);
  check('Broken block on screen within 2 frames', stats1.lastCarveFrames >= 0 && stats1.lastCarveFrames <= 2, stats1.lastCarveFrames);
  check('Meshing in the worker', stats1.usingWorker, stats1.usingWorker);
  await shot('One broken block');

  // Pickup: come within 2 m of the drop; it flies to the camera and lands in the stock.
  await v(({ x, z, g }) => window.view3d.setCamera(x, g + 1.2, z, 0, -1.55), { ...cam, g: ground });
  await sleep(1500);
  const stock = await v(() => window.view3d.probe().stock);
  const material = Number(Object.keys(stock)[0] ?? 0);
  check('Drop picked up into the stock', material > 0, JSON.stringify(stock));

  // Place it back into the broken cube, from 2.5 m up again.
  await v(({ x, z, g }) => window.view3d.setCamera(x, g + 2.5, z, 0, -1.55), { ...cam, g: ground });
  await sleep(300);
  const placed = await v((m) => {
    window.view3d.selectMaterial(m);
    return window.view3d.placeAimed();
  }, material);
  check('Placed a block from the stock', placed?.ok === true, JSON.stringify(placed));
  await sleep(600);
  await shot('Placed block');

  // Charge: a 4-block sphere 6 m away, after its 2 s fuse.
  await page.click('#dig-tools button[data-tool="charge"]');
  await v(({ x, z, g }) => window.view3d.setCamera(x + 6, g + 4, z, Math.PI / 2, -0.5), { ...cam, g: ground });
  await v(() => {
    window.view3d.setChargeSize(4);
    window.view3d.useTool();
  });
  await sleep(2600);
  await shot('Charge crater');
  const report1 = await page.locator('#dig-report').innerText();
  check('Charge blast reported', /Charge/.test(report1) && /Broke \d+ blocks/.test(report1), report1.split('\n')[1]);

  // Borer: 4 s on a column 10 m off.
  await page.click('#dig-tools button[data-tool="borer"]');
  await v(({ x, z, g }) => window.view3d.setCamera(x - 10, g + 3, z, 0, -1.55), { ...cam, g: ground });
  await sleep(500);
  await v(() => window.view3d.useTool());
  await sleep(4000);
  await v(() => window.view3d.useTool());
  await shot('Borer shaft from above');
  const report2 = await page.locator('#dig-report').innerText();
  check('Borer bored', /Shaft borer/.test(report2) && /Broke \d+ blocks/.test(report2), report2.split('\n')[1]);

  // Vehicle: from 2 m under the ground 20 m off, drive 4 s ahead.
  await page.click('#dig-tools button[data-tool="vehicle"]');
  await v(({ x, z, g }) => window.view3d.setCamera(x, g - 2, z + 20, 0, 0), { ...cam, g: ground });
  await sleep(800);
  await v(() => window.view3d.holdTool(true));
  await sleep(4000);
  await v(() => window.view3d.holdTool(false));
  await shot('Vehicle tunnel from inside');
  const report3 = await page.locator('#dig-report').innerText();
  check('Vehicle drove', /Mining vehicle/.test(report3) && /Broke \d+ blocks/.test(report3), report3.split('\n')[1]);

  // Frame rate over 3 s, flying at the surface.
  await page.click('#dig-tools button[data-tool="fly"]');
  await v(({ x, z, g }) => window.view3d.setCamera(x, g + 20, z, 0.7, -0.35), { ...cam, g: ground });
  await sleep(1000);
  const f0 = await v(() => window.view3d.digStats().frames);
  await sleep(3000);
  const fps = ((await v(() => window.view3d.digStats().frames)) - f0) / 3;
  check('60 fps at High', fps >= 55, `${fps.toFixed(1)} fps`);
  const stats2 = await v(() => window.view3d.digStats());
  check('Re-mesh median under 5 ms', stats2.meshMsMedian < 5, `${stats2.meshMsMedian.toFixed(2)} ms`);
  await shot('Ground with the dig seen from 20 m');

  // Reload: the blocks and the stock come back.
  await sleep(1500); // the save queue's quiet time
  const placedState = await v((b) => window.view3d.blockState(b.x, b.y, b.z), aimed.block);
  await open();
  const back = await v((b) => window.view3d.blockState(b.x, b.y, b.z), aimed.block);
  check('Blocks kept after a reload', back === placedState, `${placedState} then ${back}`);
  check('Console clean', errors.length === 0, errors.join(' | ') || 'no errors');
  results.push({ id, checks, shots });
  await page.close();
}
await browser.close();

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Block digging check</title><style>
body{font:14px system-ui;background:#0b0e16;color:#dfe5f2;margin:24px}h2{margin-top:32px}table{border-collapse:collapse}
td{padding:4px 10px;border-bottom:1px solid #2a3142}.ok{color:#7bd88f}.bad{color:#ff6b6b}figure{display:inline-block;margin:8px}
img{width:520px;border:1px solid #2a3142}figcaption{color:#a8b0c4}</style></head><body><h1>Block digging check</h1>
<p>${new Date().toISOString()} · Chrome with --use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist · Quality High</p>
${results.map((r) => `<h2>${r.id}</h2><table>${r.checks.map((c) => `<tr><td class="${c.ok ? 'ok' : 'bad'}">${c.ok ? 'pass' : 'FAIL'}</td><td>${esc(c.name)}</td><td>${esc(c.detail)}</td></tr>`).join('')}</table>
${r.shots.map((s) => `<figure><img src="data:image/png;base64,${s.png}"><figcaption>${esc(s.label)}</figcaption></figure>`).join('')}`).join('')}
</body></html>`;
writeFileSync(OUT, html);
const failed = results.flatMap((r) => r.checks.filter((c) => !c.ok).map((c) => `${r.id}: ${c.name} (${c.detail})`));
console.log(failed.length ? `FAILED:\n${failed.join('\n')}` : 'All checks passed.');
console.log(`Wrote ${OUT}`);
process.exit(failed.length ? 1 : 0);
```

- [ ] **Step 4: Final browser check on all five worlds (real GPU)**

With the dev server on 5199 running:

Run: `cd "$TEMP/block-check" && node block-check.mjs`
Expected: `All checks passed.` On every world (moon-1001, storm-1002, asteroid-1003, giant-1004, ice-1005): real GPU renderer (not SwiftShader); first frame, which includes the terrain shader compile, within 9.0 s; a broken block on screen within 2 frames; meshing in the worker with a median re-mesh under 5 ms; at least 55 fps measured at High (60 fps target, on the GTX 1650 Ti); the drop picked up into the stock; a block placed back; charge, borer and vehicle each reporting broken blocks; blocks kept after a reload; no console errors.

Then open `C:\Users\user\Desktop\block-digging-check.html` and look at every screenshot: clean cube cuts whose rim follows the ground's curve, crisp flat cut faces in the rock's own look with darkened block edges, no fresh-cut tint or tool marks, no gaps or flicker where cut faces meet smooth ground or where chunks meet, smooth natural caves untouched. Reload the page by hand on one world: the stock panel shows the same counts as before.

- [ ] **Step 5: Commit**

```bash
git add README.md
git commit -m "docs: block digging in the README"
```
