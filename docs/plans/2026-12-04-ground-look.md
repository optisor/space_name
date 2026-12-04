# Ground Look Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Draw planet ground by its real material, with a texture for each material, scattered rocks, small craters, and light and sky for each planet type, in a reusable `src/render/` module used by the viewer's 3D view.

**Architecture:** A `SurfaceSampler` reads the baked volume to find the material under each terrain vertex. A chunk geometry builder packs up to 8 material slots per chunk as vertex weights. A `MeshStandardMaterial`, extended with `onBeforeCompile`, draws each material's pattern, small craters and the regolith tint, lit as relief. Rocks are deterministic instanced meshes scattered per chunk. Atmosphere presets per planet type set the sky, stars, haze, sun, shadows and horizon curve. `View3D` keeps its chunks, level of detail, flight and ore display, and hands chunk building and lighting to `src/render/`.

**Tech Stack:** TypeScript, Three.js 0.171 (WebGL2, colour management on, physically based light units), Vite, Vitest.

**Spec:** docs/design/look.md

## Global Constraints

- No generator change. `GENERATOR_VERSION` and `FORMAT_VERSION` stay as they are, and existing planets open unchanged.
- Low-poly geometry stays the 2 m heightfield. Detail comes from the shader and instanced rocks.
- Colours are written as display (sRGB) hex values and converted to linear before lighting. Output is sRGB.
- `src/render/` must not import from `src/viewer/`.
- Rocks within 300 m of the camera at High quality and 150 m at Low; smallest rock mesh 0.5 m at High and 0.8 m at Low. Sun shadows cover 600 m at High and 300 m at Low.
- Small-crater strength: moon 1.0, asteroid 1.2, ice 0.3, storm 0, giant 0.
- Rocks of 1 m or more per hectare on plains: moon 0.6, storm 22, giant 25, ice 0.3, asteroid 260.
- Commits: plain conventional messages on `main`. Never add Co-Authored-By, "Generated with", or any mention of AI or tools, in commits or files.
- The final task pushes `main` to origin after all checks pass.

## File map

| File | Responsibility |
|---|---|
| Create `src/render/presets.ts` | Pattern ids, the look of every material, and each planet type's world look (tint, crater strength, relief, wind, rocks, atmosphere) |
| Create `src/render/colour.ts` | sRGB hex to linear RGB helpers |
| Create `src/render/surfaceSampler.ts` | The material at a terrain point and the solid rock under regolith, with a column cache |
| Create `src/render/chunkGeometry.ts` | Pure builder of chunk positions, index, slot weights, under-colour and slot list |
| Create `src/render/terrainShader.ts` | The GLSL chunks and the `onBeforeCompile` injection |
| Create `src/render/terrainMaterial.ts` | Per-chunk terrain materials sharing one program, and the shared world uniforms |
| Create `src/render/rocks.ts` | Deterministic rock scatter, rock geometries, instanced meshes |
| Create `src/render/atmosphere.ts` | Sky, stars, haze, sun with following shadow, ambient |
| Create `src/render/quality.ts` | High and Low settings, saved choice |
| Modify `src/data/planetTypes.ts` | Remove `sky`, `fog`, `stars`, `sun`, `ambient` (moved to presets) |
| Modify `src/viewer/view3d.ts` | Use the render module for chunks, rocks, light and quality |
| Modify `viewer.html`, `src/viewer/main.ts` | Quality switch in the 3D top bar |
| Tests under `tests/render/` | One test file per module |

---

### Task 1: Presets and colour helpers

**Files:**
- Create: `src/render/colour.ts`, `src/render/presets.ts`
- Test: `tests/render/presets.test.ts`

**Interfaces:**
- Produces:
  - `srgbToLinear(hex: number): [number, number, number]`
  - `mulHex(a: number, b: number): number`
  - `PATTERN`, `type Pattern`, `interface MaterialLook { color: number; pattern: Pattern; relief: number }`
  - `MATERIAL_LOOKS: Record<number, MaterialLook>`
  - `lookOf(material: number, typeId: PlanetTypeId): MaterialLook` (tint applied)
  - `interface RockStyle`, `interface Atmosphere`, `interface WorldLook`
  - `WORLD_LOOKS: Record<PlanetTypeId, WorldLook>`

- [ ] **Step 1: Write the failing test**

```ts
// tests/render/presets.test.ts
import { describe, expect, it } from 'vitest';
import { MATERIALS, REGOLITH, SAND, BASALT, SALT, SANDSTONE, ICE_CRUST } from '../../src/geology/materials';
import { PLANET_TYPE_IDS } from '../../src/data/planetTypes';
import { srgbToLinear, mulHex } from '../../src/render/colour';
import { MATERIAL_LOOKS, PATTERN, WORLD_LOOKS, lookOf } from '../../src/render/presets';

describe('colour', () => {
  it('converts sRGB hex to linear', () => {
    expect(srgbToLinear(0xffffff)).toEqual([1, 1, 1]);
    expect(srgbToLinear(0x000000)).toEqual([0, 0, 0]);
    const [r] = srgbToLinear(0x808080);
    expect(r).toBeCloseTo(0.2159, 3);
  });
  it('multiplies colours channel by channel', () => {
    expect(mulHex(0xffffff, 0x804020)).toBe(0x804020);
    expect(mulHex(0x808080, 0x808080)).toBe(0x404040);
  });
});

describe('material looks', () => {
  it('has a look for every material', () => {
    for (const id of Object.keys(MATERIALS).map(Number)) expect(MATERIAL_LOOKS[id], `material ${id}`).toBeDefined();
  });
  it('uses the right pattern for the main surface materials', () => {
    expect(MATERIAL_LOOKS[REGOLITH].pattern).toBe(PATTERN.gravel);
    expect(MATERIAL_LOOKS[SAND].pattern).toBe(PATTERN.ripples);
    expect(MATERIAL_LOOKS[BASALT].pattern).toBe(PATTERN.lava);
    expect(MATERIAL_LOOKS[SALT].pattern).toBe(PATTERN.polygons);
    expect(MATERIAL_LOOKS[SANDSTONE].pattern).toBe(PATTERN.layered);
    expect(MATERIAL_LOOKS[ICE_CRUST].pattern).toBe(PATTERN.ice);
  });
  it('applies the planet tint', () => {
    expect(lookOf(REGOLITH, 'moon').color).toBe(MATERIAL_LOOKS[REGOLITH].color);
    expect(lookOf(REGOLITH, 'storm').color).not.toBe(MATERIAL_LOOKS[REGOLITH].color);
  });
});

describe('world looks', () => {
  it('has a look for every planet type with the spec values', () => {
    for (const id of PLANET_TYPE_IDS) expect(WORLD_LOOKS[id]).toBeDefined();
    expect(WORLD_LOOKS.moon.tiny).toBe(1.0);
    expect(WORLD_LOOKS.asteroid.tiny).toBe(1.2);
    expect(WORLD_LOOKS.ice.tiny).toBe(0.3);
    expect(WORLD_LOOKS.storm.tiny).toBe(0);
    expect(WORLD_LOOKS.giant.tiny).toBe(0);
    expect([0.6, 22, 25, 0.3, 260]).toEqual(['moon', 'storm', 'giant', 'ice', 'asteroid'].map((t) => WORLD_LOOKS[t as 'moon'].rocks.plain));
  });
  it('gives airless worlds stars and no haze, and the storm world haze', () => {
    for (const id of ['moon', 'ice', 'asteroid'] as const) {
      expect(WORLD_LOOKS[id].atmosphere.stars).toBe(true);
      expect(WORLD_LOOKS[id].atmosphere.haze).toBe(0);
    }
    expect(WORLD_LOOKS.storm.atmosphere.haze).toBeCloseTo(0.0022);
    expect(WORLD_LOOKS.giant.atmosphere.haze).toBeCloseTo(0.0028);
    expect(WORLD_LOOKS.asteroid.atmosphere.curveRadius).toBe(900);
    expect(WORLD_LOOKS.moon.atmosphere.curveRadius).toBe(0);
  });
});
```

- [ ] **Step 2: Run it to confirm it fails**

Run: `npx vitest run tests/render/presets.test.ts`
Expected: FAIL, because the modules do not exist.

- [ ] **Step 3: Write `src/render/colour.ts`**

```ts
/** Linear RGB, 0 to 1, of a display (sRGB) hex colour. */
export function srgbToLinear(hex: number): [number, number, number] {
  const c = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return [c((hex >> 16) & 255), c((hex >> 8) & 255), c(hex & 255)];
}

/** Channel-by-channel product of two hex colours, as when a surface colour is tinted. */
export function mulHex(a: number, b: number): number {
  const ch = (s: number) => Math.round((((a >> s) & 255) * ((b >> s) & 255)) / 255);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
```

- [ ] **Step 4: Write `src/render/presets.ts`**

```ts
import type { PlanetTypeId } from '../data/planetTypes';
import {
  AIR, ALTERED, BASALT, BRECCIA, BRINE, CARBONACEOUS, GAS, GRANITE, ICE, ICE_CRUST, ICY_ROCK, INTRUSION, IRON_NICKEL,
  LIMESTONE, MATERIALS, METHANE_ICE, REGOLITH, SALT, SAND, SANDSTONE, SHALE, SILTSTONE, VOID, WATER,
} from '../geology/materials';
import { mulHex } from './colour';

/** Shader pattern ids; the numbers are what the shader compares against. */
export const PATTERN = { gravel: 0, ripples: 1, lava: 2, polygons: 3, layered: 4, ice: 5 } as const;
export type Pattern = (typeof PATTERN)[keyof typeof PATTERN];

export interface MaterialLook {
  /** Display (sRGB) colour. */
  color: number;
  pattern: Pattern;
  /** How strongly the pattern catches light, 0 to 1.5. */
  relief: number;
}

const PATTERN_OF: Record<number, Pattern> = {
  [AIR]: PATTERN.gravel, [VOID]: PATTERN.gravel, [WATER]: PATTERN.ice, [BRINE]: PATTERN.ice, [GAS]: PATTERN.gravel,
  [ICE]: PATTERN.ice, [REGOLITH]: PATTERN.gravel, [SALT]: PATTERN.polygons,
  [SILTSTONE]: PATTERN.layered, [SANDSTONE]: PATTERN.layered, [SHALE]: PATTERN.layered, [LIMESTONE]: PATTERN.layered,
  [BRECCIA]: PATTERN.gravel, [BASALT]: PATTERN.lava, [ALTERED]: PATTERN.gravel, [GRANITE]: PATTERN.gravel,
  [INTRUSION]: PATTERN.gravel, [IRON_NICKEL]: PATTERN.gravel, [ICY_ROCK]: PATTERN.ice, [CARBONACEOUS]: PATTERN.gravel,
  [ICE_CRUST]: PATTERN.ice, [METHANE_ICE]: PATTERN.ice, [SAND]: PATTERN.ripples,
};

/** Every material's look. Colours start from the material table; patterns from PATTERN_OF. */
export const MATERIAL_LOOKS: Record<number, MaterialLook> = Object.fromEntries(
  Object.values(MATERIALS).map((m) => [m.id, { color: m.color, pattern: PATTERN_OF[m.id] ?? PATTERN.gravel, relief: 1 }]),
);

export interface RockStyle {
  /** Display colour of the rocks. */
  colour: number;
  /** Wind-rounded rather than angular. */
  round: boolean;
  /** Rocks of 1 m or more per hectare on open ground. */
  plain: number;
  /** Extra per hectare at full strength on fresh crater rims. */
  rim: number;
  /** Extra per hectare below steep slopes. */
  talus: number;
  /** Extra per hectare on lava (basalt at the surface). */
  lava: number;
  /** Extra per hectare inside chaos fields. */
  chaos: number;
  /** Largest rock diameter, metres. */
  maxSize: number;
}

export interface Atmosphere {
  /** Sky colour (display hex). */
  sky: number;
  /** Exponential haze density per metre; 0 for none. */
  haze: number;
  stars: boolean;
  sun: number;
  /** Sun intensity in Three's physical units. */
  sunIntensity: number;
  /** Direction towards the sun (not normalised). */
  sunDir: [number, number, number];
  ambientSky: number;
  ambientGround: number;
  ambient: number;
  /** Radius for the horizon drop-off r² / 2R, metres; 0 for a flat horizon. */
  curveRadius: number;
}

export interface WorldLook {
  /** Multiplies every material colour (display hex); 0xffffff for none. */
  tint: number;
  /** Small-crater strength. */
  tiny: number;
  /** Overall relief strength of the patterns. */
  bump: number;
  /** Wind direction in x, z for sand ripples. */
  wind: [number, number];
  rocks: RockStyle;
  atmosphere: Atmosphere;
}

export const WORLD_LOOKS: Record<PlanetTypeId, WorldLook> = {
  moon: {
    tint: 0xffffff, tiny: 1.0, bump: 1.0, wind: [1, 0],
    rocks: { colour: 0x807d78, round: false, plain: 0.6, rim: 60, talus: 8, lava: 0, chaos: 0, maxSize: 6 },
    atmosphere: { sky: 0x000000, haze: 0, stars: true, sun: 0xffffff, sunIntensity: 3.2, sunDir: [-0.9, 0.4, 0.25], ambientSky: 0x202430, ambientGround: 0x050505, ambient: 0.12, curveRadius: 0 },
  },
  storm: {
    tint: 0xffdcb4, tiny: 0, bump: 1.0, wind: [0.6, -0.8],
    rocks: { colour: 0x856147, round: true, plain: 22, rim: 0, talus: 60, lava: 0, chaos: 0, maxSize: 6 },
    atmosphere: { sky: 0x9a6a48, haze: 0.0022, stars: false, sun: 0xffe2c0, sunIntensity: 2.2, sunDir: [-0.6, 0.5, 0.35], ambientSky: 0xc89a78, ambientGround: 0x3a2418, ambient: 0.55, curveRadius: 0 },
  },
  giant: {
    tint: 0xa8968a, tiny: 0, bump: 1.2, wind: [1, 0],
    rocks: { colour: 0x2b292b, round: false, plain: 25, rim: 0, talus: 60, lava: 70, chaos: 0, maxSize: 6 },
    atmosphere: { sky: 0x3a2014, haze: 0.0028, stars: false, sun: 0xffc890, sunIntensity: 2.0, sunDir: [0.5, 0.42, -0.6], ambientSky: 0x8a4a2a, ambientGround: 0x1a0c06, ambient: 0.5, curveRadius: 0 },
  },
  ice: {
    tint: 0xffffff, tiny: 0.3, bump: 0.8, wind: [1, 0],
    rocks: { colour: 0xc7d6e6, round: false, plain: 0.3, rim: 8, talus: 10, lava: 0, chaos: 40, maxSize: 6 },
    atmosphere: { sky: 0x000000, haze: 0, stars: true, sun: 0xf2f6ff, sunIntensity: 2.4, sunDir: [-0.7, 0.35, -0.4], ambientSky: 0x2a3550, ambientGround: 0x080a10, ambient: 0.25, curveRadius: 0 },
  },
  asteroid: {
    tint: 0x6e6e6e, tiny: 1.2, bump: 1.0, wind: [1, 0],
    rocks: { colour: 0x33302e, round: false, plain: 260, rim: 0, talus: 0, lava: 0, chaos: 0, maxSize: 14 },
    atmosphere: { sky: 0x000000, haze: 0, stars: true, sun: 0xffffff, sunIntensity: 3.0, sunDir: [0.75, 0.38, 0.5], ambientSky: 0x1a1a22, ambientGround: 0x040404, ambient: 0.1, curveRadius: 900 },
  },
};

/** A material's look on a given planet type, with the type's tint applied. */
export function lookOf(material: number, typeId: PlanetTypeId): MaterialLook {
  const base = MATERIAL_LOOKS[material] ?? MATERIAL_LOOKS[REGOLITH];
  const tint = WORLD_LOOKS[typeId].tint;
  return tint === 0xffffff ? base : { ...base, color: mulHex(base.color, tint) };
}
```

- [ ] **Step 5: Run the test, confirm it passes**

Run: `npx vitest run tests/render/presets.test.ts`
Expected: PASS. If `PLANET_TYPE_IDS` is not exported from `src/data/planetTypes.ts`, import it from where `src/planetgen/generate.ts` gets it.

- [ ] **Step 6: Commit**

```bash
git add src/render/colour.ts src/render/presets.ts tests/render/presets.test.ts
git commit -m "feat(render): material looks and per-planet world looks"
```

---

### Task 2: Surface sampler

**Files:**
- Create: `src/render/surfaceSampler.ts`
- Test: `tests/render/surfaceSampler.test.ts`

**Interfaces:**
- Consumes: `VolumeGrid` from `src/geology/model.ts`. `VolumeReader.column(ci, ck, out): boolean` writes ny × 3 bytes, top first: [material, ore, flags]. Cell j spans heights yTop − (j+1)·cell to yTop − j·cell.
- Produces:
  - `interface ColumnSource { readonly grid: VolumeGrid; column(ci: number, ck: number, out: Uint8Array): boolean }` (`VolumeReader` satisfies it)
  - `interface SurfaceSample { material: number; under: number }`
  - `class SurfaceSampler { constructor(src: ColumnSource, maxColumns?: number); sample(x: number, y: number, z: number, out: SurfaceSample): SurfaceSample; clear(): void }`

Rules (spec 4.1):
- Take the cell holding y − 0.5.
- If that cell is not solid, step down to the first solid cell.
- If the result is REGOLITH, `under` is the first solid non-regolith cell below. Otherwise `under` equals `material`.
- With nothing solid, or a column not loaded, return REGOLITH for both.

- [ ] **Step 1: Write the failing test**

```ts
// tests/render/surfaceSampler.test.ts
import { describe, expect, it } from 'vitest';
import { AIR, BASALT, REGOLITH, SANDSTONE, SHALE, VOID, WATER } from '../../src/geology/materials';
import type { VolumeGrid } from '../../src/geology/model';
import { SurfaceSampler, type ColumnSource, type SurfaceSample } from '../../src/render/surfaceSampler';

// A 2 × 2 column grid of 4 m cells from y = 40 down to y = 0 (10 cells).
const grid: VolumeGrid = { cell: 4, nx: 2, nz: 2, ny: 10, yTop: 40, yBottom: 0, tile: 2, tilesX: 1, tilesZ: 1 };
function source(cols: Record<string, number[]>, loaded = true): ColumnSource & { calls: number } {
  return {
    grid, calls: 0,
    column(ci, ck, out) {
      this.calls++;
      if (!loaded) return false;
      const mats = cols[`${ci},${ck}`] ?? [];
      out.fill(0);
      mats.forEach((m, j) => (out[j * 3] = m));
      return true;
    },
  };
}
const s = (): SurfaceSample => ({ material: -1, under: -1 });

describe('SurfaceSampler', () => {
  // Column 0,0: air, air, regolith, sandstone, sandstone, shale...
  const cols = {
    '0,0': [AIR, AIR, REGOLITH, SANDSTONE, SANDSTONE, SHALE, SHALE, SHALE, SHALE, SHALE],
    '1,0': [AIR, AIR, SANDSTONE, SANDSTONE, SHALE, SHALE, SHALE, SHALE, SHALE, SHALE],
    '0,1': [AIR, VOID, VOID, WATER, BASALT, BASALT, BASALT, BASALT, BASALT, BASALT],
  };
  it('tints regolith by the first solid rock below it', () => {
    const r = new SurfaceSampler(source(cols)).sample(2, 31.9, 2, s()); // y − 0.5 = 31.4 → cell 2
    expect(r).toEqual({ material: REGOLITH, under: SANDSTONE });
  });
  it('shows the exposed layer at its true height on a cliff', () => {
    const sm = new SurfaceSampler(source(cols));
    expect(sm.sample(6, 30, 2, s())).toEqual({ material: SANDSTONE, under: SANDSTONE }); // cell 2
    expect(sm.sample(6, 22, 2, s())).toEqual({ material: SHALE, under: SHALE }); // cell 4
  });
  it('steps down through caves and fluids to the first solid cell', () => {
    expect(new SurfaceSampler(source(cols)).sample(2, 34, 6, s())).toEqual({ material: BASALT, under: BASALT });
  });
  it('falls back to regolith where nothing is solid or the column is not loaded', () => {
    expect(new SurfaceSampler(source({})).sample(2, 30, 2, s())).toEqual({ material: REGOLITH, under: REGOLITH });
    expect(new SurfaceSampler(source(cols, false)).sample(2, 30, 2, s())).toEqual({ material: REGOLITH, under: REGOLITH });
  });
  it('decodes each column once while cached', () => {
    const src = source(cols), sm = new SurfaceSampler(src);
    for (let i = 0; i < 10; i++) sm.sample(1 + i * 0.1, 30, 1, s());
    expect(src.calls).toBe(1);
    sm.clear();
    sm.sample(1, 30, 1, s());
    expect(src.calls).toBe(2);
  });
  it('drops the oldest columns past its limit', () => {
    const src = source(cols), sm = new SurfaceSampler(src, 1);
    sm.sample(1, 30, 1, s());
    sm.sample(5, 30, 1, s());
    sm.sample(1, 30, 1, s());
    expect(src.calls).toBe(3);
  });
});
```

- [ ] **Step 2: Run it to confirm it fails**

Run: `npx vitest run tests/render/surfaceSampler.test.ts`
Expected: FAIL, because the module does not exist.

- [ ] **Step 3: Write `src/render/surfaceSampler.ts`**

```ts
import { material as materialDef, REGOLITH } from '../geology/materials';
import type { VolumeGrid } from '../geology/model';

export interface ColumnSource {
  readonly grid: VolumeGrid;
  column(ci: number, ck: number, out: Uint8Array): boolean;
}

export interface SurfaceSample {
  /** What the ground at this point is made of. */
  material: number;
  /** The solid rock under regolith; the material itself for anything else. */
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
    const ci = Math.floor(x / g.cell), ck = Math.floor(z / g.cell);
    if (ci < 0 || ck < 0 || ci >= g.nx || ck >= g.nz) return out;
    const col = this.columnOf(ci, ck);
    if (!col) return out;
    let j = Math.max(0, Math.min(g.ny - 1, Math.floor((g.yTop - (y - 0.5)) / g.cell)));
    while (j < g.ny && !solid(col[j * 3])) j++;
    if (j >= g.ny) return out;
    out.material = out.under = col[j * 3];
    if (out.material === REGOLITH) {
      for (let k = j + 1; k < g.ny; k++) {
        const m = col[k * 3];
        if (m !== REGOLITH && solid(m)) {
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
```

- [ ] **Step 4: Run the test, confirm it passes**

Run: `npx vitest run tests/render/surfaceSampler.test.ts`
Expected: PASS. Note that a column which is not loaded is cached as `null`. The viewer loads every tile before opening the 3D view, so that never goes stale.

- [ ] **Step 5: Add a test against a real generated planet**

Append to `tests/render/surfaceSampler.test.ts`:

```ts
import { generatePlanet } from '../../src/planetgen/generate';
import { material } from '../../src/geology/materials';

describe('SurfaceSampler on a generated planet', async () => {
  const p = generatePlanet(7, 'storm', { grid: { size: 512, spacing: 8 }, depth: 40, generatedAt: '2026-12-04T12:00:00.000Z' });
  await p.volume.loadAll();
  const sm = new SurfaceSampler(p.volume);
  it('always returns a solid material at the surface', () => {
    for (let x = 4; x < 512; x += 37)
      for (let z = 4; z < 512; z += 41) {
        const r = sm.sample(x, p.heights.height(x, z), z, s());
        expect(material(r.material).solid).toBe(true);
        expect(material(r.under).solid).toBe(true);
      }
  });
});
```

Run: `npx vitest run tests/render/surfaceSampler.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/render/surfaceSampler.ts tests/render/surfaceSampler.test.ts
git commit -m "feat(render): surface sampler reads the material under the ground"
```

---

### Task 3: Chunk geometry builder

**Files:**
- Create: `src/render/chunkGeometry.ts`
- Test: `tests/render/chunkGeometry.test.ts`

**Interfaces:**
- Consumes:
  - `HeightField` (`size`, `spacing`, `get(i, k)`, `height(x, z)`, `minMax()`) from `src/planetgen/heightField.ts`
  - `SurfaceSampler`, `SurfaceSample` (Task 2)
  - `lookOf`, `MaterialLook` (Task 1)
  - `srgbToLinear` (Task 1)
  - `hash3(x, y, s)` from `src/core/random.ts`
- Produces:
  - `MAX_SLOTS = 8`
  - `interface ChunkData { positions: Float32Array; index: Uint32Array; weights0: Float32Array; weights1: Float32Array; under: Float32Array; slots: number[]; surfaceCount: number }`
  - `buildChunkData(heights: HeightField, sampler: SurfaceSampler, typeId: PlanetTypeId, ci: number, ck: number, step: number, chunk: number): ChunkData`

The layout matches today's `View3D.buildChunk`:
- a grid of (chunk/step + 1)² vertices;
- then a skirt ring of 4·(per − 1) vertices hanging below the edges, by `step·spacing·3`, and on border chunks below `min − 0.3`;
- index triangles first for the surface (`surfaceCount` indices), then for the skirt.

Interior vertices (not on the chunk edge) are jittered by ±0.3·step·spacing in x and z. The jitter is derived from the global grid indices with `hash3`, and the height is resampled with `heights.height`, so the triangle grid does not show. Edge vertices are not moved, so neighbouring chunks still meet.

Slots:
- Count each vertex's sampled material. Keep the 8 most common as slots.
- Any other material maps to the kept slot whose look colour is nearest (squared RGB distance).
- `weights0` holds slots 0–3 and `weights1` slots 4–7. Each is one-hot per vertex.
- `under` is the linear RGB of the look colour of `sample.under`.
- Skirt vertices copy their edge vertex's weights and under-colour.

- [ ] **Step 1: Write the failing test**

```ts
// tests/render/chunkGeometry.test.ts
import { describe, expect, it } from 'vitest';
import { HeightField } from '../../src/planetgen/heightField';
import { BASALT, REGOLITH, SAND, SALT, SANDSTONE, SHALE, LIMESTONE, SILTSTONE, GRANITE, BRECCIA } from '../../src/geology/materials';
import type { SurfaceSampler, SurfaceSample } from '../../src/render/surfaceSampler';
import { buildChunkData, MAX_SLOTS } from '../../src/render/chunkGeometry';

const hf = new HeightField(400, 2);
for (let k = 0; k < hf.n; k++) for (let i = 0; i < hf.n; i++) hf.data[k * hf.n + i] = Math.round((10 + Math.sin(i / 9) * 3) * 50);
const fake = (pick: (x: number, z: number) => number) =>
  ({ sample: (x: number, _y: number, z: number, out: SurfaceSample) => { out.material = pick(x, z); out.under = SANDSTONE; return out; }, clear() {} }) as unknown as SurfaceSampler;

describe('buildChunkData', () => {
  const sampler = fake((x) => (x < 100 ? REGOLITH : SAND));
  const d = buildChunkData(hf, sampler, 'storm', 0, 0, 1, 100);
  const per = 101, verts = per * per + 4 * (per - 1);
  it('has the grid plus a skirt ring', () => {
    expect(d.positions.length).toBe(verts * 3);
    expect(d.weights0.length).toBe(verts * 4);
    expect(d.weights1.length).toBe(verts * 4);
    expect(d.under.length).toBe(verts * 3);
    expect(d.surfaceCount).toBe((per - 1) * (per - 1) * 6);
  });
  it('gives every vertex exactly one slot', () => {
    for (let v = 0; v < verts; v++) {
      let sum = 0;
      for (let c = 0; c < 4; c++) sum += d.weights0[v * 4 + c] + d.weights1[v * 4 + c];
      expect(sum).toBe(1);
    }
    expect(d.slots.sort()).toEqual([REGOLITH, SAND].sort());
  });
  it('keeps edge vertices on the grid so chunks meet', () => {
    for (let a = 0; a < per; a++) {
      expect(d.positions[a * 3]).toBe(a * 2); // top edge x
      expect(d.positions[a * 3 + 2]).toBe(0);
      expect(d.positions[a * 3 + 1]).toBeCloseTo(hf.get(a, 0), 5);
    }
    const right = buildChunkData(hf, sampler, 'storm', 1, 0, 1, 100);
    for (let b = 0; b < per; b++) {
      const lv = b * per + (per - 1), rv = b * per;
      expect(right.positions[rv * 3]).toBeCloseTo(d.positions[lv * 3], 5);
      expect(right.positions[rv * 3 + 1]).toBeCloseTo(d.positions[lv * 3 + 1], 5);
    }
  });
  it('moves interior vertices off the grid, the same way every time', () => {
    const v = 50 * per + 50;
    expect(d.positions[v * 3]).not.toBe(100);
    expect(buildChunkData(hf, sampler, 'storm', 0, 0, 1, 100).positions).toEqual(d.positions);
  });
  it('keeps at most 8 slots and maps the rest to the nearest colour', () => {
    const many = [REGOLITH, SAND, BASALT, SALT, SANDSTONE, SHALE, LIMESTONE, SILTSTONE, GRANITE, BRECCIA];
    const m = buildChunkData(hf, fake((x, z) => many[Math.floor((x + z * 3) / 7) % many.length]), 'moon', 0, 0, 1, 100);
    expect(m.slots.length).toBe(MAX_SLOTS);
  });
});
```

- [ ] **Step 2: Run it to confirm it fails**

Run: `npx vitest run tests/render/chunkGeometry.test.ts`
Expected: FAIL, because the module does not exist. If `HeightField` has no public `data` or `n`, set the heights through its constructor's `data` argument instead (an `Int16Array` of 2 cm steps, `n × n`).

- [ ] **Step 3: Write `src/render/chunkGeometry.ts`**

```ts
import { hash3 } from '../core/random';
import type { PlanetTypeId } from '../data/planetTypes';
import type { HeightField } from '../planetgen/heightField';
import { srgbToLinear } from './colour';
import { lookOf } from './presets';
import type { SurfaceSample, SurfaceSampler } from './surfaceSampler';

export const MAX_SLOTS = 8;
/** Interior vertices move up to this fraction of a cell, so the triangle grid does not show. */
const JITTER = 0.3;

export interface ChunkData {
  positions: Float32Array;
  index: Uint32Array;
  /** One-hot slot weights: slots 0–3 and 4–7, four floats per vertex each. */
  weights0: Float32Array;
  weights1: Float32Array;
  /** Linear RGB of the rock under regolith, per vertex. */
  under: Float32Array;
  /** Material id of each slot. */
  slots: number[];
  surfaceCount: number;
}

export function buildChunkData(heights: HeightField, sampler: SurfaceSampler, typeId: PlanetTypeId, ci: number, ck: number, step: number, chunk: number): ChunkData {
  const s = heights.spacing, per = chunk / step + 1, ring = 4 * (per - 1), count = per * per + ring;
  const i0 = ci * chunk, k0 = ck * chunk;
  const last = heights.size / s / chunk - 1;
  const { min } = heights.minMax();
  const pos = new Float32Array(count * 3);
  const mats = new Int32Array(count);
  const unders = new Int32Array(count);
  const sample: SurfaceSample = { material: 0, under: 0 };
  for (let b = 0; b < per; b++)
    for (let a = 0; a < per; a++) {
      const i = i0 + a * step, k = k0 + b * step, v = b * per + a;
      let x = i * s, z = k * s, y = heights.get(i, k);
      if (a > 0 && b > 0 && a < per - 1 && b < per - 1) {
        x += (hash3(i, k, 911) - 0.5) * 2 * JITTER * step * s;
        z += (hash3(i, k, 977) - 0.5) * 2 * JITTER * step * s;
        y = heights.height(x, z);
      }
      pos[v * 3] = x;
      pos[v * 3 + 1] = y;
      pos[v * 3 + 2] = z;
      sampler.sample(x, y, z, sample);
      mats[v] = sample.material;
      unders[v] = sample.under;
    }
  const index: number[] = [];
  for (let b = 0; b < per - 1; b++)
    for (let a = 0; a < per - 1; a++) {
      const v = b * per + a;
      index.push(v, v + per, v + 1, v + 1, v + per, v + per + 1);
    }
  const edge: number[] = [];
  for (let a = 0; a < per - 1; a++) edge.push(a);
  for (let b = 0; b < per - 1; b++) edge.push(b * per + per - 1);
  for (let a = per - 1; a > 0; a--) edge.push((per - 1) * per + a);
  for (let b = per - 1; b > 0; b--) edge.push(b * per);
  const border = ci === 0 || ck === 0 || ci === last || ck === last;
  const drop = step * s * 3;
  edge.forEach((v, n) => {
    const w = per * per + n, y = pos[v * 3 + 1];
    pos[w * 3] = pos[v * 3];
    pos[w * 3 + 1] = border ? Math.min(y - drop, min - 0.3) : y - drop;
    pos[w * 3 + 2] = pos[v * 3 + 2];
    mats[w] = mats[v];
    unders[w] = unders[v];
  });
  const surfaceCount = index.length;
  for (let n = 0; n < edge.length; n++) {
    const a = edge[n], b = edge[(n + 1) % edge.length];
    const sa = per * per + n, sb = per * per + ((n + 1) % edge.length);
    index.push(a, b, sa, b, sb, sa);
  }

  // Slots: the eight most common materials; others go to the nearest kept colour.
  const tally = new Map<number, number>();
  for (let v = 0; v < per * per; v++) tally.set(mats[v], (tally.get(mats[v]) ?? 0) + 1);
  const slots = [...tally.entries()].sort((p, q) => q[1] - p[1] || p[0] - q[0]).slice(0, MAX_SLOTS).map((e) => e[0]);
  const rgb = (m: number) => srgbToLinear(lookOf(m, typeId).color);
  const slotOf = new Map<number, number>(slots.map((m, i) => [m, i]));
  const nearest = (m: number): number => {
    const c = rgb(m);
    let best = 0, bestD = Infinity;
    slots.forEach((sm, i) => {
      const o = rgb(sm), d = (o[0] - c[0]) ** 2 + (o[1] - c[1]) ** 2 + (o[2] - c[2]) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  };
  const weights0 = new Float32Array(count * 4), weights1 = new Float32Array(count * 4), under = new Float32Array(count * 3);
  const underCache = new Map<number, [number, number, number]>();
  for (let v = 0; v < count; v++) {
    let slot = slotOf.get(mats[v]);
    if (slot === undefined) {
      slot = nearest(mats[v]);
      slotOf.set(mats[v], slot);
    }
    (slot < 4 ? weights0 : weights1)[v * 4 + (slot % 4)] = 1;
    let u = underCache.get(unders[v]);
    if (!u) underCache.set(unders[v], (u = rgb(unders[v])));
    under.set(u, v * 3);
  }
  return { positions: pos, index: Uint32Array.from(index), weights0, weights1, under, slots, surfaceCount };
}
```

- [ ] **Step 4: Run the test, confirm it passes**

Run: `npx vitest run tests/render/chunkGeometry.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/render/chunkGeometry.ts tests/render/chunkGeometry.test.ts
git commit -m "feat(render): chunk geometry with material slots and jittered vertices"
```

---

### Task 4: Terrain shader and materials

**Files:**
- Create: `src/render/terrainShader.ts`, `src/render/terrainMaterial.ts`
- Test: `tests/render/terrainMaterial.test.ts`

**Interfaces:**
- Consumes: `lookOf`, `WorldLook`, `MaterialLook` (Task 1); `srgbToLinear` (Task 1); `MAX_SLOTS` (Task 3).
- Produces:
  - `interface WorldUniforms { uTiny: { value: number }; uBump: { value: number }; uWind: { value: THREE.Vector2 }; uCurve: { value: number }; uOrigin: { value: THREE.Vector3 } }`
  - `createWorldUniforms(look: WorldLook): WorldUniforms`
  - `createTerrainMaterial(world: WorldUniforms, slots: number[], typeId: PlanetTypeId): THREE.MeshStandardMaterial`
  - `injectTerrain(shader: { vertexShader: string; fragmentShader: string; uniforms: Record<string, THREE.IUniform> }, uniforms: Record<string, THREE.IUniform>): void` (throws if an injection point is missing)
  - `curveVertex(chunk: string): string`, used by rocks in Task 5 to apply the same horizon drop

The shader is the approved prototype's (https://claude.ai/artifact/Ke5oNHARWj9k3abcUS8ce1), ported to 8 slots. It adds two things:
- **Regolith tint:** gravel-pattern slots mix 18% toward the vertex `aUnder` colour.
- **Horizon drop:** in the vertex shader, `transformed.y -= dot(d, d) / (2.0 * uCurve)`, where `d` is the world xz distance to `cameraPosition`, applied only when `uCurve > 0.0`.

- [ ] **Step 1: Write the failing test**

```ts
// tests/render/terrainMaterial.test.ts
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { REGOLITH, SAND } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';
import { createTerrainMaterial, createWorldUniforms, injectTerrain } from '../../src/render/terrainMaterial';

const shaderOf = () => ({
  vertexShader: THREE.ShaderLib.standard.vertexShader,
  fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  uniforms: {} as Record<string, THREE.IUniform>,
});

describe('terrain material', () => {
  it('injects into the standard shader at every point', () => {
    const sh = shaderOf();
    injectTerrain(sh, { uSlotCol: { value: [] } });
    expect(sh.vertexShader).toContain('attribute vec4 aW0');
    expect(sh.vertexShader).toContain('uCurve');
    expect(sh.fragmentShader).toContain('uSlotCol[8]');
    expect(sh.fragmentShader).toContain('diffuseColor.rgb = col');
    expect(sh.fragmentShader).toContain('normal = normalize(abs(det) * normal');
    expect(sh.uniforms.uSlotCol).toBeDefined();
  });
  it('throws when Three changes a chunk it relies on', () => {
    expect(() => injectTerrain({ vertexShader: 'void main(){}', fragmentShader: 'void main(){}', uniforms: {} }, {})).toThrow(/injection point/);
  });
  it('builds per-chunk materials that share one program and the world uniforms', () => {
    const world = createWorldUniforms(WORLD_LOOKS.storm);
    const a = createTerrainMaterial(world, [REGOLITH, SAND], 'storm');
    const b = createTerrainMaterial(world, [SAND], 'storm');
    expect(a.customProgramCacheKey()).toBe(b.customProgramCacheKey());
    const sa = shaderOf(), sb = shaderOf();
    a.onBeforeCompile(sa as never, undefined as never);
    b.onBeforeCompile(sb as never, undefined as never);
    expect(sa.uniforms.uTiny).toBe(sb.uniforms.uTiny);
    expect(sa.uniforms.uSlotCol).not.toBe(sb.uniforms.uSlotCol);
    expect((sa.uniforms.uSlotPat.value as number[]).length).toBe(8);
  });
  it('sets the world uniforms from the planet look', () => {
    const w = createWorldUniforms(WORLD_LOOKS.asteroid);
    expect(w.uTiny.value).toBe(1.2);
    expect(w.uCurve.value).toBe(900);
  });
});
```

- [ ] **Step 2: Run it to confirm it fails**

Run: `npx vitest run tests/render/terrainMaterial.test.ts`
Expected: FAIL, because the modules do not exist.

- [ ] **Step 3: Write `src/render/terrainShader.ts`**

```ts
/** GLSL for the ground. Ported from the approved look C prototype; see docs/design/look.md section 4. */

export const VERTEX_HEAD = /* glsl */ `
attribute vec4 aW0; attribute vec4 aW1; attribute vec3 aUnder;
varying vec3 vWp; varying vec4 vW0; varying vec4 vW1; varying vec3 vUnder;
uniform float uCurve;`;

/** Horizon drop for small bodies; also used by the rock material. */
export const CURVE = /* glsl */ `
if (uCurve > 0.0) {
  vec4 wp = modelMatrix * vec4(transformed, 1.0);
  vec2 d = wp.xz - cameraPosition.xz;
  transformed.y -= dot(d, d) / (2.0 * uCurve);
}`;

export const VERTEX_BODY = /* glsl */ `
vWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vW0 = aW0; vW1 = aW1; vUnder = aUnder;`;

export const FRAGMENT_HEAD = /* glsl */ `
uniform vec3 uSlotCol[8]; uniform float uSlotPat[8]; uniform float uSlotRelief[8];
uniform float uTiny; uniform float uBump; uniform vec2 uWind;
varying vec3 vWp; varying vec4 vW0; varying vec4 vW1; varying vec3 vUnder;
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p+n+17.0)); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=0.5; } return s/0.9375; }
vec2 vor(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=8.0,d2=8.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); vec2 r=o+h22(i+o)*0.9-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d; }
  return vec2(sqrt(d1), sqrt(d2)-sqrt(d1)); }
vec2 tiny(vec2 p, float px){ vec2 acc = vec2(0.0); float sc = 1.2;
  for(int s=0;s<3;s++){ float fw = 1.0 - smoothstep(sc*0.08, sc*0.35, px); vec2 q = p/sc; vec2 i = floor(q);
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c = i+vec2(x,y); float pr = h21(c+3.1*float(s)); if(pr > 0.3) continue;
      vec2 ctr = c + 0.2 + 0.6*h22(c+7.0); float R = 0.12 + 0.55*pow(h21(c+11.0), 2.0); float d = length(q-ctr)/R;
      float fresh = h21(c+19.0); fresh = fresh*fresh*fresh;
      float depth = (0.05+0.15*fresh)*2.0*R*sc, rim = (0.01+0.03*fresh)*2.0*R*sc;
      if(d < 1.0) acc.x += fw*(-depth + (depth+rim)*d*d); else if(d < 2.2) acc.x += fw*rim*pow(d,-3.0);
      acc.y = max(acc.y, fw*fresh*exp(-pow((d-1.0)/0.18,2.0))); }
    sc *= 2.8; }
  return acc; }`;

export const FRAGMENT_COLOUR = /* glsl */ `
float wts[8]; wts[0]=vW0.x; wts[1]=vW0.y; wts[2]=vW0.z; wts[3]=vW0.w; wts[4]=vW1.x; wts[5]=vW1.y; wts[6]=vW1.z; wts[7]=vW1.w;
vec2 P = vWp.xz; float px = length(fwidth(P));
float near = 1.0 - smoothstep(0.04, 0.25, px); float mid = 1.0 - smoothstep(0.3, 1.5, px);
int m = 0; float best = -9.0;
// Only materials present at this vertex compete; each gets its own noise so every boundary is ragged.
for(int i=0;i<8;i++){ if(wts[i] < 0.001) continue; float fi = float(i);
  float s = wts[i] + (fbm(P*0.22 + fi*7.31)-0.5)*0.7 + (vn(P*1.3 + fi*3.17)-0.5)*0.25; if(s>best){ best=s; m=i; } }
vec3 col = vec3(0.5); float pat = 0.0; float relief = 1.0;
for(int i=0;i<8;i++){ if(i==m){ col = uSlotCol[i]; pat = uSlotPat[i]; relief = uSlotRelief[i]; } }
float bumpH = 0.0;
if(pat < 0.5){ col = mix(col, vUnder, 0.18); col *= 0.88 + 0.24*fbm(P*0.7);
  vec2 v = vor(P*7.0); float peb = 1.0-smoothstep(0.05,0.16,v.x);
  float has = step(0.7,h21(floor(P*7.0))) * (h21(floor(P*7.0)+3.0) > 0.5 ? -0.6 : 1.0);
  col *= 1.0 - 0.3*peb*has*near; bumpH = fbm(P*0.9)*0.25 + fbm(P*6.0)*0.03*near; }
else if(pat < 1.5){ float r1 = sin(dot(P, uWind)*6.0 + 2.0*fbm(P*0.3)); float r2 = sin(dot(P, uWind)*1.6 + 3.0*fbm(P*0.06));
  col *= 0.95 + 0.05*r2*mid + 0.03*r1*near; bumpH = r1*0.02*near + r2*0.08*mid; }
else if(pat < 2.5){ vec2 v = vor(P*0.45); float crack = 1.0-smoothstep(0.02,0.1,v.y);
  col *= 0.8 + 0.4*h21(floor(P*0.45)+v.x); col = mix(col, col*0.35, crack); col += 0.06*pow(vn(P*7.0),8.0)*near;
  bumpH = -crack*0.35*mid + vn(P*1.5)*0.5*mid + fbm(P*4.0)*0.08*near; }
else if(pat < 3.5){ vec2 v = vor(P*0.18 + 0.4*vec2(fbm(P*0.05),fbm(P.yx*0.05))); float rimL = 1.0-smoothstep(0.0,0.07,v.y);
  col = mix(col, col*0.72, rimL*0.8); col *= 0.96 + 0.06*fbm(P*1.2); bumpH = rimL*0.12 + fbm(P*3.0)*0.02; }
else if(pat < 4.5){ float lam = sin((vWp.y + 0.035*P.x + 6.0*fbm(P*0.03))*5.0);
  col *= 0.94 + 0.03*lam*near + 0.12*fbm(P*0.4 + vWp.y*0.1);
  float joint = 1.0-smoothstep(0.0,0.05,abs(fract((P.x*0.7+P.y*0.7)/11.0 + 0.3*fbm(P*0.05 + vWp.y*0.02))-0.5));
  col *= 1.0 - joint*0.18*mid; bumpH = -joint*0.2*mid + 0.012*lam*near + fbm(vec2(P.x+P.y, vWp.y)*0.5)*0.35; }
else { vec2 v = vor(P*0.05 + 0.6*vec2(fbm(P*0.03), fbm(P.yx*0.03+5.0))); float fr = (1.0-smoothstep(0.0,0.012,v.y)) * step(0.55, fbm(P*0.02)) * mid;
  col *= 0.95 + 0.07*fbm(P*0.5); col = mix(col, col*0.75, fr*0.7); col += 0.25*pow(vn(P*9.0),14.0)*near; bumpH = -fr*0.08 + fbm(P*0.6)*0.2; }
vec2 tc = tiny(P, px); float tiw = uTiny * (pat > 0.5 && pat < 2.5 ? 0.2 : 1.0) * (pat > 3.5 && pat < 4.5 ? 0.0 : 1.0);
bumpH = (bumpH + tc.x * tiw) * relief; col *= 1.0 + 0.35*tc.y*tiw;
diffuseColor.rgb = col;`;

export const FRAGMENT_NORMAL = /* glsl */ `
{ vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition); float bx = dFdx(bumpH), by = dFdy(bumpH);
  vec3 r1 = cross(dpdy, normal), r2 = cross(normal, dpdx); float det = dot(dpdx, r1);
  vec3 gr = sign(det) * (bx * r1 + by * r2); normal = normalize(abs(det) * normal - gr * uBump); }`;
```

- [ ] **Step 4: Write `src/render/terrainMaterial.ts`**

```ts
import * as THREE from 'three';
import type { PlanetTypeId } from '../data/planetTypes';
import { MAX_SLOTS } from './chunkGeometry';
import { srgbToLinear } from './colour';
import { lookOf, type WorldLook } from './presets';
import { CURVE, FRAGMENT_COLOUR, FRAGMENT_HEAD, FRAGMENT_NORMAL, VERTEX_BODY, VERTEX_HEAD } from './terrainShader';

export interface WorldUniforms {
  uTiny: { value: number };
  uBump: { value: number };
  uWind: { value: THREE.Vector2 };
  uCurve: { value: number };
}

export function createWorldUniforms(look: WorldLook): WorldUniforms {
  return {
    uTiny: { value: look.tiny },
    uBump: { value: look.bump },
    uWind: { value: new THREE.Vector2(...look.wind).normalize() },
    uCurve: { value: look.atmosphere.curveRadius },
  };
}

type Shader = { vertexShader: string; fragmentShader: string; uniforms: Record<string, THREE.IUniform> };

function put(src: string, at: string, add: string): string {
  if (!src.includes(at)) throw new Error(`Terrain shader injection point missing: ${at}`);
  return src.replace(at, `${at}\n${add}`);
}

/** Vertex shader text with the horizon drop added after begin_vertex; used by rocks too. */
export function curveVertex(vertexShader: string): string {
  return put(put(vertexShader, '#include <common>', 'uniform float uCurve;'), '#include <begin_vertex>', CURVE);
}

export function injectTerrain(shader: Shader, uniforms: Record<string, THREE.IUniform>): void {
  Object.assign(shader.uniforms, uniforms);
  let v = put(shader.vertexShader, '#include <common>', VERTEX_HEAD);
  v = put(v, '#include <begin_vertex>', VERTEX_BODY + CURVE);
  shader.vertexShader = v;
  let f = put(shader.fragmentShader, '#include <common>', FRAGMENT_HEAD);
  f = put(f, '#include <color_fragment>', FRAGMENT_COLOUR);
  f = put(f, '#include <normal_fragment_maps>', FRAGMENT_NORMAL);
  shader.fragmentShader = f;
}

/** A terrain material for one chunk: its own slot colours and patterns, the world's shared uniforms, one shared program. */
export function createTerrainMaterial(world: WorldUniforms, slots: number[], typeId: PlanetTypeId): THREE.MeshStandardMaterial {
  const col = Array.from({ length: MAX_SLOTS }, (_, i) => new THREE.Vector3(...srgbToLinear(lookOf(slots[i] ?? slots[0], typeId).color)));
  const pat = Array.from({ length: MAX_SLOTS }, (_, i) => lookOf(slots[i] ?? slots[0], typeId).pattern);
  const relief = Array.from({ length: MAX_SLOTS }, (_, i) => lookOf(slots[i] ?? slots[0], typeId).relief);
  const own = { uSlotCol: { value: col }, uSlotPat: { value: pat }, uSlotRelief: { value: relief } };
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  mat.onBeforeCompile = (shader) => injectTerrain(shader as unknown as Shader, { ...world, ...own });
  mat.customProgramCacheKey = () => 'terrain-look-1';
  return mat;
}
```

- [ ] **Step 5: Run the test, confirm it passes**

Run: `npx vitest run tests/render/terrainMaterial.test.ts`
Expected: PASS. If `THREE.ShaderLib.standard` lacks one of the include points under Three 0.171, run `grep -o "#include <[a-z_]*>" node_modules/three/src/renderers/shaders/ShaderLib/meshphysical.glsl.js`. Pick the matching chunk name, keeping the same order: colour before normals.

- [ ] **Step 6: Commit**

```bash
git add src/render/terrainShader.ts src/render/terrainMaterial.ts tests/render/terrainMaterial.test.ts
git commit -m "feat(render): terrain shader with material patterns, small craters and relief"
```

---

### Task 5: Rocks

**Files:**
- Create: `src/render/rocks.ts`
- Test: `tests/render/rocks.test.ts`

**Interfaces:**
- Consumes:
  - `RockStyle` (Task 1); `srgbToLinear` (Task 1)
  - `curveVertex`, `WorldUniforms` (Task 4)
  - `mulberry32(seed)` from `src/core/random.ts`
  - `Landform` from `src/landforms/types.ts`. Crater records are `crater` and `glassCrater`, with `data[0]` the crater radius. `chaos` records use `radius`.
- Produces:
  - `interface RockSite { material: number; slope: number; height: number }`
  - `type SiteFn = (x: number, z: number) => RockSite`
  - `ROCK_STRIDE = 7`: each rock is [x, y, z, diameter, yaw, tilt, shade]
  - `scatterRocks(seed: number, x0: number, z0: number, size: number, style: RockStyle, site: SiteFn, landforms: readonly Landform[], minSize?: number): Float32Array` (minSize defaults to 0.25 m; the viewer passes the quality's `rockMin`)
  - `densityAt(style: RockStyle, s: RockSite, rim: number, chaos: number): number` (rocks of 1 m or more per hectare)
  - `rimStrength(landforms: readonly Landform[], x: number, z: number): number`
  - `chaosStrength(landforms: readonly Landform[], x: number, z: number): number`
  - `rockGeometries(seed: number, round: boolean): THREE.BufferGeometry[]` (4 shapes)
  - `buildRockMeshes(rocks: Float32Array, geos: THREE.BufferGeometry[], style: RockStyle, world: WorldUniforms): THREE.InstancedMesh[]`

Density (spec section 5):

```
plain × (sand or salt ? 0.03 : 1)
  + rim × rimStrength
  + talus × ss(18°, 30°, slope) × (1 − ss(44°, 55°, slope))
  + lava × (material is BASALT)
  + chaos × chaosStrength
```

where ss is smoothstep. That is per hectare for 1 m and larger. Smaller rocks down to `minSize` are added in the ratio of the size law D = minSize · u^(−1/2.6), capped at `maxSize`. The total number is (1 / minSize)^2.6 × the 1 m count: 36.8× at 0.25 m, 6.06× at 0.5 m. Each candidate is accepted with probability density × that ratio / 10000 per m² of the sampling area. Candidates are tried on a fixed count of `ceil(size² × maxDensity × ratio / 10000 × 1.5)`, so the result is deterministic. `minSize` keeps the triangle count sane: rocks smaller than it are left to the shader's gravel pattern. Rocks sink by 15–45% of their diameter × 0.5.

`rimStrength`: the maximum over craters of `exp(-((d / r − 1.05) / 0.35)²)`, where r = `data[0]`, times 1 for `glassCrater` and 0.6 for `crater`. `chaosStrength`: 1 inside a `chaos` record's radius, fading to 0 over the last 15%.

- [ ] **Step 1: Write the failing test**

```ts
// tests/render/rocks.test.ts
import { describe, expect, it } from 'vitest';
import { BASALT, REGOLITH, SAND } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';
import { createWorldUniforms } from '../../src/render/terrainMaterial';
import { buildRockMeshes, chaosStrength, densityAt, rimStrength, rockGeometries, ROCK_STRIDE, scatterRocks } from '../../src/render/rocks';
import type { Landform } from '../../src/landforms/types';

const flat = (material = REGOLITH) => () => ({ material, slope: 0, height: 10 });
const count1m = (r: Float32Array) => { let n = 0; for (let i = 3; i < r.length; i += ROCK_STRIDE) if (r[i] >= 1) n++; return n; };

describe('rocks', () => {
  it('scatters the same rocks for the same seed and chunk', () => {
    const a = scatterRocks(5, 0, 0, 200, WORLD_LOOKS.giant.rocks, flat(), []);
    const b = scatterRocks(5, 0, 0, 200, WORLD_LOOKS.giant.rocks, flat(), []);
    expect(a).toEqual(b);
    expect(scatterRocks(6, 0, 0, 200, WORLD_LOOKS.giant.rocks, flat(), [])).not.toEqual(a);
  });
  it('places plains rocks of 1 m and more within 20% of the table', () => {
    // Storm world: 22 per hectare; 400 m × 400 m is 16 ha → 352.
    const r = scatterRocks(11, 0, 0, 400, WORLD_LOOKS.storm.rocks, flat(), []);
    expect(count1m(r)).toBeGreaterThan(352 * 0.8);
    expect(count1m(r)).toBeLessThan(352 * 1.2);
  });
  it('draws fewer small rocks with a larger minimum size but keeps the 1 m count', () => {
    const small = scatterRocks(11, 0, 0, 400, WORLD_LOOKS.storm.rocks, flat(), [], 0.25);
    const big = scatterRocks(11, 0, 0, 400, WORLD_LOOKS.storm.rocks, flat(), [], 0.5);
    expect(big.length).toBeLessThan(small.length / 3);
    expect(count1m(big)).toBeGreaterThan(352 * 0.8);
    expect(count1m(big)).toBeLessThan(352 * 1.2);
    for (let i = 3; i < big.length; i += ROCK_STRIDE) expect(big[i]).toBeGreaterThanOrEqual(0.5);
  });
  it('keeps rocks inside the chunk, sunk into the ground, and within the size cap', () => {
    const r = scatterRocks(3, 100, 300, 200, WORLD_LOOKS.asteroid.rocks, flat(), []);
    for (let i = 0; i < r.length; i += ROCK_STRIDE) {
      expect(r[i]).toBeGreaterThanOrEqual(100); expect(r[i]).toBeLessThan(300);
      expect(r[i + 2]).toBeGreaterThanOrEqual(300); expect(r[i + 2]).toBeLessThan(500);
      expect(r[i + 1]).toBeLessThan(10);
      expect(r[i + 3]).toBeLessThanOrEqual(14);
    }
  });
  it('follows material, slope, craters and chaos', () => {
    const st = WORLD_LOOKS.giant.rocks;
    expect(densityAt(st, { material: BASALT, slope: 0, height: 0 }, 0, 0)).toBe(25 + 70);
    expect(densityAt(WORLD_LOOKS.storm.rocks, { material: SAND, slope: 0, height: 0 }, 0, 0)).toBeCloseTo(22 * 0.03);
    expect(densityAt(st, { material: REGOLITH, slope: 25, height: 0 }, 0, 0)).toBeGreaterThan(25);
    const crater: Landform = { id: 'glassCrater', x: 0, z: 0, radius: 200, size: 20, angle: 0, seed: 1, data: [100, 5, 8] };
    expect(rimStrength([crater], 105, 0)).toBeCloseTo(1, 1);
    expect(rimStrength([crater], 0, 0)).toBeLessThan(0.01);
    const chaos: Landform = { id: 'chaos', x: 0, z: 0, radius: 100, size: 10, angle: 0, seed: 1, data: [] };
    expect(chaosStrength([chaos], 10, 0)).toBe(1);
    expect(chaosStrength([chaos], 120, 0)).toBe(0);
  });
  it('builds four rock shapes and instanced meshes for them', () => {
    const geos = rockGeometries(1, false);
    expect(geos).toHaveLength(4);
    const r = scatterRocks(5, 0, 0, 100, WORLD_LOOKS.giant.rocks, flat(), []);
    const meshes = buildRockMeshes(r, geos, WORLD_LOOKS.giant.rocks, createWorldUniforms(WORLD_LOOKS.giant));
    expect(meshes.reduce((n, m) => n + m.count, 0)).toBe(r.length / ROCK_STRIDE);
    expect(meshes.every((m) => m.castShadow && m.receiveShadow)).toBe(true);
  });
});
```

- [ ] **Step 2: Run it to confirm it fails**

Run: `npx vitest run tests/render/rocks.test.ts`
Expected: FAIL, because the module does not exist.

- [ ] **Step 3: Write `src/render/rocks.ts`**

```ts
import * as THREE from 'three';
import { mulberry32 } from '../core/random';
import { BASALT, SALT, SAND } from '../geology/materials';
import type { Landform } from '../landforms/types';
import { valueNoise3 } from '../world/noise';
import { srgbToLinear } from './colour';
import type { RockStyle } from './presets';
import { curveVertex, type WorldUniforms } from './terrainMaterial';

export interface RockSite { material: number; slope: number; height: number }
export type SiteFn = (x: number, z: number) => RockSite;
export const ROCK_STRIDE = 7;

const SIZE_EXP = 2.6;

const ss = (a: number, b: number, t: number) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

export function rimStrength(landforms: readonly Landform[], x: number, z: number): number {
  let best = 0;
  for (const l of landforms) {
    if (l.id !== 'crater' && l.id !== 'glassCrater') continue;
    const r = l.data[0];
    if (!(r > 0)) continue;
    const d = Math.hypot(x - l.x, z - l.z) / r;
    if (d > 3) continue;
    best = Math.max(best, (l.id === 'glassCrater' ? 1 : 0.6) * Math.exp(-(((d - 1.05) / 0.35) ** 2)));
  }
  return best;
}

export function chaosStrength(landforms: readonly Landform[], x: number, z: number): number {
  let best = 0;
  for (const l of landforms) if (l.id === 'chaos') best = Math.max(best, 1 - ss(0.85 * l.radius, l.radius, Math.hypot(x - l.x, z - l.z)));
  return best;
}

/** Rocks of 1 m or more per hectare at a site. */
export function densityAt(style: RockStyle, s: RockSite, rim: number, chaos: number): number {
  const soft = s.material === SAND || s.material === SALT ? 0.03 : 1;
  return style.plain * soft
    + style.rim * rim
    + style.talus * ss(18, 30, s.slope) * (1 - ss(44, 55, s.slope))
    + (s.material === BASALT ? style.lava : 0)
    + style.chaos * chaos;
}

/** Rocks for the square [x0, x0 + size) × [z0, z0 + size), deterministic from the seed and the square. */
export function scatterRocks(seed: number, x0: number, z0: number, size: number, style: RockStyle, site: SiteFn, landforms: readonly Landform[], minSize = 0.25): Float32Array {
  /** All rocks from minSize up, per rock of 1 m or more. */
  const ALL_PER_1M = 1 / Math.pow(minSize, SIZE_EXP);
  const r = mulberry32((seed ^ Math.imul(Math.round(x0) + 7919, 73856093) ^ Math.imul(Math.round(z0) + 104729, 19349663)) >>> 0);
  const maxDensity = style.plain + style.rim + style.talus + style.lava + style.chaos;
  const perM2 = (maxDensity * ALL_PER_1M) / 10000;
  const tries = Math.ceil(size * size * perM2 * 1.5);
  const out: number[] = [];
  for (let t = 0; t < tries; t++) {
    const x = x0 + r() * size, z = z0 + r() * size, u = r(), a = r(), b = r(), c = r(), keep = r();
    const s = site(x, z);
    const dens = densityAt(style, s, style.rim ? rimStrength(landforms, x, z) : 0, style.chaos ? chaosStrength(landforms, x, z) : 0);
    if (keep >= (dens * ALL_PER_1M) / 10000 / (perM2 * 1.5)) continue;
    const d = Math.min(style.maxSize, minSize * Math.pow(1 - u, -1 / SIZE_EXP));
    out.push(x, s.height - d * 0.5 * (0.15 + 0.3 * a), z, d, b * Math.PI * 2, c, 0.75 + 0.5 * a);
  }
  return Float32Array.from(out);
}

/** Four irregular low-poly rock shapes with axis ratios near 1 : 0.7 : 0.5. */
export function rockGeometries(seed: number, round: boolean): THREE.BufferGeometry[] {
  return [0, 1, 2, 3].map((n) => {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const p = g.attributes.position;
    const rr = mulberry32(seed * 31 + n + 1);
    const ax = [1, 0.62 + 0.25 * rr(), 0.42 + 0.2 * rr()];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + (round ? 0.08 : 0.28) * (valueNoise3(x * 2, y * 2, z * 2, seed + n * 17) - 0.5) * 2;
      p.setXYZ(i, x * ax[0] * k, y * ax[2] * k, z * ax[1] * k);
    }
    const flat = g.toNonIndexed();
    flat.computeVertexNormals();
    g.dispose();
    return flat;
  });
}

export function buildRockMeshes(rocks: Float32Array, geos: THREE.BufferGeometry[], style: RockStyle, world: WorldUniforms): THREE.InstancedMesh[] {
  const n = rocks.length / ROCK_STRIDE;
  const groups: number[][] = geos.map(() => []);
  for (let i = 0; i < n; i++) groups[Math.floor(rocks[i * ROCK_STRIDE + 5] * 997) % geos.length].push(i);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, flatShading: true });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uCurve: world.uCurve });
    shader.vertexShader = curveVertex(shader.vertexShader);
  };
  mat.customProgramCacheKey = () => 'rock-look-1';
  const base = new THREE.Color().setRGB(...srgbToLinear(style.colour), THREE.LinearSRGBColorSpace);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), at = new THREE.Vector3(), c = new THREE.Color();
  return groups.flatMap((ids, gi) => {
    if (!ids.length) return [];
    const mesh = new THREE.InstancedMesh(geos[gi], mat, ids.length);
    ids.forEach((i, slot) => {
      const o = i * ROCK_STRIDE, tilt = rocks[o + 5] - 0.5;
      e.set(tilt * 0.5, rocks[o + 4], tilt * 0.4);
      q.setFromEuler(e);
      sc.setScalar(rocks[o + 3] / 2);
      at.set(rocks[o], rocks[o + 1], rocks[o + 2]);
      mesh.setMatrixAt(slot, m4.compose(at, q, sc));
      mesh.setColorAt(slot, c.copy(base).multiplyScalar(rocks[o + 6]));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    return [mesh];
  });
}
```

- [ ] **Step 4: Run the test, confirm it passes**

Run: `npx vitest run tests/render/rocks.test.ts`
Expected: PASS. If the 20% density check fails, check the acceptance formula: the expected count of 1 m rocks is `tries × P(accept) × minSize^2.6`.

- [ ] **Step 5: Commit**

```bash
git add src/render/rocks.ts tests/render/rocks.test.ts
git commit -m "feat(render): deterministic rock scatter and instanced rock meshes"
```

---

### Task 6: Atmosphere and quality

**Files:**
- Create: `src/render/atmosphere.ts`, `src/render/quality.ts`
- Modify: `src/data/planetTypes.ts`. Remove the fields `sky`, `fog`, `stars`, `sun` and `ambient` from the interface and all five entries.
- Test: `tests/render/atmosphere.test.ts`, `tests/render/quality.test.ts`

**Interfaces:**
- Consumes: `Atmosphere`, `WORLD_LOOKS` (Task 1); `srgbToLinear` (Task 1).
- Produces:
  - `type Quality = 'high' | 'low'`
  - `interface QualitySettings { rockRange: number; rockMin: number; shadowRange: number; shadowMap: number; pixelRatio: number }`
  - `QUALITY: Record<Quality, QualitySettings>`
  - `loadQuality(store?: Pick<Storage, 'getItem'>): Quality`
  - `saveQuality(q: Quality, store?: Pick<Storage, 'setItem'>): void`
  - `class AtmosphereRig { readonly sun: THREE.DirectionalLight; readonly hemi: THREE.HemisphereLight; readonly stars: THREE.Points; constructor(scene: THREE.Scene, a: Atmosphere, q: QualitySettings); follow(target: THREE.Vector3): void; setQuality(q: QualitySettings): void; skyColour(): THREE.Color; dispose(): void }`

Quality values: High = rocks 300 m, smallest rock 0.5 m, shadows 600 m, a 4096 map, and pixel ratio up to 2. Low = rocks 150 m, smallest rock 0.8 m, shadows 300 m, a 2048 map, and pixel ratio 1. The saved key is `look.quality`, and the default is `high`.

`AtmosphereRig`:
- **Background:** the sky colour.
- **Haze:** `scene.fog` is a `FogExp2(sky, haze)` when `haze > 0`, otherwise `null`.
- **Stars:** 3000 points on a 6000 m sphere, visible only when `stars`.
- **Sun:** a shadow-casting `DirectionalLight` placed 1500 m along `sunDir` from the target. Its orthographic shadow box is ±range/2, with bias −0.0015 and normal bias 1.2.
- **Ambient:** a `HemisphereLight(ambientSky, ambientGround, ambient)`.
- `follow(target)` moves the sun and its target. It snaps the target to whole shadow texels (range / mapSize), so shadows do not shimmer.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/render/quality.test.ts
import { describe, expect, it } from 'vitest';
import { loadQuality, QUALITY, saveQuality } from '../../src/render/quality';

describe('quality', () => {
  it('has the spec ranges', () => {
    expect(QUALITY.high).toMatchObject({ rockRange: 300, rockMin: 0.5, shadowRange: 600 });
    expect(QUALITY.low).toMatchObject({ rockRange: 150, rockMin: 0.8, shadowRange: 300 });
  });
  it('remembers the choice and defaults to high', () => {
    const m = new Map<string, string>();
    const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(loadQuality(store)).toBe('high');
    saveQuality('low', store);
    expect(loadQuality(store)).toBe('low');
    m.set('look.quality', 'weird');
    expect(loadQuality(store)).toBe('high');
  });
});
```

```ts
// tests/render/atmosphere.test.ts
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { AtmosphereRig } from '../../src/render/atmosphere';
import { WORLD_LOOKS } from '../../src/render/presets';
import { QUALITY } from '../../src/render/quality';

describe('AtmosphereRig', () => {
  it('gives airless worlds stars, a black sky and no haze', () => {
    const scene = new THREE.Scene();
    const rig = new AtmosphereRig(scene, WORLD_LOOKS.moon.atmosphere, QUALITY.high);
    expect(scene.fog).toBeNull();
    expect(rig.stars.visible).toBe(true);
    expect(rig.sun.castShadow).toBe(true);
    expect(rig.sun.shadow.camera.right - rig.sun.shadow.camera.left).toBe(600);
  });
  it('gives the storm world dust haze and no stars', () => {
    const scene = new THREE.Scene();
    const rig = new AtmosphereRig(scene, WORLD_LOOKS.storm.atmosphere, QUALITY.low);
    expect(scene.fog).toBeInstanceOf(THREE.FogExp2);
    expect((scene.fog as THREE.FogExp2).density).toBeCloseTo(0.0022);
    expect(rig.stars.visible).toBe(false);
    expect(rig.sun.shadow.camera.right - rig.sun.shadow.camera.left).toBe(300);
  });
  it('keeps the sun over the target, snapped to shadow texels', () => {
    const scene = new THREE.Scene();
    const rig = new AtmosphereRig(scene, WORLD_LOOKS.moon.atmosphere, QUALITY.high);
    rig.follow(new THREE.Vector3(1000.07, 0, 2000.03));
    const texel = 600 / 4096;
    expect(Math.abs(rig.sun.target.position.x / texel - Math.round(rig.sun.target.position.x / texel))).toBeLessThan(1e-6);
    expect(rig.sun.position.distanceTo(rig.sun.target.position)).toBeCloseTo(1500, 0);
  });
});
```

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/render/quality.test.ts tests/render/atmosphere.test.ts`
Expected: FAIL, because the modules do not exist.

- [ ] **Step 3: Write `src/render/quality.ts`**

```ts
export type Quality = 'high' | 'low';

export interface QualitySettings {
  /** Rocks are drawn within this many metres of the camera. */
  rockRange: number;
  /** Smallest rock drawn as a mesh, metres; smaller ones are left to the shader. */
  rockMin: number;
  /** Width of the sun's shadow box, metres. */
  shadowRange: number;
  shadowMap: number;
  pixelRatio: number;
}

export const QUALITY: Record<Quality, QualitySettings> = {
  high: { rockRange: 300, rockMin: 0.5, shadowRange: 600, shadowMap: 4096, pixelRatio: 2 },
  low: { rockRange: 150, rockMin: 0.8, shadowRange: 300, shadowMap: 2048, pixelRatio: 1 },
};

const KEY = 'look.quality';

export function loadQuality(store: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): Quality {
  try {
    const v = store?.getItem(KEY);
    return v === 'low' || v === 'high' ? v : 'high';
  } catch {
    return 'high';
  }
}

export function saveQuality(q: Quality, store: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): void {
  try {
    store?.setItem(KEY, q);
  } catch {
    // Private mode or storage disabled: the choice lasts for this visit only.
  }
}
```

- [ ] **Step 4: Write `src/render/atmosphere.ts`**

```ts
import * as THREE from 'three';
import { mulberry32 } from '../core/random';
import type { Atmosphere } from './presets';
import type { QualitySettings } from './quality';

const SUN_DISTANCE = 1500;

/** Sky, stars, haze, the sun with a shadow box that follows the camera, and ambient light. */
export class AtmosphereRig {
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly stars: THREE.Points;
  private dir: THREE.Vector3;
  private range = 600;
  private mapSize = 4096;

  constructor(private scene: THREE.Scene, private a: Atmosphere, q: QualitySettings) {
    scene.background = new THREE.Color(a.sky);
    scene.fog = a.haze > 0 ? new THREE.FogExp2(a.sky, a.haze) : null;
    this.dir = new THREE.Vector3(...a.sunDir).normalize();
    this.sun = new THREE.DirectionalLight(a.sun, a.sunIntensity);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0015;
    this.sun.shadow.normalBias = 1.2;
    this.hemi = new THREE.HemisphereLight(a.ambientSky, a.ambientGround, a.ambient);
    const r = mulberry32(5), p = new Float32Array(3000 * 3);
    for (let i = 0; i < 3000; i++) {
      const u = r() * 2 - 1, ang = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      p.set([s * Math.cos(ang) * 6000, Math.abs(u) * 6000, s * Math.sin(ang) * 6000], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false }));
    this.stars.visible = a.stars;
    this.stars.frustumCulled = false;
    scene.add(this.sun, this.sun.target, this.hemi, this.stars);
    this.setQuality(q);
  }

  setQuality(q: QualitySettings): void {
    this.range = q.shadowRange;
    this.mapSize = q.shadowMap;
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -q.shadowRange / 2;
    c.right = c.top = q.shadowRange / 2;
    c.near = 10;
    c.far = SUN_DISTANCE * 2;
    c.updateProjectionMatrix();
    if (this.sun.shadow.mapSize.x !== q.shadowMap) {
      this.sun.shadow.mapSize.set(q.shadowMap, q.shadowMap);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null as unknown as THREE.WebGLRenderTarget;
    }
  }

  /** Centres the shadow box on target; stars stay centred on it too. */
  follow(target: THREE.Vector3): void {
    const texel = this.range / this.mapSize;
    const t = new THREE.Vector3(Math.round(target.x / texel) * texel, Math.round(target.y / texel) * texel, Math.round(target.z / texel) * texel);
    this.sun.target.position.copy(t);
    this.sun.position.copy(t).addScaledVector(this.dir, SUN_DISTANCE);
    this.sun.target.updateMatrixWorld();
    this.stars.position.set(target.x, 0, target.z);
  }

  skyColour(): THREE.Color {
    return new THREE.Color(this.a.sky);
  }

  dispose(): void {
    this.scene.remove(this.sun, this.sun.target, this.hemi, this.stars);
    this.stars.geometry.dispose();
    (this.stars.material as THREE.Material).dispose();
    this.sun.shadow.map?.dispose();
  }
}
```

- [ ] **Step 5: Remove the old fields from `src/data/planetTypes.ts`**

Delete these from the `PlanetType` interface and from each of the five entries:
- `sky: number;`
- `fog: [number, number]; // near, far`
- `stars: boolean;`
- `sun: number;`
- `ambient: number;`

Then run `npx tsc --noEmit`. The only errors should be in `src/viewer/view3d.ts`, and Task 7 replaces those uses. To keep this commit compiling, put temporary constants at the top of `View3D.open`, for example `const sky = WORLD_LOOKS[p.meta.typeId].atmosphere.sky;`, and use them in place of the removed fields. Task 7 deletes them.

- [ ] **Step 6: Run the tests and tsc, confirm they pass**

Run: `npx vitest run tests/render && npx tsc --noEmit`
Expected: PASS and no type errors. If `tests/data/data.test.ts` checks the removed fields, delete those expectations.

- [ ] **Step 7: Commit**

```bash
git add src/render/atmosphere.ts src/render/quality.ts src/data/planetTypes.ts src/viewer/view3d.ts tests/render/atmosphere.test.ts tests/render/quality.test.ts tests/data
git commit -m "feat(render): atmosphere presets with following sun shadow, quality settings"
```

---

### Task 7: The 3D view uses the render module

**Files:**
- Modify: `src/viewer/view3d.ts`, `src/viewer/main.ts`, `viewer.html`
- Test: `tests/viewer/view3dParts.test.ts`

**Interfaces:**
- Consumes everything above:
  - `SurfaceSampler(p.volume)`
  - `buildChunkData(p.heights, sampler, typeId, ci, ck, step, CHUNK)`
  - `createWorldUniforms(look)`, `createTerrainMaterial(world, data.slots, typeId)`
  - `scatterRocks`, `rockGeometries`, `buildRockMeshes`, `ROCK_STRIDE`
  - `AtmosphereRig`, `QUALITY`, `loadQuality`, `saveQuality`, `Quality`
  - `WORLD_LOOKS`
- Produces:
  - `View3D.setQuality(q: Quality): void`
  - `rockSite(p: PlanetData, sampler: SurfaceSampler): SiteFn` (exported from `view3d.ts`, for the test)

Changes in `View3D`:

1. **Renderer setup.** Turn shadows on: `r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap`. Use the quality's pixel ratio: `Math.min(q.pixelRatio, devicePixelRatio)`.
2. **Lighting in `open`.** Delete the old hemisphere light, the sun, the fog setup and `skyColour`. Create `this.rig = new AtmosphereRig(this.scene, look.atmosphere, QUALITY[this.quality])`. Keep the underground lamp.
3. **Fields.** Add `world: WorldUniforms`, `sampler: SurfaceSampler`, and `rockGeos: THREE.BufferGeometry[]`.
4. **Chunks.** `Chunk` gains `rocks: THREE.InstancedMesh[]` and `material: THREE.MeshStandardMaterial | null`.
5. **`buildChunk(c, step)`** becomes:

```ts
private buildChunk(c: Chunk, step: number): void {
  const p = this.planet!;
  const typeId = p.meta.typeId;
  const d = buildChunkData(p.heights, this.sampler, typeId, c.ci, c.ck, step, CHUNK);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(d.positions, 3));
  g.setAttribute('aW0', new THREE.BufferAttribute(d.weights0, 4));
  g.setAttribute('aW1', new THREE.BufferAttribute(d.weights1, 4));
  g.setAttribute('aUnder', new THREE.BufferAttribute(d.under, 3));
  g.setIndex(new THREE.BufferAttribute(d.index, 1));
  g.addGroup(0, d.surfaceCount, 0);
  g.addGroup(d.surfaceCount, d.index.length - d.surfaceCount, 1);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  const mat = createTerrainMaterial(this.world, d.slots, typeId);
  this.styleTerrain(mat);
  if (c.mesh) {
    c.mesh.geometry.dispose();
    c.material?.dispose();
    c.mesh.geometry = g;
    c.mesh.material = [mat, this.skirtMat];
  } else {
    c.mesh = new THREE.Mesh(g, [mat, this.skirtMat]);
    c.mesh.castShadow = c.mesh.receiveShadow = true;
    this.scene.add(c.mesh);
  }
  c.material = mat;
  c.step = step;
  this.sampler.clear();
}
```

   `skirtMat` becomes `new THREE.MeshStandardMaterial({ color: <the type's surface[0]>, roughness: 1 })`. Delete the height palette code.
6. **`updateLod`.** After the chunk levels, call `this.updateRocks()`:
   - It finds chunks whose centre is within `QUALITY[this.quality].rockRange + CHUNK * spacing * 0.71` of the camera.
   - Chunks in range without rocks get them, at most 2 per call: `scatterRocks(p.meta.seed, ci * span, ck * span, span, look.rocks, rockSite(p, this.sampler), p.meta.geology.landforms, QUALITY[this.quality].rockMin)`, then `buildRockMeshes`. Each mesh is added to the scene.
   - Chunks out of range lose their rocks: dispose the instance meshes, but not the shared geometries.
   - Rocks are hidden while the ground is see-through.
   - Use the seed field `PlanetMeta` already has. If it is named differently, grep `meta.seed` in `src/planetgen/generate.ts`.
7. **`rockSite(p, sampler)`** returns `(x, z) => ({ material, slope, height })`:
   - `height = p.heights.height(x, z)`
   - `slope` in degrees, from the height difference over ±1 m in x and z (the same as `HeightField`'s gradient, used at line 67)
   - `material` from `sampler.sample(x, height, z, tmp)`
8. **`tick`.** Call `this.rig.follow(cameraGroundPoint)`, the point 40% of the shadow range ahead of the camera along its horizontal view direction, at ground height.
9. **`applyMode`.**
   - Set transparency, opacity, depthWrite and side on every chunk's `material` through `styleTerrain`. It holds the current mode and applies it to new materials too.
   - Hide rocks while see-through.
   - Background when under: unchanged (`type.rock[1] × 0.35`). When not under: `this.rig.skyColour()`.
   - Fog when under: a linear `THREE.Fog(bg, 15, 220)`. When not under: restore the rig's fog, which is `FogExp2` or `null`. Keep both objects and swap `scene.fog`.
   - The lamp and hemisphere intensity under the ground stay as today. Store the rig's normal hemisphere intensity and restore it above ground.
10. **`setQuality(q)`.**
    - Saves the choice and calls `rig.setQuality`.
    - Sets the renderer's pixel ratio.
    - Disposes every chunk's rocks, so `updateRocks` rebuilds them at the new range.
11. **`close()`.** Disposes the rig, the rock geometries, every chunk material and every rock mesh.

In `viewer.html`, put a `<select id="quality">` with the options High and Low in the 3D view's top bar, next to the ghost ground checkbox. Find that checkbox with `id="xray"`. In `main.ts`, set it from `loadQuality()` on start, and on change call `view3d.setQuality(value)`.

- [ ] **Step 1: Write the failing test**

```ts
// tests/viewer/view3dParts.test.ts
import { describe, expect, it } from 'vitest';
import { generatePlanet } from '../../src/planetgen/generate';
import { material } from '../../src/geology/materials';
import { SurfaceSampler } from '../../src/render/surfaceSampler';
import { rockSite } from '../../src/viewer/view3d';

describe('rockSite', async () => {
  const p = generatePlanet(9, 'giant', { grid: { size: 512, spacing: 8 }, depth: 40, generatedAt: '2026-12-04T12:00:00.000Z' });
  await p.volume.loadAll();
  const site = rockSite(p, new SurfaceSampler(p.volume));
  it('reports ground height, slope in degrees and a solid material', () => {
    for (let x = 20; x < 500; x += 61) {
      const s = site(x, 250);
      expect(s.height).toBeCloseTo(p.heights.height(x, 250), 5);
      expect(s.slope).toBeGreaterThanOrEqual(0);
      expect(s.slope).toBeLessThan(90);
      expect(material(s.material).solid).toBe(true);
    }
  });
});
```

- [ ] **Step 2: Run it to confirm it fails**

Run: `npx vitest run tests/viewer/view3dParts.test.ts`
Expected: FAIL, because `rockSite` is not exported. Importing `view3d.ts` in node must not touch the DOM at import time. It does not today, because the class only uses the DOM in methods.

- [ ] **Step 3: Make the View3D changes listed above**

Follow items 1–11. Keep the public API used by `main.ts` the same (`open`, `close`, `setGhost`, `onStatus`), and add `setQuality`.

- [ ] **Step 4: Run every test, tsc and the build**

Run: `npx vitest run && npx tsc --noEmit && npm run build`
Expected: all pass.

- [ ] **Step 5: Quick browser smoke test**

Run `npm run dev`, open `/viewer.html`, pick `storm-1002`, then press "Open in 3D". Check:
- the ground shows materials, rocks appear near the camera, and the sky is ochre;
- the browser console has no errors.

Report what you saw. The controller's Task 8 does the full visual check.

- [ ] **Step 6: Commit**

```bash
git add src/viewer/view3d.ts src/viewer/main.ts viewer.html tests/viewer/view3dParts.test.ts
git commit -m "feat(viewer): 3D view draws ground by material with rocks, sky and shadows"
```

---

### Task 8: Browser check, tuning, performance, docs, push (controller)

The controller runs this task: it needs the browser and the artifact tools. If tuning needs code changes, the controller sends them to one fix subagent with the exact values.

- [ ] **Step 1:** With the dev server running, open each development planet (`moon-1001`, `storm-1002`, `asteroid-1003`, `giant-1004`, `ice-1005`) in the 3D view at High and at Low. Check that there are no console errors. Take screenshots of the overview, close up, and near the ground, using a Playwright script in the scratchpad.
- [ ] **Step 2:** Compare against the approved prototype. If colours, light intensity (Three 0.171 physical units), relief or rock amounts are clearly off, tune the values in `src/render/presets.ts`. The tuning goes through a fix subagent, which commits it.
- [ ] **Step 3:** Measure frame time while flying over the storm world at Low, using `requestAnimationFrame` deltas over 10 s in the Playwright run. Add a "Measured" line under section 8 of `docs/design/look.md` with the browser and the GPU path. Headless SwiftShader gives a pessimistic number; say so.
- [ ] **Step 4:** In `README.md`, describe the new look in the viewer's 3D view section, and mention the quality switch.
- [ ] **Step 5:** Publish the screenshots as an artifact and show the link to the user.
- [ ] **Step 6:** Run `npx vitest run && npx tsc --noEmit && npm run build`, then `git push origin main`.
