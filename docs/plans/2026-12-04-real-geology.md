# Real Geology Implementation Plan

**Goal:** Curved, segmented faults and dikes; ore from real deposit systems with engines, pathways, traps and halos; real commodities plus six exotics in a per-planet palette; halos that colour the rock and the ground; and a viewer that names each system and what its signs mean.

**Architecture:** Faults become flat lists of en echelon segments, each a curved surface slipping inside a tip-line ellipse; each column precomputes its segments' distance terms once. Plutons get magma suites from the planet parameters; dikes become pinch-and-swell sheets that follow faults or radiate from plutons. Ore moves out of `evalCell` into deposit system modules (like landform modules) that are planned at geology time, stored in the metadata, indexed per column and applied per cell in geological age order. The ore byte becomes a 4-bit commodity slot and a 4-bit grade, with the planet's commodity palette in the metadata. Halos are new materials with looks and a per-material regolith tint. A pure `hints` module explains systems, zones, host rocks and pathfinders to the viewer.

**Tech Stack:** TypeScript, Three.js 0.171, Vite, Vitest.

**Spec:** docs/design/real-geology.md

## Global Constraints

- No attribution or tool lines anywhere: commits, files, docs.
- No folders named after tools.
- Plans go in `docs/plans/`, specs in `docs/design/`.
- Visual results are shown to the user as artifacts. The controller does that, not the tasks.
- Render and shader changes are checked on the real GPU path by the controller (Task 10).
- Deterministic from the seed: no `Math.random`, no iteration over unordered keys that changes output, no `Infinity` in metadata (JSON turns it into `null`).
- Layering: `src/render/` must not import from `src/viewer/`; `src/geology/`, `src/landforms/` and `src/planetgen/` must not import from `src/render/` or `src/viewer/`.
- `GENERATOR_VERSION` goes from 5 to 6 and `FORMAT_VERSION` from 3 to 4 (Task 1). Older blobs are refused with the existing "generate again" message.
- Generation time per planet at most 1.5 times project 2's measured times in docs/design/surface-detail.md section 10. If none are recorded: moon-1001 18.9 s, storm-1002 57.8 s, asteroid-1003 18 s, giant-1004 65.3 s, ice-1005 74.3 s.
- Commits: plain conventional messages on `main`. Do not push until Task 10.
- Every task ends with `npx vitest run && npx tsc --noEmit` passing.

## This plan assumes project 2 is finished

Project 2 (docs/plans/2026-12-04-surface-detail.md) must be merged first. This plan uses, unchanged:

| Interface | File |
|---|---|
| `GENERATOR_VERSION = 5` (this plan sets 6) | `src/planetgen/generate.ts` |
| `TALUS = 33`; new materials here start at 34 | `src/geology/materials.ts` |
| `RUBBLE_LAYER = -5` | `src/geology/codes.ts` |
| `ColumnContext.talus`, `ColumnContext.rubbleBottom`, `prepareColumn(g, heights, x, z, c, talus = 0)`, `fillColumn(g, heights, ci, ck, c, info, out, talus = null)` | `src/geology/column.ts` |
| `buildTiles(g, heights, areas, from, to, onTile?, talus = null)`, `buildVolume(g, heights, areas, onTile?, talus = null)` | `src/geology/volume.ts` |
| `PlanetParts.talus` | `src/planetgen/generate.ts` |
| Crater records `data = [radius, rim, age]` | `src/landforms/impact.ts` |
| The talus band and breccia lens blocks in `evalCell` (`built` set for talus; `layer === RUBBLE_LAYER` for the lens) | `src/geology/column.ts` |
| `SurfaceSampler` treats `TALUS` like `REGOLITH` for the under colour | `src/render/surfaceSampler.ts` |
| `RockStyle.scree`, `rimStrength`, `densityAt` | `src/render/presets.ts`, `src/render/rocks.ts` |
| Measured generation times | `docs/design/surface-detail.md` section 10 |

If any of these differ when this plan starts, stop and report before changing anything.

## File map

| File | Responsibility |
|---|---|
| Rewrite `src/data/resources.ts` | The 28 commodities: value class, colour, exotic flag, real grade scale |
| Modify `src/data/planetTypes.ts` | Remove the per-type `resources` list |
| Modify `src/geology/materials.ts` | Ore byte (slot and grade); 18 new materials; renames; `ALTERATION` |
| Modify `src/geology/codes.ts` | `COVER`, `SPIRE_DEPOSIT`; `ORE_SOURCE` removed (Task 5) |
| Modify `src/geology/model.ts` | Commodity palette, fault segments, deposits; `oreLayer` removed |
| Rewrite `src/geology/structure.ts` | Curved segmented faults, per-column fault terms |
| Rewrite `src/geology/intrusions.ts` | Suites, layered plutons, curved pinch-and-swell dikes, per-column dike terms |
| Modify `src/geology/column.ts` | Uses the column fault and dike terms; deposit index and cell hooks; old ore code removed |
| Modify `src/geology/volume.ts` | Stats per commodity slot |
| Create `src/geology/systems/types.ts`, `helpers.ts`, `index.ts` | Deposit system framework, planning, palette |
| Create `src/geology/systems/strata.ts` | KREEP, banded iron formation, evaporite, redox front, laterite, placer, lunar regolith |
| Create `src/geology/systems/magmatic.ts` | Porphyry, skarn, tin-tungsten granite, Ni-Cu-PGE |
| Create `src/geology/systems/veins.ts` | Vein geometry, orogenic gold, epithermal Au-Ag |
| Create `src/geology/systems/bodies.ts` | Impact melt sheet, kimberlite pipes |
| Create `src/geology/systems/icy.ts`, `metal.ts` | Ice moon systems; asteroid metal body |
| Create `src/geology/hints.ts` | Host-rock meanings, system and zone stories, directions, pathfinders |
| Modify `src/landforms/tectonic.ts`, `src/landforms/anchors.ts`, `src/landforms/anchored.ts`, `src/landforms/volcanic.ts` | Segment fault cliffs; exotic anchors for spires; deposit fields |
| Modify `src/blob/codec.ts`, `src/planetgen/generate.ts` | Versions |
| Modify `src/render/presets.ts`, `src/render/chunkGeometry.ts`, `src/render/terrainShader.ts` | New looks, regolith tint per material |
| Modify `src/viewer/model.ts`, `geoRender.ts`, `table.ts`, `main.ts`, `mapView.ts`, `view3d.ts`, `landformMap.ts`, `viewer.html` | Palette, alteration map layer, system names and hints |
| Modify `scripts/gen.ts` | Systems and commodity report |
| Tests | New: `tests/geology/systems.test.ts`, `tests/geology/magmatic.test.ts`, `tests/geology/veins.test.ts`, `tests/geology/worlds.test.ts`, `tests/geology/hints.test.ts`. Changed: `data`, `materials`, `structure`, `intrusions`, `column`, `ice`, `volume`, `tectonic`, `anchored`, `presets`, `chunkGeometry`, `geoRender`, `model`, `planetBlob`, `generate` |

---

### Task 1: Commodities, the ore byte and the palette

**Files:**
- Rewrite: `src/data/resources.ts`
- Modify: `src/data/planetTypes.ts`, `src/geology/materials.ts`, `src/geology/model.ts`, `src/geology/column.ts`, `src/geology/volume.ts`, `src/landforms/anchors.ts`, `src/landforms/anchored.ts`, `src/blob/codec.ts`, `src/planetgen/generate.ts`, `src/viewer/model.ts`, `src/viewer/geoRender.ts`, `src/viewer/table.ts`, `src/viewer/main.ts`, `src/viewer/view3d.ts`, `scripts/gen.ts`
- Modify tests: `tests/data/data.test.ts`, `tests/geology/materials.test.ts`, `tests/geology/ice.test.ts`, `tests/geology/volume.test.ts`, `tests/geology/column.test.ts`, `tests/landforms/anchored.test.ts`, `tests/viewer/geoRender.test.ts`, `tests/viewer/model.test.ts`, `tests/blob/planetBlob.test.ts`, `tests/planetgen/generate.test.ts`

**Interfaces:**
- Consumes: nothing new.
- Produces:
  - `type CommodityId`, `interface ResourceDef { id; name; symbol; tier: Tier; color; value; exotic: boolean; grade: [number, number, string] }`, `COMMODITY_LIST`, `COMMODITY_IDS`, `RESOURCES`, `resource(id)`, `realGrade(def, grade): string` from `src/data/resources.ts`
  - `ORE_SLOTS = 15`, `packOre(slot, grade)`, `oreSlot(byte)`, `oreGrade(byte)` from `src/geology/materials.ts` (`OreTier` and `oreTier` removed)
  - `GeologyMeta.commodities: CommodityId[]`; `paletteOf(ids)`, `slotOf(g, id)` and, until Task 5, `LEGACY_ORE` from `src/geology/model.ts`
  - `VolumeStats.oreTonnes: number[]` and `nearby: Record<string, number[]>`, indexed by slot − 1
  - `type OrePalette = readonly ResourceDef[]` in `src/viewer/geoRender.ts` (replaces `OreColors`); `commoditiesOf(p)`, `tierTonnes(palette, tonnes)` in `src/viewer/model.ts`
  - Crystal spire records `data = [material, depth, slot]`; `AnchorPoint.ore?: number`
  - `FORMAT_VERSION = 4`, `GENERATOR_VERSION = 6`

- [ ] **Step 1: Write the failing tests**

Replace the resource tests in `tests/data/data.test.ts` (the block that checks `t.resources`) with:

```ts
import { COMMODITY_IDS, COMMODITY_LIST, RESOURCES, realGrade, resource } from '../../src/data/resources';

describe('commodities', () => {
  it('lists 28 commodities, six of them exotic, with the old exotic names', () => {
    expect(COMMODITY_LIST.length).toBe(28);
    expect(COMMODITY_LIST.filter((d) => d.exotic).map((d) => d.id).sort()).toEqual(
      ['corediamond', 'frostopal', 'ionsalt', 'moonglass', 'stormpearl', 'voidcrystal'],
    );
    expect(new Set(COMMODITY_IDS).size).toBe(28);
    for (const d of COMMODITY_LIST) {
      expect(RESOURCES[d.id]).toBe(d);
      expect(d.value).toBe([4, 12, 60][d.tier]);
      expect(d.grade[0]).toBeLessThan(d.grade[1]);
    }
    expect(() => resource('silicon')).toThrow();
  });
  it('shows grades on a log scale between the two ends', () => {
    const cu = resource('copper');
    expect(realGrade(cu, 1)).toBe('0.10% Cu');
    expect(realGrade(cu, 15)).toBe('5.0% Cu');
    expect(realGrade(resource('gold'), 8)).toBe('3.0 g/t Au');
  });
});
```

Delete the `planet type resources` expectations from `tests/data/data.test.ts` and `tests/geology/ice.test.ts` (`PLANET_TYPES.ice.resources`). In `tests/geology/ice.test.ts`, replace the old resources test with:

```ts
  it('has a palette of real commodities in table order', () => {
    expect(planet.meta.geology.commodities).toEqual(['water', 'methane', 'frostopal']);
  });
```

and change `oreTonnes[0]`/`[1]` expectations to index the palette (`water` is slot 1, `methane` slot 2).

Append to `tests/geology/materials.test.ts`:

```ts
import { ORE_SLOTS, oreGrade, oreSlot, packOre } from '../../src/geology/materials';

describe('ore byte', () => {
  it('packs a commodity slot and a grade and unpacks them again', () => {
    expect(ORE_SLOTS).toBe(15);
    expect(packOre(0, 9)).toBe(0);
    for (let s = 1; s <= 15; s++)
      for (let g = 1; g <= 15; g++) {
        const b = packOre(s, g);
        expect(oreSlot(b)).toBe(s);
        expect(oreGrade(b)).toBe(g);
      }
    expect(oreGrade(packOre(3, 40))).toBe(15);
    expect(oreGrade(packOre(3, 0.2))).toBe(1);
  });
});
```

In `tests/blob/planetBlob.test.ts`, add a test that a blob whose header says version 3 is refused with a message containing `Generate the planet again`. In `tests/planetgen/generate.test.ts`, change the version expectation to 6.

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/data tests/geology/materials.test.ts`
Expected: FAIL (`COMMODITY_LIST`, `oreSlot` do not exist).

- [ ] **Step 3: The commodity table**

Replace `src/data/resources.ts` with:

```ts
export type Tier = 0 | 1 | 2;

export type CommodityId =
  | 'iron' | 'aluminium' | 'potash' | 'sulfur' | 'water' | 'salts'
  | 'copper' | 'molybdenum' | 'nickel' | 'chromium' | 'tin' | 'tungsten' | 'lithium' | 'uranium' | 'ree' | 'titanium'
  | 'silver' | 'methane' | 'ammonia'
  | 'gold' | 'pgm' | 'helium3'
  | 'moonglass' | 'stormpearl' | 'ionsalt' | 'voidcrystal' | 'corediamond' | 'frostopal';

export interface ResourceDef {
  id: CommodityId;
  name: string;
  /** Short label for tables: "Cu", "PGE". */
  symbol: string;
  /** Value class: 0 common, 1 uncommon, 2 rare. */
  tier: Tier;
  color: number;
  value: number;
  /** Game-flavour resource with a real geological home (real-geology.md, section 7.2). */
  exotic: boolean;
  /** What grade 1 and grade 15 mean in real units, and the unit; grades between are on a log scale. */
  grade: [number, number, string];
}

const VALUE = [4, 12, 60] as const;
const def = (id: CommodityId, name: string, symbol: string, tier: Tier, color: number, grade: [number, number, string], exotic = false): ResourceDef =>
  ({ id, name, symbol, tier, color, value: VALUE[tier], exotic, grade });

/** Every commodity in table order. A planet's palette keeps this order (real-geology.md, section 8). */
export const COMMODITY_LIST: readonly ResourceDef[] = [
  def('iron', 'Iron', 'Fe', 0, 0xc0704a, [20, 65, '% Fe']),
  def('aluminium', 'Aluminium (bauxite)', 'Al', 0, 0xe6b9a0, [25, 60, '% Al₂O₃']),
  def('potash', 'Potash', 'K', 0, 0xf08a5a, [8, 35, '% K₂O']),
  def('sulfur', 'Sulfur', 'S', 0, 0xffe04a, [5, 60, '% S']),
  def('water', 'Water', 'H₂O', 0, 0x9fe8ff, [2, 100, '% H₂O']),
  def('salts', 'Sea salts', 'NaCl', 0, 0xf4efe6, [10, 80, '% salts']),
  def('copper', 'Copper', 'Cu', 1, 0xe08a4a, [0.1, 5, '% Cu']),
  def('molybdenum', 'Molybdenum', 'Mo', 1, 0x8fa3b8, [0.005, 0.5, '% Mo']),
  def('nickel', 'Nickel', 'Ni', 1, 0xb8c0b0, [0.3, 5, '% Ni']),
  def('chromium', 'Chromium', 'Cr', 1, 0x6b8f6b, [10, 50, '% Cr₂O₃']),
  def('tin', 'Tin', 'Sn', 1, 0xd8d8e0, [0.1, 2, '% Sn']),
  def('tungsten', 'Tungsten', 'W', 1, 0x9a9070, [0.1, 2, '% WO₃']),
  def('lithium', 'Lithium', 'Li', 1, 0xf0a0d0, [0.5, 3, '% Li₂O']),
  def('uranium', 'Uranium', 'U', 1, 0xb8ff60, [0.02, 1, '% U₃O₈']),
  def('ree', 'Rare earths', 'REE', 1, 0xd070ff, [0.5, 10, '% REO']),
  def('titanium', 'Titanium', 'Ti', 1, 0x7f8fa8, [2, 15, '% TiO₂']),
  def('silver', 'Silver', 'Ag', 1, 0xe8eef2, [30, 1000, 'g/t Ag']),
  def('methane', 'Methane', 'CH₄', 1, 0x7fd0c8, [1, 15, '% CH₄']),
  def('ammonia', 'Ammonia', 'NH₃', 1, 0x9ec8ff, [1, 30, '% NH₃']),
  def('gold', 'Gold', 'Au', 2, 0xffd24a, [0.3, 30, 'g/t Au']),
  def('pgm', 'Platinum metals', 'PGE', 2, 0xe0e4ff, [0.5, 20, 'g/t PGE']),
  def('helium3', 'Helium-3', 'He-3', 2, 0xffb0ff, [1, 20, 'ppb He-3']),
  def('moonglass', 'Moon glass', 'glass', 2, 0xf4f8ff, [5, 60, '% glass'], true),
  def('stormpearl', 'Storm pearl', 'pearl', 2, 0xd6c0ff, [1, 20, '% concretions'], true),
  def('ionsalt', 'Ion salt', 'ClO₄', 1, 0xff8af0, [0.5, 10, '% perchlorate'], true),
  def('voidcrystal', 'Void crystal', 'crystal', 2, 0x9a6cff, [1, 25, '% crystals'], true),
  def('corediamond', 'Core diamond', 'C', 2, 0xffffff, [0.05, 2, 'ct/t'], true),
  def('frostopal', 'Frost opal', 'opal', 2, 0xb8f4ff, [2, 40, '% opal'], true),
];

export const RESOURCES: Record<string, ResourceDef> = Object.fromEntries(COMMODITY_LIST.map((d) => [d.id, d]));
export const COMMODITY_IDS: readonly CommodityId[] = COMMODITY_LIST.map((d) => d.id);

export function resource(id: string): ResourceDef {
  const d = RESOURCES[id];
  if (!d) throw new Error(`Unknown resource: ${id}`);
  return d;
}

/** Approximate real grade for game grade g (1 to 15): lo · (hi / lo)^((g − 1) / 14), since real grades are lognormal. */
export function realGrade(d: ResourceDef, g: number): string {
  const [lo, hi, unit] = d.grade;
  const v = lo * (hi / lo) ** ((Math.max(1, Math.min(15, Math.round(g))) - 1) / 14);
  const s = v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v >= 0.1 ? v.toFixed(2) : v.toFixed(3);
  return unit.startsWith('%') ? `${s}${unit}` : `${s} ${unit}`;
}
```

- [ ] **Step 4: The ore byte**

In `src/geology/materials.ts`, replace everything from `export type OreTier` to the end with:

```ts
/** Commodity slots a planet's palette can hold: what 4 bits allow. */
export const ORE_SLOTS = 15;

/** Ore byte: top 4 bits the planet's commodity slot (1 to 15, 0 none), low 4 bits the grade, 1 to 15. */
export function packOre(slot: number, grade: number): number {
  if (slot <= 0) return 0;
  return (Math.min(ORE_SLOTS, slot) << 4) | Math.max(1, Math.min(15, Math.round(grade)));
}
export const oreSlot = (b: number) => b >> 4;
export const oreGrade = (b: number) => b & 15;
```

- [ ] **Step 5: The palette, with the old resources until the systems arrive**

In `src/geology/model.ts`, import `COMMODITY_IDS, type CommodityId` from `../data/resources`, add to `GeologyMeta` after `oreLayer`:

```ts
  /** The planet's commodities in table order; the ore byte's slot s means commodities[s − 1]. */
  commodities: CommodityId[];
```

and add:

```ts
/** A palette from a set of commodities, in table order. */
export function paletteOf(ids: Iterable<CommodityId>): CommodityId[] {
  const s = new Set(ids);
  return COMMODITY_IDS.filter((id) => s.has(id));
}

/** The ore byte slot of a commodity on this planet, 0 when it is not in the palette. */
export const slotOf = (g: Pick<GeologyMeta, 'commodities'>, id: CommodityId) => g.commodities.indexOf(id) + 1;

/** Until the deposit systems replace them (Task 5): each type's old common, uncommon and rare ore as real commodities. */
export const LEGACY_ORE: Record<PlanetTypeId, [CommodityId, CommodityId, CommodityId]> = {
  moon: ['iron', 'titanium', 'moonglass'],
  storm: ['copper', 'ionsalt', 'stormpearl'],
  asteroid: ['nickel', 'water', 'voidcrystal'],
  giant: ['sulfur', 'copper', 'corediamond'],
  ice: ['water', 'methane', 'frostopal'],
};
```

In `buildGeology`'s returned object add `commodities: paletteOf(LEGACY_ORE[type.id]),`.

In `src/geology/column.ts`, add to `ColumnContext` (temporary, removed in Task 5):

```ts
  /** Until Task 5: the palette slots of the type's old common, uncommon and rare ore. */
  legacy: number[];
```

set it in `newColumn`: `legacy: LEGACY_ORE[g.typeId].map((id) => slotOf(g, id)),` (import both from `./model`), and in `evalCell` replace every `packOre(t, …)` with `packOre(c.legacy[t - 1], …)` (`packOre(1, …)` becomes `packOre(c.legacy[0], …)`, and so on).

Remove `resources` (field and every value) from `src/data/planetTypes.ts`.

- [ ] **Step 6: Stats per slot**

In `src/geology/volume.ts`: remove `TierTonnes` and `oreTier`; import `oreSlot`. Change `VolumeStats.oreTonnes` to `number[]` and `nearby` to `Record<string, number[]>`, documented "tonnes per commodity slot − 1". In `buildTiles`, size the arrays `g.commodities.length` (`new Array(n).fill(0)`) and use `const i = oreSlot(o) - 1;` in place of the tier. In `finishStats`, sum over `parts[0]?.oreTonnes.length ?? 0` entries instead of three.

- [ ] **Step 7: Anchors and spires use exotic ore**

In `src/landforms/anchors.ts`: add `ore?: number` to `AnchorPoint` ("the ore byte found, for exotic ore anchors"), document `rareOre` as "Exotic ore in bedrock near the surface". Before the loops: `const exotic = new Set(g.commodities.flatMap((id, i) => (resource(id).exotic ? [i + 1] : [])));`. Replace the rare-ore test with:

```ts
        if (!ore && info.ore && exotic.has(oreSlot(info.ore)) && info.host !== REGOLITH && info.layer !== BUILT_LAYER) {
          out.rareOre.push({ x, z, depth: d, material: info.host, ore: info.ore });
          ore = true;
        }
```

In `src/landforms/anchored.ts`: spire records become `[p.material, p.depth, oreSlot(p.ore ?? 0)]` and the cell hook writes `out.ore = packOre(l.data[2] ?? 0, 12);`. Update the spire doc comment: "Crystal spires over exotic ore near the surface, made of the ore's host rock and full of that exotic." In `tests/landforms/anchored.test.ts`, give the hand-made anchor points `ore: packOre(3, 9)` and expect the spire cell's `oreSlot` to be 3.

- [ ] **Step 8: Versions**

`src/blob/codec.ts`: `export const FORMAT_VERSION = 4;` with the comment "Bump when the byte layout or the meaning of a cell byte changes." `src/planetgen/generate.ts`: `export const GENERATOR_VERSION = 6;`.

- [ ] **Step 9: The viewer reads the palette**

In `src/viewer/geoRender.ts`: replace `OreColors` with

```ts
/** The planet's commodities by slot − 1. */
export type OrePalette = readonly ResourceDef[];
```

and pass `palette: OrePalette` wherever `colors` or `names` went. `cellColor` uses `const slot = oreSlot(ore)` and `palette[slot - 1].color`. `oreOverview` ranks by `palette[slot − 1].tier * 16 + grade` and uses `ALPHA = [170, 220, 255]` by tier. `columnLog(vol, heights, x, z, palette)` groups runs by slot and writes `` `${palette[slot - 1].name} up to grade ${grade}` ``. `OreCell.tier` becomes `slot`. `describeCell(g, vol, heights, palette, x, y, z)` writes `` `${def.name} · grade ${g} (about ${realGrade(def, g)})` ``.

In `src/viewer/model.ts`: replace `resourcesOf` and `oreColors` with

```ts
/** The planet's commodities, by ore byte slot − 1. */
export function commoditiesOf(p: PlanetData): ResourceDef[] {
  return p.meta.geology.commodities.map((id) => resource(id));
}

/** Tonnes per value class [common, uncommon, rare] from tonnes per slot. */
export function tierTonnes(palette: readonly ResourceDef[], tonnes: readonly number[]): [number, number, number] {
  const out: [number, number, number] = [0, 0, 0];
  palette.forEach((d, i) => (out[d.tier] += tonnes[i] ?? 0));
  return out;
}
```

`TIER_NAMES` stays and now names value classes. In `src/viewer/table.ts`, the landing-area columns use `tierTonnes(palette, near[a.id])` (rare, uncommon, common as before), and the resources tab has one row per commodity: name with colour dot, `TIER_NAMES[d.tier]`, total tonnes, best landing area by that slot. In `src/viewer/main.ts`, the inspector's resource list shows every commodity sorted by tier (rare first) then table order, and `palette(p) = commoditiesOf(p)` replaces `names(p)` and `oreColors(p)`. In `src/viewer/view3d.ts`, `open(p, cx, cz, ghost, ore, palette)` colours each cube `palette[o.slot - 1].color` and the hover card names `palette[o.slot - 1].name`.

In `scripts/gen.ts`, print the ore line as each commodity with tonnes, rare first, for example `ore: 12.4 kt gold (rare), 1.2 Mt copper, …`, and the landing-area line with `tierTonnes`.

Update `tests/viewer/geoRender.test.ts` and `tests/viewer/model.test.ts` to pass `commoditiesOf(p)` where they passed names or colours, and `tests/geology/volume.test.ts` and `tests/geology/column.test.ts` to use `oreSlot` and per-slot arrays (`s.oreTonnes.length === g.commodities.length`; the tier rules in `column.test.ts` map tier t to `c.legacy[t − 1]`).

- [ ] **Step 10: Run the tests, the whole suite, tsc and the build**

Run: `npx vitest run && npx tsc --noEmit && npm run build`
Expected: all pass.

- [ ] **Step 11: Commit**

```bash
git add -A src scripts tests
git commit -m "feat(geology): real commodities with a per-planet palette in the ore byte"
```

---

### Task 2: New rocks, halo looks and the alteration map

**Files:**
- Modify: `src/geology/materials.ts`, `src/render/presets.ts`, `src/render/chunkGeometry.ts`, `src/render/terrainShader.ts`, `src/viewer/view3d.ts`, `src/viewer/geoRender.ts`, `src/viewer/mapView.ts`, `src/viewer/main.ts`, `viewer.html`
- Modify tests: `tests/geology/materials.test.ts`, `tests/render/presets.test.ts`, `tests/render/chunkGeometry.test.ts`, `tests/viewer/geoRender.test.ts`

**Interfaces:**
- Consumes: `TALUS = 33` (project 2).
- Produces:
  - Material codes `POTASSIC = 34, PHYLLIC = 35, PROPYLITIC = 36, GOSSAN = 37, SKARN = 38, GABBRO = 39, PERIDOTITE = 40, DOLERITE = 41, LEUCOGRANITE = 42, BIF = 43, POTASH = 44, LATERITE = 45, IMPACT_MELT = 46, KIMBERLITE = 47, VEIN_QUARTZ = 48, CRYO_ICE = 49, STAINED_ICE = 50, PALLASITE = 51`
  - `ALTERATION: ReadonlySet<number>` = {34, 35, 36, 37, 38, 45, 50}
  - `MaterialLook.stain: number` (regolith tint over this rock, 0 to 1)
  - `ChunkData.under` holds four floats per vertex: linear RGB and stain
  - `alterationMap(vol): Raster` in `src/viewer/geoRender.ts`; map layer key `alteration`

- [ ] **Step 1: Write the failing tests**

Append to `tests/geology/materials.test.ts`:

```ts
import {
  ALTERATION, BIF, CRYO_ICE, GOSSAN, INTRUSION, KIMBERLITE, LATERITE, METHANE_ICE, PALLASITE, PHYLLIC, POTASH, POTASSIC,
  PROPYLITIC, SKARN, STAINED_ICE, TALUS, material,
} from '../../src/geology/materials';

describe('real geology materials', () => {
  it('adds eighteen rocks after talus, with the hardness the spec gives', () => {
    for (let id = TALUS + 1; id <= PALLASITE; id++) expect(material(id).solid).toBe(true);
    expect(PALLASITE).toBe(51);
    expect(material(POTASSIC).hardness).toBe(4);
    expect(material(PHYLLIC).hardness).toBe(3);
    expect(material(GOSSAN)).toMatchObject({ hardness: 2, porous: true });
    expect(material(POTASH)).toMatchObject({ hardness: 1, soluble: true, cap: true });
    expect(material(PALLASITE).hardness).toBe(5);
    expect(material(CRYO_ICE).hardness).toBe(1);
  });
  it('renames intrusion rock and methane ice', () => {
    expect(material(INTRUSION).name).toBe('Granodiorite porphyry');
    expect(material(METHANE_ICE).name).toBe('Methane clathrate');
  });
  it('groups the halo rocks', () => {
    expect([...ALTERATION].sort((a, b) => a - b)).toEqual([POTASSIC, PHYLLIC, PROPYLITIC, GOSSAN, SKARN, LATERITE, STAINED_ICE]);
    expect(ALTERATION.has(BIF)).toBe(false);
    expect(ALTERATION.has(KIMBERLITE)).toBe(false);
  });
});
```

Append to `tests/render/presets.test.ts` (inside `describe('material looks', …)`):

```ts
  it('tints regolith strongly over halos and lightly over plain rock', () => {
    for (const id of ALTERATION) expect(MATERIAL_LOOKS[id].stain).toBeGreaterThanOrEqual(0.4);
    expect(MATERIAL_LOOKS[GRANITE].stain).toBeCloseTo(0.18, 6);
    expect(MATERIAL_LOOKS[BIF].pattern).toBe(PATTERN.layered);
    expect(MATERIAL_LOOKS[POTASH].pattern).toBe(PATTERN.polygons);
    expect(MATERIAL_LOOKS[STAINED_ICE].pattern).toBe(PATTERN.ice);
  });
```

In `tests/render/chunkGeometry.test.ts`, change `expect(d.under.length).toBe(verts * 3)` to `verts * 4`, and add: the fourth float of a vertex whose under material is `SANDSTONE` equals `MATERIAL_LOOKS[SANDSTONE].stain`.

Append to `tests/viewer/geoRender.test.ts`: `alterationMap` on a hand-made `VolumeReader` (reuse the file's existing fake-volume helper) paints a column whose first rock below regolith is `PHYLLIC` with its colour and alpha 255, and a granite column transparent.

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/geology/materials.test.ts tests/render tests/viewer/geoRender.test.ts`
Expected: FAIL.

- [ ] **Step 3: Materials**

In `src/geology/materials.ts`, extend the code line after `TALUS = 33`:

```ts
export const POTASSIC = 34, PHYLLIC = 35, PROPYLITIC = 36, GOSSAN = 37, SKARN = 38, GABBRO = 39, PERIDOTITE = 40, DOLERITE = 41;
export const LEUCOGRANITE = 42, BIF = 43, POTASH = 44, LATERITE = 45, IMPACT_MELT = 46, KIMBERLITE = 47, VEIN_QUARTZ = 48;
export const CRYO_ICE = 49, STAINED_ICE = 50, PALLASITE = 51;
```

Change the intrusion line to `def(INTRUSION, 'intrusion', 'Granodiorite porphyry', 0xb2475d, 4),` and the methane line to `def(METHANE_ICE, 'methaneice', 'Methane clathrate', 0x8ec5d6, 1, { porous: true }),`. Add after the talus line:

```ts
    def(POTASSIC, 'potassic', 'Potassic rock', 0xc98a78, 4),
    def(PHYLLIC, 'phyllic', 'Bleached rock', 0xe4dcc4, 3),
    def(PROPYLITIC, 'propylitic', 'Green altered rock', 0x6f8a5e, 3),
    def(GOSSAN, 'gossan', 'Gossan', 0xa5532a, 2, { porous: true }),
    def(SKARN, 'skarn', 'Skarn', 0x7a4a3a, 4),
    def(GABBRO, 'gabbro', 'Gabbro', 0x3f4a44, 4),
    def(PERIDOTITE, 'peridotite', 'Peridotite', 0x5d6b3a, 4),
    def(DOLERITE, 'dolerite', 'Dolerite', 0x33373d, 4),
    def(LEUCOGRANITE, 'leucogranite', 'Leucogranite', 0xd9cfc6, 4),
    def(BIF, 'bif', 'Banded iron formation', 0x8a3b32, 4),
    def(POTASH, 'potash', 'Potash salt', 0xd98a6a, 1, { soluble: true, cap: true }),
    def(LATERITE, 'laterite', 'Laterite', 0xb4552e, 2, { porous: true }),
    def(IMPACT_MELT, 'impactmelt', 'Impact melt rock', 0x4a4644, 3),
    def(KIMBERLITE, 'kimberlite', 'Kimberlite', 0x4f6470, 2),
    def(VEIN_QUARTZ, 'veinquartz', 'Vein quartz', 0xf2f0ea, 4),
    def(CRYO_ICE, 'cryoice', 'Ammonia ice', 0xa9d8d0, 1),
    def(STAINED_ICE, 'stainedice', 'Salt-stained ice', 0xb08a6a, 1),
    def(PALLASITE, 'pallasite', 'Pallasite', 0x8c8a4a, 5),
```

and after the table:

```ts
/** Rocks made by alteration around ore systems: the halos (real-geology.md, section 9). */
export const ALTERATION: ReadonlySet<number> = new Set([POTASSIC, PHYLLIC, PROPYLITIC, GOSSAN, SKARN, LATERITE, STAINED_ICE]);
```

- [ ] **Step 4: Looks and regolith tint**

In `src/render/presets.ts`, import the new codes and `ALTERATION`; add to `PATTERN_OF`:

```ts
  [POTASSIC]: PATTERN.gravel, [PHYLLIC]: PATTERN.gravel, [PROPYLITIC]: PATTERN.gravel, [GOSSAN]: PATTERN.gravel,
  [SKARN]: PATTERN.gravel, [GABBRO]: PATTERN.gravel, [PERIDOTITE]: PATTERN.gravel, [DOLERITE]: PATTERN.gravel,
  [LEUCOGRANITE]: PATTERN.gravel, [BIF]: PATTERN.layered, [POTASH]: PATTERN.polygons, [LATERITE]: PATTERN.gravel,
  [IMPACT_MELT]: PATTERN.gravel, [KIMBERLITE]: PATTERN.gravel, [VEIN_QUARTZ]: PATTERN.gravel, [CRYO_ICE]: PATTERN.ice,
  [STAINED_ICE]: PATTERN.ice, [PALLASITE]: PATTERN.gravel,
```

Add to `MaterialLook`:

```ts
  /** How strongly regolith or talus over this rock takes its colour, 0 to 1. */
  stain: number;
```

and before `MATERIAL_LOOKS`:

```ts
/** Regolith tint over each rock: 18% by default, stronger over halos, as alteration shows through thin soil. */
const STAIN: Record<number, number> = {
  [POTASSIC]: 0.4, [PHYLLIC]: 0.4, [PROPYLITIC]: 0.4, [SKARN]: 0.4, [STAINED_ICE]: 0.4,
  [GOSSAN]: 0.45, [LATERITE]: 0.45, [BIF]: 0.3, [VEIN_QUARTZ]: 0.3, [KIMBERLITE]: 0.25, [PALLASITE]: 0.25,
};
```

Build looks with `stain: STAIN[m.id] ?? 0.18`.

In `src/render/chunkGeometry.ts`: `under` gets four floats per vertex. The cache holds `[r, g, b, stain]` from `rgb(m)` and `lookOf(m, typeId).stain`, and the loop writes `under.set(u, v * 4)`. Update the `under` doc: "Linear RGB of the rock under regolith, then how strongly it tints the regolith, per vertex."

In `src/render/terrainShader.ts`: `attribute vec3 aUnder;` becomes `attribute vec4 aUnder;`, both `varying vec3 vUnder;` become `varying vec4 vUnder;`, and the gravel line `col = mix(col, vUnder, 0.18);` becomes `col = mix(col, vUnder.rgb, vUnder.a);`. Bump `customProgramCacheKey` in `src/render/terrainMaterial.ts` from `'terrain-look-1'` to `'terrain-look-2'`.

In `src/viewer/view3d.ts`, both `aUnder` attributes use item size 4 (the warm-up geometry gets `new Float32Array(12)`).

- [ ] **Step 5: The alteration map layer**

In `src/viewer/geoRender.ts` add:

```ts
/** One pixel per column: the first rock below regolith and talus where it is a halo rock, transparent elsewhere. */
export function alterationMap(vol: VolumeReader): Raster {
  const { nx, nz, ny } = vol.grid;
  const r = raster(nx, nz);
  const col = new Uint8Array(ny * 3);
  for (let ck = 0; ck < nz; ck++)
    for (let ci = 0; ci < nx; ci++) {
      if (!vol.column(ci, ck, col)) continue;
      for (let j = 0; j < ny; j++) {
        const m = col[j * 3];
        if (m === REGOLITH || m === TALUS || !material(m).solid) continue;
        if (ALTERATION.has(m)) put(r, ci, ck, material(m).color);
        break;
      }
    }
  return r;
}
```

In `src/viewer/mapView.ts`: `MapLayers.alteration: boolean` (default false), `setOverlays` takes `alteration` too, and the draw step paints it like the geology layer (after geology, before ore). In `viewer.html`, add `<label><input type="checkbox" id="layer-alteration"> Alteration halos</label>` after the bedrock geology line. In `src/viewer/main.ts`, pass `alteration: rasterCanvas(alterationMap(p.volume))` to `setOverlays` and add `['layer-alteration', 'alteration']` to the layer checkbox list.

- [ ] **Step 6: Run the tests, the whole suite, tsc and the build**

Run: `npx vitest run && npx tsc --noEmit && npm run build`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add -A src tests viewer.html
git commit -m "feat(render): halo and host rocks with looks, stronger regolith tint over halos, alteration map layer"
```

---

### Task 3: Curved, segmented faults

**Files:**
- Rewrite: `src/geology/structure.ts`
- Modify: `src/geology/model.ts`, `src/geology/column.ts`, `src/landforms/tectonic.ts`, `src/viewer/landformMap.ts`, `src/viewer/main.ts`, `scripts/gen.ts`
- Rewrite tests: `tests/geology/structure.test.ts`; modify `tests/landforms/tectonic.test.ts`, `tests/viewer/landformMap.test.ts`

**Interfaces:**
- Consumes: `fbm2` from `src/world/noise.ts`.
- Produces, from `src/geology/structure.ts`:
  - `interface FaultSegment { fault; order: 1 | 2; length; x; z; refY; strike; dip; half; halfHeight; throw; bend; wave; sense: 1 | -1; seed }`
  - `interface FaultColumn { count; index: Int32Array; s0: Float64Array; ds: Float64Array; uu: Float64Array; u: Float64Array }`, `newFaultColumn(n)`
  - `makeFaults(p, seed, size, surfaceMin): FaultSegment[]`, `gammaFor(p)`, `faultCount(list)`
  - `traceOffset(f, u)`, `segmentFrame(f, x, z): [u, v]`, `traceDistance(f, x, z)`
  - `prepareFaults(list, x, z, out)`, `faultDrop(list, fc, y)`, `restoredY(list, fc, fold, y)`, `nearestFault(list, fc, y, out)`
  - `foldAt`, `domeLevel` unchanged
- `GeologyMeta.faults: FaultSegment[]`; `ColumnContext.faults: FaultColumn`
- Fault cliff records: `data = [x, z, strike, half, width, first u, ...trace offsets every 16 m]`; `faultTrace(l): number[]`

- [ ] **Step 1: Write the failing tests**

Replace `tests/geology/structure.test.ts` with:

```ts
import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { geologyParams, type GeologyParams } from '../../src/geology/params';
import {
  faultCount, faultDrop, foldAt, gammaFor, makeFaults, nearestFault, newFaultColumn, prepareFaults, restoredY,
  segmentFrame, traceOffset, type FaultSegment,
} from '../../src/geology/structure';

const flat: GeologyParams = { ...geologyParams(1, PLANET_TYPES.asteroid), tectonics: 0, composition: 'rocky' };
const busy: GeologyParams = { ...flat, tectonics: 0.9 };

describe('folds', () => {
  it('are flat without tectonics and bounded with it', () => {
    expect(foldAt(flat, 1, 500, 700)).toBe(0);
    for (let i = 0; i < 200; i++) expect(Math.abs(foldAt({ ...flat, tectonics: 1 }, 1, i * 41, i * 17))).toBeLessThanOrEqual(90);
  });
});

describe('fault population', () => {
  it('has 1 + round(tectonics × 5) faults, the longest first order at tectonics 0.3 or more', () => {
    expect(faultCount(makeFaults(flat, 4, 4000, 0))).toBe(1);
    const list = makeFaults(busy, 4, 4000, 0);
    expect(faultCount(list)).toBe(5);
    expect(list.filter((f) => f.order === 1).every((f) => f.fault === 0 && f.length >= 3000)).toBe(true);
    expect(makeFaults(flat, 4, 4000, 0).every((f) => f.order === 2)).toBe(true);
  });

  it('keeps displacement between 0.5% and 3% of the fault length', () => {
    for (const p of [flat, busy, { ...flat, tectonics: 0.5 }]) {
      const g = gammaFor(p);
      expect(g).toBeGreaterThanOrEqual(0.005);
      expect(g).toBeLessThanOrEqual(0.03);
      for (let seed = 1; seed < 6; seed++)
        for (const f of makeFaults(p, seed, 4000, 0)) {
          expect(f.length).toBeGreaterThanOrEqual(600);
          expect(f.length).toBeLessThanOrEqual(6000);
          expect(f.throw).toBeLessThanOrEqual(g * f.length + 1e-9);
          expect(f.throw).toBeGreaterThanOrEqual(0.2 * g * f.length - 1e-9);
          expect(f.length / (2 * f.halfHeight)).toBeGreaterThanOrEqual(1.5);
          expect(f.length / (2 * f.halfHeight)).toBeLessThanOrEqual(2.5);
        }
    }
  });

  it('splits long faults into en echelon segments that overlap 15 to 30% and step by a fifth to a half of the overlap', () => {
    let pairs = 0;
    for (let seed = 1; seed < 8; seed++) {
      const list = makeFaults(busy, seed, 4000, 0);
      for (let i = 1; i < list.length; i++) {
        const a = list[i - 1], b = list[i];
        if (a.fault !== b.fault) continue;
        pairs++;
        const [ub, vb] = segmentFrame(a, b.x, b.z);
        const overlap = 2 * a.half - ub;
        expect(overlap / (2 * a.half)).toBeGreaterThanOrEqual(0.15 - 1e-9);
        expect(overlap / (2 * a.half)).toBeLessThanOrEqual(0.3 + 1e-9);
        expect(Math.abs(vb)).toBeGreaterThanOrEqual(overlap / 5 - 1e-6);
        expect(Math.abs(vb)).toBeLessThanOrEqual(overlap / 2 + 1e-6);
      }
    }
    expect(pairs).toBeGreaterThan(5);
  });

  it('bends: no trace is straight', () => {
    const dev: number[] = [];
    for (let seed = 1; seed < 6; seed++)
      for (const f of makeFaults(busy, seed, 4000, 0)) {
        const a = traceOffset(f, -f.half), b = traceOffset(f, f.half);
        let worst = 0;
        for (let u = -f.half; u <= f.half; u += 8) worst = Math.max(worst, Math.abs(traceOffset(f, u) - (a + ((b - a) * (u + f.half)) / (2 * f.half))));
        dev.push(worst / (2 * f.half));
      }
    dev.sort((p, q) => p - q);
    expect(dev[0]).toBeGreaterThanOrEqual(0.002);
    expect(dev[Math.floor(dev.length / 2)]).toBeGreaterThanOrEqual(0.005);
  });

  it('is deterministic', () => {
    expect(makeFaults(busy, 9, 4000, -20)).toEqual(makeFaults(busy, 9, 4000, -20));
  });
});

/** One straight-ish test segment: no bends, dip 60°, 400 m long, throw 20 m, centred at the origin, hanging wall at +z. */
const seg: FaultSegment = {
  fault: 0, order: 2, length: 400, x: 0, z: 0, refY: 0, strike: 0, dip: Math.PI / 3, half: 200, halfHeight: 100,
  throw: 20, bend: 0, wave: 500, sense: 1, seed: 3,
};

describe('fault segments in a column', () => {
  it('drop the hanging wall most at the centre and not at all on or beyond the tip line', () => {
    const fc = newFaultColumn(1);
    prepareFaults([seg], 0, 1, fc);
    expect(fc.count).toBe(1);
    expect(faultDrop([seg], fc, 0)).toBeCloseTo(20 * (1 - 1 / sinDip() / 400) ** 2, 3);
    expect(faultDrop([seg], fc, 120)).toBe(0);
    prepareFaults([seg], 0, -1, fc);
    expect(faultDrop([seg], fc, 0)).toBe(0);
    prepareFaults([seg], 210, 1, fc);
    expect(fc.count).toBe(0);
    prepareFaults([seg], 100, 1, fc);
    expect(faultDrop([seg], fc, 0)).toBeLessThan(faultDrop([seg], (prepareFaults([seg], 0, 1, newFaultColumn(1)), fcAt(0, 1)), 0));
  });

  it('give the restored height and the nearest segment', () => {
    const fc = newFaultColumn(1);
    prepareFaults([seg], 0, 10, fc);
    const drop = faultDrop([seg], fc, -5);
    expect(restoredY([seg], fc, 3, -5)).toBeCloseTo(-5 - 3 + drop, 9);
    const hit = nearestFault([seg], fc, 0, { dist: 0, index: -1 });
    expect(hit.index).toBe(0);
    expect(hit.dist).toBeCloseTo(10 * Math.sin(Math.PI / 3), 6);
    expect(nearestFault([seg], fc, 500, { dist: 0, index: 7 })).toEqual({ dist: Infinity, index: -1 });
  });

  it('let the drop change smoothly across a relay between overlapping segments', () => {
    const list = makeFaults(busy, 3, 4000, 0);
    const i = list.findIndex((f, k) => k > 0 && list[k - 1].fault === f.fault);
    expect(i).toBeGreaterThan(0);
    const a = list[i - 1], b = list[i];
    const fc = newFaultColumn(list.length);
    // Walk along the strike half way between the two segments, through the overlap.
    const [ub, vb] = segmentFrame(a, b.x, b.z);
    let last = NaN, worst = 0;
    for (let u = ub - b.half * 0.5; u <= a.half * 0.9; u += 8) {
      const v = vb / 2, c = Math.cos(a.strike), s = Math.sin(a.strike);
      prepareFaults(list, a.x + c * u - s * v, a.z + s * u + c * v, fc);
      const d = faultDrop(list, fc, a.refY);
      if (!Number.isNaN(last)) worst = Math.max(worst, Math.abs(d - last));
      last = d;
    }
    expect(worst).toBeLessThan(0.1 * Math.max(a.throw, b.throw));
  });
});

function sinDip() {
  return 1 / Math.sin(Math.PI / 3);
}
function fcAt(x: number, z: number) {
  const fc = newFaultColumn(1);
  prepareFaults([seg], x, z, fc);
  return fc;
}
```

(The first drop expectation: at (0, 1), s = 1 × sin 60°, so fade = 1 − s / 400.) Simplify the helpers if the implementer prefers; the expectations are what matter.

In `tests/landforms/tectonic.test.ts`, replace the fault-cliff test with:

```ts
describe('fault cliffs', () => {
  it('stand on their segment\'s own trace, taper to its tips, and raise the side that did not drop', () => {
    const ctx = ctxFor('storm', 4);
    const list = checkContract(faultCliff, () => ctxFor('storm', 4));
    expect(list.length).toBeGreaterThan(0);
    const fc = newFaultColumn(ctx.geology.faults.length);
    for (const l of list) {
      const f = ctx.geology.faults.find((g) => Math.abs(g.x - l.data[0]) < 0.01 && Math.abs(g.z - l.data[1]) < 0.01)!;
      expect(f).toBeDefined();
      expect(l.size).toBeLessThanOrEqual(f.throw);
      const pts = faultTrace(l);
      for (let i = 0; i < pts.length; i += 6) {
        const x = pts[i], z = pts[i + 1];
        prepareFaults([f], x, z, fc);
        if (!fc.count) continue;
        // The trace is where the segment's surface meets the base terrain.
        expect(Math.abs(fc.s0[0] + ctx.base.height(x, z) * fc.ds[0])).toBeLessThan(0.5);
      }
      const mid = 2 * Math.floor(pts.length / 4), x = pts[mid], z = pts[mid + 1];
      const c = Math.cos(f.strike), s = Math.sin(f.strike);
      const up = faultCliff.height(l, x + s * 40, z - c * 40, 0), down = faultCliff.height(l, x - s * 40, z + c * 40, 0);
      expect(up - down).toBeGreaterThan(l.size * 0.5);
      // Past the tips, nothing.
      expect(faultCliff.height(l, f.x + c * (f.half + 20), f.z + s * (f.half + 20), 7)).toBe(7);
    }
  });
});
```

with imports `faultTrace` from tectonic and `newFaultColumn`, `prepareFaults` from structure. In `tests/viewer/landformMap.test.ts`, call `faultTrace(l)` without a size.

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/geology/structure.test.ts tests/landforms/tectonic.test.ts`
Expected: FAIL.

- [ ] **Step 3: Fault segments**

Replace `src/geology/structure.ts` with:

```ts
import { mulberry32 } from '../core/random';
import { fbm2 } from '../world/noise';
import type { GeologyParams } from './params';

const FOLD_AMP = 90;    // m of uplift at full tectonic activity
const FOLD_SCALE = 900; // m between fold crests

/** Shortest and longest fault, metres (real-geology.md, section 4.1). */
export const FAULT_LENGTH = { min: 600, max: 6000 } as const;
/** A fault splits into round(length / SEGMENT_LENGTH) segments, 1 to 6. */
const SEGMENT_LENGTH = 800;

/**
 * One segment of a fault: a curved surface dipping at `dip` that slips only inside a tip-line ellipse.
 * u runs along `strike` from the centre; v runs across, towards the side the surface dips to, which is the hanging wall.
 * At height y the surface lies at v = traceOffset(u) + (refY − y) / tan(dip).
 */
export interface FaultSegment {
  /** Index of the fault the segment belongs to; a fault's segments are listed together, en echelon. */
  fault: number;
  /** 1 for the planet's crustal-scale fault, 2 for the others. */
  order: 1 | 2;
  /** Length of the whole fault, m. */
  length: number;
  x: number;
  z: number;
  refY: number;
  /** Direction of u in radians: (cos, sin) in x and z. */
  strike: number;
  dip: number;
  /** Half length along strike and half height down dip of the tip-line ellipse, m. */
  half: number;
  halfHeight: number;
  /** Displacement at the segment centre, m. */
  throw: number;
  /** Trace bends: amplitude and wavelength of the first octave, m. The second octave is a quarter of both. */
  bend: number;
  wave: number;
  /** Sign of the fault's small strike-slip part: bends that open under it are dilational jogs. */
  sense: 1 | -1;
  seed: number;
}

export interface FaultHit {
  dist: number;
  index: number;
}

/** Displacement-to-length ratio: 0.005 on a still world (Mars-like), up to 0.03 at full tectonics (Earth-like). */
export const gammaFor = (p: GeologyParams) => 0.005 + 0.025 * p.tectonics;

/** Number of faults (not segments) in a list. */
export const faultCount = (list: readonly FaultSegment[]) => new Set(list.map((f) => f.fault)).size;

/** Faults as en echelon segments (real-geology.md, section 4). `surfaceMin` is the lowest base surface. */
export function makeFaults(p: GeologyParams, seed: number, size: number, surfaceMin: number): FaultSegment[] {
  const r = mulberry32((seed ^ 0x2545f491) >>> 0);
  const count = 1 + Math.round(p.tectonics * 5);
  const gamma = gammaFor(p);
  // Power law with cumulative exponent −2: L = Lmin / √u, capped.
  const lengths = Array.from({ length: count }, () => Math.min(FAULT_LENGTH.max, FAULT_LENGTH.min / Math.sqrt(Math.max(1e-4, r()))));
  lengths.sort((a, b) => b - a);
  const firstOrder = p.tectonics >= 0.3;
  if (firstOrder) lengths[0] = Math.max(lengths[0], 3000);
  const out: FaultSegment[] = [];
  for (let f = 0; f < count; f++) {
    const length = lengths[f];
    const strike = r() * Math.PI * 2;
    const dip = ((55 + r() * 25) * Math.PI) / 180;
    const halfHeight = length / (2 * (1.5 + r()));
    const refY = surfaceMin - 100 - r() * 200;
    const cx = r() * size, cz = r() * size;
    const n = Math.max(1, Math.min(6, Math.round(length / SEGMENT_LENGTH)));
    const share = 0.15 + 0.15 * r();
    // n segments of length ls overlapping by o cover the fault: n·ls − (n − 1)·o = length.
    const ls = length / (n - (n - 1) * share), o = share * ls;
    const sep = o / (2 + 3 * r());
    const side = r() < 0.5 ? -1 : 1;
    const wave = 400 + 500 * r();
    const sense = r() < 0.5 ? -1 : 1;
    const c = Math.cos(strike), s = Math.sin(strike);
    for (let k = 0; k < n; k++) {
      const uc = -length / 2 + ls / 2 + k * (ls - o);
      const vc = (k - (n - 1) / 2) * sep * side;
      out.push({
        fault: f, order: firstOrder && f === 0 ? 1 : 2, length,
        x: cx + c * uc - s * vc, z: cz + s * uc + c * vc, refY, strike, dip,
        half: ls / 2, halfHeight, throw: gamma * length * Math.max(0.2, 1 - (uc / (length / 2)) ** 2),
        bend: 0.03 * wave, wave, sense, seed: (seed + 5000 + f * 97 + k * 13) | 0,
      });
    }
  }
  return out;
}

/** Where the trace sits across the strike at u, m: two octaves of noise. */
export function traceOffset(f: { bend: number; wave: number; seed: number }, u: number): number {
  return 2 * f.bend * (fbm2(u / f.wave, 0.37, f.seed, 2) - 0.5) + 0.5 * f.bend * (fbm2((4 * u) / f.wave, 0.71, f.seed + 7, 2) - 0.5);
}

/** (u, v) of a map point in a segment's frame. */
export function segmentFrame(f: { x: number; z: number; strike: number }, x: number, z: number): [number, number] {
  const c = Math.cos(f.strike), s = Math.sin(f.strike);
  return [(x - f.x) * c + (z - f.z) * s, -(x - f.x) * s + (z - f.z) * c];
}

/** Horizontal distance from a map point to a segment's trace at refY, with u held inside the segment. */
export function traceDistance(f: FaultSegment, x: number, z: number): number {
  const [u, v] = segmentFrame(f, x, z);
  const uc = Math.max(-f.half, Math.min(f.half, u));
  return Math.hypot(u - uc, v - traceOffset(f, uc));
}

/** Per-column fault terms: for each segment whose length covers the column, s(y) = s0 + y·ds and (u / half)². */
export interface FaultColumn {
  count: number;
  index: Int32Array;
  s0: Float64Array;
  ds: Float64Array;
  uu: Float64Array;
  u: Float64Array;
}

export const newFaultColumn = (n: number): FaultColumn => ({
  count: 0, index: new Int32Array(n), s0: new Float64Array(n), ds: new Float64Array(n), uu: new Float64Array(n), u: new Float64Array(n),
});

/** Works out the column's fault terms once. Segments whose tips the column lies beyond do nothing there and are skipped. */
export function prepareFaults(list: readonly FaultSegment[], x: number, z: number, out: FaultColumn): void {
  out.count = 0;
  for (let i = 0; i < list.length; i++) {
    const f = list[i];
    const [u, v] = segmentFrame(f, x, z);
    if (Math.abs(u) >= f.half) continue;
    const cot = 1 / Math.tan(f.dip), sd = Math.sin(f.dip);
    const k = out.count++;
    out.index[k] = i;
    out.s0[k] = (v - traceOffset(f, u) - f.refY * cot) * sd;
    out.ds[k] = cot * sd;
    out.uu[k] = (u / f.half) ** 2;
    out.u[k] = u;
  }
}

/** Total hanging-wall drop at height y in the prepared column, m. */
export function faultDrop(list: readonly FaultSegment[], fc: FaultColumn, y: number): number {
  let drop = 0;
  for (let k = 0; k < fc.count; k++) {
    const s = fc.s0[k] + y * fc.ds[k];
    if (s <= 0) continue;
    const f = list[fc.index[k]];
    const fade = 1 - s / (2 * f.half);
    if (fade <= 0) continue;
    const dy = (y - f.refY) / f.halfHeight;
    const e = 1 - fc.uu[k] - dy * dy;
    if (e > 0) drop += f.throw * e * fade * fade;
  }
  return drop;
}

/** Height before folding and faulting, which decides the layer a point is in. */
export function restoredY(list: readonly FaultSegment[], fc: FaultColumn, fold: number, y: number): number {
  return y - fold + faultDrop(list, fc, y);
}

/** The nearest segment that slips at height y (inside its tip line), and the distance to its surface. */
export function nearestFault(list: readonly FaultSegment[], fc: FaultColumn, y: number, out: FaultHit): FaultHit {
  out.dist = Infinity;
  out.index = -1;
  for (let k = 0; k < fc.count; k++) {
    const f = list[fc.index[k]];
    const dy = (y - f.refY) / f.halfHeight;
    if (1 - fc.uu[k] - dy * dy <= 0) continue;
    const d = Math.abs(fc.s0[k] + y * fc.ds[k]);
    if (d < out.dist) {
      out.dist = d;
      out.index = fc.index[k];
    }
  }
  return out;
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
```

- [ ] **Step 4: Geology and the column**

In `src/geology/model.ts`: `faults: FaultSegment[]` (doc: "Fault segments, a fault's segments together"), and `faults: makeFaults(params, seed, heights.size, min)`.

In `src/geology/column.ts`: import `newFaultColumn, prepareFaults, type FaultColumn` and drop `faultSide` imports. Add `faults: FaultColumn` to `ColumnContext` ("This column's fault terms") with `faults: newFaultColumn(g.faults.length)` in `newColumn`. In `prepareColumn`, after `c.fold = …`, add `prepareFaults(g.faults, x, z, c.faults);`. In `evalCell`, use `restoredY(g.faults, c.faults, c.fold, y)` and `nearestFault(g.faults, c.faults, y, fault)`.

In `src/viewer/main.ts` and `scripts/gen.ts`, report `${faultCount(g.faults)} faults (${g.faults.length} segments)`.

- [ ] **Step 5: Fault cliffs on each segment**

In `src/landforms/tectonic.ts`, replace the trace helpers and `faultCliff` with:

```ts
/** Spacing of a stored trace, metres along strike. */
const TRACE_STEP = 16;
/** Index of the first trace offset in a fault cliff's data; the first u sits just before it. */
const TRACE_AT = 6;

/** Offsets across the strike where the segment's surface meets the base surface, every TRACE_STEP m from −half to half. */
function solveTrace(f: FaultSegment, base: (x: number, z: number) => number): number[] {
  const c = Math.cos(f.strike), s = Math.sin(f.strike), cot = 1 / Math.tan(f.dip);
  const out = [-f.half];
  for (let u = -f.half; u <= f.half + 1e-6; u += TRACE_STEP) {
    const t = traceOffset(f, u);
    let w = t;
    // Damped fixed-point steps: the surface dips 55° or more, so this settles in a few rounds.
    for (let it = 0; it < 24; it++) w = 0.5 * w + 0.5 * (t + (f.refY - base(f.x + c * u - s * w, f.z + s * u + c * w)) * cot);
    out.push(r2(w));
  }
  return out;
}

/** Horizontal distance from the stored trace, positive on the dropped side, and the taper along strike (0 past the tips). */
function traceSide(l: Landform, x: number, z: number, out: { side: number; taper: number }): void {
  const [fx, fz, strike, half] = l.data;
  const c = Math.cos(strike), s = Math.sin(strike);
  const u = (x - fx) * c + (z - fz) * s, v = -(x - fx) * s + (z - fz) * c;
  out.taper = Math.max(0, 1 - (u / half) ** 2);
  const last = l.data.length - 1, p = (u - l.data[TRACE_AT - 1]) / TRACE_STEP;
  const i = Math.max(TRACE_AT, Math.min(last - 1, TRACE_AT + Math.floor(p)));
  const f = Math.max(0, Math.min(1, p - (i - TRACE_AT)));
  out.side = v - (l.data[i] + (l.data[i + 1] - l.data[i]) * f);
}

/** The trace as map points [x0, z0, x1, z1, …], the same line the cliff stands on. */
export function faultTrace(l: Landform): number[] {
  const [fx, fz, strike] = l.data;
  const c = Math.cos(strike), s = Math.sin(strike);
  const out: number[] = [];
  for (let i = TRACE_AT; i < l.data.length; i++) {
    const u = l.data[TRACE_AT - 1] + (i - TRACE_AT) * TRACE_STEP, w = l.data[i];
    out.push(fx + c * u - s * w, fz + s * u + c * w);
  }
  return out;
}

const side = { side: 0, taper: 0 };

/**
 * A cliff where one fault segment meets the base surface. The fault already offsets the layers, so this only adds height.
 * It tapers to nothing at the segment's tips, so the cliffs of a fault overlap with relay ramps between.
 * data: [segment x, segment z, strike, half length, cliff width, first u, ...trace offsets] (see solveTrace).
 */
export const faultCliff: LandformModule = {
  id: 'faultCliff', name: 'Fault cliff', kind: 'raised',
  place(ctx) {
    const out = [];
    const base = (x: number, z: number) => ctx.base.height(x, z);
    for (const f of ctx.geology.faults) {
      if (ctx.rand() >= ctx.weight) continue;
      const trace = solveTrace(f, base);
      const mid = trace[1 + Math.floor((trace.length - 1) / 2)];
      const c = Math.cos(f.strike), s = Math.sin(f.strike);
      const y0 = base(f.x - s * mid, f.z + c * mid);
      const e0 = 1 - ((y0 - f.refY) / f.halfHeight) ** 2;
      if (e0 <= 0.05) continue; // blind: its tip line stays below the surface
      const height = Math.min(f.throw * e0 * (0.4 + 0.5 * ctx.rand()), ctx.relief * 0.25);
      const w = 6 + 9 * ctx.rand();
      out.push(landform('faultCliff', f.x, f.z, Math.hypot(f.half, 3 * CLIFF_WEAR), height, seedFrom(ctx.rand), f.strike,
        [f.x, f.z, f.strike, f.half, w, ...trace]));
    }
    return out;
  },
  height(l, x, z, h) {
    traceSide(l, x, z, side);
    if (side.taper <= 0) return h;
    const w = l.data[4], s = side.side;
    return h + l.size * side.taper * sstep(w / 2, -w / 2, s) * Math.exp(-Math.max(0, -s - w / 2) / CLIFF_WEAR);
  },
  inside(l, x, z) {
    traceSide(l, x, z, side);
    return side.taper > 0.2 && Math.abs(side.side) < Math.max(l.data[4], 30);
  },
};
```

Import `traceOffset, type FaultSegment` from `../geology/structure`. In `src/viewer/landformMap.ts`, `o.points = faultTrace(l)` and the label search compares against `l.data[0]`, `l.data[1]`.

- [ ] **Step 6: Run the tests, the whole suite and tsc**

Run: `npx vitest run && npx tsc --noEmit`
Expected: all pass. `tests/geology/column.test.ts` keeps passing: faults still offset layers and veins still follow `fault.dist`.

- [ ] **Step 7: Commit**

```bash
git add -A src scripts tests
git commit -m "feat(geology): curved, segmented faults with tip-line displacement, relay ramps and tapering cliffs"
```

---

### Task 4: Intrusion suites and curved dikes

**Files:**
- Rewrite: `src/geology/intrusions.ts`
- Modify: `src/geology/model.ts`, `src/geology/column.ts`, `src/landforms/volcanic.ts`, `scripts/gen.ts`
- Rewrite tests: `tests/geology/intrusions.test.ts`

**Interfaces:**
- Consumes: `FaultSegment`, `traceOffset`, `segmentFrame` (Task 3); `GABBRO`, `PERIDOTITE`, `DOLERITE`, `LEUCOGRANITE`, `CRYO_ICE` (Task 2).
- Produces, from `src/geology/intrusions.ts`:
  - `type Suite = 'mafic' | 'arc' | 'sType' | 'cryo'`
  - `Pluton { kind: 'pluton'; x; y; z; rx; ry; rz; suite; seed }` (`mafic` removed)
  - `Dike { kind: 'dike'; x; z; strike; half; width; dip; top; bottom; bend; wave; suite; group; follows; seed }` (`follows`: fault segment index or −1)
  - `Sill { kind: 'sill'; x; z; radius; layer; half; suite; seed }`
  - `suitesFor(p)`, `ageFrac(p)`, `makeIntrusions(p, seed, size, stackLength, surfaceMin, surfaceMax, bottomY, faults = [])`
  - `IntrusionColumn`, `newIntrusionColumn(n)`, `prepareIntrusions(list, x, z, out)`, `intrusionAt(list, col, x, y, z, yr, bounds, out)`, `dikeHalf(it, u, y)`, `intrusionMaterial(it, y)`
- `ColumnContext.intr: IntrusionColumn`; `CellInfo.intrusion: number` (nearest intrusion index, −1 none)

- [ ] **Step 1: Write the failing tests**

Replace `tests/geology/intrusions.test.ts` with tests that check, using fixtures built with the new fields:

```ts
import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { bowlDepth, makeCraters } from '../../src/geology/craters';
import {
  ageFrac, dikeHalf, intrusionAt, intrusionMaterial, makeIntrusions, newIntrusionColumn, newIntrusionHit, prepareIntrusions, suitesFor,
  type Dike, type Pluton, type Sill,
} from '../../src/geology/intrusions';
import { CRYO_ICE, DOLERITE, GABBRO, INTRUSION, LEUCOGRANITE, PERIDOTITE } from '../../src/geology/materials';
import { geologyParams } from '../../src/geology/params';
import { makeFaults, segmentFrame, traceOffset } from '../../src/geology/structure';

const pluton: Pluton = { kind: 'pluton', x: 0, y: -200, z: 0, rx: 100, ry: 80, rz: 100, suite: 'mafic', seed: 3 };
const dike: Dike = {
  kind: 'dike', x: 500, z: 0, strike: 0, half: 200, width: 3, dip: Math.PI / 2, top: 0, bottom: -400, bend: 0, wave: 200,
  suite: 'mafic', group: 0, follows: -1, seed: 4,
};
const sill: Sill = { kind: 'sill', x: -500, z: 0, radius: 100, layer: 0, half: 5, suite: 'mafic', seed: 5 };
const bounds = new Float64Array([-50]);

function at(list: (Pluton | Dike | Sill)[], x: number, y: number, z: number, yr = y) {
  const col = newIntrusionColumn(list.length);
  prepareIntrusions(list, x, z, col);
  return intrusionAt(list, col, x, y, z, yr, bounds, newIntrusionHit());
}

describe('suites', () => {
  it('follow the planet parameters', () => {
    const moon = geologyParams(1, PLANET_TYPES.moon);
    expect(suitesFor(moon)).toEqual(['mafic']);
    expect(suitesFor(geologyParams(1, PLANET_TYPES.ice))).toEqual(['cryo']);
    const storm = { ...geologyParams(1, PLANET_TYPES.storm), tectonics: 0.5, volcanism: 0.3 };
    expect(suitesFor(storm)).toEqual(['mafic', 'arc', 'sType']);
    expect(suitesFor({ ...storm, volcanism: 0.1 })).toEqual(['mafic', 'sType']);
    expect(suitesFor({ ...storm, water: 'none' })).toEqual(['mafic', 'arc']);
  });
  it('make the first pluton on an arc world an arc stock, deeper on younger worlds', () => {
    const young = { ...geologyParams(2, PLANET_TYPES.giant), age: 1, volcanism: 0.9 };
    const old = { ...young, age: 4 };
    const a = makeIntrusions(young, 2, 4000, 8, 0, 50, -600)[0] as Pluton;
    const b = makeIntrusions(old, 2, 4000, 8, 0, 50, -600)[0] as Pluton;
    expect(a.suite).toBe('arc');
    expect(a.y + a.ry).toBeCloseTo(-600, 6);
    expect(b.y + b.ry).toBeCloseTo(-60, 6);
    expect(ageFrac(old)).toBe(1);
  });
});

describe('rock of each intrusion', () => {
  it('layers mafic plutons with peridotite in the lowest quarter', () => {
    expect(intrusionMaterial(pluton, -270)).toBe(PERIDOTITE);
    expect(intrusionMaterial(pluton, -230)).toBe(GABBRO);
    expect(intrusionMaterial({ ...pluton, suite: 'arc' }, -200)).toBe(INTRUSION);
    expect(intrusionMaterial({ ...pluton, suite: 'sType' }, -200)).toBe(LEUCOGRANITE);
    expect(intrusionMaterial(dike, 0)).toBe(DOLERITE);
    expect(intrusionMaterial({ ...dike, suite: 'sType' }, 0)).toBe(LEUCOGRANITE);
    expect(intrusionMaterial({ ...sill, suite: 'cryo' }, 0)).toBe(CRYO_ICE);
  });
});

describe('dikes', () => {
  it('pinch and swell, and taper to nothing at their tips', () => {
    let lo = Infinity, hi = 0;
    for (let u = -100; u <= 100; u += 2) {
      const w = dikeHalf(dike, u, -100);
      lo = Math.min(lo, w);
      hi = Math.max(hi, w);
    }
    expect(hi / lo).toBeGreaterThanOrEqual(1.8);
    expect(dikeHalf(dike, 200, -100)).toBe(0);
    expect(dikeHalf(dike, -200, -100)).toBe(0);
  });
  it('are found inside where the sheet is thick and not past their tips', () => {
    expect(at([dike], 500, -100, 0).inside).toBe(0);
    expect(at([dike], 500 + 230, -100, 0).inside).toBe(-1);
    expect(at([dike], 500, 20, 0).inside).toBe(-1);
    expect(at([dike], 500, -100, 40).dist).toBeGreaterThan(30);
  });
  it('that follow a fault lie near its trace and along its strike', () => {
    const p = { ...geologyParams(7, PLANET_TYPES.giant), volcanism: 1, tectonics: 0.9 };
    const faults = makeFaults(p, 7, 4000, 0);
    let followed = 0;
    for (let seed = 1; seed < 6; seed++) {
      const list = makeIntrusions(p, seed, 4000, 8, 0, 50, -600, faults).filter((i): i is Dike => i.kind === 'dike' && i.follows >= 0);
      const groups = new Map<number, Dike[]>();
      for (const d of list) groups.set(d.group, [...(groups.get(d.group) ?? []), d]);
      for (const g of groups.values()) {
        followed++;
        const f = faults[g[0].follows];
        const x = g.reduce((s, d) => s + d.x, 0) / g.length, z = g.reduce((s, d) => s + d.z, 0) / g.length;
        const [u, v] = segmentFrame(f, x, z);
        expect(Math.abs(v - traceOffset(f, u))).toBeLessThanOrEqual(60 + 1e-6);
        const turn = Math.abs(((g[0].strike - f.strike) % Math.PI + Math.PI * 1.5) % Math.PI - Math.PI / 2);
        expect(turn).toBeLessThanOrEqual(0.175 + 1e-9);
      }
    }
    expect(followed).toBeGreaterThan(0);
  });
});

describe('plutons and sills', () => {
  it('find the inside of a pluton and the distance outside it', () => {
    expect(at([pluton], 0, -200, 0).inside).toBe(0);
    const far = at([pluton], 0, -200, 300);
    expect(far.inside).toBe(-1);
    expect(far.nearest).toBe(0);
    expect(far.dist).toBeGreaterThan(150);
    expect(far.dist).toBeLessThan(250);
  });
  it('place a sill on a layer boundary, in restored height, with a ragged edge', () => {
    expect(at([sill], -500, 999, 0, -52).inside).toBe(0);
    expect(at([sill], -500, 999, 0, -70).dist).toBeCloseTo(15, 6);
    expect(at([sill], -500 + 140, 999, 0, -50).inside).toBe(-1);
  });
  it('are deterministic and absent without volcanism', () => {
    expect(makeIntrusions(geologyParams(2, PLANET_TYPES.asteroid), 2, 4000, 3, -50, 50, -600)).toEqual([]);
    const p = geologyParams(9, PLANET_TYPES.giant);
    expect(makeIntrusions(p, 9, 4000, 8, -50, 50, -600)).toEqual(makeIntrusions(p, 9, 4000, 8, -50, 50, -600));
  });
});

describe('craters', () => {
  it('appear with impacts and hold a breccia bowl deepest at the centre', () => {
    const p = geologyParams(5, PLANET_TYPES.moon);
    const c = makeCraters(p, 5, 4000)[0];
    expect(bowlDepth([c], c.x, c.z)).toBeCloseTo(c.radius * 0.35, 6);
    expect(makeCraters({ ...p, impacts: 0 }, 5, 4000)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/geology/intrusions.test.ts`
Expected: FAIL.

- [ ] **Step 3: Write `src/geology/intrusions.ts`**

Write the module to these rules (real-geology.md, section 5):

- `suitesFor(p)`: icy → `['cryo']`; otherwise start with `['mafic']`; only `rocky` worlds may add `'arc'` (tectonics ≥ 0.3 and volcanism ≥ 0.2) and then `'sType'` (tectonics ≥ 0.3 and water not `'none'`), in that order.
- `ageFrac(p) = clamp((p.age − 1) / 3, 0, 1)`.
- `makeIntrusions`: one `mulberry32((seed ^ 0x7f4a7c15) >>> 0)` stream. Plutons: `p.volcanism > 0.05 ? max(1, round(volcanism × 3)) : 0`. The first is `'arc'` when `suitesFor` includes it; others pick `suites[floor(r() × suites.length)]`. Centre `x, z = size × (0.15 + 0.7 r)`. Sizes and tops:
  - arc: `rx = rz = 150 + 150 r`, `ry = rx × (1.5 + r)`, top `surfaceMin − (600 − 540 × ageFrac(p))`;
  - sType: `rx, rz = 150 + 200 r` each, `ry = 100 + 150 r`, top `surfaceMin − (40 + 260 r)`;
  - mafic: `rx, rz = min(size × 0.25, 60 + 160 r)` each, `ry = (rx + rz) / 2 × (0.5 + 0.3 r)`, top `surfaceMin − (40 + 200 r)`;
  - cryo: `rx, rz = min(size × 0.25, 60 + 160 r)`, `ry = 80 + 120 r`, top `surfaceMin − (40 + 200 r)`.
  `y = top − ry`, `seed = seed + 2000 + i`.
- Dike groups: `round(volcanism × 5)`. For each, if `faults.length && r() < 0.5`, follow a random segment `f`: `u = (1.2 r − 0.6) × f.half`, `w = traceOffset(f, u) ± (10 + 50 r)`, centre from the segment frame, `strike = f.strike + (r() − 0.5) × 0.35`, `follows = index of f`. Otherwise radiate as today: anchor on pluton `group % plutons` (or a random point), centre within ±100 m, `strike = r() × π`, `follows = −1`. Then lay `n = 1 + floor(4 r)` segments: length `len = 150 + 450 r`, overlap `o = (0.15 + 0.15 r) × len`, sideways step `o / (2 + 3 r)` with one side per group, dip `(80 + 20 r)°` in radians (above 90° leans the other way), `wave = 150 + 150 r`, `bend = 0.04 × wave`, `width = 1.5 + 2.5 r` shared by the group, `top = surfaceMax − 150 r`, `bottom = bottomY`; segment k centred at `(k − (n − 1) / 2) × (len − o)` along strike and `(k − (n − 1) / 2) × step × side` across; `seed = seed + 3000 + group × 10 + k`. Suite `'cryo'` on icy worlds, else `'mafic'`.
- Pegmatites: for each sType pluton, `2 + floor(4 r)` single-segment dikes of suite `'sType'`, each centred at distance `max(rx, rz) + 200 + 600 r` at a random angle from the pluton centre, striking along the circle (angle + π/2) ± 0.3 rad; otherwise as above. Groups number on from the dike groups.
- Sills: `stackLength >= 2 ? round(volcanism × 3) : 0`, as today, with suite `'cryo'` on icy worlds else `'mafic'`.
- `IntrusionColumn = { u: Float64Array; w: Float64Array; edge: Float64Array }`. `prepareIntrusions` fills, per intrusion: for dikes, `[u, v] = segmentFrame(it, x, z)`, `u`, and `w = v − traceOffset(it, u)` (skip the noise, `w = v`, when `|u| > it.half + 60`); for sills, `edge = it.radius × (1 + 0.5 × (valueNoise2(x / 90, z / 90, it.seed) − 0.5))`, a ragged edge within ±25%.
- `dikeHalf(it, u, y)`: `t = 1 − (u / it.half)²`; 0 when `t <= 0`; else `it.width × √t × exp(0.6 × (2 × valueNoise3(u / 40, y / 40, 0.5, it.seed) − 1))`.
- `intrusionAt(list, col, x, y, z, yr, bounds, out)`: plutons as today. Dikes: `off = col.w[i] − (it.top − y) / tan(it.dip)`; `hw = |off| < 1.8 × it.width + 60 ? dikeHalf(it, col.u[i], y) : it.width`; `du = |u| − half`, `dv = (|off| − hw) × |sin(dip)|`, `dy = max(y − top, bottom − y)`; signed distance as today from (du, dv, dy), except that a point is never inside where `hw <= 0`. Sills: as today with `col.edge[i]` for the radius.
- `intrusionMaterial(it, y)`: cryo → `CRYO_ICE`; dikes and sills → `LEUCOGRANITE` for sType, else `DOLERITE`; plutons: arc → `INTRUSION`, sType → `LEUCOGRANITE`, mafic → `y < it.y − 0.5 × it.ry ? PERIDOTITE : GABBRO`.

- [ ] **Step 4: Wire it in**

`src/geology/model.ts`: build the faults first and pass them: `const faults = makeFaults(…); … intrusions: makeIntrusions(params, seed, heights.size, stack.length, min, max, grid.yBottom, faults)`.

`src/geology/column.ts`: `ColumnContext.intr: IntrusionColumn` (`newIntrusionColumn(g.intrusions.length)` in `newColumn`); `prepareIntrusions(g.intrusions, x, z, c.intr)` in `prepareColumn`; `intrusionAt(g.intrusions, c.intr, x, y, z, yr, c.bounds, hit)` in `evalCell`; inside an intrusion `mat = intrusionMaterial(g.intrusions[hit.inside], y)`. Add `intrusion: number` to `CellInfo` ("Index of the nearest intrusion, −1 for none"), set from `hit.nearest`. The dense-metal ore test changes from `it.mafic` to `it.suite === 'mafic'` until Task 5 removes it.

`src/landforms/volcanic.ts`: nothing reads `mafic`; check it compiles. `scripts/gen.ts`: print plutons by suite, for example `3 plutons (arc, mafic, mafic), 6 dikes in 2 groups, 2 sills`.

- [ ] **Step 5: Run the tests, the whole suite and tsc**

Run: `npx vitest run && npx tsc --noEmit`
Expected: all pass. If a test in `tests/landforms/volcanic.test.ts` or `tests/geology/column.test.ts` relied on `mafic` or on dike boxes, update the fixture to the new fields.

- [ ] **Step 6: Commit**

```bash
git add -A src scripts tests
git commit -m "feat(geology): magma suites from planet parameters, layered mafic plutons, curved pinch-and-swell dikes"
```

---

### Task 5: Deposit system framework and the layered systems

**Files:**
- Create: `src/geology/systems/types.ts`, `src/geology/systems/helpers.ts`, `src/geology/systems/index.ts`, `src/geology/systems/strata.ts`
- Modify: `src/geology/codes.ts`, `src/geology/model.ts`, `src/geology/column.ts`, `src/landforms/anchored.ts`, `src/landforms/volcanic.ts`
- Create tests: `tests/geology/systems.test.ts`; modify `tests/geology/column.test.ts`, `tests/geology/ice.test.ts`

**Interfaces:**
- Consumes: Tasks 1–4; `ColumnContext.talus`, `RUBBLE_LAYER`, crater records `[radius, rim, age]` (project 2).
- Produces:
  - `src/geology/systems/types.ts`: `SystemKind`, `Zone`, `Deposit`, `DepositDraft`, `PlanContext`, `SystemModule` (code below)
  - `src/geology/systems/helpers.ts`: `SCRATCH`, `isRock`, `putOre`, `putHalo`, `layerTop`, `seedFrom`, `ss`, `clamp01`, `NO_HALO`
  - `src/geology/systems/index.ts`: `PLAN_ORDER`, `AGE_ORDER`, `systemModule(kind)`, `registerSystem(m)`, `planDeposits(g, ctx)`
  - `GeologyMeta.deposits: Deposit[]`; `oreLayer` and `LEGACY_ORE` removed
  - `COVER = { rock: 0, regolith: 1, built: 2, rubble: 3 }`, `SPIRE_DEPOSIT = -2` in `src/geology/codes.ts`; `ORE_SOURCE` removed
  - `CellInfo`: `deposit`, `zone`, `depth`, `cover` added; `oreSource` removed
  - `ColumnContext`: `slope`, `fresh`, `deps: Int32Array`, `depCount`, `scratch: Float64Array[]` added; `legacy` and `horizon` removed

- [ ] **Step 1: Write the failing tests**

Create `tests/geology/systems.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { COMMODITY_IDS } from '../../src/data/resources';
import { PLANET_TYPES, PLANET_TYPE_IDS, type PlanetType, type PlanetTypeId } from '../../src/data/planetTypes';
import { COVER } from '../../src/geology/codes';
import { evalCell, newCellInfo, newColumn, prepareColumn, type CellInfo } from '../../src/geology/column';
import { BIF, LATERITE, POTASH, SALT, SANDSTONE, material, oreSlot } from '../../src/geology/materials';
import { buildGeology, type GeologyMeta } from '../../src/geology/model';
import { AGE_ORDER } from '../../src/geology/systems';
import { generateHeights } from '../../src/planetgen/terrain';

function world(id: PlanetTypeId, seed: number, type: PlanetType = PLANET_TYPES[id]) {
  const heights = generateHeights(seed, type, { size: 1024, spacing: 8 });
  return { g: buildGeology(seed, type, heights, 160), heights };
}
const kinds = (g: GeologyMeta) => g.deposits.map((d) => d.kind);
const withGeo = (id: PlanetTypeId, geo: Partial<PlanetType['geology']>): PlanetType =>
  ({ ...PLANET_TYPES[id], geology: { ...PLANET_TYPES[id].geology, ...geo } });

/** Every cell of every 8th column, with its column context. */
function* cells(g: GeologyMeta, heights: ReturnType<typeof generateHeights>) {
  const c = newColumn(g), info = newCellInfo();
  for (let ck = 0; ck < g.grid.nz; ck += 8)
    for (let ci = 0; ci < g.grid.nx; ci += 8) {
      prepareColumn(g, heights, (ci + 0.5) * g.grid.cell, (ck + 0.5) * g.grid.cell, c);
      for (let j = 0; j < g.grid.ny; j++) {
        evalCell(g, c, g.grid.yTop - (j + 0.5) * g.grid.cell, info);
        yield { c, info: info as CellInfo };
      }
    }
}

describe('deposit planning', () => {
  it('keeps the palette at 15 or fewer, in table order, matching every deposit\'s slots', () => {
    for (const id of PLANET_TYPE_IDS)
      for (let seed = 1; seed <= 20; seed++) {
        const { g } = world(id, seed);
        expect(g.commodities.length).toBeLessThanOrEqual(15);
        expect([...g.commodities].sort((a, b) => COMMODITY_IDS.indexOf(a) - COMMODITY_IDS.indexOf(b))).toEqual(g.commodities);
        g.deposits.forEach((d, i) => {
          expect(d.id).toBe(i);
          d.ores.forEach((o, k) => expect(g.commodities[d.slots[k] - 1]).toBe(o));
          expect(Number.isFinite(d.reach)).toBe(true);
        });
        const ages = g.deposits.map((d) => AGE_ORDER.indexOf(d.kind));
        expect([...ages].sort((a, b) => a - b)).toEqual(ages);
      }
  });

  it('puts each layered system only where its rules allow', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const moon = world('moon', seed).g;
      expect(kinds(moon)).toContain('regolith');
      expect(kinds(moon).some((k) => ['bif', 'evaporite', 'laterite', 'placer', 'redox'].includes(k))).toBe(false);
      const ice = world('ice', seed).g;
      expect(kinds(ice).some((k) => ['regolith', 'kreep', 'bif'].includes(k))).toBe(false);
    }
    const old = world('storm', 3, withGeo('storm', { age: [3.5, 3.5] })).g;
    expect(kinds(old)).toContain('bif');
    expect(old.stack.some((l) => l.material === BIF)).toBe(true);
    const young = world('storm', 3, withGeo('storm', { age: [2, 2] })).g;
    expect(kinds(young)).not.toContain('bif');
    expect(young.stack.some((l) => l.material === BIF)).toBe(false);
  });
});

describe('layered systems in the cells', () => {
  it('keep potash in salt layer tops, laterite on gentle ground, ore out of cover and fluids', () => {
    const type = withGeo('storm', { age: [3.5, 3.5] });
    for (const seed of [3, 4]) {
      const { g, heights } = world('storm', seed, type);
      let potash = 0, laterite = 0;
      for (const { c, info } of cells(g, heights)) {
        if (info.material === POTASH) {
          potash++;
          expect(g.stack[info.layer].material).toBe(SALT);
          const top = info.layer === 0 ? g.datum : c.bounds[info.layer - 1];
          expect(info.yr).toBeGreaterThan(top - 0.25 * (top - c.bounds[info.layer]) - 1e-6);
        }
        if (info.material === LATERITE) {
          laterite++;
          expect(c.slope).toBeLessThan(8);
        }
        if (info.ore) {
          expect(info.deposit).toBeGreaterThanOrEqual(0);
          expect(material(info.material).fluid).toBe(false);
          expect(info.cover === COVER.built || info.cover === COVER.rubble).toBe(false);
          const d = g.deposits[info.deposit];
          expect(g.commodities[oreSlot(info.ore) - 1]).toBe(d.ores[d.slots.indexOf(oreSlot(info.ore))]);
          if (info.cover === COVER.regolith) expect(['regolith', 'placer']).toContain(d.kind);
          if (d.kind === 'redox') expect(info.host).toBe(SANDSTONE);
        }
      }
      expect(potash + laterite).toBeGreaterThan(0);
    }
  });

  it('gives the moon helium-3 in its top regolith, less on fresh ejecta', () => {
    const { g, heights } = world('moon', 1001);
    const he = g.commodities.indexOf('helium3') + 1;
    let found = 0;
    for (const { c, info } of cells(g, heights)) {
      if (oreSlot(info.ore) !== he) continue;
      found++;
      expect(info.cover).toBe(COVER.regolith);
      expect(info.depth).toBeLessThan(4);
      expect(c.fresh).toBeLessThan(1);
    }
    expect(found).toBeGreaterThan(0);
  });
});
```

In `tests/geology/column.test.ts`, delete `ALLOWED_ORE` and the tier rules; replace the ore rule with "a cell with ore has `deposit >= 0` or `deposit === SPIRE_DEPOSIT`" and "no ore in fluids, voids, talus, sand or the breccia lens". Remove `faultVein`, `tier3`, `impact` and `horizon` counters, or rename them to count deposits of the matching kinds once Tasks 6–8 land (until then, only assert what Task 5 places). In `tests/geology/ice.test.ts`, keep the palette expectation `['water', 'methane', 'frostopal']` only after Task 8; until then expect `[]` or skip with a comment `// restored in Task 8`.

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/geology/systems.test.ts`
Expected: FAIL (`src/geology/systems` does not exist).

- [ ] **Step 3: The framework types**

Create `src/geology/systems/types.ts`:

```ts
import type { CommodityId } from '../../data/resources';
import type { HeightField } from '../../planetgen/heightField';
import type { CellInfo, ColumnContext } from '../column';
import type { GeologyMeta } from '../model';

export type SystemKind =
  | 'porphyry' | 'skarn' | 'greisen' | 'nicu' | 'orogenic' | 'epithermal'
  | 'bif' | 'evaporite' | 'laterite' | 'placer' | 'redox' | 'kreep' | 'regolith'
  | 'meltSheet' | 'kimberlite' | 'metal' | 'cleanIce' | 'clathrate' | 'brineBands' | 'cryoDikes';

/** A zone of a system: its name, and what finding it tells a prospector. */
export interface Zone {
  name: string;
  meaning: string;
}

/** One placed deposit. Plain JSON, stored in the metadata. */
export interface Deposit {
  kind: SystemKind;
  /** Index in GeologyMeta.deposits. */
  id: number;
  /** Map centre, and the radius of a circle holding its halo; reach 0 means the whole planet. */
  x: number;
  z: number;
  reach: number;
  /** The intrusion, fault segment or layer it hangs on; −1 for none. */
  host: number;
  /** Reference height, m: core centre, boiling level, sheet top, pipe top. */
  y: number;
  /** Main size, m: stock radius, vein width, sheet thickness. */
  size: number;
  seed: number;
  /** Its commodities, in the order its zones use them, and their palette slots. */
  ores: CommodityId[];
  slots: number[];
  data: number[];
}

export type DepositDraft = Omit<Deposit, 'id' | 'slots'>;

export interface PlanContext {
  /** The geology so far: params, stack, datum, water table, faults, intrusions, craters, grid. */
  g: GeologyMeta;
  /** The base terrain. */
  base: HeightField;
  size: number;
  surfaceMin: number;
  surfaceMax: number;
  /** Seeded random numbers for this module only. */
  rand: () => number;
  /** Deposits accepted from modules planned earlier. */
  placed: readonly DepositDraft[];
}

export interface SystemModule {
  kind: SystemKind;
  /** Shown in the viewer: "Porphyry copper". */
  name: string;
  /** What the system is, in one sentence. */
  signs: string;
  /** Elements a geochemist would look for. */
  pathfinders: string;
  /** Zone codes are index + 1. */
  zones: readonly Zone[];
  /** Deposits for this planet; none where its rules fail. */
  plan(ctx: PlanContext): DepositDraft[];
  /** Changes the geology once the deposit is accepted (banded iron formation turns a layer to BIF). */
  accept?(d: DepositDraft, g: GeologyMeta): void;
  /** Once per column that the deposit reaches, before any cell: fills `s` (SCRATCH numbers). May thin `c.regolith`. */
  column?(d: Deposit, g: GeologyMeta, c: ColumnContext, s: Float64Array): void;
  /** Halo and ore for one cell. Runs after the host rock is decided, before caves and fluids. */
  cell(d: Deposit, g: GeologyMeta, c: ColumnContext, y: number, out: CellInfo, s: Float64Array): void;
  /** Where the ore core is, seen from a point, for hints; null where a direction means nothing (layers). */
  core?(d: Deposit, g: GeologyMeta, x: number, y: number, z: number): [number, number, number] | null;
}
```

- [ ] **Step 4: Helpers**

Create `src/geology/systems/helpers.ts`:

```ts
import { COVER } from '../codes';
import type { CellInfo, ColumnContext } from '../column';
import { BRINE, GAS, ICE, ICE_CRUST, METHANE_ICE, POTASH, SALT, SAND, TALUS, VOID, WATER, material, packOre } from '../materials';
import type { GeologyMeta } from '../model';
import type { Deposit } from './types';

/** Numbers each deposit keeps per column. */
export const SCRATCH = 8;

export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const ss = (e0: number, e1: number, v: number) => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
export const seedFrom = (rand: () => number) => Math.floor(rand() * 2147483647);

/** Rocks that rock alteration never replaces: salts, ices, loose ground and fluids. */
export const NO_HALO: ReadonlySet<number> = new Set([SALT, POTASH, ICE, ICE_CRUST, METHANE_ICE, SAND, TALUS, VOID, WATER, BRINE, GAS]);

/** True where a system may write: solid bedrock, not regolith, talus, a built band or the breccia lens. */
export const isRock = (out: CellInfo) => out.cover === COVER.rock && material(out.material).solid;

/** Ore of the deposit's ores[k] at a grade (ignored below 1). Younger deposits run later and overwrite. */
export function putOre(out: CellInfo, d: Deposit, k: number, grade: number, zone: number): void {
  if (!(grade >= 1)) return;
  out.ore = packOre(d.slots[k], grade);
  out.deposit = d.id;
  out.zone = zone;
}

/** A halo rock. Keeps ore already there; claims the cell for the deposit only when it holds none. */
export function putHalo(out: CellInfo, d: Deposit, mat: number, zone: number): void {
  out.material = mat;
  if (!out.ore) {
    out.deposit = d.id;
    out.zone = zone;
  }
}

/** Restored height of the top of layer li in the column. */
export const layerTop = (g: GeologyMeta, c: ColumnContext, li: number) => (li === 0 ? g.datum : c.bounds[li - 1]);
```

- [ ] **Step 5: Registry and planning**

Create `src/geology/systems/index.ts`:

```ts
import { mulberry32 } from '../../core/random';
import { COMMODITY_IDS, type CommodityId } from '../../data/resources';
import { ORE_SLOTS } from '../materials';
import type { GeologyMeta } from '../model';
import { strataSystems } from './strata';
import type { Deposit, DepositDraft, PlanContext, SystemKind, SystemModule } from './types';

export type { Deposit, SystemKind, SystemModule } from './types';

/** Planning order: signature systems first, so they win palette slots (real-geology.md, section 6.1). */
export const PLAN_ORDER: readonly SystemKind[] = [
  'porphyry', 'nicu', 'epithermal', 'orogenic', 'skarn', 'greisen', 'kimberlite', 'meltSheet', 'metal', 'regolith',
  'kreep', 'bif', 'evaporite', 'laterite', 'redox', 'placer', 'cleanIce', 'clathrate', 'brineBands', 'cryoDikes',
];

/** Geological age order: older systems first, so younger ones overprint them. */
export const AGE_ORDER: readonly SystemKind[] = [
  'kreep', 'bif', 'evaporite', 'cleanIce', 'clathrate', 'metal', 'meltSheet', 'nicu', 'skarn', 'porphyry', 'greisen',
  'kimberlite', 'cryoDikes', 'brineBands', 'orogenic', 'epithermal', 'redox', 'laterite', 'placer', 'regolith',
];

const MODULES = new Map<SystemKind, SystemModule>();
export function registerSystem(m: SystemModule): void {
  MODULES.set(m.kind, m);
}
for (const m of strataSystems) registerSystem(m);

export function systemModule(kind: SystemKind): SystemModule {
  const m = MODULES.get(kind);
  if (!m) throw new Error(`Unknown deposit system: ${kind}`);
  return m;
}

/** Plans every system, fills g.deposits (age order) and g.commodities (table order, at most ORE_SLOTS). */
export function planDeposits(g: GeologyMeta, ctx: Omit<PlanContext, 'g' | 'rand' | 'placed'>): void {
  const placed: DepositDraft[] = [];
  const palette = new Set<CommodityId>();
  PLAN_ORDER.forEach((kind, n) => {
    const m = MODULES.get(kind);
    if (!m) return;
    const rand = mulberry32((g.seed * 31 + 7919 * (n + 1)) >>> 0);
    for (const d of m.plan({ ...ctx, g, rand, placed })) {
      const add = d.ores.filter((id) => !palette.has(id));
      if (palette.size + new Set(add).size > ORE_SLOTS) continue;
      for (const id of add) palette.add(id);
      m.accept?.(d, g);
      placed.push(d);
    }
  });
  g.commodities = COMMODITY_IDS.filter((id) => palette.has(id));
  const age = (k: SystemKind) => AGE_ORDER.indexOf(k);
  g.deposits = placed
    .map((d, i) => ({ d, i }))
    .sort((a, b) => age(a.d.kind) - age(b.d.kind) || a.i - b.i)
    .map(({ d }, id): Deposit => ({ ...d, id, slots: d.ores.map((o) => g.commodities.indexOf(o) + 1) }));
}
```

Tasks 6–8 add their module lists to the registration loop the same way.

- [ ] **Step 6: The geology holds deposits**

In `src/geology/model.ts`: remove `oreLayer`, its `pick` code, `LEGACY_ORE` and `paletteOf`'s legacy use; add `deposits: Deposit[];` ("Ore deposit systems, in geological age order"). In `buildGeology`, build the object with `commodities: []` and `deposits: []`, then call `planDeposits(g, { base: heights, size: heights.size, surfaceMin: min, surfaceMax: max })` and return `g`.

In `src/geology/codes.ts`: remove `ORE_SOURCE`; add

```ts
/** What covers a cell: bedrock, regolith, a built band or talus, or the breccia lens under a crater floor. */
export const COVER = { rock: 0, regolith: 1, built: 2, rubble: 3 } as const;
/** CellInfo.deposit for ore inside a crystal spire. */
export const SPIRE_DEPOSIT = -2;
```

- [ ] **Step 7: The column runs the deposits**

In `src/geology/column.ts`:

1. Re-export `COVER` and `SPIRE_DEPOSIT` instead of `ORE_SOURCE`.
2. `ColumnContext`: remove `horizon` and `legacy`; add

```ts
  /** Ground slope here, degrees. */
  slope: number;
  /** How fresh the youngest crater ejecta here is: 0 none or worn out, 1 a fresh crater floor (project 2 crater ages). */
  fresh: number;
  /** Deposits that reach this column, by id, in age order; `depCount` of them are in use. */
  deps: Int32Array;
  depCount: number;
  /** Per-deposit numbers for this column, indexed by deposit id. */
  scratch: Float64Array[];
```

with `slope: 0, fresh: 0, deps: new Int32Array(g.deposits.length), depCount: 0, scratch: g.deposits.map(() => new Float64Array(SCRATCH))` in `newColumn`.
3. `CellInfo`: remove `oreSource`; add

```ts
  /** Deposit that wrote the ore or halo, −1 for none, SPIRE_DEPOSIT inside a crystal spire. */
  deposit: number;
  /** Zone code within that deposit's system, index + 1 of its zones; 0 for none. */
  zone: number;
  /** Metres below the surface. */
  depth: number;
  /** What covers the cell: COVER.rock, regolith, built (bands and talus) or rubble (the breccia lens). */
  cover: number;
```

and their zeros (`deposit: -1`, `zone: 0`, `depth: 0`, `cover: 0`) in `newCellInfo` and at the top of `evalCell`.
4. `prepareColumn`: `c.slope = heights.slopeDeg(x, z);` (reuse it for the regolith slope factor). Inside the landform replay loop, for `l.id === 'crater' && l.data.length >= 3`: `const q = Math.hypot(x - l.x, z - l.z) / l.data[0]; if (q < 2) c.fresh = Math.max(c.fresh, (1 - l.data[2]) * (q < 1 ? 1 : 2 - q));` (reset `c.fresh = 0` at the start). At the very end of `prepareColumn`:

```ts
  // Deposits that reach this column, in age order, with their per-column numbers.
  c.depCount = 0;
  for (const d of g.deposits) {
    if (d.reach > 0 && (x - d.x) ** 2 + (z - d.z) ** 2 > d.reach * d.reach) continue;
    c.deps[c.depCount++] = d.id;
    systemModule(d.kind).column?.(d, g, c, c.scratch[d.id]);
  }
```

5. `evalCell`: delete the whole "Ore, where real ore forms" block and its `ore`/`source` variables. After regolith and weathering are decided (where `out.host` and `out.layer` are set now), insert:

```ts
  // Deposit systems: halos and ore, oldest first, so younger systems overprint.
  out.material = mat;
  out.ore = 0;
  out.deposit = -1;
  out.zone = 0;
  out.depth = d;
  out.cover = built ? COVER.built : inRegolith ? COVER.regolith : layer === RUBBLE_LAYER ? COVER.rubble : COVER.rock;
  out.faultDist = fault.dist;
  for (let k = 0; k < c.depCount; k++) {
    const dep = g.deposits[c.deps[k]];
    systemModule(dep.kind).cell(dep, g, c, y, out, c.scratch[dep.id]);
  }
  mat = out.material;
  let ore = out.ore;
```

Where caves or fluids clear the ore today, also set `out.deposit = -1; out.zone = 0;`. At the end, keep `out.material = mat; out.ore = ore;` and drop `out.oreSource`.
6. The `faultDist` and `intrusionDist`/`intrusion` fields must be set before the deposit loop (move their assignments up if needed).

In `src/landforms/anchored.ts`, the spire hook sets `out.deposit = SPIRE_DEPOSIT; out.zone = 0;`; in `src/landforms/volcanic.ts`, the throat sets `out.deposit = -1; out.zone = 0;` instead of `oreSource`.

- [ ] **Step 8: The layered systems**

Create `src/geology/systems/strata.ts` exporting `strataSystems: SystemModule[] = [kreep, bif, evaporite, redox, laterite, placer, regolith]`. Each module's `name`, `signs`, `pathfinders` and `zones` come from the spec (section 6.3 and 10). Rules and cells:

```ts
import { fbm2, valueNoise2, valueNoise3 } from '../../world/noise';
import { COVER } from '../codes';
import { layerAt } from '../stack';
import { domeLevel, restoredY } from '../structure';
import {
  ALTERATION, ALTERED, BASALT, BIF, BRECCIA, DOLERITE, GABBRO, GOSSAN, GRANITE, INTRUSION, LATERITE, LEUCOGRANITE, LIMESTONE,
  PERIDOTITE, POTASH, SALT, SANDSTONE, SHALE, SILTSTONE,
} from '../materials';
import { isRock, layerTop, putHalo, putOre, seedFrom } from './helpers';
import type { SystemModule } from './types';

const indices = (stack: { material: number }[], ...m: number[]) => stack.flatMap((l, i) => (m.includes(l.material) ? [i] : []));

export const kreep: SystemModule = {
  kind: 'kreep', name: 'KREEP layer',
  signs: 'A basalt or breccia layer rich in potassium, rare earths and phosphorus: the last melt of an early magma ocean.',
  pathfinders: 'potassium, thorium, phosphorus',
  zones: [{ name: 'KREEP-rich layer', meaning: 'Rare earths follow this layer: stay in it and look where it is thickest.' }],
  plan({ g, rand }) {
    const p = g.params;
    if (p.composition !== 'rocky' || p.water !== 'none' || p.age < 3) return [];
    const hosts = indices(g.stack, BASALT).length ? indices(g.stack, BASALT) : indices(g.stack, BRECCIA);
    if (!hosts.length) return [];
    return [{ kind: 'kreep', x: 0, z: 0, reach: 0, host: hosts[Math.floor(rand() * hosts.length)], y: 0, size: 0, seed: seedFrom(rand), ores: ['ree'], data: [] }];
  },
  column(d, _g, c, s) {
    s[0] = fbm2(c.x / 120, c.z / 120, d.seed, 3);
  },
  cell(d, _g, c, y, out, s) {
    if (out.layer !== d.host || !isRock(out)) return;
    putOre(out, d, 0, (s[0] - 0.55) * 60 + (valueNoise3(c.x / 12, y / 6, c.z / 12, d.seed + 11) - 0.5) * 12, 1);
  },
};

export const bif: SystemModule = {
  kind: 'bif', name: 'Banded iron formation',
  signs: 'Banded red and grey chert and iron oxide, laid down in an early ocean without oxygen.',
  pathfinders: 'iron, silica; enriched ore near faults and fold hinges',
  zones: [
    { name: 'raw iron formation', meaning: 'Low-grade iron through the whole layer. The rich ore is near faults and fold hinges within 200 m of the surface.' },
    { name: 'enriched iron ore', meaning: 'Weathering and fluids removed the silica here, leaving rich iron ore.' },
  ],
  plan({ g, rand }) {
    const p = g.params;
    if (p.water !== 'ancient' || p.age < 2.5) return [];
    const low = indices(g.stack, SHALE, SILTSTONE).filter((i) => i >= Math.floor(g.stack.length / 2));
    if (!low.length) return [];
    return [{ kind: 'bif', x: 0, z: 0, reach: 0, host: low[low.length - 1], y: 0, size: 0, seed: seedFrom(rand), ores: ['iron'], data: [] }];
  },
  accept(d, g) {
    g.stack[d.host].material = BIF;
  },
  column(_d, g, c, s) {
    s[0] = Math.abs(c.fold) > 6 * domeLevel(g.params) ? 1 : 0;
  },
  cell(d, _g, c, y, out, s) {
    if (out.layer !== d.host || !isRock(out) || out.material !== BIF) return;
    const n = valueNoise3(c.x / 30, y / 8, c.z / 30, d.seed);
    if (out.depth < 200 && (out.faultDist < 40 || s[0] > 0)) putOre(out, d, 0, 10 + 5 * n, 2);
    else putOre(out, d, 0, 3 + 2 * n, 1);
  },
};
```

Write the other five the same way, to these rules:

- **evaporite**: plan when the stack has `SALT`; one deposit, reach 0, `ores = p.water === 'ancient' ? ['potash', 'ionsalt'] : ['potash']`. Column: `s[0] = valueNoise2(c.x / 200, c.z / 200, d.seed)`. Cell: rock cells whose material is `SALT` and whose stack layer is salt: if `out.yr > top − 0.25 × (top − bottom)` (top and bottom of that layer in this column) and `s[0] >= 0.3`, `putHalo(POTASH, 1)` and potash ore at `6 + 6 × valueNoise3(c.x / 20, y / 4, c.z / 20, seed + 3)`. Then, if the deposit has ion salt, the cell is `SALT` or `POTASH`, `out.depth < 20` and `v = valueNoise3(c.x / 25, y / 8, c.z / 25, seed + 5) > 0.5`, ion salt at `3 + 14 × (v − 0.5)`, zone 2.
- **redox**: plan when water is `'ancient'`, composition `'rocky'` and the stack has `SANDSTONE`; one deposit per sandstone layer, at most two, reach 0, host the layer, `ores = ['uranium', 'stormpearl']`. Column: `s[0] = (fbm2(c.x / 900, c.z / 900, d.seed, 3) − 0.5) × 900` (signed metres from the front, positive on the oxidised side). Cell: host layer, rock, material `SANDSTONE`: `h = |yr − mid| / half` of the layer here; `width = 12 × (1 − 0.6 h)`; if `−width < s[0] < 0.5 × width`, uranium at `5 + 9 × (1 − h) × (1 − |s[0]| / width)`, zone 1; else if `12 < s[0] < 60` and `v = valueNoise3(c.x / 7, y / 5, c.z / 7, seed + 9) > 0.72`, storm pearl at `4 + 40 × (v − 0.72)`, zone 2.
- **laterite**: plan when water is `'ancient'` and composition `'rocky'`; one deposit, reach 0; `ores = ['aluminium', 'nickel']` when any pluton has suite `'mafic'`, else `['aluminium']`. Column: `n = (fbm2(c.x / 600, c.z / 600, d.seed, 3) − 0.35) / 0.65`; `t = c.slope < 8 && n > 0 ? (6 + 30 n) × (1 − c.slope / 8) : 0`; `s[0] = t > 2 ? t : 0`; if `s[0] > 4`, `c.regolith = Math.min(c.regolith, 1)`. Cell: rock, `s[0] > 0`, `out.depth < c.regolith + s[0]`, material in `PARENTS = {BASALT, GRANITE, SHALE, SILTSTONE, SANDSTONE, LIMESTONE, GABBRO, PERIDOTITE, DOLERITE, INTRUSION, LEUCOGRANITE, ALTERED, BRECCIA}` (alteration rocks stay visible, so they are not parents); `t = (out.depth − c.regolith) / s[0]`; peridotite with nickel in the palette → `putHalo(LATERITE, 2)` and nickel at `6 + 8 t`; anything else → `putHalo(LATERITE, 1)` and aluminium at `4 + 8 sin(π t)`.
- **placer**: plan when water is `'ancient'`; one deposit, reach 0. `ores`: `['gold']` if `placed` has a porphyry, orogenic or epithermal deposit; else `['tin']` if it has a greisen; else `['titanium', 'ree']`. Cell: `c.channel`, rock, `out.depth < c.regolith + 12`: `bed = out.depth > c.regolith + 8`; `n = valueNoise3(c.x / 8, y / 8, c.z / 8, seed)`; `k = ores.length > 1 && valueNoise3(c.x / 30, y / 30, c.z / 30, seed + 1) > 0.7 ? 1 : 0`; `putOre(k, bed ? 8 + 7n : 2 + 4n, bed ? 1 : 2)`.
- **regolith**: plan when composition `'rocky'`, water `'none'`, impacts ≥ 0.5; one deposit, reach 0, `ores = ['iron', 'titanium', 'helium3']`. Column: the bedrock under the regolith: `yr = restoredY(g.faults, c.faults, c.fold, c.surface − c.regolith − 2)`, `li = layerAt(c.bounds, g.stack.length, yr)`, `s[0] = (li >= 0 ? g.stack[li].material : g.basement) === BASALT ? 1 : 0`; maturity `s[1] = (0.5 + 0.5 × min(1, age / 4) × impacts) × (1 − c.fresh)`; `s[2] = fbm2(c.x / 300, c.z / 300, seed, 3)`. Cell: only `out.cover === COVER.regolith`. Top 4 m: helium-3 at `(s[2] − 0.5) × 40 × s[1] × (s[0] ? 1 : 0.6)`, zone 1. Deeper: `v = valueNoise3(c.x / 40, y / 8, c.z / 40, seed + 3)`; over basalt with `v > 0.45`, titanium at `4 + 20 × (v − 0.45)`, zone 2; elsewhere with `v > 0.6`, iron at `2 + 20 × (v − 0.6)`, zone 3.

Every module has `zones` with a `meaning` line written in the style of the kreep and bif examples, from the spec's section 6.3 table.

- [ ] **Step 9: Run the tests, the whole suite and tsc**

Run: `npx vitest run && npx tsc --noEmit`
Expected: all pass. Planets lose the ore Tasks 6–8 will add back; tests that counted those ores were changed in Step 1.

- [ ] **Step 10: Commit**

```bash
git add -A src tests
git commit -m "feat(geology): deposit system framework, palette planning, and layered systems (KREEP, BIF, evaporite, redox front, laterite, placer, lunar regolith)"
```

---

### Task 6: Magmatic systems: porphyry, skarn, tin-tungsten granite, Ni-Cu-PGE

**Files:**
- Create: `src/geology/systems/magmatic.ts`
- Modify: `src/geology/systems/index.ts`
- Create tests: `tests/geology/magmatic.test.ts`

**Interfaces:**
- Consumes: framework (Task 5); suites, `IntrusionColumn`, `CellInfo.intrusion`, `intrusionDist` (Task 4); halo materials (Task 2).
- Produces: `magmaticSystems: SystemModule[] = [porphyry, skarn, greisen, nicu]`, registered in `index.ts`.

- [ ] **Step 1: Write the failing tests**

Create `tests/geology/magmatic.test.ts`. Use a giant (`withGeo('giant', { age: [2, 2], volcanism: [0.9, 0.9], water: ['ancient'] })`, seed chosen so the stock sits inside a 1 km test planet: the test should search seeds 1 to 30 for the first with an arc pluton whose centre is within the 1024 m grid and say which it used) on a 1024 m grid with 8 m spacing and 600 m depth, and check:

```ts
describe('porphyry copper', () => {
  it('zones copper inside the potassic shell, molybdenum just outside, and halos far wider than the ore', () => {
    // For every cell in a box 2.4 km wide around the stock (clipped to the planet), tally by deposit and zone.
    // Expect: every copper cell of the porphyry has zone 1 or 6 and q < 1.25; every molybdenum cell has 0.95 ≤ q < 1.25;
    // material is POTASSIC inside q < 1 (unless limestone), PHYLLIC for 1 ≤ q < 2.6, PROPYLITIC for 2.6 ≤ q < 6;
    // halo cells (zones 3 and 4, no ore) ≥ 10 × ore cells of the deposit.
  });
  it('puts a gossan over the shells above the water table, and a supergene blanket below it, only with ancient water', () => {});
  it('sits deeper on young worlds: no potassic rock within 200 m of the surface at age 1', () => {});
});

describe('skarn', () => {
  it('forms only in limestone next to its pluton, with the suite\'s metal', () => {
    // Every SKARN cell: out.intrusion is the deposit's host, the stack layer at out.layer is LIMESTONE,
    // and its ore is iron for mafic, copper for arc, tungsten or tin for S-type.
  });
});

describe('tin-tungsten granite', () => {
  it('bleaches the cupola, carries tin and tungsten in roof veins, lithium in pegmatites and uranium only near faults', () => {});
});

describe('magmatic nickel', () => {
  it('pools nickel within 30 m of the floor of mafic plutons and keeps chromium in peridotite', () => {});
});
```

Fill each body with real assertions in the same style as `tests/geology/systems.test.ts` (iterate cells with `evalCell`, compute q from the deposit record as the module does). The implementer may share the `world` and `cells` helpers by moving them to `tests/geology/systemHelpers.ts`.

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/geology/magmatic.test.ts`
Expected: FAIL.

- [ ] **Step 3: Porphyry**

Create `src/geology/systems/magmatic.ts` with the porphyry module:

```ts
import { fbm2, valueNoise2, valueNoise3 } from '../../world/noise';
import type { Pluton } from '../intrusions';
import {
  ALTERED, GOSSAN, LEUCOGRANITE, LIMESTONE, PERIDOTITE, PHYLLIC, POTASSIC, PROPYLITIC, SKARN,
} from '../materials';
import { NO_HALO, isRock, putHalo, putOre } from './helpers';
import type { SystemModule } from './types';

/** Shell numbers (q) of the porphyry zones (real-geology.md, section 6.4). */
const Q = { ore: 1, moLo: 0.95, moHi: 1.25, phyllic: 2.6, propylitic: 6 } as const;
/** Vertical stretch of the shells: 2.5 times taller than wide. */
const STRETCH = 2.5;

export const porphyry: SystemModule = {
  kind: 'porphyry', name: 'Porphyry copper',
  signs: 'Copper, molybdenum and gold in shells around the top of a granodiorite porphyry stock, wrapped in halos kilometres wide.',
  pathfinders: 'zinc, lead, silver and manganese in the outer halo; tellurium and bismuth; arsenic, antimony and mercury above',
  zones: [
    { name: 'potassic ore shell', meaning: 'The copper ore itself: pink potassic rock with copper sulfides.' },
    { name: 'molybdenum shell', meaning: 'Molybdenum just outside the copper: the copper shell is a little further in.' },
    { name: 'phyllic (pyrite) halo', meaning: 'Bleached rock full of pyrite. The ore is the inner edge of this zone.' },
    { name: 'propylitic halo', meaning: 'Green chlorite and epidote: the outer halo. The stock and its ore lie towards the centre of the ring.' },
    { name: 'leached cap (gossan)', meaning: 'Iron oxide left where water washed the copper down. Look below the old water table for a rich copper blanket.' },
    { name: 'supergene copper blanket', meaning: 'Copper washed down from above and redeposited at the old water table: the richest copper here.' },
  ],
  plan({ g, rand }) {
    const out = [];
    for (let i = 0; i < g.intrusions.length; i++) {
      const it = g.intrusions[i];
      if (it.kind !== 'pluton' || it.suite !== 'arc') continue;
      const r = 0.8 * Math.min(it.rx, it.rz);
      out.push({
        kind: 'porphyry' as const, x: it.x, z: it.z, reach: 1.15 * Q.propylitic * r, host: i, y: it.y + it.ry - 0.5 * r, size: r,
        seed: it.seed + 17 + Math.floor(rand() * 1000), ores: ['copper', 'molybdenum', 'gold'] as const satisfies readonly string[] as never, data: [],
      });
    }
    return out;
  },
  column(d, g, c, s) {
    s[0] = ((c.x - d.x) ** 2 + (c.z - d.z) ** 2) / d.size ** 2;
    s[1] = 1 + 0.3 * (fbm2(c.x / 250, c.z / 250, d.seed, 3) - 0.5);
    // A gossan crops out: thin the regolith where the column passes through the cap.
    if (g.params.water === 'ancient' && Math.sqrt(s[0]) * s[1] < Q.phyllic) c.regolith *= 0.3;
  },
  cell(d, g, c, y, out, s) {
    if (!isRock(out) || NO_HALO.has(out.material)) return;
    const dy = (y - d.y) / (STRETCH * d.size);
    const q = Math.sqrt(s[0] + dy * dy) * s[1];
    if (q >= Q.propylitic) return;
    const wet = g.params.water === 'ancient';
    const limestone = out.material === LIMESTONE || out.material === ALTERED;
    if (wet && y > g.waterTable && q < Q.phyllic) {
      putHalo(out, d, GOSSAN, 5);
      out.ore = 0;
      out.deposit = d.id;
      out.zone = 5;
      return;
    }
    const n = valueNoise3(c.x / 14, y / 14, c.z / 14, d.seed + 5);
    if (q < Q.ore) {
      if (!limestone) putHalo(out, d, POTASSIC, 1);
      putOre(out, d, 0, 4 + 10 * Math.exp(-(((q - 0.75) / 0.3) ** 2)) * (0.7 + 0.6 * n), 1);
      if (q < 0.6 && valueNoise3(c.x / 9, y / 9, c.z / 9, d.seed + 9) > 0.8) putOre(out, d, 2, 3 + 5 * n, 1);
    } else if (q < Q.phyllic) {
      if (!limestone) putHalo(out, d, PHYLLIC, q < Q.moHi ? 2 : 3);
    } else if (!limestone) putHalo(out, d, PROPYLITIC, 4);
    if (q >= Q.moLo && q < Q.moHi) putOre(out, d, 1, 4 + 6 * n, 2);
    if (wet && q < Q.moHi && y <= g.waterTable && y > g.waterTable - 12) putOre(out, d, 0, 12 + 3 * n, 6);
  },
  core: (d) => [d.x, d.y, d.z],
};
```

Replace the awkward `ores` cast with a typed constant: `const PORPHYRY_ORES: CommodityId[] = ['copper', 'molybdenum', 'gold'];` and `ores: [...PORPHYRY_ORES]`. (Type each module's `plan` return as `DepositDraft[]`.)

- [ ] **Step 4: Skarn, tin-tungsten granite and Ni-Cu-PGE**

Add to `magmatic.ts`, with names, signs, pathfinders and zone meanings from the spec:

- **skarn**: plan when any stack layer is `LIMESTONE`: one deposit per pluton whose suite is not `'cryo'`, host its index, reach `max(rx, rz) + 120`; `ores`: mafic `['iron']`, arc `['copper']`, sType `['tungsten', 'tin']`. Cell: rock, `out.intrusion === d.host`, `out.intrusionDist > 0`, material `LIMESTONE` or `ALTERED`, and `g.stack[out.layer]?.material === LIMESTONE`. `n = valueNoise3(c.x / 30, y / 30, c.z / 30, seed)`, `w = 8 + 40 n + (out.faultDist < 30 ? 30 : 0)`, `t = out.intrusionDist`, `n2 = valueNoise3(c.x / 10, y / 10, c.z / 10, seed + 1)`, `k = ores.length > 1 && valueNoise3(c.x / 40, y / 40, c.z / 40, seed + 2) > 0.7 ? 1 : 0`. `t < 0.5 w` → `SKARN`, ore k at `7 + 8 n2`, zone 1 (garnet skarn); `t < w` → `SKARN`, ore k at `3 + 4 n2`, zone 2 (pyroxene skarn); `t < w + 20` → `putHalo(ALTERED, 3)` (marble front).
- **greisen**: one deposit per sType pluton, host its index, reach `max(rx, rz) + 900`, `y = it.y + it.ry` (the cupola apex), `ores = ['tin', 'tungsten', 'lithium', 'uranium']`, `data = [vein strike = rand × π, vein spacing = 30 + 30 rand]`. Column: `s[0]` = elliptical ρ² from the pluton axis; `s[1]` = the pluton roof height here, `it.y + it.ry √(1 − ρ²)` where ρ² < 1, else −1e9; `s[2] = (c.x cos θ + c.z sin θ) / spacing`. Cell, in this order:
  1. greisen: `out.intrusion === host`, `out.intrusionDist === 0`, material `LEUCOGRANITE`, `y > d.y − 60` → `putHalo(PHYLLIC, 1)`, tin at `4 + 6 n`.
  2. roof veins: rock, outside the pluton, `s[0] < 0.49`, `0 < y − s[1] < 200`: `dist = |((s[2] % 1) + 1) % 1 − 0.5| × spacing`, `hw = 0.8 × exp(0.6 × (2 × valueNoise3(s[2] × spacing / 40, y / 40, 0.2, seed) − 1))`; if `dist < 2`, ore at `(6 + 8 n) × min(1, 2 hw / 4)`, tungsten where `valueNoise3(c.x / 50, y / 50, c.z / 50, seed + 4) > 0.4`, else tin, zone 2.
  3. pegmatites: the nearest intrusion is a dike of suite `'sType'`, `out.intrusionDist === 0`, its centre 200 to 800 m beyond the pluton's radius, `n > 0.3` → lithium at `6 + 7 n`, zone 3.
  4. uranium: rock, `out.faultDist < 6`, horizontal distance to the pluton centre `< max(rx, rz) + 150`, `n > 0.5` → uranium at `5 + 7 n`, zone 4.
  `core` returns `[it.x, d.y, it.z]`.
- **nicu**: one deposit per mafic pluton, host its index, reach `1.1 × max(rx, rz) + 20`, `ores = ['nickel', 'pgm', 'chromium']`. Column: `s[0]` elliptical ρ²; `s[1]` the floor height `it.y − it.ry √(1 − ρ²)` (−1e9 outside); `s[2] = fbm2(c.x / 150, c.z / 150, seed, 3)` (floor embayments). Cell: skip when `s[0] >= 0.64`. `h = y − s[1]`, `n = valueNoise3(c.x / 15, y / 15, c.z / 15, seed)`. Inside the host (`out.intrusion === host && out.intrusionDist === 0`): with `s[2] > 0.55`, `h < 4` → nickel `10 + 5 n` zone 1, `h < 12` → `5 + 4 n` zone 2, `h < 30` → `2 + 2 n` zone 3; then the chromitite seam: material `PERIDOTITE` and `|y − (it.y − 0.6 it.ry) − 6 × (valueNoise2(c.x / 80, c.z / 80, seed + 7) − 0.5)| < 2` → chromium `8 + 5 n` zone 5. Below the floor (rock, `−60 < h < 0`, `s[2] > 0.5`, `|valueNoise3(c.x / 25, y / 25, c.z / 25, seed + 3) − 0.5| < 0.03`) → platinum metals at `6 + 8 n`, zone 4. `core` returns the floor point under the pluton centre.

Export `magmaticSystems = [porphyry, skarn, greisen, nicu]` and register them in `index.ts`.

- [ ] **Step 5: Run the tests, the whole suite and tsc**

Run: `npx vitest run && npx tsc --noEmit`
Expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add -A src tests
git commit -m "feat(geology): porphyry, skarn, tin-tungsten granite and magmatic nickel systems with zoned halos"
```

---

### Task 7: Veins, the melt sheet and kimberlite pipes

**Files:**
- Create: `src/geology/systems/veins.ts`, `src/geology/systems/bodies.ts`
- Modify: `src/geology/systems/index.ts`
- Create tests: `tests/geology/veins.test.ts`

**Interfaces:**
- Consumes: `FaultColumn`, `traceOffset`, `traceDistance` (Task 3); framework (Task 5); `VEIN_QUARTZ`, `PHYLLIC`, `GOSSAN`, `IMPACT_MELT`, `KIMBERLITE` (Task 2).
- Produces: `veinSystems = [orogenic, epithermal]`, `bodySystems = [meltSheet, kimberlite]`; exported helpers `veinColumn(d, g, c, s)`, `veinHalf(d, g, u, y, dilation)`, `shootFactor(d, g, u, y)` from `veins.ts`. Vein deposits: `host` = fault segment index, `size` = w0, `data = [plunge, shoot width]`.

- [ ] **Step 1: Write the failing tests**

Create `tests/geology/veins.test.ts` with:

- **Orogenic gold**: on a storm world with `tectonics: [0.6, 0.6], age: [3, 3]`, every orogenic deposit's host segment has `order === 2` and lies within 1.5 km of a first-order segment (`traceDistance`); gold cells of those deposits lie within 2 m of the host segment's surface (`|s0 + y·ds| < 2` from the column's fault terms); `VEIN_QUARTZ` cells only where `veinHalf ≥ 2`; halo cells (zone 3 or 4) outnumber vein cells.
- **Shoots**: along one vein, the mean grade inside shoots (`shootFactor > 2`) is at least twice the mean outside.
- **Epithermal**: on a giant with `age: [1.5, 1.5], volcanism: [0.9, 0.9]`, gold cells all lie within 50 m of the deposit's `y`, silver cells 50 to 160 m below it, and sulfur only within 40 m of the surface.
- **Rules**: no orogenic deposits at `age: [1.5, 1.5]`; no epithermal deposits at `age: [3, 3]`.
- **Melt sheet**: on moon-1001 (or the first moon seed that has one), every `IMPACT_MELT` cell has `info.deposit` of kind `meltSheet`; nickel only within 6 m of the sheet base; moon glass only within 6 m of its top.
- **Kimberlite**: on a giant with `age: [2.5, 2.5], volcanism: [0.8, 0.8]`, 1 to 3 pipes at least 800 m apart; every `KIMBERLITE` cell lies within the pipe radius for its height; core diamond only in kimberlite.

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/geology/veins.test.ts`
Expected: FAIL.

- [ ] **Step 3: Vein geometry**

Create `src/geology/systems/veins.ts` with:

```ts
import { fbm2, valueNoise3 } from '../../world/noise';
import type { ColumnContext } from '../column';
import type { GeologyMeta } from '../model';
import { traceOffset } from '../structure';
import { clamp01, ss } from './helpers';
import type { Deposit } from './types';

/**
 * Per column, for a vein on fault segment d.host: s[0] the segment's slot in c.faults (−1 if absent),
 * s[1] dilation (1 to 2.5, from bends that open under the fault's strike-slip part), s[2] u along the segment.
 */
export function veinColumn(d: Deposit, g: GeologyMeta, c: ColumnContext, s: Float64Array): void {
  s[0] = -1;
  for (let k = 0; k < c.faults.count; k++)
    if (c.faults.index[k] === d.host) {
      const f = g.faults[d.host], u = c.faults.u[k];
      const slope = (traceOffset(f, u + 8) - traceOffset(f, u - 8)) / 16;
      s[0] = k;
      s[1] = 1 + 1.5 * clamp01((f.sense * slope) / 0.06);
      s[2] = u;
      return;
    }
}

/** Vein half-thickness at (u, y), m: w0 × tip-line taper × pinch and swell × dilation. */
export function veinHalf(d: Deposit, g: GeologyMeta, u: number, y: number, dilation: number): number {
  const f = g.faults[d.host];
  const e = 1 - (u / f.half) ** 2 - ((y - f.refY) / f.halfHeight) ** 2;
  if (e <= 0) return 0;
  return d.size * Math.sqrt(e) * Math.exp(0.7 * (2 * valueNoise3(u / 40, y / 40, 0.3, d.seed) - 1)) * dilation;
}

/** Ore shoot factor, 1 to 6: pipes in the vein plane plunging at data[0], data[1] metres wide. */
export function shootFactor(d: Deposit, g: GeologyMeta, u: number, y: number): number {
  const f = g.faults[d.host], phi = d.data[0];
  const across = u * Math.sin(phi) - (y - f.refY) * Math.cos(phi);
  return 1 + 5 * ss(0.62, 0.75, fbm2(across / d.data[1], 0.5, d.seed + 3, 2));
}
```

- [ ] **Step 4: Orogenic and epithermal**

Add to `veins.ts`, with names, signs, pathfinders (orogenic: "arsenic, tungsten, antimony, tellurium, boron, bismuth; low base metals"; epithermal: "arsenic, antimony, mercury, thallium, selenium above; zinc, lead, copper below") and zone meanings from the spec:

- **orogenic**: plan when composition `'rocky'`, tectonics ≥ 0.4, age ≥ 2 and some segment has `order === 1`. Hosts: second-order segments whose centre is within 1,500 m of a first-order segment (`traceDistance`), in index order, at most 4. Each: `x, z` the segment centre, `reach = hypot(f.half, 200)`, `host`, `y = f.refY`, `size = 0.6 + 1.9 × rand²`, `ores = ['gold']`, `data = [plunge (30 + 40 rand)° in radians, shoot width 20 + 180 rand]`. `column = veinColumn`. Cell: skip when `s[0] < 0`, `out.depth < 8` or not rock. `dist = |c.faults.s0[k] + y × c.faults.ds[k]|`, `hw = veinHalf(d, g, s[2], y, s[1])`. If `hw > 0 && dist < 2`: `VEIN_QUARTZ` when `hw >= 2`; `sh = shootFactor(…)`; gold at `(2 + 2 × valueNoise3(c.x / 10, y / 10, c.z / 10, seed + 1)) × sh × s[1] × min(1, 2 hw / 4)`, zone `sh > 2 ? 2 : 1`. Else if `dist < 6 hw + 12` (and `hw > 0`): `putHalo(wet && out.depth < 30 ? GOSSAN : PHYLLIC, wet && out.depth < 30 ? 4 : 3)` where `wet = g.params.water === 'ancient'`. `core` returns the nearest point on the vein: the query point moved across by `−s(y) / sin(dip)` along the segment's v axis.
- **epithermal**: plan when composition `'rocky'`, volcanism ≥ 0.4, age ≤ 2.5 and there are faults. Centre: the first arc pluton, else the planet centre. Hosts: up to 3 segments nearest that centre (`traceDistance`), any order. One boiling level for all: `yBoil = surfaceMin − (100 + 150 rand)`. Each: as orogenic, but `y = yBoil`, `size = 1 + 3 rand`, `ores = ['gold', 'silver', 'sulfur']`. Cell: same geometry; `rel = y − d.y`. In the vein: gold at `(3 + 3 n) × sh × fill` when `|rel| < 50`, zone 1; silver at `(3 + 4 n) × fill × (sh > 2 ? 1.5 : 1)` when `−160 < rel < −50`, zone 2; otherwise mark zone 3 (barren chalcedony) with `putHalo(out, d, out.material, 3)`. Halo: `dist < (5 hw + 15) × (1 + max(0, rel) / 100)` → `putHalo(PHYLLIC, 4)`; then sulfur at `4 + 6 n` (zone 5) where `out.depth < 40`, `rel > 0` and `valueNoise3(c.x / 12, y / 12, c.z / 12, seed + 6) > 0.5`.

- [ ] **Step 5: Melt sheet and kimberlite**

Create `src/geology/systems/bodies.ts`:

- **meltSheet**: plan when composition `'rocky'`, water `'none'`, impacts ≥ 0.6, age ≥ 3. One deposit, reach 0: basin radius `Rb = 6000 + 9000 rand`, basin centre at angle `a = 2π rand`, distance `Rb − (500 + 2500 rand)` from the planet centre (so its margin crosses the window); `y = surfaceMin − (20 + 60 rand)` (sheet top, restored height); `data = [Rb, T0 = 80 + 70 rand]`; `ores = ['nickel', 'pgm', 'moonglass']`. Column: `dist` to the basin centre; `s[0] = T0 × clamp01((Rb − dist) / 600)` (thickness, thinning to the margin); `s[1] = d.y + 10 × (fbm2(c.x / 400, c.z / 400, seed, 3) − 0.5)` (top); `s[2] = 50 × max(0, fbm2(c.x / 300, c.z / 300, seed + 1, 3) − 0.5)` (embayment depth); `s[3] = s[1] − s[0] − s[2]` (base). Cell: rock and `s[0] > 0`; with `yr = out.yr`: inside `s[3] < yr < s[1]` → `putHalo(IMPACT_MELT, 4)`; nickel at `6 + 8 n` (zone 1) when `yr − s[3] < 6` and `s[2] > 8`; moon glass at `5 + 18 × (n2 − 0.55)` (zone 3) when `s[1] − yr < 6` and `n2 = valueNoise3(c.x / 9, y / 9, c.z / 9, seed + 4) > 0.55`. Below, `s[3] − 40 < yr <= s[3]` with `|valueNoise3(c.x / 25, y / 25, c.z / 25, seed + 3) − 0.5| < 0.03` → platinum metals `5 + 7 n`, zone 2.
- **kimberlite**: plan when composition `'rocky'`, volcanism ≥ 0.4, age ≥ 1.8. `1 + floor(3 rand)` pipes at `margin + rand × (size − 2 margin)` with margin 300, each at least 800 m from the others (up to 10 tries, else skip); `r0 = 80 + 140 rand`, `richness = 0.3 + 0.9 rand`, `y = surfaceMax`, `reach = 1.15 r0 + 10`, `ores = ['corediamond']`, `data = [r0, richness]`. Column: `s[0] = hypot(c.x − d.x, c.z − d.z) / (1 + 0.24 × (valueNoise2(c.x / 60, c.z / 60, seed) − 0.5))`. Cell: rock; `r = max(25, r0 − (d.y − y) × 0.123)` (walls at 83°); inside `s[0] < r` → zone `out.depth < 30 ? 2 : 1` ("yellow ground" then "blue ground" diatreme), `putHalo(KIMBERLITE, zone)`, and `v = valueNoise3(c.x / 10, y / 10, c.z / 10, seed)`; `v > 0.82` → core diamond at `(3 + 60 × (v − 0.82)) × richness`. `core` returns `[d.x, y, d.z]`.

Register `veinSystems` and `bodySystems` in `index.ts`.

- [ ] **Step 6: Run the tests, the whole suite and tsc**

Run: `npx vitest run && npx tsc --noEmit`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add -A src tests
git commit -m "feat(geology): orogenic and epithermal veins with shoots, lunar impact melt sheet, kimberlite pipes"
```

---

### Task 8: Ice moons and metal asteroids

**Files:**
- Create: `src/geology/systems/icy.ts`, `src/geology/systems/metal.ts`
- Modify: `src/geology/systems/index.ts`
- Create tests: `tests/geology/worlds.test.ts`; modify `tests/geology/ice.test.ts`

**Interfaces:**
- Consumes: framework (Task 5); `veinColumn` (Task 7, for brine bands); `CRYO_ICE`, `STAINED_ICE`, `PALLASITE` (Task 2); cryo suites (Task 4).
- Produces: `icySystems = [cleanIce, clathrate, brineBands, cryoDikes]`, `metalSystems = [metal]`.

- [ ] **Step 1: Write the failing tests**

Create `tests/geology/worlds.test.ts`:

- **Ice moon** (ice-1005 on a 1024 m grid): the palette is a subset of `['water', 'salts', 'methane', 'ammonia', 'frostopal']` and contains water and methane; every `STAINED_ICE` cell belongs to a brine-band or cryo-dike deposit; sea salts only within 3 m of a fault segment's surface; ammonia only inside `CRYO_ICE`; frost opal only in `ICY_ROCK` within 15 m of a cryo intrusion.
- **Asteroid** (asteroid-1003): palette `['water', 'nickel', 'pgm', 'voidcrystal']` in table order (`water`, `nickel`, `pgm`, `voidcrystal`); `PALLASITE` only within 30 m below the top of the basement; void crystal only in pallasite; platinum metals only deeper than 250 m; water only in breccia.

Restore in `tests/geology/ice.test.ts` the palette expectation, now `toEqual(expect.arrayContaining(['water', 'methane']))`, and the tonnes checks by slot.

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/geology/worlds.test.ts tests/geology/ice.test.ts`
Expected: FAIL.

- [ ] **Step 3: Icy systems**

Create `src/geology/systems/icy.ts` (names, signs, pathfinders and zone meanings from the spec):

- **cleanIce**: plan when composition `'icy'`: up to two `ICE_CRUST` layers chosen at random, one deposit each, reach 0, host the layer, `ores = ['water']`. Column `s[0] = fbm2(c.x / 120, c.z / 120, seed, 3)`. Cell: host layer, rock, material `ICE_CRUST`: water at `(s[0] − 0.5) × 60 + (valueNoise3(c.x / 12, y / 6, c.z / 12, seed + 1) − 0.5) × 10`, zone 1.
- **clathrate**: plan when composition `'icy'` and the stack has `METHANE_ICE`; one deposit, reach 0, `ores = ['methane']`. Cell: rock, material `METHANE_ICE`: `v = valueNoise3(c.x / 20, y / 10, c.z / 20, seed)`, methane at `(v − 0.6) × 40` (the old rule), zone 1.
- **brineBands**: plan when composition `'icy'`: one deposit per fault segment, host its index, reach `f.half + 60`, `ores = ['salts']`, `size = 0`, `data = [0, 1]`. `column = veinColumn`. Cell: `s[0] >= 0`, rock, material `ICE_CRUST`, `METHANE_ICE` or `ICE`; inside the tip line (`1 − uu − ((y − refY) / halfHeight)² > 0`); `dist = |s(y)|`; `w = 10 + 20 × valueNoise3(s[2] / 80, y / 80, 0.4, seed)`; `dist < 3` and `n > 0.4` → `putHalo(STAINED_ICE, 1)` and salts at `5 + 7 n`; else `dist < w` → `putHalo(STAINED_ICE, 2)`.
- **cryoDikes**: plan when composition `'icy'` and some intrusion has suite `'cryo'`; one deposit, reach 0, `ores = ['ammonia', 'frostopal']`. Cell: `it = g.intrusions[out.intrusion]`, return unless `it?.suite === 'cryo'`. Inside a cryo dike (`it.kind === 'dike'`, `out.intrusionDist === 0`, material `CRYO_ICE`) with `n > 0.45` → ammonia at `4 + 13 × (n − 0.45)`, zone 1. `ICY_ROCK` with `out.intrusionDist < 15` and `n2 > 0.7` → frost opal at `5 + 25 × (n2 − 0.7)`, zone 2. `ICE_CRUST` or `METHANE_ICE` with `0 < out.intrusionDist < 10` → `putHalo(STAINED_ICE, 3)`.

- [ ] **Step 4: The metal body**

Create `src/geology/systems/metal.ts`:

- **metal**: plan when composition `'iron'`; one deposit, reach 0, `ores = ['water', 'nickel', 'pgm', 'voidcrystal']`. Column `s[0]` = top of the basement here (`g.stack.length ? c.bounds[g.stack.length − 1] : g.datum`). Cell: rock. `IRON_NICKEL`: if `out.yr > s[0] − 30` → `putHalo(PALLASITE, 1)` and, with `v = valueNoise3(c.x / 6, y / 6, c.z / 6, seed) > 0.78`, void crystal at `4 + 40 × (v − 0.78)`; return. Else `band = |valueNoise3(c.x / 60, y / 25, c.z / 60, seed + 1) − 0.5|`; `band < 0.06` → nickel at `4 + 100 × (0.06 − band)`, zone 2. Then, `out.depth > 250` and `v2 = valueNoise3(c.x / 14, y / 14, c.z / 14, seed + 2) > 0.85` → platinum metals at `3 + 8 × min(1, (out.depth − 250) / 250)`, zone 3. `BRECCIA` with `v3 = valueNoise3(c.x / 12, y / 12, c.z / 12, seed + 3) > 0.74` → water at `3 + 20 × (v3 − 0.74)`, zone 4.

Register both lists in `index.ts`.

- [ ] **Step 5: Run the tests, the whole suite and tsc**

Run: `npx vitest run && npx tsc --noEmit`
Expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add -A src tests
git commit -m "feat(geology): ice moon volatiles, brine bands and cryovolcanic dikes; asteroid metal body with pallasite"
```

---

### Task 9: Hints, the viewer and the generation report

**Files:**
- Create: `src/geology/hints.ts`
- Modify: `src/viewer/geoRender.ts`, `src/viewer/main.ts`, `src/viewer/table.ts`, `src/viewer/view3d.ts`, `scripts/gen.ts`
- Create tests: `tests/geology/hints.test.ts`; modify `tests/viewer/geoRender.test.ts`, `tests/planetgen/generate.test.ts`

**Interfaces:**
- Consumes: every system module's `name`, `signs`, `pathfinders`, `zones`, `core` (Tasks 5–8); `realGrade` (Task 1).
- Produces, from `src/geology/hints.ts`:
  - `HOST_HINTS: Partial<Record<number, string>>`
  - `interface CellStory { system: string | null; zone: string | null; meaning: string | null; direction: string | null; pathfinders: string | null; host: string | null; indicator: string | null }`
  - `cellStory(g: GeologyMeta, info: CellInfo, x: number, y: number, z: number): CellStory`
  - `compass(dx: number, dz: number): string` (+x east, −z north, as the map draws them)
- `CellDescription` gains `story: CellStory`; `LogEntry.system: string | null`; `columnLog(g, vol, heights, x, z, palette)`

- [ ] **Step 1: Write the failing tests**

Create `tests/geology/hints.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { GRANITE, LEUCOGRANITE, GABBRO } from '../../src/geology/materials';
import { HOST_HINTS, compass } from '../../src/geology/hints';

describe('host rock hints', () => {
  it('teach the real rules, including that plain granite is mostly barren', () => {
    expect(HOST_HINTS[GRANITE]).toMatch(/mostly barren/i);
    expect(HOST_HINTS[LEUCOGRANITE]).toMatch(/tin/i);
    expect(HOST_HINTS[GABBRO]).toMatch(/nickel/i);
  });
  it('name compass directions with north at −z', () => {
    expect(compass(0, -10)).toBe('north');
    expect(compass(10, 0)).toBe('east');
    expect(compass(10, 10)).toBe('south-east');
  });
});
```

and a test that finds a cell in a porphyry's phyllic halo on the giant planet used in `tests/geology/magmatic.test.ts` (zone 3), calls `cellStory`, and checks: `system` is `'Porphyry copper'`, `zone` is `'phyllic (pyrite) halo'`, and the direction names the compass point within 10° of the bearing from the cell to the stock centre (parse the compass word back to an angle, or test the helper that computes the bearing directly).

In `tests/viewer/geoRender.test.ts`: `describeCell` returns a `story` with a non-null `host` line for a granite cell, and `columnLog` names the system on an ore run.

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/geology/hints.test.ts tests/viewer/geoRender.test.ts`
Expected: FAIL.

- [ ] **Step 3: Write `src/geology/hints.ts`**

- `HOST_HINTS`: one line per rock, from the spec (section 3 and 10.1). At least: `GRANITE` ("Plain granite or gneiss: mostly barren. Ore needs a system: an intrusion, a fault with fluids, or a special layer."), `LEUCOGRANITE` (tin and tungsten in its top and roof veins; lithium pegmatites around it; uranium where faults cut it), `INTRUSION` (porphyry: copper, molybdenum and gold in shells around its top; follow green, then bleached, then pink), `GABBRO` and `PERIDOTITE` (nickel-copper sulfide at the base, platinum metals below it, chromite seams in peridotite), `DOLERITE` (fills a fracture; mostly barren, marks the fracture system), `LIMESTONE` (skarn where an intrusion touches it: iron by gabbro, copper by porphyry, tungsten by pale granite), `BIF`, `SALT`, `POTASH`, `SANDSTONE` (a groundwater redox front can carry uranium), `BASALT`, `KIMBERLITE`, `IMPACT_MELT`, `PALLASITE`, `ICE_CRUST`, `CRYO_ICE`, and every alteration rock (its zone meaning in general terms, for example `GOSSAN`: "An iron oxide cap left where water washed sulfides away: a sulfide body lies below.").
- `compass(dx, dz)`: the eight-point name of the bearing, +x east and −z north.
- `cellStory(g, info, x, y, z)`: `host = HOST_HINTS[info.material] ?? null`. When `info.deposit >= 0`: the deposit's module gives `system = m.name`, `zone = m.zones[info.zone − 1]?.name`, `meaning` likewise, `pathfinders = 'Pathfinders: ' + m.pathfinders`; if `m.core` returns a point, `direction` is "about N m to the X" (horizontal distance rounded to 10 m; "directly" when under 30 m) plus "and deeper, near D m below the surface" or "and shallower" when the core is more than 20 m lower or higher, where depth uses `info.depth + (y − coreY)`. When the cell holds no deposit, look for the nearest deposit whose `reach` covers (x, z) and whose module has `core`, and say "Inside the reach of a <system>; its core is …" only for porphyry and kimberlite (the systems whose halo or indicators reach that far). `indicator`: within 2,500 m of a kimberlite deposit and `info.cover === COVER.regolith` → "Pyrope garnet and chrome diopside grains in the soil: a kimberlite pipe within a few kilometres."

- [ ] **Step 4: The viewer**

- `describeCell` (geoRender): evaluate the cell as today, then `story = cellStory(g, info, x, y, z)`; keep `ore` with the real grade from Task 1.
- `columnLog(g, vol, heights, x, z, palette)`: for each ore run, evaluate the cell at the run's richest depth (one `prepareColumn` per log) and set `system` to "<system name>, <zone name>"; the log line reads "Copper up to grade 12 · Porphyry copper, potassic ore shell".
- `main.ts`: the hover card shows the system and zone, its meaning, direction, host line, pathfinders and indicator when present, each on its own line in muted text. The planet panel gets a "Deposit systems" list: each kind's name with its count and commodity dots.
- `table.ts`: the resources tab gets a "Found in" column: names of the systems whose deposits list that commodity.
- `view3d.ts`: `open` takes a `describe?: (x: number, y: number, z: number) => string | null` callback; the ore hover adds its result (main passes one that returns `"<system>, <zone>"` from `describeCell`).
- `scripts/gen.ts`: a `systems:` line, for example `systems: porphyry ×1, skarn ×2, orogenic ×3, placer, laterite`, and the ore line per commodity from Task 1.

- [ ] **Step 5: Determinism on every type**

Append to `tests/planetgen/generate.test.ts`:

```ts
  it('gives the same bytes twice on every type with real geology', async () => {
    for (const id of PLANET_TYPE_IDS) {
      const a = generatePlanet(5, id, { grid: { size: 512, spacing: 8 }, depth: 80, generatedAt: 'x' });
      const b = generatePlanet(5, id, { grid: { size: 512, spacing: 8 }, depth: 80, generatedAt: 'x' });
      expect(firstDiff(await planetToBlob(a), await planetToBlob(b))).toBe(-1);
    }
  });
```

(use the blob helper the file already uses; import `firstDiff` from `../helpers`).

- [ ] **Step 6: Run the tests, the whole suite, tsc and the build**

Run: `npx vitest run && npx tsc --noEmit && npm run build`
Expected: all pass.

- [ ] **Step 7: Time one planet locally**

Run: `npm run gen -- --type storm --seed 1002 --out <scratch folder>` (or the script's equivalent option; if it only writes to `./planets/`, run it there; the folder is git-ignored). Report the "generated in" time and file size. If it is over the budget in the Global Constraints, profile `buildTiles` with `node --cpu-prof` and report the top functions before going further.

- [ ] **Step 8: Commit**

```bash
git add -A src scripts tests
git commit -m "feat(viewer): name deposit systems, zones, host rocks, directions and pathfinders in the inspector, drill log and tables"
```

---

### Task 10: Regenerate, browser check, docs, push (controller)

The controller runs this task: it needs the browser, the real GPU path and the artifact tools. Any code change found here goes to one fix subagent with exact values, which commits it.

- [ ] **Step 1: Regenerate the development planets and time them.** Run, one at a time:

```bash
npm run gen -- --type moon --seed 1001
npm run gen -- --type storm --seed 1002
npm run gen -- --type asteroid --seed 1003
npm run gen -- --type giant --seed 1004
npm run gen -- --type ice --seed 1005
```

Check each "generated in" against the budget in the Global Constraints, and note the file size, the systems line, the palette and the tonnes per commodity. If any planet is over budget or its blob grew more than 30% over project 2's size, profile before going on.
- [ ] **Step 2: Check what each planet holds.** The moon has the regolith system and moon glass in its palette (if its melt sheet came out); the storm world has at least one of porphyry, orogenic or skarn and at most 15 commodities; the asteroid's palette is water, nickel, platinum metals and void crystal; the giant has a porphyry; the ice moon has water and methane. Note anything missing with the seed's parameters (age, volcanism, tectonics, water) that explain it.
- [ ] **Step 3: Browser check with Playwright screenshots.** With `npm run dev` running, open `/viewer.html` on the real GPU path (headed Chrome on the laptop GPU, not SwiftShader). Take screenshots into the scratchpad:
  - storm-1002 map with the Alteration halos layer on (a porphyry's rings, vein halo lines);
  - storm-1002 and giant-1004 3D view over a halo at the surface (bleached, green and pink ground; a gossan crop; regolith tinted over a halo);
  - a section through the porphyry (potassic, phyllic and propylitic shells, the ore shell, the gossan and blanket where present) and a depth slice in ore mode at its ore depth;
  - a section across a fault cliff showing the relay between two segments, and the map with the Landforms layer showing curved, overlapping fault traces;
  - a section across a dike showing pinch and swell;
  - the hover card on a phyllic cell (system, zone, meaning, direction, pathfinders) and on plain granite (the "mostly barren" line);
  - ice-1005 3D view of stained ice along a fault; asteroid-1003 section through the pallasite zone; moon-1001 drill log through regolith with helium-3.
  Check the browser console has no errors.
- [ ] **Step 4: Publish the screenshots as an artifact page** with one short caption each, and show the link to the user.
- [ ] **Step 5: Docs.** In `docs/design/real-geology.md`, section 12, add the measured generation times, file sizes and each planet's systems and palette. In `README.md`: in the planet paragraph, say ore comes from real deposit systems (porphyry copper, skarn, tin granite, magmatic nickel, orogenic and epithermal gold, banded iron, evaporites, laterite, placers, a lunar melt sheet, kimberlite pipes, ice moon volatiles and an asteroid metal core), with real commodities and six exotics; that faults and dikes are curved and segmented; that halos colour the rock and the ground; in the viewer paragraph, mention the Alteration halos layer and that the inspector names each system, its zone, the direction to its core and its pathfinders; update the `npm run gen` line (systems and commodities) and say blobs from before this change (format version 3) must be generated again. In `docs/design/underground-geology.md`, under section 5 step 5, add one line: "Replaced by [real-geology.md](real-geology.md): ore comes from deposit systems with halos, and resources are real commodities." In `docs/design/space-mining-game.md`, section 5.1's resource sentence, point to real-geology.md section 7.
- [ ] **Step 6: Final checks and push.** Run `npx vitest run && npx tsc --noEmit && npm run build`, commit the docs with `docs: real geology in the README, measured generation`, then `git push origin main`.

---

## Self-review

- **Spec coverage:** faults (spec 4) → Task 3; intrusions and dikes (5) → Task 4; systems and erosion level (6) → Tasks 5–8, with the porphyry detail (6.4) in Task 6 and veins (6.5) in Task 7; commodities and exotics (7) → Task 1 and the systems; ore byte and palette (8) → Tasks 1 and 5; rocks and halos (9) → Task 2 plus each system's halo; hints, drill log, tables, 3D view (10) → Tasks 1 and 9; versions (11) → Task 1; speed (12) → Tasks 9 and 10; testing (13) → every task, browser check in Task 10.
- **Names used across tasks:** `FaultSegment`, `FaultColumn`, `prepareFaults`, `traceOffset`, `traceDistance` (Task 3) are what Tasks 4, 5, 7 and 8 import. `Suite`, `intrusionMaterial`, `CellInfo.intrusion` (Task 4) are what Task 6 reads. `Deposit`, `DepositDraft`, `SystemModule`, `putOre`, `putHalo`, `isRock`, `NO_HALO`, `SCRATCH`, `COVER` (Task 5) are what Tasks 6–9 use. `OrePalette`, `commoditiesOf`, `tierTonnes` (Task 1) are what Task 9 extends.
- **Temporary code:** `LEGACY_ORE` and `ColumnContext.legacy` exist only between Tasks 1 and 5; Task 5 removes them.
