# Surface Detail Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give planets real crater fields that age, talus aprons under cliffs, dunes with 32° slip faces, and boulder fields on fresh crater rims and talus, with honest materials in the volume and the boulders showing in the 3D view's rocks.

**Architecture:** Craters and dunes stay landform modules, now flagged as true size so the relief fit does not scale them. Craters come from a size-frequency curve and carry an age in their record. A new talus pass on the height grid lays scree cones at 35° below cliffs, after the landforms and before the pads. Its thickness grid goes to the volume builder, which lays a talus band on top of each column; crater floors get a breccia lens through a new `rubble` module hook. The rock scatter reads crater ages and the talus material, so no blob format change is needed.

**Tech Stack:** TypeScript, Three.js 0.171, Vite, Vitest.

**Spec:** docs/design/surface-detail.md

## Global Constraints

- No Co-Authored-By lines, no "Generated with" lines, and no mention of AI or tools anywhere: commits, files, docs.
- No folders named after tools.
- Plans go in `docs/plans/`, specs in `docs/design/`.
- Visual results are shown to the user as artifacts. The controller does that, not the tasks.
- Shader or render changes must be checked on the real GPU path. The controller does that in Task 7.
- Deterministic from the seed: no `Math.random`, no iteration over unordered keys that changes output.
- `GENERATOR_VERSION` goes to 5 (Task 1). `FORMAT_VERSION` stays 3: older blobs must still open.
- Generation time per planet at most 1.5 times today: moon-1001 12.6 s, storm-1002 38.5 s, asteroid-1003 12 s, giant-1004 43.5 s, ice-1005 49.5 s.
- `src/render/` must not import from `src/viewer/`; `src/landforms/`, `src/geology/` and `src/planetgen/` must not import from `src/render/`.
- Commits: plain conventional messages on `main`. Do not push until Task 7.

## File map

| File | Responsibility |
|---|---|
| Modify `src/data/planetTypes.ts` | Wind direction and crater population per type; crater weights |
| Modify `src/data/tuning.ts` | `detail` block: repose and slip angles, cliff rules, relief allowance |
| Modify `src/landforms/types.ts` | `unscaled` flag and `rubble` hook on landform modules |
| Modify `src/landforms/apply.ts` | Relief fit holds true-size landforms fixed, aims 16 m above the lowest relief |
| Modify `src/geology/codes.ts`, `src/geology/column.ts` | Talus band, breccia lens, true-size replay |
| Modify `src/geology/materials.ts` | New material: Talus |
| Modify `src/geology/volume.ts`, `scripts/genTiles.ts` | Talus grid reaches the column builder |
| Modify `src/landforms/impact.ts` | Crater population, age, profile, breccia fill and lens |
| Create `src/planetgen/talus.ts` | Talus aprons on the height grid |
| Modify `src/planetgen/generate.ts`, `scripts/gen.ts` | Version 5, talus in the pipeline, report line |
| Modify `src/landforms/surface.ts` | Dunes with a 32° slip face facing the type's wind |
| Modify `src/render/presets.ts`, `src/render/rocks.ts`, `src/render/surfaceSampler.ts` | Wind from the type, talus look, scree density, aged rim boulders |
| Tests | `tests/landforms/trueSize.test.ts`, `tests/geology/debris.test.ts`, `tests/planetgen/talus.test.ts` (new); `impact`, `surface`, `data`, `presets`, `rocks`, `surfaceSampler`, `pipeline`, `generate` (changed) |

---

### Task 1: Surface-detail settings and true-size landforms

**Files:**
- Modify: `src/data/planetTypes.ts`, `src/data/tuning.ts`, `src/render/presets.ts`, `src/landforms/types.ts`, `src/landforms/apply.ts`, `src/geology/column.ts`, `src/planetgen/generate.ts`
- Create: `tests/landforms/trueSize.test.ts`
- Modify tests: `tests/data/data.test.ts`, `tests/render/presets.test.ts`, `tests/landforms/pipeline.test.ts`, `tests/planetgen/generate.test.ts`

**Interfaces:**
- Consumes: `fitScale`, `prepareColumn`, `WORLD_LOOKS` as they are today.
- Produces:
  - `interface CraterPopulation { f: number; ds: [number, number]; d: [number, number]; wear: number }` exported from `src/data/planetTypes.ts`
  - `PlanetType.windDir: [number, number]` and `PlanetType.craters: CraterPopulation | null`
  - `TUNING.detail: { repose: 35; cliff: 45; minDrop: 8; talusReach: 0.4; toeWindow: 64; reliefAllowance: 16; slipFace: 32 }`
  - `LandformModule.unscaled?: boolean`
  - `GENERATOR_VERSION = 5`

- [ ] **Step 1: Write the failing tests**

Create `tests/landforms/trueSize.test.ts`:

```ts
import { afterAll, describe, expect, it } from 'vitest';
import { PLANET_TYPES, type PlanetType } from '../../src/data/planetTypes';
import { newColumn, prepareColumn } from '../../src/geology/column';
import { SAND } from '../../src/geology/materials';
import { registerLandform, unregisterLandform } from '../../src/landforms';
import type { Landform, LandformId, LandformModule } from '../../src/landforms/types';
import { generateParts } from '../../src/planetgen/generate';
import { testRaised, testType } from './fakes';

const mound = (l: Landform, x: number, z: number) => {
  const q = Math.hypot(x - l.x, z - l.z) / l.radius;
  return q < 1 ? l.size * (1 - q * q) ** 2 : 0;
};

/** A 10 m sand mound three quarters of the way in that keeps its true size. */
const testTrue: LandformModule = {
  id: 'testTrue' as LandformId, name: 'Test mound', kind: 'built', unscaled: true,
  place: (ctx) => [{ id: 'testTrue' as LandformId, x: ctx.base.size * 0.75, z: ctx.base.size * 0.75, radius: 60, size: 10, angle: 0, seed: 1, data: [] }],
  height: (l, x, z, h) => h + mound(l, x, z),
  fill: (l, x, z) => (mound(l, x, z) > 0 ? SAND : 0),
  noPads: (l, x, z) => Math.hypot(x - l.x, z - l.z) < l.radius + 40,
  inside: (l, x, z) => mound(l, x, z) > 0,
};

// Registered at load: describe bodies run at collection time.
registerLandform(testRaised);
registerLandform(testTrue);
afterAll(() => {
  unregisterLandform('testRaised');
  unregisterLandform('testTrue');
});

describe('true-size landforms', () => {
  // Far more relief than the dome can give, so the fit scales the dome by the most it may.
  const type: PlanetType = { ...testType(PLANET_TYPES.storm, [900, 1000]), landforms: { testRaised: 1, testTrue: 1 } as PlanetType['landforms'] };
  const p = generateParts(11, 'storm', { grid: { size: 1024, spacing: 8 }, depth: 40, type });

  it('scale the other landforms but keep their own height', () => {
    expect(p.geology.landformScale).toBe(2);
    const c = newColumn(p.geology);
    prepareColumn(p.geology, p.heights, 256, 256, c);
    expect(c.lift).toBeCloseTo(80, 6);
    prepareColumn(p.geology, p.heights, 768, 768, c);
    expect(c.surface - c.base).toBeCloseTo(10, 1);
  });

  it('lay their own band at true thickness', () => {
    const c = newColumn(p.geology);
    prepareColumn(p.geology, p.heights, 768, 768, c);
    expect(c.bandCount).toBe(1);
    expect(c.bands[0].fill).toBe(SAND);
    expect(c.bands[0].top - c.bands[0].bottom).toBeCloseTo(10, 1);
  });
});
```

Append to `tests/data/data.test.ts`:

```ts
describe('planet type surface detail', () => {
  it('gives every type a unit wind direction and a sensible crater population', () => {
    for (const id of PLANET_TYPE_IDS) {
      const t = PLANET_TYPES[id];
      expect(Math.hypot(t.windDir[0], t.windDir[1])).toBeCloseTo(1, 6);
      const c = t.craters;
      expect(c === null).toBe(id === 'asteroid' || id === 'giant');
      if (!c) continue;
      expect(c.f).toBeGreaterThan(0);
      expect(c.f).toBeLessThanOrEqual(0.05);
      expect(c.d[0]).toBeGreaterThanOrEqual(16);
      expect(c.d[0]).toBeLessThan(c.d[1]);
      expect(c.ds[0]).toBeLessThanOrEqual(c.ds[1]);
      expect(c.wear).toBeGreaterThanOrEqual(0);
      expect(c.wear).toBeLessThan(1);
    }
  });
});
```

Append inside the `describe('world looks', …)` block of `tests/render/presets.test.ts`:

```ts
  it('takes the wind direction from the planet type', () => {
    for (const id of PLANET_TYPE_IDS) expect(WORLD_LOOKS[id].wind).toEqual(PLANET_TYPES[id].windDir);
    expect(WORLD_LOOKS.storm.wind).toEqual([0.6, -0.8]);
  });
```

and change its import line to `import { PLANET_TYPES, PLANET_TYPE_IDS } from '../../src/data/planetTypes';`.

In `tests/landforms/pipeline.test.ts` and `tests/planetgen/generate.test.ts`, change the generator version expectation from `4` to `5`.

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/landforms/trueSize.test.ts tests/data/data.test.ts tests/render/presets.test.ts tests/landforms/pipeline.test.ts tests/planetgen/generate.test.ts`
Expected: FAIL (no `windDir`, no `craters`, scale applied to the mound, version 4).

- [ ] **Step 3: Planet types**

In `src/data/planetTypes.ts`, add above `PlanetType`:

```ts
/** A planet type's crater population (surface-detail.md, section 4.1). */
export interface CraterPopulation {
  /** Equilibrium density as a fraction of geometric saturation, at an impact rate of 1 (lunar maria about 0.02, heavily cratered ground 0.05). */
  f: number;
  /** Diameter in metres where equilibrium gives way to production (slope −3): at the youngest and the oldest age of the type's range. */
  ds: [number, number];
  /** Smallest and largest crater diameter placed, metres. */
  d: [number, number];
  /** Least wear any crater shows, 0 to 1: wind infill on the storm world, frost on the ice moon. */
  wear: number;
}
```

Add to `PlanetType`, after `landforms`:

```ts
  /** Direction the wind blows towards, (x, z), unit length. Dunes face it and sand ripples cross it. */
  windDir: [number, number];
  /** Surface craters; null where there are none (young lava, or the unchanged asteroid). */
  craters: CraterPopulation | null;
```

Add to each entry, after its `landforms: {…}`:

| Entry | Add |
|---|---|
| moon | `windDir: [1, 0], craters: { f: 0.035, ds: [100, 250], d: [24, 500], wear: 0 },` |
| storm | `windDir: [0.6, -0.8], craters: { f: 0.02, ds: [40, 40], d: [40, 400], wear: 0.5 },` |
| asteroid | `windDir: [1, 0], craters: null,` |
| giant | `windDir: [1, 0], craters: null,` |
| ice | `windDir: [1, 0], craters: { f: 0.003, ds: [24, 24], d: [24, 400], wear: 0.3 },` |

- [ ] **Step 4: Tuning**

In `src/data/tuning.ts`, add after the `geology` block:

```ts
  detail: {
    repose: 35,          // degrees, slope of talus aprons (dry scree rests at 33 to 37)
    cliff: 45,           // degrees, ground steeper than this sheds scree
    minDrop: 8,          // m, cliffs lower than this above their toe shed none
    talusReach: 0.4,     // share of a cliff's height its apron climbs
    toeWindow: 64,       // m, a cliff's toe is the lowest ground within this distance
    reliefAllowance: 16, // m, the relief fit aims this far above a type's lowest relief, as talus can fill low ground
    slipFace: 32,        // degrees, dune lee faces (dry sand avalanches at 30 to 34)
  },
```

- [ ] **Step 5: Wind in the presets**

In `src/render/presets.ts`, change the import of `PlanetTypeId` to `import { PLANET_TYPES, type PlanetTypeId } from '../data/planetTypes';` and set each world look's `wind` from its type: `wind: PLANET_TYPES.moon.windDir`, `wind: PLANET_TYPES.storm.windDir`, and so on for `giant`, `ice` and `asteroid`. Update the `wind` doc comment to "Wind direction in x, z for sand ripples: the planet type's."

- [ ] **Step 6: The `unscaled` flag and the relief fit**

In `src/landforms/types.ts`, add to `LandformModule` after `kind`:

```ts
  /**
   * True-size landforms (craters, dunes) keep measured proportions: their height changes are never scaled to fit the
   * type's relief. The fit scales the other landforms with these held fixed.
   */
  unscaled?: boolean;
```

In `src/landforms/apply.ts`, add `import { TUNING as T } from '../data/tuning';` and replace everything from `const n = base.n, sp = base.spacing;` to the end of `applyLandforms` with:

```ts
  const n = base.n, sp = base.spacing;
  // f: every landform applied in turn; fixed: the base plus the true-size landforms' changes, which are never scaled.
  const f = new Float64Array(n * n), fixed = new Float64Array(n * n);
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) f[k * n + i] = fixed[k * n + i] = base.get(i, k);
  for (const { m, list } of runs)
    for (const l of list) {
      const i0 = Math.max(0, Math.floor((l.x - l.radius) / sp)), i1 = Math.min(n - 1, Math.ceil((l.x + l.radius) / sp));
      const k0 = Math.max(0, Math.floor((l.z - l.radius) / sp)), k1 = Math.min(n - 1, Math.ceil((l.z + l.radius) / sp));
      for (let k = k0; k <= k1; k++)
        for (let i = i0; i <= i1; i++) {
          const j = k * n + i, next = m.height(l, i * sp, k * sp, f[j]);
          if (m.unscaled) fixed[j] += next - f[j];
          f[j] = next;
        }
    }
  // Talus later fills some low ground, so the fit aims a little above the type's lowest relief.
  const [lo, hi] = type.relief;
  const scale = fitScale(fixed, f, [lo + T.detail.reliefAllowance, hi]);
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++) {
      const j = k * n + i;
      heights.setHeight(i, k, fixed[j] + scale * (f[j] - fixed[j]));
    }
  return { heights, landforms: placed, scale };
```

`fitScale(fixed, f, …)` works unchanged: it searches the factor for `fixed + k · (f − fixed)`, which is the base plus the true-size changes plus `k` times the rest.

- [ ] **Step 7: The column replay honours it**

In `src/geology/column.ts`, inside `prepareColumn`'s landform loop, add `const ks = m.unscaled ? 1 : scale;` as the line after `const m = landformModule(l.id);`, change `m.uplift(l, x, z) * scale` to `m.uplift(l, x, z) * ks`, and change `dh = (next - h) * scale` to `dh = (next - h) * ks`.

- [ ] **Step 8: Generator version**

In `src/planetgen/generate.ts`, set `export const GENERATOR_VERSION = 5;`.

- [ ] **Step 9: Run the tests, the whole suite and tsc**

Run: `npx vitest run tests/landforms/trueSize.test.ts tests/data/data.test.ts tests/render/presets.test.ts`
Expected: PASS.
Run: `npx vitest run && npx tsc --noEmit`
Expected: all pass. `tests/landforms/types.test.ts` checks that final relief stays in each type's range with the 16 m allowance.

- [ ] **Step 10: Commit**

```bash
git add src/data/planetTypes.ts src/data/tuning.ts src/render/presets.ts src/landforms/types.ts src/landforms/apply.ts src/geology/column.ts src/planetgen/generate.ts tests/landforms/trueSize.test.ts tests/data/data.test.ts tests/render/presets.test.ts tests/landforms/pipeline.test.ts tests/planetgen/generate.test.ts
git commit -m "feat: true-size landforms, wind direction and crater populations per type, generator version 5"
```

---

### Task 2: Talus and breccia lenses in the underground

**Files:**
- Modify: `src/geology/materials.ts`, `src/geology/codes.ts`, `src/geology/column.ts`, `src/geology/volume.ts`, `src/landforms/types.ts`, `src/planetgen/generate.ts`, `scripts/genTiles.ts`, `src/render/presets.ts`
- Create: `tests/geology/debris.test.ts`
- Modify tests: `tests/render/presets.test.ts`

**Interfaces:**
- Consumes: Task 1's `unscaled` replay factor `ks` in `prepareColumn`.
- Produces:
  - `TALUS = 33` in `src/geology/materials.ts` (`'talus'`, `'Talus'`, `0x8f8a84`, hardness 1, porous)
  - `RUBBLE_LAYER = -5` in `src/geology/codes.ts`, re-exported from `column.ts`
  - `LandformModule.rubble?(l: Landform, x: number, z: number): number` — metres of breccia under the surface the landform leaves, before the landform scale
  - `ColumnContext.talus: number` and `ColumnContext.rubbleBottom: number`
  - `prepareColumn(g, heights, x, z, c, talus = 0): void`
  - `fillColumn(g, heights, ci, ck, c, info, out, talus: Float32Array | null = null): void`
  - `buildTiles(g, heights, areas, from, to, onTile?, talus: Float32Array | null = null)`
  - `buildVolume(g, heights, areas, onTile?, talus: Float32Array | null = null)`
  - `PlanetParts.talus: Float32Array | null` (null until Task 4)

- [ ] **Step 1: Write the failing tests**

Create `tests/geology/debris.test.ts`:

```ts
import { afterAll, describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { BUILT_LAYER, CAVE, RUBBLE_LAYER, evalCell, fillColumn, newCellInfo, newColumn, prepareColumn } from '../../src/geology/column';
import { BRECCIA, SAND, TALUS, material } from '../../src/geology/materials';
import { buildGeology } from '../../src/geology/model';
import { landformModule, registerLandform, unregisterLandform } from '../../src/landforms';
import type { Landform, LandformId, LandformModule } from '../../src/landforms/types';
import { generateHeights } from '../../src/planetgen/terrain';

const q = (l: Landform, x: number, z: number) => Math.hypot(x - l.x, z - l.z) / l.radius;

/** A bowl `size` deep with a 30 m breccia lens under its floor. */
const testBowl: LandformModule = {
  id: 'testBowl' as LandformId, name: 'Test bowl', kind: 'cut',
  place: () => [],
  height: (l, x, z, h) => (q(l, x, z) < 1 ? h - l.size * (1 - q(l, x, z) ** 2) : h),
  rubble: (l, x, z) => (q(l, x, z) < 1 ? 30 * (1 - q(l, x, z) ** 2) : 0),
  inside: (l, x, z) => q(l, x, z) < 1,
};

/** A sand mound `size` tall. */
const testMound: LandformModule = {
  id: 'testMound' as LandformId, name: 'Test mound', kind: 'built',
  place: () => [],
  height: (l, x, z, h) => (q(l, x, z) < 1 ? h + l.size * (1 - q(l, x, z) ** 2) : h),
  fill: (l, x, z) => (q(l, x, z) < 1 ? SAND : 0),
  inside: (l, x, z) => q(l, x, z) < 1,
};

registerLandform(testBowl);
registerLandform(testMound);
afterAll(() => {
  unregisterLandform('testBowl');
  unregisterLandform('testMound');
});

const one = (id: string, x: number, z: number, radius: number, size: number): Landform =>
  ({ id: id as LandformId, x, z, radius, size, angle: 0, seed: 1, data: [] });

/** A real moon with these landforms laid on it by hand, at scale 1. */
function world(list: Landform[]) {
  const heights = generateHeights(5, PLANET_TYPES.moon, { size: 1024, spacing: 4 });
  const g = buildGeology(5, PLANET_TYPES.moon, heights, 40);
  g.landforms = list;
  g.landformScale = 1;
  for (let k = 0; k < heights.n; k++)
    for (let i = 0; i < heights.n; i++) {
      const x = i * heights.spacing, z = k * heights.spacing;
      let h = heights.get(i, k);
      for (const l of list) if (Math.abs(x - l.x) <= l.radius && Math.abs(z - l.z) <= l.radius) h = landformModule(l.id).height(l, x, z, h);
      heights.setHeight(i, k, h);
    }
  return { g, heights, c: newColumn(g), info: newCellInfo() };
}

describe('talus in the volume', () => {
  it('is a loose, porous material with the gravel look', () => {
    expect(material(TALUS)).toMatchObject({ key: 'talus', name: 'Talus', hardness: 1, solid: true, porous: true });
  });

  it('lies on top of everything, with built bands hung below it', () => {
    const { g, heights, c, info } = world([one('testMound', 512, 512, 100, 12)]);
    prepareColumn(g, heights, 512, 512, c, 6);
    expect(c.talus).toBe(6);
    expect(c.bands[0].top).toBeCloseTo(c.surface - 6, 6);
    evalCell(g, c, c.surface - 1, info);
    expect(info.material).toBe(TALUS);
    expect(info.layer).toBe(BUILT_LAYER);
    expect(info.ore).toBe(0);
    evalCell(g, c, c.surface - 8, info);
    expect(info.material).toBe(SAND);
  });

  it('is read from the talus grid at the column centre', () => {
    const { g, heights } = world([]);
    const talus = new Float32Array(heights.n * heights.n);
    const ci = 100, ck = 120, x = (ci + 0.5) * g.grid.cell, z = (ck + 0.5) * g.grid.cell;
    talus[Math.round(z / heights.spacing) * heights.n + Math.round(x / heights.spacing)] = 9;
    const top = (grid: Float32Array | null) => {
      const out = new Uint8Array(g.grid.ny * 3);
      fillColumn(g, heights, ci, ck, newColumn(g), newCellInfo(), out, grid);
      let j = 0;
      while (!material(out[j * 3]).solid) j++;
      return out[j * 3];
    };
    expect(top(talus)).toBe(TALUS);
    expect(top(null)).not.toBe(TALUS);
  });
});

describe('breccia lenses', () => {
  it('lie under a floor, below the regolith, with no ore or caves', () => {
    const { g, heights, c, info } = world([one('testBowl', 512, 512, 150, 20)]);
    prepareColumn(g, heights, 512, 512, c);
    expect(c.rubbleBottom).toBeCloseTo(c.surface - 30, 1);
    for (let d = Math.ceil(c.regolith) + 1; d < 29; d += 2) {
      evalCell(g, c, c.surface - d, info);
      expect(info.material).toBe(BRECCIA);
      expect(info.layer).toBe(RUBBLE_LAYER);
      expect(info.ore).toBe(0);
      expect(info.cave).toBe(CAVE.none);
    }
    evalCell(g, c, c.surface - 32, info);
    expect(info.layer).not.toBe(RUBBLE_LAYER);
  });

  it('hang from the floor they formed under, not from later ground', () => {
    const { g, heights, c } = world([one('testBowl', 512, 512, 150, 20), one('testMound', 512, 512, 60, 12)]);
    prepareColumn(g, heights, 512, 512, c);
    expect(c.rubbleBottom).toBeCloseTo(c.surface - 12 - 30, 1);
  });
});
```

Append inside `describe('material looks', …)` of `tests/render/presets.test.ts`:

```ts
  it('draws talus with the gravel pattern', () => {
    expect(MATERIAL_LOOKS[TALUS].pattern).toBe(PATTERN.gravel);
  });
```

and add `TALUS` to its materials import.

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/geology/debris.test.ts tests/render/presets.test.ts`
Expected: FAIL (`TALUS`, `RUBBLE_LAYER` and the talus argument do not exist).

- [ ] **Step 3: Material, layer code, hook**

In `src/geology/materials.ts`, change `ICE_CRUST = 30, METHANE_ICE = 31, SAND = 32;` to `ICE_CRUST = 30, METHANE_ICE = 31, SAND = 32, TALUS = 33;` and add to the table after the sand line:

```ts
    def(TALUS, 'talus', 'Talus', 0x8f8a84, 1, { porous: true }),
```

In `src/geology/codes.ts`, change the first line to:

```ts
export const BRECCIA_LAYER = -2, INTRUSION_LAYER = -3, BUILT_LAYER = -4, RUBBLE_LAYER = -5;
```

In `src/render/presets.ts`, add `TALUS` to the materials import and `[TALUS]: PATTERN.gravel,` to `PATTERN_OF`.

In `src/landforms/types.ts`, add to `LandformModule` after `fill`:

```ts
  /**
   * Metres of broken rock (impact breccia) under the surface this landform leaves at (x, z), before the landform scale.
   * The lens hangs from that surface, so later cuts wear it from the top. Crater floors use it.
   */
  rubble?(l: Landform, x: number, z: number): number;
```

- [ ] **Step 4: The column**

In `src/geology/column.ts`:

1. Import `TALUS` with the other materials and change the codes import and re-export to include `RUBBLE_LAYER`:

```ts
import { BRECCIA_LAYER, BUILT_LAYER, CAVE, INTRUSION_LAYER, ORE_SOURCE, RUBBLE_LAYER } from './codes';
export { BRECCIA_LAYER, BUILT_LAYER, CAVE, INTRUSION_LAYER, ORE_SOURCE, RUBBLE_LAYER };
```

2. Add to `ColumnContext`, after `liftDepth`:

```ts
  /** Metres of talus on top of the column, from the talus grid; 0 for none. */
  talus: number;
  /** Height above which cells lie in a breccia lens under a crater floor; Infinity for none. */
  rubbleBottom: number;
```

and to `newColumn`'s object: `talus: 0, rubbleBottom: Infinity,`. In `CellInfo`, change the `layer` comment to "Stack index, −1 basement, BRECCIA_LAYER, INTRUSION_LAYER, BUILT_LAYER or RUBBLE_LAYER."

3. Change `prepareColumn`'s signature to `export function prepareColumn(g: GeologyMeta, heights: HeightField, x: number, z: number, c: ColumnContext, talus = 0): void`. After `c.base = …;` add:

```ts
  c.talus = talus;
  c.rubbleBottom = Infinity;
```

Change `let h = c.base, n = 0;` to `let h = c.base, hs = c.base, n = 0;` and add a comment line above it: `// hs follows the surface after each landform, in final metres, so a crater's breccia lens hangs from its own floor.` Inside the loop, replace

```ts
    const next = m.height(l, x, z, h), dh = (next - h) * ks;
    h = next;
```

with

```ts
    const next = m.height(l, x, z, h), dh = (next - h) * ks;
    h = next;
    hs += dh;
    if (m.rubble) {
      const r = m.rubble(l, x, z) * ks;
      if (r > 0) c.rubbleBottom = Math.min(c.rubbleBottom, hs - r);
    }
```

Change `let top = c.surface;` (where the bands are hung) to `let top = c.surface - c.talus;` with the comment `// Top first, hung from the final surface under any talus.`

4. In `evalCell`, after the buried-crater block (`if (c.bowl > 0 && d < c.bowl) {…}`), add:

```ts
  // Breccia lenses under the floors of surface craters.
  if (y > c.rubbleBottom) {
    mat = BRECCIA;
    layer = RUBBLE_LAYER;
  }
```

Replace the built-landform block

```ts
  // Built landforms: each one's own material in its own band under the surface.
  let built = false;
  for (let i = 0; i < c.bandCount; i++)
    if (y > c.bands[i].bottom) {
      mat = c.bands[i].fill;
      layer = BUILT_LAYER;
      built = true;
      break;
    }
```

with

```ts
  // Talus on top, then built landforms: each one's own material in its own band under it.
  let built = false;
  if (d < c.talus) {
    mat = TALUS;
    layer = BUILT_LAYER;
    built = true;
  } else
    for (let i = 0; i < c.bandCount; i++)
      if (y > c.bands[i].bottom) {
        mat = c.bands[i].fill;
        layer = BUILT_LAYER;
        built = true;
        break;
      }
```

Change the ore gate `if (!inRegolith && !built) {` to `if (!inRegolith && !built && layer !== RUBBLE_LAYER) {` and the cave gate `if (!built && d > c.regolith + 4) {` to `if (!built && layer !== RUBBLE_LAYER && d > c.regolith + 4) {`.

5. Replace `fillColumn` with:

```ts
/**
 * Fills `out` with the column's cells, top first, three bytes each: material, ore, flags.
 * `talus` is the talus thickness per height sample (row by row, z then x), or null for none.
 */
export function fillColumn(
  g: GeologyMeta, heights: HeightField, ci: number, ck: number, c: ColumnContext, info: CellInfo, out: Uint8Array, talus: Float32Array | null = null,
): void {
  const { cell, ny, yTop } = g.grid;
  const x = Math.min(heights.size, (ci + 0.5) * cell), z = Math.min(heights.size, (ck + 0.5) * cell);
  const t = talus ? talus[Math.round(z / heights.spacing) * heights.n + Math.round(x / heights.spacing)] : 0;
  prepareColumn(g, heights, x, z, c, t);
  for (let j = 0; j < ny; j++) {
    evalCell(g, c, yTop - (j + 0.5) * cell, info);
    out[j * 3] = info.material;
    out[j * 3 + 1] = info.ore;
    out[j * 3 + 2] = info.flags;
  }
}
```

- [ ] **Step 5: The talus grid reaches the builders**

In `src/geology/volume.ts`, give `buildTiles` a last parameter `talus: Float32Array | null = null` (after `onTile?: () => void`), pass it as the last argument of `fillColumn(g, heights, ci, ck, c, info, cells, talus)`, give `buildVolume` a last parameter `talus: Float32Array | null = null`, and pass it on: `buildTiles(g, heights, areas, 0, total, () => onTile?.(++done, total), talus)`.

In `src/planetgen/generate.ts`, add to `PlanetParts`:

```ts
  /** Talus thickness per height sample in metres (row by row, z then x); null where the type has no landforms. */
  talus: Float32Array | null;
```

return `{ id, heights, landingAreas, geology, talus: null }` from `generateParts`, and in `generatePlanet` call `buildVolume(parts.geology, parts.heights, parts.landingAreas, opts.onProgress, parts.talus)`.

In `scripts/genTiles.ts`, pass `parts.talus` as the last argument of `buildTiles`.

- [ ] **Step 6: Run the tests, the whole suite and tsc**

Run: `npx vitest run tests/geology/debris.test.ts tests/render/presets.test.ts`
Expected: PASS. If the lens test hits an intrusion at (512, 512) on this moon, move both test landforms to another point clear of intrusions and say so in the report.
Run: `npx vitest run && npx tsc --noEmit`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add src/geology/materials.ts src/geology/codes.ts src/geology/column.ts src/geology/volume.ts src/landforms/types.ts src/planetgen/generate.ts scripts/genTiles.ts src/render/presets.ts tests/geology/debris.test.ts tests/render/presets.test.ts
git commit -m "feat(geology): talus material and band, breccia lenses under landforms that leave rubble"
```

---

### Task 3: Crater population and ageing

**Files:**
- Modify: `src/landforms/impact.ts`, `src/data/planetTypes.ts`
- Modify tests: `tests/landforms/impact.test.ts`

**Interfaces:**
- Consumes: `PlanetType.craters`, `LandformModule.unscaled` and `rubble` (Tasks 1–2), `BRECCIA`, `RUBBLE_LAYER`.
- Produces, from `src/landforms/impact.ts`:
  - `EJECTA_OUT = 2`
  - `cumulativeCraters(d: number, f: number, ds: number): number` — craters per km² wider than `d` metres
  - `craterDiameter(n: number, f: number, ds: number): number` — its inverse
  - `depthRatio(age: number): number`, `rimRatio(age: number): number`
  - `interface CraterSettings { f: number; ds: number; dMin: number; dMax: number; wear: number }`
  - `craterSettings(pop: CraterPopulation, p: GeologyParams, ageRange: [number, number], relief: number): CraterSettings`
  - `craterProfile(q: number, depth: number, rim: number, age = 0): number`
  - crater records: `data = [crater radius, rim height, age]`, `radius = 2 × crater radius`, `size = depth`, oldest first

- [ ] **Step 1: Write the failing tests**

In `tests/landforms/impact.test.ts`, replace the imports and the whole `describe('craters', …)` block with:

```ts
import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { RUBBLE_LAYER, evalCell, newCellInfo, newColumn, prepareColumn } from '../../src/geology/column';
import { BRECCIA } from '../../src/geology/materials';
import { mulberry32 } from '../../src/core/random';
import {
  crater, craterDiameter, craterProfile, craterSettings, cumulativeCraters, depthRatio, glassCrater, rimRatio, rings,
} from '../../src/landforms/impact';
import { generateParts } from '../../src/planetgen/generate';
import { checkContract, ctxFor, heightAfter } from './helpers';

describe('crater counts', () => {
  it('match the published equilibrium numbers and slopes', () => {
    // 2% of saturation: about 310 craters of 10 m or more per km² (research notes, section 1.1).
    expect(cumulativeCraters(10, 0.02, 1000)).toBeCloseTo(308, 0);
    expect(cumulativeCraters(25, 0.03, 100) / cumulativeCraters(50, 0.03, 100)).toBeCloseTo(4, 6);
    expect(cumulativeCraters(200, 0.03, 100) / cumulativeCraters(400, 0.03, 100)).toBeCloseTo(8, 6);
  });

  it('invert exactly on both sides of the transition', () => {
    for (const d of [24, 60, 99, 150, 480]) expect(craterDiameter(cumulativeCraters(d, 0.03, 100), 0.03, 100)).toBeCloseTo(d, 6);
  });

  it('draw diameters with slope −2 in equilibrium and −3 above it', () => {
    const r = mulberry32(5), f = 0.03;
    const draw = (ds: number, lo: number, hi: number) => {
      const nLo = cumulativeCraters(lo, f, ds), nHi = cumulativeCraters(hi, f, ds);
      return Array.from({ length: 20000 }, () => craterDiameter(nHi + (nLo - nHi) * r(), f, ds));
    };
    const slope = (list: number[], a: number, b: number) =>
      Math.log(list.filter((d) => d >= b).length / list.filter((d) => d >= a).length) / Math.log(b / a);
    expect(slope(draw(1000, 24, 500), 30, 120)).toBeCloseTo(-2, 1);
    expect(slope(draw(24, 24, 500), 30, 120)).toBeCloseTo(-3, 1);
  });
});

describe('crater shapes', () => {
  it('are bowls 0.2 deep with a 0.04 rim when fresh, and shallow when worn', () => {
    expect(depthRatio(0)).toBeCloseTo(0.2, 6);
    expect(depthRatio(1)).toBeCloseTo(0.03, 6);
    expect(rimRatio(0)).toBeCloseTo(0.04, 6);
    expect(rimRatio(1)).toBe(0);
    expect(craterProfile(0, 20, 4)).toBeCloseTo(-20, 6);
    expect(craterProfile(1, 20, 4)).toBeCloseTo(4, 6);
    expect(craterProfile(1.4, 20, 4)).toBeCloseTo(4 / 1.4 ** 3, 6);
    expect(craterProfile(2, 20, 4)).toBe(0);
  });

  it('have flat infilled floors when worn, and no step at the rim at any age', () => {
    expect(craterProfile(0.3, 3, 0, 1)).toBeCloseTo(craterProfile(0, 3, 0, 1), 6);
    for (const age of [0, 0.2, 0.5, 0.8, 1]) {
      const depth = 100 * depthRatio(age), rim = 100 * rimRatio(age);
      expect(craterProfile(0, depth, rim, age)).toBeCloseTo(-depth, 6);
      expect(Math.abs(craterProfile(0.999, depth, rim, age) - craterProfile(1.001, depth, rim, age))).toBeLessThan(0.05 * depth);
    }
  });
});

describe('craters', () => {
  it('place the expected number for the planet, with the right share of large ones', () => {
    const ctx = ctxFor('moon', 21, { params: { impacts: 1, age: 4.5 } });
    const list = crater.place(ctxFor('moon', 21, { params: { impacts: 1, age: 4.5 } }));
    const s = craterSettings(PLANET_TYPES.moon.craters!, ctx.geology.params, PLANET_TYPES.moon.geology.age, ctx.relief);
    const km2 = (ctx.base.size / 1000) ** 2;
    expect(list.length).toBe(Math.round((cumulativeCraters(s.dMin, s.f, s.ds) - cumulativeCraters(s.dMax, s.f, s.ds)) * km2));
    const wide = list.filter((l) => 2 * l.data[0] >= 2 * s.dMin).length / list.length;
    expect(wide).toBeGreaterThan(0.25 * 0.8);
    expect(wide).toBeLessThan(0.25 * 1.2);
  });

  it('are mostly worn on the moon, with a few fresh ones, oldest first', () => {
    const list = crater.place(ctxFor('moon', 21, { params: { impacts: 1 } }));
    const ages = list.map((l) => l.data[2]);
    expect(ages.reduce((a, b) => a + b, 0) / ages.length).toBeGreaterThan(0.45);
    const fresh = ages.filter((a) => a < 0.1).length / ages.length;
    expect(fresh).toBeGreaterThan(0.01);
    expect(fresh).toBeLessThan(0.15);
    for (let i = 1; i < ages.length; i++) expect(ages[i]).toBeLessThanOrEqual(ages[i - 1]);
  });

  it('are never less worn than wind or frost allows', () => {
    const storm = crater.place(ctxFor('storm', 5, { params: { impacts: 1 } }));
    const ice = crater.place(ctxFor('ice', 5, { params: { impacts: 1 } }));
    expect(storm.length).toBeGreaterThan(0);
    expect(ice.length).toBeGreaterThan(0);
    for (const l of storm) expect(l.data[2]).toBeGreaterThanOrEqual(0.5);
    for (const l of ice) expect(l.data[2]).toBeGreaterThanOrEqual(0.3);
    expect(crater.place(ctxFor('giant', 5))).toEqual([]);
  });

  it('keep the module rules, at true size, with depth set by age', () => {
    expect(crater.unscaled).toBe(true);
    const list = checkContract(crater, () => ctxFor('moon', 21, { params: { impacts: 1 } }));
    for (const l of list) {
      expect(l.radius).toBeCloseTo(2 * l.data[0], 1);
      expect(l.size).toBeCloseTo(2 * l.data[0] * depthRatio(l.data[2]), 1);
      expect(crater.height(l, l.x, l.z, 0)).toBeCloseTo(-l.size, 6);
    }
  });

  it('raise breccia rims and leave a breccia lens under the floor', () => {
    const l = crater.place(ctxFor('moon', 21, { params: { impacts: 1 } })).find((c) => c.data[2] < 0.1 && c.data[0] > 20)!;
    const r = l.data[0];
    expect(crater.fill!(l, l.x + r, l.z)).toBe(BRECCIA);
    expect(crater.fill!(l, l.x, l.z)).toBe(0);
    expect(crater.rubble!(l, l.x, l.z)).toBeCloseTo(0.6 * r - l.size, 6);
    expect(crater.rubble!(l, l.x + r * 1.01, l.z)).toBe(0);
  });

  it('put that lens in the volume of a real moon', () => {
    const p = generateParts(3, 'moon', { grid: { size: 2048, spacing: 4 }, depth: 40 });
    const g = p.geology;
    const big = g.landforms.filter((l) => l.id === 'crater').sort((a, b) => b.data[0] - a.data[0])[0];
    const c = newColumn(g), info = newCellInfo();
    prepareColumn(g, p.heights, big.x, big.z, c);
    expect(c.rubbleBottom).toBeLessThan(c.surface - c.regolith - 2);
    evalCell(g, c, c.surface - c.regolith - 1, info);
    expect(info.material).toBe(BRECCIA);
    expect(info.layer).toBe(RUBBLE_LAYER);
    expect(info.ore).toBe(0);
  }, 60_000);
});
```

Keep the glassed crater, glassed crater continuity and ring structure tests as they are.

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/landforms/impact.test.ts`
Expected: FAIL (the new functions do not exist).

- [ ] **Step 3: Write the crater code**

In `src/landforms/impact.ts`, replace the imports and everything from `/** Rim falls back…` down to the end of the `crater` module with:

```ts
import type { CraterPopulation } from '../data/planetTypes';
import { BRECCIA } from '../geology/materials';
import type { GeologyParams } from '../geology/params';
import type { Landform, LandformModule } from './types';
import { clamp01, dist, landform, r2, seedFrom, spot, sstep } from './shape';

/** Ejecta reaches this many crater radii; a crater record's radius. */
export const EJECTA_OUT = 2;

/** Geometric saturation: N(>D) = 1.54 D⁻² per km² with D in km (Gault 1970), written for D in metres. */
const SATURATION = 1.54e6;

/** Planets of this width get the glassed craters' base count; a wider planet gets more, by area. */
const AREA_UNIT = 4000;

/** Craters per km² wider than `d` metres: equilibrium (slope −2) up to `ds`, production (slope −3) above. */
export function cumulativeCraters(d: number, f: number, ds: number): number {
  const eq = (x: number) => (f * SATURATION) / (x * x);
  return d <= ds ? eq(d) : eq(ds) * (ds / d) ** 3;
}

/** The diameter wider than which there are `n` craters per km²: the inverse of cumulativeCraters. */
export function craterDiameter(n: number, f: number, ds: number): number {
  const atDs = (f * SATURATION) / (ds * ds);
  return n >= atDs ? Math.sqrt((f * SATURATION) / n) : ds * (atDs / n) ** (1 / 3);
}

/** Depth over diameter: 0.20 fresh (LROC), 0.03 worn out. */
export const depthRatio = (age: number) => 0.2 + (0.03 - 0.2) * age ** 0.7;
/** Rim height over diameter: 0.04 fresh (Melosh), none when worn out. */
export const rimRatio = (age: number) => 0.04 * (1 - age);

export interface CraterSettings {
  /** Fraction of geometric saturation. */
  f: number;
  /** Transition diameter, metres. */
  ds: number;
  dMin: number;
  dMax: number;
  wear: number;
}

/** One planet's crater population, from its type's and its geology's values. */
export function craterSettings(pop: CraterPopulation, p: GeologyParams, ageRange: [number, number], relief: number): CraterSettings {
  const t = ageRange[1] > ageRange[0] ? clamp01((p.age - ageRange[0]) / (ageRange[1] - ageRange[0])) : 1;
  return {
    f: pop.f * p.impacts,
    ds: pop.ds[0] + (pop.ds[1] - pop.ds[0]) * t,
    dMin: pop.d[0],
    // A fresh bowl stays within 35% of the planet's relief.
    dMax: Math.max(pop.d[0] * 2, Math.min(pop.d[1], (relief * 0.35) / depthRatio(0))),
    wear: pop.wear,
  };
}

/**
 * Height change across a crater: `q` is distance over crater radius, `age` 0 fresh to 1 worn out.
 * Fresh: a paraboloid bowl to −depth with a sharp rim crest of +rim at q = 1, and ejecta thinning as q⁻³ to EJECTA_OUT.
 * Worn: a smooth dimple a quarter wider, with a flat infilled floor and a low rounded rim. Ages in between blend the two.
 */
export function craterProfile(q: number, depth: number, rim: number, age = 0): number {
  if (q >= EJECTA_OUT) return 0;
  const fade = 1 - sstep(1.5, EJECTA_OUT, q);
  const fresh = q < 1 ? -depth * (1 - q * q) + rim * q ** 4 : rim * q ** -3 * fade;
  if (age <= 0) return fresh;
  const s = q / 1.25;
  const dimple = s < 1 ? -depth * Math.min(1, (1 - s * s) ** 2 * (1 + 1.5 * age)) : 0;
  const worn = dimple + rim * Math.exp(-(((q - 1.05) / 0.3) ** 2)) * fade * sstep(0.4, 0.7, q);
  return fresh + (worn - fresh) * sstep(0, 0.6, age);
}

const profileAt = (l: Landform, x: number, z: number) => craterProfile(dist(l, x, z) / l.data[0], l.size, l.data[1], l.data[2]);

/**
 * Surface craters with the measured size spread for the planet's age, each with its own wear.
 * data: [crater radius, rim height, age], age 0 fresh to 1 worn out. Stored oldest first, so younger craters cut older ones.
 */
export const crater: LandformModule = {
  id: 'crater', name: 'Crater', kind: 'cut', unscaled: true,
  place(ctx) {
    const pop = ctx.type.craters;
    if (!pop) return [];
    const s = craterSettings(pop, ctx.geology.params, ctx.type.geology.age, ctx.relief);
    const size = ctx.base.size, km2 = (size / 1000) ** 2;
    const nMin = cumulativeCraters(s.dMin, s.f, s.ds), nMax = cumulativeCraters(s.dMax, s.f, s.ds);
    const count = Math.round(ctx.weight * (nMin - nMax) * km2);
    const out: Landform[] = [];
    for (let i = 0; i < count; i++) {
      const d = craterDiameter(nMax + (nMin - nMax) * ctx.rand(), s.f, s.ds);
      // Most craters are old, as on a surface in equilibrium; craters wider than ds wear more slowly.
      const worn = (1 - (1 - ctx.rand()) ** 2) * Math.min(1, Math.sqrt(s.ds / d));
      const age = Math.round((s.wear + (1 - s.wear) * worn) * 100) / 100;
      const r = d / 2;
      out.push(landform('crater', spot(ctx.rand, size, r * EJECTA_OUT), spot(ctx.rand, size, r * EJECTA_OUT), r * EJECTA_OUT,
        d * depthRatio(age), seedFrom(ctx.rand), 0, [r2(r), r2(d * rimRatio(age)), age]));
    }
    return out.sort((a, b) => b.data[2] - a.data[2]);
  },
  height: (l, x, z, h) => h + profileAt(l, x, z),
  fill: (l, x, z) => (profileAt(l, x, z) > 0.05 ? BRECCIA : 0),
  // The lens under a simple crater, 0.1 D at the centre when fresh, plus whatever has filled it since.
  rubble(l, x, z) {
    const q = dist(l, x, z) / l.data[0];
    return q < 1 ? Math.max(0, 0.6 * l.data[0] - l.size) * (1 - q * q) : 0;
  },
  inside: (l, x, z) => dist(l, x, z) < l.data[0],
};
```

`0.6 × crater radius` is `0.3 D`: fresh depth 0.2 D leaves a 0.1 D lens, and a worn crater 0.03 D deep has 0.27 D of lens and infill. The glassed crater keeps calling `craterProfile(q, depth, rim)`, which is the fresh profile, and keeps using `AREA_UNIT`, which the block above defines again. The old `RIM_OUT` and `softness` are gone; nothing else used them.

- [ ] **Step 4: Crater weights**

In `src/data/planetTypes.ts`, change the storm world's `crater: 0.2` and the ice moon's `crater: 0.4` to `crater: 1`. The curve now decides how many.

- [ ] **Step 5: Run the tests, the whole suite and tsc**

Run: `npx vitest run tests/landforms/impact.test.ts`
Expected: PASS. If the volume test's largest crater sits under an intrusion or a spire on seed 3, try seeds 4, 5, … and report the seed used.
Run: `npx vitest run && npx tsc --noEmit`
Expected: all pass. Check in particular `tests/landforms/bands.test.ts` ("keep a dune its sand when it lies in a crater"): its hand-made crater record has `data: [150, 0]`, no age, so it is fresh, and the dune's sand band still lies above the new breccia lens. `tests/landforms/types.test.ts` checks relief over ten seeds per type with the true-size craters.

- [ ] **Step 6: Commit**

```bash
git add src/landforms/impact.ts src/data/planetTypes.ts tests/landforms/impact.test.ts
git commit -m "feat(landforms): crater fields with real size spread and ageing, breccia rims and lenses"
```

---

### Task 4: Talus aprons below cliffs

**Files:**
- Create: `src/planetgen/talus.ts`, `tests/planetgen/talus.test.ts`
- Modify: `src/planetgen/generate.ts`, `scripts/gen.ts`

**Interfaces:**
- Consumes: `TUNING.detail` (Task 1), `PlanetParts.talus` and the talus plumbing (Task 2), `HEIGHT_STEPS_PER_METRE`.
- Produces:
  - `interface TalusOptions { repose: number; cliff: number; minDrop: number; reach: number; toeWindow: number }`
  - `TALUS_DEFAULTS: TalusOptions`
  - `addTalus(heights: HeightField, o?: TalusOptions): Float32Array` — raises `heights` in place, returns metres added per sample
  - `trimTalus(talus: Float32Array, before: Int16Array, after: Int16Array): void`
  - `generateParts` fills `PlanetParts.talus` on types with landforms

- [ ] **Step 1: Write the failing tests**

Create `tests/planetgen/talus.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { fillColumn, newCellInfo, newColumn } from '../../src/geology/column';
import { TALUS, material } from '../../src/geology/materials';
import { generateParts } from '../../src/planetgen/generate';
import { HeightField } from '../../src/planetgen/heightField';
import { addTalus, trimTalus } from '../../src/planetgen/talus';

const deg = (rise: number, run: number) => (Math.atan(rise / run) * 180) / Math.PI;

/** A 400 m square with a vertical cliff `height` tall where x reaches 200 m (or x + z reaches 400 m when diagonal). */
function cliff(height: number, diagonal = false): HeightField {
  const f = new HeightField(400, 2);
  for (let k = 0; k < f.n; k++) for (let i = 0; i < f.n; i++) f.setHeight(i, k, (diagonal ? i + k < 200 : i < 100) ? height : 0);
  return f;
}

describe('talus', () => {
  it('lays an apron at 35 degrees below a tall cliff, reaching 40% of the way up', () => {
    const f = cliff(60), dep = addTalus(f), k = 100, n = f.n;
    // The source is the face cell at i = 99; the apron starts one cell out.
    expect(f.get(100, k)).toBeCloseTo(0.4 * 60 - 2 * Math.tan((35 * Math.PI) / 180), 1);
    expect(deg(f.get(102, k) - f.get(112, k), 20)).toBeCloseTo(35, 0);
    expect(dep[k * n + 110]).toBeGreaterThan(0);
    expect(dep[k * n + 120]).toBe(0);
    for (let i = 0; i < 100; i++) expect(dep[k * n + i]).toBe(0);
  });

  it('keeps the angle on a diagonal cliff', () => {
    const f = cliff(60, true);
    const slope = deg(f.get(104, 104) - f.get(110, 110), 6 * 2 * Math.SQRT2);
    expect(Math.abs(slope - 35)).toBeLessThan(1.5);
  });

  it('leaves low steps and gentle slopes alone', () => {
    expect(addTalus(cliff(5)).every((v) => v === 0)).toBe(true);
    const ramp = new HeightField(400, 2);
    for (let k = 0; k < ramp.n; k++) for (let i = 0; i < ramp.n; i++) ramp.setHeight(i, k, i * 2 * Math.tan((30 * Math.PI) / 180));
    expect(addTalus(ramp).every((v) => v === 0)).toBe(true);
  });

  it('returns exactly what it added, and the same every time', () => {
    const f = cliff(40), before = Int16Array.from(f.data), dep = addTalus(f);
    for (let j = 0; j < dep.length; j++) expect(dep[j]).toBeCloseTo((f.data[j] - before[j]) / 50, 4);
    expect(addTalus(cliff(40))).toEqual(dep);
  });

  it('thins where a pad lowered the ground', () => {
    const t = Float32Array.from([3, 3, 0]);
    trimTalus(t, Int16Array.from([500, 500, 500]), Int16Array.from([400, 600, 400]));
    expect(Array.from(t)).toEqual([1, 3, 0]);
  });

  it('puts talus at the top of the columns under a real storm world apron', () => {
    const p = generateParts(1002, 'storm', { grid: { size: 2048, spacing: 2 }, depth: 40 });
    const t = p.talus!, n = p.heights.n, g = p.geology;
    expect(t).not.toBeNull();
    let best = { ci: 0, ck: 0, t: 0 };
    for (let ck = 0; ck < g.grid.nz; ck++)
      for (let ci = 0; ci < g.grid.nx; ci++) {
        const v = t[(2 * ck + 1) * n + 2 * ci + 1];
        if (v > best.t) best = { ci, ck, t: v };
      }
    expect(best.t).toBeGreaterThan(6);
    const out = new Uint8Array(g.grid.ny * 3);
    fillColumn(g, p.heights, best.ci, best.ck, newColumn(g), newCellInfo(), out, t);
    let j = 0;
    while (!material(out[j * 3]).solid) j++;
    expect(out[j * 3]).toBe(TALUS);
  }, 60_000);

  it('is absent on the asteroid', () => {
    expect(generateParts(4, 'asteroid', { grid: { size: 512, spacing: 8 }, depth: 20 }).talus).toBeNull();
  });
});
```

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/planetgen/talus.test.ts`
Expected: FAIL (`src/planetgen/talus.ts` does not exist).

- [ ] **Step 3: Write `src/planetgen/talus.ts`**

```ts
import { TUNING as T } from '../data/tuning';
import { HEIGHT_STEPS_PER_METRE, type HeightField } from './heightField';

export interface TalusOptions {
  /** Slope of the apron, degrees. */
  repose: number;
  /** Ground steeper than this sheds scree, degrees. */
  cliff: number;
  /** Cliff cells lower than this above their toe shed none, metres. */
  minDrop: number;
  /** Share of a cliff's height the apron climbs, 0 to 1. */
  reach: number;
  /** A cliff's toe is the lowest ground within this many metres. */
  toeWindow: number;
}

export const TALUS_DEFAULTS: TalusOptions = {
  repose: T.detail.repose, cliff: T.detail.cliff, minDrop: T.detail.minDrop, reach: T.detail.talusReach, toeWindow: T.detail.toeWindow,
};

/** Deposits thinner than this are left out, metres. */
const MIN_DEPOSIT = 0.05;

/** Steps (di, dk) for the forward sweep, all behind the current cell in row order; the backward sweep mirrors them. Knight moves keep cone distances within about 2% in every direction. */
const STEPS: readonly [number, number][] = [[-1, 0], [-1, -1], [0, -1], [1, -1], [-2, -1], [-1, -2], [1, -2], [2, -1]];

/** Minimum over a window of ±w samples along each row (alongRows) or each column, with a monotonic queue. */
function slidingMin(src: Float32Array, dst: Float32Array, n: number, w: number, alongRows: boolean): void {
  const q = new Int32Array(n);
  for (let line = 0; line < n; line++) {
    const base = alongRows ? line * n : line, stride = alongRows ? 1 : n;
    let head = 0, tail = 0, next = 0;
    for (let t = 0; t < n; t++) {
      for (const hi = Math.min(n - 1, t + w); next <= hi; next++) {
        const v = src[base + next * stride];
        while (tail > head && src[base + q[tail - 1] * stride] >= v) tail--;
        q[tail++] = next;
      }
      while (q[head] < t - w) head++;
      dst[base + t * stride] = src[base + q[head] * stride];
    }
  }
}

/**
 * Lays talus aprons below cliffs, raising `heights` in place, and returns the metres added at each sample.
 * A cliff cell is steeper than `cliff` and stands at least `minDrop` above its toe, the lowest ground within `toeWindow`.
 * It feeds an apron whose top rests against the face at toe + reach × (its height above the toe). The apron surface is
 * the highest of the cones falling away from those tops at the angle of repose; where it is above the ground, the ground
 * is raised to it.
 */
export function addTalus(heights: HeightField, o: TalusOptions = TALUS_DEFAULTS): Float32Array {
  const n = heights.n, sp = heights.spacing, N = n * n;
  const g = new Float32Array(N);
  for (let j = 0; j < N; j++) g[j] = heights.data[j] / HEIGHT_STEPS_PER_METRE;
  const w = Math.max(1, Math.round(o.toeWindow / sp));
  const rows = new Float32Array(N), toe = new Float32Array(N);
  slidingMin(g, rows, n, w, true);
  slidingMin(rows, toe, n, w, false);

  const steep = Math.tan((o.cliff * Math.PI) / 180), fall = Math.tan((o.repose * Math.PI) / 180);
  const top = new Float32Array(N).fill(-Infinity);
  for (let k = 1; k < n - 1; k++)
    for (let i = 1; i < n - 1; i++) {
      const j = k * n + i;
      const gx = (g[j + 1] - g[j - 1]) / (2 * sp), gz = (g[j + n] - g[j - n]) / (2 * sp);
      if (gx * gx + gz * gz < steep * steep) continue;
      const drop = g[j] - toe[j];
      if (drop >= o.minDrop) top[j] = toe[j] + o.reach * drop;
    }

  // The highest cone surface: two sweeps, each step losing `fall` per metre of its length.
  const cost = STEPS.map(([di, dk]) => fall * sp * Math.hypot(di, dk));
  const relax = (i: number, k: number, s: number) => {
    const j = k * n + i;
    let best = top[j];
    for (let m = 0; m < STEPS.length; m++) {
      const ii = i + s * STEPS[m][0], kk = k + s * STEPS[m][1];
      if (ii < 0 || kk < 0 || ii >= n || kk >= n) continue;
      const v = top[kk * n + ii] - cost[m];
      if (v > best) best = v;
    }
    top[j] = best;
  };
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) relax(i, k, 1);
  for (let k = n - 1; k >= 0; k--) for (let i = n - 1; i >= 0; i--) relax(i, k, -1);

  const deposit = new Float32Array(N);
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++) {
      const j = k * n + i;
      if (top[j] <= g[j] + MIN_DEPOSIT) continue;
      heights.setHeight(i, k, top[j]);
      deposit[j] = heights.get(i, k) - g[j];
    }
  return deposit;
}

/** Thins talus where flattening the pads lowered the ground. `before` and `after` are the height data around flattenPads. */
export function trimTalus(talus: Float32Array, before: Int16Array, after: Int16Array): void {
  for (let j = 0; j < talus.length; j++) {
    if (talus[j] <= 0) continue;
    const d = (after[j] - before[j]) / HEIGHT_STEPS_PER_METRE;
    if (d < 0) talus[j] = Math.max(0, talus[j] + d);
  }
}
```

- [ ] **Step 4: Talus in the pipeline**

In `src/planetgen/generate.ts`, import `addTalus` and `trimTalus` from `./talus`, and replace the lines from `const noPads = …` to `flattenPads(heights, landingAreas);` with:

```ts
  // Scree at the foot of every cliff, once the landforms have cut their cliffs and before pads look for flat ground.
  const talus = type.relief && Object.keys(type.landforms).length ? addTalus(heights) : null;
  const noPads = (x: number, z: number) => landformsNear(geology, x, z).some((l) => landformModule(l.id).noPads?.(l, x, z) ?? false);
  const landingAreas = chooseLandingAreas(heights, seed, type, noPads);
  const unflattened = talus ? heights.data.slice() : null;
  flattenPads(heights, landingAreas);
  if (talus && unflattened) trimTalus(talus, unflattened, heights.data);
```

and return `{ id, heights, landingAreas, geology, talus }`.

- [ ] **Step 5: Report line in `npm run gen`**

In `scripts/gen.ts`, make `generateFast` return both the planet and the talus grid: change its last line to `return { planet: assemblePlanet(s, parts, results.flatMap((r) => r.tiles), finishStats(results.flatMap((r) => r.stats))), talus: parts.talus };`. In the loop, change `const planet = await generateFast(s, type).catch(…)` to `const made = await generateFast(s, type).catch((e) => fail(…same message…));` followed by `const planet = made.planet;`. After the `landforms:` line, add:

```ts
  const fresh = g.landforms.filter((l) => l.id === 'crater' && l.data[2] < 0.2).length;
  let scree = 0;
  if (made.talus) for (let j = 0; j < made.talus.length; j++) if (made.talus[j] >= 0.5) scree++;
  console.log(`  surface detail: ${fresh} fresh craters, talus on ${((scree * m.spacing ** 2) / 1e4).toFixed(1)} ha`);
```

- [ ] **Step 6: Run the tests, the whole suite, tsc, and time one planet**

Run: `npx vitest run tests/planetgen/talus.test.ts`
Expected: PASS.
Run: `npx vitest run && npx tsc --noEmit`
Expected: all pass, including `tests/landforms/types.test.ts` (relief per type over ten seeds) and the asteroid test in `tests/landforms/pipeline.test.ts`.
Run: `npm run gen -- --type storm --seed 1002 --out <scratch folder>`
Expected: "generated in" at most 38.5 s, and a `surface detail:` line with some hectares of talus. Report both numbers.

- [ ] **Step 7: Commit**

```bash
git add src/planetgen/talus.ts src/planetgen/generate.ts scripts/gen.ts tests/planetgen/talus.test.ts
git commit -m "feat(planetgen): talus aprons at 35 degrees below cliffs, in the heights and the volume"
```

---

### Task 5: Dunes with slip faces

**Files:**
- Modify: `src/landforms/surface.ts`
- Modify tests: `tests/landforms/surface.test.ts`

**Interfaces:**
- Consumes: `PlanetType.windDir`, `TUNING.detail.slipFace`, `LandformModule.unscaled`.
- Produces: dune records with `angle` = the type's wind direction and `data = [crest spacing]`, the spacing set from the crest height; `dunes.unscaled === true`.

- [ ] **Step 1: Write the failing tests**

In `tests/landforms/surface.test.ts`, add `import { PLANET_TYPES } from '../../src/data/planetTypes';` and replace `describe('dunes', …)` with:

```ts
describe('dunes', () => {
  it('need wind, face the type\'s wind and pile sand in asymmetric crests', () => {
    const [l] = checkContract(dunes, () => ctxFor('storm', 6));
    const [wx, wz] = PLANET_TYPES.storm.windDir;
    expect(l.angle).toBeCloseTo(Math.atan2(wz, wx), 2);
    expect(dunes.unscaled).toBe(true);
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

  it('stand their slip faces at 32 degrees and keep the windward side gentle', () => {
    const [l] = dunes.place(ctxFor('storm', 6));
    const h = (x: number, z: number) => dunes.height(l, x, z, 0);
    const c = Math.cos(l.angle), s = Math.sin(l.angle);
    const lee: number[] = [], stoss: number[] = [];
    for (let v = -0.4 * l.radius; v <= 0.4 * l.radius; v += 37)
      for (let u = -0.5 * l.radius; u <= 0.5 * l.radius; u += 0.5) {
        const x = l.x + c * u - s * v, z = l.z + s * u + c * v;
        const gx = (h(x + 0.25, z) - h(x - 0.25, z)) / 0.5, gz = (h(x, z + 0.25) - h(x, z - 0.25)) / 0.5;
        const slope = (Math.atan(Math.hypot(gx, gz)) * 180) / Math.PI;
        const downwind = gx * c + gz * s;
        if (downwind < 0 && slope > 20) lee.push(slope);
        else if (downwind > 0) stoss.push(slope);
      }
    lee.sort((a, b) => a - b);
    expect(lee.length).toBeGreaterThan(50);
    const median = lee[Math.floor(lee.length / 2)];
    expect(median).toBeGreaterThan(30);
    expect(median).toBeLessThan(34);
    expect(lee[Math.floor(lee.length * 0.95)]).toBeLessThan(37);
    expect(Math.max(...stoss)).toBeLessThan(16);
  });
});
```

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/landforms/surface.test.ts`
Expected: FAIL (random wind angle, symmetric smooth profile, not true size).

- [ ] **Step 3: The dune profile**

In `src/landforms/surface.ts`, add `import { TUNING as T } from '../data/tuning';` and `r2` to the `./shape` import, then replace `duneAt` and the `dunes` module with:

```ts
/** Lee faces stand at the slip angle of dry sand. */
const SLIP = Math.tan((T.detail.slipFace * Math.PI) / 180);

/** Phase along the wind, in wavelengths. Crest lines wander with noise mostly across the wind, so the slip face keeps its angle. */
const phaseAt = (l: Landform, u: number, v: number, s: number) => u / l.data[0] + 0.25 * fbm2(v / 400, u / 2000, s, 2);

/**
 * Height of a dune at (x, z): a long smooth rise facing the wind, then a straight lee face that drops the full crest
 * height at the slip angle. The lee takes whatever share of a wavelength that needs, measured along the phase gradient.
 */
function duneAt(l: Landform, x: number, z: number): number {
  const e = edge(l, x, z);
  if (e <= 0) return 0;
  const [u, v] = local(l, x, z), s = noiseSeed(l);
  const a = l.size * e * (0.75 + 0.25 * fbm2(x / 400, z / 400, s + 7, 2));
  const p0 = phaseAt(l, u, v, s);
  const grad = Math.hypot(phaseAt(l, u + 1, v, s) - p0, phaseAt(l, u, v + 1, s) - p0);
  const lee = Math.min(0.5, (a * grad) / SLIP);
  if (lee <= 0) return 0;
  const p = p0 - Math.floor(p0), crest = 1 - lee;
  return p < crest ? a * smooth(p / crest) : (a * (1 - p)) / lee;
}

/**
 * Dune fields in low ground on windy worlds, facing the planet type's wind. True size, so the slip face keeps its angle.
 * data: [crest spacing, metres], set so the crest height is 9 to 12% of it; angle is the direction the wind blows towards.
 */
export const dunes: LandformModule = {
  id: 'dunes', name: 'Dune field', kind: 'built', unscaled: true,
  place(ctx) {
    if (ctx.type.wind < 1) return [];
    const b = ctx.base, size = b.size, [wx, wz] = ctx.type.windDir, wind = Math.atan2(wz, wx);
    const lows: { x: number; z: number; h: number }[] = [];
    for (let z = LOW_STEP * 3; z <= size - LOW_STEP * 3; z += LOW_STEP)
      for (let x = LOW_STEP * 3; x <= size - LOW_STEP * 3; x += LOW_STEP) lows.push({ x, z, h: b.height(x, z) });
    lows.sort((a, c) => a.h - c.h);
    const count = 1 + Math.round(ctx.weight), out: Landform[] = [];
    for (const p of lows) {
      if (out.length >= count) break;
      if (out.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 700)) continue;
      const r = Math.min(300 + 300 * ctx.rand(), p.x, p.z, size - p.x, size - p.z);
      const height = ctx.relief * (0.03 + 0.02 * ctx.rand()) + 4;
      out.push(landform('dunes', p.x, p.z, r, height, seedFrom(ctx.rand), wind, [r2(height / (0.09 + 0.03 * ctx.rand()))]));
    }
    return out;
  },
  height: (l, x, z, h) => h + duneAt(l, x, z),
  fill: (l, x, z) => (duneAt(l, x, z) > 0.05 ? SAND : 0),
  inside: (l, x, z) => edge(l, x, z) > 0.5,
};
```

Why the numbers hold: on the windward side the smooth rise is steepest at 1.5 × a × grad / crest. With a / λ at most 0.12 and the crest-line noise adding at most about 5% to `grad` (its slope across the wind is at most 0.25 × 2 / 400 per metre, against at least 1 / 240 along it), that is about 13°, plus about 1.5° from the slowly varying crest height. The lee is a straight line of slope a × grad / lee = tan 32°.

- [ ] **Step 4: Run the tests, the whole suite and tsc**

Run: `npx vitest run tests/landforms/surface.test.ts tests/landforms/bands.test.ts`
Expected: PASS. The bands test's hand-made dune record (`data: [70]`, size 8) still works: spacing is read from `data[0]` as before.
Run: `npx vitest run && npx tsc --noEmit`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/landforms/surface.ts tests/landforms/surface.test.ts
git commit -m "feat(landforms): dunes face the planet's wind with 32 degree slip faces"
```

---

### Task 6: Boulder fields in the rock scatter

**Files:**
- Modify: `src/render/rocks.ts`, `src/render/presets.ts`, `src/render/surfaceSampler.ts`
- Modify tests: `tests/render/rocks.test.ts`, `tests/render/presets.test.ts`, `tests/render/surfaceSampler.test.ts`

**Interfaces:**
- Consumes: crater records `data = [radius, rim, age]` (Task 3); older records `[radius, rim]`; `TALUS` (Task 2).
- Produces:
  - `RockStyle.scree: number` — rocks of 1 m or more per hectare on talus
  - `rimStrength(landforms, x, z)` reads crater age; old records keep the old rule
  - `densityAt` adds `scree` on talus ground
  - `scatterRocks` only looks at landforms that can reach its square
  - `SurfaceSampler.sample` gives talus the rock under it as `under`

- [ ] **Step 1: Write the failing tests**

Append to `tests/render/rocks.test.ts` (add `TALUS` to its materials import):

```ts
describe('boulder fields', () => {
  const fresh: Landform = { id: 'crater', x: 0, z: 0, radius: 120, size: 24, angle: 0, seed: 1, data: [60, 4.8, 0] };

  it('crowd fresh crater rims, thin out over the ejecta and fade with age', () => {
    expect(rimStrength([fresh], 60, 0)).toBeCloseTo(1, 6);
    expect(rimStrength([fresh], 90, 0)).toBeCloseTo(1.5 ** -3, 6);
    expect(rimStrength([fresh], 0, 0)).toBeCloseTo(0.3, 6);
    expect(rimStrength([fresh], 125, 0)).toBe(0);
    expect(rimStrength([{ ...fresh, data: [60, 2.4, 0.5] }], 60, 0)).toBeCloseTo(0.125, 6);
    expect(rimStrength([{ ...fresh, radius: 20, data: [10, 0.8, 0] }], 10, 0)).toBe(0);
  });

  it('keep the old rule for crater records without an age', () => {
    expect(rimStrength([{ ...fresh, data: [60, 4.8] }], 63, 0)).toBeCloseTo(0.6, 1);
  });

  it('cover talus, even where it is flat', () => {
    const st = WORLD_LOOKS.moon.rocks;
    expect(densityAt(st, { material: TALUS, slope: 0, height: 0 }, 0, 0)).toBe(st.plain + st.scree);
    expect(densityAt(st, { material: TALUS, slope: 35, height: 0 }, 0, 0)).toBe(st.plain + st.scree);
    expect(densityAt(st, { material: REGOLITH, slope: 0, height: 0 }, 0, 0)).toBe(st.plain);
  });

  it('scatter the same rocks whether or not far landforms are passed in, and more of them near a fresh rim', () => {
    const near = { ...fresh, x: 100, z: 100 };
    const far = Array.from({ length: 50 }, (_, i): Landform => ({ ...fresh, x: 2000 + i * 30, z: 3000 }));
    const st = WORLD_LOOKS.moon.rocks;
    const a = scatterRocks(7, 0, 0, 200, st, flat(), [near]);
    expect(scatterRocks(7, 0, 0, 200, st, flat(), [...far, near])).toEqual(a);
    expect(count1m(a)).toBeGreaterThan(count1m(scatterRocks(7, 0, 0, 200, st, flat(), [])) + 20);
  });
});
```

Append inside `describe('world looks', …)` of `tests/render/presets.test.ts`:

```ts
  it('sets scree boulders per type', () => {
    expect(['moon', 'storm', 'giant', 'ice', 'asteroid'].map((t) => WORLD_LOOKS[t as 'moon'].rocks.scree)).toEqual([40, 60, 60, 15, 0]);
  });
```

Append inside `describe('SurfaceSampler', …)` of `tests/render/surfaceSampler.test.ts` (add `TALUS` to its import):

```ts
  it('tints talus by the rock under it, like regolith', () => {
    const talus = { '0,0': [AIR, AIR, TALUS, TALUS, SANDSTONE, SHALE, SHALE, SHALE, SHALE, SHALE] };
    expect(new SurfaceSampler(source(talus)).sample(2, 31.9, 2, s())).toEqual({ material: TALUS, under: SANDSTONE });
  });
```

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/render/rocks.test.ts tests/render/presets.test.ts tests/render/surfaceSampler.test.ts`
Expected: FAIL.

- [ ] **Step 3: Presets**

In `src/render/presets.ts`, add to `RockStyle` after `talus`:

```ts
  /** Rocks of 1 m or more per hectare on talus aprons. */
  scree: number;
```

and add `scree` to each world look's `rocks`: moon `scree: 40`, storm `scree: 60`, giant `scree: 60`, ice `scree: 15`, asteroid `scree: 0`. Change the `talus` comment to "Extra per hectare on steep ground that is not talus."

- [ ] **Step 4: Rocks**

In `src/render/rocks.ts`, add `TALUS` to the materials import and replace `rimStrength`, `densityAt` and the start of `scatterRocks` as follows.

```ts
/**
 * How strongly crater boulder fields cover (x, z), 0 to 1. Craters with an age carry blocks thrown out from bedrock:
 * some on the floor, most at the rim, thinning as (r / R)⁻³ over the ejecta to 2 radii, fading as (1 − age)³, and only
 * for craters big enough to reach bedrock (20 to 80 m across). Glassed craters and older records without an age keep
 * the first rule: a ring at the rim, full on glassed craters and 0.6 on others.
 */
export function rimStrength(landforms: readonly Landform[], x: number, z: number): number {
  let best = 0;
  for (const l of landforms) {
    if (l.id !== 'crater' && l.id !== 'glassCrater') continue;
    const r = l.data[0];
    if (!(r > 0)) continue;
    const d = Math.hypot(x - l.x, z - l.z) / r;
    if (d > 3) continue;
    let v: number;
    if (l.id === 'crater' && l.data.length >= 3) {
      const shape = d < 1 ? 0.3 + 0.7 * ss(0.7, 1, d) : d < 2 ? d ** -3 * (1 - ss(1.7, 2, d)) : 0;
      v = (1 - l.data[2]) ** 3 * ss(20, 80, 2 * r) * shape;
    } else v = (l.id === 'glassCrater' ? 1 : 0.6) * Math.exp(-(((d - 1.05) / 0.35) ** 2));
    if (v > best) best = v;
  }
  return best;
}
```

```ts
/** Rocks of 1 m or more per hectare at a site. */
export function densityAt(style: RockStyle, s: RockSite, rim: number, chaos: number): number {
  const soft = s.material === SAND || s.material === SALT ? 0.03 : 1;
  const steep = ss(18, 30, s.slope) * (1 - ss(44, 55, s.slope));
  return style.plain * soft
    + style.rim * rim
    + (s.material === TALUS ? style.scree : style.talus * steep)
    + (s.material === BASALT ? style.lava : 0)
    + style.chaos * chaos;
}
```

In `scatterRocks`, change the `maxDensity` line to

```ts
  const maxDensity = style.plain + style.rim + Math.max(style.talus, style.scree) + style.lava + style.chaos;
```

and add, before the loop:

```ts
  // Only landforms that can reach this square: rim boulders reach 3 crater radii, chaos fields their own radius.
  const cx = x0 + size / 2, cz = z0 + size / 2;
  const near = landforms.filter((l) => {
    if (l.id !== 'crater' && l.id !== 'glassCrater' && l.id !== 'chaos') return false;
    const reach = (l.id === 'chaos' ? l.radius : 3 * (l.data[0] || 0)) + size / 2;
    return Math.abs(l.x - cx) <= reach && Math.abs(l.z - cz) <= reach;
  });
```

and pass `near` instead of `landforms` to `rimStrength` and `chaosStrength` inside the loop.

- [ ] **Step 5: The sampler**

In `src/render/surfaceSampler.ts`, import `TALUS` and change the regolith branch to:

```ts
    if (out.material === REGOLITH || out.material === TALUS) {
      for (let k = j + 1; k < g.ny; k++) {
        const m = col[k * 3];
        if (m !== REGOLITH && m !== TALUS && solid(m)) {
          out.under = m;
          break;
        }
      }
    }
```

Update the `under` doc comment: "The solid rock under regolith or talus; the material itself for anything else."

- [ ] **Step 6: Run the tests, the whole suite, tsc and the build**

Run: `npx vitest run tests/render`
Expected: PASS. The existing count tests ("within 20% of the table") still pass: storm's `scree` equals its `talus`, so its tries are unchanged.
Run: `npx vitest run && npx tsc --noEmit && npm run build`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add src/render/rocks.ts src/render/presets.ts src/render/surfaceSampler.ts tests/render/rocks.test.ts tests/render/presets.test.ts tests/render/surfaceSampler.test.ts
git commit -m "feat(render): boulder fields on fresh crater rims and talus aprons"
```

---

### Task 7: Regenerate, browser check, docs, push (controller)

The controller runs this task: it needs the browser, the real GPU path and the artifact tools. Any code change found here goes to one fix subagent with exact values, which commits it.

- [ ] **Step 1: Regenerate the development planets and time them.** Run, one at a time:

```bash
npm run gen -- --type moon --seed 1001
npm run gen -- --type storm --seed 1002
npm run gen -- --type asteroid --seed 1003
npm run gen -- --type giant --seed 1004
npm run gen -- --type ice --seed 1005
```

Check each "generated in" against the budget in the Global Constraints, and note the file size, crater count, fresh crater count and talus hectares. If any planet is over budget, profile `generateParts` and the tile build before going on.
- [ ] **Step 2: Check the regenerated asteroid is unchanged.** Its gen output must show the same `heights` line as the version 4 run, no landforms, and `surface detail: 0 fresh craters, talus on 0.0 ha`.
- [ ] **Step 3: Browser check with Playwright screenshots.** With `npm run dev` running, open `/viewer.html` on the real GPU path (headed Chrome on the laptop GPU, not SwiftShader). Take screenshots into the scratchpad:
  - moon-1001 map with the Landforms layer on (the crater field);
  - moon-1001 3D view close to a fresh crater rim (boulder field) and near a fault cliff or rille wall (talus apron with boulders);
  - storm-1002 3D view over a dune field (slip faces, ripples crossing the wind), and over a canyon wall with talus;
  - ice-1005 3D view in a glacial trough (talus on ice);
  - a section through a fresh crater on the moon (breccia lens and rim) and through a canyon wall with talus on the storm world.
  Check the browser console has no errors, and the hover card names "Talus" on an apron.
- [ ] **Step 4: Publish the screenshots as an artifact page** with one short caption each, and show the link to the user.
- [ ] **Step 5: Docs.** In `docs/design/surface-detail.md`, section 10, add the measured generation times, file sizes, crater counts and talus area for the five planets. In `README.md`, in the landforms paragraph, say that craters follow real counts for the planet's age and wear with it, that cliffs have talus aprons, and that dunes face the wind with steep slip faces; in the 3D view paragraph, say that fresh crater rims and talus aprons carry boulder fields. Mention the new `surface detail:` line of `npm run gen`. In `docs/design/landforms.md`, under section 5's Simplifications, add one line pointing to surface-detail.md for craters and dunes.
- [ ] **Step 6: Final checks and push.** Run `npx vitest run && npx tsc --noEmit && npm run build`, commit the docs with `docs: surface detail in the README, measured generation`, then `git push origin main`.
