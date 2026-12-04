# Underground Geology (Plan 1 of 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Generate every planet's underground as a 4 m voxel volume from real geological processes, store it in blob format version 2, and inspect it in the viewer with a section view and a depth slice.

**Architecture:** A pure TypeScript geology model (`src/geology/`) builds a compact description of the planet: layers, folds, faults, intrusions, buried craters and water table. A cell evaluator turns that description into the material, ore and flags of any 4 m cell. The volume is filled column by column into tiles of run-length-encoded columns, which the blob stores compressed one tile at a time. A `VolumeReader` unpacks tiles on demand for the viewer, and later for the game.

**Tech Stack:** TypeScript (strict), Vite 6, Vitest 2, Three.js 0.171, the browser and Node `CompressionStream`.

**Spec:** `docs/design/underground-geology.md` (main design: `docs/design/space-mining-game.md`).

**Scope.** This is plan 1 of 3. Plan 2 is the shared voxel engine (chunks, fine detail, mesher, dig grid), the 3D cutaway, flying through solid rock, and test digging. Plan 3 is the milestone 1 revision. Spec sections 4.5, 6 and the 3D parts of section 8 belong to those plans. Spec section 5 step 6 surface hints (surface tinting by outcropping layer, rust stains from veins) also belong to plan 2.

## Global Constraints

- No AI attribution anywhere: no `Co-Authored-By` lines, no "generated with" text in commits, files or comments, and no tool-branded folders.
- Generation is deterministic: no `Math.random` in `src/geology/` or `src/planetgen/` (only `randomSeed()` in `src/core/random.ts` uses it). Same seed, type and generator version give identical bytes.
- `src/geology/` and `src/planetgen/` use no browser or Node APIs, so they run in the CLI, in Vitest and in a browser worker.
- Cell size 4 m; volume depth 500 m below the lowest surface point; tiles of 64 × 64 columns; 3 bytes per cell (material, ore, flags); 4 bytes per run (material, ore, flags, length 1 to 255).
- Material codes: 0 air, 1 void, 2 water, 3 brine, 4 gas, 5 ice, rock types from 16 up.
- Ore byte: top 2 bits tier (0 none, 1 common, 2 uncommon, 3 rare), low 4 bits grade 1 to 15.
- Targets: generation under 30 s per planet, blob 25 to 45 MB (stop and revisit the encoding if a planet goes over 60 MB), unpacking one tile under 30 ms.
- User-facing text is plain and short, in the style of the existing viewer.
- Tests: `npx vitest run <path>`; full suite `npm test`; types `npx tsc --noEmit`; build `npm run build`.
- Commit after every task, on `main`, with a short conventional message (`feat:`, `test:`, `docs:`, `refactor:`).

## File map

| File | Responsibility |
|---|---|
| `src/world/noise.ts` (modify) | add 3D value noise and fbm |
| `src/data/tuning.ts` (modify) | `geology` numbers; remove `ore` and `padOreClearance` |
| `src/data/planetTypes.ts` (modify) | geology ranges per planet type |
| `src/geology/materials.ts` | material codes and properties, ore byte packing, flag bits |
| `src/geology/params.ts` | geology parameter types; picking a planet's parameters from its type's ranges |
| `src/geology/stack.ts` | deposition: the layer stack, layer thickness, column boundaries |
| `src/geology/structure.ts` | folds and faults |
| `src/geology/intrusions.ts` | plutons, dikes and sills, and distance to them |
| `src/geology/craters.ts` | buried impact craters and their breccia bowls |
| `src/geology/model.ts` | `GeologyMeta` (the planet's whole geology) and the volume grid |
| `src/geology/column.ts` | evaluating one cell and filling one column |
| `src/geology/volume.ts` | run encoding, tiles, stats while building, `VolumeReader` |
| `src/geology/temperature.ts` | temperature at a point |
| `src/planetgen/generate.ts` (modify) | planet = heights + landing areas + geology + volume |
| `src/planetgen/ore.ts` (delete) | ore lumps are gone |
| `src/blob/codec.ts` (rewrite) | blob format version 2 |
| `src/blob/planetBlob.ts` (modify) | v2 blobs are not gzipped as a whole; old v1 files are rejected |
| `scripts/gen.ts` (modify) | geology summary, progress, timing |
| `scripts/genTiles.ts` (only if needed) | worker thread building a range of tiles, used if generation is over 30 s |
| `src/core/format.ts` | tonnes and volume formatting for the CLI and the viewer |
| `src/viewer/geoRender.ts` | pure renderers: ore overview, bedrock map, section, depth slice, drill log, ore cells, cell description |
| `src/viewer/mapView.ts` (rewrite) | map with geology overlays, depth-slice base, section line tool |
| `src/viewer/table.ts` (rewrite) | landing areas and resources tables |
| `src/viewer/model.ts` (modify) | selection of an area or a point; generic aim helper |
| `src/viewer/view3d.ts` (modify) | ore cells instead of lumps |
| `src/viewer/main.ts` (rewrite) | viewer wiring: loading, tabs, section, depth slice, inspector |
| `src/viewer/genWorker.ts` | generates a planet off the main thread for "Generate new" |
| `viewer.html`, `src/viewer/viewer.css` (modify) | tabs, section panel, depth bar, cursor card |

---

### Task 1: 3D noise, geology tuning and materials

**Files:**
- Modify: `src/world/noise.ts`
- Modify: `src/data/tuning.ts`
- Create: `src/geology/materials.ts`
- Test: `tests/world/noise.test.ts` (add), `tests/geology/materials.test.ts`

**Interfaces:**
- Produces: `valueNoise3(x, y, z, seed): number` and `fbm3(x, y, z, seed, octaves = 3): number`, both in [0, 1].
- Produces: `TUNING.geology` with the fields below.
- Produces from `materials.ts`: constants `AIR VOID WATER BRINE GAS ICE REGOLITH SALT SILTSTONE SANDSTONE SHALE LIMESTONE BRECCIA BASALT ALTERED GRANITE INTRUSION IRON_NICKEL ICY_ROCK CARBONACEOUS`, `interface MaterialDef`, `MATERIALS: Record<number, MaterialDef>`, `material(id): MaterialDef`, `FLAG_FRACTURED FLAG_PRESSURE FLAG_ALTERED FLAG_WEATHERED`, `packOre(tier, grade): number`, `oreTier(byte): 0|1|2|3`, `oreGrade(byte): number`, `type OreTier = 1 | 2 | 3`.

- [ ] **Step 1: Write the failing tests**

Append to `tests/world/noise.test.ts` (keep the existing tests, and add `valueNoise3, fbm3` to its import from `'../../src/world/noise'`):

```ts
describe('valueNoise3', () => {
  it('stays in [0, 1] and repeats for the same input', () => {
    for (let i = 0; i < 500; i++) {
      const x = i * 0.37, y = i * 0.11 - 7, z = i * 0.73 + 3;
      const v = valueNoise3(x, y, z, 5);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      expect(valueNoise3(x, y, z, 5)).toBe(v);
    }
  });
  it('is continuous and depends on every axis and the seed', () => {
    const a = valueNoise3(1.3, 2.7, 4.1, 9);
    expect(Math.abs(valueNoise3(1.3001, 2.7, 4.1, 9) - a)).toBeLessThan(0.01);
    expect(valueNoise3(1.3, 2.7, 9.6, 9)).not.toBe(a);
    expect(valueNoise3(1.3, 2.7, 4.1, 10)).not.toBe(a);
  });
});

describe('fbm3', () => {
  it('stays in [0, 1]', () => {
    for (let i = 0; i < 200; i++) {
      const v = fbm3(i * 0.5, i * 0.25, -i * 0.3, 2, 4);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
});
```

Create `tests/geology/materials.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { AIR, GAS, GRANITE, LIMESTONE, MATERIALS, SANDSTONE, SHALE, material, oreGrade, oreTier, packOre } from '../../src/geology/materials';

describe('materials', () => {
  it('describes every code and rejects unknown ones', () => {
    expect(material(GRANITE).hardness).toBe(4);
    expect(material(AIR).solid).toBe(false);
    expect(material(GAS).fluid).toBe(true);
    expect(material(SANDSTONE).porous).toBe(true);
    expect(material(SHALE).cap).toBe(true);
    expect(material(LIMESTONE).soluble).toBe(true);
    expect(() => material(250)).toThrow('Unknown material: 250');
    for (const [id, m] of Object.entries(MATERIALS)) expect(m.id).toBe(Number(id));
  });
  it('packs ore tier and grade into one byte', () => {
    expect(packOre(0, 9)).toBe(0);
    const b = packOre(3, 11);
    expect(oreTier(b)).toBe(3);
    expect(oreGrade(b)).toBe(11);
    expect(oreGrade(packOre(2, 40))).toBe(15);
    expect(oreGrade(packOre(1, 0.2))).toBe(1);
    expect(b).toBeLessThan(256);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run tests/world/noise.test.ts tests/geology/materials.test.ts`
Expected: FAIL. `valueNoise3` is not exported and `src/geology/materials` does not exist.

- [ ] **Step 3: Add 3D noise**

Append to `src/world/noise.ts`:

```ts
/** 3D value noise in [0, 1]. The z lattice coordinate is folded into the hash seed. */
export function valueNoise3(x: number, y: number, z: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = smooth(x - xi), yf = smooth(y - yi), zf = smooth(z - zi);
  const layer = (zl: number) => {
    const s = (seed + Math.imul(zl, 1013904223)) | 0;
    const a = hash3(xi, yi, s), b = hash3(xi + 1, yi, s), c = hash3(xi, yi + 1, s), d = hash3(xi + 1, yi + 1, s);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
  const lo = layer(zi), hi = layer(zi + 1);
  return lo + (hi - lo) * zf;
}

/** Fractal 3D value noise in [0, 1]. */
export function fbm3(x: number, y: number, z: number, seed: number, octaves = 3): number {
  let sum = 0, amp = 0.5, norm = 0, freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise3(x * freq, y * freq, z * freq, seed + i) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}
```

- [ ] **Step 4: Add the geology tuning**

In `src/data/tuning.ts`, add this block after `planet: {…},`:

```ts
  geology: {
    cell: 4,                // m, size of one voxel cell
    depth: 500,             // m below the lowest surface point
    tile: 64,               // columns per tile side
    weathered: 6,           // m below the surface marked weathered
    faultDamage: 8,         // m either side of a fault marked fractured
    veinHalfWidth: 2.5,     // m, half width of the vein zone along a fault
    aureole: 12,            // m around an intrusion marked altered
    skarn: 12,              // m from an intrusion where altered limestone holds rare ore
    gasColumn: 8,           // m of gas under a cap rock
    gasFaultClearance: 16,  // m, no gas this close to a fault (gas escapes along faults)
    gasIntrusionClearance: 40, // m, no gas this close to an intrusion
    highPressureDepth: 150, // m, fluids deeper than this are under high pressure
    brineDepth: 200,        // m, water deeper than this is brine
    tonnesPerGrade: 11.5,   // t of ore per grade point in one 4 m cell
    maxTiles: 32,           // decoded tiles kept in memory by default
  },
```

- [ ] **Step 5: Write the materials module**

Create `src/geology/materials.ts`:

```ts
/** Material codes stored in the first byte of every cell. */
export const AIR = 0, VOID = 1, WATER = 2, BRINE = 3, GAS = 4, ICE = 5;
export const REGOLITH = 16, SALT = 17, SILTSTONE = 18, SANDSTONE = 19, SHALE = 20, LIMESTONE = 21, BRECCIA = 22;
export const BASALT = 23, ALTERED = 24, GRANITE = 25, INTRUSION = 26, IRON_NICKEL = 27, ICY_ROCK = 28, CARBONACEOUS = 29;

export interface MaterialDef {
  id: number;
  key: string;
  name: string;
  color: number;
  /** Tool tier needed to cut it; 0 for air, voids and fluids. */
  hardness: 0 | 1 | 2 | 3 | 4 | 5;
  solid: boolean;
  fluid: boolean;
  /** Holds gas and water in its pores. */
  porous: boolean;
  /** Dissolves into karst caves. */
  soluble: boolean;
  /** Gas and water cannot pass through it. */
  cap: boolean;
}

type Props = Partial<Pick<MaterialDef, 'solid' | 'fluid' | 'porous' | 'soluble' | 'cap'>>;
const def = (id: number, key: string, name: string, color: number, hardness: MaterialDef['hardness'], p: Props = {}): MaterialDef => ({
  id, key, name, color, hardness, solid: p.solid ?? hardness > 0, fluid: p.fluid ?? false,
  porous: p.porous ?? false, soluble: p.soluble ?? false, cap: p.cap ?? false,
});

export const MATERIALS: Record<number, MaterialDef> = Object.fromEntries(
  [
    def(AIR, 'air', 'Air', 0x000000, 0),
    def(VOID, 'void', 'Open cave', 0x05070d, 0),
    def(WATER, 'water', 'Water', 0x3d7be0, 0, { fluid: true }),
    def(BRINE, 'brine', 'Brine', 0x2f9a8a, 0, { fluid: true }),
    def(GAS, 'gas', 'Gas pocket', 0x8fdcff, 0, { fluid: true }),
    def(ICE, 'ice', 'Ice', 0xd8f0ff, 1),
    def(REGOLITH, 'regolith', 'Regolith', 0x9a948a, 1),
    def(SALT, 'salt', 'Salt', 0xe8e2e0, 1, { soluble: true, cap: true }),
    def(SILTSTONE, 'siltstone', 'Siltstone', 0xb89b72, 1),
    def(SANDSTONE, 'sandstone', 'Sandstone', 0xd2a65e, 2, { porous: true }),
    def(SHALE, 'shale', 'Shale', 0x5d6270, 2, { cap: true }),
    def(LIMESTONE, 'limestone', 'Limestone', 0xc9c3ae, 2, { soluble: true }),
    def(BRECCIA, 'breccia', 'Impact breccia', 0x7d7468, 2),
    def(BASALT, 'basalt', 'Basalt', 0x3d4350, 3),
    def(ALTERED, 'altered', 'Altered rock', 0x8a6f8f, 3),
    def(GRANITE, 'granite', 'Granite', 0x9c7b72, 4),
    def(INTRUSION, 'intrusion', 'Intrusion rock', 0xb2475d, 4),
    def(IRON_NICKEL, 'ironnickel', 'Iron-nickel', 0x8c8f94, 5),
    def(ICY_ROCK, 'icyrock', 'Icy rock', 0x9fb8c8, 2),
    def(CARBONACEOUS, 'carbonaceous', 'Carbon-rich rock', 0x2f2a28, 2),
  ].map((m) => [m.id, m]),
);

export function material(id: number): MaterialDef {
  const m = MATERIALS[id];
  if (!m) throw new Error(`Unknown material: ${id}`);
  return m;
}

/** Bits of the third cell byte. */
export const FLAG_FRACTURED = 1, FLAG_PRESSURE = 2, FLAG_ALTERED = 4, FLAG_WEATHERED = 8;

export type OreTier = 1 | 2 | 3;

/** Ore byte: top 2 bits tier (0 none, 1 common, 2 uncommon, 3 rare), low 4 bits grade 1 to 15. */
export function packOre(tier: 0 | OreTier, grade: number): number {
  if (tier === 0) return 0;
  return (tier << 6) | Math.max(1, Math.min(15, Math.round(grade)));
}
export const oreTier = (b: number) => (b >> 6) as 0 | OreTier;
export const oreGrade = (b: number) => b & 15;
```

- [ ] **Step 6: Run the tests**

Run: `npx vitest run tests/world/noise.test.ts tests/geology/materials.test.ts`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/world/noise.ts src/data/tuning.ts src/geology/materials.ts tests/world/noise.test.ts tests/geology/materials.test.ts
git commit -m "feat: add 3D noise, geology tuning and rock materials"
```

---

### Task 2: Planet geology parameters

**Files:**
- Create: `src/geology/params.ts`
- Modify: `src/data/planetTypes.ts`
- Test: `tests/geology/params.test.ts`, `tests/data/data.test.ts` (add)

**Interfaces:**
- Produces: `type Composition = 'rocky' | 'iron' | 'icy' | 'carbon'`, `type WaterHistory = 'none' | 'ancient' | 'frozen'`, `interface GeologyRanges`, `interface GeologyParams`, `geologyParams(seed: number, type: PlanetType): GeologyParams`.
- Produces: `PlanetType.geology: GeologyRanges`.

- [ ] **Step 1: Write the failing tests**

Create `tests/geology/params.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { PLANET_TYPES, PLANET_TYPE_IDS } from '../../src/data/planetTypes';
import { geologyParams } from '../../src/geology/params';

describe('geologyParams', () => {
  it('picks every value inside its type range, the same way every time', () => {
    for (const id of PLANET_TYPE_IDS) {
      const g = PLANET_TYPES[id].geology;
      for (let seed = 1; seed < 40; seed++) {
        const p = geologyParams(seed, PLANET_TYPES[id]);
        expect(p).toEqual(geologyParams(seed, PLANET_TYPES[id]));
        expect(p.composition).toBe(g.composition);
        expect(g.water).toContain(p.water);
        for (const k of ['age', 'tectonics', 'volcanism', 'impacts', 'heatGradient', 'surfaceTemp'] as const) {
          expect(p[k]).toBeGreaterThanOrEqual(g[k][0]);
          expect(p[k]).toBeLessThanOrEqual(g[k][1]);
        }
      }
    }
  });
  it('varies between seeds', () => {
    const a = geologyParams(1, PLANET_TYPES.giant), b = geologyParams(2, PLANET_TYPES.giant);
    expect(a.volcanism).not.toBe(b.volcanism);
  });
});
```

Add to `tests/data/data.test.ts` (inside the file, as a new `describe`; add `PLANET_TYPES, PLANET_TYPE_IDS` to its imports from `'../../src/data/planetTypes'` if not already imported):

```ts
describe('planet type geology', () => {
  it('has sensible ranges for every type', () => {
    for (const id of PLANET_TYPE_IDS) {
      const g = PLANET_TYPES[id].geology;
      expect(g.water.length).toBeGreaterThan(0);
      for (const k of ['age', 'tectonics', 'volcanism', 'impacts', 'heatGradient', 'surfaceTemp'] as const) expect(g[k][0]).toBeLessThanOrEqual(g[k][1]);
      for (const k of ['tectonics', 'volcanism', 'impacts'] as const) {
        expect(g[k][0]).toBeGreaterThanOrEqual(0);
        expect(g[k][1]).toBeLessThanOrEqual(1);
      }
    }
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run tests/geology/params.test.ts tests/data/data.test.ts`
Expected: FAIL. `src/geology/params` does not exist and `geology` is missing from planet types.

- [ ] **Step 3: Write the parameters module**

Create `src/geology/params.ts`:

```ts
import { mulberry32 } from '../core/random';
import type { PlanetType } from '../data/planetTypes';

export type Composition = 'rocky' | 'iron' | 'icy' | 'carbon';
export type WaterHistory = 'none' | 'ancient' | 'frozen';

/** Ranges a planet type allows; each planet's seed picks a value inside each. */
export interface GeologyRanges {
  composition: Composition;
  age: [number, number];          // billion years
  tectonics: [number, number];    // 0 to 1
  volcanism: [number, number];    // 0 to 1
  water: WaterHistory[];
  impacts: [number, number];      // 0 to 1
  heatGradient: [number, number]; // °C per 100 m
  surfaceTemp: [number, number];  // °C
}

export interface GeologyParams {
  composition: Composition;
  age: number;
  tectonics: number;
  volcanism: number;
  water: WaterHistory;
  impacts: number;
  heatGradient: number;
  surfaceTemp: number;
}

const r3 = (v: number) => Math.round(v * 1000) / 1000;

export function geologyParams(seed: number, type: PlanetType): GeologyParams {
  const g = type.geology;
  const r = mulberry32((seed ^ 0x9e3779b9) >>> 0);
  const pick = ([a, b]: [number, number]) => r3(a + (b - a) * r());
  return {
    composition: g.composition,
    age: pick(g.age),
    tectonics: pick(g.tectonics),
    volcanism: pick(g.volcanism),
    water: g.water[Math.floor(r() * g.water.length)],
    impacts: pick(g.impacts),
    heatGradient: pick(g.heatGradient),
    surfaceTemp: pick(g.surfaceTemp),
  };
}
```

- [ ] **Step 4: Add the ranges to the planet types**

In `src/data/planetTypes.ts`, add `import type { GeologyRanges } from '../geology/params';` at the top, add the field `geology: GeologyRanges;` to `interface PlanetType` (after `resources`), and add a `geology` entry to each type, after its `resources` line:

```ts
    // moon
    geology: { composition: 'rocky', age: [3.5, 4.5], tectonics: [0, 0.1], volcanism: [0, 0.2], water: ['none'], impacts: [0.7, 1], heatGradient: [1, 2], surfaceTemp: [-40, -10] },
```

```ts
    // storm
    geology: { composition: 'rocky', age: [2, 4], tectonics: [0.3, 0.6], volcanism: [0.1, 0.4], water: ['ancient'], impacts: [0.1, 0.3], heatGradient: [2.5, 4], surfaceTemp: [10, 30] },
```

```ts
    // asteroid
    geology: { composition: 'iron', age: [4, 4.6], tectonics: [0, 0], volcanism: [0, 0], water: ['none'], impacts: [0.8, 1], heatGradient: [0.5, 1], surfaceTemp: [-80, -50] },
```

```ts
    // giant
    geology: { composition: 'rocky', age: [1, 3], tectonics: [0.6, 1], volcanism: [0.5, 1], water: ['none', 'ancient'], impacts: [0.1, 0.3], heatGradient: [4, 7], surfaceTemp: [30, 60] },
```

(The `// moon` and similar comments are only labels for this plan; don't copy them.)

- [ ] **Step 5: Run the tests**

Run: `npx vitest run tests/geology/params.test.ts tests/data/data.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/geology/params.ts src/data/planetTypes.ts tests/geology/params.test.ts tests/data/data.test.ts
git commit -m "feat: give planet types geology parameter ranges"
```

---

### Task 3: Layers, folds and faults

**Files:**
- Create: `src/geology/stack.ts`, `src/geology/structure.ts`
- Test: `tests/geology/stack.test.ts`, `tests/geology/structure.test.ts`

**Interfaces:**
- Consumes: `GeologyParams` (Task 2), materials (Task 1), `fbm2` and `mulberry32`.
- Produces from `stack.ts`: `interface Layer { material: number; thickness: number; seed: number }`, `basementFor(p): number`, `buildStack(p, seed): Layer[]` (youngest first), `thicknessAt(layer, x, z): number`, `columnBoundaries(stack, datum, x, z, out: Float64Array): void` (out[i] = restored height of the bottom of layer i), `layerAt(bounds, count, yr): number` (−1 means basement).
- Produces from `structure.ts`: `interface Fault { x; z; refY; strike; dip; throw; nx; ny; nz }`, `makeFaults(p, seed, size, refY): Fault[]`, `faultSide(f, x, y, z): number`, `foldAt(p, seed, x, z): number`, `domeLevel(p): number`, `restoredY(faults, fold, x, y, z): number`, `interface FaultHit { dist: number; index: number }`, `nearestFault(faults, x, y, z, out: FaultHit): FaultHit`.

Restored height: the height a point had before folding and faulting, which decides its layer. Folding lifts rock by `fold`, so restored = y − fold. A normal fault drops the hanging wall (the side above the dipping plane) by `throw`, so a hanging-wall point gets restored = y + throw.

- [ ] **Step 1: Write the failing tests**

Create `tests/geology/stack.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { BASALT, BRECCIA, GRANITE, IRON_NICKEL, LIMESTONE, SALT, SANDSTONE, SHALE, SILTSTONE } from '../../src/geology/materials';
import { geologyParams } from '../../src/geology/params';
import { basementFor, buildStack, columnBoundaries, layerAt, thicknessAt } from '../../src/geology/stack';

const SEDIMENTS = [SALT, SILTSTONE, SANDSTONE, SHALE, LIMESTONE];

describe('buildStack', () => {
  it('lays down sedimentary rock only where there was water, with shale directly over sandstone', () => {
    const storm = buildStack(geologyParams(3, PLANET_TYPES.storm), 3);
    expect(storm.some((l, i) => l.material === SHALE && storm[i + 1]?.material === SANDSTONE)).toBe(true);
    const moon = buildStack(geologyParams(3, PLANET_TYPES.moon), 3);
    expect(moon.some((l) => SEDIMENTS.includes(l.material))).toBe(false);
    expect(moon.every((l) => l.material === BRECCIA || l.material === BASALT)).toBe(true);
    expect(buildStack(geologyParams(3, PLANET_TYPES.storm), 3)).toEqual(storm);
  });
  it('picks the basement from the composition', () => {
    expect(basementFor(geologyParams(1, PLANET_TYPES.moon))).toBe(GRANITE);
    expect(basementFor(geologyParams(1, PLANET_TYPES.asteroid))).toBe(IRON_NICKEL);
  });
});

describe('layer thickness and boundaries', () => {
  const stack = buildStack(geologyParams(8, PLANET_TYPES.storm), 8);
  it('varies thickness between 0 and 1.8 times nominal', () => {
    for (let i = 0; i < 300; i++) {
      const t = thicknessAt(stack[i % stack.length], i * 37, i * 53);
      expect(t).toBeGreaterThanOrEqual(0);
      expect(t).toBeLessThanOrEqual(stack[i % stack.length].thickness * 1.8 + 1e-9);
    }
  });
  it('gives boundaries going down from the datum', () => {
    const b = new Float64Array(stack.length);
    columnBoundaries(stack, 100, 1234, 567, b);
    expect(b[0]).toBeLessThanOrEqual(100);
    for (let i = 1; i < b.length; i++) expect(b[i]).toBeLessThanOrEqual(b[i - 1]);
    expect(layerAt(b, stack.length, 101)).toBe(0);
    expect(layerAt(b, stack.length, b[b.length - 1] - 1)).toBe(-1);
    const mid = (b[1] + b[2]) / 2;
    if (b[1] > b[2]) expect(layerAt(b, stack.length, mid)).toBe(2);
  });
});
```

Create `tests/geology/structure.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { geologyParams, type GeologyParams } from '../../src/geology/params';
import { faultSide, foldAt, makeFaults, nearestFault, restoredY, type Fault } from '../../src/geology/structure';

const flat: GeologyParams = { ...geologyParams(1, PLANET_TYPES.asteroid), tectonics: 0 };

describe('folds', () => {
  it('are flat without tectonics and bounded with it', () => {
    expect(foldAt(flat, 1, 500, 700)).toBe(0);
    const p = { ...flat, tectonics: 1 };
    for (let i = 0; i < 200; i++) expect(Math.abs(foldAt(p, 1, i * 41, i * 17))).toBeLessThanOrEqual(90);
  });
});

describe('faults', () => {
  it('grow in number with tectonics, always at least one', () => {
    expect(makeFaults(flat, 4, 4000, -100).length).toBe(1);
    expect(makeFaults({ ...flat, tectonics: 1 }, 4, 4000, -100).length).toBe(6);
    const f = makeFaults({ ...flat, tectonics: 1 }, 4, 4000, -100)[0];
    expect(Math.hypot(f.nx, f.ny, f.nz)).toBeCloseTo(1, 9);
    expect(f.ny).toBeGreaterThan(0);
  });
  it('drop the hanging wall by the throw', () => {
    const f: Fault = { x: 0, z: 0, refY: 0, strike: 0, dip: Math.PI / 3, throw: 20, nx: Math.sin(Math.PI / 3), ny: Math.cos(Math.PI / 3), nz: 0 };
    expect(faultSide(f, 10, 0, 0)).toBeGreaterThan(0);
    expect(restoredY([f], 0, 10, 0, 0)).toBe(20);
    expect(restoredY([f], 0, -10, 0, 0)).toBe(0);
    expect(restoredY([f], 5, -10, 0, 0)).toBe(-5);
    const hit = nearestFault([f], 10, 0, 0, { dist: 0, index: -1 });
    expect(hit.index).toBe(0);
    expect(hit.dist).toBeCloseTo(Math.abs(faultSide(f, 10, 0, 0)), 9);
    expect(nearestFault([], 1, 2, 3, { dist: 0, index: 7 })).toEqual({ dist: Infinity, index: -1 });
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run tests/geology/stack.test.ts tests/geology/structure.test.ts`
Expected: FAIL (modules do not exist).

- [ ] **Step 3: Write the stack module**

Create `src/geology/stack.ts`:

```ts
import { mulberry32 } from '../core/random';
import { fbm2 } from '../world/noise';
import {
  BASALT, BRECCIA, CARBONACEOUS, GRANITE, ICY_ROCK, IRON_NICKEL, LIMESTONE, SALT, SANDSTONE, SHALE, SILTSTONE,
} from './materials';
import type { GeologyParams } from './params';

export interface Layer {
  material: number;
  /** Nominal thickness in metres; the real thickness varies from place to place. */
  thickness: number;
  seed: number;
}

export function basementFor(p: GeologyParams): number {
  switch (p.composition) {
    case 'iron': return IRON_NICKEL;
    case 'icy': return ICY_ROCK;
    case 'carbon': return CARBONACEOUS;
    default: return GRANITE;
  }
}

/**
 * Deposition: layers from the youngest (top) to the oldest (bottom), resting on the basement.
 * With water, repeated cycles of salt, siltstone, shale, sandstone and limestone, with basalt flows on volcanic worlds.
 * Without water, impact ejecta (breccia) interleaved with basalt flows.
 */
export function buildStack(p: GeologyParams, seed: number): Layer[] {
  const r = mulberry32((seed ^ 0x51ed270b) >>> 0);
  const layers: Layer[] = [];
  const add = (material: number, thickness: number) => layers.push({ material, thickness, seed: seed + 1000 + layers.length * 17 });
  if (p.water !== 'none') {
    const cycles = 2 + Math.round(p.age);
    for (let c = 0; c < cycles; c++) {
      if (r() < 0.35) add(SALT, 6 + r() * 10);
      add(SILTSTONE, 8 + r() * 14);
      add(SHALE, 10 + r() * 20);
      add(SANDSTONE, 12 + r() * 25);
      add(LIMESTONE, 15 + r() * 30);
      if (r() < p.volcanism) add(BASALT, 8 + r() * 20);
    }
  } else {
    const flows = Math.round(p.volcanism * 6);
    const ejecta = 1 + Math.round(p.impacts * 3);
    for (let i = 0; i < Math.max(flows, ejecta); i++) {
      if (i < ejecta) add(BRECCIA, 6 + r() * 18);
      if (i < flows) add(BASALT, 10 + r() * 25);
    }
  }
  return layers;
}

/** Real thickness at (x, z): nominal thickness varied smoothly, down to 0 where the layer was eroded away. */
export function thicknessAt(l: Layer, x: number, z: number): number {
  const f = 1 + (fbm2(x / 700, z / 700, l.seed, 3) - 0.5) * 3.2;
  return l.thickness * Math.max(0, Math.min(1.8, f));
}

/** out[i] = restored height of the bottom of layer i, stacking down from the datum. */
export function columnBoundaries(stack: Layer[], datum: number, x: number, z: number, out: Float64Array): void {
  let y = datum;
  for (let i = 0; i < stack.length; i++) {
    y -= thicknessAt(stack[i], x, z);
    out[i] = y;
  }
}

/** Index of the layer holding restored height yr, or −1 for the basement below every layer. */
export function layerAt(bounds: ArrayLike<number>, count: number, yr: number): number {
  for (let i = 0; i < count; i++) if (yr > bounds[i]) return i;
  return -1;
}
```

- [ ] **Step 4: Write the structure module**

Create `src/geology/structure.ts`:

```ts
import { mulberry32 } from '../core/random';
import { fbm2 } from '../world/noise';
import type { GeologyParams } from './params';

const FOLD_AMP = 90;    // m of uplift at full tectonic activity
const FOLD_SCALE = 900; // m between fold crests

/** A planar normal fault. The normal points up into the hanging wall, which dropped by `throw`. */
export interface Fault {
  x: number;
  z: number;
  refY: number;
  strike: number;
  dip: number;
  throw: number;
  nx: number;
  ny: number;
  nz: number;
}

export interface FaultHit {
  dist: number;
  index: number;
}

export function makeFaults(p: GeologyParams, seed: number, size: number, refY: number): Fault[] {
  const r = mulberry32((seed ^ 0x2545f491) >>> 0);
  const count = 1 + Math.round(p.tectonics * 5);
  const faults: Fault[] = [];
  for (let i = 0; i < count; i++) {
    const strike = r() * Math.PI;
    const dip = ((60 + r() * 25) * Math.PI) / 180;
    faults.push({
      x: r() * size,
      z: r() * size,
      refY,
      strike,
      dip,
      throw: 6 + r() * 50 * Math.max(0.2, p.tectonics),
      nx: Math.sin(dip) * Math.cos(strike),
      ny: Math.cos(dip),
      nz: Math.sin(dip) * Math.sin(strike),
    });
  }
  return faults;
}

/** Signed distance to the fault plane; positive in the hanging wall. */
export function faultSide(f: Fault, x: number, y: number, z: number): number {
  return f.nx * (x - f.x) + f.ny * (y - f.refY) + f.nz * (z - f.z);
}

/** Uplift from folding at (x, z): domes are positive, troughs negative. */
export function foldAt(p: GeologyParams, seed: number, x: number, z: number): number {
  if (p.tectonics === 0) return 0;
  return p.tectonics * FOLD_AMP * (fbm2(x / FOLD_SCALE, z / FOLD_SCALE, seed + 301, 3) - 0.5) * 2;
}

/** Fold uplift above which a place counts as a dome crest, where gas gathers. */
export function domeLevel(p: GeologyParams): number {
  return p.tectonics * FOLD_AMP * 0.1;
}

/** Height before folding and faulting, which decides the layer a point is in. */
export function restoredY(faults: Fault[], fold: number, x: number, y: number, z: number): number {
  let yr = y - fold;
  for (const f of faults) if (faultSide(f, x, y, z) > 0) yr += f.throw;
  return yr;
}

export function nearestFault(faults: Fault[], x: number, y: number, z: number, out: FaultHit): FaultHit {
  out.dist = Infinity;
  out.index = -1;
  for (let i = 0; i < faults.length; i++) {
    const d = Math.abs(faultSide(faults[i], x, y, z));
    if (d < out.dist) {
      out.dist = d;
      out.index = i;
    }
  }
  return out;
}
```

- [ ] **Step 5: Run the tests**

Run: `npx vitest run tests/geology/stack.test.ts tests/geology/structure.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/geology/stack.ts src/geology/structure.ts tests/geology/stack.test.ts tests/geology/structure.test.ts
git commit -m "feat: deposit rock layers and deform them with folds and faults"
```

---

### Task 4: Intrusions and buried craters

**Files:**
- Create: `src/geology/intrusions.ts`, `src/geology/craters.ts`
- Test: `tests/geology/intrusions.test.ts`

**Interfaces:**
- Consumes: `GeologyParams`, `valueNoise3`, `mulberry32`.
- Produces from `intrusions.ts`: `interface Pluton { kind: 'pluton'; x; y; z; rx; ry; rz; mafic: boolean; seed }`, `interface Dike { kind: 'dike'; x; z; angle; half; length; top; bottom; seed }`, `interface Sill { kind: 'sill'; x; z; radius; layer: number; half; seed }`, `type Intrusion = Pluton | Dike | Sill`, `interface IntrusionHit { inside: number; nearest: number; dist: number }`, `newIntrusionHit(): IntrusionHit`, `makeIntrusions(p, seed, size, stackLength, surfaceMin, surfaceMax, bottomY): Intrusion[]`, `intrusionAt(list, x, y, z, yr, bounds, out): IntrusionHit` (dist is 0 inside and the distance in metres to the nearest intrusion outside; `inside` and `nearest` are indices or −1).
- Produces from `craters.ts`: `interface Crater { x; z; radius }`, `makeCraters(p, seed, size): Crater[]`, `bowlDepth(craters, x, z): number` (depth of breccia below the surface, 0 outside every crater).

A sill follows a layer boundary, so it is tested in restored height (`yr`) against `bounds[layer]`. That makes it fold and fault along with the layers around it.

- [ ] **Step 1: Write the failing test**

Create `tests/geology/intrusions.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { bowlDepth, makeCraters } from '../../src/geology/craters';
import { intrusionAt, makeIntrusions, newIntrusionHit, type Dike, type Pluton, type Sill } from '../../src/geology/intrusions';
import { geologyParams } from '../../src/geology/params';

const pluton: Pluton = { kind: 'pluton', x: 0, y: -200, z: 0, rx: 100, ry: 80, rz: 100, mafic: true, seed: 3 };
const dike: Dike = { kind: 'dike', x: 500, z: 0, angle: 0, half: 3, length: 200, top: 0, bottom: -400, seed: 4 };
const sill: Sill = { kind: 'sill', x: -500, z: 0, radius: 100, layer: 0, half: 5, seed: 5 };
const bounds = new Float64Array([-50]);

describe('intrusionAt', () => {
  it('finds the inside of a pluton and the distance outside it', () => {
    const h = intrusionAt([pluton], 0, -200, 0, -200, bounds, newIntrusionHit());
    expect(h.inside).toBe(0);
    expect(h.dist).toBe(0);
    const far = intrusionAt([pluton], 0, -200, 300, -200, bounds, newIntrusionHit());
    expect(far.inside).toBe(-1);
    expect(far.nearest).toBe(0);
    expect(far.dist).toBeGreaterThan(150);
    expect(far.dist).toBeLessThan(250);
  });
  it('treats a dike as a vertical sheet with limited length and height', () => {
    expect(intrusionAt([dike], 600, -100, 2, -100, bounds, newIntrusionHit()).inside).toBe(0);
    expect(intrusionAt([dike], 600, -100, 10, -100, bounds, newIntrusionHit()).dist).toBeCloseTo(7, 6);
    expect(intrusionAt([dike], 600, 20, 0, 20, bounds, newIntrusionHit()).inside).toBe(-1);
    expect(intrusionAt([dike], 900, -100, 0, -100, bounds, newIntrusionHit()).dist).toBe(Infinity);
  });
  it('places a sill on a layer boundary, in restored height', () => {
    expect(intrusionAt([sill], -500, 999, 0, -52, bounds, newIntrusionHit()).inside).toBe(0);
    expect(intrusionAt([sill], -500, 999, 0, -70, bounds, newIntrusionHit()).dist).toBeCloseTo(15, 6);
    expect(intrusionAt([sill], -800, 999, 0, -50, bounds, newIntrusionHit()).dist).toBe(Infinity);
  });
});

describe('makeIntrusions', () => {
  it('makes none without volcanism and at least one pluton with it', () => {
    expect(makeIntrusions(geologyParams(2, PLANET_TYPES.asteroid), 2, 4000, 3, -50, 50, -600)).toEqual([]);
    const giant = makeIntrusions(geologyParams(2, PLANET_TYPES.giant), 2, 4000, 8, -50, 50, -600);
    expect(giant.some((i) => i.kind === 'pluton')).toBe(true);
    for (const i of giant) if (i.kind === 'sill') expect(i.layer).toBeLessThan(7);
  });
});

describe('craters', () => {
  it('appear with impacts and hold a breccia bowl deepest at the centre', () => {
    const p = geologyParams(5, PLANET_TYPES.moon);
    const cs = makeCraters(p, 5, 4000);
    expect(cs.length).toBeGreaterThan(0);
    const c = cs[0];
    expect(bowlDepth([c], c.x, c.z)).toBeCloseTo(c.radius * 0.35, 6);
    expect(bowlDepth([c], c.x + c.radius * 1.01, c.z)).toBe(0);
    expect(makeCraters({ ...p, impacts: 0 }, 5, 4000)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/geology/intrusions.test.ts`
Expected: FAIL (modules do not exist).

- [ ] **Step 3: Write the intrusions module**

Create `src/geology/intrusions.ts`:

```ts
import { mulberry32 } from '../core/random';
import { valueNoise3 } from '../world/noise';
import type { GeologyParams } from './params';

/** A large rounded magma body. Mafic ones (rich in iron and magnesium) hold dense metal ore near their base. */
export interface Pluton { kind: 'pluton'; x: number; y: number; z: number; rx: number; ry: number; rz: number; mafic: boolean; seed: number }
/** A vertical sheet of magma cutting up through the layers. */
export interface Dike { kind: 'dike'; x: number; z: number; angle: number; half: number; length: number; top: number; bottom: number; seed: number }
/** A horizontal sheet of magma along the bottom of layer `layer`. */
export interface Sill { kind: 'sill'; x: number; z: number; radius: number; layer: number; half: number; seed: number }
export type Intrusion = Pluton | Dike | Sill;

export interface IntrusionHit {
  /** Index of the intrusion containing the point, or −1. */
  inside: number;
  /** Index of the nearest intrusion, or −1. */
  nearest: number;
  /** Metres to the nearest intrusion surface; 0 inside, Infinity when none is near. */
  dist: number;
}

export const newIntrusionHit = (): IntrusionHit => ({ inside: -1, nearest: -1, dist: Infinity });

export function makeIntrusions(
  p: GeologyParams, seed: number, size: number, stackLength: number, surfaceMin: number, surfaceMax: number, bottomY: number,
): Intrusion[] {
  const r = mulberry32((seed ^ 0x7f4a7c15) >>> 0);
  const list: Intrusion[] = [];
  const plutons = p.volcanism > 0.05 ? Math.max(1, Math.round(p.volcanism * 3)) : 0;
  for (let i = 0; i < plutons; i++) {
    const rx = Math.min(size * 0.25, 60 + r() * 160), rz = Math.min(size * 0.25, 60 + r() * 160), ry = 80 + r() * 120;
    const top = surfaceMin - (40 + r() * 200);
    list.push({ kind: 'pluton', x: size * (0.15 + 0.7 * r()), y: top - ry, z: size * (0.15 + 0.7 * r()), rx, ry, rz, mafic: r() < 0.5, seed: seed + 2000 + i });
  }
  const dikes = Math.round(p.volcanism * 5);
  for (let i = 0; i < dikes; i++) {
    const anchor = list.length ? list[i % list.length] : { x: size * r(), z: size * r() };
    list.push({
      kind: 'dike', x: anchor.x + (r() - 0.5) * 200, z: anchor.z + (r() - 0.5) * 200, angle: r() * Math.PI,
      half: 2 + r() * 4, length: 200 + r() * 500, top: surfaceMax - r() * 150, bottom: bottomY, seed: seed + 3000 + i,
    });
  }
  const sills = stackLength >= 2 ? Math.round(p.volcanism * 3) : 0;
  for (let i = 0; i < sills; i++) {
    list.push({
      kind: 'sill', x: size * r(), z: size * r(), radius: 120 + r() * 260,
      layer: Math.floor(r() * (stackLength - 1)), half: 3 + r() * 4, seed: seed + 4000 + i,
    });
  }
  return list;
}

/** Where (x, y, z) is relative to the intrusions. `yr` is its restored height and `bounds` its column's layer boundaries. */
export function intrusionAt(list: Intrusion[], x: number, y: number, z: number, yr: number, bounds: ArrayLike<number>, out: IntrusionHit): IntrusionHit {
  out.inside = -1;
  out.nearest = -1;
  out.dist = Infinity;
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    let d: number;
    if (it.kind === 'pluton') {
      const dx = (x - it.x) / it.rx, dy = (y - it.y) / it.ry, dz = (z - it.z) / it.rz;
      let e = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (e < 1.4) e += (valueNoise3(x / 40, y / 40, z / 40, it.seed) - 0.5) * 0.25;
      d = (e - 1) * Math.min(it.rx, it.ry, it.rz);
    } else if (it.kind === 'dike') {
      const c = Math.cos(it.angle), s = Math.sin(it.angle);
      const u = (x - it.x) * c + (z - it.z) * s;
      const v = -(x - it.x) * s + (z - it.z) * c;
      d = Math.abs(u) <= it.length / 2 && y <= it.top && y >= it.bottom ? Math.abs(v) - it.half : Infinity;
    } else {
      d = Math.hypot(x - it.x, z - it.z) <= it.radius ? Math.abs(yr - bounds[it.layer]) - it.half : Infinity;
    }
    if (d < 0 && out.inside < 0) out.inside = i;
    if (d < out.dist) {
      out.dist = d;
      out.nearest = i;
    }
  }
  out.dist = Math.max(0, out.dist);
  return out;
}
```

- [ ] **Step 4: Write the craters module**

Create `src/geology/craters.ts`:

```ts
import { mulberry32 } from '../core/random';
import type { GeologyParams } from './params';

/** An old impact crater, since buried and smoothed over. Only its bowl of broken rock remains underground. */
export interface Crater {
  x: number;
  z: number;
  radius: number;
}

export function makeCraters(p: GeologyParams, seed: number, size: number): Crater[] {
  if (p.impacts <= 0.05) return [];
  const r = mulberry32((seed ^ 0x3c6ef372) >>> 0);
  const count = Math.max(1, Math.round(p.impacts * p.age * 1.5));
  const list: Crater[] = [];
  for (let i = 0; i < count; i++) list.push({ x: r() * size, z: r() * size, radius: Math.min(size * 0.2, 50 + r() * 150) });
  return list;
}

/** Depth of impact breccia below the surface at (x, z); 0 outside every crater. */
export function bowlDepth(craters: Crater[], x: number, z: number): number {
  let best = 0;
  for (const c of craters) {
    const d = Math.hypot(x - c.x, z - c.z) / c.radius;
    if (d < 1) best = Math.max(best, c.radius * 0.35 * (1 - d * d));
  }
  return best;
}
```

- [ ] **Step 5: Run the test**

Run: `npx vitest run tests/geology/intrusions.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/geology/intrusions.ts src/geology/craters.ts tests/geology/intrusions.test.ts
git commit -m "feat: add magma intrusions and buried impact craters"
```

---
### Task 5: Geology model and cell evaluation

**Files:**
- Create: `src/geology/model.ts`, `src/geology/column.ts`
- Test: `tests/geology/column.test.ts`

**Interfaces:**
- Consumes: everything from Tasks 1 to 4; `HeightField` (`src/planetgen/heightField.ts`), `generateHeights(seed, type, grid)` (`src/planetgen/terrain.ts`), `PlanetType`.
- Produces from `model.ts`:
  - `interface VolumeGrid { cell; nx; nz; ny; yTop; yBottom; tile; tilesX; tilesZ }`. Cell `j` of a column (0 = top) spans heights `yTop − (j+1)·cell` to `yTop − j·cell`, and column `(ci, ck)` covers x from `ci·cell` and z from `ck·cell`.
  - `interface GeologyMeta { seed; params; stack; basement; datum; waterTable; oreLayer; faults; intrusions; craters; grid }`. This is plain JSON, stored whole in the blob metadata.
  - `volumeGrid(size, minHeight, maxHeight, depth?): VolumeGrid`, `buildGeology(seed, type, heights, depth?): GeologyMeta`.
- Produces from `column.ts`:
  - `BRECCIA_LAYER = -2`, `INTRUSION_LAYER = -3`, `CAVE` (none 0, karst 1, lavaTube 2, faultOpening 3, iceCave 4), `ORE_SOURCE` (none 0, horizon 1, placer 2, faultVein 3, intrusionVein 4, skarn 5, denseMetal 6, impact 7).
  - `interface ColumnContext`, `interface CellInfo { material; ore; flags; host; layer; yr; cave; oreSource; faultDist; intrusionDist }`.
  - `newColumn(g)`, `newCellInfo()`, `prepareColumn(g, heights, x, z, c)`, `evalCell(g, c, y, out): CellInfo`, `fillColumn(g, heights, ci, ck, c, info, out: Uint8Array)` (writes `ny × 3` bytes, top cell first).

`evalCell` runs the spec's pipeline for one point, in geological order. Each later step overrides earlier ones:

1. Air above the surface.
2. The layer at the point's restored height, or the basement below every layer.
3. Impact breccia inside a buried crater's bowl.
4. Intrusion rock inside an intrusion. Altered rock (the flag; limestone becomes `ALTERED`) within the aureole.
5. Fractured flag near faults.
6. Regolith and the weathered flag near the surface.
7. Ore from its sources. Common ore comes from the ore horizon and riverbed placers, uncommon from fault veins and veins around plutons, rare from skarn, the base of mafic plutons, and impact breccia.
8. Caves: karst, lava tubes, fault openings and ice caves.
9. Fluids. Caves below the water table flood. Porous rock under a cap holds gas at dome crests and water below the water table, but only away from faults and intrusions.

`host` records the rock before caves and fluids replaced it, and `cave` and `oreSource` record why. The tests use them to check the geology rules directly.

- [ ] **Step 1: Write the failing test**

Create `tests/geology/column.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { PLANET_TYPES, type PlanetTypeId } from '../../src/data/planetTypes';
import { TUNING as T } from '../../src/data/tuning';
import { BRECCIA_LAYER, CAVE, ORE_SOURCE, evalCell, newCellInfo, newColumn, prepareColumn, type CellInfo, type ColumnContext } from '../../src/geology/column';
import {
  AIR, ALTERED, BASALT, BRINE, GAS, ICE, ICY_ROCK, INTRUSION, LIMESTONE, REGOLITH, SALT, SANDSTONE, SHALE, SILTSTONE, VOID, WATER,
  material, oreTier,
} from '../../src/geology/materials';
import { buildGeology, type GeologyMeta } from '../../src/geology/model';
import { generateHeights } from '../../src/planetgen/terrain';

const G = T.geology;
const SEDIMENTS = [SALT, SILTSTONE, SANDSTONE, SHALE, LIMESTONE];

type Visit = (info: CellInfo, g: GeologyMeta, c: ColumnContext, y: number, j: number) => void;

/** Evaluates every cell of every 4th column of a 1 km test planet. `onColumn` runs before each column. */
function survey(typeId: PlanetTypeId, seed: number, visit: Visit, onColumn?: () => void): GeologyMeta {
  const type = PLANET_TYPES[typeId];
  const heights = generateHeights(seed, type, { size: 1024, spacing: 8 });
  const g = buildGeology(seed, type, heights, 160);
  const c = newColumn(g), info = newCellInfo();
  const { cell, nx, nz, ny, yTop } = g.grid;
  for (let ck = 0; ck < nz; ck += 4)
    for (let ci = 0; ci < nx; ci += 4) {
      prepareColumn(g, heights, (ci + 0.5) * cell, (ck + 0.5) * cell, c);
      onColumn?.();
      for (let j = 0; j < ny; j++) {
        const y = yTop - (j + 0.5) * cell;
        visit(evalCell(g, c, y, info), g, c, y, j);
      }
    }
  return g;
}

describe('evalCell', () => {
  it('leaves air above the ground and regolith just under it', () => {
    survey('moon', 1, (info, _g, c, y) => {
      if (y > c.surface) expect(info.material).toBe(AIR);
      else if (c.surface - y < c.regolith) expect(info.host).toBe(REGOLITH);
    });
  });

  it('keeps sedimentary rock and karst to worlds that had water', () => {
    for (const typeId of ['moon', 'asteroid'] as const)
      for (const seed of [1, 2, 3])
        survey(typeId, seed, (info) => {
          expect(SEDIMENTS).not.toContain(info.host);
          expect(info.cave).not.toBe(CAVE.karst);
        });
  });

  it('opens caves only where they form, and floods only below the water table', () => {
    for (const [typeId, seed] of [['storm', 1], ['storm', 2], ['giant', 3], ['moon', 4]] as const)
      survey(typeId, seed, (info, g, _c, y) => {
        if (info.cave === CAVE.none) return;
        if (info.cave === CAVE.karst) expect(info.host).toBe(LIMESTONE);
        if (info.cave === CAVE.lavaTube) expect(info.host).toBe(BASALT);
        if (info.cave === CAVE.faultOpening) expect(info.faultDist).toBeLessThan(1.5);
        if (info.cave === CAVE.iceCave) expect(info.host).toBe(ICY_ROCK);
        expect([VOID, WATER, BRINE, ICE]).toContain(info.material);
        if (info.material !== VOID) expect(y).toBeLessThan(g.waterTable);
      });
  });

  it('forms ore only where real ore forms', () => {
    const allowed: Record<number, number[]> = {
      1: [ORE_SOURCE.horizon, ORE_SOURCE.placer],
      2: [ORE_SOURCE.faultVein, ORE_SOURCE.intrusionVein],
      3: [ORE_SOURCE.skarn, ORE_SOURCE.denseMetal, ORE_SOURCE.impact],
    };
    for (const [typeId, seed] of [['storm', 1], ['giant', 2], ['moon', 3], ['asteroid', 4]] as const)
      survey(typeId, seed, (info) => {
        if (!info.ore) return;
        expect(material(info.material).fluid).toBe(false);
        expect(info.material).not.toBe(VOID);
        expect(allowed[oreTier(info.ore)]).toContain(info.oreSource);
        if (info.oreSource === ORE_SOURCE.faultVein) expect(info.faultDist).toBeLessThan(G.veinHalfWidth);
        if (info.oreSource === ORE_SOURCE.intrusionVein) expect(info.intrusionDist).toBeLessThan(40);
        if (info.oreSource === ORE_SOURCE.skarn) {
          expect(info.host).toBe(ALTERED);
          expect(info.intrusionDist).toBeLessThan(G.skarn);
        }
        if (info.oreSource === ORE_SOURCE.denseMetal) expect(info.host).toBe(INTRUSION);
        if (info.oreSource === ORE_SOURCE.impact) expect(info.layer).toBe(BRECCIA_LAYER);
      });
  });

  it('traps gas only in porous rock directly under a cap rock, away from faults', () => {
    for (const seed of [1, 2, 3, 4, 5, 6])
      survey('storm', seed, (info, g, c) => {
        if (info.material !== GAS) return;
        expect(material(info.host).porous).toBe(true);
        expect(info.layer).toBeGreaterThanOrEqual(1);
        expect(material(g.stack[info.layer - 1].material).cap).toBe(true);
        expect(c.bounds[info.layer - 1] - info.yr).toBeLessThan(G.gasColumn);
        expect(info.faultDist).toBeGreaterThanOrEqual(G.gasFaultClearance);
      });
  });

  it('keeps the layers in deposition order down every column', () => {
    let last = -Infinity;
    survey('giant', 5, (info, g) => {
      if (info.host === REGOLITH || info.layer < -1 || info.material === AIR) return;
      const order = info.layer === -1 ? g.stack.length : info.layer;
      expect(order).toBeGreaterThanOrEqual(last);
      last = order;
    }, () => (last = -Infinity));
  });

  it('produces each kind of feature on the planets that should have it', () => {
    const count = (typeId: PlanetTypeId, seeds: number[], test: (i: CellInfo) => boolean) => {
      let n = 0;
      for (const s of seeds) survey(typeId, s, (info) => { if (test(info)) n++; });
      return n;
    };
    const storms = [1, 2, 3, 4, 5, 6];
    expect(count('storm', storms, (i) => i.material === GAS)).toBeGreaterThan(0);
    expect(count('storm', storms, (i) => i.cave === CAVE.karst)).toBeGreaterThan(0);
    expect(count('storm', storms, (i) => i.oreSource === ORE_SOURCE.faultVein)).toBeGreaterThan(0);
    expect(count('giant', [1, 2, 3], (i) => oreTier(i.ore) === 3)).toBeGreaterThan(0);
    expect(count('moon', [1, 2, 3], (i) => i.oreSource === ORE_SOURCE.impact)).toBeGreaterThan(0);
    expect(count('asteroid', [1, 2], (i) => i.oreSource === ORE_SOURCE.horizon)).toBeGreaterThan(0);
  });

  it('gives the same answer every time', () => {
    const a: number[] = [], b: number[] = [];
    survey('giant', 9, (i) => a.push(i.material, i.ore, i.flags));
    survey('giant', 9, (i) => b.push(i.material, i.ore, i.flags));
    expect(b).toEqual(a);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/geology/column.test.ts`
Expected: FAIL (modules do not exist).

- [ ] **Step 3: Write the model module**

Create `src/geology/model.ts`:

```ts
import { mulberry32 } from '../core/random';
import type { PlanetType } from '../data/planetTypes';
import { TUNING as T } from '../data/tuning';
import type { HeightField } from '../planetgen/heightField';
import { makeCraters, type Crater } from './craters';
import { makeIntrusions, type Intrusion } from './intrusions';
import { BASALT, SANDSTONE, SHALE } from './materials';
import { geologyParams, type GeologyParams } from './params';
import { basementFor, buildStack, type Layer } from './stack';
import { makeFaults, type Fault } from './structure';

/** The 4 m cell grid. Cell j of a column (0 = top) spans heights yTop − (j+1)·cell to yTop − j·cell. */
export interface VolumeGrid {
  cell: number;
  nx: number;
  nz: number;
  ny: number;
  yTop: number;
  yBottom: number;
  tile: number;
  tilesX: number;
  tilesZ: number;
}

/** Everything that decides a planet's underground. Plain JSON, stored in the blob metadata. */
export interface GeologyMeta {
  seed: number;
  params: GeologyParams;
  /** Youngest layer first. */
  stack: Layer[];
  basement: number;
  /** Restored height of the top of the stack. */
  datum: number;
  /** Old water table: karst forms around it, and caves and porous rock below it hold water. */
  waterTable: number;
  /** Stack index of the layer holding layered (common) ore, or −1 for the basement. */
  oreLayer: number;
  faults: Fault[];
  intrusions: Intrusion[];
  craters: Crater[];
  grid: VolumeGrid;
}

export function volumeGrid(size: number, minHeight: number, maxHeight: number, depth: number = T.geology.depth): VolumeGrid {
  const { cell, tile } = T.geology;
  const nx = Math.ceil(size / cell);
  const yTop = Math.ceil(maxHeight / cell) * cell;
  const yBottom = Math.floor((minHeight - depth) / cell) * cell;
  const tiles = Math.ceil(nx / tile);
  return { cell, nx, nz: nx, ny: Math.round((yTop - yBottom) / cell), yTop, yBottom, tile, tilesX: tiles, tilesZ: tiles };
}

export function buildGeology(seed: number, type: PlanetType, heights: HeightField, depth: number = T.geology.depth): GeologyMeta {
  const params = geologyParams(seed, type);
  const { min, max } = heights.minMax();
  const grid = volumeGrid(heights.size, min, max, depth);
  const stack = buildStack(params, seed);
  const r = mulberry32((seed ^ 0x6c8e9cf5) >>> 0);
  const datum = max + 10 + r() * 30;
  const waterTable = min - (20 + r() * 60);
  const pick = (materials: number[]): number | null => {
    const found = stack.flatMap((l, i) => (materials.includes(l.material) ? [i] : []));
    return found.length ? found[Math.floor(r() * found.length)] : null;
  };
  const oreLayer = pick([SHALE, SANDSTONE]) ?? pick([BASALT]) ?? -1;
  return {
    seed,
    params,
    stack,
    basement: basementFor(params),
    datum,
    waterTable,
    oreLayer,
    faults: makeFaults(params, seed, heights.size, min - 100),
    intrusions: makeIntrusions(params, seed, heights.size, stack.length, min, max, grid.yBottom),
    craters: makeCraters(params, seed, heights.size),
    grid,
  };
}
```

- [ ] **Step 4: Write the cell evaluator**

Create `src/geology/column.ts`:

```ts
import { TUNING as T } from '../data/tuning';
import type { HeightField } from '../planetgen/heightField';
import { fbm2, valueNoise3 } from '../world/noise';
import { bowlDepth } from './craters';
import { intrusionAt, newIntrusionHit } from './intrusions';
import {
  AIR, ALTERED, BASALT, BRECCIA, BRINE, FLAG_ALTERED, FLAG_FRACTURED, FLAG_PRESSURE, FLAG_WEATHERED, GAS, ICE, ICY_ROCK,
  INTRUSION, LIMESTONE, REGOLITH, VOID, WATER, material, packOre,
} from './materials';
import type { GeologyMeta } from './model';
import type { WaterHistory } from './params';
import { columnBoundaries, layerAt } from './stack';
import { domeLevel, foldAt, nearestFault, restoredY } from './structure';

const G = T.geology;

/** Layer codes besides stack indices (0 and up) and the basement (−1). */
export const BRECCIA_LAYER = -2, INTRUSION_LAYER = -3;
export const CAVE = { none: 0, karst: 1, lavaTube: 2, faultOpening: 3, iceCave: 4 } as const;
export const ORE_SOURCE = { none: 0, horizon: 1, placer: 2, faultVein: 3, intrusionVein: 4, skarn: 5, denseMetal: 6, impact: 7 } as const;

/** Values that depend only on (x, z), worked out once per column. */
export interface ColumnContext {
  x: number;
  z: number;
  surface: number;
  fold: number;
  /** Restored height of the bottom of each layer. */
  bounds: Float64Array;
  regolith: number;
  /** Depth of impact breccia below the surface; 0 outside craters. */
  bowl: number;
  /** An old riverbed runs here (heavy-mineral placers). */
  channel: boolean;
  /** A lava tube runs here, inside any basalt flow. */
  tube: boolean;
  /** Noise deciding how rich the ore horizon is here. */
  horizon: number;
  /** capOk[i]: layer i is porous with a cap rock at least two cells thick directly above it here. */
  capOk: boolean[];
}

export interface CellInfo {
  material: number;
  ore: number;
  flags: number;
  /** The rock before caves and fluids replaced it. */
  host: number;
  /** Stack index, −1 basement, BRECCIA_LAYER or INTRUSION_LAYER. */
  layer: number;
  /** Restored height. */
  yr: number;
  cave: number;
  oreSource: number;
  faultDist: number;
  intrusionDist: number;
}

export function newColumn(g: GeologyMeta): ColumnContext {
  return {
    x: 0, z: 0, surface: 0, fold: 0, bounds: new Float64Array(g.stack.length), regolith: 0, bowl: 0,
    channel: false, tube: false, horizon: 0, capOk: new Array<boolean>(g.stack.length).fill(false),
  };
}

export const newCellInfo = (): CellInfo => ({
  material: AIR, ore: 0, flags: 0, host: AIR, layer: -1, yr: 0, cave: 0, oreSource: 0, faultDist: Infinity, intrusionDist: Infinity,
});

export function prepareColumn(g: GeologyMeta, heights: HeightField, x: number, z: number, c: ColumnContext): void {
  const p = g.params;
  c.x = x;
  c.z = z;
  c.surface = heights.height(x, z);
  c.fold = foldAt(p, g.seed, x, z);
  columnBoundaries(g.stack, g.datum, x, z, c.bounds);
  c.regolith = (1 + p.age * 0.8 + p.impacts * 4) * (0.6 + 0.8 * fbm2(x / 300, z / 300, g.seed + 401, 3));
  c.bowl = bowlDepth(g.craters, x, z);
  c.channel = p.water === 'ancient' && Math.abs(fbm2(x / 500, z / 500, g.seed + 501, 4) - 0.5) < 0.012;
  c.tube = Math.abs(fbm2(x / 250, z / 250, g.seed + 701, 3) - 0.5) < 0.01;
  c.horizon = fbm2(x / 120, z / 120, g.seed + 601, 3);
  for (let i = 0; i < g.stack.length; i++) {
    let ok = false;
    if (i >= 1 && material(g.stack[i].material).porous && material(g.stack[i - 1].material).cap) {
      const capTop = i - 1 === 0 ? g.datum : c.bounds[i - 2];
      const top = c.bounds[i - 1];
      ok = capTop - top >= 2 * G.cell && top - c.bounds[i] > 0;
    }
    c.capOk[i] = ok;
  }
}

const liquid = (water: WaterHistory, depth: number) => (water === 'frozen' ? ICE : depth > G.brineDepth ? BRINE : WATER);

const fault = { dist: 0, index: -1 };
const hit = newIntrusionHit();

export function evalCell(g: GeologyMeta, c: ColumnContext, y: number, out: CellInfo): CellInfo {
  out.material = AIR;
  out.ore = 0;
  out.flags = 0;
  out.host = AIR;
  out.layer = -1;
  out.yr = y;
  out.cave = CAVE.none;
  out.oreSource = ORE_SOURCE.none;
  out.faultDist = Infinity;
  out.intrusionDist = Infinity;
  if (y > c.surface) return out;

  const p = g.params;
  const { x, z } = c;
  const d = c.surface - y;
  const yr = restoredY(g.faults, c.fold, x, y, z);
  out.yr = yr;

  // Layers, folded and faulted.
  const li = layerAt(c.bounds, g.stack.length, yr);
  let mat = li >= 0 ? g.stack[li].material : g.basement;
  let layer = li;

  // Buried impact craters.
  if (c.bowl > 0 && d < c.bowl) {
    mat = BRECCIA;
    layer = BRECCIA_LAYER;
  }

  // Intrusions, and the rock their heat altered.
  intrusionAt(g.intrusions, x, y, z, yr, c.bounds, hit);
  out.intrusionDist = hit.dist;
  let flags = 0;
  if (hit.inside >= 0) {
    mat = INTRUSION;
    layer = INTRUSION_LAYER;
  } else if (hit.dist < G.aureole) {
    flags |= FLAG_ALTERED;
    if (mat === LIMESTONE) mat = ALTERED;
  }

  // Faults.
  nearestFault(g.faults, x, y, z, fault);
  out.faultDist = fault.dist;
  if (fault.dist < G.faultDamage) flags |= FLAG_FRACTURED;

  // Regolith and weathering.
  const inRegolith = d < c.regolith;
  if (inRegolith) mat = REGOLITH;
  if (d < G.weathered) flags |= FLAG_WEATHERED;
  out.host = mat;
  out.layer = layer;

  // Ore, where real ore forms.
  let ore = 0, source: number = ORE_SOURCE.none;
  if (!inRegolith) {
    if (layer === g.oreLayer) {
      const grade = (c.horizon - 0.55) * 60 + (valueNoise3(x / 12, y / 6, z / 12, g.seed + 611) - 0.5) * 12;
      if (grade >= 1) {
        ore = packOre(1, grade);
        source = ORE_SOURCE.horizon;
      }
    }
    if (c.channel && d < c.regolith + 12) {
      ore = packOre(1, 6 + 8 * valueNoise3(x / 8, y / 8, z / 8, g.seed + 801));
      source = ORE_SOURCE.placer;
    }
    if (fault.index >= 0 && fault.dist < G.veinHalfWidth && d > 8) {
      const v = valueNoise3(x / 30, y / 30, z / 30, g.seed + 901 + fault.index * 7);
      if (v > 0.55) {
        ore = packOre(2, (v - 0.55) * 60);
        source = ORE_SOURCE.faultVein;
      }
    }
    if (hit.inside < 0 && hit.nearest >= 0 && hit.dist < 40 && g.intrusions[hit.nearest].kind === 'pluton') {
      const v = Math.abs(valueNoise3(x / 25, y / 25, z / 25, g.seed + 1001) - 0.5);
      if (v < 0.03) {
        ore = packOre(2, 4 + (0.03 - v) * 300);
        source = ORE_SOURCE.intrusionVein;
      }
    }
    if (mat === ALTERED && hit.dist < G.skarn) {
      ore = packOre(3, 6 + 9 * valueNoise3(x / 10, y / 10, z / 10, g.seed + 1101));
      source = ORE_SOURCE.skarn;
    }
    if (hit.inside >= 0) {
      const it = g.intrusions[hit.inside];
      if (it.kind === 'pluton' && it.mafic && y - (it.y - it.ry) < 0.3 * it.ry) {
        const v = valueNoise3(x / 15, y / 15, z / 15, g.seed + 1201);
        if (v > 0.45) {
          ore = packOre(3, (v - 0.45) * 30);
          source = ORE_SOURCE.denseMetal;
        }
      }
    }
    if (layer === BRECCIA_LAYER && d > c.bowl * 0.6) {
      const v = valueNoise3(x / 10, y / 10, z / 10, g.seed + 1301);
      if (v > 0.5) {
        ore = packOre(3, (v - 0.5) * 30);
        source = ORE_SOURCE.impact;
      }
    }
  }

  // Caves.
  let cave: number = CAVE.none;
  if (d > c.regolith + 4) {
    if (p.water !== 'none' && mat === LIMESTONE && Math.abs(y - g.waterTable) < 40) {
      if (Math.abs(valueNoise3(x / 45, y / 18, z / 45, g.seed + 1401) - 0.5) < 0.05) cave = CAVE.karst;
    } else if (mat === BASALT && c.tube && li >= 0 && layer === li) {
      const top = li === 0 ? g.datum : c.bounds[li - 1];
      if (Math.abs(yr - (top + c.bounds[li]) / 2) < 3) cave = CAVE.lavaTube;
    } else if (fault.dist < 1.5 && d > 30 && valueNoise3(x / 20, y / 20, z / 20, g.seed + 1501) > 0.62) {
      cave = CAVE.faultOpening;
    } else if (mat === ICY_ROCK && Math.abs(valueNoise3(x / 35, y / 20, z / 35, g.seed + 1601) - 0.5) < 0.04) {
      cave = CAVE.iceCave;
    }
  }
  if (cave !== CAVE.none) {
    mat = VOID;
    ore = 0;
    source = ORE_SOURCE.none;
  }

  // Fluids.
  if (mat === VOID) {
    if (p.water !== 'none' && y < g.waterTable) mat = liquid(p.water, d);
  } else if (
    li >= 0 && layer === li && !inRegolith && c.capOk[li] && p.water !== 'none' && material(mat).porous &&
    fault.dist >= G.gasFaultClearance && hit.dist > G.gasIntrusionClearance && d > c.bowl + G.cell
  ) {
    const below = c.bounds[li - 1] - yr;
    if (c.fold > domeLevel(p) && below < G.gasColumn) mat = GAS;
    else if (y < g.waterTable) mat = liquid(p.water, d);
  }
  if (material(mat).fluid) {
    ore = 0;
    source = ORE_SOURCE.none;
    if (d > G.highPressureDepth) flags |= FLAG_PRESSURE;
  }

  out.material = mat;
  out.ore = ore;
  out.flags = flags;
  out.cave = cave;
  out.oreSource = source;
  return out;
}

/** Fills `out` with the column's cells, top first, three bytes each: material, ore, flags. */
export function fillColumn(g: GeologyMeta, heights: HeightField, ci: number, ck: number, c: ColumnContext, info: CellInfo, out: Uint8Array): void {
  const { cell, ny, yTop } = g.grid;
  prepareColumn(g, heights, Math.min(heights.size, (ci + 0.5) * cell), Math.min(heights.size, (ck + 0.5) * cell), c);
  for (let j = 0; j < ny; j++) {
    evalCell(g, c, yTop - (j + 0.5) * cell, info);
    out[j * 3] = info.material;
    out[j * 3 + 1] = info.ore;
    out[j * 3 + 2] = info.flags;
  }
}
```

- [ ] **Step 5: Run the test**

Run: `npx vitest run tests/geology/column.test.ts`
Expected: PASS. If only "produces each kind of feature" fails, for gas or karst, print how many cells each seed gives (a `console.log` inside `count`). Then widen that one test's seed list until every feature shows up. Do not loosen the generator to make it pass.

- [ ] **Step 6: Commit**

```bash
git add src/geology/model.ts src/geology/column.ts tests/geology/column.test.ts
git commit -m "feat: evaluate rock, ore, caves and fluids for any underground cell"
```

---

### Task 6: Volume tiles, build stats and the reader

**Files:**
- Create: `src/geology/volume.ts`
- Test: `tests/geology/volume.test.ts`

**Interfaces:**
- Consumes: `GeologyMeta`, `VolumeGrid` (Task 5); `fillColumn`, `newColumn`, `newCellInfo` (Task 5); `LandingArea` (`src/planetgen/landing.ts`); `TUNING.planet.nearbyRadius`.
- Produces:
  - `type TierTonnes = [number, number, number]` (common, uncommon, rare).
  - `interface VolumeStats { oreTonnes; deepestOre; caveVolume; gasVolume; waterVolume; nearby: Record<string, TierTonnes> }`.
  - `tileCount(g)`, `tileOf(g, ci, ck)`, `tileRect(g, t): { ci0; ck0; w; h }`.
  - `class ByteWriter { length; u8(v); u16(v); setU16(at, v); bytes() }`.
  - `encodeColumn(cells, ny, w: ByteWriter)`, `decodeColumn(bytes, offset, ny, out): number`.
  - `buildVolume(g, heights, areas, onTile?): { tiles: Uint8Array[]; stats: VolumeStats }`.
  - `interface TileSource { readonly count: number; raw(index): Promise<Uint8Array> }`, `class MemoryTileSource`.
  - `class VolumeReader(grid, source, maxTiles = T.geology.maxTiles)` with `load(indices)`, `loadAll(onProgress?)`, `isLoaded(t)`, `loadedCount`, `cell(ci, ck, j, out): boolean`, `column(ci, ck, out): boolean`, `cellAt(x, y, z, out): boolean`. Outside the volume reads as air and returns `true`; a cell whose tile is not loaded returns `false`.

Uncompressed tile layout: for each column of the tile, row by row (`ck` outer, `ci` inner), a u16 run count (little-endian) then that many 4-byte runs: material, ore, flags, length 1 to 255. Partial tiles at the far edges only hold the columns that exist.

- [ ] **Step 1: Write the failing test**

Create `tests/geology/volume.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { TUNING as T } from '../../src/data/tuning';
import { fillColumn, newCellInfo, newColumn } from '../../src/geology/column';
import { BRINE, GAS, VOID, WATER, oreGrade, oreTier } from '../../src/geology/materials';
import { buildGeology } from '../../src/geology/model';
import {
  ByteWriter, MemoryTileSource, VolumeReader, buildVolume, decodeColumn, encodeColumn, tileCount, tileOf, tileRect,
} from '../../src/geology/volume';
import type { LandingArea } from '../../src/planetgen/landing';
import { generateHeights } from '../../src/planetgen/terrain';

const type = PLANET_TYPES.giant;
const heights = generateHeights(7, type, { size: 512, spacing: 8 });
const g = buildGeology(7, type, heights, 60);
const area: LandingArea = { id: 'la-0', name: 'Test', x: 256, z: 256, y: 0, radius: 6, difficulty: 0 };
const built = buildVolume(g, heights, [area]);

describe('column runs', () => {
  it('round-trips a column, splitting runs longer than 255 cells', () => {
    const ny = 600;
    const cells = new Uint8Array(ny * 3);
    for (let j = 0; j < ny; j++) cells.set(j < 300 ? [25, 0, 0] : [19, j % 3 ? 0 : 0x45, 1], j * 3);
    const w = new ByteWriter();
    w.u8(9);
    encodeColumn(cells, ny, w);
    const bytes = w.bytes();
    const out = new Uint8Array(ny * 3);
    expect(decodeColumn(bytes, 1, ny, out)).toBe(bytes.length);
    expect(out).toEqual(cells);
    expect(bytes[1] | (bytes[2] << 8)).toBeGreaterThan(2);
  });
});

describe('tiles', () => {
  it('cover the grid with partial tiles at the far edges', () => {
    const grid = { ...g.grid, nx: 1000, nz: 1000, tilesX: 16, tilesZ: 16 };
    expect(tileCount(grid)).toBe(256);
    expect(tileOf(grid, 999, 0)).toBe(15);
    expect(tileRect(grid, 255)).toEqual({ ci0: 960, ck0: 960, w: 40, h: 40 });
  });
});

describe('buildVolume and VolumeReader', () => {
  it('stores exactly what the evaluator produces', async () => {
    expect(built.tiles.length).toBe(tileCount(g.grid));
    const reader = new VolumeReader(g.grid, new MemoryTileSource(built.tiles));
    await reader.loadAll();
    const c = newColumn(g), info = newCellInfo();
    const want = new Uint8Array(g.grid.ny * 3), got = new Uint8Array(g.grid.ny * 3), one = new Uint8Array(3);
    for (const [ci, ck] of [[0, 0], [63, 64], [127, 127], [40, 90]]) {
      fillColumn(g, heights, ci, ck, c, info, want);
      expect(reader.column(ci, ck, got)).toBe(true);
      expect(got).toEqual(want);
      expect(reader.cell(ci, ck, 10, one)).toBe(true);
      expect([...one]).toEqual([...want.subarray(30, 33)]);
    }
    expect(reader.cell(-1, 0, 0, one)).toBe(true);
    expect([...one]).toEqual([0, 0, 0]);
  });

  it('reads only loaded tiles and keeps at most maxTiles', async () => {
    const reader = new VolumeReader(g.grid, new MemoryTileSource(built.tiles), 1);
    const one = new Uint8Array(3);
    expect(reader.cell(0, 0, 0, one)).toBe(false);
    await reader.load([0]);
    expect(reader.isLoaded(0)).toBe(true);
    await reader.load([1]);
    expect(reader.isLoaded(1)).toBe(true);
    expect(reader.isLoaded(0)).toBe(false);
    expect(reader.loadedCount).toBe(1);
  });

  it('rejects a corrupt tile', async () => {
    const bad = built.tiles.map((t, i) => (i === 0 ? t.slice(0, t.length - 3) : t));
    const reader = new VolumeReader(g.grid, new MemoryTileSource(bad));
    await expect(reader.load([0])).rejects.toThrow(/truncated or corrupt/);
  });

  it('counts ore, caves, gas and water that match a recount', async () => {
    const reader = new VolumeReader(g.grid, new MemoryTileSource(built.tiles));
    await reader.loadAll();
    const { cell, nx, nz, ny, yTop } = g.grid;
    const col = new Uint8Array(ny * 3);
    const tonnes = [0, 0, 0], near = [0, 0, 0];
    let cave = 0, gas = 0, water = 0, deepest = 0;
    for (let ck = 0; ck < nz; ck++)
      for (let ci = 0; ci < nx; ci++) {
        reader.column(ci, ck, col);
        const x = Math.min(heights.size, (ci + 0.5) * cell), z = Math.min(heights.size, (ck + 0.5) * cell);
        const isNear = Math.hypot(x - area.x, z - area.z) <= T.planet.nearbyRadius;
        for (let j = 0; j < ny; j++) {
          const m = col[j * 3], o = col[j * 3 + 1];
          if (o) {
            const t = oreGrade(o) * T.geology.tonnesPerGrade;
            tonnes[oreTier(o) - 1] += t;
            if (isNear) near[oreTier(o) - 1] += t;
            deepest = Math.max(deepest, heights.height(x, z) - (yTop - (j + 0.5) * cell));
          }
          if (m === VOID) cave += cell ** 3;
          if (m === GAS) gas += cell ** 3;
          if (m === WATER || m === BRINE) water += cell ** 3;
        }
      }
    const s = built.stats;
    expect(s.oreTonnes).toEqual(tonnes.map(Math.round));
    expect(s.nearby['la-0']).toEqual(near.map(Math.round));
    expect([s.caveVolume, s.gasVolume, s.waterVolume]).toEqual([cave, gas, water]);
    expect(s.deepestOre).toBeCloseTo(Math.round(deepest * 10) / 10, 6);
    expect(s.oreTonnes[0] + s.oreTonnes[1] + s.oreTonnes[2]).toBeGreaterThan(0);
  });

  it('builds the same bytes every time', () => {
    const again = buildVolume(g, heights, [area]);
    again.tiles.forEach((t, i) => expect(t).toEqual(built.tiles[i]));
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/geology/volume.test.ts`
Expected: FAIL (module does not exist).

- [ ] **Step 3: Write the volume module**

Create `src/geology/volume.ts`:

```ts
import { TUNING as T } from '../data/tuning';
import type { HeightField } from '../planetgen/heightField';
import type { LandingArea } from '../planetgen/landing';
import { fillColumn, newCellInfo, newColumn } from './column';
import { BRINE, GAS, VOID, WATER, oreGrade, oreTier } from './materials';
import type { GeologyMeta, VolumeGrid } from './model';

export type TierTonnes = [number, number, number];

export interface VolumeStats {
  oreTonnes: TierTonnes;
  /** Deepest ore below the surface, m. */
  deepestOre: number;
  caveVolume: number;
  gasVolume: number;
  waterVolume: number;
  /** Ore tonnes within TUNING.planet.nearbyRadius of each landing area. */
  nearby: Record<string, TierTonnes>;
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

/** Fills every column of the volume, tile by tile, and counts what it holds. */
export function buildVolume(
  g: GeologyMeta, heights: HeightField, areas: LandingArea[], onTile?: (done: number, total: number) => void,
): { tiles: Uint8Array[]; stats: VolumeStats } {
  const { cell, ny, yTop } = g.grid;
  const c = newColumn(g), info = newCellInfo();
  const cells = new Uint8Array(ny * 3);
  const oreTonnes = [0, 0, 0];
  const nearby: Record<string, number[]> = Object.fromEntries(areas.map((a) => [a.id, [0, 0, 0]]));
  let deepestOre = 0, caveVolume = 0, gasVolume = 0, waterVolume = 0;
  const cellVolume = cell ** 3;
  const total = tileCount(g.grid);
  const tiles: Uint8Array[] = [];
  for (let t = 0; t < total; t++) {
    const { ci0, ck0, w, h } = tileRect(g.grid, t);
    const out = new ByteWriter();
    for (let ck = ck0; ck < ck0 + h; ck++)
      for (let ci = ci0; ci < ci0 + w; ci++) {
        fillColumn(g, heights, ci, ck, c, info, cells);
        encodeColumn(cells, ny, out);
        const near = areas.filter((a) => Math.hypot(a.x - c.x, a.z - c.z) <= T.planet.nearbyRadius);
        for (let j = 0; j < ny; j++) {
          const m = cells[j * 3], o = cells[j * 3 + 1];
          if (o) {
            const tier = oreTier(o) - 1;
            const tonnes = oreGrade(o) * T.geology.tonnesPerGrade;
            oreTonnes[tier] += tonnes;
            for (const a of near) nearby[a.id][tier] += tonnes;
            deepestOre = Math.max(deepestOre, c.surface - (yTop - (j + 0.5) * cell));
          }
          if (m === VOID) caveVolume += cellVolume;
          else if (m === GAS) gasVolume += cellVolume;
          else if (m === WATER || m === BRINE) waterVolume += cellVolume;
        }
      }
    tiles.push(out.bytes());
    onTile?.(t + 1, total);
  }
  const round = (v: number[]) => v.map(Math.round) as TierTonnes;
  return {
    tiles,
    stats: {
      oreTonnes: round(oreTonnes),
      deepestOre: Math.round(deepestOre * 10) / 10,
      caveVolume,
      gasVolume,
      waterVolume,
      nearby: Object.fromEntries(Object.entries(nearby).map(([id, v]) => [id, round(v)])),
    },
  };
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
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run tests/geology/volume.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/geology/volume.ts tests/geology/volume.test.ts
git commit -m "feat: store the underground as tiles of column runs with a lazy reader"
```

---
### Task 7: Planets with geology (generator version 2)

**Files:**
- Create: `src/geology/temperature.ts`, `tests/geology/temperature.test.ts`
- Modify: `src/planetgen/generate.ts`, `src/data/tuning.ts`
- Delete: `src/planetgen/ore.ts`, `tests/planetgen/ore.test.ts`
- Rewrite: `tests/planetgen/generate.test.ts`

**Interfaces:**
- Consumes: `buildGeology`, `GeologyMeta` (Task 5); `buildVolume`, `VolumeReader`, `MemoryTileSource`, `VolumeStats` (Task 6); `GeologyParams` (Task 2).
- Produces:
  - `GENERATOR_VERSION = 2`.
  - `interface PlanetStats extends VolumeStats { minHeight; maxHeight }`.
  - `PlanetMeta` gains `geology: GeologyMeta`.
  - `interface PlanetData { meta: PlanetMeta; heights: HeightField; volume: VolumeReader }`. The `ore` field is gone.
  - `interface GenerateOptions { grid?; generatedAt?; depth?; onProgress?(done, total) }`.
  - `generatePlanet(seed, typeId?, opts?)`, `planetId`, `typeForSeed`, both unchanged.
  - `temperatureAt(p: GeologyParams, depth: number, intrusionDist: number): number` in °C.

At this point the codec, the CLI and the viewer still use `p.ore`, so `npx tsc --noEmit` fails until Tasks 8, 9 and 11 land. Run only this task's tests here. Do not try to keep the old ore code alive.

- [ ] **Step 1: Write the failing tests**

Create `tests/geology/temperature.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { geologyParams } from '../../src/geology/params';
import { temperatureAt } from '../../src/geology/temperature';

const p = geologyParams(3, PLANET_TYPES.giant);

describe('temperatureAt', () => {
  it('starts at the surface temperature and rises by the heat gradient per 100 m', () => {
    expect(temperatureAt(p, 0, Infinity)).toBeCloseTo(p.surfaceTemp, 6);
    expect(temperatureAt(p, 300, Infinity) - temperatureAt(p, 100, Infinity)).toBeCloseTo(2 * p.heatGradient, 6);
  });

  it('is hotter near an intrusion, by up to 40 °C, fading out at 60 m', () => {
    const far = temperatureAt(p, 200, Infinity);
    expect(temperatureAt(p, 200, 0) - far).toBeCloseTo(40, 6);
    expect(temperatureAt(p, 200, 30) - far).toBeCloseTo(20, 6);
    expect(temperatureAt(p, 200, 60)).toBeCloseTo(far, 6);
  });
});
```

Replace `tests/planetgen/generate.test.ts` with:

```ts
import { describe, expect, it } from 'vitest';
import { PLANET_TYPE_IDS } from '../../src/data/planetTypes';
import { generatePlanet, planetId, typeForSeed } from '../../src/planetgen/generate';
import { tileCount } from '../../src/geology/volume';

const grid = { size: 1024, spacing: 8 };
const at = '2026-12-04T12:00:00.000Z';

describe('generatePlanet', () => {
  it('names the planet from its type and seed', () => {
    expect(planetId('storm', 48213)).toBe('storm-48213');
    const p = generatePlanet(48213, 'storm', { grid: { size: 400, spacing: 8 }, depth: 20, generatedAt: at });
    expect(p.meta.id).toBe('storm-48213');
    expect(p.meta.typeId).toBe('storm');
    expect(p.meta.generatedAt).toBe(at);
    expect(p.meta.generatorVersion).toBe(2);
  });

  it('picks a type from the seed when none is given', () => {
    const seen = new Set<string>();
    for (let s = 1; s < 60; s++) seen.add(typeForSeed(s));
    expect([...seen].sort()).toEqual([...PLANET_TYPE_IDS].sort());
    expect(generatePlanet(5, undefined, { grid: { size: 400, spacing: 8 }, depth: 8, generatedAt: at }).meta.typeId).toBe(typeForSeed(5));
  });

  it('is deterministic apart from the generation time', async () => {
    const a = generatePlanet(9, 'giant', { grid, depth: 40, generatedAt: at });
    const b = generatePlanet(9, 'giant', { grid, depth: 40, generatedAt: at });
    expect(b.meta).toEqual(a.meta);
    expect(b.heights.data).toEqual(a.heights.data);
    for (let t = 0; t < a.volume.source.count; t++) expect(await b.volume.source.raw(t)).toEqual(await a.volume.source.raw(t));
  });

  it('builds the volume under the whole surface', async () => {
    let calls = 0;
    const p = generatePlanet(21, 'moon', { grid, depth: 40, generatedAt: at, onProgress: () => calls++ });
    await p.volume.loadAll();
    const g = p.meta.geology.grid;
    expect(calls).toBe(tileCount(g));
    expect(p.volume.grid).toEqual(g);
    expect(g.nx * g.cell).toBeGreaterThanOrEqual(p.meta.size);
    expect(g.yTop).toBeGreaterThanOrEqual(p.meta.stats.maxHeight);
    expect(g.yBottom).toBeLessThanOrEqual(p.meta.stats.minHeight - 40);
    expect(p.meta.stats.minHeight).toBe(p.heights.minMax().min);
    const one = new Uint8Array(3);
    expect(p.volume.cell(10, 10, g.ny - 1, one)).toBe(true);
    expect(one[0]).not.toBe(0);
    expect(Object.keys(p.meta.stats.nearby).sort()).toEqual(p.meta.landingAreas.map((a) => a.id).sort());
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run tests/geology/temperature.test.ts tests/planetgen/generate.test.ts`
Expected: FAIL (`temperature` does not exist; `meta.geology` and `volume` are undefined).

- [ ] **Step 3: Write the temperature module**

Create `src/geology/temperature.ts`:

```ts
import type { GeologyParams } from './params';

/** Rock temperature in °C: the surface temperature, the heat gradient (°C per 100 m), and up to 40 °C more within 60 m of an intrusion. */
export function temperatureAt(p: GeologyParams, depth: number, intrusionDist: number): number {
  const near = Math.max(0, 1 - intrusionDist / 60);
  return p.surfaceTemp + (Math.max(0, depth) * p.heatGradient) / 100 + 40 * near;
}
```

- [ ] **Step 4: Rewrite the generator**

Replace `src/planetgen/generate.ts` with:

```ts
import { hash3 } from '../core/random';
import { PLANET_TYPES, PLANET_TYPE_IDS, type PlanetTypeId } from '../data/planetTypes';
import { buildGeology, type GeologyMeta } from '../geology/model';
import { buildVolume, MemoryTileSource, VolumeReader, type VolumeStats } from '../geology/volume';
import type { HeightField } from './heightField';
import { chooseLandingAreas, flattenPads, type LandingArea } from './landing';
import { generateHeights, type GridOptions } from './terrain';

/** Bump when generation output changes for the same seed. */
export const GENERATOR_VERSION = 2;

export interface PlanetStats extends VolumeStats {
  minHeight: number;
  maxHeight: number;
}

export interface PlanetMeta {
  id: string;
  seed: number;
  typeId: PlanetTypeId;
  generatorVersion: number;
  generatedAt: string;
  size: number;
  spacing: number;
  stats: PlanetStats;
  landingAreas: LandingArea[];
  geology: GeologyMeta;
}

export interface PlanetData {
  meta: PlanetMeta;
  heights: HeightField;
  volume: VolumeReader;
}

export function planetId(typeId: PlanetTypeId, seed: number): string {
  return `${typeId}-${seed}`;
}

export function typeForSeed(seed: number): PlanetTypeId {
  return PLANET_TYPE_IDS[Math.floor(hash3(seed, 0, 7) * PLANET_TYPE_IDS.length)];
}

export interface GenerateOptions {
  grid?: GridOptions;
  generatedAt?: string;
  /** Metres of volume below the lowest surface point (default TUNING.geology.depth). */
  depth?: number;
  onProgress?: (done: number, total: number) => void;
}

export function generatePlanet(seed: number, typeId?: PlanetTypeId, opts: GenerateOptions = {}): PlanetData {
  const id = typeId ?? typeForSeed(seed);
  const type = PLANET_TYPES[id];
  const heights = generateHeights(seed, type, opts.grid);
  const landingAreas = chooseLandingAreas(heights, seed, type);
  flattenPads(heights, landingAreas);
  const geology = buildGeology(seed, type, heights, opts.depth);
  const { tiles, stats } = buildVolume(geology, heights, landingAreas, opts.onProgress);
  const { min, max } = heights.minMax();
  return {
    meta: {
      id: planetId(id, seed),
      seed,
      typeId: id,
      generatorVersion: GENERATOR_VERSION,
      generatedAt: opts.generatedAt ?? new Date().toISOString(),
      size: heights.size,
      spacing: heights.spacing,
      stats: { minHeight: min, maxHeight: max, ...stats },
      landingAreas,
      geology,
    },
    heights,
    volume: new VolumeReader(geology.grid, new MemoryTileSource(tiles), Infinity),
  };
}
```

- [ ] **Step 5: Remove the old ore lumps**

Run:

```bash
git rm src/planetgen/ore.ts tests/planetgen/ore.test.ts
```

In `src/data/tuning.ts`, delete the line `padOreClearance: 6,  // m beyond the pad radius kept free of ore` from `planet`, and delete the whole `ore: { ... },` block (from `ore: {` through the matching `},` after `pebbles`). Then check nothing else reads them:

Run: `npx tsc --noEmit 2>&1 | grep -E "T\.ore|padOreClearance"`
Expected: no output. Other errors, about `p.ore`, `OreRecord` and `lumps` in the codec, CLI and viewer, are expected until Tasks 8, 9 and 11.

- [ ] **Step 6: Run the tests**

Run: `npx vitest run tests/geology tests/planetgen`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add -A src/geology/temperature.ts src/planetgen src/data/tuning.ts tests/geology/temperature.test.ts tests/planetgen
git commit -m "feat: generate planets with geology and an underground volume"
```

---

### Task 8: Blob format version 2

**Files:**
- Rewrite: `src/blob/codec.ts`, `tests/blob/planetBlob.test.ts`
- Modify: `src/blob/planetBlob.ts`

**Interfaces:**
- Consumes: `PlanetData`, `PlanetMeta` (Task 7); `VolumeReader`, `TileSource`, `tileCount` (Task 6); `gzip`, `gunzip` (`src/blob/compress.ts`).
- Produces:
  - `FORMAT_VERSION = 2`.
  - `encodePlanet(p): Promise<Uint8Array>`, `decodePlanet(bytes): Promise<PlanetData>`. Both are async now.
  - `class BlobTileSource implements TileSource`.
  - `planetToBlob(p): Promise<Uint8Array>` (the same bytes as `encodePlanet`) and `blobToPlanet(bytes): Promise<PlanetData>` (it also accepts a gzipped file, so old version 1 files reach the version check).

Layout, little-endian:

| Offset | Content |
|---|---|
| 0 | magic `DCPL` |
| 4 | u16 format version (2) |
| 6 | u16 reserved |
| 8 | u32 metadata bytes |
| 12 | u32 height bytes |
| 16 | u32 index bytes |
| 20 | u32 tile bytes |
| 24 | UTF-8 JSON metadata, space-padded to a multiple of 4 bytes |
| … | gzip of the Int16 heights in cm (row by row, z then x) |
| … | tile index: per tile, u32 offset (from the start of the tile section) and u32 length |
| … | tiles, each gzipped on its own |

The file as a whole is not gzipped, because the tiles already are. A freshly generated planet's reader holds its tiles in memory but, like a decoded one, unpacks them only on `load` or `loadAll`. The decoded planet's `VolumeReader` starts with no tiles unpacked and keeps at most `TUNING.geology.maxTiles` of them.

- [ ] **Step 1: Write the failing test**

Replace `tests/blob/planetBlob.test.ts` with:

```ts
import { describe, expect, it } from 'vitest';
import { decodePlanet, encodePlanet, FORMAT_VERSION } from '../../src/blob/codec';
import { gunzip, gzip } from '../../src/blob/compress';
import { blobToPlanet, planetToBlob } from '../../src/blob/planetBlob';
import { generatePlanet } from '../../src/planetgen/generate';

const small = generatePlanet(48213, 'storm', { grid: { size: 512, spacing: 8 }, depth: 30, generatedAt: '2026-12-04T12:00:00.000Z' });
await small.volume.loadAll();
const encoded = await encodePlanet(small);
const u32 = (b: Uint8Array, at: number) => new DataView(b.buffer, b.byteOffset).getUint32(at, true);

describe('codec', () => {
  it('round-trips the metadata, heights and every cell', async () => {
    const back = await decodePlanet(encoded);
    expect(back.meta).toEqual(small.meta);
    expect(back.heights.data).toEqual(small.heights.data);
    await back.volume.loadAll();
    const { nx, nz, ny } = small.meta.geology.grid;
    const a = new Uint8Array(ny * 3), b = new Uint8Array(ny * 3);
    for (let ck = 0; ck < nz; ck += 3)
      for (let ci = 0; ci < nx; ci += 3) {
        small.volume.column(ci, ck, a);
        back.volume.column(ci, ck, b);
        expect(b).toEqual(a);
      }
  });

  it('unpacks tiles one at a time, on demand', async () => {
    const back = await decodePlanet(encoded);
    expect(back.volume.loadedCount).toBe(0);
    await back.volume.load([3]);
    expect(back.volume.isLoaded(3)).toBe(true);
    expect(back.volume.loadedCount).toBe(1);
  });

  it('starts with the magic and version and is not gzipped as a whole', () => {
    expect(String.fromCharCode(...encoded.slice(0, 4))).toBe('DCPL');
    expect(new DataView(encoded.buffer, encoded.byteOffset).getUint16(4, true)).toBe(FORMAT_VERSION);
    expect(FORMAT_VERSION).toBe(2);
  });

  it('rejects other files and other versions', async () => {
    const b = encoded.slice();
    b[0] = 0x58;
    await expect(decodePlanet(b)).rejects.toThrow(/not a planet blob/i);
    const newer = encoded.slice();
    new DataView(newer.buffer).setUint16(4, 3, true);
    await expect(decodePlanet(newer)).rejects.toThrow(/format version 3 is not supported/);
  });

  it('rejects an old version 1 file with a message to regenerate it', async () => {
    const v1 = new Uint8Array(20);
    v1.set([0x44, 0x43, 0x50, 0x4c, 1, 0]);
    await expect(blobToPlanet(await gzip(v1))).rejects.toThrow(/version 1 is not supported.*npm run gen/);
  });

  it('rejects truncated data', async () => {
    await expect(decodePlanet(encoded.slice(0, encoded.length - 10))).rejects.toThrow(/truncated or corrupt/i);
    await expect(decodePlanet(encoded.slice(0, 10))).rejects.toThrow(/truncated or corrupt/i);
  });

  it('reports a damaged tile when it is unpacked', async () => {
    const b = encoded.slice();
    const tiles = 24 + u32(b, 8) + u32(b, 12) + u32(b, 16);
    for (let i = 12; i < 40; i++) b[tiles + i] ^= 0x5a;
    const back = await decodePlanet(b);
    await expect(back.volume.load([0])).rejects.toThrow(/truncated or corrupt/i);
  });
});

describe('compression', () => {
  it('round-trips bytes', async () => {
    const raw = new Uint8Array(5000).map((_, i) => i % 7);
    const z = await gzip(raw);
    expect(z.length).toBeLessThan(raw.length);
    expect(await gunzip(z)).toEqual(raw);
  });
});

describe('planet blobs', () => {
  it('stores version 2 planets as encoded and reads them back', async () => {
    const blob = await planetToBlob(small);
    expect(blob).toEqual(encoded);
    expect((await blobToPlanet(blob)).meta).toEqual(small.meta);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/blob/planetBlob.test.ts`
Expected: FAIL (the codec still writes version 1 and reads `p.ore`).

- [ ] **Step 3: Rewrite the codec**

Replace `src/blob/codec.ts` with:

```ts
import { PLANET_TYPE_IDS } from '../data/planetTypes';
import { tileCount, VolumeReader, type TileSource } from '../geology/volume';
import type { PlanetData, PlanetMeta } from '../planetgen/generate';
import { HeightField } from '../planetgen/heightField';
import { gunzip, gzip } from './compress';

/** Bump when the byte layout changes. */
export const FORMAT_VERSION = 2;

const MAGIC = [0x44, 0x43, 0x50, 0x4c]; // "DCPL"
const HEADER = 24;

function corrupt(why: string): never {
  throw new Error(`Planet blob is truncated or corrupt: ${why}`);
}

/** Tiles read straight out of a version 2 blob, unzipped when asked for. */
export class BlobTileSource implements TileSource {
  constructor(private readonly bytes: Uint8Array, private readonly index: Uint32Array, private readonly base: number) {}

  get count(): number {
    return this.index.length / 2;
  }

  async raw(i: number): Promise<Uint8Array> {
    if (i < 0 || i >= this.count) throw new Error(`No tile ${i}`);
    const start = this.base + this.index[i * 2];
    try {
      return await gunzip(this.bytes.subarray(start, start + this.index[i * 2 + 1]));
    } catch {
      corrupt(`tile ${i} could not be unpacked`);
    }
  }
}

/**
 * Layout, little-endian: 0 magic "DCPL" · 4 u16 format version · 6 u16 reserved · 8 u32 metadata bytes ·
 * 12 u32 height bytes · 16 u32 index bytes · 20 u32 tile bytes, then UTF-8 JSON metadata (space-padded to a
 * multiple of 4), gzipped Int16 heights in cm (row by row, z then x), the tile index (u32 offset from the
 * start of the tiles, u32 length, per tile) and the tiles, each gzipped on its own.
 */
export async function encodePlanet(p: PlanetData): Promise<Uint8Array> {
  const raw = new TextEncoder().encode(JSON.stringify(p.meta));
  const metaLen = Math.ceil(raw.length / 4) * 4;
  const h = p.heights.data;
  const heightRaw = new Uint8Array(h.length * 2);
  const hv = new DataView(heightRaw.buffer);
  for (let i = 0; i < h.length; i++) hv.setInt16(i * 2, h[i], true);
  const heights = await gzip(heightRaw);
  const count = p.volume.source.count;
  const tiles: Uint8Array[] = [];
  for (let t = 0; t < count; t++) tiles.push(await gzip(await p.volume.source.raw(t)));
  const indexLen = count * 8;
  const tilesLen = tiles.reduce((n, t) => n + t.length, 0);

  const out = new Uint8Array(HEADER + metaLen + heights.length + indexLen + tilesLen);
  const v = new DataView(out.buffer);
  MAGIC.forEach((b, i) => v.setUint8(i, b));
  v.setUint16(4, FORMAT_VERSION, true);
  v.setUint32(8, metaLen, true);
  v.setUint32(12, heights.length, true);
  v.setUint32(16, indexLen, true);
  v.setUint32(20, tilesLen, true);
  out.set(raw, HEADER);
  out.fill(0x20, HEADER + raw.length, HEADER + metaLen);
  let o = HEADER + metaLen;
  out.set(heights, o);
  o += heights.length;
  let at = 0;
  tiles.forEach((t, i) => {
    v.setUint32(o + i * 8, at, true);
    v.setUint32(o + i * 8 + 4, t.length, true);
    at += t.length;
  });
  o += indexLen;
  for (const t of tiles) {
    out.set(t, o);
    o += t.length;
  }
  return out;
}

function checkMeta(m: unknown): PlanetMeta {
  const meta = m as PlanetMeta;
  if (!meta || typeof meta !== 'object') corrupt('metadata is not an object');
  if (typeof meta.id !== 'string' || !Number.isFinite(meta.seed)) corrupt('missing id or seed');
  if (!(PLANET_TYPE_IDS as string[]).includes(meta.typeId)) corrupt(`unknown planet type "${meta.typeId}"`);
  if (!(meta.size > 0) || !(meta.spacing > 0)) corrupt('bad size or spacing');
  if (!Array.isArray(meta.landingAreas) || !meta.stats) corrupt('missing landing areas or stats');
  if (!meta.geology?.grid || !Array.isArray(meta.geology.stack)) corrupt('missing geology');
  return meta;
}

function parseMeta(bytes: Uint8Array): PlanetMeta {
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    corrupt('metadata is not valid JSON');
  }
  return checkMeta(parsed);
}

export async function decodePlanet(bytes: Uint8Array): Promise<PlanetData> {
  if (bytes.length >= 4 && !MAGIC.every((b, i) => bytes[i] === b)) throw new Error('Not a planet blob (wrong magic bytes)');
  if (bytes.length < 8) corrupt('shorter than the header');
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = v.getUint16(4, true);
  if (version !== FORMAT_VERSION) {
    const again = version < FORMAT_VERSION ? ' Generate the planet again with npm run gen.' : '';
    throw new Error(`Planet blob format version ${version} is not supported (this build reads version ${FORMAT_VERSION}).${again}`);
  }
  if (bytes.length < HEADER) corrupt('shorter than the header');
  const metaLen = v.getUint32(8, true), heightLen = v.getUint32(12, true);
  const indexLen = v.getUint32(16, true), tilesLen = v.getUint32(20, true);
  if (HEADER + metaLen + heightLen + indexLen + tilesLen !== bytes.length) corrupt('section sizes do not match the data');
  const meta = parseMeta(bytes.subarray(HEADER, HEADER + metaLen));
  let o = HEADER + metaLen;

  let heightRaw: Uint8Array;
  try {
    heightRaw = await gunzip(bytes.subarray(o, o + heightLen));
  } catch {
    corrupt('the height grid could not be unpacked');
  }
  const n = Math.round(meta.size / meta.spacing) + 1;
  if (heightRaw.length !== n * n * 2) corrupt(`expected ${n * n} height samples`);
  const hv = new DataView(heightRaw.buffer, heightRaw.byteOffset, heightRaw.byteLength);
  const data = new Int16Array(n * n);
  for (let i = 0; i < data.length; i++) data[i] = hv.getInt16(i * 2, true);
  o += heightLen;

  const grid = meta.geology.grid;
  const count = tileCount(grid);
  if (indexLen !== count * 8) corrupt(`expected an index of ${count} tiles`);
  const index = new Uint32Array(count * 2);
  for (let i = 0; i < count * 2; i++) index[i] = v.getUint32(o + i * 4, true);
  for (let t = 0; t < count; t++) if (index[t * 2] + index[t * 2 + 1] > tilesLen) corrupt(`tile ${t} lies outside the file`);
  o += indexLen;

  return {
    meta,
    heights: new HeightField(meta.size, meta.spacing, data),
    volume: new VolumeReader(grid, new BlobTileSource(bytes, index, o)),
  };
}
```

- [ ] **Step 4: Update the blob helpers**

Replace `src/blob/planetBlob.ts` with:

```ts
import type { PlanetData } from '../planetgen/generate';
import { decodePlanet, encodePlanet } from './codec';
import { gunzip } from './compress';

/** A planet as stored. Version 2 blobs are not gzipped as a whole: their parts are compressed inside. */
export function planetToBlob(p: PlanetData): Promise<Uint8Array> {
  return encodePlanet(p);
}

/** Reads a stored planet. Old blobs were gzipped as a whole; they are unzipped so the version check can explain them. */
export async function blobToPlanet(bytes: Uint8Array): Promise<PlanetData> {
  const gzipped = bytes[0] === 0x1f && bytes[1] === 0x8b;
  return decodePlanet(gzipped ? await gunzip(bytes) : bytes);
}
```

- [ ] **Step 5: Run the tests**

Run: `npx vitest run tests/blob tests/store`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/blob tests/blob
git commit -m "feat: blob format version 2 with separately compressed volume tiles"
```

---

### Task 9: Command line tool, measurements and docs

**Files:**
- Create: `src/core/format.ts`, `tests/core/format.test.ts`
- Modify: `scripts/gen.ts`, `docs/design/underground-geology.md`, `README.md`
- Conditional (Step 6): `src/geology/volume.ts`, `scripts/gen.ts`, `scripts/genTiles.ts`

**Interfaces:**
- Consumes: `generatePlanet` with `onProgress` (Task 7); `planetToBlob` (Task 8); `material` (Task 1).
- Produces: `formatTonnes(t: number): string`, `formatVolume(m3: number): string` (used by the viewer in Task 11).

- [ ] **Step 1: Write the failing test**

Create `tests/core/format.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { formatTonnes, formatVolume } from '../../src/core/format';

describe('formatTonnes', () => {
  it('uses t, kt and Mt with sensible precision', () => {
    expect(formatTonnes(0)).toBe('0 t');
    expect(formatTonnes(640.4)).toBe('640 t');
    expect(formatTonnes(12_345)).toBe('12.3 kt');
    expect(formatTonnes(4_560_000)).toBe('4.56 Mt');
  });
});

describe('formatVolume', () => {
  it('uses m³ and thousands of m³', () => {
    expect(formatVolume(0)).toBe('none');
    expect(formatVolume(640)).toBe('640 m³');
    expect(formatVolume(1_280_000)).toBe('1,280k m³');
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/core/format.test.ts`
Expected: FAIL (module does not exist).

- [ ] **Step 3: Write the formatters**

Create `src/core/format.ts`:

```ts
/** Ore mass for people: 640 t, 12.3 kt, 4.56 Mt. */
export function formatTonnes(t: number): string {
  if (t >= 1e6) return `${(t / 1e6).toPrecision(3)} Mt`;
  if (t >= 1e4) return `${(t / 1e3).toPrecision(3)} kt`;
  return `${Math.round(t).toLocaleString('en-US')} t`;
}

/** Cave, gas and water volumes: none, 640 m³, 1,280k m³. */
export function formatVolume(m3: number): string {
  if (m3 <= 0) return 'none';
  if (m3 >= 1e5) return `${Math.round(m3 / 1e3).toLocaleString('en-US')}k m³`;
  return `${Math.round(m3).toLocaleString('en-US')} m³`;
}
```

Run: `npx vitest run tests/core/format.test.ts`
Expected: PASS.

- [ ] **Step 4: Update the command line tool**

In `scripts/gen.ts`:

1. Add these imports:
   ```ts
   import { formatTonnes, formatVolume } from '../src/core/format';
   import { material } from '../src/geology/materials';
   ```
2. Replace the whole `for (let n = 0; n < count; n++) { ... }` loop with:

```ts
for (let n = 0; n < count; n++) {
  const s = seed ?? randomSeed();
  const t0 = performance.now();
  const planet = generatePlanet(s, type, {
    onProgress: (done, total) => process.stdout.write(`\r  building the underground: tile ${done} of ${total}   `),
  });
  process.stdout.write('\r' + ' '.repeat(50) + '\r');
  const t1 = performance.now();
  const blob = await planetToBlob(planet);
  await store.put(planet.meta.id, blob);
  const t2 = performance.now();
  const m = planet.meta;
  const g = m.geology;
  const p = g.params;
  const st = m.stats;
  const res = PLANET_TYPES[m.typeId].resources;
  const kinds = (k: string) => g.intrusions.filter((i) => i.kind === k).length;
  console.log(`\n${m.id}  (${PLANET_TYPES[m.typeId].name})`);
  console.log(`  ${(blob.length / 1024 / 1024).toFixed(2)} MB → ${out}\\${m.id}.planet   generated in ${((t1 - t0) / 1000).toFixed(1)} s, saved in ${((t2 - t1) / 1000).toFixed(1)} s`);
  console.log(`  heights ${st.minHeight.toFixed(1)} to ${st.maxHeight.toFixed(1)} m, volume down to ${g.grid.yBottom} m (${g.grid.nx} × ${g.grid.nz} × ${g.grid.ny} cells)`);
  console.log(`  geology: ${p.composition}, ${p.age} billion years, tectonics ${p.tectonics}, volcanism ${p.volcanism}, water ${p.water}, impacts ${p.impacts}, ${p.heatGradient} °C per 100 m from ${p.surfaceTemp} °C`);
  console.log(`  layers, top down: ${g.stack.map((l) => `${material(l.material).name.toLowerCase()} ${l.thickness.toFixed(0)} m`).join(', ')}, then ${material(g.basement).name.toLowerCase()}`);
  console.log(`  ${g.faults.length} faults, ${kinds('pluton')} plutons, ${kinds('dike')} dikes, ${kinds('sill')} sills, ${g.craters.length} buried craters`);
  console.log(`  ore: ${formatTonnes(st.oreTonnes[2])} ${res[2]} (rare), ${formatTonnes(st.oreTonnes[1])} ${res[1]}, ${formatTonnes(st.oreTonnes[0])} ${res[0]} · deepest ${st.deepestOre.toFixed(0)} m`);
  console.log(`  caves ${formatVolume(st.caveVolume)} · gas ${formatVolume(st.gasVolume)} · water ${formatVolume(st.waterVolume)}`);
  for (const a of m.landingAreas) {
    const near = st.nearby[a.id];
    console.log(`  · ${a.name.padEnd(13)} ${DIFFICULTY_LABELS[a.difficulty].padEnd(9)} pad ${a.radius} m at (${a.x.toFixed(0)}, ${a.z.toFixed(0)})  within 150 m: ${formatTonnes(near[2])} rare, ${formatTonnes(near[1])} uncommon, ${formatTonnes(near[0])} common`);
  }
}
```

Run: `npx tsc --noEmit 2>&1 | grep -v "viewer/"`
Expected: no output. Only errors in `src/viewer/` and `tests/viewer/` remain; Task 11 fixes them.

- [ ] **Step 5: Measure all four planet types against the targets**

Run (each one takes a while; the times are what is being measured):

```bash
npm run gen -- --type moon --seed 1001
npm run gen -- --type storm --seed 1002
npm run gen -- --type asteroid --seed 1003
npm run gen -- --type giant --seed 1004
```

For each, write down the generation time, the blob size, the ore tonnes, and the cave, gas and water volumes. Check:

- The blob is at most 60 MB. If any planet is larger, **stop**: report the sizes and do not continue. The encoding needs rethinking before more is built on it.
- The ore and features are plausible: every type has common and uncommon ore; the giant has rare ore; the storm world has caves, gas and water; the moon and the asteroid have no water and no gas.
- Generation takes under 30 s. If any planet takes longer, do Step 6. Otherwise skip it.

Then measure one tile unpack, which must be under 30 ms. Create a scratch file outside the repo, `<scratchpad>/tile-time.ts`, where `<scratchpad>` is this session's scratchpad folder (never the project). Use absolute imports into the project:

```ts
import { readFile } from 'node:fs/promises';
import { blobToPlanet } from 'c:/Projects/Game/src/blob/planetBlob';

const p = await blobToPlanet(new Uint8Array(await readFile('c:/Projects/Game/planets/storm-1002.planet')));
const t0 = performance.now();
for (let t = 0; t < 20; t++) await p.volume.load([t * 7]);
console.log(`${((performance.now() - t0) / 20).toFixed(1)} ms per tile`);
```

Run: `npx vite-node <scratchpad>/tile-time.ts`
Expected: under 30 ms per tile.

- [ ] **Step 6 (only if a planet took over 30 s): build tiles in parallel in the command line tool**

Tiles are independent, so the CLI splits them across worker threads. Each worker builds a range of tiles with the same geology. The parent merges the stats and writes the same bytes the single-threaded path would.

1. In `src/geology/volume.ts`, split `buildVolume` into a ranged builder and a merge. Replace `export function buildVolume(...) { ... }` with:

```ts
/** Raw stats for a range of tiles, before rounding, so ranges can be added together. */
export interface PartialStats {
  oreTonnes: number[];
  nearby: Record<string, number[]>;
  deepestOre: number;
  caveVolume: number;
  gasVolume: number;
  waterVolume: number;
}

/** Fills tiles [from, to) and counts what they hold. */
export function buildTiles(
  g: GeologyMeta, heights: HeightField, areas: LandingArea[], from: number, to: number, onTile?: () => void,
): { tiles: Uint8Array[]; stats: PartialStats } {
  const { cell, ny, yTop } = g.grid;
  const c = newColumn(g), info = newCellInfo();
  const cells = new Uint8Array(ny * 3);
  const s: PartialStats = {
    oreTonnes: [0, 0, 0], nearby: Object.fromEntries(areas.map((a) => [a.id, [0, 0, 0]])),
    deepestOre: 0, caveVolume: 0, gasVolume: 0, waterVolume: 0,
  };
  const cellVolume = cell ** 3;
  const tiles: Uint8Array[] = [];
  for (let t = from; t < to; t++) {
    const { ci0, ck0, w, h } = tileRect(g.grid, t);
    const out = new ByteWriter();
    for (let ck = ck0; ck < ck0 + h; ck++)
      for (let ci = ci0; ci < ci0 + w; ci++) {
        fillColumn(g, heights, ci, ck, c, info, cells);
        encodeColumn(cells, ny, out);
        const near = areas.filter((a) => Math.hypot(a.x - c.x, a.z - c.z) <= T.planet.nearbyRadius);
        for (let j = 0; j < ny; j++) {
          const m = cells[j * 3], o = cells[j * 3 + 1];
          if (o) {
            const tier = oreTier(o) - 1;
            const tonnes = oreGrade(o) * T.geology.tonnesPerGrade;
            s.oreTonnes[tier] += tonnes;
            for (const a of near) s.nearby[a.id][tier] += tonnes;
            s.deepestOre = Math.max(s.deepestOre, c.surface - (yTop - (j + 0.5) * cell));
          }
          if (m === VOID) s.caveVolume += cellVolume;
          else if (m === GAS) s.gasVolume += cellVolume;
          else if (m === WATER || m === BRINE) s.waterVolume += cellVolume;
        }
      }
    tiles.push(out.bytes());
    onTile?.();
  }
  return { tiles, stats: s };
}

/** Adds partial stats in tile order and rounds them. */
export function finishStats(parts: PartialStats[]): VolumeStats {
  const sum = (pick: (p: PartialStats) => number[]) => [0, 1, 2].map((i) => Math.round(parts.reduce((n, p) => n + pick(p)[i], 0))) as TierTonnes;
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
): { tiles: Uint8Array[]; stats: VolumeStats } {
  const total = tileCount(g.grid);
  let done = 0;
  const { tiles, stats } = buildTiles(g, heights, areas, 0, total, () => onTile?.(++done, total));
  return { tiles, stats: finishStats([stats]) };
}
```

Summing floats per range can differ in the last bit from one running sum. `finishStats` rounds to whole tonnes, so the stats match. Check that with the volume test:

Run: `npx vitest run tests/geology/volume.test.ts`
Expected: PASS.

2. Add `generateParts(seed, typeId?, opts?)` to `src/planetgen/generate.ts`. It returns everything before the volume, so a caller can build the tiles its own way. Rewrite `generatePlanet` on top of it:

```ts
export interface PlanetParts {
  id: PlanetTypeId;
  heights: HeightField;
  landingAreas: LandingArea[];
  geology: GeologyMeta;
}

export function generateParts(seed: number, typeId?: PlanetTypeId, opts: GenerateOptions = {}): PlanetParts {
  const id = typeId ?? typeForSeed(seed);
  const type = PLANET_TYPES[id];
  const heights = generateHeights(seed, type, opts.grid);
  const landingAreas = chooseLandingAreas(heights, seed, type);
  flattenPads(heights, landingAreas);
  return { id, heights, landingAreas, geology: buildGeology(seed, type, heights, opts.depth) };
}

export function assemblePlanet(seed: number, parts: PlanetParts, tiles: Uint8Array[], stats: VolumeStats, generatedAt?: string): PlanetData {
  const { min, max } = parts.heights.minMax();
  return {
    meta: {
      id: planetId(parts.id, seed),
      seed,
      typeId: parts.id,
      generatorVersion: GENERATOR_VERSION,
      generatedAt: generatedAt ?? new Date().toISOString(),
      size: parts.heights.size,
      spacing: parts.heights.spacing,
      stats: { minHeight: min, maxHeight: max, ...stats },
      landingAreas: parts.landingAreas,
      geology: parts.geology,
    },
    heights: parts.heights,
    volume: new VolumeReader(parts.geology.grid, new MemoryTileSource(tiles), Infinity),
  };
}

export function generatePlanet(seed: number, typeId?: PlanetTypeId, opts: GenerateOptions = {}): PlanetData {
  const parts = generateParts(seed, typeId, opts);
  const { tiles, stats } = buildVolume(parts.geology, parts.heights, parts.landingAreas, opts.onProgress);
  return assemblePlanet(seed, parts, tiles, stats, opts.generatedAt);
}
```

3. Create `scripts/genTiles.ts`, the worker. It rebuilds the same parts from the seed, which is deterministic and takes about a second, so there is no need to send the heights across:

```ts
import { parentPort, workerData } from 'node:worker_threads';
import { buildTiles } from '../src/geology/volume';
import { generateParts } from '../src/planetgen/generate';

const { seed, typeId, from, to } = workerData as { seed: number; typeId: string; from: number; to: number };
const parts = generateParts(seed, typeId as never);
const result = buildTiles(parts.geology, parts.heights, parts.landingAreas, from, to, () => parentPort!.postMessage({ tile: true }));
parentPort!.postMessage({ done: result }, result.tiles.map((t) => t.buffer as ArrayBuffer));
```

4. In `scripts/gen.ts`, build through workers. Add the imports:

```ts
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { finishStats, tileCount, type PartialStats } from '../src/geology/volume';
import { assemblePlanet, generateParts } from '../src/planetgen/generate';
```

and add this function above the loop:

```ts
async function generateFast(s: number, typeId: PlanetTypeId | undefined) {
  const parts = generateParts(s, typeId);
  const total = tileCount(parts.geology.grid);
  const workers = Math.max(1, Math.min(availableParallelism() - 1, 16));
  const per = Math.ceil(total / workers);
  let done = 0;
  const ranges = Array.from({ length: workers }, (_, w) => [w * per, Math.min(total, (w + 1) * per)]).filter(([a, b]) => a < b);
  const results = await Promise.all(ranges.map(([from, to]) => new Promise<{ tiles: Uint8Array[]; stats: PartialStats }>((ok, fail) => {
    const w = new Worker(new URL('./genTiles.ts', import.meta.url), {
      workerData: { seed: s, typeId: parts.id, from, to },
      execArgv: ['--import', 'tsx'],
    });
    w.on('message', (m) => {
      if (m.tile) process.stdout.write(`\r  building the underground: tile ${++done} of ${total}   `);
      if (m.done) ok({ tiles: m.done.tiles.map((t: Uint8Array) => new Uint8Array(t)), stats: m.done.stats });
    });
    w.on('error', fail);
  })));
  return assemblePlanet(s, parts, results.flatMap((r) => r.tiles), finishStats(results.map((r) => r.stats)));
}
```

Replace `const planet = generatePlanet(s, type, { onProgress: ... });` with `const planet = await generateFast(s, type);`.

Node workers cannot load TypeScript by themselves, so the worker is started with the `tsx` loader. Install it: `npm install --save-dev tsx`. Before this step was needed, the CLI ran on `vite-node` alone.

Run: `npm run gen -- --type giant --seed 1004` twice, with `--out <scratchpad>/a` and then `--out <scratchpad>/b`. Compare the blobs: they differ only in the `generatedAt` text, and the sizes are equal. Then run all four seeds from Step 5 again.
Expected: each under 30 s.

- [ ] **Step 7: Update the spec and README to match what was built**

In `docs/design/underground-geology.md`:

- Section 7, the **Stats** paragraph, becomes: "**Stats** change from lump counts to: tonnes of ore per tier, the deepest ore, the volume of open caves, of gas and of water (m³), and the ore tonnes within 150 m of each landing area."
- Section 7, the Metadata row: replace "layer list, legend of materials" with "the planet's whole geology (layers, faults, intrusions, buried craters, water table, volume grid)". Material codes are fixed in `src/geology/materials.ts` and change only with the format version, so the blob carries no legend.
- Section 10, the line "average ore grade higher near intrusions than far from them;" becomes: "rare ore only in contact with intrusions (skarn, the base of mafic plutons) or in impact breccia;".
- Section 11, add a line: "Measured (generator version 2): " followed by the four planets' generation times and blob sizes from Step 5, for example `moon 1001: 19 s, 31 MB`.

In `README.md`, update the planet generation section:

- What `npm run gen` prints now: geology summary, ore tonnes, caves, gas, water.
- That a planet takes up to about half a minute to generate and is 25 to 45 MB.
- That blobs made before this change (format version 1) no longer open and need generating again.

- [ ] **Step 8: Commit**

```bash
git add src/core/format.ts tests/core/format.test.ts scripts docs/design/underground-geology.md README.md
git add -A src/geology/volume.ts src/planetgen/generate.ts package.json package-lock.json
git commit -m "feat: report geology, ore tonnes and hazards from the planet generator"
```

---
### Task 10: Underground renderers for the viewer

**Files:**
- Create: `src/viewer/geoRender.ts`
- Test: `tests/viewer/geoRender.test.ts`

**Interfaces:**
- Consumes: `VolumeReader` (Task 6); `GeologyMeta` (Task 5); `evalCell`, `prepareColumn`, `newColumn`, `newCellInfo` (Task 5); `temperatureAt` (Task 7); `material`, `oreTier`, `oreGrade`, flags (Task 1); `Raster` (`src/viewer/mapRender.ts`); `HeightField`.
- Produces (all pure, no DOM):
  - `type OreColors = readonly [number, number, number]` (common, uncommon, rare).
  - `type SliceMode = 'rock' | 'ore' | 'hazard'`, `BACKGROUND`.
  - `interface SectionLine { ax; az; bx; bz }`.
  - `cellColor(material, ore, flags, mode, colors): number`.
  - `oreOverview(vol, colors): Raster`: one pixel per column, the column's richest ore, transparent where it has none.
  - `bedrockMap(vol): Raster`: one pixel per column, the first solid rock below the regolith.
  - `renderDepthSlice(vol, heights, depth, mode, colors): Raster`: a cut at `depth` metres below the local surface.
  - `renderSection(vol, line, mode, colors): { raster; length; samples }`: one pixel column per 4 m along the line, one row per cell, top row = `grid.yTop`.
  - `interface LogEntry { top; bottom; rock; ore }` and `columnLog(vol, heights, x, z, names): LogEntry[]`: the column as a drill log, in metres below the surface.
  - `interface OreCell { x; y; z; tier; grade }` and `collectOreCells(vol, cx, cz, radius, limit = 20000): OreCell[]`.
  - `interface CellDescription { rock; ore; hazards; hardness; temperature; depth }` and `describeCell(g, vol, heights, names, x, y, z): CellDescription | null` (null above the ground or where the tile is not loaded).

All of these read the volume through the `VolumeReader`, so they show exactly what is stored. In Plan 2 they will also show the player's digging. Columns whose tiles are not loaded draw as background.

- [ ] **Step 1: Write the failing test**

Create `tests/viewer/geoRender.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { AIR, GAS, FLAG_FRACTURED, REGOLITH, SANDSTONE, material, oreGrade, oreTier, packOre } from '../../src/geology/materials';
import { generatePlanet } from '../../src/planetgen/generate';
import type { Raster } from '../../src/viewer/mapRender';
import {
  BACKGROUND, bedrockMap, cellColor, collectOreCells, columnLog, describeCell, oreOverview, renderDepthSlice, renderSection,
  type OreColors,
} from '../../src/viewer/geoRender';

const p = generatePlanet(7, 'giant', { grid: { size: 512, spacing: 8 }, depth: 60, generatedAt: '2026-12-04T12:00:00.000Z' });
await p.volume.loadAll();
const g = p.meta.geology.grid;
const colors: OreColors = [0x112233, 0x445566, 0x778899];
const names = ['Carbon', 'Sulfur', 'Core diamond'] as const;
const px = (r: Raster, i: number, k: number) => {
  const o = (k * r.width + i) * 4;
  return (r.data[o] << 16) | (r.data[o + 1] << 8) | r.data[o + 2];
};
const alpha = (r: Raster, i: number, k: number) => r.data[(k * r.width + i) * 4 + 3];
const col = new Uint8Array(g.ny * 3);

describe('cellColor', () => {
  it('colours rock, ore and hazards by mode', () => {
    expect(cellColor(AIR, 0, 0, 'rock', colors)).toBe(BACKGROUND);
    expect(cellColor(SANDSTONE, 0, 0, 'rock', colors)).toBe(material(SANDSTONE).color);
    expect(cellColor(SANDSTONE, packOre(3, 15), 0, 'ore', colors)).toBe(colors[2]);
    expect(cellColor(GAS, 0, 0, 'hazard', colors)).not.toBe(cellColor(SANDSTONE, 0, 0, 'hazard', colors));
    expect(cellColor(SANDSTONE, 0, FLAG_FRACTURED, 'hazard', colors)).not.toBe(cellColor(SANDSTONE, 0, 0, 'hazard', colors));
  });
});

describe('maps', () => {
  it('shows the richest ore of each column and nothing where there is none', () => {
    const r = oreOverview(p.volume, colors);
    expect([r.width, r.height]).toEqual([g.nx, g.nz]);
    for (let ck = 0; ck < g.nz; ck += 5)
      for (let ci = 0; ci < g.nx; ci += 5) {
        p.volume.column(ci, ck, col);
        let best = 0;
        for (let j = 0; j < g.ny; j++) best = Math.max(best, oreTier(col[j * 3 + 1]));
        expect(alpha(r, ci, ck) > 0).toBe(best > 0);
        if (best) expect(px(r, ci, ck)).toBe(colors[best - 1]);
      }
  });

  it('shows the first solid rock under the regolith', () => {
    const r = bedrockMap(p.volume);
    p.volume.column(30, 40, col);
    let j = 0;
    while (j < g.ny && (!material(col[j * 3]).solid || col[j * 3] === REGOLITH)) j++;
    expect(px(r, 30, 40)).toBe(material(col[j * 3]).color);
  });

  it('cuts a depth slice below the local surface', () => {
    const r = renderDepthSlice(p.volume, p.heights, 40, 'rock', colors);
    expect([r.width, r.height]).toEqual([g.nx, g.nz]);
    const one = new Uint8Array(3);
    for (const [ci, ck] of [[10, 10], [64, 90], [120, 3]]) {
      const x = (ci + 0.5) * g.cell, z = (ck + 0.5) * g.cell;
      p.volume.cellAt(x, p.heights.height(x, z) - 40, z, one);
      expect(px(r, ci, ck)).toBe(cellColor(one[0], one[1], one[2], 'rock', colors));
    }
  });
});

describe('renderSection', () => {
  it('draws one pixel column per cell along the line and one row per cell', () => {
    const line = { ax: 10, az: 100, bx: 410, bz: 400 };
    const { raster, length, samples } = renderSection(p.volume, line, 'rock', colors);
    expect(length).toBeCloseTo(500, 6);
    expect(samples).toBe(126);
    expect([raster.width, raster.height]).toEqual([samples, g.ny]);
    for (const s of [0, 60, 125]) {
      const t = s / (samples - 1);
      const ci = Math.floor((line.ax + (line.bx - line.ax) * t) / g.cell), ck = Math.floor((line.az + (line.bz - line.az) * t) / g.cell);
      p.volume.column(ci, ck, col);
      for (const j of [0, 10, g.ny - 1]) expect(px(raster, s, j)).toBe(cellColor(col[j * 3], col[j * 3 + 1], col[j * 3 + 2], 'rock', colors));
    }
  });
});

describe('columnLog', () => {
  it('lists the column from the surface down without gaps', () => {
    const log = columnLog(p.volume, p.heights, 200, 200, names);
    expect(log[0].top).toBe(0);
    for (let i = 1; i < log.length; i++) expect(log[i].top).toBe(log[i - 1].bottom);
    expect(log.at(-1)!.bottom).toBeGreaterThanOrEqual(60);
    expect(log.some((e) => e.rock === 'Air')).toBe(false);
  });
});

describe('collectOreCells', () => {
  it('returns real ore cells inside the radius, keeping the richest when over the limit', () => {
    const all = collectOreCells(p.volume, 256, 256, 200);
    expect(all.length).toBeGreaterThan(0);
    const one = new Uint8Array(3);
    for (const c of all.slice(0, 200)) {
      expect(Math.hypot(c.x - 256, c.z - 256)).toBeLessThanOrEqual(200 + g.cell);
      p.volume.cellAt(c.x, c.y, c.z, one);
      expect([oreTier(one[1]), oreGrade(one[1])]).toEqual([c.tier, c.grade]);
    }
    const few = collectOreCells(p.volume, 256, 256, 200, 10);
    expect(few.length).toBe(Math.min(10, all.length));
    const rank = (c: { tier: number; grade: number }) => c.tier * 16 + c.grade;
    const cutoff = [...all].map(rank).sort((a, b) => b - a)[few.length - 1];
    for (const c of few) expect(rank(c)).toBeGreaterThanOrEqual(cutoff);
  });
});

describe('describeCell', () => {
  it('describes the rock under the cursor and nothing in the air', () => {
    const x = 300, z = 220, surface = p.heights.height(x, z);
    expect(describeCell(p.meta.geology, p.volume, p.heights, names, x, surface + 20, z)).toBeNull();
    const d = describeCell(p.meta.geology, p.volume, p.heights, names, x, surface - 30, z)!;
    const one = new Uint8Array(3);
    p.volume.cellAt(x, surface - 30, z, one);
    expect(d.rock).toBe(material(one[0]).name);
    expect(d.hardness).toBe(material(one[0]).hardness);
    expect(d.depth).toBeCloseTo(30, 6);
    expect(d.temperature).toBeGreaterThanOrEqual(Math.floor(p.meta.geology.params.surfaceTemp));
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/viewer/geoRender.test.ts`
Expected: FAIL (module does not exist).

- [ ] **Step 3: Write the renderers**

Create `src/viewer/geoRender.ts`:

```ts
import { evalCell, newCellInfo, newColumn, prepareColumn } from '../geology/column';
import {
  AIR, BRINE, FLAG_FRACTURED, FLAG_PRESSURE, GAS, REGOLITH, VOID, WATER, material, oreGrade, oreTier,
} from '../geology/materials';
import type { GeologyMeta } from '../geology/model';
import { temperatureAt } from '../geology/temperature';
import type { VolumeReader } from '../geology/volume';
import type { HeightField } from '../planetgen/heightField';
import type { Raster } from './mapRender';

/** Colours of the planet's common, uncommon and rare resources. */
export type OreColors = readonly [number, number, number];
export type SliceMode = 'rock' | 'ore' | 'hazard';
export const BACKGROUND = 0x0d111c;

export interface SectionLine {
  ax: number;
  az: number;
  bx: number;
  bz: number;
}

const GREY = 0x2a2f3a;

function mix(a: number, b: number, t: number): number {
  const ch = (s: number) => Math.round(((a >> s) & 255) + ((((b >> s) & 255) - ((a >> s) & 255)) * t));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

export function cellColor(m: number, ore: number, flags: number, mode: SliceMode, colors: OreColors): number {
  if (m === AIR) return BACKGROUND;
  const base = material(m).color;
  const tier = oreTier(ore);
  if (mode === 'rock') return tier ? mix(base, colors[tier - 1], 0.45 + (oreGrade(ore) / 15) * 0.55) : base;
  const grey = mix(base, GREY, 0.8);
  if (mode === 'ore') return tier ? colors[tier - 1] : material(m).solid ? grey : mix(base, BACKGROUND, 0.6);
  if (m === VOID) return 0x000000;
  if (m === GAS || m === WATER || m === BRINE) return flags & FLAG_PRESSURE ? mix(base, 0xff3355, 0.45) : base;
  if (flags & FLAG_FRACTURED) return mix(grey, 0xff9a62, 0.5);
  return grey;
}

function raster(width: number, height: number): Raster {
  return { width, height, data: new Uint8ClampedArray(width * height * 4) };
}

function put(r: Raster, i: number, k: number, rgb: number, a = 255): void {
  const o = (k * r.width + i) * 4;
  r.data[o] = (rgb >> 16) & 255;
  r.data[o + 1] = (rgb >> 8) & 255;
  r.data[o + 2] = rgb & 255;
  r.data[o + 3] = a;
}

const ALPHA = [0, 170, 220, 255];

/** One pixel per column: the colour of its richest ore (highest tier, then grade), transparent where it has none. */
export function oreOverview(vol: VolumeReader, colors: OreColors): Raster {
  const { nx, nz, ny } = vol.grid;
  const r = raster(nx, nz);
  const col = new Uint8Array(ny * 3);
  for (let ck = 0; ck < nz; ck++)
    for (let ci = 0; ci < nx; ci++) {
      if (!vol.column(ci, ck, col)) continue;
      let best = 0;
      for (let j = 0; j < ny; j++) {
        const o = col[j * 3 + 1];
        if (o) best = Math.max(best, oreTier(o) * 16 + oreGrade(o));
      }
      if (best) put(r, ci, ck, colors[(best >> 4) - 1], ALPHA[best >> 4]);
    }
  return r;
}

/** One pixel per column: the first solid rock below the regolith. */
export function bedrockMap(vol: VolumeReader): Raster {
  const { nx, nz, ny } = vol.grid;
  const r = raster(nx, nz);
  const col = new Uint8Array(ny * 3);
  for (let ck = 0; ck < nz; ck++)
    for (let ci = 0; ci < nx; ci++) {
      if (!vol.column(ci, ck, col)) continue;
      for (let j = 0; j < ny; j++) {
        const m = col[j * 3];
        if (m !== REGOLITH && material(m).solid) {
          put(r, ci, ck, material(m).color);
          break;
        }
      }
    }
  return r;
}

/** A horizontal map of the cells `depth` metres below the local surface. */
export function renderDepthSlice(vol: VolumeReader, heights: HeightField, depth: number, mode: SliceMode, colors: OreColors): Raster {
  const { nx, nz, cell } = vol.grid;
  const r = raster(nx, nz);
  const one = new Uint8Array(3);
  for (let ck = 0; ck < nz; ck++)
    for (let ci = 0; ci < nx; ci++) {
      const x = (ci + 0.5) * cell, z = (ck + 0.5) * cell;
      const ok = vol.cellAt(x, heights.height(x, z) - depth, z, one);
      put(r, ci, ck, ok ? cellColor(one[0], one[1], one[2], mode, colors) : BACKGROUND);
    }
  return r;
}

/** A vertical cut along a line: one pixel column per cell length, one row per cell, top row at grid.yTop. */
export function renderSection(vol: VolumeReader, line: SectionLine, mode: SliceMode, colors: OreColors): { raster: Raster; length: number; samples: number } {
  const { ny, cell } = vol.grid;
  const length = Math.hypot(line.bx - line.ax, line.bz - line.az);
  const samples = Math.max(2, Math.round(length / cell) + 1);
  const r = raster(samples, ny);
  const col = new Uint8Array(ny * 3);
  for (let s = 0; s < samples; s++) {
    const t = s / (samples - 1);
    const ci = Math.floor((line.ax + (line.bx - line.ax) * t) / cell), ck = Math.floor((line.az + (line.bz - line.az) * t) / cell);
    const ok = vol.column(ci, ck, col);
    for (let j = 0; j < ny; j++) put(r, s, j, ok ? cellColor(col[j * 3], col[j * 3 + 1], col[j * 3 + 2], mode, colors) : BACKGROUND);
  }
  return { raster: r, length, samples };
}

export interface LogEntry {
  /** Metres below the surface. */
  top: number;
  bottom: number;
  rock: string;
  /** For example "Sulfur up to grade 9", or null. */
  ore: string | null;
}

/** The column under (x, z) as a drill log: runs of the same rock and ore tier, in whole metres below the surface. */
export function columnLog(vol: VolumeReader, heights: HeightField, x: number, z: number, names: readonly string[]): LogEntry[] {
  const { ny, cell, yTop } = vol.grid;
  const col = new Uint8Array(ny * 3);
  if (!vol.column(Math.floor(x / cell), Math.floor(z / cell), col)) return [];
  const surface = heights.height(x, z);
  const out: (LogEntry & { m: number; tier: number; grade: number })[] = [];
  for (let j = 0; j < ny; j++) {
    const m = col[j * 3];
    if (m === AIR) continue;
    const tier = oreTier(col[j * 3 + 1]), grade = oreGrade(col[j * 3 + 1]);
    const bottom = Math.round(surface - (yTop - (j + 1) * cell));
    const last = out.at(-1);
    if (last && last.m === m && last.tier === tier) {
      last.bottom = bottom;
      last.grade = Math.max(last.grade, grade);
    } else {
      out.push({ top: last ? last.bottom : 0, bottom, rock: material(m).name, ore: null, m, tier, grade });
    }
  }
  return out
    .filter((e) => e.bottom > e.top)
    .map((e, i, all) => ({
      top: i === 0 ? 0 : all[i - 1].bottom,
      bottom: e.bottom,
      rock: e.rock,
      ore: e.tier ? `${names[e.tier - 1]} up to grade ${e.grade}` : null,
    }));
}

export interface OreCell {
  x: number;
  y: number;
  z: number;
  tier: number;
  grade: number;
}

/** Ore cells (their centres) in columns within `radius` of (cx, cz); the richest `limit` of them. */
export function collectOreCells(vol: VolumeReader, cx: number, cz: number, radius: number, limit = 20000): OreCell[] {
  const { cell, ny, yTop, nx, nz } = vol.grid;
  const col = new Uint8Array(ny * 3);
  const out: OreCell[] = [];
  const c0 = Math.max(0, Math.floor((cx - radius) / cell)), c1 = Math.min(nx - 1, Math.floor((cx + radius) / cell));
  const k0 = Math.max(0, Math.floor((cz - radius) / cell)), k1 = Math.min(nz - 1, Math.floor((cz + radius) / cell));
  for (let ck = k0; ck <= k1; ck++)
    for (let ci = c0; ci <= c1; ci++) {
      const x = (ci + 0.5) * cell, z = (ck + 0.5) * cell;
      if (Math.hypot(x - cx, z - cz) > radius || !vol.column(ci, ck, col)) continue;
      for (let j = 0; j < ny; j++) {
        const o = col[j * 3 + 1];
        if (o) out.push({ x, y: yTop - (j + 0.5) * cell, z, tier: oreTier(o), grade: oreGrade(o) });
      }
    }
  if (out.length <= limit) return out;
  return out.sort((a, b) => b.tier * 16 + b.grade - (a.tier * 16 + a.grade)).slice(0, limit);
}

export interface CellDescription {
  rock: string;
  ore: string | null;
  hazards: string[];
  /** Drill tier needed. */
  hardness: number;
  /** °C, rounded. */
  temperature: number;
  depth: number;
}

/** What is at a point: rock, ore, hazards, drill tier and temperature. Null in the air or where the tile is not loaded. */
export function describeCell(
  g: GeologyMeta, vol: VolumeReader, heights: HeightField, names: readonly string[], x: number, y: number, z: number,
): CellDescription | null {
  const one = new Uint8Array(3);
  if (!vol.cellAt(x, y, z, one) || one[0] === AIR) return null;
  const [m, ore, flags] = one;
  const depth = heights.height(x, z) - y;
  const c = newColumn(g);
  prepareColumn(g, heights, x, z, c);
  const info = evalCell(g, c, y, newCellInfo());
  const hazards: string[] = [];
  if (m === GAS) hazards.push('Gas pocket');
  if (m === WATER) hazards.push('Water');
  if (m === BRINE) hazards.push('Brine');
  if (m === VOID) hazards.push('Open cave');
  if (flags & FLAG_PRESSURE) hazards.push('High pressure');
  if (flags & FLAG_FRACTURED) hazards.push('Fractured rock, may collapse');
  const tier = oreTier(ore);
  return {
    rock: material(m).name,
    ore: tier ? `${names[tier - 1]} · grade ${oreGrade(ore)}` : null,
    hazards,
    hardness: material(m).hardness,
    temperature: Math.round(temperatureAt(g.params, depth, info.intrusionDist)),
    depth,
  };
}
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run tests/viewer/geoRender.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/viewer/geoRender.ts tests/viewer/geoRender.test.ts
git commit -m "feat: render underground maps, sections and drill logs for the viewer"
```

---

### Task 11: Viewer: underground tabs, inspector and generation in a worker

**Files:**
- Modify: `src/viewer/model.ts`, `tests/viewer/model.test.ts`, `src/viewer/view3d.ts`, `viewer.html`, `src/viewer/viewer.css`
- Rewrite: `src/viewer/mapView.ts`, `src/viewer/table.ts`, `src/viewer/main.ts`
- Create: `src/viewer/genWorker.ts`

**Interfaces:**
- Consumes: everything from Task 10; `formatTonnes`, `formatVolume` (Task 9); `PlanetData` with `volume` (Task 7); `blobToPlanet` (Task 8).
- Produces from `model.ts`:
  - `type Selection = { kind: 'area'; id } | { kind: 'point'; x; z } | null`.
  - `TIER_NAMES` (index = tier − 1), `resourcesOf(p)`, `oreColors(p)`, `selectionPoint(p, sel)`, `nearestArea`.
  - `aimedPoint(points, eye, dir, maxDist, maxAngle)`, which replaces `aimedLump`.
- Produces from `mapView.ts`: `rasterCanvas(r)`, `MapView` with `setPlanet`, `setOverlays`, `setSlice`, `setLine`, `setLineMode`, `onLine`, `select`, `fit`, `zoom`, `centre`, `setLayers`.
- Produces from `view3d.ts`: `open(p, cx, cz, ghost, ore: OreCell[], colors: OreColors, names: readonly string[])`.

What the user sees:

- **Tabs:** Map, Section, Depth slice, Table. Section and Depth slice stay disabled until the underground is unpacked; the status line shows the percentage meanwhile.
- **Map layers:** height shading, landing areas, richest ore (one pixel per 4 m column), bedrock geology, slope.
- **Map clicks:** clicking a landing area selects it; clicking elsewhere selects that point. The inspector then shows its drill log and a "Section through here" button.
- **Depth slice:** a bar over the map with a depth slider (4 to 500 m below the surface) and Rock, Ore and Hazards modes. Hovering shows the cursor card.
- **Section:** clicking two points on the map draws the line, and the section appears under the map with the same three modes. Hovering it shows the cursor card. The vertical scale is stretched up to 4 times so thin layers stay visible, and the bar says by how much.
- **Cursor card:** rock, depth, ore and grade, hazards, drill tier and temperature.
- **Generate new:** runs in a worker with a progress percentage, so the page stays responsive.

There are no unit tests for DOM code in this project (the existing viewer follows the same rule). `model.ts` keeps its tests, and Task 12 checks the rest in a real browser.

- [ ] **Step 1: Update the model tests**

Replace `tests/viewer/model.test.ts` with:

```ts
import { describe, expect, it } from 'vitest';
import type { PlanetData } from '../../src/planetgen/generate';
import { aimedPoint, selectionPoint } from '../../src/viewer/model';

const pt = (x: number, y: number, z: number) => ({ x, y, z });
const eye = { x: 0, y: 0, z: 0 };
const north = { x: 0, y: 0, z: -1 };

describe('aimedPoint', () => {
  it('picks the point closest to the line of sight', () => {
    expect(aimedPoint([pt(3, 0, -20), pt(0.5, 0, -30), pt(0, 0, 20)], eye, north, 80, 0.1)).toBe(1);
  });

  it('ignores points outside the angle or the distance', () => {
    expect(aimedPoint([pt(10, 0, -10)], eye, north, 80, 0.1)).toBe(-1);
    expect(aimedPoint([pt(0, 0, -90)], eye, north, 80, 0.1)).toBe(-1);
    expect(aimedPoint([], eye, north, 80, 0.1)).toBe(-1);
  });

  it('works looking up and down', () => {
    expect(aimedPoint([pt(0, -10, 0), pt(0, 10, 0)], eye, { x: 0, y: -1, z: 0 }, 80, 0.1)).toBe(0);
  });
});

describe('selectionPoint', () => {
  const p = { meta: { landingAreas: [{ id: 'la-0', x: 10, z: 20 }] } } as unknown as PlanetData;
  it('finds landing areas and points', () => {
    expect(selectionPoint(p, { kind: 'area', id: 'la-0' })).toEqual({ x: 10, z: 20 });
    expect(selectionPoint(p, { kind: 'area', id: 'nope' })).toBeNull();
    expect(selectionPoint(p, { kind: 'point', x: 5, z: 6 })).toEqual({ x: 5, z: 6 });
    expect(selectionPoint(p, null)).toBeNull();
  });
});
```

Run: `npx vitest run tests/viewer/model.test.ts`
Expected: FAIL (`aimedPoint` is not exported).

- [ ] **Step 2: Rewrite the model**

Replace `src/viewer/model.ts` with:

```ts
import { PLANET_TYPES, type PlanetType } from '../data/planetTypes';
import { resource, type ResourceDef } from '../data/resources';
import type { PlanetData } from '../planetgen/generate';
import type { LandingArea } from '../planetgen/landing';
import type { OreColors } from './geoRender';

export type Selection = { kind: 'area'; id: string } | { kind: 'point'; x: number; z: number } | null;

/** Indexed by ore tier − 1. */
export const TIER_NAMES = ['Common', 'Uncommon', 'Rare'] as const;
export const DIFFICULTY_COLORS = ['#7dff9a', '#ffd166', '#ff9a62', '#ff5c7a'] as const;

export const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

export function typeOf(p: PlanetData): PlanetType {
  return PLANET_TYPES[p.meta.typeId];
}

/** The planet's common, uncommon and rare resources. */
export function resourcesOf(p: PlanetData): [ResourceDef, ResourceDef, ResourceDef] {
  const [a, b, c] = typeOf(p).resources.map((id) => resource(id));
  return [a, b, c];
}

export function oreColors(p: PlanetData): OreColors {
  const [a, b, c] = resourcesOf(p);
  return [a.color, b.color, c.color];
}

export function nearestArea(p: PlanetData, x: number, z: number): { area: LandingArea; dist: number } | null {
  let best: { area: LandingArea; dist: number } | null = null;
  for (const a of p.meta.landingAreas) {
    const dist = Math.hypot(a.x - x, a.z - z);
    if (!best || dist < best.dist) best = { area: a, dist };
  }
  return best;
}

export function selectionPoint(p: PlanetData, sel: Selection): { x: number; z: number } | null {
  if (!sel) return null;
  if (sel.kind === 'point') return { x: sel.x, z: sel.z };
  const a = p.meta.landingAreas.find((l) => l.id === sel.id);
  return a ? { x: a.x, z: a.z } : null;
}

/**
 * The point closest to a line of sight: within maxDist metres and maxAngle radians of the direction.
 * `dir` must be a unit vector. Returns the point's index, or -1.
 */
export function aimedPoint(
  points: readonly { x: number; y: number; z: number }[],
  eye: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  maxDist: number,
  maxAngle: number,
): number {
  let best = -1, bestCos = Math.cos(maxAngle);
  points.forEach((o, i) => {
    const dx = o.x - eye.x, dy = o.y - eye.y, dz = o.z - eye.z;
    if (Math.abs(dx) > maxDist || Math.abs(dz) > maxDist) return;
    const d = Math.hypot(dx, dy, dz);
    if (d > maxDist || d < 1e-6) return;
    const cos = (dx * dir.x + dy * dir.y + dz * dir.z) / d;
    if (cos > bestCos) {
      bestCos = cos;
      best = i;
    }
  });
  return best;
}
```

`PlanetType.resources` is typed `[string, string, string]`, ordered common, uncommon, rare.

Run: `npx vitest run tests/viewer/model.test.ts`
Expected: PASS.

- [ ] **Step 3: Rewrite the map view**

Replace `src/viewer/mapView.ts` with:

```ts
import { TUNING as T } from '../data/tuning';
import type { PlanetData } from '../planetgen/generate';
import type { SectionLine } from './geoRender';
import { shadeHeights, slopeMask, type Raster } from './mapRender';
import { DIFFICULTY_COLORS, selectionPoint, typeOf, type Selection } from './model';

export interface MapLayers {
  shading: boolean;
  areas: boolean;
  ore: boolean;
  geology: boolean;
  slope: boolean;
}

export interface HoverInfo {
  x: number;
  z: number;
  height: number;
  slope: number;
  inside: boolean;
}

export function rasterCanvas(r: Raster): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = r.width;
  c.height = r.height;
  c.getContext('2d')!.putImageData(new ImageData(r.data as Uint8ClampedArray<ArrayBuffer>, r.width, r.height), 0, 0);
  return c;
}

/**
 * Top-down map: hill-shaded heights or a depth slice, geology and ore overlays, landing areas and a section line.
 * Drag to pan, wheel to zoom, click to pick (or, in line mode, to set the ends of the section line).
 */
export class MapView {
  layers: MapLayers = { shading: true, areas: true, ore: true, geology: false, slope: false };
  onLine: (l: SectionLine) => void = () => {};
  private planet: PlanetData | null = null;
  private base: HTMLCanvasElement | null = null;
  private slope: HTMLCanvasElement | null = null;
  private oreLayer: HTMLCanvasElement | null = null;
  private geoLayer: HTMLCanvasElement | null = null;
  private slice: HTMLCanvasElement | null = null;
  private selection: Selection = null;
  private lineMode = false;
  private line: SectionLine | null = null;
  private lineStart: { x: number; z: number } | null = null;
  private cursor: { x: number; z: number } | null = null;
  /** Screen pixels per metre, and the screen position of world (0, 0). */
  private scale = 1;
  private ox = 0;
  private oy = 0;
  private dpr = 1;
  private drag: { x: number; y: number; moved: boolean } | null = null;
  private ctx: CanvasRenderingContext2D;
  private queued = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private onHover: (h: HoverInfo | null) => void,
    private onSelect: (s: Selection) => void,
  ) {
    this.ctx = canvas.getContext('2d')!;
    new ResizeObserver(() => this.resize()).observe(canvas);
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      this.drag = { x: e.clientX, y: e.clientY, moved: false };
      canvas.classList.add('dragging');
    });
    canvas.addEventListener('pointermove', (e) => {
      if (this.drag) {
        const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) this.drag.moved = true;
        if (this.drag.moved) {
          this.ox += dx * this.dpr;
          this.oy += dy * this.dpr;
          this.drag.x = e.clientX;
          this.drag.y = e.clientY;
          this.draw();
        }
      }
      this.hover(e);
    });
    canvas.addEventListener('pointerup', (e) => {
      const click = this.drag && !this.drag.moved;
      this.drag = null;
      canvas.classList.remove('dragging');
      if (click) this.pick(e);
    });
    canvas.addEventListener('pointerleave', () => {
      this.cursor = null;
      this.onHover(null);
      if (this.lineStart) this.draw();
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      this.zoomAt((e.clientX - r.left) * this.dpr, (e.clientY - r.top) * this.dpr, Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });
  }

  setPlanet(p: PlanetData | null): void {
    this.planet = p;
    this.selection = null;
    this.slope = this.oreLayer = this.geoLayer = this.slice = null;
    this.line = this.lineStart = null;
    this.base = p ? rasterCanvas(shadeHeights(p.heights, typeOf(p).surface)) : null;
    this.fit();
  }

  /** Per-column rasters covering the volume grid: richest ore and bedrock geology. */
  setOverlays(o: { ore: HTMLCanvasElement | null; geology: HTMLCanvasElement | null }): void {
    this.oreLayer = o.ore;
    this.geoLayer = o.geology;
    this.draw();
  }

  /** A depth slice drawn instead of the hill shading and overlays; null to go back to the surface map. */
  setSlice(c: HTMLCanvasElement | null): void {
    this.slice = c;
    this.draw();
  }

  setLine(l: SectionLine | null): void {
    this.line = l;
    this.lineStart = null;
    this.draw();
  }

  setLineMode(on: boolean): void {
    this.lineMode = on;
    this.lineStart = null;
    this.canvas.classList.toggle('line', on);
    this.draw();
  }

  setLayers(l: Partial<MapLayers>): void {
    Object.assign(this.layers, l);
    if (this.layers.slope && !this.slope && this.planet) this.slope = rasterCanvas(slopeMask(this.planet.heights, T.landing.maxSlope));
    this.draw();
  }

  select(s: Selection, centre = false): void {
    this.selection = s;
    const pt = this.planet ? selectionPoint(this.planet, s) : null;
    if (centre && pt) {
      if (this.scale < 1.5 * this.dpr) this.scale = 1.5 * this.dpr;
      this.ox = this.canvas.width / 2 - pt.x * this.scale;
      this.oy = this.canvas.height / 2 - pt.z * this.scale;
    }
    this.draw();
  }

  fit(): void {
    const size = this.planet?.meta.size ?? 4000;
    const s = Math.min(this.canvas.width, this.canvas.height) / size;
    this.scale = s * 0.95;
    this.ox = (this.canvas.width - size * this.scale) / 2;
    this.oy = (this.canvas.height - size * this.scale) / 2;
    this.draw();
  }

  zoom(factor: number): void {
    this.zoomAt(this.canvas.width / 2, this.canvas.height / 2, factor);
  }

  /** World point at the centre of the view. */
  centre(): { x: number; z: number } {
    return { x: (this.canvas.width / 2 - this.ox) / this.scale, z: (this.canvas.height / 2 - this.oy) / this.scale };
  }

  private zoomAt(sx: number, sy: number, factor: number): void {
    const size = this.planet?.meta.size ?? 4000;
    const min = (Math.min(this.canvas.width, this.canvas.height) / size) * 0.5;
    const next = Math.max(min, Math.min(16 * this.dpr, this.scale * factor));
    const wx = (sx - this.ox) / this.scale, wz = (sy - this.oy) / this.scale;
    this.scale = next;
    this.ox = sx - wx * next;
    this.oy = sy - wz * next;
    this.draw();
  }

  private resize(): void {
    this.dpr = window.devicePixelRatio || 1;
    const w = Math.round(this.canvas.clientWidth * this.dpr), h = Math.round(this.canvas.clientHeight * this.dpr);
    if (w === this.canvas.width && h === this.canvas.height) return;
    const first = this.canvas.width === 300 && this.canvas.height === 150;
    this.canvas.width = w;
    this.canvas.height = h;
    if (first || !this.planet) this.fit();
    else this.draw();
  }

  private world(e: PointerEvent): { x: number; z: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * this.dpr - this.ox) / this.scale, z: ((e.clientY - r.top) * this.dpr - this.oy) / this.scale };
  }

  private hover(e: PointerEvent): void {
    if (!this.planet) return;
    const { x, z } = this.world(e);
    this.cursor = { x, z };
    if (this.lineStart) this.draw();
    const f = this.planet.heights;
    this.onHover({ x, z, height: f.height(x, z), slope: f.slopeDeg(x, z), inside: x >= 0 && z >= 0 && x <= f.size && z <= f.size });
  }

  private pick(e: PointerEvent): void {
    const p = this.planet;
    if (!p) return;
    const { x, z } = this.world(e);
    if (this.lineMode) {
      if (!this.lineStart) {
        this.lineStart = { x, z };
        this.line = null;
      } else {
        const l = { ax: this.lineStart.x, az: this.lineStart.z, bx: x, bz: z };
        this.lineStart = null;
        this.line = l;
        this.onLine(l);
      }
      this.draw();
      return;
    }
    const tol = (9 * this.dpr) / this.scale;
    if (this.layers.areas) {
      for (const a of p.meta.landingAreas) if (Math.hypot(a.x - x, a.z - z) <= Math.max(a.radius, tol)) return this.choose({ kind: 'area', id: a.id });
    }
    const inside = x >= 0 && z >= 0 && x <= p.meta.size && z <= p.meta.size;
    this.choose(inside ? { kind: 'point', x, z } : null);
  }

  private choose(s: Selection): void {
    this.select(s);
    this.onSelect(s);
  }

  draw(): void {
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => {
      this.queued = false;
      this.render();
    });
  }

  private render(): void {
    const { ctx, canvas, dpr } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0d111c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const p = this.planet;
    if (!p || !this.base) return;
    const size = p.meta.size;
    const grid = p.meta.geology.grid;
    const vs = grid.nx * grid.cell; // metres covered by the per-column rasters
    const sx = (x: number) => this.ox + x * this.scale, sy = (z: number) => this.oy + z * this.scale;
    const smooth = this.scale / p.meta.spacing < 2;

    ctx.imageSmoothingEnabled = smooth;
    if (this.slice) {
      ctx.imageSmoothingEnabled = this.scale / grid.cell < 2;
      ctx.drawImage(this.slice, sx(0), sy(0), vs * this.scale, vs * this.scale);
    } else {
      if (this.layers.shading) ctx.drawImage(this.base, sx(0), sy(0), size * this.scale, size * this.scale);
      else {
        ctx.fillStyle = '#1b2130';
        ctx.fillRect(sx(0), sy(0), size * this.scale, size * this.scale);
      }
      ctx.imageSmoothingEnabled = this.scale / grid.cell < 2;
      if (this.layers.geology && this.geoLayer) {
        ctx.globalAlpha = 0.85;
        ctx.drawImage(this.geoLayer, sx(0), sy(0), vs * this.scale, vs * this.scale);
        ctx.globalAlpha = 1;
      }
      if (this.layers.ore && this.oreLayer) ctx.drawImage(this.oreLayer, sx(0), sy(0), vs * this.scale, vs * this.scale);
      ctx.imageSmoothingEnabled = smooth;
      if (this.layers.slope && this.slope) ctx.drawImage(this.slope, sx(0), sy(0), size * this.scale, size * this.scale);
    }
    ctx.strokeStyle = '#3a4560';
    ctx.lineWidth = dpr;
    ctx.strokeRect(sx(0), sy(0), size * this.scale, size * this.scale);

    if (this.layers.areas) {
      ctx.font = `${12 * dpr}px Inter, sans-serif`;
      for (const a of p.meta.landingAreas) {
        const x = sx(a.x), y = sy(a.z);
        const r = Math.max(7 * dpr, a.radius * this.scale);
        ctx.strokeStyle = DIFFICULTY_COLORS[a.difficulty];
        ctx.lineWidth = 2.5 * dpr;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(11,14,23,0.8)';
        const w = ctx.measureText(a.name).width + 10 * dpr;
        ctx.fillRect(x + r + 4 * dpr, y - 9 * dpr, w, 18 * dpr);
        ctx.fillStyle = '#e6e9f2';
        ctx.fillText(a.name, x + r + 9 * dpr, y + 4 * dpr);
      }
    }

    const end = this.line ? { x: this.line.bx, z: this.line.bz } : this.lineStart ? this.cursor : null;
    const start = this.line ? { x: this.line.ax, z: this.line.az } : this.lineStart;
    if (start) {
      ctx.strokeStyle = '#ffffff';
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 2 * dpr;
      ctx.setLineDash(this.line ? [] : [6 * dpr, 5 * dpr]);
      if (end) {
        ctx.beginPath();
        ctx.moveTo(sx(start.x), sy(start.z));
        ctx.lineTo(sx(end.x), sy(end.z));
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.font = `600 ${12 * dpr}px Inter, sans-serif`;
      for (const [pt, label] of [[start, 'A'], [this.line ? end : null, 'B']] as const) {
        if (!pt) continue;
        ctx.beginPath();
        ctx.arc(sx(pt.x), sy(pt.z), 4 * dpr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillText(label, sx(pt.x) + 7 * dpr, sy(pt.z) - 7 * dpr);
      }
    }

    const pt = selectionPoint(p, this.selection);
    if (pt) {
      const x = sx(pt.x), y = sy(pt.z), s = 11 * dpr;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2 * dpr;
      if (this.selection?.kind === 'point') {
        ctx.beginPath();
        ctx.moveTo(x - s, y);
        ctx.lineTo(x + s, y);
        ctx.moveTo(x, y - s);
        ctx.lineTo(x, y + s);
        ctx.stroke();
      } else ctx.strokeRect(x - s, y - s, s * 2, s * 2);
    }

    // Scale bar
    const metres = [10, 25, 50, 100, 250, 500, 1000].find((m) => m * this.scale > 80 * dpr) ?? 1000;
    const bx = canvas.width - 20 * dpr - metres * this.scale, by = canvas.height - 64 * dpr;
    ctx.fillStyle = '#e6e9f2';
    ctx.fillRect(bx, by, metres * this.scale, 3 * dpr);
    ctx.font = `${11 * dpr}px Inter, sans-serif`;
    ctx.fillText(metres >= 1000 ? `${metres / 1000} km` : `${metres} m`, bx, by - 6 * dpr);
  }
}
```

- [ ] **Step 4: Rewrite the table**

Replace `src/viewer/table.ts` with:

```ts
import { formatTonnes } from '../core/format';
import type { PlanetData } from '../planetgen/generate';
import { DIFFICULTY_LABELS } from '../planetgen/landing';
import { DIFFICULTY_COLORS, hex, resourcesOf, TIER_NAMES, type Selection } from './model';

type Cell = string | number;
interface Row {
  sel: Selection;
  cells: Cell[];
  html: string[];
}
type Tab = 'areas' | 'resources';

/** Sortable tables of the landing areas and the planet's resources. Clicking a row selects a landing area. */
export class PlanetTable {
  private planet: PlanetData | null = null;
  private tab: Tab = 'areas';
  private sort = { col: 1, dir: 1 };
  private rows: Record<Tab, Row[]> = { areas: [], resources: [] };
  private selected: Selection = null;

  constructor(private root: HTMLElement, private onPick: (s: Selection) => void) {}

  setPlanet(p: PlanetData | null): void {
    this.planet = p;
    this.rows = { areas: [], resources: [] };
    if (p) {
      const near = p.meta.stats.nearby;
      this.rows.areas = p.meta.landingAreas.map((a) => {
        const n = near[a.id];
        return {
          sel: { kind: 'area', id: a.id },
          cells: [a.name, a.difficulty, a.radius, a.x, a.z, a.y, n[2], n[1], n[0]],
          html: [
            a.name,
            `<span class="v-dot" style="background:${DIFFICULTY_COLORS[a.difficulty]}"></span>${DIFFICULTY_LABELS[a.difficulty]}`,
            `${a.radius} m`,
            a.x.toFixed(0),
            a.z.toFixed(0),
            `${a.y.toFixed(1)} m`,
            formatTonnes(n[2]),
            formatTonnes(n[1]),
            formatTonnes(n[0]),
          ],
        } satisfies Row;
      });
      const res = resourcesOf(p);
      this.rows.resources = [2, 1, 0].map((i) => {
        const best = [...p.meta.landingAreas].sort((a, b) => near[b.id][i] - near[a.id][i])[0];
        const bestTonnes = best ? near[best.id][i] : 0;
        return {
          sel: best && bestTonnes > 0 ? { kind: 'area', id: best.id } : null,
          cells: [res[i].name, i, p.meta.stats.oreTonnes[i], bestTonnes],
          html: [
            `<span class="v-dot" style="background:${hex(res[i].color)}"></span>${res[i].name}`,
            TIER_NAMES[i],
            formatTonnes(p.meta.stats.oreTonnes[i]),
            best && bestTonnes > 0 ? `${best.name} · ${formatTonnes(bestTonnes)} within 150 m` : 'none near a landing area',
          ],
        } satisfies Row;
      });
    }
    this.render();
  }

  select(s: Selection): void {
    this.selected = s;
    this.render();
  }

  private render(): void {
    const p = this.planet;
    if (!p) {
      this.root.innerHTML = '<p class="v-note">No planet open.</p>';
      return;
    }
    const isAreas = this.tab === 'areas';
    const headers: [string, number][] = isAreas
      ? [['Name', 0], ['Difficulty', 1], ['Pad', 2], ['X', 3], ['Z', 4], ['Height', 5], ['Rare near', 6], ['Uncommon near', 7], ['Common near', 8]]
      : [['Resource', 0], ['Tier', 1], ['On the planet', 2], ['Best landing area', 3]];
    const { col, dir } = this.sort;
    const rows = [...this.rows[this.tab]].sort((a, b) => {
      const x = a.cells[col], y = b.cells[col];
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * dir;
    });
    const same = (s: Selection) => s !== null && JSON.stringify(s) === JSON.stringify(this.selected);
    this.root.innerHTML = `
      <div class="v-tabs">
        <button type="button" data-tab="areas" class="${isAreas ? 'on' : ''}">Landing areas (${p.meta.landingAreas.length})</button>
        <button type="button" data-tab="resources" class="${isAreas ? '' : 'on'}">Resources</button>
      </div>
      <table>
        <thead><tr>${headers.map(([h, c]) => `<th><button type="button" data-col="${c}">${h}${c === col ? (dir > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}</tr></thead>
        <tbody>${rows.map((r, i) => `<tr data-i="${i}" class="${isAreas && same(r.sel) ? 'on' : ''}">${r.html.map((h) => `<td>${h}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
      ${isAreas ? '' : '<p class="v-note">Ore tonnes are estimates from the 4 m volume. Click a resource to go to the landing area with the most of it nearby.</p>'}`;
    this.root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => (b.onclick = () => {
      this.tab = b.dataset.tab as Tab;
      this.sort = this.tab === 'areas' ? { col: 1, dir: 1 } : { col: 1, dir: -1 };
      this.render();
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-col]').forEach((b) => (b.onclick = () => {
      const c = Number(b.dataset.col);
      this.sort = { col: c, dir: this.sort.col === c ? -this.sort.dir : 1 };
      this.render();
    }));
    this.root.querySelectorAll<HTMLTableRowElement>('tbody tr').forEach((tr) => (tr.onclick = () => {
      const r = rows[Number(tr.dataset.i)];
      if (!r.sel) return;
      this.selected = r.sel;
      this.onPick(r.sel);
      this.render();
    }));
  }
}
```

- [ ] **Step 5: Show ore cells in the 3D view**

In `src/viewer/view3d.ts`:

1. Replace the two import lines

```ts
import type { OreRecord } from '../planetgen/ore';
import { aimedLump, DIFFICULTY_COLORS, depthOf, resourceOf, TIER_NAMES, typeOf } from './model';
```

with

```ts
import type { OreCell, OreColors } from './geoRender';
import { aimedPoint, DIFFICULTY_COLORS, TIER_NAMES, typeOf } from './model';
```

2. In `interface FlyStatus`, replace the `target` line with:

```ts
  target: { name: string; tier: string; grade: number; depth: number; dist: number } | null;
```

3. Below `private ore: THREE.InstancedMesh | null = null;` add:

```ts
  private oreCells: OreCell[] = [];
  private oreNames: readonly string[] = [];
```

4. Replace the line `open(p: PlanetData, cx: number, cz: number, ghost: boolean): void {` with:

```ts
  open(p: PlanetData, cx: number, cz: number, ghost: boolean, ore: OreCell[], colors: OreColors, names: readonly string[]): void {
```

and, in `open`, replace `this.buildOre(p);` with:

```ts
    this.oreCells = ore;
    this.oreNames = names;
    this.buildOre(ore, colors, p.meta.geology.grid.cell);
```

5. Replace the whole `private buildOre(p: PlanetData): void { ... }` method with:

```ts
  /** One box per ore cell, sized by grade and coloured by resource. */
  private buildOre(ore: OreCell[], colors: OreColors, cell: number): void {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshLambertMaterial({ emissive: 0x222222 });
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, ore.length));
    mesh.count = ore.length;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), at = new THREE.Vector3();
    const colour = new THREE.Color();
    ore.forEach((o, i) => {
      const size = cell * (0.3 + (o.grade / 15) * 0.6);
      sc.set(size, size, size);
      at.set(o.x, o.y, o.z);
      mesh.setMatrixAt(i, m.compose(at, q, sc));
      mesh.setColorAt(i, colour.set(colors[o.tier - 1]));
    });
    mesh.renderOrder = 3;
    this.ore = mesh;
    this.scene.add(mesh);
  }
```

6. Replace the whole `private status(speed: number): FlyStatus { ... }` method with:

```ts
  private status(speed: number): FlyStatus {
    const p = this.planet!;
    const cam = this.camera.position;
    let target: FlyStatus['target'] = null;
    if (this.underground || this.ghost) {
      const dir = this.camera.getWorldDirection(new THREE.Vector3());
      const i = aimedPoint(this.oreCells, cam, dir, 80, 0.06);
      if (i >= 0) {
        const o = this.oreCells[i];
        target = {
          name: this.oreNames[o.tier - 1],
          tier: TIER_NAMES[o.tier - 1],
          grade: o.grade,
          depth: p.heights.height(o.x, o.z) - o.y,
          dist: Math.hypot(o.x - cam.x, o.y - cam.y, o.z - cam.z),
        };
      }
    }
    return { x: cam.x, z: cam.z, above: cam.y - p.heights.height(cam.x, cam.z), speed, underground: this.underground, target };
  }
```

7. In `close()`, after `this.ore = null;` add `this.oreCells = [];`.

Run: `grep -n "p\.ore\|OreRecord\|resourceOf\|depthOf\|aimedLump" src/viewer/view3d.ts`
Expected: no output.

- [ ] **Step 6: Add the generation worker**

Create `src/viewer/genWorker.ts`:

```ts
import { planetToBlob } from '../blob/planetBlob';
import type { PlanetTypeId } from '../data/planetTypes';
import { generatePlanet } from '../planetgen/generate';

export interface GenRequest {
  seed: number;
  typeId?: PlanetTypeId;
}

export type GenMessage =
  | { kind: 'progress'; done: number; total: number }
  | { kind: 'done'; id: string; bytes: Uint8Array }
  | { kind: 'error'; message: string };

const post = (m: GenMessage, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(m, transfer);

/** Generates and encodes a planet off the main thread, so the viewer stays responsive. */
self.onmessage = async (e: MessageEvent<GenRequest>) => {
  try {
    const p = generatePlanet(e.data.seed, e.data.typeId, { onProgress: (done, total) => post({ kind: 'progress', done, total }) });
    const bytes = await planetToBlob(p);
    post({ kind: 'done', id: p.meta.id, bytes }, [bytes.buffer as ArrayBuffer]);
  } catch (err) {
    post({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
```

- [ ] **Step 7: Update the page structure and styles**

In `viewer.html`, replace everything from `<main class="v-centre">` up to (not including) `<section class="v-3d" id="panel-3d" hidden>` with:

```html
      <main class="v-centre">
        <div class="v-tabs" role="tablist">
          <button class="on" id="tab-map" role="tab" type="button">Map</button>
          <button id="tab-section" role="tab" type="button" disabled title="Available once the underground is unpacked">Section</button>
          <button id="tab-slice" role="tab" type="button" disabled title="Available once the underground is unpacked">Depth slice</button>
          <button id="tab-table" role="tab" type="button">Table</button>
        </div>
        <section class="v-map" id="map-panel">
          <canvas id="map" aria-label="Top-down map of the planet"></canvas>
          <div class="v-layers">
            <span class="v-label">Layers</span>
            <label><input type="checkbox" id="layer-shading" checked> Height shading</label>
            <label><input type="checkbox" id="layer-areas" checked> Landing areas</label>
            <label><input type="checkbox" id="layer-ore" checked> Richest ore below</label>
            <label><input type="checkbox" id="layer-geology"> Bedrock geology</label>
            <label><input type="checkbox" id="layer-slope"> Slope over 22°</label>
            <label title="Player edits come with saves, in a later step"><input type="checkbox" id="layer-edits" disabled> Player edits</label>
          </div>
          <div class="v-slicebar" id="slice-bar" hidden>
            <label for="slice-depth">Depth below the surface</label>
            <input type="range" id="slice-depth" min="4" max="500" step="4" value="52">
            <span id="slice-value">52 m</span>
            <div class="v-seg v-modes" role="group" aria-label="What to show">
              <button type="button" data-mode="rock" class="on">Rock</button>
              <button type="button" data-mode="ore">Ore</button>
              <button type="button" data-mode="hazard">Hazards</button>
            </div>
          </div>
          <div class="v-readout" id="readout">Move over the map</div>
          <div class="v-mapbtns">
            <button id="zoom-in" type="button" aria-label="Zoom in">+</button>
            <button id="zoom-out" type="button" aria-label="Zoom out">−</button>
            <button id="zoom-fit" type="button">Fit</button>
            <button id="open-3d" type="button">Open in 3D</button>
          </div>
          <div class="v-empty" id="empty">Pick a blob on the left, generate a new planet, or drop a .planet file.</div>
        </section>
        <section class="v-section" id="section-panel" hidden>
          <div class="v-sectionbar">
            <span id="section-info">Click two points on the map to draw a section line.</span>
            <div class="v-grow"></div>
            <div class="v-seg v-modes" role="group" aria-label="What to show">
              <button type="button" data-mode="rock" class="on">Rock</button>
              <button type="button" data-mode="ore">Ore</button>
              <button type="button" data-mode="hazard">Hazards</button>
            </div>
          </div>
          <canvas id="section" aria-label="Vertical section through the ground"></canvas>
        </section>
        <section class="v-table" id="table-panel" hidden></section>
        <div class="v-cursor" id="cursor-card" hidden></div>
```

(The `<section class="v-3d" ...>` block and the closing `</main>` stay as they are.)

Append to `src/viewer/viewer.css`:

```css
.v-tabs button:disabled { opacity: 0.45; cursor: not-allowed; }
.v-map canvas.line { cursor: crosshair; }
.v-slicebar { position: absolute; left: 50%; top: 12px; transform: translateX(-50%); display: flex; align-items: center; gap: 10px; background: rgba(11, 14, 23, 0.92); border: 1px solid #2a3142; border-radius: 8px; padding: 8px 12px; white-space: nowrap; }
.v-slicebar input[type=range] { width: 220px; }
.v-slicebar #slice-value { min-width: 48px; font-variant-numeric: tabular-nums; }
.v-section { flex: none; height: 300px; display: flex; flex-direction: column; border-top: 1px solid #222838; background: #0d111c; }
.v-sectionbar { display: flex; align-items: center; gap: 12px; padding: 6px 12px; color: #b7bfd2; }
.v-section canvas { flex: 1 1 0; min-height: 0; width: 100%; height: 100%; display: block; cursor: crosshair; }
.v-cursor { position: absolute; right: 12px; top: 56px; z-index: 1; max-width: 300px; background: rgba(11, 14, 23, 0.94); border: 1px solid #3a4a6b; border-radius: 8px; padding: 8px 12px; line-height: 1.6; pointer-events: none; }
.v-warn { color: #ffd166; }
.v-log { font-size: 12px; font-variant-numeric: tabular-nums; max-height: 260px; overflow: auto; }
.v-log div { display: grid; grid-template-columns: 78px 1fr; gap: 6px; padding: 2px 0; border-bottom: 1px solid #1d2232; }
```

- [ ] **Step 8: Rewrite the viewer wiring**

Replace `src/viewer/main.ts` with:

```ts
import './viewer.css';
import { blobToPlanet } from '../blob/planetBlob';
import { formatTonnes, formatVolume } from '../core/format';
import { randomSeed } from '../core/random';
import { PLANET_TYPES, type PlanetTypeId } from '../data/planetTypes';
import { material } from '../geology/materials';
import type { PlanetData } from '../planetgen/generate';
import { DIFFICULTY_LABELS } from '../planetgen/landing';
import type { BlobInfo, BlobStore } from '../store/blobStore';
import { HttpBlobStore } from '../store/httpBlobStore';
import type { GenMessage } from './genWorker';
import {
  bedrockMap, collectOreCells, columnLog, describeCell, oreOverview, renderDepthSlice, renderSection,
  type SectionLine, type SliceMode,
} from './geoRender';
import { MapView, rasterCanvas } from './mapView';
import { DIFFICULTY_COLORS, hex, nearestArea, oreColors, resourcesOf, selectionPoint, TIER_NAMES, typeOf, type Selection } from './model';
import { PlanetTable } from './table';
import { View3D } from './view3d';

type Tab = 'map' | 'section' | 'slice' | 'table';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const errText = (err: unknown) => (err instanceof Error ? err.message : String(err));

const store: BlobStore = new HttpBlobStore('/api/blobs');
let blobs: BlobInfo[] = [];
let planet: PlanetData | null = null;
let openId: string | null = null;
let selection: Selection = null;
let tab: Tab = 'map';
/** True once every tile of the open planet is unpacked. */
let geoReady = false;
let loadToken = 0;
let mode: SliceMode = 'rock';
let sliceDepth = 52;
let line: SectionLine | null = null;
let section: { canvas: HTMLCanvasElement; length: number; samples: number } | null = null;
let worker: Worker | null = null;

function status(text: string, error = false): void {
  const el = $('status');
  el.textContent = text;
  el.classList.toggle('err', error);
}

const names = (p: PlanetData) => resourcesOf(p).map((r) => r.name);

const map = new MapView(
  $<HTMLCanvasElement>('map'),
  (h) => {
    $('readout').textContent = h
      ? `x ${h.x.toFixed(0)} m · z ${h.z.toFixed(0)} m · height ${h.height.toFixed(1)} m · slope ${h.slope.toFixed(0)}°${h.inside ? '' : ' · outside the survey area'}`
      : tab === 'section' ? 'Click two points to draw a section line' : 'Move over the map';
    if (tab === 'slice') cursorCard(h && h.inside ? [h.x, h.height - sliceDepth, h.z] : null);
  },
  (s) => pick(s, false),
);
map.onLine = (l) => {
  line = l;
  renderSectionNow();
};
const table = new PlanetTable($('table-panel'), (s) => pick(s, true));
const view3d = new View3D($('view-3d'));
view3d.onStatus = (f) => {
  const hud = $('fly-hud');
  hud.classList.toggle('under', f.underground);
  hud.textContent = `x ${f.x.toFixed(0)} · z ${f.z.toFixed(0)} · ${f.underground ? `inside the ground, ${(-f.above).toFixed(1)} m deep` : `${f.above.toFixed(0)} m above the ground`} · ${f.speed.toFixed(0)} m/s`;
  const t = $('fly-target');
  t.hidden = !f.target;
  if (f.target) t.textContent = `${f.target.name} · ${f.target.tier.toLowerCase()} · grade ${f.target.grade} · ${f.target.depth.toFixed(0)} m deep · ${f.target.dist.toFixed(0)} m away`;
};

function pick(s: Selection, centre: boolean): void {
  selection = s;
  map.select(s, centre);
  table.select(s);
  renderInspector();
}

/** The card describing the cell under the cursor in the depth slice and the section. */
function cursorCard(at: [number, number, number] | null): void {
  const el = $('cursor-card');
  const p = planet;
  const d = p && geoReady && at ? describeCell(p.meta.geology, p.volume, p.heights, names(p), at[0], at[1], at[2]) : null;
  el.hidden = !d;
  if (!d) return;
  el.innerHTML = `<b>${esc(d.rock)}</b> · ${d.depth.toFixed(0)} m deep<br>
    ${d.ore ? `Ore: ${esc(d.ore)}<br>` : ''}
    ${d.hazards.length ? `<span class="v-warn">${d.hazards.map(esc).join(' · ')}</span><br>` : ''}
    Drill tier ${d.hardness} · ${d.temperature} °C`;
}

// ---------- blob list ----------

async function refreshList(): Promise<void> {
  try {
    blobs = await store.list();
    renderList();
  } catch (err) {
    status(`Could not list blobs: ${errText(err)}. Is the dev server running?`, true);
  }
}

function renderList(): void {
  const q = $<HTMLInputElement>('search').value.trim().toLowerCase();
  const list = $('blob-list');
  const shown = blobs.filter((b) => b.id.includes(q));
  list.innerHTML = shown.length
    ? shown
        .map((b) => {
          const typeId = b.id.split('-')[0] as PlanetTypeId;
          const name = PLANET_TYPES[typeId]?.name ?? typeId;
          return `<li><button type="button" data-id="${esc(b.id)}" class="${b.id === openId ? 'on' : ''}"><b>${esc(b.id)}</b><span>${esc(name)} · ${mb(b.size)}</span></button></li>`;
        })
        .join('')
    : `<li class="v-muted">${blobs.length ? 'No blobs match.' : 'No blobs yet. Generate one, or run "npm run gen".'}</li>`;
  list.querySelectorAll<HTMLButtonElement>('button[data-id]').forEach((b) => (b.onclick = () => void openBlob(b.dataset.id!)));
}

async function openBlob(id: string): Promise<void> {
  status(`Loading ${id}…`);
  try {
    const bytes = await store.get(id);
    if (!bytes) throw new Error('not found');
    await show(await blobToPlanet(bytes), id, bytes.length);
  } catch (err) {
    status(`Could not open ${id}: ${errText(err)}`, true);
  }
}

async function show(p: PlanetData, id: string | null, size: number): Promise<void> {
  const token = ++loadToken;
  planet = p;
  openId = id;
  selection = null;
  geoReady = false;
  line = null;
  section = null;
  view3d.close();
  $('panel-3d').hidden = true;
  $('empty').hidden = true;
  $('current').textContent = `${p.meta.id}.planet · ${p.meta.size / 1000} × ${p.meta.size / 1000} km · ${mb(size)}${id ? '' : ' · opened from file, not stored'}`;
  map.setPlanet(p);
  table.setPlanet(p);
  setGeoTabs(false);
  setTab(tab === 'table' ? 'table' : 'map');
  renderList();
  renderInspector();
  status('Unpacking the underground… 0%');
  await p.volume.loadAll((done, total) => {
    if (token === loadToken) status(`Unpacking the underground… ${Math.round((done / total) * 100)}%`);
  });
  if (token !== loadToken) return;
  const colors = oreColors(p);
  map.setOverlays({ ore: rasterCanvas(oreOverview(p.volume, colors)), geology: rasterCanvas(bedrockMap(p.volume)) });
  geoReady = true;
  setGeoTabs(true);
  renderInspector();
  status('');
}

function setGeoTabs(on: boolean): void {
  for (const id of ['tab-section', 'tab-slice']) {
    const b = $<HTMLButtonElement>(id);
    b.disabled = !on;
    b.title = on ? '' : 'Available once the underground is unpacked';
  }
}

// ---------- inspector ----------

const row = (left: string, right: string) => `<div class="v-row"><span>${left}</span><span class="v-muted">${right}</span></div>`;

function renderInspector(): void {
  const el = $('inspector');
  const p = planet;
  if (!p) {
    el.innerHTML = '<p class="v-muted">No planet open.</p>';
    return;
  }
  const type = typeOf(p);
  const s = p.meta.stats;
  const g = p.meta.geology;
  const gp = g.params;
  const res = resourcesOf(p);
  const resources = [2, 1, 0]
    .map((i) => row(`<span class="v-dot" style="background:${hex(res[i].color)}"></span>${esc(res[i].name)} <span class="v-muted">(${TIER_NAMES[i].toLowerCase()})</span>`, formatTonnes(s.oreTonnes[i])))
    .join('');
  const layers = g.stack.map((l) => row(esc(material(l.material).name), `${l.thickness.toFixed(0)} m`)).join('') + row(esc(material(g.basement).name), 'below');
  const water = { none: 'no water history', ancient: 'ancient water', frozen: 'frozen water' }[gp.water];
  const areas = p.meta.landingAreas
    .map((a) => row(`<span class="v-dot" style="background:${DIFFICULTY_COLORS[a.difficulty]}"></span>${esc(a.name)}`, DIFFICULTY_LABELS[a.difficulty]))
    .join('');
  el.innerHTML = `
    <div><h2>${esc(type.name)}</h2><div class="v-muted">Seed ${p.meta.seed} · generator v${p.meta.generatorVersion}</div>
      <div class="v-muted">Generated ${new Date(p.meta.generatedAt).toLocaleString()}</div></div>
    <div class="v-stats">
      <div><small>Gravity</small><b>${type.gravity} m/s²</b></div>
      <div><small>Wind</small><b>${type.wind ? `up to ${type.wind}` : 'none'}</b></div>
      <div><small>Height range</small><b>${s.minHeight.toFixed(0)} to ${s.maxHeight.toFixed(0)} m</b></div>
      <div><small>Deepest ore</small><b>${s.deepestOre.toFixed(0)} m</b></div>
      <div><small>Open caves</small><b>${formatVolume(s.caveVolume)}</b></div>
      <div><small>Gas pockets</small><b>${formatVolume(s.gasVolume)}</b></div>
      <div><small>Water</small><b>${formatVolume(s.waterVolume)}</b></div>
      <div><small>Rock heat</small><b>${gp.surfaceTemp.toFixed(0)} °C, +${gp.heatGradient.toFixed(1)} per 100 m</b></div>
    </div>
    <div><div class="v-label" style="margin-bottom:4px">Resources</div>${resources}</div>
    <div><div class="v-label" style="margin-bottom:4px">Geology</div>
      <div class="v-muted" style="margin-bottom:4px">${gp.age.toFixed(1)} billion years · ${water} · ${g.faults.length} faults · ${g.intrusions.length} intrusions · ${g.craters.length} buried craters</div>
      ${layers}</div>
    <div><div class="v-label" style="margin-bottom:4px">Landing areas</div>${areas}</div>
    ${selectionCard(p)}`;
  el.querySelector<HTMLButtonElement>('[data-3d]')?.addEventListener('click', open3d);
  el.querySelector<HTMLButtonElement>('[data-section]')?.addEventListener('click', () => {
    const pt = selectionPoint(p, selection);
    if (!pt || !geoReady) return;
    line = { ax: pt.x - 300, az: pt.z, bx: pt.x + 300, bz: pt.z };
    setTab('section');
    renderSectionNow();
  });
}

function selectionCard(p: PlanetData): string {
  if (!selection) return '<div class="v-muted">Click a landing area or any point on the map.</div>';
  const buttons = `<button type="button" data-3d>Open in 3D</button> <button type="button" data-section ${geoReady ? '' : 'disabled'}>Section through here</button>`;
  if (selection.kind === 'point') {
    const { x, z } = selection;
    const near = nearestArea(p, x, z);
    const log = geoReady ? columnLog(p.volume, p.heights, x, z, names(p)) : [];
    const logHtml = log
      .map((e) => `<div><span class="v-muted">${e.top}–${e.bottom} m</span><span>${esc(e.rock)}${e.ore ? ` · <b>${esc(e.ore)}</b>` : ''}</span></div>`)
      .join('');
    return `<div class="v-card"><div class="v-label">Selected point</div>
      <b>${x.toFixed(0)}, ${z.toFixed(0)}</b> · height ${p.heights.height(x, z).toFixed(1)} m<br>
      ${near ? `Nearest landing area: ${esc(near.area.name)} (${DIFFICULTY_LABELS[near.area.difficulty].toLowerCase()}), ${near.dist.toFixed(0)} m<br>` : ''}
      <div class="v-label" style="margin-top:6px">Drill log</div>
      <div class="v-log">${logHtml || '<span class="v-muted">Still unpacking…</span>'}</div>
      ${buttons}</div>`;
  }
  const id = selection.id;
  const a = p.meta.landingAreas.find((l) => l.id === id);
  if (!a) return '';
  const n = p.meta.stats.nearby[a.id];
  return `<div class="v-card"><div class="v-label">Selected landing area</div>
    <b>${esc(a.name)} · ${DIFFICULTY_LABELS[a.difficulty]}</b><br>
    Pad radius ${a.radius} m · height ${a.y.toFixed(1)} m<br>
    Slope around the pad ${p.heights.slopeDeg(a.x + a.radius + 10, a.z).toFixed(0)}°<br>
    Within 150 m: ${formatTonnes(n[2])} rare, ${formatTonnes(n[1])} uncommon, ${formatTonnes(n[0])} common<br>
    ${buttons}</div>`;
}

// ---------- depth slice and section ----------

let sliceQueued = false;
function updateSlice(): void {
  if (sliceQueued) return;
  sliceQueued = true;
  requestAnimationFrame(() => {
    sliceQueued = false;
    const p = planet;
    if (!p || !geoReady || tab !== 'slice') return;
    map.setSlice(rasterCanvas(renderDepthSlice(p.volume, p.heights, sliceDepth, mode, oreColors(p))));
  });
}

function renderSectionNow(): void {
  const p = planet;
  if (!p || !line || !geoReady) {
    section = null;
  } else {
    const r = renderSection(p.volume, line, mode, oreColors(p));
    section = { canvas: rasterCanvas(r.raster), length: r.length, samples: r.samples };
  }
  map.setLine(tab === 'section' ? line : null);
  drawSection();
}

/** Where the section image sits in its canvas: stretched to the full width, and vertically by up to 4 times that scale. */
function sectionFit(cv: HTMLCanvasElement, img: HTMLCanvasElement) {
  const sx = cv.width / img.width;
  const sy = Math.min(cv.height / img.height, sx * 4);
  return { sx, sy };
}

function drawSection(): void {
  const cv = $<HTMLCanvasElement>('section');
  if ($('section-panel').hidden) return;
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
  if (cv.width !== w || cv.height !== h) {
    cv.width = w;
    cv.height = h;
  }
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#0d111c';
  ctx.fillRect(0, 0, cv.width, cv.height);
  const p = planet;
  if (!section || !p) {
    $('section-info').textContent = 'Click two points on the map to draw a section line.';
    return;
  }
  const img = section.canvas;
  const { sx, sy } = sectionFit(cv, img);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, img.width * sx, img.height * sy);
  // Height marks every 100 m.
  const g = p.meta.geology.grid;
  ctx.fillStyle = '#8a93a8';
  ctx.strokeStyle = 'rgba(138,147,168,0.25)';
  ctx.font = `${11 * dpr}px Inter, sans-serif`;
  for (let y = Math.floor(g.yTop / 100) * 100; y > g.yBottom; y -= 100) {
    const py = ((g.yTop - y) / g.cell) * sy;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(cv.width, py);
    ctx.stroke();
    ctx.fillText(`${y} m`, 6 * dpr, py - 3 * dpr);
  }
  $('section-info').textContent = `A to B, ${section.length.toFixed(0)} m · heights ${g.yTop} to ${g.yBottom} m · vertical scale ×${(sy / sx).toFixed(1)}`;
}

$('section').addEventListener('pointermove', (e) => {
  const p = planet;
  if (!p || !section || !line) return cursorCard(null);
  const cv = $<HTMLCanvasElement>('section');
  const r = cv.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const { sx, sy } = sectionFit(cv, section.canvas);
  const s = Math.floor(((e.clientX - r.left) * dpr) / sx), j = Math.floor(((e.clientY - r.top) * dpr) / sy);
  const g = p.meta.geology.grid;
  if (s < 0 || s >= section.samples || j < 0 || j >= g.ny) return cursorCard(null);
  const t = s / (section.samples - 1);
  cursorCard([line.ax + (line.bx - line.ax) * t, g.yTop - (j + 0.5) * g.cell, line.az + (line.bz - line.az) * t]);
});
$('section').addEventListener('pointerleave', () => cursorCard(null));
new ResizeObserver(() => drawSection()).observe($('section'));

function setMode(m: SliceMode): void {
  mode = m;
  document.querySelectorAll<HTMLButtonElement>('.v-modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
  if (tab === 'slice') updateSlice();
  if (tab === 'section') renderSectionNow();
}

// ---------- 3D ----------

function open3d(): void {
  const p = planet;
  if (!p) return;
  const pt = selectionPoint(p, selection) ?? map.centre();
  $('panel-3d').hidden = false;
  $('title-3d').textContent = `Flying over ${p.meta.id} · started at ${pt.x.toFixed(0)}, ${pt.z.toFixed(0)}`;
  const ore = geoReady ? collectOreCells(p.volume, pt.x, pt.z, 300) : [];
  view3d.open(p, pt.x, pt.z, $<HTMLInputElement>('xray').checked, ore, oreColors(p), names(p));
}

// ---------- generate and drop ----------

function generate(e: Event): void {
  e.preventDefault();
  const typeId = ($<HTMLSelectElement>('gen-type').value || undefined) as PlanetTypeId | undefined;
  const seedText = $<HTMLInputElement>('gen-seed').value.trim();
  const seed = seedText ? Number(seedText) : randomSeed();
  if (!Number.isInteger(seed) || seed <= 0) return status('The seed must be a positive whole number.', true);
  worker?.terminate();
  const w = (worker = new Worker(new URL('./genWorker.ts', import.meta.url), { type: 'module' }));
  status('Generating… 0%');
  w.onmessage = async (ev: MessageEvent<GenMessage>) => {
    const m = ev.data;
    if (m.kind === 'progress') return status(`Generating… ${Math.round((m.done / m.total) * 100)}%`);
    w.terminate();
    if (worker === w) worker = null;
    if (m.kind === 'error') return status(`Generation failed: ${m.message}`, true);
    try {
      await store.put(m.id, m.bytes);
      await refreshList();
      await show(await blobToPlanet(m.bytes), m.id, m.bytes.length);
      status(`Generated and stored ${m.id}.`);
    } catch (err) {
      status(`Generation failed: ${errText(err)}`, true);
    }
  };
  w.onerror = (ev) => {
    status(`Generation failed: ${ev.message}`, true);
    w.terminate();
    if (worker === w) worker = null;
  };
  w.postMessage({ seed, typeId });
}

async function openFile(file: File): Promise<void> {
  status(`Reading ${file.name}…`);
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    await show(await blobToPlanet(bytes), null, bytes.length);
  } catch (err) {
    status(`Could not open ${file.name}: ${errText(err)}`, true);
  }
}

// ---------- wiring ----------

function setTab(t: Tab): void {
  if ((t === 'section' || t === 'slice') && !geoReady) return;
  tab = t;
  for (const k of ['map', 'section', 'slice', 'table'] as const) $(`tab-${k}`).classList.toggle('on', k === t);
  $('map-panel').hidden = t === 'table';
  $('table-panel').hidden = t !== 'table';
  $('section-panel').hidden = t !== 'section';
  $('slice-bar').hidden = t !== 'slice';
  $('cursor-card').hidden = true;
  map.setLineMode(t === 'section');
  map.setLine(t === 'section' ? line : null);
  if (t === 'slice') updateSlice();
  else map.setSlice(null);
  if (t === 'section') requestAnimationFrame(drawSection);
}

$('tab-map').onclick = () => setTab('map');
$('tab-section').onclick = () => setTab('section');
$('tab-slice').onclick = () => setTab('slice');
$('tab-table').onclick = () => setTab('table');
$('search').oninput = renderList;
$('gen-form').onsubmit = generate;
$('zoom-in').onclick = () => map.zoom(1.6);
$('zoom-out').onclick = () => map.zoom(1 / 1.6);
$('zoom-fit').onclick = () => map.fit();
$('open-3d').onclick = open3d;
$('close-3d').onclick = () => {
  view3d.close();
  $('panel-3d').hidden = true;
};
$<HTMLInputElement>('xray').onchange = (e) => view3d.setGhost((e.target as HTMLInputElement).checked);
for (const [id, key] of [['layer-shading', 'shading'], ['layer-areas', 'areas'], ['layer-ore', 'ore'], ['layer-geology', 'geology'], ['layer-slope', 'slope']] as const) {
  $<HTMLInputElement>(id).onchange = (e) => map.setLayers({ [key]: (e.target as HTMLInputElement).checked });
}
$<HTMLInputElement>('slice-depth').oninput = (e) => {
  sliceDepth = Number((e.target as HTMLInputElement).value);
  $('slice-value').textContent = `${sliceDepth} m`;
  updateSlice();
};
document.querySelectorAll<HTMLButtonElement>('.v-modes button').forEach((b) => (b.onclick = () => setMode(b.dataset.mode as SliceMode)));
window.addEventListener('dragover', (e) => {
  e.preventDefault();
  document.body.classList.add('dragging');
});
window.addEventListener('dragleave', () => document.body.classList.remove('dragging'));
window.addEventListener('drop', (e) => {
  e.preventDefault();
  document.body.classList.remove('dragging');
  const f = e.dataTransfer?.files[0];
  if (f) void openFile(f);
});

renderInspector();
void refreshList().then(() => {
  const want = new URLSearchParams(location.search).get('blob');
  if (want) void openBlob(want);
});
```

- [ ] **Step 9: Type-check, test and build**

Run: `npx tsc --noEmit`
Expected: no errors. A common one: if `self.onmessage` in `genWorker.ts` does not type-check, change it to `(self as unknown as Worker).onmessage = async (e: MessageEvent<GenRequest>) => { ... }`.

Run: `npm test`
Expected: every test passes.

Run: `npm run build`
Expected: the build succeeds and writes a separate worker chunk (`dist/assets/genWorker-*.js`).

- [ ] **Step 10: Commit**

```bash
git add viewer.html src/viewer tests/viewer
git commit -m "feat: viewer section, depth slice, drill log and geology inspector"
```

---

### Task 12: Real planets, a browser check, docs and push

**Files:**
- Modify: `README.md`
- Scratch (outside the repo): `<scratchpad>/pw/underground-check.mjs`, where `<scratchpad>` is this session's scratchpad folder

**Interfaces:**
- Consumes: the whole plan.

- [ ] **Step 1: Replace the development planets**

The old `.planet` files are format version 1 and no longer open. Check that `planets/` is ignored by git, then delete them and generate new ones:

Run: `git check-ignore planets/x.planet`
Expected: `planets/x.planet` (it is ignored). If it prints nothing, stop and ask before deleting anything.

```bash
rm -f planets/*.planet
npm run gen -- --type moon --seed 1001
npm run gen -- --type storm --seed 1002
npm run gen -- --type asteroid --seed 1003
npm run gen -- --type giant --seed 1004
```

Expected: four planets, each within the size and time targets from Task 9.

- [ ] **Step 2: Check the viewer in headless Chrome**

Start the dev server if it is not running: `npx vite --port 5199 --strictPort` (in the background). playwright-core is installed in `<scratchpad>/pw/`. If it is missing, install it there: `cd <scratchpad>/pw && npm init -y && npm i playwright-core@1.56`.

Create `<scratchpad>/pw/underground-check.mjs`:

```js
import { chromium } from 'playwright-core';

const out = process.argv[2];
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));

for (const id of ['storm-1002', 'giant-1004', 'moon-1001']) {
  await page.goto(`http://localhost:5199/viewer.html?blob=${id}`);
  await page.waitForFunction(() => !document.getElementById('tab-slice').disabled, null, { timeout: 120_000 });
  await page.screenshot({ path: `${out}/${id}-map.png` });

  await page.click('#layer-geology');
  await page.screenshot({ path: `${out}/${id}-geology.png` });
  await page.click('#layer-geology');

  await page.click('#tab-slice');
  await page.fill('#slice-depth', '120');
  await page.dispatchEvent('#slice-depth', 'input');
  await page.waitForTimeout(500);
  await page.mouse.move(800, 500);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${id}-slice-rock.png` });
  await page.click('#slice-bar [data-mode="hazard"]');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${id}-slice-hazard.png` });

  await page.click('#tab-section');
  await page.waitForTimeout(200);
  const box = await page.locator('#map').boundingBox();
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.45);
  await page.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.55);
  await page.waitForTimeout(500);
  const sec = await page.locator('#section').boundingBox();
  await page.mouse.move(sec.x + sec.width / 2, sec.y + sec.height * 0.5);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${id}-section.png` });
  const info = await page.textContent('#section-info');
  if (!info.startsWith('A to B')) errors.push(`${id}: section did not render (${info})`);

  await page.click('#tab-map');
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.waitForTimeout(200);
  const log = await page.locator('.v-log div').count();
  if (log === 0) errors.push(`${id}: drill log is empty`);
  await page.screenshot({ path: `${out}/${id}-point.png` });

  await page.click('#open-3d');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${out}/${id}-3d.png` });
  await page.click('#close-3d');
}

console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'No console errors');
await browser.close();
process.exit(errors.length ? 1 : 0);
```

Run: `cd <scratchpad>/pw && mkdir -p shots && node underground-check.mjs <scratchpad>/pw/shots`
Expected: `No console errors`.

Open each screenshot with the Read tool and check:

- **Map:** the ore layer shows coloured patches, not noise. The geology layer shows broad rock regions cut by fault lines.
- **Depth slice:** rock mode shows layers and intrusions; hazards mode shows gas, water and fractured zones on the storm world; the cursor card is visible.
- **Section:** horizontal layers, offset at faults; intrusion bodies; air above the surface line; the cursor card is visible.
- **Point:** the drill log lists several rock layers.
- **3D:** ore boxes are visible from above with ghost ground off or on.

Fix anything broken, run `npm test` again, and repeat the check.

- [ ] **Step 3: Update the README**

In `README.md`, rewrite the viewer section:

- The four tabs: Map, Section, Depth slice, Table.
- The map layers, including richest ore and bedrock geology.
- Clicking a point gives its drill log; clicking two points in the Section tab draws a section.
- The depth slider and the Rock, Ore and Hazards modes.
- "Generate new" runs in the background and can take up to a minute or two in the browser.

- [ ] **Step 4: Run every check one last time**

Run: `npx tsc --noEmit && npm test && npm run build`
Expected: no type errors, every test passes, the build succeeds.

- [ ] **Step 5: Commit and push**

```bash
git add README.md
git commit -m "docs: describe the viewer's underground views"
git push origin main
```

Expected: the push succeeds. Check that no commit in this plan has an attribution trailer:

Run: `git log origin/main -15 --format=%B | grep -ci "co-authored\|generated with"`
Expected: `0`.
