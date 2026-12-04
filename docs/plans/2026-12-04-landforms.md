# Landforms Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give planets real landforms (canyons, cliffs, mesas, craters, volcanoes, dunes, ridges, sinkholes and alien forms), each anchored to the planet's underground. Also add an ice moon as a fifth planet type.

**Architecture:**
- **Pipeline order:**
  1. Generate the base terrain as today.
  2. Build the geology from the base terrain.
  3. Sample the geology near the surface for anchors (rare ore, gas, caves, salt).
  4. Run a registry of landform modules in a fixed order. Each places instances and reshapes the height map.
  5. Pick landing pads.
  6. Bake the volume under the final surface.
- **How cells use landforms:** each cell reads the landform records to decide three things:
  - fill material for built landforms;
  - layer uplift for raised landforms;
  - per-cell edits through a `cell` hook (volcano throats, vent shafts, sinkhole shafts).

**Tech Stack:** TypeScript, Vite, Vitest, Three.js (viewer only), Node worker_threads (CLI).

**Spec:** `docs/design/landforms.md`. It builds on `docs/design/underground-geology.md`.

## Global Constraints

- Generation stays deterministic: same seed, type and generator version give the same bytes, however the tiles are split between workers.
- `GENERATOR_VERSION` becomes 3. The blob `FORMAT_VERSION` becomes 3, because heights change from 1 cm to 2 cm units.
- Asteroids get no landforms. Their heights are byte-identical to the base terrain plus pad flattening.
- Final relief (lowest to highest point) per type:
  - calm moon 150 to 200 m;
  - storm world 250 to 350 m;
  - heavy giant 400 to 500 m;
  - ice moon 200 to 300 m.
- No AI attribution anywhere: no Co-Authored-By, no "Generated with", no mention of Claude or AI in code, comments, docs or commits, and no tool-named folders.
- Commit on `main` with the messages given. Do not push until Task 12.
- Every number that is a tuning value lives in the module that uses it, as a named constant or a clearly commented literal, and stays the same between runs.
- Plain-English names and comments. No jargon without a short explanation.

## Notes on decisions the spec left open

- **Heights:** the height grid stores Int16 in 2 cm steps, giving ±655 m. In 1 cm steps the giant's volcanoes would overflow at ±327 m.
- **Ice moon resources:** "Water ice" is already the asteroid's uncommon resource, and a resource has one tier everywhere. So the ice moon's common resource is a new one, **Glacier ice**. The others are **Methane ice** (uncommon) and **Frost opal** (rare).
- **The `cell` hook:** the spec's carve hook is real and used now. Volcano throats, vent shafts and sinkhole shafts edit cells through it. Plan 2 adds arches and overhangs through the same hook.
- **Fault cliffs:** fault cliffs add height without lifting layers, because the fault already offsets the layers (spec 6.4).

## File structure

New:
- `src/landforms/types.ts`: `Landform`, `LandformModule`, `PlaceContext`, `LandformId`
- `src/landforms/shape.ts`: shared maths: smooth steps, path distance, wandering paths, cellular noise, point spreading
- `src/landforms/registry.ts`: module registry and application order
- `src/landforms/lookup.ts`: spatial index of placed landforms, for per-column lookups
- `src/landforms/index.ts`: registers every module; the only import other code uses
- `src/landforms/anchors.ts`: samples the geology near the surface for anchors
- `src/landforms/apply.ts`: places every module's instances, builds the final heights, fits the relief
- `src/landforms/impact.ts`: crater, glassCrater, rings
- `src/landforms/tectonic.ts`: faultCliff, ridges, doubleRidge, mesas, plateau, columns
- `src/landforms/water.ts`: canyon, fan, dryLake, trough, rille
- `src/landforms/volcanic.ts`: volcano, caldera, lavaFlow, chaos
- `src/landforms/anchored.ts`: spires, vents, sinkholes, saltDome
- `src/landforms/surface.ts`: dunes, blades, cracks, pits
- `src/viewer/landformMap.ts`: outlines, summaries and the landform under a point, for the viewer
- Tests under `tests/landforms/` and `tests/viewer/landformMap.test.ts`

Changed:
- `src/planetgen/heightField.ts`: 2 cm units
- `src/blob/codec.ts`: format version 3
- `src/planetgen/landing.ts`: pad y rounded to 2 cm; optional excluded ground
- `src/data/planetTypes.ts`: relief and landform weights per type; the ice moon
- `src/data/resources.ts`: three ice moon resources
- `src/geology/materials.ts`: ice crust, methane ice, sand
- `src/geology/stack.ts`: icy layer stack
- `src/geology/model.ts`: `typeId`, `landforms`, `landformScale` in `GeologyMeta`; ice ore layer
- `src/geology/column.ts`: base height, built fill, uplift, cell hooks, regolith on steep ground, methane ore
- `src/planetgen/generate.ts`: the new pipeline order
- `src/viewer/*`, `viewer.html`, `scripts/gen.ts`, `README.md`, `docs/design/landforms.md`

---

### Task 1: Heights in 2 cm steps, blob format 3

**Files:**
- Modify: `src/planetgen/heightField.ts`
- Modify: `src/blob/codec.ts` (the `FORMAT_VERSION` constant and the layout comment)
- Modify: `src/planetgen/landing.ts:80`
- Test: `tests/planetgen/heightField.test.ts`

**Interfaces:**
- Produces: `HEIGHT_STEPS_PER_METRE = 50` exported from `heightField.ts`. `HeightField` keeps its API (`get`, `setHeight`, `height`, `minMax`, `slopeDeg`, `data`, `n`, `size`, `spacing`).

- [ ] **Step 1: Update the height field test**

In `tests/planetgen/heightField.test.ts`, replace the test `'stores heights to the centimetre'` with:

```ts
  it('stores heights in 2 cm steps, up to about 655 m either way', () => {
    const f = new HeightField(8, 2);
    f.setHeight(1, 1, 12.3456);
    expect(f.get(1, 1)).toBeCloseTo(12.34, 6);
    f.setHeight(2, 2, 600);
    f.setHeight(3, 3, -600);
    expect(f.get(2, 2)).toBe(600);
    expect(f.get(3, 3)).toBe(-600);
    expect(f.minMax()).toEqual({ min: -600, max: 600 });
  });
```

- [ ] **Step 2: Run it and watch it fail**

Run: `npx vitest run tests/planetgen/heightField.test.ts`
Expected: FAIL. 600 m is clamped to 327.67.

- [ ] **Step 3: Change the unit**

In `src/planetgen/heightField.ts`:

```ts
/** Height samples are stored as whole steps of 2 cm, so an Int16 holds about ±655 m. */
export const HEIGHT_STEPS_PER_METRE = 50;
```

Update the class doc comment's first sentence to: `A square height grid, stored in steps of 2 cm.` Then make these replacements:

- `get`: `return this.data[k * this.n + i] / HEIGHT_STEPS_PER_METRE;`
- `setHeight`: `this.data[k * this.n + i] = Math.max(-32768, Math.min(32767, Math.round(metres * HEIGHT_STEPS_PER_METRE)));`
- `minMax`: `this.range = { min: min / HEIGHT_STEPS_PER_METRE, max: max / HEIGHT_STEPS_PER_METRE };`

- [ ] **Step 4: Round pad heights to the same step**

In `src/planetgen/landing.ts`, import `HEIGHT_STEPS_PER_METRE` from `./heightField` and change the `y:` line in `chooseLandingAreas` to:

```ts
      y: Math.round(field.height(c.x, c.z) * HEIGHT_STEPS_PER_METRE) / HEIGHT_STEPS_PER_METRE,
```

This keeps every flattened pad exactly at `a.y`.

- [ ] **Step 5: Bump the blob format**

In `src/blob/codec.ts`:
- Set `FORMAT_VERSION` to `3`.
- In the layout comment, change `gzipped Int16 heights in cm` to `gzipped Int16 heights in 2 cm steps`.

The existing version check already tells older files to "Generate the planet again with npm run gen."

- [ ] **Step 6: Run the whole suite**

Run: `npm test`
Expected: every test passes. If a blob test hard-codes version 2, change it to use `FORMAT_VERSION`.

- [ ] **Step 7: Commit**

```bash
git add src/planetgen/heightField.ts src/planetgen/landing.ts src/blob/codec.ts tests/planetgen/heightField.test.ts tests/blob
git commit -m "feat: store heights in 2 cm steps so taller terrain fits, blob format 3"
```

---

### Task 2: Landform framework

**Files:**
- Create: `src/landforms/types.ts`, `src/landforms/shape.ts`, `src/landforms/registry.ts`, `src/landforms/lookup.ts`, `src/landforms/index.ts`, `src/landforms/anchors.ts`, `src/landforms/apply.ts`
- Modify: `src/data/planetTypes.ts` (new fields on every type)
- Modify: `src/geology/model.ts` (new `GeologyMeta` fields)
- Test: `tests/landforms/fakes.ts`, `tests/landforms/framework.test.ts`

**Interfaces:**
- Consumes:
  - `HeightField` (Task 1)
  - `prepareColumn`, `newColumn`, `evalCell`, `newCellInfo`, `CAVE` from `src/geology/column.ts`
  - `GAS`, `SALT`, `oreTier` from `src/geology/materials.ts`
- Produces:
  - `src/landforms/types.ts`: `LandformId`, `LandformKind`, `Landform`, `PlaceContext`, `LandformModule` (code below)
  - `src/landforms/shape.ts`:
    - `clamp01`, `smooth`, `sstep(e0, e1, v)`, `r2(v)`
    - `dist(l, x, z)`, `landform(id, x, z, radius, size, seed, angle?, data?)`
    - `PathHit`, `pathDistance(pts, start, x, z, out)`, `pathCircle(pts, start, pad)`
    - `wander(rand, x, z, angle, length, step, wiggle, size)`
    - `CellHit`, `cells(x, z, seed, out)`
    - `spot(rand, size, margin)`, `seedFrom(rand)`, `spread(list, count, gap, rand)`
  - `src/landforms/registry.ts`: `ORDER`, `registerLandform`, `unregisterLandform`, `landformModule`, `orderedModules`
  - `src/landforms/lookup.ts`: `landformsNear(g, x, z)`
  - `src/landforms/index.ts`: re-exports the registry functions and `landformsNear`; registers every module
  - `src/landforms/anchors.ts`: `AnchorPoint`, `Anchors`, `ANCHOR_STEP`, `ANCHOR_DEPTH`, `findAnchors(g, base)`
  - `src/landforms/apply.ts`: `LandformResult`, `moduleSeed(seed, id)`, `fitScale(base, final, range)`, `applyLandforms(seed, type, geology, base)`
  - `PlanetType`: `relief: [number, number] | null`, `landforms: Partial<Record<LandformId, number>>`
  - `GeologyMeta`: `typeId: PlanetTypeId`, `landforms: Landform[]`, `landformScale: number`

- [ ] **Step 1: Write the types**

Create `src/landforms/types.ts`:

```ts
import type { PlanetType } from '../data/planetTypes';
import type { CellInfo, ColumnContext } from '../geology/column';
import type { GeologyMeta } from '../geology/model';
import type { HeightField } from '../planetgen/heightField';
import type { Anchors } from './anchors';

export type LandformId =
  | 'crater' | 'glassCrater' | 'rings'
  | 'faultCliff' | 'ridges' | 'doubleRidge' | 'mesas' | 'plateau' | 'columns'
  | 'canyon' | 'fan' | 'dryLake' | 'trough' | 'rille'
  | 'volcano' | 'caldera' | 'lavaFlow' | 'chaos'
  | 'spires' | 'vents' | 'sinkholes' | 'saltDome'
  | 'dunes' | 'blades' | 'cracks' | 'pits';

/** Built landforms sit on top with their own material, cuts remove ground, raised ones lift the ground. */
export type LandformKind = 'built' | 'cut' | 'raised';

/** One placed landform. Plain JSON, stored in the planet metadata. */
export interface Landform {
  id: LandformId;
  /** Centre, and the radius of a circle holding everything it changes. */
  x: number;
  z: number;
  radius: number;
  /** Main vertical size in metres: height for built and raised landforms, depth for cuts. */
  size: number;
  /** Orientation in radians, where it has one. */
  angle: number;
  seed: number;
  /** Numbers only this kind of landform uses, documented in its module (path points, a material id and so on). */
  data: number[];
}

export interface PlaceContext {
  seed: number;
  type: PlanetType;
  geology: GeologyMeta;
  /** The base terrain, before any landform. */
  base: HeightField;
  anchors: Anchors;
  /** Target relief for this planet, metres from the lowest to the highest point. */
  relief: number;
  /** This module's weight for the planet type, 0 to 1. */
  weight: number;
  /** Seeded random numbers for this module only. */
  rand: () => number;
  /** Instances placed by modules that ran earlier. */
  placed: readonly Landform[];
}

export interface LandformModule {
  id: LandformId;
  /** Shown in the viewer, singular: "Canyon". */
  name: string;
  kind: LandformKind;
  place(ctx: PlaceContext): Landform[];
  /** New surface height at (x, z), given the height so far. Only called inside the instance's bounding square. */
  height(l: Landform, x: number, z: number, h: number): number;
  /** Raised landforms that bend the layers: metres the layers are lifted at (x, z), equal to the height it adds. */
  uplift?(l: Landform, x: number, z: number): number;
  /** Built landforms: material between the base and final surface at (x, z), or 0 for none here. */
  fill?(l: Landform, x: number, z: number): number;
  /** Edits a solid cell after the geology has decided it: throats, shafts, ore in spires. Plan 2 adds arches here. */
  cell?(l: Landform, x: number, y: number, z: number, c: ColumnContext, out: CellInfo): void;
  /** True where no landing pad may go. */
  noPads?(l: Landform, x: number, z: number): boolean;
  /** True where a point counts as being on this landform, for labels in the viewer. */
  inside(l: Landform, x: number, z: number): boolean;
}
```

- [ ] **Step 2: Write the shared maths**

Create `src/landforms/shape.ts`:

```ts
import { hash3 } from '../core/random';
import type { Landform, LandformId } from './types';

export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const smooth = (t: number) => t * t * (3 - 2 * t);
/** 0 at e0, 1 at e1, smooth in between. e0 may be larger than e1. */
export const sstep = (e0: number, e1: number, v: number) => smooth(clamp01((v - e0) / (e1 - e0)));
/** Rounded to the centimetre, to keep the stored metadata short. */
export const r2 = (v: number) => Math.round(v * 100) / 100;
export const dist = (l: Landform, x: number, z: number) => Math.hypot(x - l.x, z - l.z);
export const seedFrom = (rand: () => number) => Math.floor(rand() * 2147483647);

/** A new landform record. Position, size and angle are rounded; `data` is kept exactly as given. */
export function landform(id: LandformId, x: number, z: number, radius: number, size: number, seed: number, angle = 0, data: number[] = []): Landform {
  return { id, x: r2(x), z: r2(z), radius: r2(radius), size: r2(size), angle: r2(angle), seed, data };
}

export interface PathHit {
  d: number;
  along: number;
}

/**
 * Distance from (x, z) to a polyline stored flat as [x0, z0, x1, z1, …] from index `start`,
 * and how far along the line the nearest point is, in metres.
 */
export function pathDistance(pts: ArrayLike<number>, start: number, x: number, z: number, out: PathHit): PathHit {
  out.d = Infinity;
  out.along = 0;
  let run = 0;
  for (let i = start; i + 3 < pts.length; i += 2) {
    const ax = pts[i], az = pts[i + 1], dx = pts[i + 2] - ax, dz = pts[i + 3] - az;
    const len2 = dx * dx + dz * dz, len = Math.sqrt(len2);
    const t = len2 > 0 ? clamp01(((x - ax) * dx + (z - az) * dz) / len2) : 0;
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < out.d) {
      out.d = d;
      out.along = run + t * len;
    }
    run += len;
  }
  return out;
}

/** Centre and radius of a circle holding a polyline (stored as in pathDistance), widened by `pad`. */
export function pathCircle(pts: ArrayLike<number>, start: number, pad: number): { x: number; z: number; radius: number } {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let i = start; i + 1 < pts.length; i += 2) {
    x0 = Math.min(x0, pts[i]);
    x1 = Math.max(x1, pts[i]);
    z0 = Math.min(z0, pts[i + 1]);
    z1 = Math.max(z1, pts[i + 1]);
  }
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, radius: Math.hypot(x1 - x0, z1 - z0) / 2 + pad };
}

/** A wandering path from (x, z), heading `angle`, turning by up to `wiggle` radians each `step` metres. Stops at the planet edge. */
export function wander(rand: () => number, x: number, z: number, angle: number, length: number, step: number, wiggle: number, size: number): number[] {
  const pts = [x, z];
  let a = angle;
  for (let s = step; s <= length; s += step) {
    a += (rand() - 0.5) * 2 * wiggle;
    x += Math.cos(a) * step;
    z += Math.sin(a) * step;
    if (x < 0 || z < 0 || x > size || z > size) break;
    pts.push(x, z);
  }
  return pts;
}

export interface CellHit {
  /** Distances to the nearest and second-nearest cell centre, in cell widths. */
  d1: number;
  d2: number;
  /** Random number in [0, 1) belonging to the nearest cell. */
  id: number;
  /** Position of the nearest cell's centre, in cell widths. */
  px: number;
  pz: number;
}

/** Cellular noise: space split into irregular cells around one random centre per unit square. */
export function cells(x: number, z: number, seed: number, out: CellHit): CellHit {
  const xi = Math.floor(x), zi = Math.floor(z);
  out.d1 = Infinity;
  out.d2 = Infinity;
  for (let k = -1; k <= 1; k++)
    for (let i = -1; i <= 1; i++) {
      const cx = xi + i, cz = zi + k;
      const px = cx + hash3(cx, cz, seed), pz = cz + hash3(cx, cz, seed + 1);
      const d = Math.hypot(x - px, z - pz);
      if (d < out.d1) {
        out.d2 = out.d1;
        out.d1 = d;
        out.id = hash3(cx, cz, seed + 2);
        out.px = px;
        out.pz = pz;
      } else if (d < out.d2) out.d2 = d;
    }
  return out;
}

/** A random coordinate at least `margin` from both edges. */
export const spot = (rand: () => number, size: number, margin: number) => margin + rand() * Math.max(0, size - 2 * margin);

/** Up to `count` items of `list`, at least `gap` metres apart, taken in a seeded random order. */
export function spread<T extends { x: number; z: number }>(list: readonly T[], count: number, gap: number, rand: () => number): T[] {
  const order = list.map((p) => ({ p, k: rand() })).sort((a, b) => a.k - b.k);
  const out: T[] = [];
  for (const { p } of order) {
    if (out.length >= count) break;
    if (out.every((o) => Math.hypot(o.x - p.x, o.z - p.z) >= gap)) out.push(p);
  }
  return out;
}
```

- [ ] **Step 3: Write the registry, lookup and index**

Create `src/landforms/registry.ts`:

```ts
import type { LandformId, LandformModule } from './types';

/** The order landforms are applied in: large forms, structure, cuts, deposits, then small forms (spec section 4.3). */
export const ORDER: readonly LandformId[] = [
  'ridges', 'volcano', 'caldera', 'rings', 'saltDome', 'plateau',
  'faultCliff', 'mesas', 'columns',
  'canyon', 'trough', 'cracks', 'crater', 'glassCrater', 'sinkholes', 'pits', 'rille',
  'lavaFlow', 'fan', 'dunes', 'dryLake',
  'vents', 'spires', 'blades', 'doubleRidge', 'chaos',
];

const modules = new Map<string, LandformModule>();

export function registerLandform(m: LandformModule): void {
  modules.set(m.id, m);
}

export function unregisterLandform(id: string): void {
  modules.delete(id);
}

export function landformModule(id: string): LandformModule {
  const m = modules.get(id);
  if (!m) throw new Error(`Unknown landform: ${id}`);
  return m;
}

/** Every registered module in application order. Modules missing from ORDER (test modules) come last, by id. */
export function orderedModules(): LandformModule[] {
  const rank = (id: string) => {
    const i = ORDER.indexOf(id as LandformId);
    return i < 0 ? ORDER.length : i;
  };
  return [...modules.values()].sort((a, b) => rank(a.id) - rank(b.id) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
```

Create `src/landforms/lookup.ts`:

```ts
import type { GeologyMeta } from '../geology/model';
import type { Landform } from './types';

/** Side of one square of the index, in metres. */
const BUCKET = 128;
const EMPTY: readonly Landform[] = [];

interface Index {
  n: number;
  buckets: Landform[][];
}

const cache = new WeakMap<readonly Landform[], Index>();

function build(list: readonly Landform[], size: number): Index {
  const n = Math.max(1, Math.ceil(size / BUCKET));
  const buckets: Landform[][] = Array.from({ length: n * n }, () => []);
  const at = (v: number) => Math.max(0, Math.min(n - 1, Math.floor(v / BUCKET)));
  for (const l of list)
    for (let k = at(l.z - l.radius); k <= at(l.z + l.radius); k++)
      for (let i = at(l.x - l.radius); i <= at(l.x + l.radius); i++) buckets[k * n + i].push(l);
  return { n, buckets };
}

/** Landforms whose bounding square may cover (x, z), in placement order. */
export function landformsNear(g: GeologyMeta, x: number, z: number): readonly Landform[] {
  if (!g.landforms.length) return EMPTY;
  let idx = cache.get(g.landforms);
  if (!idx) {
    idx = build(g.landforms, g.grid.nx * g.grid.cell);
    cache.set(g.landforms, idx);
  }
  const i = Math.floor(x / BUCKET), k = Math.floor(z / BUCKET);
  if (i < 0 || k < 0 || i >= idx.n || k >= idx.n) return EMPTY;
  return idx.buckets[k * idx.n + i];
}
```

Create `src/landforms/index.ts`:

```ts
import { registerLandform } from './registry';
import type { LandformModule } from './types';

/** Every landform module. Each later task adds its group here. */
const groups: LandformModule[][] = [];
for (const group of groups) for (const m of group) registerLandform(m);

export { ORDER, landformModule, orderedModules, registerLandform, unregisterLandform } from './registry';
export { landformsNear } from './lookup';
```

- [ ] **Step 4: Add the new fields to planet types and geology**

In `src/data/planetTypes.ts`, import the type and add two fields to `PlanetType`, after `geology`:

```ts
import type { LandformId } from '../landforms/types';
```

```ts
  /** Lowest-to-highest range of the final surface once landforms are added; null keeps the base terrain. */
  relief: [number, number] | null;
  /** Chance and amount of each landform on this type, 0 to 1. */
  landforms: Partial<Record<LandformId, number>>;
```

Add `relief: null, landforms: {},` to each of the four types, after `geology: { … },`. Task 10 sets the real values.

In `src/geology/model.ts`:
- Import `PlanetTypeId` alongside `PlanetType` (`import type { PlanetType, PlanetTypeId } from '../data/planetTypes';`).
- Import `import type { Landform } from '../landforms/types';`.
- Add to `GeologyMeta`, after `seed`:

```ts
  typeId: PlanetTypeId;
```

and after `craters`:

```ts
  /** Landforms on the surface, in the order they were applied. */
  landforms: Landform[];
  /** Factor the landforms' height changes were scaled by to fit the type's relief; uplift is scaled the same way. */
  landformScale: number;
```

In `buildGeology`'s returned object, add `typeId: type.id,` after `seed,`, and add `landforms: [], landformScale: 1,` after `craters: …,`.

- [ ] **Step 5: Write the anchors**

Create `src/landforms/anchors.ts`:

```ts
import { CAVE, evalCell, newCellInfo, newColumn, prepareColumn } from '../geology/column';
import { GAS, SALT, oreTier } from '../geology/materials';
import type { GeologyMeta } from '../geology/model';
import type { HeightField } from '../planetgen/heightField';

/** Metres between samples, and how deep under the surface they look. */
export const ANCHOR_STEP = 32, ANCHOR_DEPTH = 40;

export interface AnchorPoint {
  x: number;
  z: number;
  /** Metres below the base surface where it was found. */
  depth: number;
  /** The rock there. */
  material: number;
}

/** Where things the landforms hang on come close to the surface. */
export interface Anchors {
  rareOre: AnchorPoint[];
  gas: AnchorPoint[];
  /** Limestone caves and lava tubes. */
  caves: AnchorPoint[];
  salt: AnchorPoint[];
  /** Rock 10 m under the surface at each sample, row by row (z then x), `n` per side, `step` metres apart. */
  host: Uint8Array;
  n: number;
  step: number;
}

export function findAnchors(g: GeologyMeta, base: HeightField): Anchors {
  const step = ANCHOR_STEP, n = Math.max(1, Math.floor(base.size / step));
  const out: Anchors = { rareOre: [], gas: [], caves: [], salt: [], host: new Uint8Array(n * n), n, step };
  const c = newColumn(g), info = newCellInfo();
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * step, z = (k + 0.5) * step;
      prepareColumn(g, base, x, z, c);
      let ore = false, gas = false, cave = false, salt = false;
      for (let d = 2; d < ANCHOR_DEPTH; d += 4) {
        evalCell(g, c, c.surface - d, info);
        if (d === 10) out.host[k * n + i] = info.host;
        if (!ore && oreTier(info.ore) === 3) {
          out.rareOre.push({ x, z, depth: d, material: info.host });
          ore = true;
        }
        if (!gas && info.material === GAS) {
          out.gas.push({ x, z, depth: d, material: info.host });
          gas = true;
        }
        if (!cave && (info.cave === CAVE.karst || info.cave === CAVE.lavaTube)) {
          out.caves.push({ x, z, depth: d, material: info.host });
          cave = true;
        }
        if (!salt && info.host === SALT) {
          out.salt.push({ x, z, depth: d, material: SALT });
          salt = true;
        }
      }
    }
  return out;
}
```

- [ ] **Step 6: Write the application step**

Create `src/landforms/apply.ts`:

```ts
import { mulberry32 } from '../core/random';
import type { PlanetType } from '../data/planetTypes';
import type { GeologyMeta } from '../geology/model';
import { HeightField } from '../planetgen/heightField';
import { findAnchors } from './anchors';
import { orderedModules } from './index';
import type { Landform, LandformModule } from './types';

export interface LandformResult {
  heights: HeightField;
  landforms: Landform[];
  scale: number;
}

/** A seed for one module from the planet seed and the module's name, so adding a module never moves another. */
export function moduleSeed(seed: number, id: string): number {
  let h = seed | 0;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
  return (h ^ (h >>> 15)) >>> 0;
}

function reliefAt(base: Float64Array, final: Float64Array, k: number): number {
  let lo = Infinity, hi = -Infinity;
  for (let j = 0; j < base.length; j++) {
    const v = base[j] + k * (final[j] - base[j]);
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return hi - lo;
}

/**
 * Factor for the landforms' height changes that brings the relief into [lo, hi]. It is 1 when the relief is already
 * inside, searched between 0 and 1 when too tall, and between 1 and 1.6 when too flat. Rounded to 0.001 so it can be stored.
 */
export function fitScale(base: Float64Array, final: Float64Array, [lo, hi]: [number, number]): number {
  const r1 = reliefAt(base, final, 1);
  if (r1 >= lo && r1 <= hi) return 1;
  if (r1 > hi) {
    let a = 0, b = 1;
    for (let it = 0; it < 20; it++) {
      const m = (a + b) / 2;
      if (reliefAt(base, final, m) <= hi) a = m;
      else b = m;
    }
    return Math.floor(a * 1000) / 1000;
  }
  let a = 1, b = 1.6;
  if (reliefAt(base, final, b) < lo) return b;
  for (let it = 0; it < 20; it++) {
    const m = (a + b) / 2;
    if (reliefAt(base, final, m) >= lo) b = m;
    else a = m;
  }
  return Math.ceil(b * 1000) / 1000;
}

/** Places every eligible module's landforms on the base terrain and builds the final heights. */
export function applyLandforms(seed: number, type: PlanetType, geology: GeologyMeta, base: HeightField): LandformResult {
  const heights = new HeightField(base.size, base.spacing, base.data.slice());
  if (!type.relief || !Object.keys(type.landforms).length) return { heights, landforms: [], scale: 1 };

  const relief = type.relief[0] + (type.relief[1] - type.relief[0]) * mulberry32(moduleSeed(seed, 'relief'))();
  const anchors = findAnchors(geology, base);
  const placed: Landform[] = [];
  const runs: { m: LandformModule; list: Landform[] }[] = [];
  for (const m of orderedModules()) {
    const weight = type.landforms[m.id] ?? 0;
    if (weight <= 0) continue;
    const rand = mulberry32(moduleSeed(seed, m.id));
    if (rand() >= weight) continue;
    const list = m.place({ seed, type, geology, base, anchors, relief, weight, rand, placed });
    placed.push(...list);
    runs.push({ m, list });
  }
  if (!placed.length) return { heights, landforms: [], scale: 1 };

  const n = base.n, sp = base.spacing;
  const b = new Float64Array(n * n), f = new Float64Array(n * n);
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) b[k * n + i] = f[k * n + i] = base.get(i, k);
  for (const { m, list } of runs)
    for (const l of list) {
      const i0 = Math.max(0, Math.floor((l.x - l.radius) / sp)), i1 = Math.min(n - 1, Math.ceil((l.x + l.radius) / sp));
      const k0 = Math.max(0, Math.floor((l.z - l.radius) / sp)), k1 = Math.min(n - 1, Math.ceil((l.z + l.radius) / sp));
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) f[k * n + i] = m.height(l, i * sp, k * sp, f[k * n + i]);
    }
  const scale = fitScale(b, f, type.relief);
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) heights.setHeight(i, k, b[k * n + i] + scale * (f[k * n + i] - b[k * n + i]));
  return { heights, landforms: placed, scale };
}
```

- [ ] **Step 7: Write the test modules**

Create `tests/landforms/fakes.ts`:

```ts
import type { PlanetType } from '../../src/data/planetTypes';
import { BASALT, INTRUSION } from '../../src/geology/materials';
import type { Landform, LandformId, LandformModule } from '../../src/landforms/types';

const one = (id: string, x: number, z: number, radius: number, size: number): Landform =>
  ({ id: id as LandformId, x, z, radius, size, angle: 0, seed: 1, data: [] });
const d = (l: Landform, x: number, z: number) => Math.hypot(x - l.x, z - l.z);
const dome = (l: Landform, x: number, z: number) => {
  const q = d(l, x, z) / l.radius;
  return q < 1 ? l.size * (1 - q * q) ** 2 : 0;
};

/** A basalt cone in the middle, with an intrusion pipe down its centre. */
export const testBuilt: LandformModule = {
  id: 'testBuilt' as LandformId, name: 'Test cone', kind: 'built',
  place: (ctx) => [one('testBuilt', ctx.base.size * 0.5, ctx.base.size * 0.5, 100, 60)],
  height: (l, x, z, h) => h + l.size * Math.max(0, 1 - d(l, x, z) / l.radius),
  fill: (l, x, z) => (d(l, x, z) < l.radius ? BASALT : 0),
  cell: (l, x, _y, z, _c, out) => {
    if (d(l, x, z) < 6) out.material = INTRUSION;
  },
  noPads: (l, x, z) => d(l, x, z) < l.radius,
  inside: (l, x, z) => d(l, x, z) < l.radius,
};

/** A dome a quarter of the way in, lifting the layers with it. */
export const testRaised: LandformModule = {
  id: 'testRaised' as LandformId, name: 'Test dome', kind: 'raised',
  place: (ctx) => [one('testRaised', ctx.base.size * 0.25, ctx.base.size * 0.25, 120, 40)],
  height: (l, x, z, h) => h + dome(l, x, z),
  uplift: dome,
  inside: (l, x, z) => d(l, x, z) < l.radius,
};

/** A pit three quarters of the way in. */
export const testCut: LandformModule = {
  id: 'testCut' as LandformId, name: 'Test pit', kind: 'cut',
  place: (ctx) => [one('testCut', ctx.base.size * 0.75, ctx.base.size * 0.75, 80, 30)],
  height: (l, x, z, h) => {
    const q = d(l, x, z) / l.radius;
    return q < 1 ? h - l.size * (1 - q * q) : h;
  },
  inside: (l, x, z) => d(l, x, z) < l.radius,
};

export const testModules = [testBuilt, testRaised, testCut];

/** A copy of a real type with the three test landforms and the given relief. */
export function testType(base: PlanetType, relief: [number, number] | null): PlanetType {
  const landforms = relief ? ({ testBuilt: 1, testRaised: 1, testCut: 1 } as PlanetType['landforms']) : {};
  return { ...base, relief, landforms };
}
```

- [ ] **Step 8: Write the framework tests**

Create `tests/landforms/framework.test.ts`:

```ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/core/random';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { buildGeology } from '../../src/geology/model';
import { findAnchors } from '../../src/landforms/anchors';
import { applyLandforms, fitScale, moduleSeed } from '../../src/landforms/apply';
import { landformModule, landformsNear, orderedModules, registerLandform, unregisterLandform } from '../../src/landforms';
import { cells, pathDistance, spread, sstep, wander, type CellHit, type PathHit } from '../../src/landforms/shape';
import { generateHeights } from '../../src/planetgen/terrain';
import { testModules, testType } from './fakes';

const grid = { size: 1024, spacing: 8 };

beforeAll(() => testModules.forEach(registerLandform));
afterAll(() => testModules.forEach((m) => unregisterLandform(m.id)));

describe('shape helpers', () => {
  it('steps smoothly either way', () => {
    expect(sstep(0, 10, -1)).toBe(0);
    expect(sstep(0, 10, 5)).toBeCloseTo(0.5, 6);
    expect(sstep(10, 0, 0)).toBe(1);
  });
  it('measures distance and progress along a path', () => {
    const hit: PathHit = { d: 0, along: 0 };
    pathDistance([9, 0, 0, 100, 0, 100, 100], 1, 50, 10, hit);
    expect(hit.d).toBeCloseTo(10, 6);
    expect(hit.along).toBeCloseTo(50, 6);
    pathDistance([9, 0, 0, 100, 0, 100, 100], 1, 110, 50, hit);
    expect(hit.d).toBeCloseTo(10, 6);
    expect(hit.along).toBeCloseTo(150, 6);
  });
  it('splits space into cells with the nearest centre first', () => {
    const hit = { d1: 0, d2: 0, id: 0, px: 0, pz: 0 } as CellHit;
    for (let i = 0; i < 50; i++) {
      cells(i * 0.37, i * 0.61, 5, hit);
      expect(hit.d1).toBeLessThanOrEqual(hit.d2);
      expect(hit.id).toBeGreaterThanOrEqual(0);
      expect(hit.id).toBeLessThan(1);
    }
  });
  it('keeps wandering paths on the planet and spread points apart', () => {
    const pts = wander(mulberry32(3), 500, 500, 0, 3000, 40, 0.5, 1000);
    for (let i = 0; i < pts.length; i++) {
      expect(pts[i]).toBeGreaterThanOrEqual(0);
      expect(pts[i]).toBeLessThanOrEqual(1000);
    }
    const list = Array.from({ length: 40 }, (_, i) => ({ x: (i % 8) * 30, z: Math.floor(i / 8) * 30 }));
    const picked = spread(list, 10, 70, mulberry32(4));
    for (const a of picked) for (const b of picked) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(70);
  });
});

describe('registry', () => {
  it('orders modules, with unknown ids last, and rejects unknown lookups', () => {
    const ids = orderedModules().map((m) => m.id);
    expect(ids.slice(-3)).toEqual(['testBuilt', 'testCut', 'testRaised']);
    expect(() => landformModule('nope')).toThrow('Unknown landform: nope');
  });
  it('gives each module its own stable seed', () => {
    expect(moduleSeed(7, 'canyon')).toBe(moduleSeed(7, 'canyon'));
    expect(moduleSeed(7, 'canyon')).not.toBe(moduleSeed(7, 'crater'));
    expect(moduleSeed(7, 'canyon')).not.toBe(moduleSeed(8, 'canyon'));
  });
});

describe('fitScale', () => {
  const base = new Float64Array([0, 10, 20]);
  const final = new Float64Array([0, 10, 220]);
  it('keeps 1 inside the range, shrinks when too tall and grows when too flat', () => {
    expect(fitScale(base, final, [100, 300])).toBe(1);
    const down = fitScale(base, final, [50, 120]);
    expect(20 + down * 200).toBeLessThanOrEqual(120.001);
    const up = fitScale(base, final, [300, 400]);
    expect(20 + up * 200).toBeGreaterThanOrEqual(299.999);
    expect(fitScale(base, final, [900, 1000])).toBe(1.6);
  });
});

describe('applyLandforms', () => {
  const storm = PLANET_TYPES.storm;
  const base = generateHeights(11, storm, grid);
  const type = testType(storm, [150, 200]);
  const geology = buildGeology(11, type, base, 40);
  const result = applyLandforms(11, type, geology, base);

  it('places each module once and fits the relief', () => {
    expect(result.landforms.map((l) => l.id).sort()).toEqual(['testBuilt', 'testCut', 'testRaised']);
    expect(result.scale).toBeGreaterThan(0);
    expect(result.scale).toBeLessThanOrEqual(1.6);
    const { min, max } = result.heights.minMax();
    expect(max - min).toBeLessThanOrEqual(200.1);
    // Below the 1.6 cap the fit must reach the range; at the cap this small test planet may stay flatter.
    if (result.scale < 1.6) expect(max - min).toBeGreaterThanOrEqual(149.9);
  });

  it('changes heights only inside the landforms', () => {
    const changed = (x: number, z: number) => Math.abs(result.heights.height(x, z) - base.height(x, z)) > 0.05;
    expect(changed(512, 512)).toBe(true);
    expect(changed(256, 256)).toBe(true);
    expect(changed(768, 768)).toBe(true);
    expect(changed(100, 900)).toBe(false);
  });

  it('leaves the base untouched when the type has no relief', () => {
    const plain = applyLandforms(11, testType(storm, null), geology, base);
    expect(plain.landforms).toEqual([]);
    expect(plain.scale).toBe(1);
    expect([...plain.heights.data]).toEqual([...base.data]);
  });

  it('gives the same result every time', () => {
    const again = applyLandforms(11, type, buildGeology(11, type, base, 40), base);
    expect(again.landforms).toEqual(result.landforms);
    expect(again.scale).toBe(result.scale);
    expect(Buffer.from(again.heights.data.buffer).equals(Buffer.from(result.heights.data.buffer))).toBe(true);
  });

  it('finds landforms near a point through the index', () => {
    const g = { ...geology, landforms: result.landforms };
    expect(landformsNear(g, 512, 512).some((l) => l.id === ('testBuilt' as never))).toBe(true);
    expect(landformsNear(g, 100, 900)).toEqual([]);
  });
});

describe('findAnchors', () => {
  it('samples the whole planet and records what it finds near the surface', () => {
    const type = PLANET_TYPES.storm;
    const base = generateHeights(5, type, grid);
    const a = findAnchors(buildGeology(5, type, base, 40), base);
    expect(a.n).toBe(32);
    expect(a.host.every((m) => m > 0)).toBe(true);
    for (const p of [...a.rareOre, ...a.gas, ...a.caves, ...a.salt]) {
      expect(p.depth).toBeGreaterThanOrEqual(2);
      expect(p.depth).toBeLessThan(40);
    }
  });
});
```

- [ ] **Step 9: Run the tests**

Run: `npx vitest run tests/landforms && npx tsc --noEmit`
Expected: every landform test passes and the type check is clean. The rest of the suite is unchanged, because no planet type has landforms yet.

- [ ] **Step 10: Run the whole suite and commit**

Run: `npm test`
Expected: every test passes.

```bash
git add src/landforms src/data/planetTypes.ts src/geology/model.ts tests/landforms
git commit -m "feat: landform framework: modules, registry, anchors and relief fitting"
```

---

### Task 3: The new pipeline and landforms in the underground

**Files:**
- Modify: `src/geology/column.ts`
- Modify: `src/planetgen/generate.ts`
- Modify: `src/planetgen/landing.ts`
- Modify: `tests/planetgen/generate.test.ts` (the generator version)
- Test: `tests/landforms/pipeline.test.ts`

**Interfaces:**
- Consumes (Task 2):
  - `applyLandforms`, `landformModule`, `landformsNear`
  - `GeologyMeta.typeId`, `.landforms`, `.landformScale`
  - `tests/landforms/fakes.ts`
- Produces:
  - `ColumnContext` gains `base`, `lift`, `liftDepth`, `fill`, `hooks: Landform[]`.
  - `BUILT_LAYER = -4` exported from `column.ts`.
  - `GENERATOR_VERSION = 3`.
  - `GenerateOptions.type?: PlanetType`, which replaces the built-in type, for tests.
  - `chooseLandingAreas(field, seed, type, excluded?: (x, z) => boolean)`.
  - `generateParts` returns final heights, and geology with landforms, scale and a grid spanning the final surface.

- [ ] **Step 1: Write the failing tests**

Create `tests/landforms/pipeline.test.ts`:

```ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { BUILT_LAYER, evalCell, newCellInfo, newColumn, prepareColumn } from '../../src/geology/column';
import { BASALT, INTRUSION } from '../../src/geology/materials';
import { buildGeology } from '../../src/geology/model';
import { restoredY } from '../../src/geology/structure';
import { registerLandform, unregisterLandform } from '../../src/landforms';
import { GENERATOR_VERSION, generateParts } from '../../src/planetgen/generate';
import { HeightField } from '../../src/planetgen/heightField';
import { chooseLandingAreas, flattenPads } from '../../src/planetgen/landing';
import { generateHeights } from '../../src/planetgen/terrain';
import { testModules, testType } from './fakes';

const grid = { size: 1024, spacing: 8 };

beforeAll(() => testModules.forEach(registerLandform));
afterAll(() => testModules.forEach((m) => unregisterLandform(m.id)));

describe('generation with landforms', () => {
  const type = testType(PLANET_TYPES.storm, [150, 400]);
  const parts = () => generateParts(11, 'storm', { grid, depth: 40, type });

  it('stores the landforms and their scale in the geology', () => {
    const g = parts().geology;
    expect(GENERATOR_VERSION).toBe(3);
    expect(g.landforms.map((l) => l.id).sort()).toEqual(['testBuilt', 'testCut', 'testRaised']);
    expect(g.landformScale).toBeGreaterThan(0);
  });

  it('fills a built landform with its own material above the base surface', () => {
    const p = parts(), g = p.geology, c = newColumn(g), info = newCellInfo();
    prepareColumn(g, p.heights, 552, 522, c);
    expect(c.fill).toBe(BASALT);
    expect(c.surface).toBeGreaterThan(c.base + 4);
    evalCell(g, c, c.surface - 1, info);
    expect(info.material).toBe(BASALT);
    expect(info.layer).toBe(BUILT_LAYER);
    evalCell(g, c, c.base - 10, info);
    expect(info.layer).not.toBe(BUILT_LAYER);
  });

  it('runs cell hooks: the pipe through the cone is intrusion rock', () => {
    const p = parts(), g = p.geology, c = newColumn(g), info = newCellInfo();
    prepareColumn(g, p.heights, 514, 514, c);
    expect(c.hooks.length).toBe(1);
    evalCell(g, c, c.surface - 2, info);
    expect(info.material).toBe(INTRUSION);
  });

  it('lifts the layers under a raised landform, fading out with depth', () => {
    const p = parts(), g = p.geology, c = newColumn(g), info = newCellInfo();
    prepareColumn(g, p.heights, 256, 256, c);
    expect(c.lift).toBeCloseTo(40 * g.landformScale, 6);
    expect(c.liftDepth).toBe(120);
    const y = c.surface - 30;
    evalCell(g, c, y, info);
    expect(info.yr).toBeCloseTo(restoredY(g.faults, c.fold, 256, y, 256) - c.lift * (1 - 30 / 120), 6);
  });

  it('cuts without changing the rock: pit walls are ordinary layers', () => {
    const p = parts(), g = p.geology, c = newColumn(g), info = newCellInfo();
    prepareColumn(g, p.heights, 768, 768, c);
    expect(c.surface).toBeLessThan(c.base - 8);
    expect(c.fill).toBe(0);
    evalCell(g, c, c.surface - 6, info);
    expect(info.layer).not.toBe(BUILT_LAYER);
  });

  it('keeps landing pads off ground a landform forbids', () => {
    for (const a of parts().landingAreas) expect(Math.hypot(a.x - 512, a.z - 512)).toBeGreaterThanOrEqual(100);
  });

  it('builds the volume under the final surface and runs dikes down to its bottom', () => {
    const p = parts(), g = p.geology;
    const { min, max } = p.heights.minMax();
    expect(g.grid.yTop).toBeGreaterThanOrEqual(max);
    expect(g.grid.yBottom).toBeLessThanOrEqual(min - 40);
    for (const it of g.intrusions) if (it.kind === 'dike') expect(it.bottom).toBe(g.grid.yBottom);
  });

  it('gives asteroids exactly the base terrain plus pads', () => {
    const p = generateParts(4, 'asteroid', { grid, depth: 20 });
    const base = generateHeights(4, PLANET_TYPES.asteroid, grid);
    flattenPads(base, chooseLandingAreas(base, 4, PLANET_TYPES.asteroid));
    expect(Buffer.from(p.heights.data.buffer).equals(Buffer.from(base.data.buffer))).toBe(true);
    expect(p.geology.landforms).toEqual([]);
  });
});

describe('regolith', () => {
  it('is absent on ground steeper than 45 degrees', () => {
    const base = generateHeights(3, PLANET_TYPES.moon, { size: 64, spacing: 2 });
    const geo = buildGeology(3, PLANET_TYPES.moon, base, 20);
    const c = newColumn(geo);
    const ramp = new HeightField(64, 2);
    for (let k = 0; k < ramp.n; k++) for (let i = 0; i < ramp.n; i++) ramp.setHeight(i, k, i * 2 * 1.2);
    prepareColumn(geo, ramp, 30, 30, c);
    expect(c.regolith).toBe(0);
    prepareColumn(geo, base, 30, 30, c);
    expect(c.regolith).toBeGreaterThan(0);
  });
});
```

In `tests/planetgen/generate.test.ts`, change `expect(p.meta.generatorVersion).toBe(2);` to `toBe(3)`.

- [ ] **Step 2: Run them and watch them fail**

Run: `npx vitest run tests/landforms/pipeline.test.ts`
Expected: FAIL. `BUILT_LAYER` is not exported and `GENERATOR_VERSION` is 2.

- [ ] **Step 3: Teach the column about landforms**

In `src/geology/column.ts`, add imports:

```ts
import { PLANET_TYPES } from '../data/planetTypes';
import { landformModule, landformsNear } from '../landforms';
import type { Landform } from '../landforms/types';
import { terrainHeight } from '../planetgen/terrain';
```

Change the layer codes line to:

```ts
export const BRECCIA_LAYER = -2, INTRUSION_LAYER = -3, BUILT_LAYER = -4;
```

Add after `const G = T.geology;`:

```ts
/** Degrees of slope at which regolith has all slid off. */
const STEEP = 45;
```

Add to `ColumnContext`, after `surface`:

```ts
  /** Base terrain height here, before any landform. */
  base: number;
  /** Metres raised landforms lift the layers at the surface, and the depth over which the lift fades out. */
  lift: number;
  liftDepth: number;
  /** Material of a built landform between the base and final surface, or 0. */
  fill: number;
  /** Landforms here that edit cells. */
  hooks: Landform[];
```

In `newColumn`, add `base: 0, lift: 0, liftDepth: 0, fill: 0, hooks: [],` after `surface: 0,`.

In `prepareColumn`, after `c.surface = heights.height(x, z);`, add:

```ts
  c.base = terrainHeight(g.seed, PLANET_TYPES[g.typeId], x, z);
  c.lift = 0;
  c.liftDepth = 0;
  c.fill = 0;
  c.hooks.length = 0;
  for (const l of landformsNear(g, x, z)) {
    const m = landformModule(l.id);
    if (m.uplift) {
      const u = m.uplift(l, x, z) * g.landformScale;
      if (u !== 0) {
        c.lift += u;
        c.liftDepth = Math.max(c.liftDepth, l.radius);
      }
    }
    if (m.fill) {
      const f = m.fill(l, x, z);
      if (f) c.fill = f;
    }
    if (m.cell) c.hooks.push(l);
  }
```

Then, after the line that sets `c.regolith`, add:

```ts
  c.regolith *= Math.max(0, 1 - heights.slopeDeg(x, z) / STEEP);
```

In `evalCell`, make these replacements:

1. Replace `const yr = restoredY(g.faults, c.fold, x, y, z);` with:

```ts
  const lift = c.lift !== 0 ? c.lift * Math.max(0, 1 - d / c.liftDepth) : 0;
  const yr = restoredY(g.faults, c.fold, x, y, z) - lift;
```

2. Directly after the intrusion block (the `if (hit.inside >= 0) { … } else if (hit.dist < G.aureole) { … }` statement), add:

```ts
  // Built landforms: their own material between the base and the final surface.
  const built = c.fill !== 0 && y > c.base;
  if (built) {
    mat = c.fill;
    layer = BUILT_LAYER;
  }
```

3. Replace `const inRegolith = d < c.regolith;` with `const inRegolith = !built && d < c.regolith;`.

4. Replace `if (!inRegolith) {` (the ore block) with `if (!inRegolith && !built) {`.

5. Replace `if (d > c.regolith + 4) {` (the cave block) with `if (!built && d > c.regolith + 4) {`.

6. At the end, after `out.oreSource = source;` and before `return out;`, add:

```ts
  for (let i = 0; i < c.hooks.length; i++) landformModule(c.hooks[i].id).cell!(c.hooks[i], x, y, z, c, out);
```

- [ ] **Step 4: Let landing areas avoid forbidden ground**

In `src/planetgen/landing.ts`, change `chooseLandingAreas` as follows.

The signature becomes:

```ts
export function chooseLandingAreas(field: HeightField, seed: number, type: PlanetType, excluded?: (x: number, z: number) => boolean): LandingArea[] {
```

In the candidate map, return `{ x, z, score, bad: excluded ? excluded(x, z) : false }`.

Replace the two lines that pick `flattest` and `chosen`, and the loop after them, with:

```ts
  // Allowed ground first; forbidden ground only if there is not enough allowed ground.
  const good = candidates.filter((c) => !c.bad);
  const pool = [...good, ...candidates.filter((c) => c.bad)];
  const flattest = (good.length ? good : pool).reduce((a, b) => (b.score < a.score ? b : a));
  const chosen = [flattest];
  for (const c of pool) {
    if (chosen.length >= count) break;
    if (chosen.every((o) => Math.hypot(o.x - c.x, o.z - c.z) >= P.padSpacing)) chosen.push(c);
  }
```

Without `excluded`, every candidate is good and the result is identical to before.

- [ ] **Step 5: Reorder generation**

In `src/planetgen/generate.ts`:

```ts
import type { PlanetType } from '../data/planetTypes';
import { buildGeology, volumeGrid, type GeologyMeta } from '../geology/model';
import { landformModule, landformsNear } from '../landforms';
import { applyLandforms } from '../landforms/apply';
```

(Merge with the existing imports: `PlanetType` joins the `planetTypes` import and `volumeGrid` joins the `model` import.)

Set `export const GENERATOR_VERSION = 3;`. Add to `GenerateOptions`:

```ts
  /** Replaces the built-in planet type with this one: for tests. */
  type?: PlanetType;
```

Replace `generateParts` with:

```ts
/** Everything before the volume, so a caller can build the tiles its own way. */
export function generateParts(seed: number, typeId?: PlanetTypeId, opts: GenerateOptions = {}): PlanetParts {
  const id = opts.type?.id ?? typeId ?? typeForSeed(seed);
  const type = opts.type ?? PLANET_TYPES[id];
  // The geology hangs from the base terrain, so a tall landform does not lift every layer on the planet.
  const base = generateHeights(seed, type, opts.grid);
  const geology = buildGeology(seed, type, base, opts.depth);
  const { heights, landforms, scale } = applyLandforms(seed, type, geology, base);
  geology.landforms = landforms;
  geology.landformScale = scale;
  const noPads = (x: number, z: number) => landformsNear(geology, x, z).some((l) => landformModule(l.id).noPads?.(l, x, z) ?? false);
  const landingAreas = chooseLandingAreas(heights, seed, type, noPads);
  flattenPads(heights, landingAreas);
  // The volume spans the final surface; dikes reach its new bottom.
  const { min, max } = heights.minMax();
  geology.grid = volumeGrid(heights.size, min, max, opts.depth);
  for (const it of geology.intrusions) if (it.kind === 'dike') it.bottom = geology.grid.yBottom;
  return { id, heights, landingAreas, geology };
}
```

- [ ] **Step 6: Run the tests**

Run: `npx vitest run tests/landforms tests/planetgen tests/geology`
Expected: every test passes.

Run: `npm test && npx tsc --noEmit`
Expected: every test passes and the type check is clean.

- [ ] **Step 7: Commit**

```bash
git add src/geology/column.ts src/planetgen/generate.ts src/planetgen/landing.ts tests/landforms/pipeline.test.ts tests/planetgen/generate.test.ts
git commit -m "feat: generate landforms between the geology and landing pads; fill, lift and edit cells under them"
```

---

### Task 4: The ice moon

**Files:**
- Modify: `src/geology/materials.ts`, `src/data/resources.ts`, `src/data/planetTypes.ts`, `src/geology/stack.ts`, `src/geology/model.ts`, `src/geology/column.ts`
- Test: `tests/geology/ice.test.ts`

**Interfaces:**
- Produces:
  - Materials `ICE_CRUST = 30`, `METHANE_ICE = 31`, `SAND = 32`.
  - Resources `glacierice` (tier 0), `methaneice` (tier 1), `frostopal` (tier 2).
  - `PlanetTypeId` gains `'ice'`; `PLANET_TYPES.ice`.
  - `ORE_SOURCE.methane = 8`.

- [ ] **Step 1: Write the failing tests**

Create `tests/geology/ice.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { resource } from '../../src/data/resources';
import { ICE_CRUST, ICY_ROCK, METHANE_ICE, SAND, material } from '../../src/geology/materials';
import { geologyParams } from '../../src/geology/params';
import { basementFor, buildStack } from '../../src/geology/stack';
import { generatePlanet } from '../../src/planetgen/generate';

describe('ice moon', () => {
  it('has its own resources, one per tier', () => {
    expect(PLANET_TYPES.ice.resources).toEqual(['glacierice', 'methaneice', 'frostopal']);
    expect(resource('glacierice').name).toBe('Glacier ice');
    expect(resource('frostopal').tier).toBe(2);
  });

  it('has cuttable ice materials and sand', () => {
    expect(material(ICE_CRUST).hardness).toBe(1);
    expect(material(ICE_CRUST).cap).toBe(true);
    expect(material(METHANE_ICE).porous).toBe(true);
    expect(material(SAND).hardness).toBe(1);
  });

  it('builds a stack of ice crust and methane ice on icy rock', () => {
    const p = geologyParams(3, PLANET_TYPES.ice);
    expect(p.water).toBe('frozen');
    expect(basementFor(p)).toBe(ICY_ROCK);
    const stack = buildStack(p, 3);
    expect(stack.length).toBeGreaterThan(2);
    for (const l of stack) expect([ICE_CRUST, METHANE_ICE]).toContain(l.material);
  });

  it('holds common and uncommon ore', () => {
    let seed = 1;
    while (!buildStack(geologyParams(seed, PLANET_TYPES.ice), seed).some((l) => l.material === METHANE_ICE)) seed++;
    const planet = generatePlanet(seed, 'ice', { grid: { size: 1024, spacing: 8 }, depth: 40, generatedAt: '2026-12-04T12:00:00.000Z' });
    expect(planet.meta.geology.oreLayer).toBeGreaterThanOrEqual(0);
    expect(planet.meta.stats.oreTonnes[0]).toBeGreaterThan(0);
    expect(planet.meta.stats.oreTonnes[1]).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run them and watch them fail**

Run: `npx vitest run tests/geology/ice.test.ts`
Expected: FAIL. `ICE_CRUST` is not exported.

- [ ] **Step 3: Add the materials and resources**

In `src/geology/materials.ts`, add after the line ending in `CARBONACEOUS = 29;`:

```ts
export const ICE_CRUST = 30, METHANE_ICE = 31, SAND = 32;
```

Add to the `MATERIALS` list, after the `CARBONACEOUS` entry:

```ts
    def(ICE_CRUST, 'icecrust', 'Ice crust', 0xcfe3f0, 1, { cap: true }),
    def(METHANE_ICE, 'methaneice', 'Methane ice', 0x8ec5d6, 1, { porous: true }),
    def(SAND, 'sand', 'Sand', 0xd9b77a, 1, { porous: true }),
```

In `src/data/resources.ts`, add to the list:

```ts
    def('glacierice', 'Glacier ice', 0, 0xcfeeff),
    def('methaneice', 'Methane ice', 1, 0x7fd0c8),
    def('frostopal', 'Frost opal', 2, 0xb8f4ff),
```

- [ ] **Step 4: Add the planet type**

In `src/data/planetTypes.ts`, change the id type to `export type PlanetTypeId = 'moon' | 'storm' | 'asteroid' | 'giant' | 'ice';`, and add after `giant`:

```ts
  ice: {
    id: 'ice', name: 'Ice moon', gravity: 1.2, wind: 0.3, amp: 9, freq: 1 / 70, macroAmp: 35, macroFreq: 1 / 700, padRadius: [4.5, 8], landingAreas: [3, 6], orePerKm2: 280,
    sky: 0x0a1020, fog: [140, 400], stars: true, sun: 0xe8f4ff, ambient: 0x8fa8c8,
    surface: [0x9fb4c8, 0xbcd0e0, 0xd8e6f0, 0xf2f8ff], rock: [0x7d93a8, 0x5f7488],
    resources: ['glacierice', 'methaneice', 'frostopal'],
    geology: { composition: 'icy', age: [1, 4], tectonics: [0.2, 0.5], volcanism: [0, 0.2], water: ['frozen'], impacts: [0.3, 0.6], heatGradient: [0.5, 1.5], surfaceTemp: [-180, -140] },
    relief: null, landforms: {},
  },
```

- [ ] **Step 5: Give icy worlds their own layers and ore**

In `src/geology/stack.ts`, import `ICE_CRUST` and `METHANE_ICE`. In `buildStack`, directly after the `const add = …` line, add:

```ts
  if (p.composition === 'icy') {
    // Thick sheets of ice crust, with porous methane ice between some of them.
    const sheets = 3 + Math.round(p.age);
    for (let i = 0; i < sheets; i++) {
      add(ICE_CRUST, 15 + r() * 30);
      if (r() < 0.7) add(METHANE_ICE, 6 + r() * 12);
    }
    return layers;
  }
```

In `src/geology/model.ts`, import `ICE_CRUST`, and change the ore layer line to:

```ts
  const oreLayer = pick([SHALE, SANDSTONE]) ?? pick([BASALT]) ?? pick([ICE_CRUST]) ?? -1;
```

`pick` draws a random number only when it finds a match, so other types are unchanged.

In `src/geology/column.ts`:
- Import `METHANE_ICE`.
- Add `methane: 8` to `ORE_SOURCE`.
- In the ore block, after the placer rule (`if (c.channel && …) { … }`), add:

```ts
    if (mat === METHANE_ICE) {
      const v = valueNoise3(x / 20, y / 10, z / 20, g.seed + 1701);
      if (v > 0.6) {
        ore = packOre(2, (v - 0.6) * 40);
        source = ORE_SOURCE.methane;
      }
    }
```

- [ ] **Step 6: Run the tests**

Run: `npx vitest run tests/geology/ice.test.ts tests/data && npm test && npx tsc --noEmit`
Expected: every test passes. The planet-type tests now cover five types, and the "picks a type from the seed" test sees all five.

- [ ] **Step 7: Bring the spec in line**

In `docs/design/landforms.md` section 8, change the Resources row to `glacier ice (common), methane ice (uncommon), frost opal (rare)`. "Water ice" is already the asteroid's uncommon resource, and a resource has one tier everywhere.

- [ ] **Step 8: Commit**

```bash
git add src/geology src/data tests/geology/ice.test.ts docs/design/landforms.md
git commit -m "feat: ice moon planet type with ice crust, methane ice and its own resources"
```

---

### Task 5: Impact landforms (craters, glassed craters, ring structures) and the module test helpers

**Files:**
- Create: `src/landforms/impact.ts`
- Modify: `src/landforms/index.ts`
- Test: `tests/landforms/helpers.ts`, `tests/landforms/impact.test.ts`

**Interfaces:**
- Consumes (Task 2):
  - `shape.ts` helpers
  - `PlaceContext`, `LandformModule`
  - `GeologyMeta.craters` (buried craters: `{ x, z, radius }`)
- Produces:
  - `crater`, `glassCrater`, `rings` modules, and `impactLandforms: LandformModule[]`.
  - `craterProfile(q, depth, rim)` exported from `impact.ts`.
  - Test helpers `GRID`, `ctxFor`, `heightAfter`, `checkContract`, used by Tasks 6–9.

**Every module follows these rules**, and `checkContract` tests them:
- `place` returns the same records for the same context.
- Every number in a record is finite and every radius is positive.
- `height` changes nothing outside the instance's circle. The corners of its bounding square must be unchanged.
- A module whose rules are not met returns `[]`. It never throws.

- [ ] **Step 1: Write the shared test helpers**

Create `tests/landforms/helpers.ts`:

```ts
import { expect } from 'vitest';
import { mulberry32 } from '../../src/core/random';
import { PLANET_TYPES, type PlanetTypeId } from '../../src/data/planetTypes';
import { buildGeology } from '../../src/geology/model';
import type { GeologyParams } from '../../src/geology/params';
import { findAnchors } from '../../src/landforms/anchors';
import type { Landform, LandformModule, PlaceContext } from '../../src/landforms/types';
import { generateHeights } from '../../src/planetgen/terrain';

/** Half the real planet's width, with 8 m samples: big enough for every landform, quick to build. */
export const GRID = { size: 2048, spacing: 8 };

export interface CtxOptions {
  relief?: number;
  weight?: number;
  placed?: Landform[];
  /** Overrides applied to the geology's parameters after it is built. */
  params?: Partial<GeologyParams>;
}

/** A place context on a real planet of this type and seed. */
export function ctxFor(typeId: PlanetTypeId, seed: number, o: CtxOptions = {}): PlaceContext {
  const type = PLANET_TYPES[typeId];
  const base = generateHeights(seed, type, GRID);
  const geology = buildGeology(seed, type, base, 40);
  if (o.params) geology.params = { ...geology.params, ...o.params };
  return {
    seed, type, geology, base, anchors: findAnchors(geology, base),
    relief: o.relief ?? 300, weight: o.weight ?? 1, rand: mulberry32(seed), placed: o.placed ?? [],
  };
}

/** The surface at (x, z) after applying `list` of module `m` to the base, the way applyLandforms does. */
export function heightAfter(m: LandformModule, list: readonly Landform[], ctx: PlaceContext, x: number, z: number): number {
  let h = ctx.base.height(x, z);
  for (const l of list) if (Math.abs(x - l.x) <= l.radius && Math.abs(z - l.z) <= l.radius) h = m.height(l, x, z, h);
  return h;
}

/**
 * Rules every module keeps. `make` builds a fresh context each call.
 * `bounded: false` skips the corner check, for landforms that span the planet (fault cliffs).
 */
export function checkContract(m: LandformModule, make: () => PlaceContext, opts: { bounded?: boolean } = {}): Landform[] {
  const a = m.place(make());
  expect(m.place(make())).toEqual(a);
  for (const l of a) {
    expect(l.id).toBe(m.id);
    for (const v of [l.x, l.z, l.radius, l.size, l.angle, ...l.data]) expect(Number.isFinite(v)).toBe(true);
    expect(l.radius).toBeGreaterThan(0);
    if (opts.bounded === false) continue;
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = l.x + sx * l.radius * 0.99, z = l.z + sz * l.radius * 0.99;
      expect(m.height(l, x, z, 10)).toBeCloseTo(10, 6);
    }
  }
  return a;
}
```

- [ ] **Step 2: Write the failing tests**

Create `tests/landforms/impact.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { crater, craterProfile, glassCrater, rings } from '../../src/landforms/impact';
import { checkContract, ctxFor, heightAfter } from './helpers';

describe('craters', () => {
  it('keep the module rules and scale their count with the impact rate', () => {
    const many = checkContract(crater, () => ctxFor('moon', 21, { params: { impacts: 1 } }));
    const few = crater.place(ctxFor('moon', 21, { params: { impacts: 0.1 } }));
    expect(many.length).toBeGreaterThan(few.length);
  });

  it('have a bowl below the old ground and a raised rim', () => {
    expect(craterProfile(0, 30, 6)).toBeCloseTo(-30, 6);
    expect(craterProfile(1, 30, 6)).toBeCloseTo(6, 6);
    expect(craterProfile(1.6, 30, 6)).toBeCloseTo(0, 6);
    const ctx = ctxFor('moon', 21, { params: { impacts: 1 } });
    const l = crater.place(ctx).sort((a, b) => b.size - a.size)[0];
    const r = l.data[0];
    expect(crater.height(l, l.x, l.z, 0)).toBeCloseTo(-l.size, 6);
    expect(crater.height(l, l.x + r, l.z, 0)).toBeGreaterThan(0);
    expect(crater.inside(l, l.x, l.z)).toBe(true);
  });

  it('are softer on windy worlds', () => {
    const moon = crater.place(ctxFor('moon', 5, { params: { impacts: 1 } }));
    const storm = crater.place(ctxFor('storm', 5, { params: { impacts: 1 } }));
    const ratio = (list: typeof moon) => Math.max(...list.map((l) => l.size / l.data[0]));
    expect(ratio(storm)).toBeLessThan(ratio(moon));
  });
});

describe('glassed craters', () => {
  it('keep the module rules and throw raised rays beyond the rim', () => {
    const list = checkContract(glassCrater, () => ctxFor('moon', 8));
    expect(list.length).toBeGreaterThan(0);
    const l = list[0], r = l.data[0];
    let best = 0;
    for (let a = 0; a < Math.PI * 2; a += 0.02) best = Math.max(best, glassCrater.height(l, l.x + Math.cos(a) * r * 1.8, l.z + Math.sin(a) * r * 1.8, 0));
    expect(best).toBeGreaterThan(0.5);
  });
});

describe('ring structures', () => {
  it('sit on the largest buried crater and lift the layers in rings', () => {
    let seed = 1;
    while (ctxFor('moon', seed).geology.craters.length === 0 && seed < 50) seed++;
    const ctx = ctxFor('moon', seed);
    const big = [...ctx.geology.craters].sort((a, b) => b.radius - a.radius)[0];
    const [l] = checkContract(rings, () => ctxFor('moon', seed));
    expect(l.x).toBeCloseTo(big.x, 1);
    expect(l.z).toBeCloseTo(big.z, 1);
    const at = (d: number) => rings.uplift!(l, l.x + d, l.z);
    expect(at(big.radius)).toBeCloseTo(l.size, 1);
    expect(at(big.radius + l.data[1] / 2)).toBeLessThan(at(big.radius) * 0.2);
    expect(rings.height(l, l.x + big.radius, l.z, 5)).toBeCloseTo(5 + at(big.radius), 6);
    expect(heightAfter(rings, [l], ctx, l.x + l.radius * 2, l.z)).toBe(ctx.base.height(l.x + l.radius * 2, l.z));
  });

  it('are absent without buried craters', () => {
    const ctx = ctxFor('moon', 3);
    ctx.geology.craters = [];
    expect(rings.place(ctx)).toEqual([]);
  });
});
```

- [ ] **Step 3: Run them and watch them fail**

Run: `npx vitest run tests/landforms/impact.test.ts`
Expected: FAIL. `src/landforms/impact` does not exist.

- [ ] **Step 4: Write the impact modules**

Create `src/landforms/impact.ts`:

```ts
import type { LandformModule } from './types';
import { dist, landform, seedFrom, spot, sstep } from './shape';

/** Rim falls back to the old ground at this many crater radii. */
const RIM_OUT = 1.6;

/** Height change across a crater: `q` is distance over crater radius. Bowl to −depth, rim up to +rim at q = 1. */
export function craterProfile(q: number, depth: number, rim: number): number {
  if (q < 1) return -depth * (1 - q * q) + rim * q ** 4;
  if (q < RIM_OUT) return rim * (1 - sstep(1, RIM_OUT, q));
  return 0;
}

/** How much wind and frost have worn craters down: 1 fresh, lower is softer. */
function softness(wind: number, frozen: boolean): number {
  return 1 - Math.min(0.5, wind / 5) - (frozen ? 0.2 : 0);
}

/** Planets of this width get the base count; a wider planet gets more, by area. */
const AREA_UNIT = 4000;

/** data: [crater radius, rim height]. */
export const crater: LandformModule = {
  id: 'crater', name: 'Crater', kind: 'cut',
  place(ctx) {
    const p = ctx.geology.params, size = ctx.base.size;
    const soft = softness(ctx.type.wind, p.water === 'frozen');
    const count = Math.round(ctx.weight * (2 + p.impacts * 30) * (size / AREA_UNIT) ** 2);
    const out = [];
    for (let i = 0; i < count; i++) {
      const r = 15 + 160 * ctx.rand() ** 3;
      const depth = Math.min(ctx.relief * 0.4, r * 0.25 * soft);
      const rim = depth * 0.35 * soft;
      out.push(landform('crater', spot(ctx.rand, size, r * RIM_OUT), spot(ctx.rand, size, r * RIM_OUT), r * RIM_OUT, depth, seedFrom(ctx.rand), 0, [r, rim]));
    }
    return out;
  },
  height: (l, x, z, h) => h + craterProfile(dist(l, x, z) / l.data[0], l.size, l.data[1]),
  inside: (l, x, z) => dist(l, x, z) < l.data[0],
};

/** Rays reach this many crater radii. */
const RAY_OUT = 3;
/** Height of a splash ray next to the rim, metres. */
const RAY_HEIGHT = 1.5;

/** Fresh craters with bright splash rays. data: [crater radius, rim height, ray count]; angle turns the rays. */
export const glassCrater: LandformModule = {
  id: 'glassCrater', name: 'Glassed crater', kind: 'cut',
  place(ctx) {
    const p = ctx.geology.params, size = ctx.base.size;
    const count = Math.max(1, Math.round(ctx.weight * (1 + p.impacts * 4) * (size / AREA_UNIT) ** 2));
    const out = [];
    for (let i = 0; i < count; i++) {
      const r = 40 + 80 * ctx.rand();
      const depth = Math.min(ctx.relief * 0.3, r * 0.3);
      const rays = 5 + Math.floor(ctx.rand() * 5);
      out.push(landform('glassCrater', spot(ctx.rand, size, r * RAY_OUT), spot(ctx.rand, size, r * RAY_OUT), r * RAY_OUT, depth, seedFrom(ctx.rand),
        ctx.rand() * Math.PI * 2, [r, depth * 0.35, rays]));
    }
    return out;
  },
  height(l, x, z, h) {
    const [r, rim, rays] = l.data;
    const q = dist(l, x, z) / r;
    let v = craterProfile(q, l.size, rim);
    if (q >= 1 && q < RAY_OUT) {
      const a = Math.atan2(z - l.z, x - l.x) - l.angle;
      v += RAY_HEIGHT * Math.abs(Math.cos((rays / 2) * a)) ** 8 * (1 - (q - 1) / (RAY_OUT - 1));
    }
    return h + v;
  },
  inside: (l, x, z) => dist(l, x, z) < l.data[0],
};

/** Ripples of uplift around the largest buried crater, out to this many crater radii. */
const RING_OUT = 3;

/** data: [buried crater radius, ring spacing]. */
function ringLift(l: { x: number; z: number; size: number; data: number[] }, x: number, z: number): number {
  const [r0, wave] = l.data;
  const d = Math.hypot(x - l.x, z - l.z);
  if (d < r0) return l.size * sstep(r0 * 0.6, r0, d);
  if (d >= r0 * RING_OUT) return 0;
  const t = d - r0;
  return l.size * (0.5 + 0.5 * Math.cos((2 * Math.PI * t) / wave)) * Math.exp(-t / r0) * (1 - sstep(r0 * (RING_OUT - 0.5), r0 * RING_OUT, d));
}

export const rings: LandformModule = {
  id: 'rings', name: 'Ring structure', kind: 'raised',
  place(ctx) {
    const list = ctx.geology.craters;
    if (!list.length) return [];
    const big = list.reduce((a, b) => (b.radius > a.radius ? b : a));
    return [landform('rings', big.x, big.z, big.radius * RING_OUT, ctx.relief * 0.08, seedFrom(ctx.rand), 0, [big.radius, big.radius * 0.6])];
  },
  height: (l, x, z, h) => h + ringLift(l, x, z),
  uplift: ringLift,
  inside: (l, x, z) => dist(l, x, z) < l.radius,
};

export const impactLandforms: LandformModule[] = [crater, glassCrater, rings];
```

Note: `rings` stores the buried crater's exact centre (`landform` rounds to the centimetre, so tests compare to 1 decimal).

- [ ] **Step 5: Register the group**

In `src/landforms/index.ts`, import `impactLandforms` from `./impact` and change the groups line to:

```ts
const groups: LandformModule[][] = [impactLandforms];
```

- [ ] **Step 6: Run the tests**

Run: `npx vitest run tests/landforms && npx tsc --noEmit`
Expected: every test passes. No planet type has weights yet, so generation is unchanged.

- [ ] **Step 7: Commit**

```bash
git add src/landforms tests/landforms
git commit -m "feat: crater, glassed crater and ring structure landforms"
```

---

### Task 6: Tectonic landforms (fault cliffs, ridges, doubled ridges, mesas, plateaus, columns)

**Files:**
- Create: `src/landforms/tectonic.ts`
- Modify: `src/landforms/index.ts`
- Test: `tests/landforms/tectonic.test.ts`

**Interfaces:**
- Consumes: Task 2 helpers; `Fault` (fields `x, z, refY, throw, nx, ny, nz`) from `src/geology/structure.ts`; `fbm2(x, y, seed, octaves)` from `src/world/noise.ts` (returns roughly 0 to 1); `BASALT`, `LIMESTONE`.
- Produces: `hasLayer`, `edge`, `local` in `shape.ts`; `faultCliff`, `ridges`, `doubleRidge`, `mesas`, `plateau`, `columns`, and `tectonicLandforms`.

- [ ] **Step 1: Write the failing tests**

Create `tests/landforms/tectonic.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { BASALT, LIMESTONE } from '../../src/geology/materials';
import { faultSide } from '../../src/geology/structure';
import { columns, doubleRidge, faultCliff, mesas, plateau, ridges } from '../../src/landforms/tectonic';
import { checkContract, ctxFor } from './helpers';

describe('fault cliffs', () => {
  it('follow a real fault and raise the side that did not drop', () => {
    const list = checkContract(faultCliff, () => ctxFor('storm', 4), { bounded: false });
    expect(list.length).toBeGreaterThan(0);
    const ctx = ctxFor('storm', 4);
    for (const l of list) {
      const f = ctx.geology.faults.find((g) => Math.abs(g.x - l.data[3]) < 0.01 && Math.abs(g.z - l.data[5]) < 0.01)!;
      expect(f).toBeDefined();
      expect(l.size).toBeLessThanOrEqual(f.throw);
      // Step 40 m either side of the trace, along the fault's horizontal normal.
      const hx = f.nx / Math.hypot(f.nx, f.nz), hz = f.nz / Math.hypot(f.nx, f.nz);
      let x = f.x, z = f.z;
      for (let i = 0; i < 40 && Math.abs(faultSide(f, x, 0, z)) > 1; i++) {
        const s = faultSide(f, x, 0, z);
        x -= hx * s;
        z -= hz * s;
      }
      const up = faultCliff.height(l, x - hx * 40, z - hz * 40, 0), down = faultCliff.height(l, x + hx * 40, z + hz * 40, 0);
      expect(faultSide(f, x + hx * 40, 0, z + hz * 40)).toBeGreaterThan(0);
      expect(up - down).toBeGreaterThan(l.size * 0.8);
    }
  });
});

describe('ridges', () => {
  it('keep the module rules and lift the layers as much as the ground', () => {
    const list = checkContract(ridges, () => ctxFor('giant', 6, { params: { tectonics: 0.9 } }));
    expect(list.length).toBeGreaterThanOrEqual(2);
    const l = list[0];
    let top = 0;
    for (let i = -10; i <= 10; i++) top = Math.max(top, ridges.uplift!(l, l.x + i * 20, l.z));
    expect(top).toBeGreaterThan(l.size * 0.2);
    expect(ridges.height(l, l.x, l.z, 3)).toBeCloseTo(3 + ridges.uplift!(l, l.x, l.z), 6);
  });
});

describe('doubled ridges', () => {
  it('are two parallel crests with a trough between', () => {
    const [l] = checkContract(doubleRidge, () => ctxFor('ice', 2));
    const gap = l.data[1];
    const across = (v: number) => doubleRidge.uplift!(l, l.x - Math.sin(l.angle) * v, l.z + Math.cos(l.angle) * v);
    expect(across(gap)).toBeGreaterThan(across(0));
    expect(across(-gap)).toBeGreaterThan(across(0));
    expect(across(gap)).toBeCloseTo(across(-gap), 6);
  });
});

describe('mesas', () => {
  it('need hard layers, and keep flat-topped blocks standing above cut valleys', () => {
    let seed = 1;
    while (!ctxFor('storm', seed).geology.stack.some((s) => s.material === LIMESTONE || s.material === BASALT) && seed < 60) seed++;
    const [l] = checkContract(mesas, () => ctxFor('storm', seed));
    let tops = 0, cut = 0;
    for (let i = 0; i < 400; i++) {
      const a = i * 2.39996, r = Math.sqrt(i / 400) * l.radius * 0.6;
      const dh = mesas.height(l, l.x + Math.cos(a) * r, l.z + Math.sin(a) * r, 0);
      if (dh > -0.5) tops++;
      if (dh < -l.size * 0.8) cut++;
    }
    expect(tops).toBeGreaterThan(20);
    expect(cut).toBeGreaterThan(20);
    const soft = ctxFor('storm', seed);
    soft.geology.stack = soft.geology.stack.filter((s) => s.material !== LIMESTONE && s.material !== BASALT);
    expect(mesas.place(soft)).toEqual([]);
  });
});

describe('plateaus and columns', () => {
  const withBasalt = () => {
    let seed = 1;
    while (!ctxFor('giant', seed).geology.stack.some((s) => s.material === BASALT) && seed < 60) seed++;
    return seed;
  };

  it('plateaus rise in steps', () => {
    const seed = withBasalt();
    const [l] = checkContract(plateau, () => ctxFor('giant', seed));
    const heights = new Set<number>();
    for (let i = 0; i < 60; i++) heights.add(Math.round(plateau.uplift!(l, l.x + (i / 60) * l.radius, l.z) / (l.size / 20)));
    expect(heights.size).toBeGreaterThan(2);
    expect(plateau.uplift!(l, l.x, l.z)).toBeGreaterThan(plateau.uplift!(l, l.x + l.radius * 0.9, l.z));
  });

  it('columns break the ground into blocks of different heights', () => {
    const seed = withBasalt();
    const [l] = checkContract(columns, () => ctxFor('giant', seed));
    const tops = new Set<number>();
    for (let i = 0; i < 40; i++) tops.add(Math.round(columns.height(l, l.x + i * 3, l.z, 0) * 10));
    expect(tops.size).toBeGreaterThan(3);
  });
});
```

- [ ] **Step 2: Run them and watch them fail**

Run: `npx vitest run tests/landforms/tectonic.test.ts`
Expected: FAIL. `src/landforms/tectonic` does not exist.

- [ ] **Step 3: Add three shared helpers to shape.ts**

Append to `src/landforms/shape.ts`. Tasks 8 and 9 use them too.

```ts
/** True when the layer stack holds any of these materials. */
export const hasLayer = (stack: readonly { material: number }[], ...m: number[]) => stack.some((s) => m.includes(s.material));

/** Fades a round landform out over its outer edge: 1 inside `inner` of the radius, 0 at the radius. */
export const edge = (l: Landform, x: number, z: number, inner = 0.6) => 1 - sstep(inner, 1, dist(l, x, z) / l.radius);

/** (x, z) turned into the landform's own frame: u along its angle, v across. */
export function local(l: Landform, x: number, z: number): [number, number] {
  const dx = x - l.x, dz = z - l.z, c = Math.cos(l.angle), s = Math.sin(l.angle);
  return [dx * c + dz * s, -dx * s + dz * c];
}
```

- [ ] **Step 4: Write the tectonic modules**

Create `src/landforms/tectonic.ts`:

```ts
import { BASALT, LIMESTONE } from '../geology/materials';
import { fbm2 } from '../world/noise';
import { cells, clamp01, dist, edge, hasLayer, landform, local, seedFrom, spot, sstep, type CellHit } from './shape';
import type { Landform, LandformModule } from './types';


/** How far erosion has worn a fault cliff back into the raised side, metres. */
const CLIFF_WEAR = 300;

/**
 * A cliff where a fault meets the surface. The fault already offsets the layers, so this only adds height.
 * data: [nx, ny, nz, fault x, fault refY, fault z, cliff width].
 */
export const faultCliff: LandformModule = {
  id: 'faultCliff', name: 'Fault cliff', kind: 'raised',
  place(ctx) {
    const size = ctx.base.size, out = [];
    for (const f of ctx.geology.faults) {
      if (ctx.rand() >= ctx.weight) continue;
      const height = Math.min(f.throw * (0.4 + 0.5 * ctx.rand()), ctx.relief * 0.25);
      const w = 6 + 9 * ctx.rand();
      // The cliff can run right across the planet, so its square covers all of it.
      out.push(landform('faultCliff', size / 2, size / 2, size * 0.75, height, seedFrom(ctx.rand), 0, [f.nx, f.ny, f.nz, f.x, f.refY, f.z, w]));
    }
    return out;
  },
  height(l, x, z, h) {
    const [nx, ny, nz, fx, fy, fz, w] = l.data;
    // Signed distance to the fault plane at the current surface; positive on the side that dropped.
    const s = nx * (x - fx) + ny * (h - fy) + nz * (z - fz);
    return h + l.size * sstep(w / 2, -w / 2, s) * Math.exp(-Math.max(0, -s - w / 2) / CLIFF_WEAR);
  },
  inside(l, x, z) {
    const [nx, , nz, fx, , fz, w] = l.data;
    return Math.abs(nx * (x - fx) + nz * (z - fz)) < Math.max(w, 30);
  },
};

function ridgeLift(l: Landform, x: number, z: number): number {
  const e = edge(l, x, z);
  if (e <= 0) return 0;
  const [u, v] = local(l, x, z);
  // Ridged noise: high along the lines where the noise crosses its middle, stretched along the ridge direction.
  const n = 1 - Math.abs(2 * fbm2(u / 600, v / 150, l.seed % 100000, 4) - 1);
  return l.size * e * n ** 3;
}

/** Mountain ridges, stretched along `angle`. */
export const ridges: LandformModule = {
  id: 'ridges', name: 'Mountain ridge', kind: 'raised',
  place(ctx) {
    const size = ctx.base.size, count = 1 + Math.round(ctx.weight * ctx.geology.params.tectonics * 3), out = [];
    for (let i = 0; i < count; i++) {
      const r = 500 + 400 * ctx.rand();
      out.push(landform('ridges', spot(ctx.rand, size, r * 0.5), spot(ctx.rand, size, r * 0.5), r, ctx.relief * (0.35 + 0.2 * ctx.rand()), seedFrom(ctx.rand), ctx.rand() * Math.PI));
    }
    return out;
  },
  height: (l, x, z, h) => h + ridgeLift(l, x, z),
  uplift: ridgeLift,
  inside: (l, x, z) => edge(l, x, z) > 0.5 && ridgeLift(l, x, z) > l.size * 0.3,
};

/** Crest width of a doubled ridge, metres. */
const CREST = 6;

/** data: [half length, distance from the centre line to each crest]. */
function doubleLift(l: Landform, x: number, z: number): number {
  const [half, gap] = l.data;
  const [u, v] = local(l, x, z);
  if (Math.abs(u) > half) return 0;
  const along = 1 - sstep(half * 0.7, half, Math.abs(u));
  const crest = (c: number) => Math.exp(-(((v - c) / CREST) ** 2));
  return l.size * along * (crest(gap) + crest(-gap) - 0.3 * crest(0));
}

/** Pairs of parallel ice ridges with a trough between. */
export const doubleRidge: LandformModule = {
  id: 'doubleRidge', name: 'Doubled ridge', kind: 'raised',
  place(ctx) {
    const size = ctx.base.size, out = [];
    const count = Math.max(1, Math.round(ctx.weight * (2 + ctx.geology.params.tectonics * 6) * (size / 4000) ** 2));
    for (let i = 0; i < count; i++) {
      const half = 200 + 400 * ctx.rand(), gap = 12;
      out.push(landform('doubleRidge', spot(ctx.rand, size, half), spot(ctx.rand, size, half), half + 40, ctx.relief * (0.05 + 0.05 * ctx.rand()),
        seedFrom(ctx.rand), ctx.rand() * Math.PI, [half, gap]));
    }
    return out;
  },
  height: (l, x, z, h) => h + doubleLift(l, x, z),
  uplift: doubleLift,
  inside(l, x, z) {
    const [u, v] = local(l, x, z);
    return Math.abs(u) < l.data[0] && Math.abs(v) < l.data[1] + 2 * CREST;
  },
};

/** Noise level above which ground stays standing as a mesa or butte. */
const KEEP = 0.55;
const keepAt = (l: Landform, x: number, z: number) => sstep(KEEP, KEEP + 0.05, fbm2(x / 180, z / 180, l.seed % 100000, 3));

/** Valleys cut around flat-topped blocks that keep the base surface. Needs a hard layer. */
export const mesas: LandformModule = {
  id: 'mesas', name: 'Mesas', kind: 'cut',
  place(ctx) {
    if (!hasLayer(ctx.geology.stack, LIMESTONE, BASALT)) return [];
    const size = ctx.base.size, count = 1 + Math.round(ctx.weight), out = [];
    for (let i = 0; i < count; i++) {
      const r = 400 + 300 * ctx.rand();
      out.push(landform('mesas', spot(ctx.rand, size, r), spot(ctx.rand, size, r), r, ctx.relief * (0.15 + 0.15 * ctx.rand()), seedFrom(ctx.rand)));
    }
    return out;
  },
  height: (l, x, z, h) => h - l.size * (1 - keepAt(l, x, z)) * edge(l, x, z, 0.7),
  inside: (l, x, z) => edge(l, x, z, 0.7) > 0.5 && keepAt(l, x, z) > 0.5,
};

function stairs(l: Landform, x: number, z: number): number {
  const steps = l.data[0];
  const t = clamp01((1 - dist(l, x, z) / l.radius) * 1.3 + (fbm2(x / 300, z / 300, l.seed % 100000, 3) - 0.5) * 0.4);
  const s = t * steps, i = Math.floor(s);
  return l.size * Math.min(1, (i + sstep(0.8, 1, s - i)) / steps) * edge(l, x, z, 0.85);
}

/** Stair-stepped lava plateau. data: [number of steps]. Needs basalt. */
export const plateau: LandformModule = {
  id: 'plateau', name: 'Lava plateau', kind: 'raised',
  place(ctx) {
    if (!hasLayer(ctx.geology.stack, BASALT)) return [];
    const size = ctx.base.size, r = 500 + 400 * ctx.rand();
    return [landform('plateau', spot(ctx.rand, size, r), spot(ctx.rand, size, r), r, ctx.relief * (0.2 + 0.15 * ctx.rand()), seedFrom(ctx.rand), 0, [3 + Math.floor(ctx.rand() * 3)])];
  },
  height: (l, x, z, h) => h + stairs(l, x, z),
  uplift: stairs,
  inside: (l, x, z) => stairs(l, x, z) > l.size * 0.2,
};

/** Width of one column, metres. */
const COLUMN = 12;
const hit: CellHit = { d1: 0, d2: 0, id: 0, px: 0, pz: 0 };

/** Fields of basalt columns: blocks of slightly different heights with grooves between. Needs basalt. */
export const columns: LandformModule = {
  id: 'columns', name: 'Column field', kind: 'raised',
  place(ctx) {
    if (!hasLayer(ctx.geology.stack, BASALT)) return [];
    const size = ctx.base.size, count = 1 + Math.round(ctx.weight * 2), out = [];
    for (let i = 0; i < count; i++) {
      const r = 120 + 180 * ctx.rand();
      out.push(landform('columns', spot(ctx.rand, size, r), spot(ctx.rand, size, r), r, 3, seedFrom(ctx.rand)));
    }
    return out;
  },
  height(l, x, z, h) {
    const e = edge(l, x, z);
    if (e <= 0) return h;
    cells(x / COLUMN, z / COLUMN, l.seed % 100000, hit);
    const groove = hit.d2 - hit.d1 < 0.08 ? -1.5 : 0;
    return h + e * ((hit.id - 0.5) * l.size + groove);
  },
  inside: (l, x, z) => edge(l, x, z) > 0.5,
};

export const tectonicLandforms: LandformModule[] = [faultCliff, ridges, doubleRidge, mesas, plateau, columns];
```

`l.seed % 100000` keeps noise seeds small, because the noise functions mix seeds with integer maths.

- [ ] **Step 5: Register the group**

In `src/landforms/index.ts`, import `tectonicLandforms` from `./tectonic` and add it to `groups`: `[impactLandforms, tectonicLandforms]`.

- [ ] **Step 6: Run the tests**

Run: `npx vitest run tests/landforms && npx tsc --noEmit`
Expected: every test passes.

If the mesa or plateau seed search reaches 60 without finding the layer, print `ctx.geology.stack` for a few seeds and pick a seed that has it. Never weaken the assertions.

- [ ] **Step 7: Commit**

```bash
git add src/landforms tests/landforms
git commit -m "feat: fault cliff, ridge, doubled ridge, mesa, plateau and column landforms"
```

---

### Task 7: Water and ice landforms (canyons, debris fans, dry lakes, glacial troughs, lava-tube channels)

**Files:**
- Create: `src/landforms/water.ts`
- Modify: `src/landforms/index.ts`
- Test: `tests/landforms/water.test.ts`

**Interfaces:**
- Consumes:
  - from Task 2: `wander`, `pathDistance`, `pathCircle`, `PathHit`;
  - `REGOLITH`, `SHALE`, `SILTSTONE`, `SANDSTONE`;
  - `Anchors.host`, `Anchors.caves`.
- Produces:
  - `canyon`, `fan`, `dryLake`, `trough`, `rille`, and `waterLandforms`.
  - Channel records (`canyon`, `trough`, `rille`, and `lavaFlow` in Task 8) all store `data = [width, length, x0, z0, x1, z1, …]`. Here width is the half-width at the rim, and the path starts at index 2. The viewer (Task 11) relies on this layout.

- [ ] **Step 1: Write the failing tests**

Create `tests/landforms/water.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { REGOLITH } from '../../src/geology/materials';
import { canyon, dryLake, fan, rille, trough } from '../../src/landforms/water';
import { pathDistance, type PathHit } from '../../src/landforms/shape';
import { checkContract, ctxFor } from './helpers';

const hit: PathHit = { d: 0, along: 0 };
/** A point on the path halfway along, as [x, z]. */
const middle = (data: number[]) => {
  const i = 2 + 2 * Math.floor((data.length - 2) / 4);
  return [data[i], data[i + 1]];
};

describe('canyons', () => {
  it('need a water history and cut a flat-floored channel along their path', () => {
    const list = checkContract(canyon, () => ctxFor('storm', 9));
    expect(list.length).toBeGreaterThan(0);
    const l = list[0], [mx, mz] = middle(l.data);
    expect(canyon.height(l, mx, mz, 0)).toBeLessThan(-l.size * 0.8);
    pathDistance(l.data, 2, mx + l.data[0] * 1.4, mz, hit);
    if (hit.d > l.data[0] * 1.3) expect(canyon.height(l, mx + l.data[0] * 1.4, mz, 0)).toBeCloseTo(0, 6);
    expect(canyon.place(ctxFor('storm', 9, { params: { water: 'none' } }))).toEqual([]);
  });

  it('keep pads off narrow floors only', () => {
    const l = canyon.place(ctxFor('storm', 9))[0], [mx, mz] = middle(l.data);
    expect(canyon.noPads!(l, mx, mz)).toBe(l.data[0] * 0.7 < 60);
  });
});

describe('debris fans', () => {
  it('spread regolith from each canyon mouth', () => {
    const ctx = ctxFor('storm', 9);
    const canyons = canyon.place(ctx);
    const fans = checkContract(fan, () => ctxFor('storm', 9, { placed: canyons }));
    expect(fans.length).toBe(canyons.length);
    const f = fans[0], c = canyons[0];
    expect(f.x).toBeCloseTo(c.data[c.data.length - 2], 1);
    const ahead = [f.x + Math.cos(f.angle) * f.radius * 0.3, f.z + Math.sin(f.angle) * f.radius * 0.3];
    expect(fan.height(f, ahead[0], ahead[1], 0)).toBeGreaterThan(0);
    expect(fan.fill!(f, ahead[0], ahead[1])).toBe(REGOLITH);
    expect(fan.place(ctxFor('storm', 9))).toEqual([]);
  });
});

describe('dry lakes', () => {
  it('level the ground to one floor height', () => {
    const [l] = checkContract(dryLake, () => ctxFor('storm', 12));
    const floor = l.data[0];
    expect(dryLake.height(l, l.x, l.z, floor + 7)).toBeCloseTo(floor, 6);
    expect(dryLake.height(l, l.x, l.z, floor - 3)).toBeCloseTo(floor, 6);
  });
});

describe('glacial troughs', () => {
  it('need frozen water and cut a U-shaped valley', () => {
    const [l] = checkContract(trough, () => ctxFor('ice', 4));
    const [mx, mz] = middle(l.data);
    const floor = trough.height(l, mx, mz, 0);
    expect(floor).toBeLessThan(-l.size * 0.8);
    expect(trough.place(ctxFor('storm', 4))).toEqual([]);
  });
});

describe('lava-tube channels', () => {
  it('need some volcanism and are narrow', () => {
    const list = checkContract(rille, () => ctxFor('moon', 3, { params: { volcanism: 0.15 } }));
    expect(list.length).toBeGreaterThan(0);
    for (const l of list) expect(l.data[0]).toBeLessThan(60);
    expect(rille.place(ctxFor('moon', 3, { params: { volcanism: 0 } }))).toEqual([]);
  });
});
```

- [ ] **Step 2: Run them and watch them fail**

Run: `npx vitest run tests/landforms/water.test.ts`
Expected: FAIL. `src/landforms/water` does not exist.

- [ ] **Step 3: Write the water modules**

Create `src/landforms/water.ts`:

```ts
import { REGOLITH, SANDSTONE, SHALE, SILTSTONE } from '../geology/materials';
import { fbm2 } from '../world/noise';
import { dist, landform, pathCircle, pathDistance, r2, seedFrom, spot, sstep, wander, type PathHit } from './shape';
import type { Landform, LandformId, LandformModule, PlaceContext } from './types';

const hit: PathHit = { d: 0, along: 0 };
/** Channels fade in and out over this many metres at each end, so they meet the ground smoothly. */
const END = 200;

function pathLength(pts: number[]): number {
  let n = 0;
  for (let i = 0; i + 3 < pts.length; i += 2) n += Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]);
  return n;
}

/** A channel record: data = [half-width at the rim, length, ...path]. */
export function channel(id: LandformId, pts: number[], width: number, depth: number, seed: number): Landform {
  const path = pts.map(r2);
  // Rough walls can swell to 1.25 times the width, so the circle allows 1.3.
  const c = pathCircle(path, 0, width * 1.3 + 10);
  return landform(id, c.x, c.z, c.radius, depth, seed, 0, [r2(width), r2(pathLength(path)), ...path]);
}

/**
 * How deep a channel cuts at (x, z), before its ends fade: `profile(t)` gives 0 to 1 for t = distance over width.
 * Returns the cut in metres and leaves the nearest path point in `hit`.
 */
function channelCut(l: Landform, x: number, z: number, profile: (t: number) => number, rough = 0): number {
  const [width, length] = l.data;
  pathDistance(l.data, 2, x, z, hit);
  // Rough walls: the width swells and narrows along the channel, which reads as side gullies.
  const w = width * (1 + rough * (fbm2(hit.along / 60, 0.5, l.seed % 100000, 2) - 0.5) * 2);
  const t = hit.d / w;
  if (t >= 1) return 0;
  const ends = sstep(0, END, hit.along) * (1 - sstep(length - END, length, hit.along));
  return l.size * profile(t) * ends;
}

const SOFT = [SHALE, SILTSTONE, SANDSTONE];
/** Host rock 10 m down at (x, z), from the anchor samples. */
function hostAt(ctx: PlaceContext, x: number, z: number): number {
  const a = ctx.anchors, i = Math.min(a.n - 1, Math.floor(x / a.step)), k = Math.min(a.n - 1, Math.floor(z / a.step));
  return a.host[k * a.n + i];
}

const canyonProfile = (t: number) => 1 - sstep(0.35, 1, t);

/** Canyons and dry riverbeds. Need ancient water; cut deeper where they start in soft rock. */
export const canyon: LandformModule = {
  id: 'canyon', name: 'Canyon', kind: 'cut',
  place(ctx) {
    if (ctx.geology.params.water !== 'ancient') return [];
    const size = ctx.base.size, count = 1 + Math.round(ctx.weight * 2), out = [];
    for (let i = 0; i < count; i++) {
      const x = spot(ctx.rand, size, 300), z = spot(ctx.rand, size, 300);
      const pts = wander(ctx.rand, x, z, ctx.rand() * Math.PI * 2, 1200 + 1300 * ctx.rand(), 40, 0.35, size);
      if (pts.length < 2 * (END / 40) + 4) continue;
      const soft = SOFT.includes(hostAt(ctx, x, z)) ? 1.15 : 1;
      const depth = ctx.relief * (0.3 + 0.15 * ctx.rand()) * soft;
      out.push(channel('canyon', pts, depth * 1.2 + 20, depth, seedFrom(ctx.rand)));
    }
    return out;
  },
  height: (l, x, z, h) => h - channelCut(l, x, z, canyonProfile, 0.25),
  noPads: (l, x, z) => l.data[0] * 0.7 < 60 && pathDistance(l.data, 2, x, z, hit).d < l.data[0],
  inside: (l, x, z) => pathDistance(l.data, 2, x, z, hit).d < l.data[0],
};

/** How far a fan opens to each side of its axis, radians. */
const FAN_SPREAD = 0.9;

function fanHeight(l: Landform, x: number, z: number): number {
  const q = dist(l, x, z) / l.radius;
  if (q >= 1) return 0;
  let a = Math.atan2(z - l.z, x - l.x) - l.angle;
  a = Math.atan2(Math.sin(a), Math.cos(a));
  return l.size * (1 - q) ** 1.5 * sstep(FAN_SPREAD, FAN_SPREAD * 0.55, Math.abs(a));
}

/** Debris fans of regolith at canyon mouths. Centre is the mouth; angle points down the fan. */
export const fan: LandformModule = {
  id: 'fan', name: 'Debris fan', kind: 'built',
  place(ctx) {
    const out = [];
    for (const c of ctx.placed) {
      if (c.id !== 'canyon') continue;
      const n = c.data.length, mx = c.data[n - 2], mz = c.data[n - 1];
      const dir = Math.atan2(mz - c.data[n - 3], mx - c.data[n - 4]);
      out.push(landform('fan', mx, mz, c.data[0] * 2.5, c.size * 0.25, seedFrom(ctx.rand), dir));
    }
    return out;
  },
  height: (l, x, z, h) => h + fanHeight(l, x, z),
  fill: (l, x, z) => (fanHeight(l, x, z) > 0.05 ? REGOLITH : 0),
  inside: (l, x, z) => fanHeight(l, x, z) > 0.5,
};

/** Spacing of the grid searched for low basins, metres. */
const BASIN_STEP = 64;

/** The record's radius is the lake radius times this, so the wavy shore never reaches the circle. */
const SHORE = 1.2;

function lakeBlend(l: Landform, x: number, z: number): number {
  const q = (dist(l, x, z) / (l.radius / SHORE)) * (1 + 0.2 * (fbm2(x / 90, z / 90, l.seed % 100000, 2) - 0.5));
  return 1 - sstep(0.8, 1, q);
}

/** Flat dry lake beds in low basins. data: [floor height]. Needs ancient water. */
export const dryLake: LandformModule = {
  id: 'dryLake', name: 'Dry lake', kind: 'cut',
  place(ctx) {
    if (ctx.geology.params.water !== 'ancient') return [];
    const b = ctx.base, n = Math.floor(b.size / BASIN_STEP), lows: { x: number; z: number; h: number }[] = [];
    const at = (i: number, k: number) => b.height(i * BASIN_STEP, k * BASIN_STEP);
    for (let k = 3; k < n - 3; k++)
      for (let i = 3; i < n - 3; i++) {
        const h = at(i, k);
        let low = true;
        for (let dk = -3; dk <= 3 && low; dk++) for (let di = -3; di <= 3 && low; di++) if ((di || dk) && at(i + di, k + dk) < h) low = false;
        if (low) lows.push({ x: i * BASIN_STEP, z: k * BASIN_STEP, h });
      }
    lows.sort((a, b) => a.h - b.h);
    const count = 1 + Math.round(ctx.weight * 2), out = [];
    for (const p of lows.slice(0, 40)) {
      if (out.length >= count) break;
      if (out.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 600)) continue;
      const r = 150 + 150 * ctx.rand();
      out.push(landform('dryLake', p.x, p.z, r * SHORE, ctx.relief * 0.03, seedFrom(ctx.rand), 0, [r2(p.h + ctx.relief * 0.03)]));
    }
    return out;
  },
  height: (l, x, z, h) => h + (l.data[0] - h) * lakeBlend(l, x, z),
  inside: (l, x, z) => lakeBlend(l, x, z) > 0.9,
};

const uProfile = (t: number) => 1 - t ** 2.5;

/** U-shaped glacial valleys. Need frozen water. */
export const trough: LandformModule = {
  id: 'trough', name: 'Glacial trough', kind: 'cut',
  place(ctx) {
    if (ctx.geology.params.water !== 'frozen') return [];
    const size = ctx.base.size, count = 1 + Math.round(ctx.weight), out = [];
    for (let i = 0; i < count; i++) {
      const pts = wander(ctx.rand, spot(ctx.rand, size, 300), spot(ctx.rand, size, 300), ctx.rand() * Math.PI * 2, 1500 + 1500 * ctx.rand(), 60, 0.15, size);
      if (pts.length < 2 * (END / 60) + 4) continue;
      const depth = ctx.relief * (0.25 + 0.15 * ctx.rand());
      out.push(channel('trough', pts, depth * 2.5 + 40, depth, seedFrom(ctx.rand)));
    }
    return out;
  },
  height: (l, x, z, h) => h - channelCut(l, x, z, uProfile),
  noPads: (l, x, z) => l.data[0] * 0.5 < 60 && pathDistance(l.data, 2, x, z, hit).d < l.data[0],
  inside: (l, x, z) => pathDistance(l.data, 2, x, z, hit).d < l.data[0],
};

const rilleProfile = (t: number) => 1 - sstep(0.2, 1, t);

/** Narrow winding channels where lava tubes collapsed. Need some volcanism; start over a known cave when there is one. */
export const rille: LandformModule = {
  id: 'rille', name: 'Lava-tube channel', kind: 'cut',
  place(ctx) {
    if (ctx.geology.params.volcanism <= 0.05) return [];
    const size = ctx.base.size, count = 1 + Math.round(ctx.weight * 2), caves = ctx.anchors.caves, out = [];
    for (let i = 0; i < count; i++) {
      const start = i < caves.length ? caves[i] : { x: spot(ctx.rand, size, 300), z: spot(ctx.rand, size, 300) };
      const pts = wander(ctx.rand, start.x, start.z, ctx.rand() * Math.PI * 2, 800 + 1200 * ctx.rand(), 30, 0.5, size);
      if (pts.length < 2 * (END / 30) + 4) continue;
      const depth = ctx.relief * (0.08 + 0.07 * ctx.rand());
      out.push(channel('rille', pts, Math.min(50, depth * 1.5 + 8), depth, seedFrom(ctx.rand)));
    }
    return out;
  },
  height: (l, x, z, h) => h - channelCut(l, x, z, rilleProfile),
  inside: (l, x, z) => pathDistance(l.data, 2, x, z, hit).d < l.data[0],
};

export const waterLandforms: LandformModule[] = [canyon, fan, dryLake, trough, rille];
```

- [ ] **Step 4: Register the group**

In `src/landforms/index.ts`, import `waterLandforms` from `./water` and add it: `[impactLandforms, tectonicLandforms, waterLandforms]`.

- [ ] **Step 5: Run the tests**

Run: `npx vitest run tests/landforms && npx tsc --noEmit`
Expected: every test passes.

- [ ] **Step 6: Commit**

```bash
git add src/landforms tests/landforms
git commit -m "feat: canyon, debris fan, dry lake, glacial trough and lava-tube channel landforms"
```

---

### Task 8: Volcanic landforms (volcanoes, calderas, lava flows, chaos blocks)

**Files:**
- Create: `src/geology/codes.ts`
- Create: `src/landforms/volcanic.ts`
- Modify: `src/geology/column.ts` (codes move out), `src/landforms/index.ts`
- Test: `tests/landforms/volcanic.test.ts`

**Interfaces:**
- Consumes:
  - `channel` from `src/landforms/water.ts` (Task 7);
  - `edge`, `local`, `cells` from `shape.ts`;
  - `Pluton` (`x, y, z, ry`) from `src/geology/intrusions.ts`;
  - `BASALT`, `INTRUSION`.
- Produces:
  - `src/geology/codes.ts` holding `BRECCIA_LAYER`, `INTRUSION_LAYER`, `BUILT_LAYER`, `CAVE` and `ORE_SOURCE`, still re-exported from `column.ts`.
  - `volcano`, `caldera`, `lavaFlow`, `chaos`, and `volcanicLandforms`.
  - `volcano.data = [pluton top y, crater radius, crater depth]`.
  - `lavaFlow` uses the channel data layout.

Landform modules must not import values from `column.ts`: `column.ts` imports the landform index, so that would be an import cycle. The codes move to their own file.

- [ ] **Step 1: Move the cell codes to their own file**

Create `src/geology/codes.ts`. Move these lines from `src/geology/column.ts` into it, with their comments, unchanged, and export them:
- `BRECCIA_LAYER`, `INTRUSION_LAYER` and `BUILT_LAYER`;
- `CAVE`;
- `ORE_SOURCE` (with `methane: 8` from Task 4).

In `column.ts`, replace them with:

```ts
import { BRECCIA_LAYER, BUILT_LAYER, CAVE, INTRUSION_LAYER, ORE_SOURCE } from './codes';
export { BRECCIA_LAYER, BUILT_LAYER, CAVE, INTRUSION_LAYER, ORE_SOURCE };
```

Run: `npm test && npx tsc --noEmit`
Expected: everything passes unchanged.

- [ ] **Step 2: Write the failing tests**

Create `tests/landforms/volcanic.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { ColumnContext } from '../../src/geology/column';
import { newCellInfo } from '../../src/geology/column';
import { BASALT, INTRUSION, SHALE } from '../../src/geology/materials';
import type { Pluton } from '../../src/geology/intrusions';
import { caldera, chaos, lavaFlow, volcano } from '../../src/landforms/volcanic';
import { pathDistance, type PathHit } from '../../src/landforms/shape';
import { checkContract, ctxFor } from './helpers';

const col = (base: number, surface: number) => ({ base, surface }) as ColumnContext;
const plutons = (ctx: ReturnType<typeof ctxFor>) => ctx.geology.intrusions.filter((i): i is Pluton => i.kind === 'pluton');

describe('volcanoes', () => {
  it('stand over plutons, with a summit crater and basalt fill', () => {
    const list = checkContract(volcano, () => ctxFor('giant', 7));
    expect(list.length).toBeGreaterThan(0);
    const ps = plutons(ctxFor('giant', 7));
    for (const l of list) {
      const p = ps.find((q) => Math.abs(q.x - l.x) < 0.01 && Math.abs(q.z - l.z) < 0.01)!;
      expect(p).toBeDefined();
      expect(l.data[0]).toBeCloseTo(p.y + p.ry, 1);
      const cr = l.data[1];
      expect(volcano.height(l, l.x, l.z, 0)).toBeLessThan(volcano.height(l, l.x + cr, l.z, 0));
      expect(volcano.height(l, l.x + cr * 2, l.z, 0)).toBeGreaterThan(l.size * 0.3);
      expect(volcano.fill!(l, l.x + l.radius * 0.5, l.z)).toBe(BASALT);
      expect(volcano.noPads!(l, l.x + l.radius * 0.5, l.z)).toBe(true);
    }
  });

  it('run a throat of intrusion rock from the summit down to the pluton', () => {
    const l = volcano.place(ctxFor('giant', 7))[0], top = l.data[0];
    const out = newCellInfo();
    out.material = SHALE;
    volcano.cell!(l, l.x + 2, top + 10, l.z, col(0, 100), out);
    expect(out.material).toBe(INTRUSION);
    out.material = SHALE;
    volcano.cell!(l, l.x + 2, top - 10, l.z, col(0, 100), out);
    expect(out.material).toBe(SHALE);
    volcano.cell!(l, l.x + 20, top + 10, l.z, col(0, 100), out);
    expect(out.material).toBe(SHALE);
  });

  it('are absent without plutons', () => {
    const ctx = ctxFor('giant', 7);
    ctx.geology.intrusions = ctx.geology.intrusions.filter((i) => i.kind !== 'pluton');
    expect(volcano.place(ctx)).toEqual([]);
  });
});

describe('calderas', () => {
  it('sink into the largest volcano and need one', () => {
    const volcanoes = volcano.place(ctxFor('giant', 7));
    const big = volcanoes.reduce((a, b) => (b.size > a.size ? b : a));
    const [l] = checkContract(caldera, () => ctxFor('giant', 7, { placed: volcanoes }));
    expect([l.x, l.z]).toEqual([big.x, big.z]);
    expect(caldera.height(l, l.x, l.z, 0)).toBeCloseTo(-l.size, 6);
    expect(caldera.place(ctxFor('giant', 7))).toEqual([]);
  });
});

describe('lava flows', () => {
  it('start on a volcano and run downhill as basalt', () => {
    const ctx = ctxFor('giant', 7);
    const volcanoes = volcano.place(ctx);
    const flows = checkContract(lavaFlow, () => ctxFor('giant', 7, { placed: volcanoes }));
    expect(flows.length).toBeGreaterThan(0);
    const ground = (x: number, z: number) => ctx.base.height(x, z) + volcanoes.reduce((s, v) => volcano.height(v, x, z, 0) + s, 0);
    for (const f of flows) {
      const n = f.data.length;
      expect(ground(f.data[n - 2], f.data[n - 1])).toBeLessThan(ground(f.data[2], f.data[3]));
      const hit: PathHit = { d: 0, along: 0 };
      const mid = 2 + 2 * Math.floor((n - 2) / 4);
      pathDistance(f.data, 2, f.data[mid], f.data[mid + 1], hit);
      expect(lavaFlow.fill!(f, f.data[mid], f.data[mid + 1])).toBe(BASALT);
      expect(lavaFlow.height(f, f.data[mid], f.data[mid + 1], 0)).toBeGreaterThan(0);
    }
  });
});

describe('chaos blocks', () => {
  it('jumble the ground over intrusions into tilted blocks', () => {
    const make = () => {
      const ctx = ctxFor('ice', 5);
      ctx.geology.intrusions = [{ kind: 'sill', x: 1000, z: 1000, radius: 200, layer: 0, half: 3, seed: 1 }];
      return ctx;
    };
    const [l] = checkContract(chaos, make);
    expect(Math.hypot(l.x - 1000, l.z - 1000)).toBeLessThan(1);
    const seen = new Set<number>();
    for (let i = 0; i < 50; i++) seen.add(Math.round(chaos.uplift!(l, l.x + i * 4 - 100, l.z) * 4));
    expect(seen.size).toBeGreaterThan(8);
    const none = ctxFor('ice', 5);
    none.geology.intrusions = [];
    expect(chaos.place(none)).toEqual([]);
  });
});
```

- [ ] **Step 3: Run them and watch them fail**

Run: `npx vitest run tests/landforms/volcanic.test.ts`
Expected: FAIL. `src/landforms/volcanic` does not exist.

- [ ] **Step 4: Write the volcanic modules**

Create `src/landforms/volcanic.ts`:

```ts
import { INTRUSION_LAYER, ORE_SOURCE } from '../geology/codes';
import type { Pluton } from '../geology/intrusions';
import { BASALT, INTRUSION } from '../geology/materials';
import { cells, dist, edge, landform, pathDistance, seedFrom, sstep, type CellHit, type PathHit } from './shape';
import type { Landform, LandformModule } from './types';
import { channel } from './water';

/** Flank curve: above 1 makes the flanks concave, steep near the top and spreading at the foot. */
const FLANK = 1.6;
/** Radius of the throat of intrusion rock under a summit, metres. */
const THROAT = 6;

function cone(l: Landform, d: number): number {
  const q = d / l.radius;
  return q < 1 ? l.size * (1 - q) ** FLANK : 0;
}

/** Height a volcano adds at (x, z). data: [pluton top y, crater radius, crater depth]. */
function volcanoAt(l: Landform, x: number, z: number): number {
  const [, cr, cd] = l.data, d = dist(l, x, z);
  if (d < cr) return cone(l, cr) - cd * (1 - (d / cr) ** 2);
  return cone(l, d);
}

/** Volcanic cones of basalt, one over each chosen pluton. */
export const volcano: LandformModule = {
  id: 'volcano', name: 'Volcano', kind: 'built',
  place(ctx) {
    const size = ctx.base.size, out = [];
    for (const it of ctx.geology.intrusions) {
      if (it.kind !== 'pluton') continue;
      const p = it as Pluton;
      if (ctx.rand() >= ctx.weight) continue;
      const height = ctx.relief * (0.5 + 0.35 * ctx.rand());
      const r = Math.min(size * 0.3, height * (2.5 + ctx.rand()));
      const l = landform('volcano', 0, 0, r, height, seedFrom(ctx.rand), 0, [p.y + p.ry, height * 0.25, height * 0.15]);
      // The cone sits exactly over the pluton, so keep its centre unrounded.
      l.x = p.x;
      l.z = p.z;
      out.push(l);
    }
    return out;
  },
  height: (l, x, z, h) => h + volcanoAt(l, x, z),
  fill: (l, x, z) => (dist(l, x, z) < l.radius ? BASALT : 0),
  cell(l, x, y, z, _c, out) {
    if (dist(l, x, z) < THROAT && y > l.data[0]) {
      out.material = INTRUSION;
      out.host = INTRUSION;
      out.layer = INTRUSION_LAYER;
      out.ore = 0;
      out.oreSource = ORE_SOURCE.none;
    }
  },
  noPads: (l, x, z) => dist(l, x, z) < l.radius * 0.8,
  inside: (l, x, z) => dist(l, x, z) < l.radius,
};

/** A collapsed summit on the largest volcano. */
export const caldera: LandformModule = {
  id: 'caldera', name: 'Caldera', kind: 'cut',
  place(ctx) {
    const vs = ctx.placed.filter((l) => l.id === 'volcano');
    if (!vs.length) return [];
    const big = vs.reduce((a, b) => (b.size > a.size ? b : a));
    const l = landform('caldera', 0, 0, big.radius * 0.35, big.size * 0.35, seedFrom(ctx.rand));
    l.x = big.x;
    l.z = big.z;
    return [l];
  },
  height: (l, x, z, h) => h - l.size * (1 - sstep(0.75, 1, dist(l, x, z) / l.radius)),
  noPads: (l, x, z) => dist(l, x, z) < l.radius,
  inside: (l, x, z) => dist(l, x, z) < l.radius,
};

/** Metres per step of a flow, and the longest a flow runs. */
const FLOW_STEP = 30, FLOW_MAX = 1500;
const hit: PathHit = { d: 0, along: 0 };

function flowAt(l: Landform, x: number, z: number): number {
  const [width, length] = l.data;
  pathDistance(l.data, 2, x, z, hit);
  const t = hit.d / width;
  if (t >= 1) return 0;
  const body = 1 - sstep(0.6, 1, t);
  // Pressure ridges: folds across the flow where its crust buckled.
  const ridges = 0.2 * Math.max(0, Math.sin(hit.along / 14)) * (1 - sstep(0.5, 0.7, t));
  const front = sstep(length, length - 20, hit.along) * sstep(0, 30, hit.along);
  return l.size * (body + ridges) * front;
}

/** Basalt lava flows running downhill from a volcano's flank. */
export const lavaFlow: LandformModule = {
  id: 'lavaFlow', name: 'Lava flow', kind: 'built',
  place(ctx) {
    const vs = ctx.placed.filter((l) => l.id === 'volcano'), size = ctx.base.size, out = [];
    const ground = (x: number, z: number) => ctx.base.height(x, z) + vs.reduce((s, v) => s + volcanoAt(v, x, z), 0);
    for (const v of vs) {
      if (ctx.rand() >= ctx.weight) continue;
      let a = ctx.rand() * Math.PI * 2;
      let x = v.x + Math.cos(a) * v.radius * 0.5, z = v.z + Math.sin(a) * v.radius * 0.5;
      if (x < 50 || z < 50 || x > size - 50 || z > size - 50) continue;
      const pts = [x, z];
      for (let s = FLOW_STEP; s <= FLOW_MAX; s += FLOW_STEP) {
        // Try five headings within 60° of the current one and take the lowest.
        let best = Infinity, bx = 0, bz = 0, ba = a;
        for (let k = -2; k <= 2; k++) {
          const ca = a + k * (Math.PI / 6) + (ctx.rand() - 0.5) * 0.2;
          const cx = x + Math.cos(ca) * FLOW_STEP, cz = z + Math.sin(ca) * FLOW_STEP;
          if (cx < 50 || cz < 50 || cx > size - 50 || cz > size - 50) continue;
          const g = ground(cx, cz);
          if (g < best) [best, bx, bz, ba] = [g, cx, cz, ca];
        }
        if (best === Infinity || best > ground(x, z) + 2) break;
        [x, z, a] = [bx, bz, ba];
        pts.push(x, z);
      }
      if (pts.length < 10) continue;
      out.push(channel('lavaFlow', pts, 40 + 50 * ctx.rand(), ctx.relief * (0.03 + 0.03 * ctx.rand()), seedFrom(ctx.rand)));
    }
    return out;
  },
  height: (l, x, z, h) => h + flowAt(l, x, z),
  fill: (l, x, z) => (flowAt(l, x, z) > 0.05 ? BASALT : 0),
  inside: (l, x, z) => pathDistance(l.data, 2, x, z, hit).d < l.data[0],
};

/** Width of one chaos block, metres. */
const BLOCK = 50;
const cell: CellHit = { d1: 0, d2: 0, id: 0, px: 0, pz: 0 };

function chaosLift(l: Landform, x: number, z: number): number {
  const e = edge(l, x, z);
  if (e <= 0) return 0;
  cells(x / BLOCK, z / BLOCK, l.seed % 100000, cell);
  // Slushy ground between the blocks sits low.
  if (cell.d2 - cell.d1 < 0.12) return -0.4 * l.size * e;
  const a = cell.id * Math.PI * 14;
  const tilt = ((x / BLOCK - cell.px) * Math.cos(a) + (z / BLOCK - cell.pz) * Math.sin(a)) * 0.5;
  return e * l.size * ((cell.id - 0.5) * 0.6 + tilt);
}

/** Jumbled, tilted slabs of ice crust over warm intrusions. */
export const chaos: LandformModule = {
  id: 'chaos', name: 'Chaos blocks', kind: 'raised',
  place(ctx) {
    const its = ctx.geology.intrusions;
    if (!its.length) return [];
    const size = ctx.base.size, count = Math.min(its.length, 1 + Math.round(ctx.weight * 2)), out = [];
    for (let i = 0; i < count; i++) {
      const r = 200 + 200 * ctx.rand();
      const x = Math.max(r, Math.min(size - r, its[i].x)), z = Math.max(r, Math.min(size - r, its[i].z));
      out.push(landform('chaos', x, z, r, ctx.relief * (0.06 + 0.04 * ctx.rand()), seedFrom(ctx.rand)));
    }
    return out;
  },
  height: (l, x, z, h) => h + chaosLift(l, x, z),
  uplift: chaosLift,
  inside: (l, x, z) => edge(l, x, z) > 0.5,
};

export const volcanicLandforms: LandformModule[] = [volcano, caldera, lavaFlow, chaos];
```

- [ ] **Step 5: Register the group**

In `src/landforms/index.ts`, import `volcanicLandforms` from `./volcanic` and add it to `groups`.

- [ ] **Step 6: Run the tests**

Run: `npx vitest run tests/landforms && npm test && npx tsc --noEmit`
Expected: every test passes.

If `checkContract` fails for a volcano on its bounding-square corners, check `cone`: it must be exactly 0 at `q >= 1`.

- [ ] **Step 7: Commit**

```bash
git add src/geology src/landforms tests/landforms
git commit -m "feat: volcano, caldera, lava flow and chaos block landforms; cell codes in their own file"
```

---

### Task 9: Anchored and surface landforms (spires, vents, sinkholes, salt domes, dunes, blades, cracks, pits)

**Files:**
- Create: `src/landforms/anchored.ts`, `src/landforms/surface.ts`
- Modify: `src/geology/codes.ts` (a new ore source), `src/landforms/index.ts`
- Test: `tests/landforms/anchored.test.ts`, `tests/landforms/surface.test.ts`

**Interfaces:**
- Consumes:
  - `Anchors` (`rareOre`, `gas`, `caves`, `salt`: `{ x, z, depth, material }`);
  - `spread`, `cells`, `edge`, `local`, `hasLayer`;
  - `packOre`;
  - `ALTERED`, `VOID`, `LIMESTONE`, `SALT`, `SAND`, `ICE_CRUST`.
- Produces:
  - `ORE_SOURCE.spire = 9`.
  - `spires`, `vents`, `sinkholes`, `saltDome` and `anchoredLandforms`.
  - `dunes`, `blades`, `cracks`, `pits` and `surfaceLandforms`.
  - `spires.data = [host material, anchor depth]`; `vents` and `sinkholes` have `data = [anchor depth]`; `blades.data = [material, spacing]`.

- [ ] **Step 1: Write the failing tests**

Create `tests/landforms/anchored.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { ColumnContext } from '../../src/geology/column';
import { ORE_SOURCE, newCellInfo } from '../../src/geology/column';
import { ALTERED, BASALT, LIMESTONE, SALT, SHALE, VOID, oreTier } from '../../src/geology/materials';
import { saltDome, sinkholes, spires, vents } from '../../src/landforms/anchored';
import { checkContract, ctxFor } from './helpers';

const col = (base: number, surface: number) => ({ base, surface }) as ColumnContext;
const at = (x: number, z: number, depth: number, material: number) => ({ x, z, depth, material });

describe('crystal spires', () => {
  const make = () => {
    const ctx = ctxFor('moon', 2);
    ctx.anchors.rareOre = [at(600, 600, 12, BASALT), at(1400, 1400, 20, BASALT)];
    return ctx;
  };

  it('grow over rare ore, made of its host rock and full of rare ore', () => {
    const list = checkContract(spires, make);
    expect(list.length).toBe(2);
    expect(list.map((l) => [l.x, l.z]).sort()).toEqual([[1400, 1400], [600, 600]]);
    const l = list[0];
    expect(l.data[0]).toBe(BASALT);
    let peak = { h: 0, x: 0, z: 0 };
    for (let i = -40; i <= 40; i += 2) for (let k = -40; k <= 40; k += 2) {
      const h = spires.height(l, l.x + i, l.z + k, 0);
      if (h > peak.h) peak = { h, x: l.x + i, z: l.z + k };
    }
    expect(peak.h).toBeGreaterThan(l.size * 0.3);
    expect(spires.fill!(l, peak.x, peak.z)).toBe(BASALT);
    const out = newCellInfo();
    spires.cell!(l, peak.x, 5, peak.z, col(0, peak.h), out);
    expect(oreTier(out.ore)).toBe(3);
    expect(out.oreSource).toBe(ORE_SOURCE.spire);
  });

  it('are absent without rare ore near the surface', () => {
    const ctx = ctxFor('moon', 2);
    ctx.anchors.rareOre = [];
    expect(spires.place(ctx)).toEqual([]);
  });
});

describe('vents', () => {
  it('build altered-rock mounds over gas with an open shaft down to it', () => {
    const make = () => {
      const ctx = ctxFor('storm', 3);
      ctx.anchors.gas = [at(900, 900, 18, SHALE)];
      return ctx;
    };
    const [l] = checkContract(vents, make);
    expect([l.x, l.z]).toEqual([900, 900]);
    expect(vents.height(l, l.x + l.radius * 0.5, l.z, 0)).toBeGreaterThan(0);
    expect(vents.height(l, l.x, l.z, 0)).toBeLessThan(0);
    expect(vents.fill!(l, l.x + l.radius * 0.5, l.z)).toBe(ALTERED);
    const out = newCellInfo();
    out.material = SHALE;
    vents.cell!(l, l.x + 1, -10, l.z, col(0, -2), out);
    expect(out.material).toBe(VOID);
    out.material = SHALE;
    vents.cell!(l, l.x + 1, -30, l.z, col(0, -2), out);
    expect(out.material).toBe(SHALE);
  });
});

describe('sinkholes', () => {
  it('open over limestone caves, with a shaft that reaches the cave', () => {
    const make = () => {
      const ctx = ctxFor('storm', 3);
      ctx.anchors.caves = [at(700, 700, 26, LIMESTONE), at(1300, 700, 26, BASALT)];
      return ctx;
    };
    const list = checkContract(sinkholes, make);
    expect(list.map((l) => [l.x, l.z])).toEqual([[700, 700]]);
    const l = list[0];
    expect(sinkholes.height(l, l.x, l.z, 0)).toBeCloseTo(-l.size, 6);
    const out = newCellInfo();
    sinkholes.cell!(l, l.x, -26, l.z, col(0, -l.size), out);
    expect(out.material).toBe(VOID);
  });
});

describe('salt domes', () => {
  it('lift the ground and layers over buried salt', () => {
    const make = () => {
      const ctx = ctxFor('storm', 3);
      ctx.anchors.salt = [at(1000, 1000, 30, SALT)];
      return ctx;
    };
    const [l] = checkContract(saltDome, make);
    expect(saltDome.uplift!(l, l.x + l.radius * 0.3, l.z)).toBeGreaterThan(saltDome.uplift!(l, l.x + l.radius * 0.7, l.z));
    const none = ctxFor('storm', 3);
    none.anchors.salt = [];
    none.geology.stack = none.geology.stack.filter((s) => s.material !== SALT);
    expect(saltDome.place(none)).toEqual([]);
  });
});
```

Create `tests/landforms/surface.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { ICE_CRUST, SALT, SAND } from '../../src/geology/materials';
import { blades, cracks, dunes, pits } from '../../src/landforms/surface';
import { local } from '../../src/landforms/shape';
import { checkContract, ctxFor } from './helpers';

describe('dunes', () => {
  it('need wind and pile sand in asymmetric crests', () => {
    const [l] = checkContract(dunes, () => ctxFor('storm', 6));
    let up = 0, down = 0, prev = dunes.height(l, l.x, l.z, 0);
    for (let s = 1; s < 200; s++) {
      const h = dunes.height(l, l.x + Math.cos(l.angle) * s, l.z + Math.sin(l.angle) * s, 0);
      if (h > prev) up++;
      else if (h < prev) down++;
      prev = h;
    }
    expect(up).toBeGreaterThan(down);
    const sandy = [...Array(100)].some((_, i) => dunes.fill!(l, l.x + i * 3, l.z) === SAND);
    expect(sandy).toBe(true);
    expect(dunes.place(ctxFor('moon', 6))).toEqual([]);
  });
});

describe('blade fields', () => {
  it('are ice on the ice moon, at least 8 m apart', () => {
    const [l] = checkContract(blades, () => ctxFor('ice', 6));
    expect(l.data[0]).toBe(ICE_CRUST);
    expect(l.data[1]).toBeGreaterThanOrEqual(8);
    let crests = 0;
    for (let v = 0; v < 100; v++) {
      const x = l.x - Math.sin(l.angle) * v, z = l.z + Math.cos(l.angle) * v;
      expect(Math.abs(local(l, x, z)[1] - v)).toBeLessThan(1e-6);
      if (blades.height(l, x, z, 0) > l.size * 0.5) crests++;
    }
    expect(crests).toBeGreaterThan(3);
  });

  it('are salt on a salty storm world, and absent without salt', () => {
    const salty = ctxFor('storm', 6);
    salty.anchors.salt = [{ x: 1000, z: 1000, depth: 10, material: SALT }];
    expect(blades.place(salty)[0].data[0]).toBe(SALT);
    const dry = ctxFor('storm', 6);
    dry.anchors.salt = [];
    dry.geology.stack = dry.geology.stack.filter((s) => s.material !== SALT);
    expect(blades.place(dry)).toEqual([]);
  });
});

describe('cracked plates', () => {
  it('cut narrow cracks between broad plates and keep pads away', () => {
    const [l] = checkContract(cracks, () => ctxFor('ice', 6));
    let cracked = 0;
    for (let i = 0; i < 200; i++) if (cracks.height(l, l.x + i * 1.5 - 150, l.z, 0) < -l.size * 0.5) cracked++;
    expect(cracked).toBeGreaterThan(0);
    expect(cracked).toBeLessThan(60);
    expect(cracks.noPads!(l, l.x, l.z)).toBe(true);
  });
});

describe('pitted plains', () => {
  it('need frozen ground and scatter pits', () => {
    const [l] = checkContract(pits, () => ctxFor('ice', 6));
    let pitted = 0;
    for (let i = 0; i < 400; i++) if (pits.height(l, l.x + (i % 20) * 15 - 150, l.z + Math.floor(i / 20) * 15 - 150, 0) < -1) pitted++;
    expect(pitted).toBeGreaterThan(10);
    expect(pits.place(ctxFor('storm', 6))).toEqual([]);
  });
});
```

- [ ] **Step 2: Run them and watch them fail**

Run: `npx vitest run tests/landforms/anchored.test.ts tests/landforms/surface.test.ts`
Expected: FAIL. The modules do not exist.

- [ ] **Step 3: Add the spire ore source**

In `src/geology/codes.ts`, add `spire: 9` to `ORE_SOURCE`, after `methane: 8`.

- [ ] **Step 4: Write the anchored modules**

Create `src/landforms/anchored.ts`:

```ts
import { ORE_SOURCE } from '../geology/codes';
import { ALTERED, LIMESTONE, SALT, VOID, packOre } from '../geology/materials';
import type { AnchorPoint } from './anchors';
import { cells, dist, hasLayer, landform, seedFrom, spot, spread, sstep, type CellHit } from './shape';
import type { Landform, LandformModule, PlaceContext } from './types';

/** Radius of an open shaft down a vent or sinkhole, metres. Wide enough to always hold a 4 m cell centre. */
const SHAFT = 3;

/** Up to `most` anchor points, at least `gap` apart; at least one when there are any. */
function pick(ctx: PlaceContext, list: AnchorPoint[], most: number, gap: number): AnchorPoint[] {
  if (!list.length) return [];
  return spread(list, Math.max(1, Math.round(ctx.weight * Math.min(most, list.length))), gap, ctx.rand);
}

/** Width of the cells spires grow from, metres; and a spire's radius in cell widths. */
const NEEDLE_CELL = 14, NEEDLE = 0.45;
/** Share of cells that grow a spire. */
const NEEDLE_SHARE = 0.35;
const hit: CellHit = { d1: 0, d2: 0, id: 0, px: 0, pz: 0 };

/** Height of the spire at (x, z), 0 between spires. */
function needle(l: Landform, x: number, z: number): number {
  if (dist(l, x, z) >= l.radius) return 0;
  cells(x / NEEDLE_CELL, z / NEEDLE_CELL, l.seed % 100000, hit);
  if (hit.id > NEEDLE_SHARE) return 0;
  // Only spires wholly inside the circle, so nothing pokes past the record's bounds.
  if (Math.hypot(hit.px * NEEDLE_CELL - l.x, hit.pz * NEEDLE_CELL - l.z) > l.radius - NEEDLE * NEEDLE_CELL) return 0;
  const t = 1 - hit.d1 / NEEDLE;
  return t > 0 ? l.size * (0.4 + (0.6 * hit.id) / NEEDLE_SHARE) * t ** 0.7 : 0;
}

/** Crystal spires over rare ore near the surface, made of the ore's host rock and full of rare ore. */
export const spires: LandformModule = {
  id: 'spires', name: 'Crystal spires', kind: 'built',
  place(ctx) {
    return pick(ctx, ctx.anchors.rareOre, 6, 150).map((p) =>
      landform('spires', p.x, p.z, 40 + 40 * ctx.rand(), ctx.relief * (0.1 + 0.08 * ctx.rand()), seedFrom(ctx.rand), 0, [p.material, p.depth]));
  },
  height: (l, x, z, h) => h + needle(l, x, z),
  fill: (l, x, z) => (needle(l, x, z) > 0.05 ? l.data[0] : 0),
  cell(l, x, y, z, c, out) {
    if (y > c.base && needle(l, x, z) > 0.05) {
      out.ore = packOre(3, 12);
      out.oreSource = ORE_SOURCE.spire;
    }
  },
  noPads: (l, x, z) => dist(l, x, z) < l.radius,
  inside: (l, x, z) => dist(l, x, z) < l.radius,
};

function mound(l: Landform, x: number, z: number): number {
  const q = dist(l, x, z) / l.radius;
  return q < 1 ? l.size * (1 - q * q) ** 2 : 0;
}

/** Gas vents and ice geysers: a mound of altered rock over a gas pocket, with an open throat down to it. */
export const vents: LandformModule = {
  id: 'vents', name: 'Vent', kind: 'built',
  place(ctx) {
    return pick(ctx, ctx.anchors.gas, 8, 120).map((p) =>
      landform('vents', p.x, p.z, 25 + 20 * ctx.rand(), ctx.relief * (0.02 + 0.02 * ctx.rand()) + 3, seedFrom(ctx.rand), 0, [p.depth]));
  },
  height: (l, x, z, h) => (dist(l, x, z) < SHAFT ? h - 2 : h + mound(l, x, z)),
  fill: (l, x, z) => (dist(l, x, z) >= SHAFT && mound(l, x, z) > 0.05 ? ALTERED : 0),
  cell(l, x, y, z, c, out) {
    if (dist(l, x, z) < SHAFT && y > c.base - l.data[0]) out.material = VOID;
  },
  noPads: (l, x, z) => dist(l, x, z) < l.radius,
  inside: (l, x, z) => dist(l, x, z) < l.radius,
};

/** Sinkholes over limestone caves; a shaft from the floor opens into the cave. */
export const sinkholes: LandformModule = {
  id: 'sinkholes', name: 'Sinkhole', kind: 'cut',
  place(ctx) {
    const karst = ctx.anchors.caves.filter((p) => p.material === LIMESTONE);
    return pick(ctx, karst, 8, 100).map((p) =>
      landform('sinkholes', p.x, p.z, 15 + 20 * ctx.rand(), Math.min(p.depth, ctx.relief * 0.08), seedFrom(ctx.rand), 0, [p.depth]));
  },
  height(l, x, z, h) {
    const q = dist(l, x, z) / l.radius;
    return q < 1 ? h - l.size * (1 - sstep(0.5, 1, q)) : h;
  },
  cell(l, x, y, z, c, out) {
    if (dist(l, x, z) < SHAFT && y > c.base - l.data[0] - 1) out.material = VOID;
  },
  noPads: (l, x, z) => dist(l, x, z) < l.radius,
  inside: (l, x, z) => dist(l, x, z) < l.radius,
};

function domeLift(l: Landform, x: number, z: number): number {
  const q = dist(l, x, z) / l.radius;
  if (q >= 1) return 0;
  // A slight sag at the crest, where the salt dissolved.
  return l.size * (1 - q * q) ** 2 * (1 - 0.15 * Math.exp(-((q / 0.2) ** 2)));
}

/** Salt pushing up through the layers and bending them into a dome. */
export const saltDome: LandformModule = {
  id: 'saltDome', name: 'Salt dome', kind: 'raised',
  place(ctx) {
    const size = ctx.base.size, salt = ctx.anchors.salt;
    if (!salt.length && !hasLayer(ctx.geology.stack, SALT)) return [];
    const count = 1 + Math.round(ctx.weight);
    const where = salt.length ? spread(salt, count, 800, ctx.rand) : [{ x: spot(ctx.rand, size, 500), z: spot(ctx.rand, size, 500) }];
    return where.map((p) => {
      const r = 300 + 200 * ctx.rand();
      return landform('saltDome', Math.max(r, Math.min(size - r, p.x)), Math.max(r, Math.min(size - r, p.z)), r, ctx.relief * (0.1 + 0.08 * ctx.rand()), seedFrom(ctx.rand));
    });
  },
  height: (l, x, z, h) => h + domeLift(l, x, z),
  uplift: domeLift,
  inside: (l, x, z) => dist(l, x, z) < l.radius * 0.8,
};

export const anchoredLandforms: LandformModule[] = [spires, vents, sinkholes, saltDome];
```

- [ ] **Step 5: Write the surface modules**

Create `src/landforms/surface.ts`:

```ts
import { ICE_CRUST, SALT, SAND } from '../geology/materials';
import { fbm2 } from '../world/noise';
import { cells, dist, edge, hasLayer, landform, local, seedFrom, smooth, spot, type CellHit } from './shape';
import type { Landform, LandformModule, PlaceContext } from './types';

const noiseSeed = (l: Landform) => l.seed % 100000;
const salty = (ctx: PlaceContext) => ctx.anchors.salt.length > 0 || hasLayer(ctx.geology.stack, SALT);

/** Spacing of the grid searched for low ground, metres. */
const LOW_STEP = 128;

function duneAt(l: Landform, x: number, z: number): number {
  const e = edge(l, x, z);
  if (e <= 0) return 0;
  const [u, v] = local(l, x, z), s = noiseSeed(l);
  const p0 = u / l.data[0] + 0.3 * fbm2(v / 200, u / 400, s, 2);
  const p = p0 - Math.floor(p0);
  // Long gentle slope facing the wind, short steep slope behind the crest.
  const rise = p < 0.75 ? p / 0.75 : (1 - p) / 0.25;
  return l.size * smooth(rise) * e * (0.6 + 0.4 * fbm2(x / 250, z / 250, s + 7, 2));
}

/** Dune fields in low ground on windy worlds. data: [crest spacing]; angle is the wind direction. */
export const dunes: LandformModule = {
  id: 'dunes', name: 'Dune field', kind: 'built',
  place(ctx) {
    if (ctx.type.wind < 1) return [];
    const b = ctx.base, size = b.size, wind = ctx.rand() * Math.PI * 2;
    const lows: { x: number; z: number; h: number }[] = [];
    for (let z = LOW_STEP * 3; z <= size - LOW_STEP * 3; z += LOW_STEP)
      for (let x = LOW_STEP * 3; x <= size - LOW_STEP * 3; x += LOW_STEP) lows.push({ x, z, h: b.height(x, z) });
    lows.sort((a, c) => a.h - c.h);
    const count = 1 + Math.round(ctx.weight), out: Landform[] = [];
    for (const p of lows) {
      if (out.length >= count) break;
      if (out.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 700)) continue;
      const r = Math.min(300 + 300 * ctx.rand(), p.x, p.z, size - p.x, size - p.z);
      out.push(landform('dunes', p.x, p.z, r, ctx.relief * (0.03 + 0.02 * ctx.rand()) + 4, seedFrom(ctx.rand), wind, [60 + 30 * ctx.rand()]));
    }
    return out;
  },
  height: (l, x, z, h) => h + duneAt(l, x, z),
  fill: (l, x, z) => (duneAt(l, x, z) > 0.05 ? SAND : 0),
  inside: (l, x, z) => edge(l, x, z) > 0.5,
};

function bladeAt(l: Landform, x: number, z: number): number {
  const e = edge(l, x, z, 0.7);
  if (e <= 0) return 0;
  const [u, v] = local(l, x, z);
  return l.size * Math.abs(Math.sin((Math.PI * v) / l.data[1])) ** 6 * e * (0.7 + 0.3 * fbm2(u / 40, v / 40, noiseSeed(l), 2));
}

/** Fields of thin parallel blades: ice on icy worlds, salt where there is salt. data: [material, spacing]. */
export const blades: LandformModule = {
  id: 'blades', name: 'Blade field', kind: 'built',
  place(ctx) {
    const material = ctx.geology.params.composition === 'icy' ? ICE_CRUST : salty(ctx) ? SALT : 0;
    if (!material) return [];
    const size = ctx.base.size, angle = ctx.rand() * Math.PI, count = 1 + Math.round(ctx.weight), out = [];
    for (let i = 0; i < count; i++) {
      const r = 150 + 150 * ctx.rand();
      out.push(landform('blades', spot(ctx.rand, size, r), spot(ctx.rand, size, r), r, 3 + 3 * ctx.rand(), seedFrom(ctx.rand), angle, [material, 10 + 4 * ctx.rand()]));
    }
    return out;
  },
  height: (l, x, z, h) => h + bladeAt(l, x, z),
  fill: (l, x, z) => (bladeAt(l, x, z) > 0.05 ? l.data[0] : 0),
  noPads: (l, x, z) => dist(l, x, z) < l.radius,
  inside: (l, x, z) => edge(l, x, z, 0.7) > 0.5,
};

/** Width of one plate, metres; and how far from a crack its walls reach the plate top. */
const PLATE = 90, CRACK = 4;
const hit: CellHit = { d1: 0, d2: 0, id: 0, px: 0, pz: 0 };

function crackCut(l: Landform, x: number, z: number): number {
  const e = edge(l, x, z, 0.7);
  if (e <= 0) return 0;
  cells(x / PLATE, z / PLATE, noiseSeed(l), hit);
  const border = ((hit.d2 - hit.d1) * PLATE) / 2;
  return l.size * (1 - Math.min(1, border / CRACK)) * e;
}

/** Plates of salt or ice crust split by narrow cracks. */
export const cracks: LandformModule = {
  id: 'cracks', name: 'Cracked plates', kind: 'cut',
  place(ctx) {
    const icy = ctx.geology.params.composition === 'icy';
    if (icy ? !hasLayer(ctx.geology.stack, ICE_CRUST) : !salty(ctx)) return [];
    const size = ctx.base.size, count = 1 + Math.round(ctx.weight), out = [];
    for (let i = 0; i < count; i++) {
      const r = 300 + 300 * ctx.rand();
      out.push(landform('cracks', spot(ctx.rand, size, r), spot(ctx.rand, size, r), r, ctx.relief * (0.01 + 0.01 * ctx.rand()) + 2, seedFrom(ctx.rand)));
    }
    return out;
  },
  height: (l, x, z, h) => h - crackCut(l, x, z),
  noPads: (l, x, z) => dist(l, x, z) < l.radius,
  inside: (l, x, z) => edge(l, x, z, 0.7) > 0.5,
};

function pitCut(l: Landform, x: number, z: number): number {
  const e = edge(l, x, z, 0.7);
  if (e <= 0) return 0;
  const n = fbm2(x / 40, z / 40, noiseSeed(l), 3);
  return l.size * Math.min(1, Math.max(0, (n - 0.62) / 0.1)) * e;
}

/** Plains pocked with pits where frozen ground turned straight to gas. */
export const pits: LandformModule = {
  id: 'pits', name: 'Pitted plain', kind: 'cut',
  place(ctx) {
    const p = ctx.geology.params;
    if (p.water !== 'frozen' && p.composition !== 'icy') return [];
    const size = ctx.base.size, count = 1 + Math.round(ctx.weight), out = [];
    for (let i = 0; i < count; i++) {
      const r = 400 + 400 * ctx.rand();
      out.push(landform('pits', spot(ctx.rand, size, r), spot(ctx.rand, size, r), r, ctx.relief * (0.02 + 0.02 * ctx.rand()) + 3, seedFrom(ctx.rand)));
    }
    return out;
  },
  height: (l, x, z, h) => h - pitCut(l, x, z),
  inside: (l, x, z) => edge(l, x, z, 0.7) > 0.5,
};

export const surfaceLandforms: LandformModule[] = [dunes, blades, cracks, pits];
```

- [ ] **Step 6: Register both groups**

In `src/landforms/index.ts`, import `anchoredLandforms` and `surfaceLandforms`. The groups line becomes:

```ts
const groups: LandformModule[][] = [impactLandforms, tectonicLandforms, waterLandforms, volcanicLandforms, anchoredLandforms, surfaceLandforms];
```

Add a test to `tests/landforms/framework.test.ts`, inside `describe('registry', …)`:

```ts
  it('registers every landform in ORDER exactly once', () => {
    const ids = orderedModules().map((m) => m.id).filter((id) => !id.startsWith('test'));
    expect(ids).toEqual([...ORDER]);
  });
```

Import `ORDER` from `../../src/landforms` there too.

- [ ] **Step 7: Run the tests**

Run: `npx vitest run tests/landforms && npm test && npx tsc --noEmit`
Expected: every test passes.

- [ ] **Step 8: Commit**

```bash
git add src/geology/codes.ts src/landforms tests/landforms
git commit -m "feat: spire, vent, sinkhole, salt dome, dune, blade, crack and pit landforms"
```

---

### Task 10: Turn landforms on per planet type, fit the relief, measure size and speed

**Files:**
- Modify: `src/data/planetTypes.ts`
- Modify: `docs/design/landforms.md` (section 10, with measured numbers)
- Test: `tests/landforms/types.test.ts`

**Interfaces:**
- Consumes: every module (Tasks 5–9); `generateParts`, `generatePlanet`.
- Produces: real `relief` and `landforms` values on every type. From this task on, generated planets have landforms.

- [ ] **Step 1: Write the failing tests**

Create `tests/landforms/types.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { PLANET_TYPES, PLANET_TYPE_IDS } from '../../src/data/planetTypes';
import { ORDER } from '../../src/landforms';
import { generateParts, generatePlanet } from '../../src/planetgen/generate';
import { encodePlanet } from '../../src/blob/codec';

/** Full width, half the sample density: the relief is the same, and it runs twice as fast. */
const grid = { size: 4000, spacing: 4 };
const ids = (p: ReturnType<typeof generateParts>) => new Set(p.geology.landforms.map((l) => l.id));

describe('landforms per planet type', () => {
  it('only name real landforms, with weights from 0 to 1', () => {
    for (const id of PLANET_TYPE_IDS) {
      const t = PLANET_TYPES[id];
      for (const [k, w] of Object.entries(t.landforms)) {
        expect(ORDER).toContain(k);
        expect(w).toBeGreaterThan(0);
        expect(w).toBeLessThanOrEqual(1);
      }
      expect(t.relief === null).toBe(id === 'asteroid');
    }
  });

  for (const id of ['moon', 'storm', 'giant', 'ice'] as const) {
    it(`${id}: final relief lands in the type's range`, () => {
      const [lo, hi] = PLANET_TYPES[id].relief!;
      for (const seed of [1, 2, 3]) {
        const p = generateParts(seed, id, { grid, depth: 40 });
        const { min, max } = p.heights.minMax();
        expect(max - min, `seed ${seed}`).toBeGreaterThanOrEqual(lo - 2);
        expect(max - min, `seed ${seed}`).toBeLessThanOrEqual(hi + 0.5);
      }
    }, 120_000);
  }

  it('gives each type its signature landforms', () => {
    expect(ids(generateParts(1, 'moon', { grid, depth: 40 }))).toContain('crater');
    expect(ids(generateParts(1, 'storm', { grid, depth: 40 }))).toContain('canyon');
    expect(ids(generateParts(1, 'giant', { grid, depth: 40 }))).toContain('volcano');
    const ice = ids(generateParts(1, 'ice', { grid, depth: 40 }));
    expect(ice.has('doubleRidge') || ice.has('pits') || ice.has('cracks')).toBe(true);
  }, 120_000);

  it('generates the same bytes every time', async () => {
    const opts = { grid: { size: 1024, spacing: 8 }, depth: 40, generatedAt: '2026-12-04T12:00:00.000Z' };
    const a = await encodePlanet(generatePlanet(9, 'giant', opts)), b = await encodePlanet(generatePlanet(9, 'giant', opts));
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
  }, 120_000);
});
```

`encodePlanet` is async, so the determinism test awaits it.

- [ ] **Step 2: Run them and watch them fail**

Run: `npx vitest run tests/landforms/types.test.ts`
Expected: FAIL. The relief is `null` for every type.

- [ ] **Step 3: Set the weights and relief**

In `src/data/planetTypes.ts`, replace each type's `relief: null, landforms: {},` with:

```ts
// moon
    relief: [150, 200],
    landforms: { crater: 1, glassCrater: 0.5, rings: 0.6, spires: 0.7, faultCliff: 0.2, rille: 0.4 },
// storm
    relief: [250, 350],
    landforms: { canyon: 1, mesas: 0.7, faultCliff: 0.8, dunes: 0.8, sinkholes: 0.6, vents: 0.7, cracks: 0.5, blades: 0.4, crater: 0.2, saltDome: 0.5, fan: 0.6, dryLake: 0.5 },
// asteroid
    relief: null, landforms: {},
// giant
    relief: [400, 500],
    landforms: { volcano: 1, caldera: 0.5, ridges: 1, faultCliff: 0.8, columns: 0.5, spires: 0.6, lavaFlow: 0.8, plateau: 0.5, canyon: 0.6 },
// ice
    relief: [200, 300],
    landforms: { pits: 0.8, cracks: 0.8, blades: 0.6, trough: 0.7, vents: 0.6, doubleRidge: 0.8, chaos: 0.5, crater: 0.4 },
```

- [ ] **Step 4: Run the tests and fit the relief**

Run: `npx vitest run tests/landforms/types.test.ts`
Expected: PASS.

If a type misses its range for a seed, print what that planet got: its landforms, `landformScale` and relief. Then fix it at the source:
- **Below the range, with the scale at 1.6:** the landforms are too small. Raise that type's main size factor, the `ctx.relief * …` in its signature module.
- **Above the range:** a landform is extreme. Check the module for a missing `edge`, or a fill growing past its circle.

Do not widen the ranges or loosen the test. They are the spec's numbers.

Run: `npm test && npx tsc --noEmit`
Expected: every test passes. Some earlier tests may hard-code planet stats from before landforms. For example, `tests/planetgen/generate.test.ts` may assert a height range. Update those numbers only after checking that the new values come from landforms. Never change what a test checks.

- [ ] **Step 5: Measure size and speed**

Generate one planet of each type at full size:

```bash
npm run gen -- --type moon --seed 1001
npm run gen -- --type storm --seed 1002
npm run gen -- --type asteroid --seed 1003
npm run gen -- --type giant --seed 1004
npm run gen -- --type ice --seed 1005
```

Each run prints the file size and the generation time. Replace the estimates table in section 10 of `docs/design/landforms.md` with the measured numbers, one row per type, and change its lead sentence to "Measured on one planet of each type:".

If any planet is over 60 MB or takes over 60 s, stop. Report the numbers instead of committing; the spec says we revisit before going further.

- [ ] **Step 6: Commit**

```bash
git add src/data/planetTypes.ts tests/landforms/types.test.ts tests docs/design/landforms.md
git commit -m "feat: landforms on every planet type, with relief fitted to each type's range"
```

---

### Task 11: Landforms in the viewer and the generator report

**Files:**
- Create: `src/viewer/landformMap.ts`
- Modify: `src/viewer/mapView.ts`, `src/viewer/main.ts`, `src/viewer/geoRender.ts` (`describeCell`), `viewer.html`, `scripts/gen.ts`
- Test: `tests/viewer/landformMap.test.ts`

**Interfaces:**
- Consumes:
  - `landformModule`, `landformsNear`, `ORDER`;
  - the channel data layout `[width, length, ...path]` (Task 7);
  - `faultCliff.data = [nx, ny, nz, fx, fy, fz, w]` (Task 6);
  - `crater` and `glassCrater` with `data[0]` = crater radius (Task 5).
- Produces:
  - `KIND_COLORS`, `Outline`, `outline(l, size)`, `landformSummary(list)`, `landformAt(g, x, z)`.
  - `MapLayers.landforms`; `HoverInfo.landform: string | null`; `CellDescription.landform: string | null`.

- [ ] **Step 1: Write the failing tests**

Create `tests/viewer/landformMap.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { BASALT } from '../../src/geology/materials';
import { buildGeology } from '../../src/geology/model';
import type { Landform } from '../../src/landforms/types';
import { generateHeights } from '../../src/planetgen/terrain';
import { landformAt, landformSummary, outline } from '../../src/viewer/landformMap';

const rec = (id: string, x: number, z: number, radius: number, data: number[] = []): Landform =>
  ({ id: id as Landform['id'], x, z, radius, size: 10, angle: 0, seed: 1, data });

describe('landform outlines', () => {
  it('draws channels as paths, fault cliffs as lines and craters at their rim', () => {
    const c = outline(rec('canyon', 300, 300, 400, [40, 600, 0, 0, 300, 300, 600, 300]), 4000);
    expect(c.shape).toBe('path');
    expect(c.points).toEqual([0, 0, 300, 300, 600, 300]);
    expect(c.width).toBe(40);
    expect(c.name).toBe('Canyon');
    const f = outline(rec('faultCliff', 2000, 2000, 3000, [1, 0, 0, 1500, 0, 900, 10]), 4000);
    expect(f.shape).toBe('line');
    // The trace runs along z through the fault's point.
    expect(f.points[0]).toBeCloseTo(1500, 6);
    expect(f.points[2]).toBeCloseTo(1500, 6);
    expect(Math.abs(f.points[1] - f.points[3])).toBeGreaterThan(1000);
    const k = outline(rec('crater', 500, 500, 80, [50, 5]), 4000);
    expect(k.shape).toBe('circle');
    expect(k.radius).toBe(50);
  });
});

describe('landform summary', () => {
  it('counts each kind once, in application order', () => {
    const s = landformSummary([rec('crater', 0, 0, 1, [1, 0]), rec('volcano', 0, 0, 1, [0, 1, 1]), rec('crater', 5, 5, 1, [1, 0])]);
    expect(s).toEqual([
      { id: 'volcano', name: 'Volcano', kind: 'built', count: 1 },
      { id: 'crater', name: 'Crater', kind: 'cut', count: 2 },
    ]);
  });
});

describe('landformAt', () => {
  it('names the topmost landform under a point', () => {
    const base = generateHeights(1, PLANET_TYPES.moon, { size: 1024, spacing: 8 });
    const g = buildGeology(1, PLANET_TYPES.moon, base, 20);
    g.landforms = [rec('crater', 500, 500, 80, [50, 5]), rec('spires', 500, 500, 20, [BASALT, 10])];
    expect(landformAt(g, 500, 500)?.id).toBe('spires');
    expect(landformAt(g, 540, 500)?.id).toBe('crater');
    expect(landformAt(g, 900, 900)).toBeNull();
  });
});
```

- [ ] **Step 2: Run them and watch them fail**

Run: `npx vitest run tests/viewer/landformMap.test.ts`
Expected: FAIL. `src/viewer/landformMap` does not exist.

- [ ] **Step 3: Write the landform map helpers**

Create `src/viewer/landformMap.ts`:

```ts
import type { GeologyMeta } from '../geology/model';
import { ORDER, landformModule, landformsNear } from '../landforms';
import type { Landform, LandformId, LandformKind } from '../landforms/types';

export const KIND_COLORS: Record<LandformKind, string> = { built: '#ffb347', cut: '#5ec8ff', raised: '#c49bff' };

export interface Outline {
  id: LandformId;
  name: string;
  kind: LandformKind;
  color: string;
  shape: 'circle' | 'path' | 'line';
  /** Label position. */
  x: number;
  z: number;
  /** Circles only. */
  radius: number;
  /** Paths and lines: [x0, z0, x1, z1, …]. */
  points: number[];
  /** Paths only: half-width of the channel. */
  width: number;
}

const CHANNELS: readonly LandformId[] = ['canyon', 'trough', 'rille', 'lavaFlow'];

/** What to draw on the map for one landform. `size` is the planet width, used to run fault traces across it. */
export function outline(l: Landform, size: number): Outline {
  const m = landformModule(l.id);
  const o: Outline = { id: l.id, name: m.name, kind: m.kind, color: KIND_COLORS[m.kind], shape: 'circle', x: l.x, z: l.z, radius: l.radius, points: [], width: 0 };
  if (CHANNELS.includes(l.id)) {
    o.shape = 'path';
    o.points = l.data.slice(2);
    o.width = l.data[0];
    const mid = 2 * Math.floor(o.points.length / 4);
    o.x = o.points[mid];
    o.z = o.points[mid + 1];
  } else if (l.id === 'faultCliff') {
    // The trace where the fault plane meets its own reference height: through the fault point, along its strike.
    const [nx, , nz, fx, , fz] = l.data;
    const len = Math.hypot(nx, nz) || 1, dx = -nz / len, dz = nx / len;
    o.shape = 'line';
    o.points = [fx - dx * size * 1.5, fz - dz * size * 1.5, fx + dx * size * 1.5, fz + dz * size * 1.5];
    o.x = fx;
    o.z = fz;
  } else if (l.id === 'crater' || l.id === 'glassCrater') o.radius = l.data[0];
  return o;
}

export interface SummaryRow {
  id: LandformId;
  name: string;
  kind: LandformKind;
  count: number;
}

/** How many of each landform, in application order. */
export function landformSummary(list: readonly Landform[]): SummaryRow[] {
  const counts = new Map<LandformId, number>();
  for (const l of list) counts.set(l.id, (counts.get(l.id) ?? 0) + 1);
  return ORDER.filter((id) => counts.has(id)).map((id) => {
    const m = landformModule(id);
    return { id, name: m.name, kind: m.kind, count: counts.get(id)! };
  });
}

/** The landform under (x, z): the last applied one that counts the point as inside. Null if none. */
export function landformAt(g: GeologyMeta, x: number, z: number): Landform | null {
  const near = landformsNear(g, x, z);
  for (let i = near.length - 1; i >= 0; i--) if (landformModule(near[i].id).inside(near[i], x, z)) return near[i];
  return null;
}
```

`landformsNear` keeps placement order, so the last match is the one applied on top.

Run: `npx vitest run tests/viewer/landformMap.test.ts`
Expected: PASS.

- [ ] **Step 4: Add the map layer and hover name**

In `src/viewer/mapView.ts`:
- Import `landformAt` and `outline` from `./landformMap`.
- Add `landforms: boolean;` to `MapLayers`, and `landforms: false` to the `layers` default.
- Add `landform: string | null;` to `HoverInfo`. In `hover`, pass `landform: landformAt(this.planet.meta.geology, x, z)?.name ?? null`.
- In `render`, directly before the `if (this.layers.areas) {` block that draws the landing areas, add:

```ts
    if (this.layers.landforms) {
      ctx.font = `${11 * dpr}px Inter, sans-serif`;
      for (const l of p.meta.geology.landforms) {
        const o = outline(l, size);
        ctx.strokeStyle = o.color;
        ctx.lineWidth = 1.5 * dpr;
        ctx.beginPath();
        if (o.shape === 'circle') ctx.arc(sx(o.x), sy(o.z), o.radius * this.scale, 0, Math.PI * 2);
        else
          for (let i = 0; i < o.points.length; i += 2) {
            if (i === 0) ctx.moveTo(sx(o.points[i]), sy(o.points[i + 1]));
            else ctx.lineTo(sx(o.points[i]), sy(o.points[i + 1]));
          }
        if (o.shape === 'path') {
          // Translucent band as wide as the channel, then a thin centre line.
          ctx.globalAlpha = 0.3;
          ctx.lineWidth = Math.max(2 * dpr, o.width * 2 * this.scale);
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.lineWidth = 1.5 * dpr;
        }
        ctx.stroke();
        if (o.shape === 'line' || o.radius * this.scale > 14 * dpr || o.shape === 'path') {
          ctx.fillStyle = o.color;
          ctx.fillText(o.name, sx(o.x) + 4 * dpr, sy(o.z) - 4 * dpr);
        }
      }
    }
```

In `src/viewer/main.ts`:
- The readout line becomes:

```ts
      ? `x ${h.x.toFixed(0)} m · z ${h.z.toFixed(0)} m · height ${h.height.toFixed(1)} m · slope ${h.slope.toFixed(0)}°${h.landform ? ` · ${h.landform}` : ''}${h.inside ? '' : ' · outside the survey area'}`
```

- Add `['layer-landforms', 'landforms']` to the layer checkbox list.

In `viewer.html`:
- After the slope checkbox, add `<label><input type="checkbox" id="layer-landforms"> Landforms</label>`.
- After the giant option, add `<option value="ice">Ice moon</option>`.

- [ ] **Step 5: Add the inspector list and the cell card line**

In `src/viewer/main.ts`, import `KIND_COLORS` and `landformSummary` from `./landformMap`. In `renderInspector`, before `el.innerHTML = …`, add:

```ts
  const forms = landformSummary(g.landforms);
  const landforms = forms.length
    ? forms.map((f) => row(`<span class="v-dot" style="background:${KIND_COLORS[f.kind]}"></span>${esc(f.name)}`, String(f.count))).join('')
    : '<div class="v-muted">None: the surface is smooth</div>';
```

Then add a section after the Geology section:

```ts
    <div><div class="v-label" style="margin-bottom:4px">Landforms</div>${landforms}</div>
```

In `src/viewer/geoRender.ts`:
- Add `landform: string | null;` to `CellDescription`.
- In `describeCell`, import `landformAt` from `./landformMap` and add `landform: landformAt(g, x, z)?.name ?? null,` to the returned object.

In `cursorCard` in `main.ts`, after the first line, add `${d.landform ? `Under: ${esc(d.landform)}<br>` : ''}`.

If a test in `tests/viewer/geoRender.test.ts` compares a whole `describeCell` result with `toEqual`, add `landform: null` (or the right name) to its expected object.

- [ ] **Step 6: Report landforms from the generator**

In `scripts/gen.ts`:
- Change the options comment to `--type moon|storm|asteroid|giant|ice`.
- Import `landformSummary` from `../src/viewer/landformMap`.
- After the faults line, add:

```ts
  const forms = landformSummary(g.landforms);
  console.log(`  landforms: ${forms.length ? forms.map((f) => `${f.count} ${f.name.toLowerCase()}`).join(', ') : 'none'}${forms.length ? ` (heights scaled ×${g.landformScale})` : ''}`);
```

- [ ] **Step 7: Run everything**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: every test passes; type check and build are clean.

- [ ] **Step 8: Commit**

```bash
git add src/viewer viewer.html scripts/gen.ts tests/viewer
git commit -m "feat: landforms map layer, inspector list and hover names; ice moon in the viewer"
```

---

### Task 12: Generate the development planets, check in the browser, document, push

This task needs the browser and the artifact tools, so the controller does it, not a subagent.

**Files:**
- Modify: `README.md`
- Generated (not committed; `planets/` is ignored): `planets/moon-1001.planet`, `storm-1002`, `asteroid-1003`, `giant-1004`, `ice-1005`

- [ ] **Step 1: Generate the planets again**

Run the five `npm run gen` commands from Task 10 Step 5. Each must print a landform line, except the asteroid, which prints `landforms: none`.

- [ ] **Step 2: Browser check**

With the Vite dev server running (`npx vite --port 5199 --strictPort`), use Playwright (playwright-core with the installed Chrome) to open each planet at `http://localhost:5199/viewer.html?blob=<id>`. For each, take screenshots of:
- the map with the Landforms layer on;
- a section line drawn across a canyon (storm) or a volcano (giant), using the coordinates printed by the landforms layer or the inspector;
- the 3D view, opened first, then screenshotted after 3 s.

Also record the inspector's Landforms list. Collect console errors; there must be none.

- [ ] **Step 3: Show the screenshots**

Publish an artifact page with the screenshots, grouped by planet, with one line under each saying what it shows. Give the user the link. This is the user's standing rule for anything visual.

- [ ] **Step 4: README**

In `README.md`:
- Under the planet generation section, add a short "Landforms" paragraph. It should say what each type gets, how landforms tie to the underground (cliffs on faults, cones over plutons, vents over gas, spires over rare ore), and that asteroids stay smooth.
- Add the ice moon to the list of types and to the `--type` options.
- Mention the viewer's Landforms layer.

- [ ] **Step 5: Final check and push**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: all clean.

```bash
git add README.md
git commit -m "docs: landforms and the ice moon in the README"
git push origin main
```
