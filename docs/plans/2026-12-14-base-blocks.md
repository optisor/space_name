# Base, part 1b: building from the planet's own blocks — implementation plan

**Goal:** dwellings built block by block from the planet's own ground: three new sealing blocks (brick, glass, cut
stone) made by a builder unit the lander unloads, airlock hatches set into walls, rooms found by a flood fill that
fill with the base's oxygen once nothing leaks, a live leak marker and room status while building, and machines and
hatches placed from a starter kit. The habitat, corridor and airlock modules of base part 1 go, and old saves give
their cost back.

**Architecture:** pure modules (no Three.js) hold every rule and are unit tested: `src/geology/materials.ts` (the
three blocks and `seals`), `src/data/recipes.ts` (what the builder takes and gives), `src/game/builderUnit.ts` (queue,
jobs, inputs, tray, where it is unloaded, JSON), `src/game/rooms.ts` (the flood fill over a cell query: closed, the
leak cell, the volume) and `src/game/base.ts` (machines, hatches, the kit, the builder, rooms' fill and air, hatch
placing, the old-save conversion, JSON). Drawing lives apart: `src/game/moduleModels.ts` (the hatch model),
`src/game/builderView.ts` (the builder unit's model), `src/game/baseView.ts` (hatches with their screens, the leak
marker) and `src/game/builderScreen.ts` (the HTML builder screen with block pictures). The session wires the
builder's arrival, E at the builder and at a hatch, rechecks, breathing in rooms and saving; build mode places
machines and hatches from the kit. The habitat, corridor and airlock code is taken out last, once nothing uses it.

**Tech Stack:** TypeScript, Three.js 0.171, Vite, Vitest, IndexedDB saves (through `GameSaves`).

**Spec:** [docs/design/base-blocks.md](../design/base-blocks.md) (binding). It reworks
[base.md](../design/base.md) and its plan [2026-12-14-base.md](2026-12-14-base.md); the air, water and power chain of
base.md 3 is unchanged.

## Global Constraints

- Nothing about how the work was produced, anywhere: not in commits, code, comments or docs; no `Co-Authored-By`
  or "Generated with" lines; no folders named after tools.
- Stage files by name (`git add <file> <file>`); never `git add -A` or `git add .`.
- Commit messages in the repo's style: `feat(game): ...`, `fix(game): ...`, `docs: ...`.
- Every new number in `src/data/tuning.ts` under `base` (recipes' counts and times in `src/data/recipes.ts`, as
  module sizes live in `src/data/modules.ts`); model shapes and colours stay in the model files.
- `src/data/recipes.ts`, `src/game/builderUnit.ts`, `src/game/rooms.ts`, `src/game/base.ts`, `src/game/baseShape.ts`
  never import Three.js. Three.js files keep logic out and get smoke tests that build them in node.
- New block codes 53 brick, 54 glass, 55 cut stone. No generator writes them.
- Unknown cells (ground not loaded) count as solid for walking; a room check that meets one keeps the room's last
  state.
- Items and choosable elements are pictures (block pictures on the builder screen and on the HUD, machine and hatch
  pictures on the build strip), rendered with the existing offscreen `Stage`; names only in tooltips (`title`).
- No lights or material variants are added during play. The builder unit, the hatch and the leak marker use the
  session's one `ModelMaterials` set or a see-through `MeshBasicMaterial` like the ghost's, go in under the key
  `'figure'` (`MODULE_KEY`), and are in the scene, visible, when `PlanetScene.warmShaders()` runs, then hidden.
- No per-frame allocation in the walking hot path (`BaseShape.solid`).
- `npx tsc --noEmit` and `npx vitest run` pass at the end of every task; `npm run build` after tasks touching the
  page.
- Real-GPU browser checks only in Chrome started with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` (never
  swiftshader). Frames hold 60 with vsync on.

## Plan rulings

Where the spec is silent: what was decided, why, and what it costs if wrong.

1. Ruling: a room's flood fill reads a cell as solid when its centre is solid (a placed block, or untouched natural
   ground whose centre sample is solid), empty when broken or when its centre is air — one natural sample per cell,
   not the 27 a block-info query takes — so the immediate recheck on every block placed or dug costs a few
   milliseconds — a cell whose cube holds a sliver of ground but whose centre is air lets air through, so a wall of
   natural ground can leak where a block could not be placed.
2. Ruling: closed hatch cells answer `HATCH_CELL` and seal; a hatch is always closed for sealing, cycling included
   (it is an airlock) — the spec has no venting — none.
3. Ruling: machines' and the builder's footprints are empty air to the fill; they are outside things and blocks
   cannot be placed into them anyway — a machine standing inside a room cannot plug a gap.
4. Ruling: a fill that escapes keeps searching (breadth first, up to `room.searchMax` = 40,000 cells) for the first
   cell 24 steps out; cut short, the deepest cell reached stands in — the spec's rule needs a cell 24 m out — a leak
   marker deep in a huge cave may sit nearer than 24 m.
5. Ruling: while the fill is still under 1,500 cells an unloaded cell makes the check "unknown" (the room keeps its
   last state); once it has escaped, unloaded cells count as walls — so a leaking room at the edge of loaded ground
   still shows a leak — none.
6. Ruling: when the fill escapes, the escape-path leak is shown, not a loose boundary cell met on the way; a loose or
   porous boundary cell is the leak only of a fill that stays under the limit — a gap is the bigger fault — a room
   with both shows the gap first, the floor next.
7. Ruling: a hatch face against a solid cell opens onto no room (neither closes nor leaks); a hatch with no closed
   side shows the leak found on its first leaking side — none.
8. Ruling: two hatch sides that reach the same cells are one room, keyed by the first hatch side (lowest id, front
   before back) that found it; a room's fill is kept across rechecks while it stays closed (held to its new volume)
   and saved by that key — a room re-keyed after its first hatch is taken loses its fill.
9. Ruling: "sealed" in the room status means closed and full; closed and not full is "filling"; closed with an empty
   store and not full is "No oxygen to fill the room" — the spec's three words — none.
10. Ruling: the room status line ("Room: sealed", "Room: filling 60%", "Room: leaks (4 m)", "No oxygen to fill the
    room") is the HUD's one room line and is also the spec's "Room leaks here" line; it shows for the nearest hatch
    within 24 m — two lines saying the same would crowd the crosshair — the words "Room leaks here" do not appear.
11. Ruling: the leak marker outlines the whole leak cell (for a loose boundary cell, that cell; for an escape, the
    path cell) — a face-only marker is harder to see — none.
12. Ruling: the jetpack is off only in a full room, where you breathe base air (spec wording); the helmet lamp stays
    on everywhere outside the lander — none.
13. Ruling: build mode opens anywhere on foot, inside rooms too — rooms are made of blocks you stand among — none.
14. Ruling: the builder unit takes from the backpack only while you are within its 3 m reach, from the mule while
    the mule is within `gear.muleReach` of it, and from the hold while it is within 30 m of the lander (always, as it
    is unloaded 6 m away) — inputs are taken when a job starts, perhaps while you are away — a queue waits for you
    if it only had backpack blocks.
15. Ruling: a recipe's two inputs may be mixed (one sand and one regolith make glass); within a source, stacks are
    taken in their order — none.
16. Ruling: a waiting job does not hold the queue: the first queued job whose inputs are at hand starts; the queue
    holds at most 99 jobs; a "Clear queue" button drops the waiting jobs (the running one finishes) — a queue of
    glass for which no sand ever comes would otherwise block bricks forever — one button not in the spec.
17. Ruling: "Make all" queues as many as the inputs at hand now would make, not counting jobs already queued — none.
18. Ruling: "light stone" is a solid block of hardness 2, not porous, holding no water, not made by the builder, plus
    siltstone by name: siltstone, shale, limestone, breccia, carbon-rich rock and kimberlite. "No ore" means ore
    lumps are never taken (blocks carry none) — carbon-rich rock is in by the rule though the spec does not name it.
19. Ruling: the builder runs only while the visit is open and not paused, in real seconds — no offline progress.
20. Ruling: the builder stands on the nearest cell within 2 m of the point 6 m from the lander on its door side (+z)
    whose ground under its corners slopes under 20°, at least 5 m from the lander; if none, the least sloped; it
    stands at the highest ground under it, its front (tray) toward the lander — none.
21. Ruling: the builder keeps the blocks round and under it whole, as a machine does (protect margin 0.5 m, 2 m down,
    1 m up); a hatch keeps only its own two cells — so walls may be dug next to a hatch — a hatch may hang in the air
    once its wall is dug away.
22. Ruling: a hatch stands in the empty cell in front of the aimed face (where a block would go), its upper cell
    above; its front faces the player (the grid direction nearest the view, reversed); the wheel turns it a quarter;
    it needs something under its lower cell ("Needs ground under it"), both cells empty and clear of machines, the
    builder, the lander's 5 m and anyone standing ("Blocked"), and the 150 m range — none.
23. Ruling: free building places machines and hatches without taking them from the kit, and taking back one placed
    free gives nothing to the kit (each piece remembers `fromKit`) — as base part 1's free building — none.
24. Ruling: crossing a hatch holds you still for the 2 s, then puts your feet 1.5 m out from the far face at the
    hatch's floor; it is refused with "No room to stand beyond the hatch" when your body would not fit there — none.
25. Ruling: the old-save refund goes into a base store `owed` (no limit), moved into the hold whenever it fits (at the
    start of a visit and every step); old machines carry over as from the kit, their old cost not refunded; the converted base gets the
    starter kit less the machines already standing — the hold may be too full for 2 t of habitat at once — nothing is
    lost, but it arrives over time.
26. Ruling: a leaking block is any solid block that does not seal; placing one is refused when it borders (6-connected)
    or would fill a cell of any closed room (filling or full) — the spec's "borders a cell of that room" — a leaking
    block cannot be used for furniture inside a room.
27. Ruling: rooms are first checked once the ground under every hatch is loaded; until then the saved fills stand —
    a recheck against unloaded ground would vent every saved room — none.
28. Ruling: glass is drawn with the ice pattern; no gloss (the terrain shader has one roughness for all slots) — a
    gloss term would change the terrain shader — glass looks matte until its own pass.
29. Ruling: brick and cut stone use the polygons pattern (masonry joints) — none.
30. Ruling: the hatch screen is drawn on each face whose side is a closed room, hidden otherwise — none.

## Files

| File | Change |
|---|---|
| `src/geology/materials.ts` | BRICK, GLASS, CUT_STONE; `MADE_BLOCKS`, `LOOSE`, `seals` |
| `src/data/densities.ts`, `src/render/presets.ts` | their densities and patterns |
| `src/data/recipes.ts` | new: recipes, `LIGHT_STONE`, `accepts` |
| `src/data/tuning.ts` | `base.builder`, `base.hatch`, `base.room`, `base.leak`; old module numbers removed in Task 10 |
| `src/data/modules.ts` | `BuildKind`, `BUILD_KINDS`, `BUILD_NAMES`, `STARTER_KIT`, `LEGACY_KINDS`; habitat, corridor, airlock removed in Task 10 |
| `src/game/builderUnit.ts` | new: `BuilderUnit`, `builderSpot`, `canMake` |
| `src/game/rooms.ts` | new: `checkRoom`, `worldCells`, `cellKey` |
| `src/game/base.ts`, `src/game/baseShape.ts` | hatches, kit, builder, rooms, `owed`, JSON v2, `planHatch`, `pickHatch`; old code out in Task 10 |
| `src/game/moduleModels.ts`, `src/game/builderView.ts`, `src/game/baseView.ts` | hatch model, builder model, hatch views and leak marker |
| `src/game/itemIcons.ts` | `makeBlockIcons`, `makeBuildIcons` |
| `src/game/builderScreen.ts`, `src/game/game.css` | new: the builder screen |
| `src/game/session.ts`, `src/game/hud.ts`, `src/main.ts` | wiring, room line, chosen-block picture with the leaks badge |
| `src/game/buildMode.ts`, `src/data/keys.ts` | strip of four with kit counts, hatch ghost, keys 1 to 4 |
| `src/game/baseCost.ts` | only `refund`, `takeIce`, `waterOf` stay (Task 10) |

## Tuning (Task 2 adds these under `base`)

```ts
    builder: { size: [2, 1.6, 1.4], reach: 3, fromLander: 6, search: 2, maxSlope: 20, landerReach: 30, queueMax: 99 }, // m (w, h, d), m, m, m, degrees, m, jobs
    hatch: { size: [1, 2, 1], reach: 2, out: 1.5, screenSize: [0.5, 0.32] }, // m: the hatch, E reach from a face, where you stand after crossing, its face screen
    room: { maxCells: 1500, leakSteps: 24, sky: 40, searchMax: 40000, o2PerM3: 0.3, fillM3PerS: 4, near: 24, leakShow: 20, refillReach: 2 },
    leak: { color: 0xff3b30, low: 0.25, high: 0.9, hz: 1.5, bar: 0.05 }, // the marker: opacity range, pulses a second, bar thickness m
```

---

### Task 1: The three blocks and what seals

Spec 2. Pure.

**Files:** modify `src/geology/materials.ts`, `src/data/densities.ts`, `src/render/presets.ts`; test
`tests/geology/madeBlocks.test.ts`.

**Interfaces**

Consumes: nothing new.

Produces:
```ts
// src/geology/materials.ts
export const BRICK = 53, GLASS = 54, CUT_STONE = 55;
export const MADE_BLOCKS: ReadonlySet<number>;   // the three
export const LOOSE: ReadonlySet<number>;         // REGOLITH, SAND, TALUS, GRAVEL
export function seals(id: number): boolean;      // solid, not porous, not loose; false for unknown ids
```

- [ ] **Step 1: Write the failing test**

`tests/geology/madeBlocks.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { density } from '../../src/data/densities';
import {
  AIR, BASALT, BRICK, CUT_STONE, GLASS, GOSSAN, GRANITE, GRAVEL, ICE, LATERITE, LOOSE, MADE_BLOCKS, MATERIALS, METHANE_ICE,
  REGOLITH, SAND, SANDSTONE, SHALE, TALUS, WATER, material, seals,
} from '../../src/geology/materials';
import { MATERIAL_LOOKS, PATTERN } from '../../src/render/presets';

describe('made blocks', () => {
  it('adds brick, glass and cut stone after gravel with the spec colours and hardness', () => {
    expect([BRICK, GLASS, CUT_STONE]).toEqual([53, 54, 55]);
    expect(material(BRICK)).toMatchObject({ name: 'Brick', color: 0xa4553a, hardness: 2, solid: true, porous: false, cap: true });
    expect(material(GLASS)).toMatchObject({ name: 'Glass', color: 0xcfe8f2, hardness: 2, solid: true, porous: false, cap: true });
    expect(material(CUT_STONE)).toMatchObject({ name: 'Cut stone', color: 0xd8d0bc, hardness: 2, solid: true, porous: false, cap: true });
    expect([...MADE_BLOCKS]).toEqual([BRICK, GLASS, CUT_STONE]);
  });

  it('weighs them as the spec says', () => {
    expect([density(BRICK), density(GLASS), density(CUT_STONE)]).toEqual([1.8, 2.5, 2.3]);
  });

  it('draws glass like ice and brick and cut stone with joints', () => {
    expect(MATERIAL_LOOKS[GLASS].pattern).toBe(PATTERN.ice);
    expect(MATERIAL_LOOKS[BRICK].pattern).toBe(PATTERN.polygons);
    expect(MATERIAL_LOOKS[CUT_STONE].pattern).toBe(PATTERN.polygons);
  });
});

describe('what seals', () => {
  it('seals solid blocks that are neither loose nor porous', () => {
    for (const id of [BRICK, GLASS, CUT_STONE, BASALT, GRANITE, SHALE, ICE]) expect(seals(id), material(id).name).toBe(true);
  });

  it('leaks through loose and porous blocks, and is never asked of air or water', () => {
    expect([...LOOSE]).toEqual([REGOLITH, SAND, TALUS, GRAVEL]);
    for (const id of [REGOLITH, SAND, TALUS, GRAVEL, SANDSTONE, METHANE_ICE, GOSSAN, LATERITE]) expect(seals(id), material(id).name).toBe(false);
    expect(seals(AIR)).toBe(false);
    expect(seals(WATER)).toBe(false);
    expect(seals(999)).toBe(false);
  });

  it('agrees with the material flags for every material', () => {
    for (const m of Object.values(MATERIALS)) expect(seals(m.id)).toBe(m.solid && !m.porous && !LOOSE.has(m.id));
  });
});
```

- [ ] **Step 2: Run it and see it fail**

Run: `npx vitest run tests/geology/madeBlocks.test.ts`
Expected: FAIL (`BRICK` is not exported).

- [ ] **Step 3: Implement**

`src/geology/materials.ts`: after the line `export const CRYO_ICE = 49, STAINED_ICE = 50, PALLASITE = 51, GRAVEL = 52;` add
```ts
/** Blocks the builder unit makes (base part 1b, 2): never written by a generator. */
export const BRICK = 53, GLASS = 54, CUT_STONE = 55;
```
In the `MATERIALS` list, after `def(GRAVEL, ...)` add
```ts
    def(BRICK, 'brick', 'Brick', 0xa4553a, 2, { cap: true }),
    def(GLASS, 'glass', 'Glass', 0xcfe8f2, 2, { cap: true }),
    def(CUT_STONE, 'cutstone', 'Cut stone', 0xd8d0bc, 2, { cap: true }),
```
After `ALTERATION` add
```ts
/** The builder unit's blocks (base part 1b, 2). */
export const MADE_BLOCKS: ReadonlySet<number> = new Set([BRICK, GLASS, CUT_STONE]);
/** Loose blocks: air passes between their grains (base part 1b, 2). */
export const LOOSE: ReadonlySet<number> = new Set([REGOLITH, SAND, TALUS, GRAVEL]);

/** Whether a solid cell of this material holds air (base part 1b, 2): solid, neither loose nor porous. */
export function seals(id: number): boolean {
  const m = MATERIALS[id];
  return !!m && m.solid && !m.porous && !LOOSE.has(id);
}
```

`src/data/densities.ts`: add `BRICK, CUT_STONE, GLASS` to the import and to `DENSITY`:
```ts
  [BRICK]: 1.8, [CUT_STONE]: 2.3, [GLASS]: 2.5,
```

`src/render/presets.ts`: add `BRICK, CUT_STONE, GLASS` to the materials import and to `PATTERN_OF`:
```ts
  [BRICK]: PATTERN.polygons, [GLASS]: PATTERN.ice, [CUT_STONE]: PATTERN.polygons,
```

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/geology tests/data tests/render && npx tsc --noEmit`
Expected: PASS (the existing "every solid material has a density" and "a look for every material" tests cover the new
codes).

- [ ] **Step 5: Commit**

```bash
git add src/geology/materials.ts src/data/densities.ts src/render/presets.ts tests/geology/madeBlocks.test.ts
git commit -m "feat(game): brick, glass and cut stone blocks, and which blocks seal"
```

---

### Task 2: The builder's recipes and the new tuning

Spec 3 (recipes table, what it takes) and the numbers of spec 3 to 5. Pure.

**Files:** create `src/data/recipes.ts`; modify `src/data/tuning.ts` (add the four entries of "Tuning" above inside
`base`, after `recheck`); test `tests/data/recipes.test.ts`.

**Interfaces**

Consumes: `BRICK`, `GLASS`, `CUT_STONE`, `MADE_BLOCKS`, `MATERIALS` (Task 1); `waterShare` from
`src/data/modules.ts`.

Produces:
```ts
// src/data/recipes.ts
export type RecipeId = 'brick' | 'glass' | 'cutStone';
export const RECIPE_IDS: readonly RecipeId[];               // card order
export const isRecipeId: (v: unknown) => v is RecipeId;
export interface Recipe { id: RecipeId; output: number; count: number; takes: readonly number[]; seconds: number }
export const RECIPES: Readonly<Record<RecipeId, Recipe>>;
export function lightStone(id: number): boolean;
export const LIGHT_STONE: readonly number[];
export function accepts(r: RecipeId, material: number): boolean;
// src/data/tuning.ts
TUNING.base.builder, TUNING.base.hatch, TUNING.base.room, TUNING.base.leak   // as in "Tuning"
```

- [ ] **Step 1: Write the failing test**

`tests/data/recipes.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { waterShare } from '../../src/data/modules';
import { LIGHT_STONE, RECIPES, RECIPE_IDS, accepts, isRecipeId, lightStone } from '../../src/data/recipes';
import { TUNING as T } from '../../src/data/tuning';
import {
  BASALT, BRECCIA, BRICK, CARBONACEOUS, CUT_STONE, GLASS, GRANITE, GRAVEL, ICE, ICY_ROCK, IRON_NICKEL, KIMBERLITE,
  LIMESTONE, REGOLITH, SAND, SANDSTONE, SHALE, SILTSTONE, TALUS, material,
} from '../../src/geology/materials';

describe('recipes', () => {
  it('has the spec table', () => {
    expect(RECIPE_IDS).toEqual(['brick', 'glass', 'cutStone']);
    expect(RECIPES.brick).toMatchObject({ output: BRICK, count: 2, seconds: 8 });
    expect(RECIPES.glass).toMatchObject({ output: GLASS, count: 2, seconds: 12 });
    expect(RECIPES.cutStone).toMatchObject({ output: CUT_STONE, count: 1, seconds: 5 });
    expect(RECIPES.brick.takes).toEqual([REGOLITH, SAND, TALUS, GRAVEL]);
    expect(RECIPES.glass.takes).toEqual([SAND, REGOLITH, SANDSTONE]);
    expect(isRecipeId('glass')).toBe(true);
    expect(isRecipeId('steel')).toBe(false);
  });

  it('takes light stone: hardness 2, not porous, no water, not made, and siltstone by name', () => {
    expect(LIGHT_STONE).toEqual([SILTSTONE, SHALE, LIMESTONE, BRECCIA, CARBONACEOUS, KIMBERLITE]);
    expect(RECIPES.cutStone.takes).toEqual(LIGHT_STONE);
    for (const id of [SANDSTONE, ICY_ROCK, BASALT, GRANITE, BRICK, CUT_STONE, ICE]) expect(lightStone(id), material(id).name).toBe(false);
  });

  it('takes only regolith-class and light stone: hardness 1 to 2, no water, never metal', () => {
    for (const r of RECIPE_IDS) {
      for (const id of RECIPES[r].takes) {
        const m = material(id);
        expect(m.hardness, m.name).toBeGreaterThanOrEqual(1);
        expect(m.hardness, m.name).toBeLessThanOrEqual(2);
        expect(waterShare(id), m.name).toBe(0);
      }
    }
    expect(accepts('brick', SAND)).toBe(true);
    expect(accepts('brick', SANDSTONE)).toBe(false);
    expect(accepts('glass', SANDSTONE)).toBe(true);
    expect(accepts('cutStone', IRON_NICKEL)).toBe(false);
  });

  it('has the new base tuning', () => {
    expect(T.base.builder).toMatchObject({ reach: 3, fromLander: 6, maxSlope: 20, landerReach: 30 });
    expect(T.base.builder.size).toEqual([2, 1.6, 1.4]);
    expect(T.base.hatch).toMatchObject({ reach: 2, out: 1.5 });
    expect(T.base.room).toMatchObject({ maxCells: 1500, leakSteps: 24, sky: 40, o2PerM3: 0.3, fillM3PerS: 4, near: 24, leakShow: 20, refillReach: 2 });
  });
});
```

- [ ] **Step 2: Run it and see it fail**

Run: `npx vitest run tests/data/recipes.test.ts`
Expected: FAIL (`src/data/recipes.ts` does not exist).

- [ ] **Step 3: Implement**

`src/data/recipes.ts`:
```ts
import { BRICK, CUT_STONE, GLASS, GRAVEL, MADE_BLOCKS, MATERIALS, REGOLITH, SAND, SANDSTONE, SILTSTONE, TALUS } from '../geology/materials';
import { waterShare } from './modules';

/** The builder unit's recipes (base part 1b, 3), in the order its cards show them. */
export type RecipeId = 'brick' | 'glass' | 'cutStone';
export const RECIPE_IDS: readonly RecipeId[] = ['brick', 'glass', 'cutStone'];
export const isRecipeId = (v: unknown): v is RecipeId => typeof v === 'string' && (RECIPE_IDS as readonly string[]).includes(v);

export interface Recipe {
  id: RecipeId;
  /** The block made. */
  output: number;
  /** Blocks taken per block made, any mix of `takes`. */
  count: number;
  /** Block materials it takes. */
  takes: readonly number[];
  /** Real seconds per block. */
  seconds: number;
}

/**
 * Light stone (base part 1b, 3): a solid block of hardness 2, not porous, holding no water and not made by the
 * builder; siltstone, of hardness 1, by name. Ore lumps are never taken.
 */
export function lightStone(id: number): boolean {
  if (id === SILTSTONE) return true;
  const m = MATERIALS[id];
  return !!m && m.solid && m.hardness === 2 && !m.porous && waterShare(id) === 0 && !MADE_BLOCKS.has(id);
}

export const LIGHT_STONE: readonly number[] = Object.values(MATERIALS).filter((m) => lightStone(m.id)).map((m) => m.id);

export const RECIPES: Readonly<Record<RecipeId, Recipe>> = {
  brick: { id: 'brick', output: BRICK, count: 2, takes: [REGOLITH, SAND, TALUS, GRAVEL], seconds: 8 },
  glass: { id: 'glass', output: GLASS, count: 2, takes: [SAND, REGOLITH, SANDSTONE], seconds: 12 },
  cutStone: { id: 'cutStone', output: CUT_STONE, count: 1, takes: LIGHT_STONE, seconds: 5 },
};

export const accepts = (r: RecipeId, material: number): boolean => RECIPES[r].takes.includes(material);
```
`src/data/tuning.ts`: inside `base`, after `recheck: 0.1, ...`, add the four lines of "Tuning".

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/data && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/data/recipes.ts src/data/tuning.ts tests/data/recipes.test.ts
git commit -m "feat(game): the builder unit's recipes and the part 1b tuning"
```

---
### Task 3: The builder unit

Spec 3. Pure: the queue, jobs, taking inputs in order, the tray, "Take all", where it is unloaded, JSON.

**Files:** create `src/game/builderUnit.ts`; test `tests/game/builderUnit.test.ts`.

**Interfaces**

Consumes: `RECIPES`, `RECIPE_IDS`, `isRecipeId`, `accepts`, `RecipeId` (Task 2); `TUNING.base.builder`; `Cargo`;
`itemKg`, `ItemKind`; `Vec3`.

Produces:
```ts
// src/game/builderUnit.ts
export interface Job { recipe: RecipeId; left: number }          // real seconds left
export interface BuilderJSON { v: 1; x: number; y: number; z: number; yaw: number; queue: RecipeId[]; job: Job | null; tray: Record<RecipeId, number> }
export function held(material: number, sources: readonly Cargo[]): number;
export function available(r: RecipeId, sources: readonly Cargo[]): number;   // blocks it accepts, all sources
export function canMake(r: RecipeId, sources: readonly Cargo[]): number;     // floor(available / count)
export class BuilderUnit {
  constructor(x: number, y: number, z: number, yaw: number);
  readonly x: number; readonly y: number; readonly z: number; readonly yaw: number;
  queue: RecipeId[]; job: Job | null; readonly tray: Record<RecipeId, number>;
  enqueue(r: RecipeId, n: number): number;          // jobs queued (to queueMax)
  clear(): number;                                  // waiting jobs dropped
  step(dt: number, sources: readonly Cargo[]): RecipeId[];   // blocks finished this step
  takeAll(into: (item: ItemKind, kg: number) => boolean): number;   // blocks moved
  trayCount(): number;
  toJSON(): BuilderJSON;
  static fromJSON(j: unknown): BuilderUnit;         // throws 'Builder unit is corrupt'
}
export interface Spot { x: number; y: number; z: number; yaw: number }
export function builderSpot(ground: (x: number, z: number) => number, lander: Vec3): Spot | null;
```

- [ ] **Step 1: Write the failing test**

`tests/game/builderUnit.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { BuilderUnit, available, builderSpot, canMake } from '../../src/game/builderUnit';
import { Cargo } from '../../src/game/cargo';
import { itemKg, type ItemKind } from '../../src/game/mass';
import { BRICK, GLASS, GRANITE, REGOLITH, SAND, SHALE } from '../../src/geology/materials';

const block = (material: number): ItemKind => ({ kind: 'block', material });
function cargo(...pairs: [number, number][]): Cargo {
  const c = new Cargo(Infinity);
  for (const [m, n] of pairs) for (let i = 0; i < n; i++) c.add(block(m), itemKg(block(m)));
  return c;
}

describe('the builder queue', () => {
  it('counts what the sources hold and how many it could make', () => {
    const a = cargo([REGOLITH, 3], [GRANITE, 2]), b = cargo([SAND, 2]);
    expect(available('brick', [a, b])).toBe(5);
    expect(canMake('brick', [a, b])).toBe(2);
    expect(canMake('cutStone', [a, b])).toBe(0);
    expect(canMake('cutStone', [cargo([SHALE, 4])])).toBe(4);
  });

  it('takes inputs when a job starts, from the sources in order, and makes a brick in 8 s', () => {
    const bag = cargo([REGOLITH, 1]), mule = cargo([SAND, 5]), hold = cargo([REGOLITH, 9]);
    const u = new BuilderUnit(0, 0, 0, 0);
    expect(u.enqueue('brick', 2)).toBe(2);
    expect(bag.count(REGOLITH)).toBe(1); // queued, nothing taken yet
    expect(u.step(0, [bag, mule, hold])).toEqual([]);
    expect([bag.count(REGOLITH), mule.count(SAND), hold.count(REGOLITH)]).toEqual([0, 4, 9]);
    expect(u.job).toEqual({ recipe: 'brick', left: 8 });
    expect(u.queue).toEqual(['brick']);
    expect(u.step(8, [bag, mule, hold])).toEqual(['brick']);
    expect(u.tray.brick).toBe(1);
    // The next job started at once, from the mule.
    expect(mule.count(SAND)).toBe(2);
    expect(u.step(10, [bag, mule, hold])).toEqual(['brick']);
    expect(u.job).toBeNull();
    expect(u.tray.brick).toBe(2);
  });

  it('carries leftover time into the next job', () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    u.enqueue('cutStone', 3);
    expect(u.step(12, [cargo([SHALE, 3])])).toEqual(['cutStone', 'cutStone']);
    expect(u.job?.left).toBeCloseTo(3, 9);
  });

  it('keeps a job without inputs waiting, and lets a job with inputs go first', () => {
    const src = cargo([SHALE, 1]);
    const u = new BuilderUnit(0, 0, 0, 0);
    u.enqueue('glass', 1);
    u.enqueue('cutStone', 1);
    u.step(1, [src]);
    expect(u.job?.recipe).toBe('cutStone');
    expect(u.queue).toEqual(['glass']);
    u.step(10, [src]);
    expect(u.job).toBeNull();
    expect(u.queue).toEqual(['glass']);
    src.add(block(SAND), itemKg(block(SAND)));
    src.add(block(REGOLITH), itemKg(block(REGOLITH)));
    u.step(0, [src]);
    expect(u.job?.recipe).toBe('glass'); // mixed inputs
    expect(src.empty()).toBe(true);
  });

  it('never takes part of a recipe', () => {
    const src = cargo([SAND, 1]);
    const u = new BuilderUnit(0, 0, 0, 0);
    u.enqueue('brick', 1);
    u.step(5, [src]);
    expect(src.count(SAND)).toBe(1);
    expect(u.job).toBeNull();
  });

  it('holds at most queueMax jobs and clears the waiting ones', () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    expect(u.enqueue('brick', 1000)).toBe(T.base.builder.queueMax);
    expect(u.enqueue('brick', 1)).toBe(0);
    expect(u.clear()).toBe(T.base.builder.queueMax);
    expect(u.queue).toEqual([]);
  });

  it('moves the tray out as far as the containers take it', () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    u.tray.brick = 3;
    u.tray.glass = 1;
    const got: number[] = [];
    let room = 3;
    const n = u.takeAll((item, kg) => {
      if (room <= 0 || item.kind !== 'block') return false;
      expect(kg).toBe(itemKg(item));
      room--;
      got.push(item.material);
      return true;
    });
    expect(n).toBe(3);
    expect(got).toEqual([BRICK, BRICK, BRICK]);
    expect(got).not.toContain(GLASS);
    expect(u.tray).toEqual({ brick: 0, glass: 1, cutStone: 0 });
    expect(u.trayCount()).toBe(1);
  });
});

describe('the builder unit as JSON', () => {
  it('keeps its place, queue, job and tray', () => {
    const u = new BuilderUnit(10, 2, -4, Math.PI);
    u.enqueue('glass', 2);
    u.job = { recipe: 'brick', left: 3.5 };
    u.tray.cutStone = 7;
    const back = BuilderUnit.fromJSON(JSON.parse(JSON.stringify(u.toJSON())));
    expect(back.toJSON()).toEqual(u.toJSON());
  });

  it('holds a job to its recipe time and rejects anything wrong', () => {
    const good = new BuilderUnit(1, 2, 3, 0).toJSON();
    expect(BuilderUnit.fromJSON({ ...good, job: { recipe: 'brick', left: 99 } }).job?.left).toBe(8);
    const bad = (o: unknown) => () => BuilderUnit.fromJSON(o);
    expect(bad({ ...good, v: 2 })).toThrow('Builder unit is corrupt');
    expect(bad({ ...good, x: NaN })).toThrow('Builder unit is corrupt');
    expect(bad({ ...good, queue: ['steel'] })).toThrow('Builder unit is corrupt');
    expect(bad({ ...good, job: { recipe: 'brick', left: -1 } })).toThrow('Builder unit is corrupt');
    expect(bad({ ...good, tray: { brick: 1.5, glass: 0, cutStone: 0 } })).toThrow('Builder unit is corrupt');
    expect(bad(null)).toThrow('Builder unit is corrupt');
  });
});

describe('where the builder is unloaded', () => {
  const lander = { x: 100, y: 10, z: 100 };

  it('stands 6 m out on the door side on flat ground, its front to the lander', () => {
    const s = builderSpot(() => 10, lander)!;
    expect([s.x, s.y, s.z]).toEqual([100, 10, 106]);
    expect(s.yaw).toBeCloseTo(Math.PI, 9);
  });

  it('moves to the nearest flatter cell, on the highest ground under it', () => {
    // 45° for x < 101.5, flat beyond.
    const s = builderSpot((x) => (x < 101.5 ? 10 + (101.5 - x) : 10), lander)!;
    expect(s.x).toBeGreaterThanOrEqual(102);
    expect(Math.hypot(s.x - 100, s.z - 106)).toBeLessThanOrEqual(T.base.builder.search + 1e-9);
    expect(s.y).toBe(10.5);
  });

  it('takes the least steep cell when none is under 20°, and none where no ground is known', () => {
    expect(builderSpot((x) => x * 2, lander)).not.toBeNull();
    expect(builderSpot(() => NaN, lander)).toBeNull();
  });
});
```

- [ ] **Step 2: Run it and see it fail**

Run: `npx vitest run tests/game/builderUnit.test.ts`
Expected: FAIL (`src/game/builderUnit.ts` does not exist).

- [ ] **Step 3: Implement**

`src/game/builderUnit.ts`:
```ts
import { RECIPES, RECIPE_IDS, accepts, isRecipeId, type RecipeId } from '../data/recipes';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import type { Cargo } from './cargo';
import { itemKg, type ItemKind } from './mass';

const BU = T.base.builder;
const EPS = 1e-9;

/** The job the builder is working on: its recipe and the real seconds left. */
export interface Job { recipe: RecipeId; left: number }
export interface BuilderJSON { v: 1; x: number; y: number; z: number; yaw: number; queue: RecipeId[]; job: Job | null; tray: Record<RecipeId, number> }

/** Blocks of one material held across the sources. */
export function held(material: number, sources: readonly Cargo[]): number {
  return sources.reduce((n, c) => n + c.count(material), 0);
}

/** Blocks a recipe accepts held across the sources. */
export function available(r: RecipeId, sources: readonly Cargo[]): number {
  let n = 0;
  for (const c of sources) for (const s of c.stacks) if (s.item.kind === 'block' && accepts(r, s.item.material)) n += s.count;
  return n;
}

/** How many blocks of a recipe the sources hold the inputs for now. */
export const canMake = (r: RecipeId, sources: readonly Cargo[]): number => Math.floor(available(r, sources) / RECIPES[r].count);

/** Takes one job's inputs, in source order and stack order within a source; all or nothing. */
function takeInputs(r: RecipeId, sources: readonly Cargo[]): boolean {
  let need = RECIPES[r].count;
  if (available(r, sources) < need) return false;
  for (const c of sources) {
    for (const s of [...c.stacks]) {
      if (s.item.kind !== 'block' || !accepts(r, s.item.material)) continue;
      const m = s.item.material;
      while (need > 0 && c.take(m)) need--;
      if (need === 0) return true;
    }
  }
  return need === 0;
}

const emptyTray = (): Record<RecipeId, number> => ({ brick: 0, glass: 0, cutStone: 0 });

/**
 * The builder unit (base part 1b, 3): an outside machine with its own panel and battery. Jobs wait in a queue; the
 * first whose inputs are at hand starts and takes them; finished blocks go to the tray, with no limit.
 */
export class BuilderUnit {
  queue: RecipeId[] = [];
  job: Job | null = null;
  readonly tray: Record<RecipeId, number> = emptyTray();

  constructor(readonly x: number, readonly y: number, readonly z: number, readonly yaw: number) {}

  /** Queues up to n jobs, to the queue's limit; returns how many were queued. */
  enqueue(r: RecipeId, n: number): number {
    const k = Math.max(0, Math.min(Math.floor(n), BU.queueMax - this.queue.length));
    for (let i = 0; i < k; i++) this.queue.push(r);
    return k;
  }

  /** Drops the waiting jobs (the running one finishes); returns how many. */
  clear(): number {
    const n = this.queue.length;
    this.queue = [];
    return n;
  }

  /** Runs dt real seconds: starts jobs whose inputs are at hand, finishes them into the tray; returns what finished. */
  step(dt: number, sources: readonly Cargo[]): RecipeId[] {
    const done: RecipeId[] = [];
    let t = Math.max(0, dt);
    for (;;) {
      if (!this.job) {
        const i = this.queue.findIndex((r) => takeInputs(r, sources));
        if (i < 0) break;
        const r = this.queue[i];
        this.queue.splice(i, 1);
        this.job = { recipe: r, left: RECIPES[r].seconds };
      }
      if (t <= 0) break;
      const use = Math.min(t, this.job.left);
      this.job.left -= use;
      t -= use;
      if (this.job.left > EPS) break;
      this.tray[this.job.recipe]++;
      done.push(this.job.recipe);
      this.job = null;
    }
    return done;
  }

  /** "Take all": each tray block, in card order, while `into` takes it; returns how many moved. */
  takeAll(into: (item: ItemKind, kg: number) => boolean): number {
    let n = 0;
    for (const r of RECIPE_IDS) {
      const item: ItemKind = { kind: 'block', material: RECIPES[r].output };
      const kg = itemKg(item);
      while (this.tray[r] > 0 && into(item, kg)) {
        this.tray[r]--;
        n++;
      }
    }
    return n;
  }

  trayCount(): number {
    return RECIPE_IDS.reduce((n, r) => n + this.tray[r], 0);
  }

  toJSON(): BuilderJSON {
    return {
      v: 1, x: this.x + 0, y: this.y + 0, z: this.z + 0, yaw: this.yaw + 0, queue: [...this.queue],
      job: this.job ? { ...this.job } : null, tray: { ...this.tray },
    };
  }

  /** Rebuilds a builder unit, checking every field; a job is held to today's recipe time. */
  static fromJSON(j: unknown): BuilderUnit {
    const bad = () => new Error('Builder unit is corrupt');
    const o = j as Partial<BuilderJSON> | null;
    const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
    if (!o || typeof o !== 'object' || o.v !== 1 || ![o.x, o.y, o.z, o.yaw].every(fin)) throw bad();
    if (!Array.isArray(o.queue) || !o.queue.every(isRecipeId) || o.queue.length > BU.queueMax) throw bad();
    const u = new BuilderUnit(o.x as number, o.y as number, o.z as number, o.yaw as number);
    u.queue = [...o.queue];
    if (o.job !== null) {
      const jb = o.job as Partial<Job> | undefined;
      if (!jb || !isRecipeId(jb.recipe) || !fin(jb.left) || jb.left < 0) throw bad();
      u.job = { recipe: jb.recipe, left: Math.min(jb.left, RECIPES[jb.recipe].seconds) };
    }
    const tray = o.tray as Partial<Record<RecipeId, unknown>> | undefined;
    if (!tray || typeof tray !== 'object') throw bad();
    for (const r of RECIPE_IDS) {
      const n = tray[r];
      if (!Number.isInteger(n) || (n as number) < 0) throw bad();
      u.tray[r] = n as number;
    }
    return u;
  }
}

/** Where the builder stands: its middle on the ground, and its turn. */
export interface Spot { x: number; y: number; z: number; yaw: number }

/**
 * Where the lander unloads the builder (base part 1b, 3; ruling 20): the nearest whole-metre point within `search` of
 * the point `fromLander` out on the door side (+z), at least landerClear from the lander, whose ground under the box's
 * corners and middle slopes under maxSlope; else the least sloped. It stands on the highest of that ground, its front
 * (+z of its frame, the tray) turned toward the lander. Null when no candidate has known ground.
 */
export function builderSpot(ground: (x: number, z: number) => number, lander: Vec3): Spot | null {
  const [w, , d] = BU.size;
  const tx = lander.x, tz = lander.z + BU.fromLander, r = BU.search;
  const cands: [number, number][] = [];
  for (let dz = -r; dz <= r; dz++)
    for (let dx = -r; dx <= r; dx++) {
      if (Math.hypot(dx, dz) > r + EPS) continue;
      const x = tx + dx, z = tz + dz;
      if (Math.hypot(x - lander.x, z - lander.z) < T.base.landerClear) continue;
      cands.push([x, z]);
    }
  // A stable sort: equally near candidates keep the order they were listed in.
  cands.sort((a, b) => Math.hypot(a[0] - tx, a[1] - tz) - Math.hypot(b[0] - tx, b[1] - tz));
  let best: Spot | null = null, bestSlope = Infinity;
  for (const [x, z] of cands) {
    const hs = [[0, 0], [-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([ox, oz]) => ground(x + ox, z + oz));
    if (!hs.every(Number.isFinite)) continue;
    const top = Math.max(...hs), slope = (Math.atan((top - Math.min(...hs)) / Math.hypot(w, d)) * 180) / Math.PI;
    const spot: Spot = { x, y: top, z, yaw: Math.PI };
    if (slope < BU.maxSlope) return spot;
    if (slope < bestSlope) [best, bestSlope] = [spot, slope];
  }
  return best;
}
```

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/game/builderUnit.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/game/builderUnit.ts tests/game/builderUnit.test.ts
git commit -m "feat(game): the builder unit's queue, jobs, tray and unloading spot"
```

---

### Task 4: Rooms

Spec 4 (a room, closed or leaking, finding the leak, the volume). Pure: a flood fill over a cell query.

**Files:** create `src/game/rooms.ts`; test `tests/game/rooms.test.ts`.

**Interfaces**

Consumes: `seals`, `REGOLITH` (Task 1); `TUNING.base.room`; `BROKEN`, `PLACED`, `placedMaterial`, `BlockLookup`
from `src/voxel/blocks.ts`; `newSample`, `SolidityField` from `src/voxel/solidity.ts`.

Produces:
```ts
// src/game/rooms.ts
export const EMPTY = 0, HATCH_CELL = -1, UNKNOWN = -2;
/** A solid cell's material id, EMPTY, HATCH_CELL (a hatch's cell: seals) or UNKNOWN (not loaded). */
export type CellAt = (x: number, y: number, z: number) => number;
export interface RoomWorld { cell: CellAt; placed(x: number, y: number, z: number): boolean }
export interface Cell { x: number; y: number; z: number }
export const cellKey: (x: number, y: number, z: number) => number;   // exact while |coords| <= 32767
export function keyCell(k: number): Cell;
export type RoomCheck =
  | { kind: 'closed'; cells: ReadonlySet<number>; volume: number }
  | { kind: 'leak'; leak: Cell }
  | { kind: 'wall' }
  | { kind: 'unknown' };
export function checkRoom(world: RoomWorld, start: Cell, origin: Cell): RoomCheck;
export function openSky(world: RoomWorld, c: Cell): boolean;
export function worldCells(field: Pick<SolidityField, 'natural'>, blocks: BlockLookup, hatch: (x: number, y: number, z: number) => boolean): RoomWorld;
```

- [ ] **Step 1: Write the failing test**

`tests/game/rooms.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { BASALT, BRICK, REGOLITH } from '../../src/geology/materials';
import { EMPTY, HATCH_CELL, UNKNOWN, cellKey, checkRoom, keyCell, openSky, worldCells, type Cell, type RoomWorld } from '../../src/game/rooms';
import { BROKEN, placedState, type BlockLookup } from '../../src/voxel/blocks';
import type { NaturalSample } from '../../src/voxel/solidity';

/** `ground` below y = 0, air above, and set cells on top of that. */
class Fake implements RoomWorld {
  readonly put = new Map<number, number>();
  ground = BASALT;
  unknownBeyond = Infinity;
  set(x: number, y: number, z: number, code: number): void {
    this.put.set(cellKey(x, y, z), code);
  }
  cell = (x: number, y: number, z: number): number => {
    if (Math.abs(x) > this.unknownBeyond) return UNKNOWN;
    const p = this.put.get(cellKey(x, y, z));
    if (p !== undefined) return p;
    return y < 0 ? this.ground : EMPTY;
  };
  placed = (x: number, y: number, z: number): boolean => (this.put.get(cellKey(x, y, z)) ?? EMPTY) > 0;
}

/** A 3 × 3 × 2 room inside x 0..2, y 0..1, z 0..2: brick walls and roof, the hatch in the z = −1 wall at x = 1. */
function room(): Fake {
  const w = new Fake();
  for (let x = -1; x <= 3; x++)
    for (let z = -1; z <= 3; z++) {
      w.set(x, 2, z, BRICK);
      for (let y = 0; y <= 1; y++) if (x === -1 || x === 3 || z === -1 || z === 3) w.set(x, y, z, BRICK);
    }
  w.set(1, 0, -1, HATCH_CELL);
  w.set(1, 1, -1, HATCH_CELL);
  return w;
}
const HATCH: Cell = { x: 1, y: 0, z: -1 };
const INSIDE: Cell = { x: 1, y: 0, z: 0 };
const OUTSIDE: Cell = { x: 1, y: 0, z: -2 };

describe('cell keys', () => {
  it('round-trips negative and positive cells', () => {
    for (const c of [{ x: 0, y: 0, z: 0 }, { x: -5, y: 300, z: 4100 }, { x: 8191, y: -600, z: -1 }]) expect(keyCell(cellKey(c.x, c.y, c.z))).toEqual(c);
  });
});

describe('a room', () => {
  it('is closed with brick walls on basalt, and counts its cells', () => {
    const r = checkRoom(room(), INSIDE, HATCH);
    expect(r.kind).toBe('closed');
    if (r.kind !== 'closed') return;
    expect(r.volume).toBe(18);
    expect(r.cells.has(cellKey(2, 1, 2))).toBe(true);
    expect(r.cells.has(cellKey(1, 0, -1))).toBe(false);
  });

  it('finds the leak just outside a gap in the wall', () => {
    const w = room();
    w.set(3, 1, 1, EMPTY);
    expect(checkRoom(w, INSIDE, HATCH)).toEqual({ kind: 'leak', leak: { x: 4, y: 1, z: 1 } });
  });

  it('leaks through a regolith floor at a floor cell, and holds over a brick one', () => {
    const w = room();
    w.ground = REGOLITH;
    const r = checkRoom(w, INSIDE, HATCH);
    expect(r.kind).toBe('leak');
    if (r.kind === 'leak') {
      expect(r.leak.y).toBe(-1);
      expect(r.leak.x).toBeGreaterThanOrEqual(0);
      expect(r.leak.x).toBeLessThanOrEqual(2);
    }
    for (let x = 0; x <= 2; x++) for (let z = 0; z <= 2; z++) w.set(x, -1, z, BRICK);
    // The walls stand on regolith too, but no room cell touches the ground under them.
    expect(checkRoom(w, INSIDE, HATCH).kind).toBe('closed');
  });

  it('opens onto open sky outside the hatch', () => {
    expect(checkRoom(room(), OUTSIDE, HATCH)).toEqual({ kind: 'leak', leak: OUTSIDE });
  });

  it('is no room where the face meets a wall', () => {
    const w = room();
    w.set(1, 0, 0, BRICK);
    expect(checkRoom(w, INSIDE, HATCH)).toEqual({ kind: 'wall' });
  });

  it('is not closed at the fill limit, and still finds a leak under a roof that hides the sky', () => {
    // A brick hall 12 × 11 × 12 = 1,584 cells; a basalt roof over everything at y = 30.
    const w = new Fake();
    for (let x = -60; x <= 60; x++) for (let z = -60; z <= 60; z++) w.set(x, 30, z, BASALT);
    for (let x = -1; x <= 12; x++)
      for (let z = -1; z <= 12; z++)
        for (let y = 0; y <= 11; y++) if (x === -1 || x === 12 || z === -1 || z === 12 || y === 11) w.set(x, y, z, BRICK);
    w.set(0, 0, -1, HATCH_CELL);
    w.set(0, 1, -1, HATCH_CELL);
    expect(T.base.room.maxCells).toBeLessThan(12 * 11 * 12);
    expect(checkRoom(w, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }).kind).toBe('leak');
  });

  it('waits for unloaded ground met before the fill escapes', () => {
    const w = room();
    w.set(3, 1, 1, EMPTY);
    w.unknownBeyond = 3;
    expect(checkRoom(w, INSIDE, HATCH)).toEqual({ kind: 'unknown' });
  });

  it('tells open sky: nothing solid for 40 m straight up', () => {
    const w = room();
    expect(openSky(w, { x: 1, y: 0, z: 1 })).toBe(false);
    expect(openSky(w, OUTSIDE)).toBe(true);
    w.set(1, 40, -2, BASALT);
    expect(openSky(w, OUTSIDE)).toBe(false);
    w.set(1, 41, 5, BASALT);
    expect(openSky(w, { x: 1, y: 0, z: 5 })).toBe(true);
  });
});

describe('the world as cells', () => {
  it('reads hatches, placed and broken blocks, natural centres and unloaded ground', () => {
    const field = {
      natural(x: number, y: number, _z: number, out: NaturalSample): boolean {
        if (x > 100) return false;
        out.solidity = y < 0 ? 1 : -1;
        out.material = y < 0 ? BASALT : 0;
        return true;
      },
    };
    const blocks: BlockLookup = { state: (x, y) => (x === 5 ? placedState(BRICK) : x === 6 && y === -1 ? BROKEN : 0) };
    const w = worldCells(field, blocks, (x, y, z) => x === 7 && y === 0 && z === 0);
    expect(w.cell(0, -1, 0)).toBe(BASALT);
    expect(w.cell(0, 0, 0)).toBe(EMPTY);
    expect(w.cell(5, 3, 0)).toBe(BRICK);
    expect(w.cell(6, -1, 0)).toBe(EMPTY);
    expect(w.cell(7, 0, 0)).toBe(HATCH_CELL);
    expect(w.cell(200, 0, 0)).toBe(UNKNOWN);
    expect(w.placed(5, 0, 0)).toBe(true);
    expect(w.placed(0, -1, 0)).toBe(false);
  });
});
```

- [ ] **Step 2: Run it and see it fail**

Run: `npx vitest run tests/game/rooms.test.ts`
Expected: FAIL (`src/game/rooms.ts` does not exist).

- [ ] **Step 3: Implement**

`src/game/rooms.ts`:
```ts
import { TUNING as T } from '../data/tuning';
import { REGOLITH, seals } from '../geology/materials';
import { BROKEN, PLACED, placedMaterial, type BlockLookup } from '../voxel/blocks';
import { newSample, type SolidityField } from '../voxel/solidity';

const R = T.base.room;

/** Cell codes besides a material id: open, a hatch's cell (it seals), and ground not loaded. */
export const EMPTY = 0, HATCH_CELL = -1, UNKNOWN = -2;
export type CellAt = (x: number, y: number, z: number) => number;
/** What a room check reads: each cell's code, and whether a block was placed there. */
export interface RoomWorld { cell: CellAt; placed(x: number, y: number, z: number): boolean }
export interface Cell { x: number; y: number; z: number }

const OFF = 32768, SPAN = 65536;
/** One number per cell, exact while every coordinate is within ±32,767. */
export const cellKey = (x: number, y: number, z: number): number => ((x + OFF) * SPAN + (y + OFF)) * SPAN + (z + OFF);
export function keyCell(k: number): Cell {
  const z = (k % SPAN) - OFF, rest = Math.floor(k / SPAN);
  return { x: Math.floor(rest / SPAN) - OFF, y: (rest % SPAN) - OFF, z };
}

export type RoomCheck =
  | { kind: 'closed'; cells: ReadonlySet<number>; volume: number }
  | { kind: 'leak'; leak: Cell }
  | { kind: 'wall' }
  | { kind: 'unknown' };

const STEPS: readonly (readonly [number, number, number])[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

/** Whether nothing solid (nor unloaded) stands within `sky` cells straight above a cell. */
export function openSky(world: RoomWorld, c: Cell): boolean {
  for (let k = 1; k <= R.sky; k++) if (world.cell(c.x, c.y + k, c.z) !== EMPTY) return false;
  return true;
}

interface Box { lo: Cell; hi: Cell }

/** The box (low and high cell) holding every placed block within leakSteps of the hatch, or null for none. */
function placedBox(world: RoomWorld, o: Cell): Box | null {
  const n = R.leakSteps;
  let box: Box | null = null;
  for (let dz = -n; dz <= n; dz++)
    for (let dy = -n; dy <= n; dy++)
      for (let dx = -n; dx <= n; dx++) {
        if (dx * dx + dy * dy + dz * dz > n * n) continue;
        const x = o.x + dx, y = o.y + dy, z = o.z + dz;
        if (!world.placed(x, y, z)) continue;
        if (!box) box = { lo: { x, y, z }, hi: { x, y, z } };
        else {
          box.lo = { x: Math.min(box.lo.x, x), y: Math.min(box.lo.y, y), z: Math.min(box.lo.z, z) };
          box.hi = { x: Math.max(box.hi.x, x), y: Math.max(box.hi.y, y), z: Math.max(box.hi.z, z) };
        }
      }
  return box;
}

/**
 * The leak on an escape path (base part 1b, 4), the path running from the hatch outward: the first cell with open sky;
 * else the first outside the box of placed blocks within leakSteps of the hatch (the first cell when there are none);
 * else the path's end.
 */
function escapeLeak(world: RoomWorld, origin: Cell, path: readonly Cell[]): Cell {
  for (const c of path) if (openSky(world, c)) return c;
  const box = placedBox(world, origin);
  if (!box) return path[0];
  const out = path.find((c) => c.x < box.lo.x || c.x > box.hi.x || c.y < box.lo.y || c.y > box.hi.y || c.z < box.lo.z || c.z > box.hi.z);
  return out ?? path[path.length - 1];
}

/**
 * The room on one side of a hatch (base part 1b, 4; rulings 4 to 7): the 6-connected empty cells from `start`, the
 * cell in front of a face; `origin` is the hatch's lower cell. Closed when the fill stays under maxCells and every
 * bounding cell seals (hatch cells seal). A fill that stays under the limit with a loose or porous bounding cell leaks
 * at the first such cell met. A fill that escapes searches on, breadth first, to the first cell leakSteps out (or the
 * deepest within searchMax) and leaks where `escapeLeak` says. A face against a solid cell has no room ('wall');
 * unloaded ground met before the fill escapes makes the check 'unknown'.
 */
export function checkRoom(world: RoomWorld, start: Cell, origin: Cell): RoomCheck {
  const first = world.cell(start.x, start.y, start.z);
  if (first === UNKNOWN) return { kind: 'unknown' };
  if (first !== EMPTY) return { kind: 'wall' };
  const codes = new Map<number, number>();
  const at = (x: number, y: number, z: number): number => {
    const k = cellKey(x, y, z);
    let c = codes.get(k);
    if (c === undefined) codes.set(k, (c = world.cell(x, y, z)));
    return c;
  };
  const k0 = cellKey(start.x, start.y, start.z);
  const queue: number[] = [k0];
  const parent = new Map<number, number>([[k0, -1]]);
  const depth = new Map<number, number>([[k0, 0]]);
  let boundary: Cell | null = null, escaped = false;
  const pathTo = (k: number): Cell[] => {
    const out: Cell[] = [];
    for (let p = k; p !== -1; p = parent.get(p)!) out.push(keyCell(p));
    return out.reverse();
  };
  for (let head = 0; head < queue.length; head++) {
    const k = queue[head], d = depth.get(k)!;
    if (escaped && d >= R.leakSteps) return { kind: 'leak', leak: escapeLeak(world, origin, pathTo(k)) };
    const c = keyCell(k);
    for (const [dx, dy, dz] of STEPS) {
      const x = c.x + dx, y = c.y + dy, z = c.z + dz, code = at(x, y, z);
      if (code === UNKNOWN) {
        if (!escaped) return { kind: 'unknown' };
        continue;
      }
      if (code === EMPTY) {
        const n = cellKey(x, y, z);
        if (parent.has(n) || queue.length >= R.searchMax) continue;
        parent.set(n, k);
        depth.set(n, d + 1);
        queue.push(n);
      } else if (code !== HATCH_CELL && !boundary && !seals(code)) boundary = { x, y, z };
    }
    if (queue.length >= R.maxCells) escaped = true;
  }
  if (escaped) return { kind: 'leak', leak: escapeLeak(world, origin, pathTo(queue[queue.length - 1])) };
  if (boundary) return { kind: 'leak', leak: boundary };
  return { kind: 'closed', cells: new Set(queue), volume: queue.length };
}

/**
 * The planet's cells for room checks (ruling 1): a hatch's cell; else a broken block is empty and a placed one its
 * material; else untouched ground by its centre sample, solid or empty; UNKNOWN where its tiles are not loaded.
 */
export function worldCells(field: Pick<SolidityField, 'natural'>, blocks: BlockLookup, hatch: (x: number, y: number, z: number) => boolean): RoomWorld {
  const s = newSample();
  return {
    cell(x, y, z) {
      if (hatch(x, y, z)) return HATCH_CELL;
      const st = blocks.state(x, y, z);
      if (st === BROKEN) return EMPTY;
      const m = placedMaterial(st);
      if (m) return m;
      if (!field.natural(x + 0.5, y + 0.5, z + 0.5, s)) return UNKNOWN;
      return s.solidity > 0 ? s.material || REGOLITH : EMPTY;
    },
    placed: (x, y, z) => blocks.state(x, y, z) >= PLACED,
  };
}
```

The regolith-floor case: the 18 room cells (under the limit) touch the regolith under the floor, a loose boundary
cell; the bottoms of the brick walls stand on regolith too, but no room cell touches that ground, so once the brick
floor is laid the room closes.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/game/rooms.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/game/rooms.ts tests/game/rooms.test.ts
git commit -m "feat(game): rooms by flood fill, closed or leaking, and where the leak is"
```

---

### Task 5: Hatches, the kit, the builder, rooms' air and the old-save conversion in the base

Spec 1, 4 (rooms' fill and air, rechecks), 5 (footprints), 6 (the base record and old saves). Pure. The base part 1
module code stays, unused once Tasks 8 and 9 land, and goes in Task 10.

**Files:** modify `src/data/modules.ts`, `src/game/base.ts`, `src/game/baseShape.ts`; create
`tests/game/baseRooms.test.ts`; modify `tests/game/baseAir.test.ts` (its `describe('the base as JSON', ...)` block is
deleted: the base record is now version 2 and its tests move to `baseRooms.test.ts`).

**Interfaces**

Consumes: `BuilderUnit`, `BuilderJSON` (Task 3); `checkRoom`, `cellKey`, `Cell`, `RoomWorld` (Task 4); `refund`
from `src/game/baseCost.ts`; `TUNING.base.room`, `.hatch`, `.builder`.

Produces:
```ts
// src/data/modules.ts
export type MachineKind = 'solar' | 'extractor' | 'generator';
export const isMachineKind: (v: unknown) => v is MachineKind;
export type BuildKind = MachineKind | 'hatch';
export const BUILD_KINDS: readonly BuildKind[];             // strip order, keys 1 to 4
export const isBuildKind: (v: unknown) => v is BuildKind;
export const BUILD_NAMES: Readonly<Record<BuildKind, string>>;
export const STARTER_KIT: Readonly<Record<BuildKind, number>>;   // 1, 1, 1, 2
export const LEGACY_KINDS: readonly string[];               // 'habitat', 'corridor', 'airlock'
// src/game/baseShape.ts
export type ShapeKind = ModuleKind | 'hatch' | 'builder';
export function extent(kind: ShapeKind): { hx: number; hz: number; height: number };
// ShapeModule.kind is now ShapeKind
// src/game/base.ts
export type Dir = 0 | 1 | 2 | 3;                            // the front faces DIRS[dir]: +z, +x, −z, −x
export const DIRS: readonly (readonly [number, number])[];
export type Side = 0 | 1;                                   // 0 the front, 1 the back
export interface Hatch { id: number; x: number; y: number; z: number; dir: Dir; fromKit: boolean }   // x, y, z: its lower cell
export type NewHatch = Omit<Hatch, 'id'>;
export interface HatchSide { id: number; side: Side }
export interface Room { key: string; sides: HatchSide[]; cells: ReadonlySet<number>; volume: number; fill: number }
export interface Leak { hatch: number; cell: Cell }
export type Kit = Record<BuildKind, number>;
export interface RoomAir { room: Room | null; breathable: boolean; refill: boolean }
export const NO_ROOM_AIR: Readonly<RoomAir>;
export type RoomStatus = { kind: 'sealed' } | { kind: 'filling'; share: number } | { kind: 'empty'; share: number } | { kind: 'leaks'; cell: Cell } | { kind: 'none' };
export const sideKey: (id: number, side: Side) => string;
export const hatchYaw: (dir: Dir) => number;
export function front(h: Hatch, side: Side): Cell;
export function faceCentre(h: Hatch, side: Side): Vec3;
export const isFull: (r: Room) => boolean;
// Module gains `fromKit?: boolean`
// Base gains:
//   hatches: Hatch[]; kit: Kit; builder: BuilderUnit | null; rooms: Room[]; leaks: Leak[]; owed: Cargo;
//   roomsRevision: number; checked: boolean;
//   getHatch(id): Hatch | undefined; addHatch(h: NewHatch): Hatch; removeHatch(id): Hatch | null;
//   setBuilder(b: BuilderUnit | null): void; hatchAt(x, y, z): boolean;
//   recheck(world: RoomWorld): number /* rooms that lost their air */;
//   roomHere(p: Vec3): Room | null; roomAir(chest: Vec3): RoomAir; bordersRoom(c: Cell): Room | null;
//   status(h: Hatch): RoomStatus; nearestHatch(p: Vec3, within: number): Hatch | null;
//   hatchNear(chest: Vec3): HatchSide | null; payOwed(hold: Cargo): number /* kg */;
//   step(dt, sun, feed) now also fills rooms; protects(b) also covers hatch cells and the builder;
//   toJSON(): BaseJSON (v: 2); fromJSON reads v 1 (converting) and v 2.
export interface MachineJSON { id: number; kind: MachineKind; x: number; y: number; z: number; yaw: number; legs: number[]; fromKit: boolean }
export interface HatchJSON { id: number; x: number; y: number; z: number; dir: Dir; fromKit: boolean }
export interface BaseJSON {
  v: 2; nextId: number; water: number; oxygen: number; hopper: number; modules: MachineJSON[]; hatches: HatchJSON[];
  kit: Kit; builder: BuilderJSON | null; rooms: { key: string; fill: number }[]; owed: ReturnType<Cargo['toJSON']>;
}
```

- [ ] **Step 1: Write the failing test**

`tests/game/baseRooms.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { STARTER_KIT } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import { Base, faceCentre, front, sideKey, type Hatch } from '../../src/game/base';
import { BuilderUnit } from '../../src/game/builderUnit';
import { Cargo } from '../../src/game/cargo';
import { EMPTY, HATCH_CELL, UNKNOWN, cellKey, type RoomWorld } from '../../src/game/rooms';
import { BASALT, BRICK, GRANITE } from '../../src/geology/materials';

const R = T.base.room;

/** Basalt below y = 0, air above, set cells on top; the base's hatches answer HATCH_CELL. */
class Fake {
  readonly put = new Map<number, number>();
  constructor(readonly base: Base) {}
  set(x: number, y: number, z: number, code: number): void {
    this.put.set(cellKey(x, y, z), code);
  }
  world(unknown = false): RoomWorld {
    return {
      cell: (x, y, z) => {
        if (unknown) return UNKNOWN;
        if (this.base.hatchAt(x, y, z)) return HATCH_CELL;
        return this.put.get(cellKey(x, y, z)) ?? (y < 0 ? BASALT : EMPTY);
      },
      placed: (x, y, z) => (this.put.get(cellKey(x, y, z)) ?? 0) > 0,
    };
  }
}

/** The 3 × 3 × 2 brick room of the rooms test, with a hatch in its z = −1 wall at x = 1 facing in (+z). */
function built(): { base: Base; w: Fake; h: Hatch } {
  const base = new Base(), w = new Fake(base);
  for (let x = -1; x <= 3; x++)
    for (let z = -1; z <= 3; z++) {
      w.set(x, 2, z, BRICK);
      for (let y = 0; y <= 1; y++) if (x === -1 || x === 3 || z === -1 || z === 3) w.set(x, y, z, BRICK);
    }
  const h = base.addHatch({ x: 1, y: 0, z: -1, dir: 0, fromKit: true });
  return { base, w, h };
}

describe('hatches', () => {
  it('fill two stacked cells and face one of four grid directions', () => {
    const { base, h } = built();
    expect([base.hatchAt(1, 0, -1), base.hatchAt(1, 1, -1), base.hatchAt(1, 2, -1), base.hatchAt(1, 0, 0)]).toEqual([true, true, false, false]);
    expect(front(h, 0)).toEqual({ x: 1, y: 0, z: 0 });
    expect(front(h, 1)).toEqual({ x: 1, y: 0, z: -2 });
    expect(faceCentre(h, 0)).toEqual({ x: 1.5, y: 1, z: 0 });
    expect(faceCentre({ ...h, dir: 1 }, 1)).toEqual({ x: 1, y: 1, z: -0.5 });
    expect(base.removeHatch(h.id)?.id).toBe(h.id);
    expect(base.hatchAt(1, 0, -1)).toBe(false);
  });

  it('are kept whole and so is the builder; the hatch and builder are solid', () => {
    const { base } = built();
    expect(base.protects({ x: 1, y: 1, z: -1 })).toBe(true);
    expect(base.protects({ x: 0, y: 0, z: -1 })).toBe(false);
    base.setBuilder(new BuilderUnit(20.5, 0, 20.5, 0));
    expect(base.protects({ x: 20, y: -1, z: 20 })).toBe(true);
    expect(base.protects({ x: 30, y: 0, z: 30 })).toBe(false);
    const s = base.shape();
    expect(s.solid(1.5, 1.5, -0.5)).toBe(true);
    expect(s.solid(1.5, 2.5, -0.5)).toBe(false);
    expect(s.solid(20.5, 1, 20.5)).toBe(true);
    expect(s.solid(20.5, 1.7, 20.5)).toBe(false);
  });
});

describe('rooms in the base', () => {
  it('finds the closed room inside and fills it from the oxygen store at 4 m³ a second', () => {
    const { base, w, h } = built();
    expect(base.recheck(w.world())).toBe(0);
    expect(base.rooms).toHaveLength(1);
    expect(base.rooms[0]).toMatchObject({ key: sideKey(h.id, 0), volume: 18, fill: 0 });
    expect(base.leaks).toEqual([]);
    expect(base.status(h)).toEqual({ kind: 'empty', share: 0 });
    base.oxygen = 100;
    base.step(1, 0, () => 0);
    expect(base.rooms[0].fill).toBeCloseTo(4, 9);
    expect(base.status(h)).toEqual({ kind: 'filling', share: 4 / 18 });
    base.step(4, 0, () => 0);
    expect(base.status(h)).toEqual({ kind: 'sealed' });
    expect(base.oxygen).toBeCloseTo(100 - 18 * R.o2PerM3, 9);
  });

  it('cannot fill with an empty store', () => {
    const { base, w } = built();
    base.recheck(w.world());
    base.step(10, 0, () => 0);
    expect(base.rooms[0].fill).toBe(0);
  });

  it('lets you breathe in a full room, and refill near the inside face', () => {
    const { base, w } = built();
    base.recheck(w.world());
    expect(base.roomAir({ x: 1.5, y: 1, z: 0.5 })).toMatchObject({ breathable: false, refill: false });
    base.rooms[0].fill = 18;
    expect(base.roomAir({ x: 1.5, y: 1, z: 0.5 })).toMatchObject({ breathable: true, refill: true });
    expect(base.roomAir({ x: 1.5, y: 1, z: 2.9 })).toMatchObject({ breathable: true, refill: false });
    expect(base.roomAir({ x: 1.5, y: 1, z: -3 }).room).toBeNull();
  });

  it('depressurises when a wall block is dug, and shows where it leaks', () => {
    const { base, w, h } = built();
    base.recheck(w.world());
    base.rooms[0].fill = 18;
    expect(base.bordersRoom({ x: 3, y: 1, z: 1 })).toBe(base.rooms[0]);
    expect(base.bordersRoom({ x: 5, y: 1, z: 1 })).toBeNull();
    w.set(3, 1, 1, EMPTY);
    expect(base.recheck(w.world())).toBe(1);
    expect(base.rooms).toEqual([]);
    expect(base.leaks).toEqual([{ hatch: h.id, cell: { x: 4, y: 1, z: 1 } }]);
    expect(base.status(h)).toEqual({ kind: 'leaks', cell: { x: 4, y: 1, z: 1 } });
  });

  it('keeps the fill of a room that stays closed, held to its new volume', () => {
    const { base, w } = built();
    base.recheck(w.world());
    base.rooms[0].fill = 18;
    w.set(2, 1, 2, BRICK);
    expect(base.recheck(w.world())).toBe(0);
    expect(base.rooms[0]).toMatchObject({ volume: 17, fill: 17 });
  });

  it('makes one room of two hatches into it', () => {
    const { base, w, h } = built();
    const h2 = base.addHatch({ x: 3, y: 0, z: 1, dir: 1, fromKit: true });
    base.recheck(w.world());
    expect(base.rooms).toHaveLength(1);
    expect(base.rooms[0].sides).toEqual([{ id: h.id, side: 0 }, { id: h2.id, side: 1 }]);
    expect(base.leaks).toEqual([]);
  });

  it('keeps its rooms while the ground is not loaded', () => {
    const { base, w } = built();
    base.recheck(w.world());
    base.rooms[0].fill = 9;
    expect(base.recheck(w.world(true))).toBe(0);
    expect(base.rooms[0].fill).toBe(9);
  });

  it('finds the nearest hatch and the face E works from', () => {
    const { base, h } = built();
    expect(base.nearestHatch({ x: 1.5, y: 1, z: 5 }, 24)?.id).toBe(h.id);
    expect(base.nearestHatch({ x: 1.5, y: 1, z: 50 }, 24)).toBeNull();
    expect(base.hatchNear({ x: 1.5, y: 1, z: 1.2 })).toEqual({ id: h.id, side: 0 });
    expect(base.hatchNear({ x: 1.5, y: 1, z: -2 })).toEqual({ id: h.id, side: 1 });
    expect(base.hatchNear({ x: 1.5, y: 1, z: 4 })).toBeNull();
  });
});

describe('the base record', () => {
  it('round-trips machines, hatches, the kit, the builder, the rooms, the stores and what is owed', () => {
    const { base, w, h } = built();
    base.add({ kind: 'solar', x: 30, y: 0.2, z: 40, yaw: 0.5, legs: [0.2, 0.3, 0.4, 0.5], paid: new Cargo(Infinity), fromKit: true });
    base.kit.hatch = 1;
    const u = new BuilderUnit(5, 0, 6, Math.PI);
    u.enqueue('brick', 2);
    base.setBuilder(u);
    base.recheck(w.world());
    base.rooms[0].fill = 7;
    base.water = 12;
    base.oxygen = 3;
    base.owed.add({ kind: 'block', material: GRANITE }, 2700);
    const j = JSON.parse(JSON.stringify(base.toJSON()));
    expect(j.v).toBe(2);
    expect(j.rooms).toEqual([{ key: sideKey(h.id, 0), fill: 7 }]);
    const back = Base.fromJSON(j);
    expect(back.toJSON()).toEqual(base.toJSON());
    expect(back.rooms).toEqual([]);
    back.recheck(new Fake(back).world());
    // The fake of `back` has no walls: the saved room is gone, so is its air.
    expect(back.rooms).toEqual([]);
    const again = Base.fromJSON(j), w2 = new Fake(again);
    for (const [k, v] of w.put) w2.put.set(k, v);
    again.recheck(w2.world());
    expect(again.rooms[0].fill).toBe(7);
    expect(again.addHatch({ x: 9, y: 0, z: 9, dir: 2, fromKit: false }).id).toBe(base.toJSON().nextId);
  });

  it('converts a base part 1 save: modules out with their cost owed to the hold, machines kept', () => {
    const paid = (kg: number) => ({ v: 1, limitKg: null, stacks: [{ item: { kind: 'block', material: GRANITE }, count: 1, kg, keep: false }] });
    const v1 = {
      v: 1, nextId: 4, water: 5, oxygen: 1, hopper: 0,
      modules: [
        { id: 1, kind: 'habitat', x: 20, y: 0.2, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], paid: paid(2700) },
        { id: 2, kind: 'airlock', x: 20, y: 0.2, z: 6, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], paid: paid(2700), lock: 'in' },
        { id: 3, kind: 'solar', x: 40, y: 0.2, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], paid: paid(2700) },
      ],
    };
    const b = Base.fromJSON(v1);
    expect(b.modules.map((m) => [m.kind, m.fromKit])).toEqual([['solar', true]]);
    expect(b.owed.kg()).toBe(5400);
    expect(b.kit).toEqual({ ...STARTER_KIT, solar: 0 });
    expect(b.hatches).toEqual([]);
    expect(b.builder).toBeNull();
    const hold = new Cargo(4000);
    expect(b.payOwed(hold)).toBe(2700);
    expect(b.owed.kg()).toBe(2700);
    expect(hold.kg()).toBe(2700);
  });

  it('starts with the starter kit and rejects anything wrong', () => {
    expect(new Base().kit).toEqual(STARTER_KIT);
    const good = built().base.toJSON();
    const bad = (o: unknown) => () => Base.fromJSON(JSON.parse(JSON.stringify(o)));
    expect(bad({ ...good, v: 3 })).toThrow('Base is corrupt');
    expect(bad({ ...good, hatches: [{ ...good.hatches[0], dir: 4 }] })).toThrow('Base is corrupt');
    expect(bad({ ...good, hatches: [{ ...good.hatches[0], x: 1.5 }] })).toThrow('Base is corrupt');
    expect(bad({ ...good, kit: { ...good.kit, hatch: -1 } })).toThrow('Base is corrupt');
    expect(bad({ ...good, rooms: [{ key: 'x', fill: 1 }] })).toThrow('Base is corrupt');
    expect(bad({ ...good, builder: { v: 9 } })).toThrow('Base is corrupt');
    expect(bad({ ...good, modules: [{ id: 2, kind: 'habitat', x: 0, y: 0, z: 0, yaw: 0, legs: [0, 0, 0, 0], fromKit: true }] })).toThrow('Base is corrupt');
    expect(bad({ ...good, owed: { v: 9 } })).toThrow('Base is corrupt');
  });
});
```

In `tests/game/baseAir.test.ts` delete the whole `describe('the base as JSON', () => { ... });` block and the
`GRANITE` import it alone used.

- [ ] **Step 2: Run it and see it fail**

Run: `npx vitest run tests/game/baseRooms.test.ts`
Expected: FAIL (`addHatch` is not a function).

- [ ] **Step 3: Implement**

`src/data/modules.ts`, at the end:
```ts
/** The machines (base part 1b, 1): bought items, placed and taken back in build mode. */
export type MachineKind = 'solar' | 'extractor' | 'generator';
export const isMachineKind = (v: unknown): v is MachineKind => v === 'solar' || v === 'extractor' || v === 'generator';
/** What build mode places, in the strip's order: keys 1 to 4 choose them. */
export type BuildKind = MachineKind | 'hatch';
export const BUILD_KINDS: readonly BuildKind[] = ['solar', 'extractor', 'generator', 'hatch'];
export const isBuildKind = (v: unknown): v is BuildKind => typeof v === 'string' && (BUILD_KINDS as readonly string[]).includes(v);
export const BUILD_NAMES: Readonly<Record<BuildKind, string>> = {
  solar: 'Solar array', extractor: 'Water extractor', generator: 'Oxygen generator', hatch: 'Airlock hatch',
};
/** The lander's starter kit on each planet (base part 1b, 1). */
export const STARTER_KIT: Readonly<Record<BuildKind, number>> = { solar: 1, extractor: 1, generator: 1, hatch: 2 };
/** Base part 1's modules, removed from old saves with their cost given back (base part 1b, 6). */
export const LEGACY_KINDS: readonly string[] = ['habitat', 'corridor', 'airlock'];
```

`src/game/baseShape.ts`:
- after the imports add
```ts
/** Everything with a collision shape: the modules, a hatch and the builder unit. */
export type ShapeKind = ModuleKind | 'hatch' | 'builder';

/** A shape's footprint half extents and height. */
export function extent(kind: ShapeKind): { hx: number; hz: number; height: number } {
  if (kind === 'hatch') {
    const [w, h, d] = B.hatch.size;
    return { hx: w / 2, hz: d / 2, height: h };
  }
  if (kind === 'builder') {
    const [w, h, d] = B.builder.size;
    return { hx: w / 2, hz: d / 2, height: h };
  }
  const m = MODULES[kind];
  return { hx: m.half.x, hz: m.half.z, height: m.height };
}
```
- `ShapeModule.kind` becomes `ShapeKind`.
- `solidIn(kind: ShapeKind, ...)`: replace its first two lines with
```ts
  const e = extent(kind);
  if (Math.abs(lx) > e.hx || Math.abs(lz) > e.hz || h > e.height) return false;
```
  (the `default: return h >= 0;` branch already makes a hatch and the builder solid boxes from their floor up).
- `roomIn(kind: ShapeKind, ...)`: first line `if (kind === 'hatch' || kind === 'builder') return false;`.
- in the `BaseShape` constructor replace `const d = MODULES[m.kind], r = Math.hypot(d.half.x, d.half.z);` with
  `const e = extent(m.kind), r = Math.hypot(e.hx, e.hz);` and `d.height` with `e.height`.

`src/game/base.ts`:

Imports become:
```ts
import { BUILD_KINDS, LEGACY_KINDS, MODULES, STARTER_KIT, isMachineKind, isModuleKind, type BuildKind, type MachineKind, type ModuleKind } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { refund } from './baseCost';
import { BaseShape, hullIn, type ShapeModule } from './baseShape';
import { BuilderUnit, type BuilderJSON } from './builderUnit';
import { Cargo } from './cargo';
import type { Oxygen } from './oxygen';
import type { Solidity } from './player';
import { cellKey, checkRoom, type Cell, type RoomWorld } from './rooms';
import type { ShipAir } from './shipAir';
import type { BaseScreenState } from './screens';
```
(`isModuleKind` stays imported only if still used; after this task it is not, so drop it.)

Replace the `ModuleJSON` and `BaseJSON` interfaces with:
```ts
/** A module in a base part 1 save (version 1). */
interface ModuleJSONv1 { id: number; kind: string; x: number; y: number; z: number; yaw: number; legs: number[]; paid: unknown; lock?: 'in' | 'out' }
export interface MachineJSON { id: number; kind: MachineKind; x: number; y: number; z: number; yaw: number; legs: number[]; fromKit: boolean }
export interface HatchJSON { id: number; x: number; y: number; z: number; dir: Dir; fromKit: boolean }
export interface BaseJSON {
  v: 2; nextId: number; water: number; oxygen: number; hopper: number; modules: MachineJSON[]; hatches: HatchJSON[];
  kit: Kit; builder: BuilderJSON | null; rooms: { key: string; fill: number }[]; owed: ReturnType<Cargo['toJSON']>;
}
```
After `legPoints` add:
```ts
/** A hatch's front faces DIRS[dir] (+z, +x, −z, −x); its back the other way. */
export type Dir = 0 | 1 | 2 | 3;
export const DIRS: readonly (readonly [number, number])[] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
export type Side = 0 | 1;
/** An airlock hatch (base part 1b, 4): two stacked cells, x, y, z the lower one's low corner. */
export interface Hatch { id: number; x: number; y: number; z: number; dir: Dir; fromKit: boolean }
export type NewHatch = Omit<Hatch, 'id'>;
export interface HatchSide { id: number; side: Side }
/** A closed room: its cells (cellKey), volume in m³ (cells), and m³ filled with breathable air. */
export interface Room { key: string; sides: HatchSide[]; cells: ReadonlySet<number>; volume: number; fill: number }
/** Where a hatch with no closed side leaks. */
export interface Leak { hatch: number; cell: Cell }
export type Kit = Record<BuildKind, number>;
/** The room air at the chest (base part 1b, 4). */
export interface RoomAir { room: Room | null; breathable: boolean; refill: boolean }
export const NO_ROOM_AIR: Readonly<RoomAir> = { room: null, breathable: false, refill: false };
/** What the HUD's room line says about a hatch's room (ruling 9). */
export type RoomStatus = { kind: 'sealed' } | { kind: 'filling'; share: number } | { kind: 'empty'; share: number } | { kind: 'leaks'; cell: Cell } | { kind: 'none' };

export const sideKey = (id: number, side: Side): string => `${id}:${side}`;
/** The model's turn for a direction: the frame's +z onto DIRS[dir]. */
export const hatchYaw = (dir: Dir): number => (dir * Math.PI) / 2;
export const isFull = (r: Room): boolean => r.fill >= r.volume - 1e-9;
const STEP6: readonly (readonly [number, number, number])[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

/** The cell in front of a face (its lower cell's level): where that side's room starts. */
export function front(h: Hatch, side: Side): Cell {
  const [dx, dz] = DIRS[h.dir], s = side === 0 ? 1 : -1;
  return { x: h.x + dx * s, y: h.y, z: h.z + dz * s };
}

/** The middle of a face, 1 m up. */
export function faceCentre(h: Hatch, side: Side): Vec3 {
  const [dx, dz] = DIRS[h.dir], s = side === 0 ? 0.5 : -0.5;
  return { x: h.x + 0.5 + dx * s, y: h.y + 1, z: h.z + 0.5 + dz * s };
}
```
In `interface Module` add after `paid`:
```ts
  /** Placed from the kit (taking it back returns it there); false when placed with free building. */
  fromKit?: boolean;
```
In `class Base` add these fields after `network`:
```ts
  readonly hatches: Hatch[] = [];
  /** Machines and hatches not yet placed (base part 1b, 1). */
  kit: Kit = { ...STARTER_KIT };
  builder: BuilderUnit | null = null;
  rooms: Room[] = [];
  leaks: Leak[] = [];
  /** Base part 1's refund, moved into the hold as it fits (ruling 25). */
  readonly owed = new Cargo(Infinity);
  /** Bumped by every room check: the hatch screens follow it. */
  roomsRevision = 0;
  /** A room check has run since the base was made or loaded; until then `savedFill` stands. */
  checked = false;
  private readonly savedFill = new Map<string, number>();
```
`add` copies `fromKit`: `const mod: Module = { ..., paid: m.paid, fromKit: m.fromKit ?? false };`.

Add these methods to `Base` (after `remove`):
```ts
  getHatch(id: number): Hatch | undefined {
    return this.hatches.find((h) => h.id === id);
  }

  addHatch(h: NewHatch): Hatch {
    const out: Hatch = { id: this.nextId++, x: h.x, y: h.y, z: h.z, dir: h.dir, fromKit: h.fromKit };
    this.hatches.push(out);
    this.revision++;
    return out;
  }

  removeHatch(id: number): Hatch | null {
    const i = this.hatches.findIndex((h) => h.id === id);
    if (i < 0) return null;
    const [h] = this.hatches.splice(i, 1);
    this.revision++;
    return h;
  }

  setBuilder(b: BuilderUnit | null): void {
    this.builder = b;
    this.revision++;
  }

  /** Whether a cell is one of a hatch's two. */
  hatchAt(x: number, y: number, z: number): boolean {
    return this.hatches.some((h) => h.x === x && h.z === z && (y === h.y || y === h.y + 1));
  }

  /**
   * Checks every hatch's two sides (base part 1b, 4; rulings 7, 8, 27): a side whose front cell is already in a room
   * found joins it; else its own check. A closed room keeps the fill it had (or its saved fill), held to its volume;
   * an unknown check keeps that side's room as it was. A hatch with no closed side leaks where its first leaking side
   * says. Returns how many rooms holding air are gone.
   */
  recheck(world: RoomWorld): number {
    const prev = this.rooms;
    const was = (id: number, side: Side) => prev.find((r) => r.sides.some((s) => s.id === id && s.side === side));
    const rooms: Room[] = [], leaks: Leak[] = [];
    for (const h of this.hatches) {
      let closed = false, leak: Cell | null = null;
      for (const side of [0, 1] as const) {
        const start = front(h, side), key = sideKey(h.id, side), k0 = cellKey(start.x, start.y, start.z);
        const shared = rooms.find((r) => r.cells.has(k0));
        if (shared) {
          if (!shared.sides.some((s) => s.id === h.id && s.side === side)) shared.sides.push({ id: h.id, side });
          if (!this.checked) shared.fill = Math.min(shared.volume, Math.max(shared.fill, this.savedFill.get(key) ?? 0));
          closed = true;
          continue;
        }
        const r = checkRoom(world, start, h);
        if (r.kind === 'unknown') {
          const old = was(h.id, side);
          if (old) {
            if (!rooms.includes(old)) rooms.push(old);
            closed = true;
          }
          continue;
        }
        if (r.kind === 'closed') {
          const old = was(h.id, side), fill = old ? old.fill : this.savedFill.get(key) ?? 0;
          rooms.push({ key: old?.key ?? key, sides: [{ id: h.id, side }], cells: r.cells, volume: r.volume, fill: Math.min(r.volume, fill) });
          closed = true;
        } else if (r.kind === 'leak' && !leak) leak = r.leak;
      }
      if (!closed && leak) leaks.push({ hatch: h.id, cell: leak });
    }
    let lost = 0;
    for (const o of prev) if (o.fill > 0 && !rooms.some((r) => r.key === o.key)) lost++;
    this.rooms = rooms;
    this.leaks = leaks;
    this.savedFill.clear();
    this.checked = true;
    this.roomsRevision++;
    return lost;
  }

  /** The room holding a point (by its cell), or null. */
  roomHere(p: Vec3): Room | null {
    const k = cellKey(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
    return this.rooms.find((r) => r.cells.has(k)) ?? null;
  }

  /** The air at the chest: a full room is breathable; within refillReach of one of its hatch faces the suit refills. */
  roomAir(chest: Vec3): RoomAir {
    const room = this.roomHere(chest);
    if (!room) return NO_ROOM_AIR;
    const breathable = isFull(room);
    const refill = breathable && room.sides.some((s) => {
      const h = this.getHatch(s.id);
      if (!h) return false;
      const c = faceCentre(h, s.side);
      return Math.hypot(chest.x - c.x, chest.y - c.y, chest.z - c.z) <= T.base.room.refillReach;
    });
    return { room, breathable, refill };
  }

  /** The closed room a cell is in or borders (6-connected), or null (ruling 26). */
  bordersRoom(c: Cell): Room | null {
    for (const r of this.rooms) {
      if (r.cells.has(cellKey(c.x, c.y, c.z))) return r;
      for (const [dx, dy, dz] of STEP6) if (r.cells.has(cellKey(c.x + dx, c.y + dy, c.z + dz))) return r;
    }
    return null;
  }

  /** A hatch's room as the HUD tells it (ruling 9). */
  status(h: Hatch): RoomStatus {
    const r = this.rooms.find((o) => o.sides.some((s) => s.id === h.id));
    if (r) {
      if (isFull(r)) return { kind: 'sealed' };
      const share = r.volume > 0 ? r.fill / r.volume : 1;
      return this.oxygen > 0 ? { kind: 'filling', share } : { kind: 'empty', share };
    }
    const l = this.leaks.find((k) => k.hatch === h.id);
    return l ? { kind: 'leaks', cell: l.cell } : { kind: 'none' };
  }

  /** The hatch whose middle is nearest a point, within `within` m, or null. */
  nearestHatch(p: Vec3, within: number): Hatch | null {
    let best: Hatch | null = null, bestD = within;
    for (const h of this.hatches) {
      const d = Math.hypot(p.x - (h.x + 0.5), p.y - (h.y + 1), p.z - (h.z + 0.5));
      if (d <= bestD) [best, bestD] = [h, d];
    }
    return best;
  }

  /** The hatch face E works from: the nearest face middle within hatch.reach of the chest, or null. */
  hatchNear(chest: Vec3): HatchSide | null {
    let best: HatchSide | null = null, bestD: number = T.base.hatch.reach;
    for (const h of this.hatches)
      for (const side of [0, 1] as const) {
        const c = faceCentre(h, side), d = Math.hypot(chest.x - c.x, chest.y - c.y, chest.z - c.z);
        if (d <= bestD) [best, bestD] = [{ id: h.id, side }, d];
      }
    return best;
  }

  /** Moves what is owed into the hold as far as it fits; returns the kg moved. */
  payOwed(hold: Cargo): number {
    if (this.owed.empty()) return 0;
    const before = this.owed.kg();
    this.owed.moveInto(hold, true);
    return before - this.owed.kg();
  }

  /** Fills each closed room from the oxygen store at fillM3PerS, o2PerM3 kg a cubic metre, while there is oxygen. */
  private fillRooms(dt: number): void {
    const R = T.base.room;
    for (const r of this.rooms) {
      if (isFull(r)) continue;
      const want = Math.min(R.fillM3PerS * dt, r.volume - r.fill, this.oxygen / R.o2PerM3);
      if (!(want > 0)) continue;
      r.fill = Math.min(r.volume, r.fill + want);
      this.oxygen = Math.max(0, this.oxygen - want * R.o2PerM3);
    }
  }
```
In `step`, as its first line: `this.fillRooms(dt);`.

In `protects`, before the module loop:
```ts
    if (this.hatchAt(b.x, b.y, b.z)) return true;
    const u = this.builder;
    if (u) {
      const [w, h, d] = T.base.builder.size, [lx, lz] = toLocal(u, cx, cz);
      if (cy >= u.y - P.below && cy <= u.y + h + P.above && Math.abs(lx) <= w / 2 + reach && Math.abs(lz) <= d / 2 + reach) return true;
    }
```
(move the `const reach = ...` line above this block).

In `refresh`, replace the last line with:
```ts
    const shapes: ShapeModule[] = this.modules.map((m) => this.shapeOf(m));
    for (const h of this.hatches) shapes.push({ kind: 'hatch', x: h.x + 0.5, y: h.y, z: h.z + 0.5, yaw: hatchYaw(h.dir), open: [] });
    if (this.builder) shapes.push({ kind: 'builder', x: this.builder.x, y: this.builder.y, z: this.builder.z, yaw: this.builder.yaw, open: [] });
    this.shapeNow = new BaseShape(shapes);
```
(modules stay first, so `BaseShape.room`'s index is still a module index.)

Replace `toJSON` and `fromJSON` with:
```ts
  toJSON(): BaseJSON {
    const rooms = this.checked ? this.rooms.filter((r) => r.fill > 0).map((r) => ({ key: r.key, fill: r.fill }))
      : [...this.savedFill].map(([key, fill]) => ({ key, fill }));
    return {
      v: 2, nextId: this.nextId, water: this.water, oxygen: this.oxygen, hopper: this.hopper,
      // + 0 turns −0 into 0, as JSON does. Base part 1 modules built before Task 9 are not written (ruling 25).
      modules: this.modules.filter((m) => isMachineKind(m.kind)).map((m) => ({
        id: m.id, kind: m.kind as MachineKind, x: m.x + 0, y: m.y + 0, z: m.z + 0, yaw: m.yaw + 0, legs: [...m.legs], fromKit: !!m.fromKit,
      })),
      hatches: this.hatches.map((h) => ({ id: h.id, x: h.x, y: h.y, z: h.z, dir: h.dir, fromKit: h.fromKit })),
      kit: { ...this.kit },
      builder: this.builder?.toJSON() ?? null,
      rooms,
      owed: this.owed.toJSON(),
    };
  }

  /**
   * Rebuilds a base, checking every field; throws 'Base is corrupt' on anything wrong. A version 1 record (base part 1)
   * loses its habitat, corridor and airlock modules, their cost owed to the hold; its machines stay, as from the kit,
   * and the kit is the starter kit less them (ruling 25).
   */
  static fromJSON(j: unknown): Base {
    const bad = () => new Error('Base is corrupt');
    try {
      const o = j as Record<string, unknown> | null;
      const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
      if (!o || typeof o !== 'object' || (o.v !== 1 && o.v !== 2) || !Array.isArray(o.modules) || !Number.isInteger(o.nextId) || (o.nextId as number) < 1) throw bad();
      const nextId = o.nextId as number;
      // The stores are held to today's tuning (lowered since the save, they are cut down, not refused).
      if (!fin(o.water) || o.water < 0 || !fin(o.oxygen) || o.oxygen < 0 || !fin(o.hopper) || o.hopper < 0) throw bad();
      const b = new Base(), ids = new Set<number>();
      const newId = (v: unknown): number => {
        if (!Number.isInteger(v) || (v as number) < 1 || (v as number) >= nextId || ids.has(v as number)) throw bad();
        ids.add(v as number);
        return v as number;
      };
      const machine = (m: Partial<MachineJSON>, fromKit: boolean): void => {
        if (!isMachineKind(m.kind)) throw bad();
        const id = newId(m.id);
        if (![m.x, m.y, m.z, m.yaw].every(fin)) throw bad();
        if (!Array.isArray(m.legs) || m.legs.length !== 4 || !m.legs.every((l) => fin(l) && l >= 0 && l <= LEG_SANE)) throw bad();
        b.modules.push({ id, kind: m.kind, x: m.x as number, y: m.y as number, z: m.z as number, yaw: m.yaw as number, legs: [...m.legs], paid: new Cargo(Infinity), fromKit });
      };
      if (o.v === 1) {
        for (const m of o.modules as Partial<ModuleJSONv1>[]) {
          if (!m || typeof m !== 'object') throw bad();
          const paid = Cargo.fromJSON(m.paid);
          if (typeof m.kind === 'string' && LEGACY_KINDS.includes(m.kind)) refund(b.owed, paid);
          else if (m.lock !== undefined) throw bad();
          else machine(m as Partial<MachineJSON>, true);
        }
        for (const k of BUILD_KINDS) b.kit[k] = Math.max(0, STARTER_KIT[k] - b.modules.filter((m) => m.kind === k).length);
      } else {
        for (const m of o.modules as Partial<MachineJSON>[]) {
          if (!m || typeof m !== 'object' || typeof m.fromKit !== 'boolean') throw bad();
          machine(m, m.fromKit);
        }
        if (!Array.isArray(o.hatches)) throw bad();
        for (const h of o.hatches as Partial<HatchJSON>[]) {
          if (!h || typeof h !== 'object' || ![h.x, h.y, h.z].every(Number.isInteger) || typeof h.fromKit !== 'boolean') throw bad();
          if (h.dir !== 0 && h.dir !== 1 && h.dir !== 2 && h.dir !== 3) throw bad();
          b.hatches.push({ id: newId(h.id), x: h.x as number, y: h.y as number, z: h.z as number, dir: h.dir, fromKit: h.fromKit });
        }
        const kit = o.kit as Partial<Record<BuildKind, unknown>> | null;
        if (!kit || typeof kit !== 'object') throw bad();
        for (const k of BUILD_KINDS) {
          if (!Number.isInteger(kit[k]) || (kit[k] as number) < 0) throw bad();
          b.kit[k] = kit[k] as number;
        }
        b.builder = o.builder === null ? null : BuilderUnit.fromJSON(o.builder);
        if (!Array.isArray(o.rooms)) throw bad();
        for (const r of o.rooms as { key?: unknown; fill?: unknown }[]) {
          if (!r || typeof r.key !== 'string' || !/^\d+:[01]$/.test(r.key) || !fin(r.fill) || r.fill < 0) throw bad();
          b.savedFill.set(r.key, r.fill);
        }
        refund(b.owed, Cargo.fromJSON(o.owed));
      }
      b.nextId = nextId;
      b.water = Math.min(o.water, B.waterMaxKg);
      b.oxygen = Math.min(o.oxygen, B.oxygenMaxKg);
      b.hopper = o.hopper;
      b.revision++;
      return b;
    } catch {
      throw bad();
    }
  }
```
The old `toJSON` wrote `lock` for airlocks; version 2 has no pressurised modules, so `locks` are only ever made by
`add` until Task 10 removes them.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/game && npx tsc --noEmit`
Expected: PASS (base, baseAir, baseShape, baseView, buildMode, save tests unchanged and passing; `save.test.ts`'s
"keeps a base" round-trips a version 2 record).

- [ ] **Step 5: Commit**

```bash
git add src/data/modules.ts src/game/base.ts src/game/baseShape.ts tests/game/baseRooms.test.ts tests/game/baseAir.test.ts
git commit -m "feat(game): hatches, the kit, the builder and rooms' air in the base, and base part 1 saves converted"
```

---

### Task 6: The hatch, the builder unit and the leak marker in the scene; block and build pictures

Spec 3 (the builder's model), 4 (the hatch, its status screen, the leak marker), 5 (the strip's pictures), 1 (block
pictures for the cards and the HUD). Three.js; no logic.

**Files:** modify `src/game/moduleModels.ts`, `src/game/baseView.ts`, `src/game/itemIcons.ts`; create
`src/game/builderView.ts`; tests `tests/game/hatchModel.test.ts`, `tests/game/builderView.test.ts`; modify
`tests/game/baseView.test.ts` (first test: the leak marker is a third object in the scene) and
`tests/game/itemIcons.test.ts`.

**Interfaces**

Consumes: `Base` with `hatches`, `rooms`, `roomsRevision`, `hatchYaw` (Task 5); `BUILD_KINDS`, `BuildKind`
(Task 5); `Cell` (Task 4); `MADE_BLOCKS`, `GLASS` (Task 1); `TUNING.base.hatch`, `.builder`, `.leak`.

Produces:
```ts
// src/game/moduleModels.ts
export interface HatchModel { root: THREE.Group; screens: [THREE.Mesh, THREE.Mesh] }   // front (side 0), back (side 1)
export function buildHatch(mats: ModelMaterials, screen?: THREE.Material): HatchModel;  // origin: its floor's middle; front +z
export const BUILD_VIEW: Readonly<Record<BuildKind, readonly [number, number, number]>>;
export function paintGhost(m: { root: THREE.Object3D }, mat: THREE.Material): void;     // was ModuleModel
// src/game/builderView.ts
export function buildBuilder(mats: ModelMaterials): THREE.Group;   // origin: its floor's middle; front (tray) +z
export class BuilderView {
  constructor(add: Add, detach: Detach, mats: ModelMaterials);
  readonly model: THREE.Group;
  sync(b: { x: number; y: number; z: number; yaw: number } | null): void;
  warmed(): void;
  dispose(): void;
}
// src/game/baseView.ts
export class LeakMarker { constructor(add: Add, detach: Detach); readonly root: THREE.Group; warmed(): void; show(cell: Cell | null, time: number): void; dispose(): void }
// BaseView gains: readonly leak: LeakMarker; hatchModel(id: number): HatchModel | undefined;
//   sync() also shows hatches; update() shows each hatch screen on the faces whose side is a closed room.
// src/game/itemIcons.ts
export type BlockIcons = Readonly<Record<number, string>>;
export const NO_BLOCK_ICONS: BlockIcons;
export function blockMaterials(): number[];            // every solid material id
export function makeBlockIcons(stage: Stage): BlockIcons;
export type BuildIcons = Readonly<Record<BuildKind, string>>;
export const NO_BUILD_ICONS: BuildIcons;
export function makeBuildIcons(stage: Stage): BuildIcons;
```

- [ ] **Step 1: Write the failing tests**

`tests/game/hatchModel.test.ts`:
```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BUILD_KINDS } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import { ModelMaterials } from '../../src/game/itemModels';
import { BUILD_VIEW, buildHatch, ghostMaterial, paintGhost } from '../../src/game/moduleModels';

describe('the hatch model', () => {
  it('fits its two cells, standing on its floor, with a screen on each face', () => {
    const screen = new THREE.MeshBasicMaterial();
    const m = buildHatch(new ModelMaterials(), screen);
    const box = new THREE.Box3().setFromObject(m.root), [w, h, d] = T.base.hatch.size;
    expect(box.min.x).toBeGreaterThanOrEqual(-w / 2 - 1e-6);
    expect(box.max.x).toBeLessThanOrEqual(w / 2 + 1e-6);
    expect(box.min.y).toBeGreaterThanOrEqual(-1e-6);
    expect(box.max.y).toBeLessThanOrEqual(h + 1e-6);
    expect(box.min.z).toBeGreaterThanOrEqual(-d / 2 - 1e-6);
    expect(box.max.z).toBeLessThanOrEqual(d / 2 + 1e-6);
    const [f, b] = m.screens;
    expect(f.material).toBe(screen);
    expect(b.material).toBe(screen);
    expect(f.position.z).toBeGreaterThan(0);
    expect(b.position.z).toBeLessThan(0);
  });

  it('paints as a ghost, and every build kind has a picture direction', () => {
    const m = buildHatch(new ModelMaterials()), mat = ghostMaterial();
    paintGhost(m, mat);
    m.root.traverse((c) => {
      if (c instanceof THREE.Mesh) expect(c.material).toBe(mat);
    });
    for (const k of BUILD_KINDS) expect(BUILD_VIEW[k]).toHaveLength(3);
  });
});
```

`tests/game/builderView.test.ts`:
```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { MODULE_KEY } from '../../src/game/baseView';
import { BuilderView, buildBuilder } from '../../src/game/builderView';
import { ModelMaterials } from '../../src/game/itemModels';

describe('the builder unit model', () => {
  it('fits its box: 2 m wide, 1.6 m high, 1.4 m deep, on its floor', () => {
    const box = new THREE.Box3().setFromObject(buildBuilder(new ModelMaterials())), [w, h, d] = T.base.builder.size;
    expect(box.max.x - box.min.x).toBeLessThanOrEqual(w + 1e-6);
    expect(box.max.z - box.min.z).toBeLessThanOrEqual(d + 1e-6);
    expect(box.min.y).toBeGreaterThanOrEqual(-1e-6);
    expect(box.max.y).toBeLessThanOrEqual(h + 1e-6);
  });

  it('is in the scene from the start, shown until the shaders are warm, then only once unloaded', () => {
    const added: { o: THREE.Object3D; key: string }[] = [];
    const v = new BuilderView((o, key) => void added.push({ o, key }), (o) => {
      const i = added.findIndex((a) => a.o === o);
      if (i >= 0) added.splice(i, 1);
    }, new ModelMaterials());
    expect(added).toEqual([{ o: v.model, key: MODULE_KEY }]);
    expect(v.model.visible).toBe(true);
    v.sync(null);
    expect(v.model.visible).toBe(true);
    v.warmed();
    expect(v.model.visible).toBe(false);
    v.sync({ x: 3, y: 1, z: 4, yaw: Math.PI });
    expect(v.model.visible).toBe(true);
    expect(v.model.position.toArray()).toEqual([3, 1, 4]);
    expect(v.model.rotation.y).toBeCloseTo(Math.PI, 9);
    v.dispose();
    expect(added).toEqual([]);
  });
});
```

`tests/game/baseView.test.ts`:
- in "puts its lamp (dark) and a wall-screen stand-in in the scene from the start", replace the keys line with
  `expect(added.map((a) => a.key)).toEqual(['base-lamp', MODULE_KEY, MODULE_KEY]);` and after `view.warmed();` add
  `expect(view.leak.root.visible).toBe(false);`.
- add at the end of `describe('the base view', ...)`:
```ts
  it('shows each hatch where it stands and its screen on the faces of closed rooms', () => {
    const { added, view } = stage();
    const base = new Base();
    const h = base.addHatch({ x: 4, y: 2, z: -3, dir: 1, fromKit: true });
    view.sync(base, false);
    const m = view.hatchModel(h.id)!;
    expect(added.some((a) => a.o === m.root && a.key === MODULE_KEY)).toBe(true);
    expect(m.root.position.toArray()).toEqual([4.5, 2, -2.5]);
    expect(m.root.rotation.y).toBeCloseTo(Math.PI / 2, 9);
    view.update(base, 0, null);
    expect(m.screens.map((s) => s.visible)).toEqual([false, false]);
    base.rooms = [{ key: `${h.id}:1`, sides: [{ id: h.id, side: 1 }], cells: new Set(), volume: 1, fill: 1 }];
    base.roomsRevision++;
    view.update(base, 0, null);
    expect(m.screens.map((s) => s.visible)).toEqual([false, true]);
    base.removeHatch(h.id);
    view.sync(base, false);
    expect(view.hatchModel(h.id)).toBeUndefined();
    expect(added.some((a) => a.o === m.root)).toBe(false);
  });

  it('marks a leak cell with a pulsing outline', () => {
    const { view } = stage();
    view.warmed();
    view.leak.show({ x: 7, y: 1, z: -2 }, 0);
    expect(view.leak.root.visible).toBe(true);
    expect(view.leak.root.position.toArray()).toEqual([7, 1, -2]);
    const box = new THREE.Box3().setFromObject(view.leak.root);
    expect(box.min.x).toBeCloseTo(7 - T.base.leak.bar / 2, 6);
    expect(box.max.y).toBeCloseTo(2 + T.base.leak.bar / 2, 6);
    const lo = (view.leak.root.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
    const a = lo.opacity;
    view.leak.show({ x: 7, y: 1, z: -2 }, 0.25 / T.base.leak.hz);
    expect(lo.opacity).not.toBe(a);
    view.leak.show(null, 0);
    expect(view.leak.root.visible).toBe(false);
  });
```
- the "takes everything out on dispose" test keeps passing (the marker is detached in `dispose`).

`tests/game/itemIcons.test.ts`, add:
```ts
  it('has a blank picture for every build kind, and lists every solid material for block pictures', () => {
    for (const k of BUILD_KINDS) expect(NO_BUILD_ICONS[k]).toBe('');
    const mats = blockMaterials();
    expect(mats).toContain(BRICK);
    expect(mats).toContain(REGOLITH);
    expect(mats).not.toContain(AIR);
    expect(mats).not.toContain(WATER);
    expect(NO_BLOCK_ICONS[BRICK]).toBeUndefined();
  });
```
with the imports `BUILD_KINDS` from `../../src/data/modules`, `NO_BUILD_ICONS`, `NO_BLOCK_ICONS`, `blockMaterials` from
`../../src/game/itemIcons`, and `AIR, BRICK, REGOLITH, WATER` from `../../src/geology/materials`.

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run tests/game/hatchModel.test.ts tests/game/builderView.test.ts tests/game/baseView.test.ts tests/game/itemIcons.test.ts`
Expected: FAIL (`buildHatch`, `builderView.ts`, `leak`, `NO_BUILD_ICONS` missing).

- [ ] **Step 3: Implement**

`src/game/moduleModels.ts`:
- change the modules import to `import { MODULES, type BuildKind, type ModuleKind } from '../data/modules';`
- add after `MODULE_VIEW`:
```ts
/** The direction each build kind is pictured from on the build strip. */
export const BUILD_VIEW: Readonly<Record<BuildKind, readonly [number, number, number]>> = {
  solar: [0.9, 0.7, -1.2], extractor: [1, 0.8, 1.2], generator: [1, 0.8, 1.2], hatch: [1.2, 0.6, 1.6],
};

/** An airlock hatch's model: the frame, the door and a status screen on each face (front first). */
export interface HatchModel { root: THREE.Group; screens: [THREE.Mesh, THREE.Mesh] }

/**
 * An airlock hatch (base part 1b, 4): a frame filling its two cells, a recessed door in the airlock colour with a lit
 * mark over it, and a small status screen on each face, drawn with `screen` when given. The origin is the middle of
 * its floor; its front faces +z.
 */
export function buildHatch(mats: ModelMaterials, screen?: THREE.Material): HatchModel {
  const root = new THREE.Group(), [w, h, d] = B.hatch.size, [sw, sh] = B.hatch.screenSize, t = 0.1, door = d - 0.3;
  const frame = mats.get(C.trim, { metal: 0.4, rough: 0.5 });
  for (const sx of [-1, 1]) part(new THREE.BoxGeometry(t, h, d), frame, root, sx * (w / 2 - t / 2), h / 2, 0);
  for (const y of [t / 2, h - t / 2]) part(new THREE.BoxGeometry(w - 2 * t, t, d), frame, root, 0, y, 0);
  part(new THREE.BoxGeometry(w - 2 * t, h - 2 * t, door), mats.get(C.warn), root, 0, h / 2, 0);
  const glow = mats.get(C.glow, { glow: true }), dark = mats.get(C.dark);
  const screens: THREE.Mesh[] = [];
  for (const side of [1, -1]) {
    const z = side * (door / 2 + 0.005);
    part(new THREE.BoxGeometry(0.3, 0.05, 0.01), glow, root, 0, h - t - 0.08, z);
    const s = part(new THREE.PlaneGeometry(sw, sh), screen ?? dark, root, 0, 1.3, z);
    s.rotation.y = side > 0 ? 0 : Math.PI;
    screens.push(s);
  }
  return { root, screens: [screens[0], screens[1]] };
}
```
- change `paintGhost`'s signature to `export function paintGhost(m: { root: THREE.Object3D }, mat: THREE.Material): void`.

`src/game/builderView.ts`:
```ts
import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import { MODULE_KEY } from './baseView';
import { disposeGeometry, part, type ModelMaterials } from './itemModels';

const BU = T.base.builder;
type Add = (o: THREE.Object3D, key: string) => void;
type Detach = (o: THREE.Object3D) => void;
/** Colours: the body, trim, the hopper, the solar cells, the tray and the status light. */
const C = { body: 0xc9b98f, trim: 0x5a6068, hopper: 0x8a8f96, cell: 0x2f55a8, tray: 0x3a3e45, glow: 0x5dff8f } as const;

/**
 * The builder unit (base part 1b, 3): a box with a hopper on top, an output tray on the front, a small solar panel and
 * a status light, all inside its 2 × 1.6 × 1.4 m collision box. The origin is its floor's middle; the front is +z.
 */
export function buildBuilder(mats: ModelMaterials): THREE.Group {
  const g = new THREE.Group(), [w, h, d] = BU.size, bodyH = 1.1, bodyD = d - 0.3;
  part(new THREE.BoxGeometry(w, bodyH, bodyD), mats.get(C.body, { rough: 0.6 }), g, 0, bodyH / 2, -0.15);
  part(new THREE.BoxGeometry(w, 0.08, bodyD), mats.get(C.trim), g, 0, bodyH + 0.04, -0.15);
  part(new THREE.CylinderGeometry(0.5, 0.25, h - bodyH - 0.08, 4), mats.get(C.hopper, { metal: 0.4, rough: 0.5 }), g, -0.45, bodyH + 0.08 + (h - bodyH - 0.08) / 2, -0.2)
    .rotation.y = Math.PI / 4;
  const panel = part(new THREE.BoxGeometry(0.8, 0.04, 0.6), mats.get(C.cell, { metal: 0.15, rough: 0.35 }), g, 0.5, bodyH + 0.3, -0.2);
  panel.rotation.x = -0.35;
  part(new THREE.BoxGeometry(0.06, 0.25, 0.06), mats.get(C.trim), g, 0.5, bodyH + 0.16, -0.2);
  part(new THREE.BoxGeometry(1.0, 0.08, 0.28), mats.get(C.tray), g, 0, 0.45, d / 2 - 0.15);
  part(new THREE.BoxGeometry(0.16, 0.08, 0.02), mats.get(C.glow, { glow: true }), g, 0.7, bodyH - 0.15, d / 2 - 0.29);
  g.traverse((c) => {
    if (c instanceof THREE.Mesh) c.castShadow = c.receiveShadow = true;
  });
  return g;
}

/**
 * The builder unit in the scene. Its model goes in at the start of a visit, shown while the shaders warm so nothing
 * here compiles in play, then shown only once the lander has unloaded it.
 */
export class BuilderView {
  readonly model: THREE.Group;
  private warm = true;
  private placed = false;

  constructor(add: Add, private readonly detach: Detach, mats: ModelMaterials) {
    this.model = buildBuilder(mats);
    add(this.model, MODULE_KEY);
  }

  sync(b: { x: number; y: number; z: number; yaw: number } | null): void {
    this.placed = !!b;
    if (b) {
      this.model.position.set(b.x, b.y, b.z);
      this.model.rotation.y = b.yaw;
    }
    this.model.visible = this.warm || this.placed;
  }

  warmed(): void {
    this.warm = false;
    this.model.visible = this.placed;
  }

  dispose(): void {
    this.detach(this.model);
    disposeGeometry(this.model);
  }
}
```
(The panel's tilt keeps it under 1.6 m: its middle at 1.4 m, half its depth 0.3 m at sin 0.35 ≈ 0.1 m.)

`src/game/baseView.ts`:
- imports: add `import { hatchYaw } from './base';` (alongside the `type Base, type Module` import), `import type { Cell } from './rooms';`, and `buildHatch, type HatchModel` from `./moduleModels`.
- add the marker class after `makeScreen`:
```ts
const LK = T.base.leak;

/**
 * The leak marker (base part 1b, 4; ruling 11): twelve thin bars outlining a cell, in one see-through red material of
 * the ghost's kind (no new program), pulsing. In the scene from the start, shown while the shaders warm.
 */
export class LeakMarker {
  readonly root = new THREE.Group();
  private readonly material = new THREE.MeshBasicMaterial({ color: LK.color, transparent: true, opacity: LK.high, depthWrite: false });
  private readonly geos: THREE.BufferGeometry[] = [];

  constructor(add: Add, private readonly detach: Detach) {
    const b = LK.bar;
    for (const a of [0, 1, 2])
      for (const u of [0, 1])
        for (const v of [0, 1]) {
          const size = [b, b, b], pos = [0, 0, 0], [o1, o2] = [0, 1, 2].filter((k) => k !== a);
          size[a] = 1 + b;
          pos[a] = 0.5;
          pos[o1] = u;
          pos[o2] = v;
          const g = new THREE.BoxGeometry(size[0], size[1], size[2]);
          this.geos.push(g);
          const m = new THREE.Mesh(g, this.material);
          m.position.set(pos[0], pos[1], pos[2]);
          m.renderOrder = 2;
          this.root.add(m);
        }
    add(this.root, MODULE_KEY);
  }

  warmed(): void {
    this.root.visible = false;
  }

  /** Outlines a cell (by its low corner), its opacity pulsing at `hz` with the time; hidden for null. */
  show(cell: Cell | null, time: number): void {
    if (!cell) {
      this.root.visible = false;
      return;
    }
    this.root.position.set(cell.x, cell.y, cell.z);
    this.material.opacity = LK.low + (LK.high - LK.low) * (0.5 + 0.5 * Math.sin(2 * Math.PI * LK.hz * time));
    this.root.visible = true;
  }

  dispose(): void {
    this.detach(this.root);
    for (const g of this.geos) g.dispose();
    this.material.dispose();
  }
}
```
- in `BaseView`: fields
```ts
  readonly leak: LeakMarker;
  private readonly hatchShown = new Map<number, { model: HatchModel; screen: Screen }>();
  private roomsRev = -1;
```
  constructor, after the stand-in is added: `this.leak = new LeakMarker(add, detach);`
  `warmed()`: add `this.leak.warmed();`
  add `hatchModel(id: number): HatchModel | undefined { return this.hatchShown.get(id)?.model; }`
  `hasScreens()`: first line `if (this.hatchShown.size) return true;`
  `sync()`, before `this.doorsRev = -1;`:
```ts
    const hids = new Set(base.hatches.map((h) => h.id));
    for (const [id, s] of this.hatchShown) {
      if (hids.has(id)) continue;
      this.detach(s.model.root);
      disposeGeometry(s.model.root);
      this.freeScreen(s.screen);
      this.hatchShown.delete(id);
    }
    for (const h of base.hatches) {
      if (this.hatchShown.has(h.id)) continue;
      const screen = makeScreen(), model = buildHatch(this.mats, screen.material);
      model.root.position.set(h.x + 0.5, h.y, h.z + 0.5);
      model.root.rotation.y = hatchYaw(h.dir);
      model.root.traverse((c) => {
        if (c instanceof THREE.Mesh) c.castShadow = c.receiveShadow = true;
      });
      this.add(model.root, MODULE_KEY);
      this.hatchShown.set(h.id, { model, screen });
    }
    this.roomsRev = -1;
```
  `update()`, after the doors block:
```ts
    if (base.roomsRevision !== this.roomsRev) {
      this.roomsRev = base.roomsRevision;
      for (const h of base.hatches) {
        this.hatchShown.get(h.id)?.model.screens.forEach((s, side) => {
          s.visible = base.rooms.some((r) => r.sides.some((q) => q.id === h.id && q.side === side));
        });
      }
    }
```
  `drawScreens()`: after the module loop add
```ts
    for (const s of this.hatchShown.values()) {
      const scr = s.screen;
      if (scr.canvas && scr.texture && paintScreen(scr.canvas, lines, null)) scr.texture.needsUpdate = true;
    }
```
  `dispose()`: before `this.detach(this.lamp);` add
```ts
    for (const s of this.hatchShown.values()) {
      this.detach(s.model.root);
      disposeGeometry(s.model.root);
      this.freeScreen(s.screen);
    }
    this.hatchShown.clear();
    this.leak.dispose();
```

`src/game/itemIcons.ts`: imports gain `import { BUILD_KINDS, type BuildKind } from '../data/modules';`,
`import { GLASS, MATERIALS } from '../geology/materials';` and `BUILD_VIEW, buildHatch` from `./moduleModels`. Add at
the end:
```ts
/** Every block's picture (base part 1b: the builder's cards, the HUD's chosen block), by material; none without WebGL. */
export type BlockIcons = Readonly<Record<number, string>>;
export const NO_BLOCK_ICONS: BlockIcons = {};
/** The direction a block is pictured from. */
export const BLOCK_VIEW = [1, 0.9, 1.25] as const;

/** Every solid material: what can be a block. */
export function blockMaterials(): number[] {
  return Object.values(MATERIALS).filter((m) => m.solid).map((m) => m.id);
}

/** Renders a 1 m cube of each solid material in its colour; glass a little glossy. */
export function makeBlockIcons(stage: Stage): BlockIcons {
  const px = T.equip.iconPx, out: Record<number, string> = {}, geo = new THREE.BoxGeometry(1, 1, 1);
  for (const id of blockMaterials()) {
    const mesh = new THREE.Mesh(geo, stage.mats.get(MATERIALS[id].color, { rough: id === GLASS ? 0.25 : 0.85 }));
    stage.shoot(mesh, BLOCK_VIEW, px, px, 28, 1.25);
    out[id] = stage.canvas().toDataURL();
  }
  geo.dispose();
  return out;
}

/** The build strip's pictures: the three machines and the hatch (base part 1b, 5); '' without WebGL. */
export type BuildIcons = Readonly<Record<BuildKind, string>>;
export const NO_BUILD_ICONS: BuildIcons = Object.fromEntries(BUILD_KINDS.map((k) => [k, ''])) as Record<BuildKind, string>;

export function makeBuildIcons(stage: Stage): BuildIcons {
  const px = T.equip.iconPx, out = {} as Record<BuildKind, string>;
  for (const k of BUILD_KINDS) {
    let root: THREE.Object3D;
    if (k === 'hatch') root = buildHatch(stage.mats).root;
    else {
      const m = buildModule(k, stage.mats);
      setLegs(m, [0.4, 0.4, 0.4, 0.4]);
      root = m.root;
    }
    stage.shoot(root, BUILD_VIEW[k], px, px, 28, 1.15);
    out[k] = stage.canvas().toDataURL();
    disposeGeometry(root);
  }
  return out;
}
```

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/game && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/game/moduleModels.ts src/game/builderView.ts src/game/baseView.ts src/game/itemIcons.ts tests/game/hatchModel.test.ts tests/game/builderView.test.ts tests/game/baseView.test.ts tests/game/itemIcons.test.ts
git commit -m "feat(game): hatch and builder unit models, the leak marker, block and build pictures"
```

---

### Task 7: The builder screen

Spec 3 (use): three recipe cards, each the output block's picture with its inputs drawn as block pictures; "Make 1",
"Make 10", "Make all"; the queue, the tray and "Take all"; the base network status. HTML; its view state is pure and
tested.

**Files:** create `src/game/builderScreen.ts`; modify `src/game/game.css`; test `tests/game/builderScreen.test.ts`.

**Interfaces**

Consumes: `BuilderUnit`, `canMake`, `held` (Task 3); `RECIPES`, `RECIPE_IDS`, `RecipeId` (Task 2); `BlockIcons`
(Task 6); `ScreenLine` from `src/game/screens.ts`; `el`, `hex`, `setTitle` from `src/game/dom.ts`; `material`.

Produces:
```ts
// src/game/builderScreen.ts
export interface BuilderCard { recipe: RecipeId; output: number; count: number; seconds: number; inputs: { material: number; have: number }[]; canMake: number }
export interface BuilderScreenState {
  cards: BuilderCard[]; job: { recipe: RecipeId; share: number } | null; queue: RecipeId[];
  tray: Record<RecipeId, number>; waiting: boolean; network: ScreenLine[];
}
export function builderScreenState(u: BuilderUnit, sources: readonly Cargo[], network: ScreenLine[]): BuilderScreenState;
export function statusText(s: BuilderScreenState): string;
export interface BuilderSource { view(): BuilderScreenState | null; make(r: RecipeId, n: number | 'all'): void; takeAll(): void; clear(): void }
export class BuilderScreen {
  constructor(parent: HTMLElement, icons: BlockIcons, source: BuilderSource);
  onClose: () => void;
  isOpen(): boolean; open(): void; close(): void; refresh(): void; dispose(): void;
}
```

- [ ] **Step 1: Write the failing test**

`tests/game/builderScreen.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { BuilderUnit } from '../../src/game/builderUnit';
import { builderScreenState, statusText } from '../../src/game/builderScreen';
import { Cargo } from '../../src/game/cargo';
import { itemKg, type ItemKind } from '../../src/game/mass';
import { BRICK, GLASS, REGOLITH, SAND, SANDSTONE } from '../../src/geology/materials';

const block = (material: number): ItemKind => ({ kind: 'block', material });
function cargo(m: number, n: number): Cargo {
  const c = new Cargo(Infinity);
  for (let i = 0; i < n; i++) c.add(block(m), itemKg(block(m)));
  return c;
}

describe('the builder screen state', () => {
  it('shows each card with its inputs held and how many it could make', () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    const s = builderScreenState(u, [cargo(REGOLITH, 5), cargo(SAND, 2)], [{ text: 'BASE' }]);
    expect(s.cards.map((c) => c.recipe)).toEqual(['brick', 'glass', 'cutStone']);
    expect(s.cards[0]).toMatchObject({ output: BRICK, count: 2, seconds: 8, canMake: 3 });
    expect(s.cards[1].output).toBe(GLASS);
    expect(s.cards[1].inputs).toEqual([{ material: SAND, have: 2 }, { material: REGOLITH, have: 5 }, { material: SANDSTONE, have: 0 }]);
    expect(s.cards[2].canMake).toBe(0);
    expect(s.network).toEqual([{ text: 'BASE' }]);
    expect(statusText(s)).toBe('Idle');
  });

  it('shows the job, the queue, the tray and when it waits for blocks', () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    u.enqueue('brick', 3);
    const src = [cargo(REGOLITH, 2)];
    u.step(2, src);
    u.tray.glass = 4;
    let s = builderScreenState(u, src, []);
    expect(s.job).toEqual({ recipe: 'brick', share: 0.25 });
    expect(s.queue).toEqual(['brick', 'brick']);
    expect(s.tray).toEqual({ brick: 0, glass: 4, cutStone: 0 });
    expect(statusText(s)).toBe('Making Brick 25% · 2 waiting');
    u.step(6, src);
    s = builderScreenState(u, src, []);
    expect(s.waiting).toBe(true);
    expect(statusText(s)).toBe('Waiting for blocks · 2 queued');
  });
});
```

- [ ] **Step 2: Run it and see it fail**

Run: `npx vitest run tests/game/builderScreen.test.ts`
Expected: FAIL (`src/game/builderScreen.ts` does not exist).

- [ ] **Step 3: Implement**

`src/game/builderScreen.ts`:
```ts
import { RECIPES, RECIPE_IDS, type RecipeId } from '../data/recipes';
import { material } from '../geology/materials';
import { BuilderUnit, canMake, held } from './builderUnit';
import type { Cargo } from './cargo';
import { el, hex, setTitle } from './dom';
import type { BlockIcons } from './itemIcons';
import type { ScreenLine } from './screens';

export interface BuilderCard {
  recipe: RecipeId;
  output: number;
  count: number;
  seconds: number;
  /** Each block material it takes, and how many the sources hold. */
  inputs: { material: number; have: number }[];
  canMake: number;
}

export interface BuilderScreenState {
  cards: BuilderCard[];
  job: { recipe: RecipeId; share: number } | null;
  queue: RecipeId[];
  tray: Record<RecipeId, number>;
  /** Jobs are queued but none could start: inputs ran out. */
  waiting: boolean;
  /** The base network, as the hatch screens show it. */
  network: ScreenLine[];
}

/** What the builder screen shows now (base part 1b, 3). */
export function builderScreenState(u: BuilderUnit, sources: readonly Cargo[], network: ScreenLine[]): BuilderScreenState {
  return {
    cards: RECIPE_IDS.map((r) => {
      const rc = RECIPES[r];
      return {
        recipe: r, output: rc.output, count: rc.count, seconds: rc.seconds,
        inputs: rc.takes.map((m) => ({ material: m, have: held(m, sources) })), canMake: canMake(r, sources),
      };
    }),
    job: u.job ? { recipe: u.job.recipe, share: 1 - u.job.left / RECIPES[u.job.recipe].seconds } : null,
    queue: [...u.queue],
    tray: { ...u.tray },
    waiting: !u.job && u.queue.length > 0,
    network,
  };
}

const nameOf = (r: RecipeId): string => material(RECIPES[r].output).name;

/** "Making Brick 25% · 2 waiting", "Waiting for blocks · 2 queued", "Idle". */
export function statusText(s: BuilderScreenState): string {
  if (s.job) return `Making ${nameOf(s.job.recipe)} ${Math.round(s.job.share * 100)}%${s.queue.length ? ` · ${s.queue.length} waiting` : ''}`;
  if (s.waiting) return `Waiting for blocks · ${s.queue.length} queued`;
  return 'Idle';
}

/** What the screen asks the session to do. */
export interface BuilderSource {
  view(): BuilderScreenState | null;
  make(r: RecipeId, n: number | 'all'): void;
  takeAll(): void;
  clear(): void;
}

/**
 * The builder unit's screen (base part 1b, 3): the three recipe cards as block pictures, the queue and the tray as
 * pictures, the buttons, the status line and the base network. Opening frees the mouse; Esc or clicking the view closes.
 * Rebuilt only when what it shows changed.
 */
export class BuilderScreen {
  onClose: () => void = () => {};
  private readonly root: HTMLElement;
  private readonly body: HTMLElement;
  private key = '';
  private readonly unbind: () => void;

  constructor(parent: HTMLElement, private readonly icons: BlockIcons, private readonly source: BuilderSource) {
    const r = (this.root = el('div', 'builder-screen', parent));
    r.hidden = true;
    el('div', 'bs-title', r, 'BUILDER UNIT');
    this.body = el('div', 'bs-body', r);
    el('p', 'bs-hint', r, 'E or Esc closes.');
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && this.isOpen()) this.close();
    };
    const lock = () => {
      if (document.pointerLockElement && this.isOpen()) this.close();
    };
    window.addEventListener('keydown', key);
    document.addEventListener('pointerlockchange', lock);
    this.unbind = () => {
      window.removeEventListener('keydown', key);
      document.removeEventListener('pointerlockchange', lock);
    };
  }

  isOpen(): boolean {
    return !this.root.hidden;
  }

  open(): void {
    this.root.hidden = false;
    this.key = '';
    this.refresh();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  close(): void {
    if (this.root.hidden) return;
    this.root.hidden = true;
    this.onClose();
  }

  /** Redraws when anything shown changed; the session calls it at the HUD's rate while open. */
  refresh(): void {
    if (!this.isOpen()) return;
    const s = this.source.view();
    if (!s) {
      this.close();
      return;
    }
    const k = JSON.stringify(s);
    if (k === this.key) return;
    this.key = k;
    this.draw(s);
  }

  dispose(): void {
    this.unbind();
    this.root.remove();
  }

  /** A block's picture, or its colour where no picture could be drawn; its name in the tooltip. */
  private pic(parent: HTMLElement, m: number, cls: string, count?: number): HTMLElement {
    const box = el('span', `bs-pic ${cls}`, parent);
    setTitle(box, material(m).name);
    const src = this.icons[m];
    if (src) {
      const img = el('img', '', box);
      img.alt = '';
      img.src = src;
    } else box.style.background = hex(material(m).color);
    if (count !== undefined) el('span', 'bs-count', box, String(count));
    return box;
  }

  private button(parent: HTMLElement, text: string, on: () => void, disabled = false): void {
    const b = el('button', 'bs-btn', parent, text);
    b.type = 'button';
    b.disabled = disabled;
    b.onclick = on;
  }

  private draw(s: BuilderScreenState): void {
    const b = this.body;
    b.textContent = '';
    const cards = el('div', 'bs-cards', b);
    for (const c of s.cards) {
      const card = el('div', 'bs-card', cards);
      this.pic(card, c.output, 'bs-out');
      el('div', 'bs-time', card, `${c.seconds} s · ${c.count} →1`);
      const ins = el('div', 'bs-ins', card);
      for (const i of c.inputs) this.pic(ins, i.material, i.have > 0 ? 'bs-in' : 'bs-in bs-none', i.have);
      const row = el('div', 'bs-row', card);
      this.button(row, 'Make 1', () => this.source.make(c.recipe, 1));
      this.button(row, 'Make 10', () => this.source.make(c.recipe, 10));
      this.button(row, `Make all (${c.canMake})`, () => this.source.make(c.recipe, 'all'), c.canMake === 0);
    }
    const side = el('div', 'bs-side', b);
    el('div', 'bs-status', side, statusText(s));
    const queue = el('div', 'bs-queue', side);
    if (s.job) this.pic(queue, RECIPES[s.job.recipe].output, 'bs-job');
    for (const r of s.queue.slice(0, 20)) this.pic(queue, RECIPES[r].output, 'bs-q');
    if (s.queue.length > 20) el('span', 'bs-more', queue, `+${s.queue.length - 20}`);
    this.button(side, 'Clear queue', () => this.source.clear(), s.queue.length === 0);
    el('div', 'bs-label', side, 'Tray');
    const tray = el('div', 'bs-tray', side);
    for (const r of RECIPE_IDS) if (s.tray[r] > 0) this.pic(tray, RECIPES[r].output, 'bs-in', s.tray[r]);
    this.button(side, 'Take all', () => this.source.takeAll(), RECIPE_IDS.every((r) => s.tray[r] === 0));
    const net = el('div', 'bs-net', side);
    for (const l of s.network) el('div', l.warn ? 'bs-line warn' : 'bs-line', net, l.text);
  }
}
```
`src/game/game.css`, at the end:
```css
.builder-screen { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); display: flex; flex-direction: column; gap: 8px; padding: 14px 16px; background: rgba(8, 10, 18, 0.92); border: 1px solid rgba(255, 255, 255, 0.25); border-radius: 6px; pointer-events: auto; }
.bs-title { font-size: 14px; letter-spacing: 0.12em; opacity: 0.8; }
.bs-body { display: flex; gap: 14px; }
.bs-cards { display: flex; gap: 10px; }
.bs-card { display: flex; flex-direction: column; align-items: center; gap: 6px; width: 190px; padding: 8px; border: 1px solid rgba(255, 255, 255, 0.18); border-radius: 4px; }
.bs-pic { position: relative; display: inline-block; width: 40px; height: 40px; border-radius: 3px; }
.bs-pic img { width: 100%; height: 100%; object-fit: contain; }
.bs-out { width: 96px; height: 96px; }
.bs-none { opacity: 0.35; }
.bs-count { position: absolute; right: 1px; bottom: 0; font-size: 11px; text-shadow: 0 0 3px #000; }
.bs-ins, .bs-queue, .bs-tray { display: flex; flex-wrap: wrap; gap: 4px; }
.bs-queue .bs-pic { width: 28px; height: 28px; }
.bs-job { outline: 2px solid #5dff8f; }
.bs-time, .bs-label, .bs-hint { font-size: 12px; opacity: 0.75; }
.bs-row { display: flex; gap: 4px; }
.bs-btn { font: inherit; font-size: 12px; padding: 3px 6px; color: #f4f6ff; background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(255, 255, 255, 0.3); border-radius: 3px; cursor: pointer; }
.bs-btn:disabled { opacity: 0.4; cursor: default; }
.bs-side { display: flex; flex-direction: column; gap: 6px; width: 220px; }
.bs-status { font-size: 13px; }
.bs-net { font-size: 12px; line-height: 1.35; opacity: 0.85; }
.bs-line.warn { color: #ff8a7a; }
```

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/game/builderScreen.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/game/builderScreen.ts src/game/game.css tests/game/builderScreen.test.ts
git commit -m "feat(game): the builder screen with block pictures, queue, tray and network"
```

---

### Task 8: Wiring: the builder arrives, E at the builder and at hatches, rooms rechecked live, breathing in rooms

Spec 3 (arrival, use, inputs, "Take all"), 4 (crossing, air, rechecks, building airtight: live recheck, room line,
leaks badge, refusing a leaking block, digging still allowed), 6 (saving runs through the base record). The base part
1 airlock and module air leave the session here; build mode is reworked in Task 9.

**Files:** modify `src/game/base.ts` (add `beyond`), `src/game/session.ts`, `src/game/hud.ts`, `src/game/game.css`,
`src/main.ts`; tests: add to `tests/game/baseRooms.test.ts`, modify `tests/game/hud.test.ts`.

**Interfaces**

Consumes: everything of Tasks 3 to 7: `BuilderUnit`, `builderSpot`, `canMake`; `worldCells`, `RoomWorld`, `Cell`;
`Base` (`recheck`, `roomAir`, `hatchNear`, `nearestHatch`, `status`, `bordersRoom`, `payOwed`, `setBuilder`,
`getHatch`, `NO_ROOM_AIR`, `RoomAir`, `RoomStatus`, `HatchSide`, `Side`, `Hatch`); `BuilderView`;
`builderScreenState`, `BuilderScreen`, `BuilderSource`, `BuilderScreenState`; `makeBlockIcons`, `BlockIcons`,
`NO_BLOCK_ICONS`; `seals`; `distToRect`, `groundBelow` (base.ts).

Produces:
```ts
// src/game/base.ts
export function beyond(h: Hatch, side: Side): Vec3;     // feet hatch.out m out from a face, at the hatch's floor
// src/game/session.ts
// HudState: `inBase` and `airlock` are replaced by
//   inRoom: boolean; hatch: boolean; builder: boolean; room: { status: RoomStatus; dist: number } | null;
//   selected: { name: string; count: number; material: number; leaks: boolean } | null;
// GameSession gains: onBuilder: (open: boolean) => void; builderSource(): BuilderSource; builderClosed(): void;
//   debugBuilder(): BuilderScreenState | null; debugBase() reports hatches, rooms, leaks, builder and kit.
// src/game/hud.ts
export function roomText(r: HudState['room']): string | null;
// promptText takes 'hatch' | 'inRoom' | 'builder' instead of 'airlock' | 'inBase'
// Hud constructor: (root, icons, moduleIcons, blockIcons: BlockIcons)
```

- [ ] **Step 1: Write the failing tests**

`tests/game/baseRooms.test.ts`, add `beyond` to the base import and inside `describe('hatches', ...)`:
```ts
  it('puts you 1.5 m out from the far face, at the hatch floor', () => {
    const { h } = built();
    expect(beyond(h, 0)).toEqual({ x: 1.5, y: 0, z: 1.5 });
    expect(beyond(h, 1)).toEqual({ x: 1.5, y: 0, z: -2.5 });
    expect(beyond({ ...h, dir: 3 }, 0)).toEqual({ x: -0.5, y: 0, z: -0.5 });
  });
```
`tests/game/hud.test.ts`: import `roomText` too; replace `describe('the prompt', ...)`'s `S` and first test with:
```ts
  const S = { aboard: false, canBoard: false, nearBody: false, bodyAimed: false, hatch: false, inRoom: false, builder: false };

  it('says what E does here, the hatch first inside a room', () => {
    expect(promptText(S)).toBe('');
    expect(promptText({ ...S, aboard: true })).toBe('E: step out · click a screen');
    expect(promptText({ ...S, canBoard: true })).toBe('E: board');
    expect(promptText({ ...S, hatch: true })).toBe('E: cycle the hatch');
    expect(promptText({ ...S, canBoard: true, hatch: true })).toBe('E: board');
    expect(promptText({ ...S, canBoard: true, hatch: true, inRoom: true })).toBe('E: cycle the hatch');
    expect(promptText({ ...S, builder: true })).toBe('E: the builder unit');
    expect(promptText({ ...S, nearBody: true })).toBe("E: the body's kit");
    expect(promptText({ ...S, bodyAimed: true })).toBe('F: load the body onto the mule');
  });
```
and add:
```ts
describe('the room line', () => {
  it('says sealed, filling, leaks with the distance, or that no oxygen is left', () => {
    expect(roomText(null)).toBeNull();
    expect(roomText({ status: { kind: 'sealed' }, dist: 0 })).toBe('Room: sealed');
    expect(roomText({ status: { kind: 'filling', share: 0.6 }, dist: 0 })).toBe('Room: filling 60%');
    expect(roomText({ status: { kind: 'leaks', cell: { x: 0, y: 0, z: 0 } }, dist: 4.2 })).toBe('Room: leaks (4 m)');
    expect(roomText({ status: { kind: 'empty', share: 0.1 }, dist: 0 })).toBe('No oxygen to fill the room');
    expect(roomText({ status: { kind: 'none' }, dist: 0 })).toBeNull();
  });
});
```

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run tests/game/baseRooms.test.ts tests/game/hud.test.ts`
Expected: FAIL (`beyond` and `roomText` missing).

- [ ] **Step 3: Implement `beyond`, the HUD and the page**

`src/game/base.ts`, after `faceCentre`:
```ts
/** Where your feet go after crossing to a side (base part 1b, 4): hatch.out m out from that face, at the hatch's floor. */
export function beyond(h: Hatch, side: Side): Vec3 {
  const [dx, dz] = DIRS[h.dir], s = side === 0 ? 1 : -1, d = 0.5 + T.base.hatch.out;
  return { x: h.x + 0.5 + dx * s * d, y: h.y, z: h.z + 0.5 + dz * s * d };
}
```

`src/game/hud.ts`:
- imports: `import type { BlockIcons, Icons, ModuleIcons } from './itemIcons';`
- `promptText` becomes:
```ts
/** The prompt line: aboard, what E and a click do; on foot, what E or F would do here (in a room E works the hatch first). */
export function promptText(s: Pick<HudState, 'aboard' | 'canBoard' | 'nearBody' | 'bodyAimed' | 'hatch' | 'inRoom' | 'builder'> & { build?: BuildHud | null }): string {
  if (s.build) return BUILD_PROMPT;
  if (s.aboard) return 'E: step out · click a screen';
  if (s.hatch && s.inRoom) return 'E: cycle the hatch';
  if (s.canBoard) return 'E: board';
  if (s.hatch) return 'E: cycle the hatch';
  if (s.builder) return 'E: the builder unit';
  if (s.nearBody) return "E: the body's kit";
  if (s.bodyAimed) return 'F: load the body onto the mule';
  return '';
}

/** The room line (base part 1b, 4; rulings 9 and 10). */
export function roomText(r: HudState['room']): string | null {
  if (!r) return null;
  switch (r.status.kind) {
    case 'sealed': return 'Room: sealed';
    case 'filling': return `Room: filling ${pct(r.status.share)}%`;
    case 'empty': return 'No oxygen to fill the room';
    case 'leaks': return `Room: leaks (${formatDistance(r.dist)})`;
    default: return null;
  }
}
```
- fields:
```ts
  /** The nearest hatch's room (base part 1b, 4). */
  private readonly roomLine: HTMLElement;
  /** The block chosen for placing: its picture and the "leaks" badge. */
  private readonly chosen: { root: HTMLElement; pic: HTMLImageElement; badge: HTMLElement };
```
- constructor signature `constructor(root: HTMLElement, private readonly icons: Icons, moduleIcons: ModuleIcons, private readonly blockIcons: BlockIcons)`;
  after `this.baseAir = ...; this.baseAir.hidden = true;` add
```ts
    this.roomLine = el('div', 'room-line', b);
    this.roomLine.hidden = true;
    const ch = el('div', 'chosen-block', b);
    const cpic = el('img', 'chosen-pic', ch);
    cpic.alt = '';
    this.chosen = { root: ch, pic: cpic, badge: el('span', 'leaks-badge', ch, 'leaks') };
    ch.hidden = true;
```
- in `update`, after `this.baseAir.hidden = !s.baseAir;`:
```ts
    const rt = roomText(s.room);
    this.roomLine.hidden = !rt;
    if (rt) {
      setText(this.roomLine, rt);
      this.roomLine.classList.toggle('warn', s.room?.status.kind === 'leaks' || s.room?.status.kind === 'empty');
    }
    const sel = s.selected, c = this.chosen;
    c.root.hidden = !sel;
    if (sel) {
      const src = this.blockIcons[sel.material] ?? '';
      if ((c.pic.getAttribute('src') ?? '') !== src) {
        if (src) c.pic.src = src;
        else c.pic.removeAttribute('src');
      }
      c.pic.hidden = !src;
      c.root.style.background = src ? '' : hex(material(sel.material).color);
      setTitle(c.root, `${sel.name} (${sel.count})${sel.leaks ? ': leaks' : ''}`);
      c.badge.hidden = !sel.leaks;
    }
```
  with `import { material } from '../geology/materials';`.

`src/game/game.css`, at the end:
```css
.room-line { position: absolute; left: 50%; top: 92px; transform: translateX(-50%); padding: 2px 10px; font-size: 14px; color: #bfe9ff; background: rgba(8, 10, 18, 0.6); border-radius: 4px; }
.room-line.warn { color: #ff8a7a; }
.chosen-block { position: absolute; left: calc(50% + 150px); bottom: 64px; width: 44px; height: 44px; border-radius: 4px; background: rgba(8, 10, 18, 0.6); border: 1px solid rgba(255, 255, 255, 0.25); }
.chosen-pic { width: 100%; height: 100%; object-fit: contain; }
.leaks-badge { position: absolute; left: 50%; top: -14px; transform: translateX(-50%); padding: 0 4px; font-size: 10px; color: #fff; background: #d8432f; border-radius: 3px; }
.hud-layer.aboard .chosen-block, .hud-layer.aboard .room-line, .hud-layer.building .chosen-block { display: none; }
```

`src/main.ts`:
- imports: `BlockIcons, NO_BLOCK_ICONS, makeBlockIcons` from `./game/itemIcons`; `import { BuilderScreen } from './game/builderScreen';`
- after the module pictures block:
```ts
/** Every block's picture, for the builder screen and the HUD's chosen block. */
let blockIcons: BlockIcons = NO_BLOCK_ICONS;
if (stage) {
  try {
    blockIcons = makeBlockIcons(stage);
  } catch (err) {
    console.warn(`Block pictures could not be drawn: ${errText(err)}`);
  }
}
```
- `const hud = new Hud(hudRoot, icons, moduleIcons, blockIcons);`
- after `const screen = new EquipmentScreen(...)`:
```ts
const builderScreen = new BuilderScreen(hudRoot, blockIcons, session.builderSource());
builderScreen.onClose = () => session.builderClosed();
session.onBuilder = (open) => (open ? builderScreen.open() : builderScreen.close());
```
- in `play`, after `screen.close();` add `builderScreen.close();`; in `session.onRunOver` add `builderScreen.close();`
- `session.onHud`: add `builderScreen.refresh();`
- in the dev `game` object add `debugBuilder: () => session.debugBuilder(),`.

- [ ] **Step 4: Wire the session**

`src/game/session.ts`:

Imports: `material, seals` from `../geology/materials`; `import type { RecipeId } from '../data/recipes';`; from
`./base`: `Base, DIRS, NO_ROOM_AIR, beyond, distToRect, groundBelow, pickModule, removeRefusal, sunHeight, type Hatch,
type HatchSide, type Network, type Placement, type RoomAir, type RoomStatus, type Side` (drop `NO_AIR`, `AirHere`,
`Module`); `import { BuilderUnit, builderSpot, canMake } from './builderUnit';`;
`import { builderScreenState, type BuilderScreenState, type BuilderSource } from './builderScreen';`;
`import { BuilderView } from './builderView';`; `import { worldCells, type Cell, type RoomWorld } from './rooms';`.

`HudState`: replace the `inBase` and `airlock` fields with
```ts
  /** In a closed room. */
  inRoom: boolean;
  /** E cycles a hatch from here. */
  hatch: boolean;
  /** E opens the builder screen from here. */
  builder: boolean;
  /** The nearest hatch's room within room.near, or null (base part 1b, 4). */
  room: { status: RoomStatus; dist: number } | null;
```
and `selected` with
`selected: { name: string; count: number; material: number; leaks: boolean } | null;` (doc: "...; `leaks` when it is
loose or porous").

Fields: replace `private air: Readonly<AirHere> = NO_AIR;` with `private air: Readonly<RoomAir> = NO_ROOM_AIR;` and add
```ts
  /** The builder unit in the scene. */
  private builderView: BuilderView | null = null;
  /** The builder screen is open. */
  private builderOpen = false;
  /** A hatch cycling: which, the side you go to, and the seconds left (ruling 24). */
  private crossing: { id: number; to: Side; left: number } | null = null;
  /** Rooms wait to be checked until the ground under every hatch is loaded (ruling 27). */
  private roomsDirty = true;
  private cells: { dig: object; world: RoomWorld } | null = null;
  /** The builder screen opens or closes (main.ts shows it). */
  onBuilder: (open: boolean) => void = () => {};
```

Constructor, `s.onBlocks`: add as its last line
```ts
      // Live airtightness (base part 1b, 4): a block placed or dug near a hatch rechecks the rooms at once.
      if (at.some((b) => this.base.nearestHatch({ x: b.x + 0.5, y: b.y + 0.5, z: b.z + 0.5 }, T.base.room.near))) this.recheckRooms();
```

`begin`: replace `this.air = NO_AIR;` with
```ts
    this.air = NO_ROOM_AIR;
    this.crossing = null;
    this.builderOpen = false;
    this.roomsDirty = true;
    this.cells = null;
    if (!this.base.owed.empty()) {
      const kg = this.base.payOwed(this.lander.hold);
      this.onMessage(`Base part 1 modules came down: ${formatMass(kg)} of their cost is back in the hold${this.base.owed.empty() ? '' : ', the rest as it has room'}`);
    }
```
After `this.baseView.sync(this.base, false);`:
```ts
    this.builderView = new BuilderView((o, k) => s.addObject(o, k), (o) => s.detachObject(o), mats);
    this.builderView.sync(this.base.builder);
```
After `this.baseView.warmed();` add `this.builderView.warmed();`.

`stop`: after `this.baseView = null;` add
```ts
    this.builderView?.dispose();
    this.builderView = null;
    if (this.builderOpen) {
      this.builderOpen = false;
      this.onBuilder(false);
    }
```

`debugBase` becomes:
```ts
  /** Browser checks: the base's machines, hatches, rooms, leaks, builder, kit, stores, network and the air here. */
  debugBase(): {
    modules: { id: number; kind: string; x: number; y: number; z: number; yaw: number }[];
    hatches: (Hatch & { status: string })[]; rooms: { key: string; volume: number; fill: number }[];
    leaks: { hatch: number; cell: Cell }[]; builder: ReturnType<BuilderUnit['toJSON']> | null; kit: Record<string, number>;
    water: number; oxygen: number; hopper: number; network: Network;
    air: { room: string | null; breathable: boolean; refill: boolean }; sun: number;
  } {
    const b = this.base;
    return {
      modules: b.modules.map((m) => ({ id: m.id, kind: m.kind, x: m.x, y: m.y, z: m.z, yaw: m.yaw })),
      hatches: b.hatches.map((h) => ({ ...h, status: b.status(h).kind })),
      rooms: b.rooms.map((r) => ({ key: r.key, volume: r.volume, fill: r.fill })),
      leaks: b.leaks.map((l) => ({ hatch: l.hatch, cell: { ...l.cell } })),
      builder: b.builder?.toJSON() ?? null, kit: { ...b.kit },
      water: b.water, oxygen: b.oxygen, hopper: b.hopper, network: b.network,
      air: { room: this.air.room?.key ?? null, breathable: this.air.breathable, refill: this.air.refill }, sun: this.sun,
    };
  }

  /** Browser checks: the builder screen's state (whether or not it is open), or null before the builder arrives. */
  debugBuilder(): BuilderScreenState | null {
    const u = this.base.builder;
    return u ? builderScreenState(u, this.builderSources(u), baseScreen(this.base.screenState(this.sun))) : null;
  }
```

`place` becomes (spec 4 "Building airtight", 5; ruling 26):
```ts
  private place(): void {
    if (!this.active() || this.build?.open) return;
    const why = { text: '' }, m = this.selected;
    const r = this.scene.placeAimed(m, placeFrom(this.bag(), this.muleIfNear), (b) => {
      if (this.base.protects(b)) why.text = "Can't place a block in a machine's, the builder's or a hatch's footprint";
      else if (!seals(m) && this.base.bordersRoom(b)) why.text = 'That block leaks: use brick, glass or cut stone';
      else if (this.player.overlaps(b)) why.text = "Can't place a block where you stand";
      else return false;
      return true;
    });
    if (!r) return;
    if (!r.ok && r.reason === 'player') this.onMessage(why.text, true);
    if (r.ok) {
      this.dirty = true;
      this.fixSelected();
    }
  }
```
Digging needs no change: a wall block dug near a hatch fires `onBlocks`, the recheck finds the room open, and
"Room depressurised" shows.

`board` becomes:
```ts
  private board(): void {
    if (this.waiting || this.fade.busy()) return;
    if (this.aboard) {
      const why = stepOutRefusal(this.kit);
      if (why) {
        this.onMessage(why, true);
        return;
      }
      this.startFade('leave');
      return;
    }
    this.eyeAt(this.eye);
    this.setChest();
    const hs = this.base.hatchNear(this.chest);
    // In a room the hatch comes first; outside, the lander does.
    if (hs && this.air.room) {
      this.cycleHatch(hs);
      return;
    }
    if (this.lander.canBoard(this.eye)) {
      this.firing = false;
      this.scene.setFiring(false);
      this.startFade('board');
      return;
    }
    if (hs) {
      this.cycleHatch(hs);
      return;
    }
    const u = this.base.builder;
    if (u && this.nearBuilder(u)) {
      this.builderOpen = !this.builderOpen;
      this.onBuilder(this.builderOpen);
      return;
    }
    const i = this.crew.nearBody(this.chest, O.bodyReach, this.mule);
    if (i >= 0) this.onPanel('body');
  }
```
Replace `cycleLock` with:
```ts
  /** E at a hatch (base part 1b, 4; ruling 24): it cycles for 2 s, holding you still, then you stand beyond its far face. */
  private cycleHatch(hs: HatchSide): void {
    const h = this.base.getHatch(hs.id);
    if (!h || this.crossing) return;
    const to: Side = hs.side === 0 ? 1 : 0;
    if (!this.bodyFits(beyond(h, to))) {
      this.onMessage('No room to stand beyond the hatch', true);
      return;
    }
    this.crossing = { id: h.id, to, left: T.base.cycle };
    this.firing = false;
    this.scene.setFiring(false);
    this.onMessage('Cycling the hatch');
  }

  /** Whether the walker would stand clear with its feet at `p` (the world with the base). */
  private bodyFits(p: Vec3): boolean {
    const r = O.radius;
    for (const up of [0.2, 0.9, 1.6])
      for (const [ox, oz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]])
        if (!(this.solid(p.x + ox, p.y + up, p.z + oz) <= 0)) return false;
    return true;
  }

  /** The hatch cycling: once its time is up, you stand beyond it. */
  private stepCrossing(dt: number): void {
    const c = this.crossing;
    if (!c) return;
    c.left -= dt;
    if (c.left > 0) return;
    this.crossing = null;
    const h = this.base.getHatch(c.id);
    if (!h || this.aboard) return;
    const at = beyond(h, c.to), pl = this.player;
    pl.x = at.x;
    pl.y = at.y;
    pl.z = at.z;
    pl.vx = pl.vy = pl.vz = 0;
    this.stepLag = 0;
    if (pl.unstick(this.solid) === 'stuck') this.placeAt(this.lander.spawnPoint());
    this.dirty = true;
    this.saveNow();
  }
```
Add the builder and room methods (after `stepCrossing`):
```ts
  /** Whether you are within the builder's reach of its box. */
  private nearBuilder(u: BuilderUnit): boolean {
    const [w, , d] = T.base.builder.size;
    return distToRect({ x: u.x, z: u.z, yaw: u.yaw, hx: w / 2, hz: d / 2 }, this.player) <= T.base.builder.reach;
  }

  /** Where the builder takes blocks from, in order (ruling 14): the backpack, the mule, the hold. */
  private builderSources(u: BuilderUnit): Cargo[] {
    const out: Cargo[] = [], bag = this.kit.backpack(), m = this.mule, l = this.lander.at;
    if (bag && !this.aboard && this.nearBuilder(u)) out.push(bag);
    if (Math.hypot(m.x - u.x, m.z - u.z) <= G.muleReach) out.push(m.cargo);
    if (Math.hypot(l.x - u.x, l.z - u.z) <= T.base.builder.landerReach) out.push(this.lander.hold);
    return out;
  }

  /** The builder (base part 1b, 3): unloaded the first time you are outside, then it works; its screen closes when you walk off. */
  private stepBuilder(dt: number): void {
    if (!this.aboard && !this.base.builder) this.unloadBuilder();
    const u = this.base.builder;
    if (!u) return;
    if (u.step(dt, this.builderSources(u)).length) this.dirty = true;
    if (this.builderOpen && (this.aboard || !this.nearBuilder(u))) {
      this.builderOpen = false;
      this.onBuilder(false);
    }
  }

  /** The lander unloads the builder once the ground where it goes is loaded (ruling 20). */
  private unloadBuilder(): void {
    const at = this.lander.at;
    if (!this.scene.ready(at.x, at.z + T.base.builder.fromLander)) return;
    const spot = builderSpot((x, z) => groundBelow(this.worldSolid, x, z, at.y + 20, 60), at);
    if (!spot) return;
    this.base.setBuilder(new BuilderUnit(spot.x, spot.y, spot.z, spot.yaw));
    this.builderView?.sync(this.base.builder);
    this.onMessage('The lander unloaded the builder unit');
    this.saveNow();
  }

  /** The builder screen closed itself (Esc, or a click on the view). */
  builderClosed(): void {
    this.builderOpen = false;
  }

  /** What the builder screen works on. */
  builderSource(): BuilderSource {
    return {
      view: () => {
        const u = this.base.builder;
        return u && this.builderOpen ? builderScreenState(u, this.builderSources(u), baseScreen(this.base.screenState(this.sun))) : null;
      },
      make: (r, n) => this.builderMake(r, n),
      takeAll: () => this.builderTakeAll(),
      clear: () => {
        if (this.base.builder?.clear()) this.dirty = true;
      },
    };
  }

  private builderMake(r: RecipeId, n: number | 'all'): void {
    const u = this.base.builder;
    if (!u || !this.builderOpen) return;
    const want = n === 'all' ? canMake(r, this.builderSources(u)) : n;
    if (u.enqueue(r, want) < want) this.onMessage('The builder queue is full', true);
    this.dirty = true;
  }

  /** "Take all": into the backpack as far as the suit bears it, then the near mule (base part 1b, 3). */
  private builderTakeAll(): void {
    const u = this.base.builder;
    if (!u || !this.builderOpen) return;
    const bag = this.kit.backpack(), limit = this.suitLimit(), cargo = this.mule.cargo;
    const n = u.takeAll((item, kg) => {
      if (bag && kg <= limit - this.kit.carriedKg() && bag.add(item, kg)) return true;
      return this.muleNear() && cargo.add(item, kg);
    });
    if (n) {
      this.fixSelected();
      this.saveNow();
    }
    if (u.trayCount() > 0) this.onMessage(n ? `Took ${n} blocks; no room for the rest` : 'No room for the blocks', true);
    else if (n) this.onMessage(`Took ${n} blocks`);
  }

  /** The planet's cells for room checks, made once per dig session. */
  private roomWorld(): RoomWorld | null {
    const d = this.scene.dig;
    if (!d) return null;
    if (this.cells?.dig !== d) this.cells = { dig: d, world: worldCells(d.field, d.blocks, (x, y, z) => this.base.hatchAt(x, y, z)) };
    return this.cells.world;
  }

  /** Checks every room now; until the ground under every hatch is loaded it waits (ruling 27). */
  private recheckRooms(): void {
    const w = this.roomWorld();
    if (!w || !this.base.hatches.every((h) => this.scene.ready(h.x, h.z))) {
      this.roomsDirty = true;
      return;
    }
    this.roomsDirty = false;
    if (this.base.recheck(w) > 0) this.onMessage('Room depressurised', true);
    this.dirty = true;
  }

  /** The leak marker (base part 1b, 4): the nearest leak while building, else one whose hatch is within leakShow. */
  private showLeak(): void {
    const v = this.baseView;
    if (!v) return;
    const pl = this.player, building = !!this.build?.open;
    let best: Cell | null = null, bestD = Infinity;
    if (!this.aboard) {
      for (const l of this.base.leaks) {
        const h = this.base.getHatch(l.hatch);
        if (!h || (!building && Math.hypot(pl.x - (h.x + 0.5), pl.z - (h.z + 0.5)) > T.base.room.leakShow)) continue;
        const d = Math.hypot(pl.x - (l.cell.x + 0.5), pl.y - l.cell.y, pl.z - (l.cell.z + 0.5));
        if (d < bestD) [best, bestD] = [l.cell, d];
      }
    }
    v.leak.show(best, this.clock);
  }

  /** The room line: the nearest hatch's room within room.near, with the distance to its leak. */
  private roomLine(): HudState['room'] {
    if (this.aboard) return null;
    const h = this.base.nearestHatch(this.chest, T.base.room.near);
    if (!h) return null;
    const status = this.base.status(h);
    if (status.kind === 'none') return null;
    const c = status.kind === 'leaks' ? status.cell : null;
    return { status, dist: c ? Math.hypot(this.chest.x - (c.x + 0.5), this.chest.y - (c.y + 0.5), this.chest.z - (c.z + 0.5)) : 0 };
  }
```
`openBuild`: delete the `if (this.air.module) { ... 'Build from outside the base' ... }` block (ruling 13).
`stepBuild`: the first check becomes `if (!this.outside()) {`.

`frame`: the walking line becomes
`if (!this.aboard && !this.fade.closing() && !this.crossing) this.walk(dt, p);` and after `this.stepBase(dt);` add
```ts
        if (this.roomsDirty) this.recheckRooms();
        this.stepBuilder(dt);
        this.stepCrossing(dt);
```

`stepBase`: replace its last four lines with
```ts
    this.setChest();
    this.air = this.aboard ? NO_ROOM_AIR : b.roomAir(this.chest);
    if (this.air.refill) b.refill(this.oxygen);
    if (!b.owed.empty()) b.payOwed(this.lander.hold);
    this.baseView?.update(b, dt, null);
    this.showLeak();
```
and its doc comment: "...the room air where the chest is, the suit tank refilling near a full room's hatch, the
old-save refund, the view and the leak marker."

`walk`: `if (this.air.module) {` becomes `if (this.air.breathable) {` (comment: "In a full room the jetpack gives no
lift (its fuel is kept)", ruling 12).
`placeCamera`: `this.lamp?.place(eye, this.dir, !this.aboard && !this.over);` (ruling 12).

`screenState`: `base: this.base.modules.length || this.base.hatches.length ? { ... } : undefined`.

`hud()`: `selected` becomes
```ts
      selected: this.selected
        ? { name: material(this.selected).name, count: bag.count(this.selected) + (near?.count(this.selected) ?? 0), material: this.selected, leaks: !seals(this.selected) }
        : null,
```
and the base fields
```ts
      baseAir: this.air.breathable && this.base.oxygen > 0,
      inRoom: !!this.air.room,
      hatch: !this.aboard && !!this.base.hatchNear(this.chest),
      builder: !this.aboard && !!this.base.builder && this.nearBuilder(this.base.builder),
      room: this.roomLine(),
```

- [ ] **Step 5: Run the tests and the build**

Run: `npx vitest run && npx tsc --noEmit && npm run build`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/game/base.ts src/game/session.ts src/game/hud.ts src/game/game.css src/main.ts tests/game/baseRooms.test.ts tests/game/hud.test.ts
git commit -m "feat(game): the builder unit arrives and works, hatches cycle, rooms are checked live and give base air"
```

---

### Task 9: Build mode: machines and hatches from the kit

Spec 5 and 1 (the kit, free building): the strip of four pictures with the count owned, keys 1 to 4, the hatch ghost
on the grid with its reasons, click places from the kit, X takes a machine or hatch back into the kit, not a hatch
while you are in its room.

**Files:** modify `src/game/base.ts`, `src/game/buildMode.ts`, `src/game/session.ts`, `src/game/hud.ts`,
`src/game/game.css`, `src/data/keys.ts`, `src/main.ts`; create `tests/game/buildHatch.test.ts`; rewrite
`tests/game/buildMode.test.ts`; modify `tests/data/keys.test.ts`, `tests/game/hud.test.ts`.

**Interfaces**

Consumes: `Base` (Task 5: `hatches`, `builder`, `kit`, `roomHere`, `addHatch`, `removeHatch`), `EMPTY`, `UNKNOWN`,
`CellAt`, `Cell` (Task 4), `buildHatch`, `paintGhost`, `BuildIcons`, `makeBuildIcons`, `NO_BUILD_ICONS` (Task 6),
`BUILD_KINDS`, `BUILD_NAMES`, `BuildKind` (Task 5).

Produces:
```ts
// src/game/base.ts
export const dirFacing: (yaw: number) => Dir;                  // the grid direction the view's yaw turns +z onto
export const builderRect: (u: { x: number; z: number; yaw: number }) => Rect;
export interface HatchEnv { world: CellAt; lander: Vec3; bodies: readonly Vec3[]; short: (kind: BuildKind) => string | null }
export interface HatchPlacement { kind: 'hatch'; x: number; y: number; z: number; dir: Dir; why: string | null }
export function planHatch(base: Base, cell: Cell, dir: Dir, env: HatchEnv): HatchPlacement;
export type Piece = { kind: 'module'; module: Module } | { kind: 'hatch'; hatch: Hatch };
export function pickPiece(base: Base, eye: Vec3, dir: Vec3, reach: number): Piece | null;
export function takeBackRefusal(base: Base, p: Piece, chest: Vec3): string | null;
// plan() also refuses a machine over a hatch or the builder ('Blocked'); PlaceEnv.short takes a BuildKind
// src/game/buildMode.ts
export type BuildPlacement = Placement | HatchPlacement;
export interface BuildEnv { place: PlaceEnv; hatch: HatchEnv; aimCell: () => Cell | null }
// BuildMode: kind is a BuildKind (BUILD_KINDS[chosen]); choose(0..3); turn() turns a hatch a quarter;
//   update(dt, base, eye, dir, solid, env: BuildEnv): BuildPlacement | null; placement: BuildPlacement | null
// src/game/session.ts
export interface BuildHud { chosen: number; free: boolean; counts: (number | null)[]; why: string | null }  // null count: free
// src/game/hud.ts
export const BUILD_PROMPT = 'B: done · 1–4: choose · wheel: turn · click: place · X: take back';
// Hud constructor: (root, icons, buildIcons: BuildIcons, blockIcons)
// src/data/keys.ts: module5 and module6 removed
```

- [ ] **Step 1: Write the failing tests**

`tests/game/buildHatch.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { Base, dirFacing, pickPiece, plan, planHatch, takeBackRefusal, type HatchEnv, type PlaceEnv } from '../../src/game/base';
import { BuilderUnit } from '../../src/game/builderUnit';
import { Cargo } from '../../src/game/cargo';
import type { Solidity } from '../../src/game/player';
import { EMPTY, HATCH_CELL, cellKey } from '../../src/game/rooms';
import { BASALT } from '../../src/geology/materials';

const henv = (base: Base, o: Partial<HatchEnv> = {}): HatchEnv => ({
  world: (x, y, z) => (base.hatchAt(x, y, z) ? HATCH_CELL : y < 0 ? BASALT : EMPTY),
  lander: { x: 0, y: 0, z: 0 }, bodies: [], short: () => null, ...o,
});
const FLAT: Solidity = (_x, y) => -y;
const penv = (o: Partial<PlaceEnv> = {}): PlaceEnv => ({ world: FLAT, lander: { x: 0, y: 0, z: 0 }, bodies: [], short: () => null, ...o });

describe('placing a hatch', () => {
  it('faces the grid direction nearest the view', () => {
    expect([0, 0.3, Math.PI / 2, Math.PI, -Math.PI / 2, 2 * Math.PI].map(dirFacing)).toEqual([0, 0, 1, 2, 3, 0]);
  });

  it('stands in two empty cells on something, within range, clear of the lander, machines, the builder and anyone', () => {
    const base = new Base();
    expect(planHatch(base, { x: 10, y: 0, z: 10 }, 1, henv(base))).toEqual({ kind: 'hatch', x: 10, y: 0, z: 10, dir: 1, why: null });
    expect(planHatch(base, { x: 10, y: -1, z: 10 }, 0, henv(base)).why).toBe('Blocked');
    expect(planHatch(base, { x: 10, y: 5, z: 10 }, 0, henv(base)).why).toBe('Needs ground under it');
    expect(planHatch(base, { x: 200, y: 0, z: 0 }, 0, henv(base)).why).toBe('Too far from the lander');
    expect(planHatch(base, { x: 1, y: 0, z: 1 }, 0, henv(base)).why).toBe('Blocked');
    expect(planHatch(base, { x: 10, y: 0, z: 10 }, 0, henv(base, { bodies: [{ x: 10.5, y: 0, z: 10.5 }] })).why).toBe('Blocked');
    expect(planHatch(base, { x: 10, y: 0, z: 10 }, 0, henv(base, { short: () => 'None left in the kit' })).why).toBe('None left in the kit');
    base.addHatch({ x: 10, y: 0, z: 10, dir: 0, fromKit: true });
    expect(planHatch(base, { x: 10, y: 1, z: 10 }, 0, henv(base)).why).toBe('Blocked');
    base.setBuilder(new BuilderUnit(20, 0, 20, 0));
    expect(planHatch(base, { x: 20, y: 0, z: 20 }, 0, henv(base)).why).toBe('Blocked');
    base.add({ kind: 'generator', x: 30, y: 0.2, z: 30, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], paid: new Cargo(Infinity) });
    expect(planHatch(base, { x: 30, y: 0, z: 30 }, 0, henv(base)).why).toBe('Blocked');
  });

  it('keeps machines off hatches and the builder', () => {
    const base = new Base();
    base.addHatch({ x: 20, y: 0, z: 0, dir: 0, fromKit: true });
    expect(plan(base, 'generator', { x: 20.5, y: 0, z: 0.5 }, 0, penv()).why).toBe('Blocked');
    base.setBuilder(new BuilderUnit(40, 0, 0, 0));
    expect(plan(base, 'generator', { x: 40, y: 0, z: 0 }, 0, penv()).why).toBe('Blocked');
    expect(plan(base, 'generator', { x: 60, y: 0, z: 0 }, 0, penv()).why).toBeNull();
  });
});

describe('taking back', () => {
  it('picks the nearest machine or hatch along the view', () => {
    const base = new Base();
    const h = base.addHatch({ x: 5, y: 0, z: 0, dir: 0, fromKit: true });
    const m = base.add({ kind: 'generator', x: 5.5, y: 0.2, z: 8, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], paid: new Cargo(Infinity) });
    expect(pickPiece(base, { x: 5.5, y: 1, z: -5 }, { x: 0, y: 0, z: 1 }, 12)).toEqual({ kind: 'hatch', hatch: h });
    expect(pickPiece(base, { x: 5.5, y: 1, z: 15 }, { x: 0, y: 0, z: -1 }, 12)).toEqual({ kind: 'module', module: m });
    expect(pickPiece(base, { x: 5.5, y: 1, z: -5 }, { x: 0, y: 0, z: -1 }, 12)).toBeNull();
  });

  it('refuses a hatch while you are in its room', () => {
    const base = new Base();
    const h = base.addHatch({ x: 5, y: 0, z: 0, dir: 0, fromKit: true });
    base.rooms = [{ key: `${h.id}:0`, sides: [{ id: h.id, side: 0 }], cells: new Set([cellKey(5, 1, 1)]), volume: 1, fill: 1 }];
    expect(takeBackRefusal(base, { kind: 'hatch', hatch: h }, { x: 5.5, y: 1.2, z: 1.5 })).toBe('You are in its room');
    expect(takeBackRefusal(base, { kind: 'hatch', hatch: h }, { x: 5.5, y: 1.2, z: -2 })).toBeNull();
  });
});
```

`tests/game/buildMode.test.ts` (replaces the file):
```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Base, type HatchEnv, type PlaceEnv } from '../../src/game/base';
import { BuildMode, snapYaw, type BuildEnv } from '../../src/game/buildMode';
import { ModelMaterials } from '../../src/game/itemModels';
import type { Solidity } from '../../src/game/player';
import { EMPTY, type Cell } from '../../src/game/rooms';
import { BASALT } from '../../src/geology/materials';

const FLAT: Solidity = (_x, y) => -y;
const STEP = (15 * Math.PI) / 180;
const place = (o: Partial<PlaceEnv> = {}): PlaceEnv => ({ world: FLAT, lander: { x: 0, y: 0, z: 0 }, bodies: [], short: () => null, ...o });
const hatch = (o: Partial<HatchEnv> = {}): HatchEnv => ({ world: (_x, y) => (y < 0 ? BASALT : EMPTY), lander: { x: 0, y: 0, z: 0 }, bodies: [], short: () => null, ...o });
const env = (o: { place?: Partial<PlaceEnv>; hatch?: Partial<HatchEnv>; cell?: Cell | null } = {}): BuildEnv =>
  ({ place: place(o.place), hatch: hatch(o.hatch), aimCell: () => (o.cell === undefined ? { x: 20, y: 0, z: 0 } : o.cell) });
const EYE = { x: 20, y: 1.65, z: 6 };
const l = Math.hypot(1.65, 6);
/** From EYE down to the ground at (20, 0, 0). */
const AT_GROUND = { x: 0, y: -1.65 / l, z: -6 / l };
const UP = { x: 0, y: 1, z: 0 };

function mode() {
  const added: THREE.Object3D[] = [];
  const b = new BuildMode((o) => void added.push(o), (o) => {
    const i = added.indexOf(o);
    if (i >= 0) added.splice(i, 1);
  }, new ModelMaterials());
  return { b, added };
}
const colourOf = (o: THREE.Object3D): number => {
  const found: THREE.MeshBasicMaterial[] = [];
  o.traverse((c) => {
    if (c instanceof THREE.Mesh) found.push(c.material as THREE.MeshBasicMaterial);
  });
  return found[0].color.getHex();
};

describe('build mode', () => {
  it('chooses among the three machines and the hatch, and turns a hatch a quarter at a time', () => {
    expect(snapYaw(0.3)).toBeCloseTo(STEP, 9);
    const { b } = mode();
    b.start(0.3);
    expect(b.yaw).toBeCloseTo(STEP, 9);
    b.turn(1);
    expect(b.yaw).toBeCloseTo(2 * STEP, 9);
    expect(b.choose(3)).toBe(true);
    expect(b.kind).toBe('hatch');
    b.turn(1);
    expect(b.yaw).toBeCloseTo(Math.PI / 2, 9);
    expect(b.choose(4)).toBe(false);
    expect(b.choose(-1)).toBe(false);
    expect(b.kind).toBe('hatch');
  });

  it('keeps its ghost in the scene from the start, shown until hidden', () => {
    const { b, added } = mode();
    expect(added).toHaveLength(1);
    expect(added[0].visible).toBe(true);
    b.hide();
    expect(added[0].visible).toBe(false);
  });

  it('stands a machine ghost where you aim, green or red with the reason', () => {
    const { b, added } = mode();
    const first = added[0];
    b.start(0);
    b.choose(2);
    const p = b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env())!;
    expect(p.why).toBeNull();
    expect(p.x).toBeCloseTo(20, 2);
    expect(added).toHaveLength(1);
    expect(added[0]).not.toBe(first); // rebuilt as the generator
    expect(colourOf(added[0])).toBe(T.base.ghostOk);
    const bad = b.update(T.base.recheck, new Base(), EYE, AT_GROUND, FLAT, env({ place: { short: () => 'None left in the kit' } }))!;
    expect(bad.why).toBe('None left in the kit');
    expect(colourOf(added[0])).toBe(T.base.ghostBad);
  });

  it('stands a hatch ghost in the aimed cell, facing you', () => {
    const { b, added } = mode();
    b.start(0);
    b.choose(3);
    const p = b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env())!;
    expect(p).toEqual({ kind: 'hatch', x: 20, y: 0, z: 0, dir: 0, why: null });
    expect(added).toHaveLength(1);
    expect(added[0].position.toArray()).toEqual([20.5, 0, 0.5]);
    expect(colourOf(added[0])).toBe(T.base.ghostOk);
    b.turn(1);
    expect(b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env())!).toMatchObject({ kind: 'hatch', dir: 1 });
    expect(added[0].rotation.y).toBeCloseTo(Math.PI / 2, 9);
  });

  it('works the placement out again at once when asked, as a click does before placing', () => {
    const { b } = mode();
    b.start(0);
    b.choose(2);
    const base = new Base();
    expect(b.update(0.016, base, EYE, AT_GROUND, FLAT, env())!.why).toBeNull();
    const mule = env({ place: { bodies: [{ x: 20, y: 0, z: 0 }] } });
    expect(b.update(0.016, base, EYE, AT_GROUND, FLAT, mule)!.why).toBeNull();
    b.recheck();
    expect(b.update(0, base, EYE, AT_GROUND, FLAT, mule)!.why).toBe('Blocked');
  });

  it('hides the ghost with nothing aimed at, and on closing', () => {
    const { b, added } = mode();
    b.start(0);
    expect(b.update(0.016, new Base(), EYE, UP, FLAT, env())).toBeNull();
    expect(added[0].visible).toBe(false);
    b.choose(3);
    expect(b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env({ cell: null }))).toBeNull();
    b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env());
    expect(added[0].visible).toBe(true);
    b.close();
    expect(b.placement).toBeNull();
    expect(added[0].visible).toBe(false);
  });

  it('takes its ghost out on dispose', () => {
    const { b, added } = mode();
    b.dispose();
    expect(added).toHaveLength(0);
  });
});
```

`tests/data/keys.test.ts`: the first test becomes
```ts
  it('binds B and X for building; 1 to 4 are the belt keys', () => {
    expect(keyAction('KeyB')).toBe('build');
    expect(keyAction('KeyX')).toBe('remove');
    expect(keyAction('Digit1')).toBe('belt1');
    expect(keyAction('Digit5')).toBeNull();
  });
```
`tests/game/hud.test.ts`: in "names the build keys while building" the build object becomes
`{ chosen: 0, free: true, counts: [], why: null }`.

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run tests/game/buildHatch.test.ts tests/game/buildMode.test.ts tests/data/keys.test.ts`
Expected: FAIL (`planHatch` missing; build mode chooses six modules; Digit5 bound).

- [ ] **Step 3: Implement the rules in `base.ts`**

Imports: add `EMPTY, UNKNOWN, type CellAt` to the `./rooms` import.

After `distToRect`:
```ts
/** The builder unit's footprint. */
export const builderRect = (u: { x: number; z: number; yaw: number }): Rect =>
  ({ x: u.x, z: u.z, yaw: u.yaw, hx: T.base.builder.size[0] / 2, hz: T.base.builder.size[2] / 2 });
const hatchRect = (h: { x: number; z: number }): Rect => ({ x: h.x + 0.5, z: h.z + 0.5, yaw: 0, hx: 0.5, hz: 0.5 });

/** The grid direction a yaw turns the frame's +z onto (ruling 22: with the view's yaw, the front faces you). */
export const dirFacing = (yaw: number): Dir => ((((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4) as Dir);

/** What placing a hatch needs from the world. */
export interface HatchEnv {
  /** The cells, as rooms read them (hatches answer HATCH_CELL). */
  world: CellAt;
  lander: Vec3;
  bodies: readonly Vec3[];
  short: (kind: BuildKind) => string | null;
}
export interface HatchPlacement { kind: 'hatch'; x: number; y: number; z: number; dir: Dir; why: string | null }

/**
 * Works out a hatch in a cell (base part 1b, 5; ruling 22): within range of the lander; both its cells empty;
 * something under the lower one; clear of the lander's 5 m, machines, the builder and anyone standing; then the kit.
 */
export function planHatch(base: Base, cell: Cell, dir: Dir, env: HatchEnv): HatchPlacement {
  const out: HatchPlacement = { kind: 'hatch', x: cell.x, y: cell.y, z: cell.z, dir, why: null };
  const fail = (why: string): HatchPlacement => {
    out.why = why;
    return out;
  };
  if (Math.hypot(cell.x + 0.5 - env.lander.x, cell.z + 0.5 - env.lander.z) > B.range) return fail('Too far from the lander');
  for (const k of [0, 1]) if (env.world(cell.x, cell.y + k, cell.z) !== EMPTY) return fail('Blocked');
  const below = env.world(cell.x, cell.y - 1, cell.z);
  if (below === UNKNOWN) return fail('Blocked');
  if (below === EMPTY) return fail('Needs ground under it');
  const rect = hatchRect(cell), H = T.base.hatch.size[1];
  if (distToRect(rect, env.lander) < B.landerClear) return fail('Blocked');
  if (base.modules.some((m) => overlap(rect, rectOf(m)))) return fail('Blocked');
  if (base.builder && overlap(rect, builderRect(base.builder))) return fail('Blocked');
  if (env.bodies.some((b) => distToRect(rect, b) < T.onFoot.radius && b.y < cell.y + H && b.y + T.onFoot.height > cell.y)) return fail('Blocked');
  const why = env.short('hatch');
  return why ? fail(why) : out;
}
```
`PlaceEnv.short` becomes `short: (kind: BuildKind) => string | null;`. In `plan`, after the line refusing an overlap
with a module add
```ts
  if (base.hatches.some((h) => overlap(rect, hatchRect(h)))) return fail('Blocked');
  if (base.builder && overlap(rect, builderRect(base.builder))) return fail('Blocked');
```
and its `env.short(kind)` call becomes `env.short(kind as BuildKind)` (every kind built from now on is a machine).

Replace `pickModule` with:
```ts
/** Where a ray from o along v meets the box lo..hi (axis-aligned in that frame), within maxT; Infinity when not. */
function rayBox(o: readonly number[], v: readonly number[], lo: readonly number[], hi: readonly number[], maxT: number): number {
  let t0 = 0, t1 = maxT;
  for (let k = 0; k < 3 && t0 <= t1; k++) {
    if (Math.abs(v[k]) < 1e-12) {
      if (o[k] < lo[k] || o[k] > hi[k]) return Infinity;
      continue;
    }
    let a = (lo[k] - o[k]) / v[k], b = (hi[k] - o[k]) / v[k];
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
  }
  return t0 <= t1 ? t0 : Infinity;
}

/** Where a view ray meets a module (its footprint from its legs' feet to its top), or Infinity. */
function moduleT(m: Module, eye: Vec3, dir: Vec3, maxT: number): number {
  const d = MODULES[m.kind], c = Math.cos(m.yaw), s = Math.sin(m.yaw), dx = eye.x - m.x, dz = eye.z - m.z;
  return rayBox([dx * c - dz * s, eye.y - m.y, dx * s + dz * c], [dir.x * c - dir.z * s, dir.y, dir.x * s + dir.z * c],
    [-d.half.x, -Math.max(B.slab, ...m.legs), -d.half.z], [d.half.x, d.height, d.half.z], maxT);
}

/** The module a view ray (unit `dir`) meets first within reach, or null. */
export function pickModule(base: Base, eye: Vec3, dir: Vec3, reach: number): Module | null {
  let best: Module | null = null, bestT = reach;
  for (const m of base.modules) {
    const t = moduleT(m, eye, dir, bestT);
    if (t < bestT) [best, bestT] = [m, t];
  }
  return best;
}

/** A machine or a hatch: what X takes back. */
export type Piece = { kind: 'module'; module: Module } | { kind: 'hatch'; hatch: Hatch };

/** The machine or hatch a view ray meets first within reach, or null. */
export function pickPiece(base: Base, eye: Vec3, dir: Vec3, reach: number): Piece | null {
  let best: Piece | null = null, bestT = reach;
  for (const m of base.modules) {
    const t = moduleT(m, eye, dir, bestT);
    if (t < bestT) [best, bestT] = [{ kind: 'module', module: m }, t];
  }
  for (const h of base.hatches) {
    const t = rayBox([eye.x, eye.y, eye.z], [dir.x, dir.y, dir.z], [h.x, h.y, h.z], [h.x + 1, h.y + 2, h.z + 1], bestT);
    if (t < bestT) [best, bestT] = [{ kind: 'hatch', hatch: h }, t];
  }
  return best;
}

/** Why X may not take a piece back (base part 1b, 5), or null: you are inside a machine, or in a hatch's room. */
export function takeBackRefusal(base: Base, p: Piece, chest: Vec3): string | null {
  if (p.kind === 'module') return removeRefusal(base, p.module.id, chest);
  const r = base.roomHere(chest);
  return r && r.sides.some((s) => s.id === p.hatch.id) ? 'You are in its room' : null;
}
```

- [ ] **Step 4: Rework `buildMode.ts`**

```ts
import type * as THREE from 'three';
import { BUILD_KINDS, type BuildKind } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { aimGround, dirFacing, hatchYaw, plan, planHatch, type Base, type HatchEnv, type HatchPlacement, type PlaceEnv, type Placement } from './base';
import { MODULE_KEY } from './baseView';
import { disposeGeometry, type ModelMaterials } from './itemModels';
import { buildHatch, buildModule, ghostMaterial, paintGhost, setLegs, type ModuleModel } from './moduleModels';
import type { Solidity } from './player';
import type { Cell } from './rooms';

const B = T.base;
const STEP = (B.turnStep * Math.PI) / 180;
const QUARTER = Math.PI / 2;
type Add = (o: THREE.Object3D, key: string) => void;
type Detach = (o: THREE.Object3D) => void;

/** A yaw held to the wheel's steps. */
export const snapYaw = (yaw: number): number => Math.round(yaw / STEP) * STEP;

export type BuildPlacement = Placement | HatchPlacement;
/** What the ghost needs: the machines' placing world, the hatches', and the cell a block would go into where you aim. */
export interface BuildEnv { place: PlaceEnv; hatch: HatchEnv; aimCell: () => Cell | null }

/**
 * Build mode (base part 1b, 5): the machine or hatch chosen from the strip, the ghost's turn, and the ghost standing
 * where you aim (a machine on its legs, a hatch in the aimed cell), green or red with the reason. The ghost is one model
 * painted in one see-through material, in the scene from the start of a visit (shown until the shaders are warmed) and
 * rebuilt only when the kind changes.
 */
export class BuildMode {
  open = false;
  chosen = 0;
  yaw = 0;
  placement: BuildPlacement | null = null;
  private readonly material = ghostMaterial();
  private ghostKind: BuildKind = BUILD_KINDS[0];
  private ghost: { root: THREE.Object3D; model: ModuleModel | null };
  private since = Infinity;
  private readonly last = { x: NaN, y: NaN, z: NaN, yaw: NaN, kind: '', rev: -1 };

  constructor(private readonly add: Add, private readonly detach: Detach, private readonly mats: ModelMaterials) {
    this.ghost = this.makeGhost(this.ghostKind);
  }

  get kind(): BuildKind {
    return BUILD_KINDS[this.chosen];
  }

  /** B: opens with the ghost turned to the view, in wheel steps. */
  start(viewYaw: number): void {
    this.open = true;
    this.yaw = snapYaw(viewYaw);
    this.placement = null;
    this.last.rev = -1;
  }

  close(): void {
    this.open = false;
    this.placement = null;
    this.hide();
  }

  hide(): void {
    this.ghost.root.visible = false;
  }

  /** 1 to 4, or a click on the strip; false for no such kind. */
  choose(i: number): boolean {
    if (!Number.isInteger(i) || i < 0 || i >= BUILD_KINDS.length) return false;
    this.chosen = i;
    return true;
  }

  /** Makes the next update work the placement out again whatever changed: before a click places, and after. */
  recheck(): void {
    this.since = Infinity;
  }

  /** The wheel: one step either way; a hatch a quarter turn, from the nearest quarter. */
  turn(step: number): void {
    if (!step) return;
    const s = Math.sign(step);
    this.yaw = this.kind === 'hatch' ? Math.round(this.yaw / QUARTER) * QUARTER + s * QUARTER : snapYaw(this.yaw + s * STEP);
  }

  /**
   * Each frame while open: a machine aims up to `reach` along the view against `solid`, a hatch at the cell in front of
   * the aimed face; the placement is worked out again when the aim, the kind, the turn or the base changed, or
   * `recheck` passed, and the ghost follows it.
   */
  update(dt: number, base: Base, eye: Vec3, dir: Vec3, solid: Solidity, env: BuildEnv): BuildPlacement | null {
    if (!this.open) return null;
    this.since += dt;
    const kind = this.kind;
    const hit: Vec3 | null = kind === 'hatch' ? env.aimCell() : aimGround(solid, eye, dir, B.reach);
    if (!hit) {
      this.placement = null;
      this.hide();
      this.last.rev = -1;
      return null;
    }
    const l = this.last;
    const moved = Math.hypot(hit.x - l.x, hit.y - l.y, hit.z - l.z) > 0.05;
    if (moved || this.yaw !== l.yaw || kind !== l.kind || base.revision !== l.rev || this.since >= B.recheck) {
      this.since = 0;
      l.x = hit.x;
      l.y = hit.y;
      l.z = hit.z;
      l.yaw = this.yaw;
      l.kind = kind;
      l.rev = base.revision;
      this.placement = kind === 'hatch' ? planHatch(base, hit, dirFacing(this.yaw), env.hatch) : plan(base, kind, hit, this.yaw, env.place);
      this.show(this.placement);
    }
    return this.placement;
  }

  dispose(): void {
    this.detach(this.ghost.root);
    disposeGeometry(this.ghost.root);
    this.material.dispose();
  }

  private show(p: BuildPlacement): void {
    const kind: BuildKind = p.kind === 'hatch' ? 'hatch' : (p.kind as BuildKind);
    if (this.ghostKind !== kind) {
      this.detach(this.ghost.root);
      disposeGeometry(this.ghost.root);
      this.ghostKind = kind;
      this.ghost = this.makeGhost(kind);
    }
    const g = this.ghost;
    if (p.kind === 'hatch') {
      g.root.position.set(p.x + 0.5, p.y, p.z + 0.5);
      g.root.rotation.y = hatchYaw(p.dir);
    } else {
      g.root.position.set(p.x, p.y, p.z);
      g.root.rotation.y = p.yaw;
      if (g.model) setLegs(g.model, p.legs);
    }
    g.root.visible = true;
    this.material.color.setHex(p.why ? B.ghostBad : B.ghostOk);
  }

  private makeGhost(kind: BuildKind): { root: THREE.Object3D; model: ModuleModel | null } {
    const g = kind === 'hatch' ? { root: buildHatch(this.mats).root, model: null } : (() => {
      const m = buildModule(kind, this.mats);
      return { root: m.root, model: m };
    })();
    paintGhost(g, this.material);
    this.add(g.root, MODULE_KEY);
    return g;
  }
}
```

- [ ] **Step 5: The strip, the keys and the session**

`src/data/keys.ts`: delete the line `module5: ['Digit5'], module6: ['Digit6'],` (and "base design, 5" stays in the doc
comment).

`src/game/hud.ts`:
- imports: replace `MODULES, MODULE_KINDS` with `import { BUILD_KINDS, BUILD_NAMES } from '../data/modules';` and
  `ModuleIcons` with `BuildIcons`.
- `export const BUILD_PROMPT = 'B: done · 1–4: choose · wheel: turn · click: place · X: take back';`
- `cells` field: `private readonly cells: { root: HTMLElement; count: HTMLElement }[] = [];`
- constructor parameter `buildIcons: BuildIcons` in place of `moduleIcons`; the strip loop becomes
```ts
    BUILD_KINDS.forEach((k, i) => {
      const cell = el('div', 'build-cell', this.strip);
      setTitle(cell, BUILD_NAMES[k]);
      el('span', 'build-key', cell, String(i + 1));
      const pic = el('img', 'build-pic', cell);
      pic.alt = '';
      if (buildIcons[k]) pic.src = buildIcons[k];
      else {
        // No WebGL: no picture could be drawn, so the name stands in.
        pic.hidden = true;
        el('span', 'build-alt', cell, BUILD_NAMES[k]);
      }
      const count = el('span', 'build-count', cell);
      cell.addEventListener('click', () => this.onChooseModule(i));
      this.cells.push({ root: cell, count });
    });
```
- in `update`, the cells loop becomes
```ts
      this.cells.forEach((c, i) => {
        c.root.classList.toggle('chosen', i === bd.chosen);
        const n = bd.counts[i];
        setText(c.count, n === null || n === undefined ? '∞' : `×${n}`);
        c.root.classList.toggle('none', n === 0);
      });
```
`src/game/game.css`: replace the `.build-cost` and `.build-cost .short` rules with
```css
.build-count { position: absolute; right: 6px; top: 3px; font-size: 13px; }
.build-cell.none { opacity: 0.45; }
```

`src/main.ts`: `makeModuleIcons`, `NO_MODULE_ICONS`, `ModuleIcons` become `makeBuildIcons`, `NO_BUILD_ICONS`,
`BuildIcons` (the variable `buildIcons`, the warning "Build pictures could not be drawn"); `new Hud(hudRoot, icons,
buildIcons, blockIcons)`.

`src/game/session.ts`:
- imports: from `../data/modules` take `BUILD_KINDS, BUILD_NAMES, type BuildKind` (drop `MODULES, MODULE_KINDS,
  ModuleKind`); from `./base` add `pickPiece, takeBackRefusal` and drop `pickModule, removeRefusal`; from
  `./baseCost` keep only `takeIce`; from `./buildMode` add `type BuildPlacement`; from `./rooms` add `UNKNOWN`.
- `BuildHud`:
```ts
/** Build mode on the HUD (base part 1b, 5): the chosen kind, each kind's count in the kit (null: free building), why not. */
export interface BuildHud {
  chosen: number;
  free: boolean;
  counts: (number | null)[];
  why: string | null;
}
```
- `BUILD_KEYS` becomes `const BUILD_KEYS: readonly Action[] = BELT_KEYS;` with the comment "Keys that choose 1 to 4
  in build mode: the belt keys."
- `shortFor` becomes
```ts
  /** Why the kit has none of a kind, or null (also with free building). */
  private readonly shortFor = (kind: BuildKind): string | null =>
    (this.freeBuild || this.base.kit[kind] > 0 ? null : 'None left in the kit');
```
- `debugPlacement(): BuildPlacement | null`.
- `stepBuild`'s update call becomes
```ts
    const cam = this.scene.camera, dir = cam.getWorldDirection(this.ray), cells = this.roomWorld();
    b.update(dt, this.base, cam.position, dir, this.solid, {
      place: { world: this.worldSolid, lander: this.lander.at, bodies: this.standing(), short: this.shortFor },
      hatch: { world: cells ? cells.cell : () => UNKNOWN, lander: this.lander.at, bodies: this.standing(), short: this.shortFor },
      aimCell: () => this.scene.dig?.aim(cam.position, dir, T.base.reach)?.place ?? null,
    });
```
- `buildHere` from `const p = b.placement;` on becomes
```ts
    const p = b.placement;
    if (!p) {
      this.onMessage(`Aim within ${T.base.reach} m`, true);
      return;
    }
    if (p.why) {
      this.onMessage(p.why, true);
      return;
    }
    const kind: BuildKind = p.kind === 'hatch' ? 'hatch' : (p.kind as BuildKind), fromKit = !this.freeBuild;
    if (p.kind === 'hatch') this.base.addHatch({ x: p.x, y: p.y, z: p.z, dir: p.dir, fromKit });
    else this.base.add({ kind: p.kind, x: p.x, y: p.y, z: p.z, yaw: p.yaw, legs: p.legs, paid: new Cargo(Infinity), fromKit });
    if (fromKit) this.base.kit[kind]--;
    this.baseView?.sync(this.base, true);
    this.recheckRooms();
    b.recheck();
    this.onMessage(`${BUILD_NAMES[kind]} placed`);
    this.saveNow();
```
  (and drop the `planet` lookup it no longer needs: `const b = this.build; if (!b) return;`).
- `removeAimed` becomes
```ts
  /** X in build mode: the aimed machine or hatch comes back into the kit (base part 1b, 5), unless it may not. */
  private removeAimed(): void {
    const cam = this.scene.camera;
    const hit = pickPiece(this.base, cam.position, cam.getWorldDirection(this.ray), T.base.reach);
    if (!hit) {
      this.onMessage('Aim at a machine or a hatch to take it back', true);
      return;
    }
    this.setChest();
    const why = takeBackRefusal(this.base, hit, this.chest);
    if (why) {
      this.onMessage(why, true);
      return;
    }
    const kind: BuildKind = hit.kind === 'hatch' ? 'hatch' : (hit.module.kind as BuildKind);
    const fromKit = hit.kind === 'hatch' ? hit.hatch.fromKit : !!hit.module.fromKit;
    if (hit.kind === 'hatch') this.base.removeHatch(hit.hatch.id);
    else this.base.remove(hit.module.id);
    if (fromKit) this.base.kit[kind]++;
    this.baseView?.sync(this.base, false);
    this.recheckRooms();
    this.onMessage(fromKit ? `${BUILD_NAMES[kind]} back in the kit` : `${BUILD_NAMES[kind]} taken back`);
    this.saveNow();
  }
```
- `buildHud` becomes
```ts
  private buildHud(b: BuildMode): BuildHud {
    const p = b.placement;
    return {
      chosen: b.chosen,
      free: this.freeBuild,
      counts: BUILD_KINDS.map((k) => (this.freeBuild ? null : this.base.kit[k])),
      why: p ? p.why : `Aim within ${T.base.reach} m`,
    };
  }
```
- the `buildKey` doc comment: "1 to 4 choose, X takes back, B or Esc close".

- [ ] **Step 6: Run the tests and the build**

Run: `npx vitest run && npx tsc --noEmit && npm run build`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/game/base.ts src/game/buildMode.ts src/game/session.ts src/game/hud.ts src/game/game.css src/data/keys.ts src/main.ts tests/game/buildHatch.test.ts tests/game/buildMode.test.ts tests/data/keys.test.ts tests/game/hud.test.ts
git commit -m "feat(game): build mode places machines and hatches from the kit and takes them back"
```

---

### Task 10: Remove the habitat, corridor and airlock code and the dead cost code

Spec 7 ("Habitat, corridor and airlock code is removed, and so is the cost code except what the old-save refund
needs"). Nothing uses this code after Tasks 8 and 9. Only the names in `LEGACY_KINDS` stay, for the conversion.

**Files:** rewrite `src/data/modules.ts`, `src/game/baseShape.ts`, `src/game/baseCost.ts`; modify
`src/game/base.ts`, `src/game/moduleModels.ts`, `src/game/baseView.ts`, `src/game/itemIcons.ts`,
`src/game/session.ts`, `src/data/tuning.ts`; rewrite `tests/data/modules.test.ts`, `tests/game/base.test.ts`,
`tests/game/baseShape.test.ts`, `tests/game/baseView.test.ts`, `tests/game/moduleModels.test.ts`,
`tests/game/baseCost.test.ts`; modify `tests/game/baseAir.test.ts`, `tests/game/itemIcons.test.ts`,
`tests/game/save.test.ts`, `tests/game/baseRooms.test.ts`, `tests/game/buildHatch.test.ts`.

**Interfaces**

Consumes: everything of Tasks 5 to 9.

Produces (what changes for callers):
```ts
// src/data/modules.ts
export type ModuleKind = MachineKind;                 // 'solar' | 'extractor' | 'generator'
export const MODULE_KINDS: readonly ModuleKind[];      // the three machines
export interface ModuleDef { kind: ModuleKind; name: string; half: { x: number; z: number }; height: number; kw: number; legs: number }
// gone: Port, Cost, ports, pressurised, cost, METAL_ORES, isModuleKind
// src/game/baseShape.ts
export interface ShapeModule { kind: ShapeKind; x: number; y: number; z: number; yaw: number }   // no `open`
export function solidIn(kind: ShapeKind, lx: number, h: number, lz: number): boolean;            // no `open`
// gone: roomIn, BaseShape.room
// src/game/baseCost.ts: only waterOf, refund, takeIce (and RefundResult)
// src/game/base.ts
// Module and NewModule have no `paid`; Placement has no `snapped`;
// gone: AirHere, NO_AIR, LockState, WorldPort, Group, Snap, snapTo, Base.lock/cycle/air/lockNear/doorClear/ports/
//   isJoined/freePorts/groups/groupOfModule/shapeModules/roomAt
// src/game/moduleModels.ts: ModuleModel is { root; body; legs }; buildModule(kind, mats)
// gone: MODULE_VIEW, inward, Profile, outline, sweep, tubeProfiles, doorwayCut
// src/game/baseView.ts: no lamp; update(base: Base, dt: number)
// src/game/itemIcons.ts gone: ModuleIcons, NO_MODULE_ICONS, makeModuleIcons
// src/data/tuning.ts base: snap, joinGap, doorReach, wall, slab, habitatWall, door, tubeCorner, lamp, screenSize gone
```

- [ ] **Step 1: Rewrite the tests for what stays**

`tests/data/modules.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import {
  BUILD_KINDS, BUILD_NAMES, LEGACY_KINDS, MODULES, MODULE_KINDS, STARTER_KIT, WATER_ORE, isBuildKind, isMachineKind, waterShare,
} from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import { CRYO_ICE, GRANITE, ICE, ICE_CRUST, ICY_ROCK, METHANE_ICE, STAINED_ICE } from '../../src/geology/materials';

describe('machines and the kit', () => {
  it('lists the three machines with the spec sizes and power', () => {
    expect(MODULE_KINDS).toEqual(['solar', 'extractor', 'generator']);
    for (const k of MODULE_KINDS) expect(MODULES[k].kind).toBe(k);
    expect([2 * MODULES.solar.half.x, 2 * MODULES.solar.half.z]).toEqual([4, 2.5]);
    expect(2 * MODULES.extractor.half.x).toBe(2.5);
    expect(2 * MODULES.generator.half.x).toBe(2);
    expect([MODULES.solar.kw, MODULES.extractor.kw, MODULES.generator.kw]).toEqual([2, 2, 3]);
    expect(isMachineKind('solar')).toBe(true);
    expect(isMachineKind('habitat')).toBe(false);
  });

  it('builds machines and hatches from a starter kit; base part 1 modules are only names now', () => {
    expect(BUILD_KINDS).toEqual(['solar', 'extractor', 'generator', 'hatch']);
    expect(STARTER_KIT).toEqual({ solar: 1, extractor: 1, generator: 1, hatch: 2 });
    expect(BUILD_NAMES.hatch).toBe('Airlock hatch');
    expect(isBuildKind('hatch')).toBe(true);
    expect(isBuildKind('corridor')).toBe(false);
    expect(LEGACY_KINDS).toEqual(['habitat', 'corridor', 'airlock']);
  });

  it('carries the water shares', () => {
    expect([ICE, ICE_CRUST, STAINED_ICE, CRYO_ICE, METHANE_ICE, ICY_ROCK].map(waterShare)).toEqual([1, 0.9, 0.9, 0.85, 0.5, 0.4]);
    expect(waterShare(GRANITE)).toBe(0);
    expect(WATER_ORE).toBe('water');
  });

  it('has the base tuning', () => {
    expect([T.base.range, T.base.reach, T.base.turnStep]).toEqual([150, 12, 15]);
    expect([T.base.legMin, T.base.legMax, T.base.cycle, T.base.unfold]).toEqual([0.2, 1.6, 2, 1]);
    expect([T.base.waterMaxKg, T.base.oxygenMaxKg, T.base.timeScale]).toEqual([2000, 200, 48]);
  });
});
```

`tests/game/base.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import type { ModuleKind } from '../../src/data/modules';
import {
  Base, aimGround, distToRect, groundBelow, heading, legPoints, overlap, pickModule, plan, removeRefusal, toLocal, turn, wrap,
  type NewModule, type PlaceEnv,
} from '../../src/game/base';
import type { Solidity } from '../../src/game/player';

const FLAT: Solidity = (_x, y) => -y;
const mod = (kind: ModuleKind, x: number, z: number, yaw = 0, y = 0.2): NewModule => ({ kind, x, y, z, yaw, legs: [0.2, 0.2, 0.2, 0.2] });
const env = (o: Partial<PlaceEnv> = {}): PlaceEnv => ({ world: FLAT, lander: { x: 0, y: 0, z: 0 }, bodies: [], short: () => null, ...o });

describe('frames', () => {
  it('turns offsets and back', () => {
    const [x, z] = turn(0, 1, Math.PI / 2);
    expect(x).toBeCloseTo(1, 9);
    expect(z).toBeCloseTo(0, 9);
    expect(heading(...turn(0, 1, 0.7))).toBeCloseTo(0.7, 9);
    const [ox, oz] = turn(1.5, -0.5, 0.7);
    const [lx, lz] = toLocal({ x: 5, z: -2, yaw: 0.7 }, 5 + ox, -2 + oz);
    expect(lx).toBeCloseTo(1.5, 9);
    expect(lz).toBeCloseTo(-0.5, 9);
    expect(wrap(3 * Math.PI)).toBeCloseTo(Math.PI, 9);
    expect(wrap((-3 * Math.PI) / 2)).toBeCloseTo(Math.PI / 2, 9);
  });

  it('puts the legs inside the footprint', () => {
    const p = legPoints('generator', 10, 10, 0);
    expect(p).toHaveLength(4);
    expect(p[0][0]).toBeCloseTo(10 - 0.85, 9);
    expect(p[2][1]).toBeCloseTo(10 + 0.85, 9);
  });
});

describe('footprints', () => {
  it('overlaps and distances', () => {
    const a = { x: 0, z: 0, yaw: 0, hx: 1, hz: 1 };
    expect(overlap(a, { ...a, x: 1.5 })).toBe(true);
    expect(overlap(a, { ...a, x: 2 })).toBe(false); // touching
    expect(overlap(a, { ...a, x: 2.3, z: 2.3, yaw: Math.PI / 4 })).toBe(false);
    expect(overlap(a, { ...a, x: 2.2, yaw: Math.PI / 4 })).toBe(true);
    expect(distToRect(a, { x: 4, z: 0 })).toBeCloseTo(3, 9);
    expect(distToRect(a, { x: 0.5, z: 0.5 })).toBe(0);
  });

  it('keeps blocks whole in and round a machine', () => {
    const base = new Base();
    base.add(mod('generator', 20, 0));
    expect(base.protects({ x: 20, y: -1, z: 0 })).toBe(true);
    expect(base.protects({ x: 21, y: 0, z: 0 })).toBe(true);
    expect(base.protects({ x: 23, y: 0, z: 0 })).toBe(false);
    expect(base.protects({ x: 20, y: 4, z: 0 })).toBe(false);
  });
});

describe('ground and aim', () => {
  it('finds the ground under a point', () => {
    expect(groundBelow(FLAT, 0, 0, 3, 6)).toBeCloseTo(0, 3);
    expect(groundBelow(FLAT, 0, 0, -1, 6)).toBeNaN();
    expect(groundBelow(() => -1, 0, 0, 3, 6)).toBe(-Infinity);
  });

  it('aims at the ground within reach', () => {
    const d = Math.SQRT1_2;
    const hit = aimGround(FLAT, { x: 0, y: 1.65, z: 0 }, { x: 0, y: -d, z: -d }, 12)!;
    expect(hit.y).toBeCloseTo(0, 2);
    expect(hit.z).toBeCloseTo(-1.65, 2);
    expect(aimGround(FLAT, { x: 0, y: 1.65, z: 0 }, { x: 0, y: 1, z: 0 }, 12)).toBeNull();
  });

  it('picks the machine a ray meets first', () => {
    const base = new Base();
    const a = base.add(mod('generator', 20, 0)), b = base.add(mod('generator', 20, 10));
    expect(pickModule(base, { x: 20, y: 1, z: 20 }, { x: 0, y: 0, z: -1 }, 12)?.id).toBe(b.id);
    expect(pickModule(base, { x: 20, y: 1, z: 20 }, { x: 0, y: 0, z: -1 }, 5)).toBeNull();
    expect(pickModule(base, { x: 20, y: 1, z: -10 }, { x: 0, y: 0, z: 1 }, 12)?.id).toBe(a.id);
  });
});

describe('placing a machine', () => {
  it('stands it on short legs on flat ground', () => {
    const p = plan(new Base(), 'generator', { x: 20, y: 0, z: 0 }, 0, env());
    expect(p.why).toBeNull();
    expect(p.y).toBeCloseTo(0.2, 2);
    for (const l of p.legs) expect(l).toBeCloseTo(0.2, 2);
  });

  it('refuses far from the lander, on the lander, on the player, and over a machine', () => {
    expect(plan(new Base(), 'generator', { x: 200, y: 0, z: 0 }, 0, env()).why).toBe('Too far from the lander');
    expect(plan(new Base(), 'generator', { x: 4, y: 0, z: 0 }, 0, env()).why).toBe('Blocked');
    expect(plan(new Base(), 'generator', { x: 20, y: 0, z: 0 }, 0, env({ bodies: [{ x: 20.5, y: 0, z: 0.5 }] })).why).toBe('Blocked');
    const base = new Base();
    base.add(mod('generator', 20, 0));
    expect(plan(base, 'generator', { x: 21, y: 0, z: 0 }, 0, env()).why).toBe('Blocked');
  });

  it('refuses steep ground and takes the legs up to their longest', () => {
    const slope: Solidity = (x, y) => 0.5 * x - y;
    expect(plan(new Base(), 'solar', { x: 20, y: 10, z: 0 }, 0, env({ world: slope })).why).toBe('Too steep');
    const g = plan(new Base(), 'generator', { x: 20, y: 10, z: 0 }, 0, env({ world: slope }));
    expect(g.why).toBeNull();
    expect(Math.min(...g.legs)).toBeCloseTo(0.2, 2);
    expect(Math.max(...g.legs)).toBeCloseTo(1.05, 2);
  });

  it('refuses ground that pokes into the machine, and says what the kit lacks', () => {
    const spike: Solidity = (x, y, z) => (Math.abs(x - 20.3) < 0.3 && Math.abs(z - 0.3) < 0.3 && y < 3 ? 1 : -y);
    expect(plan(new Base(), 'generator', { x: 20, y: 0, z: 0 }, 0, env({ world: spike })).why).toBe('Blocked');
    expect(plan(new Base(), 'generator', { x: 20, y: 0, z: 0 }, 0, env({ short: () => 'None left in the kit' })).why).toBe('None left in the kit');
  });
});

describe('taking back', () => {
  it('refuses while you are inside a machine', () => {
    const base = new Base();
    const g = base.add(mod('generator', 20, 0));
    expect(removeRefusal(base, g.id, { x: 20, y: 1, z: 0 })).toBe('You are inside it');
    expect(removeRefusal(base, g.id, { x: 25, y: 1, z: 0 })).toBeNull();
    expect(removeRefusal(base, 99, { x: 20, y: 1, z: 0 })).toBe('Nothing to take down');
  });
});
```

`tests/game/baseShape.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { BaseShape, NO_SHAPE, extent, hullIn, solidIn, type ShapeModule } from '../../src/game/baseShape';
import { Player, type MoveEnv, type MoveInput, type Solidity } from '../../src/game/player';

const FLAT: Solidity = (_x, y) => -y;
const at = (kind: ShapeModule['kind'], x: number, y: number, z: number, yaw = 0): ShapeModule => ({ kind, x, y, z, yaw });
const walk = (pl: Player, s: Solidity, yaw: number, seconds: number): void => {
  const input: MoveInput = { forward: 1, strafe: 0, run: false, jump: false, yaw };
  const env: MoveEnv = { gravity: 1.6, wind: { x: 0, z: 0 }, roofed: true };
  for (let i = 0; i < seconds * 60; i++) pl.step(1 / 60, input, env, s);
};

describe('shapes in their own frame', () => {
  it('makes machines solid and leaves room under the solar panel', () => {
    expect(solidIn('generator', 0, 1, 0)).toBe(true);
    expect(solidIn('generator', 0, -0.1, 0)).toBe(false); // on legs: open under it
    expect(solidIn('extractor', 1.2, 2.4, 1.2)).toBe(true);
    expect(solidIn('solar', 0, 1, 0)).toBe(true);         // the mast
    expect(solidIn('solar', 1, 1, 0)).toBe(false);        // under the panel
    expect(solidIn('solar', 1, 2.5, 0)).toBe(true);       // the panel
  });

  it('makes a hatch and the builder solid boxes', () => {
    expect(extent('hatch')).toEqual({ hx: 0.5, hz: 0.5, height: 2 });
    expect(solidIn('hatch', 0, 1.9, 0.4)).toBe(true);
    expect(solidIn('hatch', 0, 2.1, 0)).toBe(false);
    expect(solidIn('hatch', 0.6, 1, 0)).toBe(false);
    expect(extent('builder')).toEqual({ hx: 1, hz: 0.7, height: 1.6 });
    expect(solidIn('builder', 0.9, 1.5, -0.6)).toBe(true);
    expect(solidIn('builder', 0, 1.7, 0)).toBe(false);
  });

  it('tells the hull a machine takes up', () => {
    expect(hullIn('solar', 1, 1, 0)).toBe(false);
    expect(hullIn('generator', 0, -0.1, 0)).toBe(false);
    expect(hullIn('generator', 0.5, 1, 0.5)).toBe(true);
  });
});

describe('the base shape in the world', () => {
  it('places and turns pieces', () => {
    // The builder turned a quarter: 1.4 m along x, 2 m along z.
    const s = new BaseShape([at('builder', 10, 0, 20, Math.PI / 2)]);
    expect(s.solid(10.6, 1, 20)).toBe(true);
    expect(s.solid(10.8, 1, 20)).toBe(false);
    expect(s.solid(10, 1, 20.9)).toBe(true);
    expect(s.count).toBe(1);
  });

  it('adds itself over the world', () => {
    const s = new BaseShape([at('generator', 0, 0.2, 0)]);
    const world: Solidity = () => -1;
    expect(s.over(world)(0, 1, 0)).toBe(1);
    expect(s.over(world)(5, 1, 0)).toBe(-1);
    expect(Number.isNaN(s.over(() => NaN)(5, 1, 0))).toBe(true);
    expect(NO_SHAPE.solid(0, 0, 0)).toBe(false);
  });

  it('stops a walker at a hatch', () => {
    const solid = new BaseShape([at('hatch', 0.5, 0, 3.5)]).over(FLAT);
    const pl = new Player(0.5, 0, 1);
    walk(pl, solid, Math.PI, 2); // toward +z
    expect(pl.z).toBeGreaterThan(2);
    expect(pl.z).toBeLessThan(3);
  });
});
```

`tests/game/baseView.test.ts`:
```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { ModuleKind } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import { Base, type NewModule } from '../../src/game/base';
import { BaseView, MODULE_KEY } from '../../src/game/baseView';
import { ModelMaterials } from '../../src/game/itemModels';

const mod = (kind: ModuleKind, x: number, z: number, yaw = 0, y = 0.2): NewModule => ({ kind, x, y, z, yaw, legs: [0.2, 0.3, 0.4, 0.5] });
function stage() {
  const added: { o: THREE.Object3D; key: string }[] = [];
  const add = (o: THREE.Object3D, key: string) => void added.push({ o, key });
  const detach = (o: THREE.Object3D) => {
    const i = added.findIndex((x) => x.o === o);
    if (i >= 0) added.splice(i, 1);
  };
  return { added, view: new BaseView(add, detach, new ModelMaterials()) };
}

describe('the base view', () => {
  it('puts a hatch-screen stand-in and the leak marker in the scene from the start, shown until warmed', () => {
    const { added, view } = stage();
    expect(added.map((a) => a.key)).toEqual([MODULE_KEY, MODULE_KEY]);
    expect(added.every((a) => a.o.visible)).toBe(true);
    view.warmed();
    expect(added.every((a) => !a.o.visible)).toBe(true);
  });

  it('shows each machine on its legs, unfolds a new one over a second and frees one taken back', () => {
    const { added, view } = stage();
    const base = new Base();
    const g = base.add(mod('generator', 30, 30));
    view.sync(base, true);
    const m = view.modelOf(g.id)!;
    expect(m.root.position.toArray()).toEqual([30, 0.2, 30]);
    expect(m.legs.map((l) => l.scale.y)).toEqual([0.2, 0.3, 0.4, 0.5]);
    expect(m.body.scale.y).toBeCloseTo(0.02, 9);
    view.update(base, T.base.unfold / 2);
    expect(m.body.scale.y).toBeCloseTo(0.5, 9);
    view.update(base, T.base.unfold);
    expect(m.body.scale.y).toBe(1);
    base.remove(g.id);
    view.sync(base, false);
    expect(view.modelOf(g.id)).toBeUndefined();
    expect(added.some((x) => x.o === m.root)).toBe(false);
  });

  it('shows each hatch where it stands and its screen on the faces of closed rooms', () => {
    const { added, view } = stage();
    const base = new Base();
    const h = base.addHatch({ x: 4, y: 2, z: -3, dir: 1, fromKit: true });
    view.sync(base, false);
    const m = view.hatchModel(h.id)!;
    expect(added.some((a) => a.o === m.root && a.key === MODULE_KEY)).toBe(true);
    expect(m.root.position.toArray()).toEqual([4.5, 2, -2.5]);
    expect(m.root.rotation.y).toBeCloseTo(Math.PI / 2, 9);
    expect(view.hasScreens()).toBe(true);
    expect(() => view.drawScreens([{ text: 'BASE' }])).not.toThrow();
    view.update(base, 0);
    expect(m.screens.map((s) => s.visible)).toEqual([false, false]);
    base.rooms = [{ key: `${h.id}:1`, sides: [{ id: h.id, side: 1 }], cells: new Set(), volume: 1, fill: 1 }];
    base.roomsRevision++;
    view.update(base, 0);
    expect(m.screens.map((s) => s.visible)).toEqual([false, true]);
    base.removeHatch(h.id);
    view.sync(base, false);
    expect(view.hatchModel(h.id)).toBeUndefined();
    expect(view.hasScreens()).toBe(false);
  });

  it('marks a leak cell with a pulsing outline', () => {
    const { view } = stage();
    view.warmed();
    view.leak.show({ x: 7, y: 1, z: -2 }, 0);
    expect(view.leak.root.visible).toBe(true);
    expect(view.leak.root.position.toArray()).toEqual([7, 1, -2]);
    const box = new THREE.Box3().setFromObject(view.leak.root);
    expect(box.min.x).toBeCloseTo(7 - T.base.leak.bar / 2, 6);
    expect(box.max.y).toBeCloseTo(2 + T.base.leak.bar / 2, 6);
    const mat = (view.leak.root.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial, a = mat.opacity;
    view.leak.show({ x: 7, y: 1, z: -2 }, 0.25 / T.base.leak.hz);
    expect(mat.opacity).not.toBe(a);
    view.leak.show(null, 0);
    expect(view.leak.root.visible).toBe(false);
  });

  it('takes everything out on dispose', () => {
    const { added, view } = stage();
    const base = new Base();
    base.add(mod('solar', 10, 10));
    base.addHatch({ x: 0, y: 0, z: 0, dir: 0, fromKit: true });
    view.sync(base, false);
    view.dispose();
    expect(added).toHaveLength(0);
  });
});
```

`tests/game/moduleModels.test.ts`:
```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MODULES, MODULE_KINDS } from '../../src/data/modules';
import { ModelMaterials } from '../../src/game/itemModels';
import { buildModule, ghostMaterial, paintGhost, setLegs, setUnfold } from '../../src/game/moduleModels';

describe('machine models', () => {
  it('builds every machine within its size, on four legs, in the shared materials', () => {
    const mats = new ModelMaterials();
    for (const k of MODULE_KINDS) {
      const m = buildModule(k, mats), d = MODULES[k];
      expect(m.legs).toHaveLength(4);
      const box = new THREE.Box3().setFromObject(m.body);
      expect(box.max.y).toBeLessThanOrEqual(d.height + 0.15);
      expect(box.min.y).toBeGreaterThanOrEqual(-0.05);
      expect(Math.max(box.max.x, -box.min.x)).toBeLessThanOrEqual(d.half.x + 0.15);
      expect(Math.max(box.max.z, -box.min.z)).toBeLessThanOrEqual(d.half.z + 0.15);
      m.root.traverse((c) => {
        if (c instanceof THREE.Mesh) expect(c.material).toBeInstanceOf(THREE.MeshStandardMaterial);
      });
    }
  });

  it('sets the legs and unfolds the body', () => {
    const m = buildModule('generator', new ModelMaterials());
    setLegs(m, [0.3, 0.6, 0.9, 1.2]);
    expect(m.legs.map((l) => l.scale.y)).toEqual([0.3, 0.6, 0.9, 1.2]);
    setUnfold(m, 0);
    expect(m.body.scale.y).toBeCloseTo(0.02, 9);
    setUnfold(m, 0.5);
    expect(m.body.scale.y).toBe(0.5);
    setUnfold(m, 2);
    expect(m.body.scale.y).toBe(1);
  });

  it('paints a ghost in one see-through material that casts no shadow', () => {
    const m = buildModule('generator', new ModelMaterials()), g = ghostMaterial();
    expect(g.transparent).toBe(true);
    expect(g.depthWrite).toBe(false);
    paintGhost(m, g);
    m.root.traverse((c) => {
      if (c instanceof THREE.Mesh) {
        expect(c.material).toBe(g);
        expect(c.castShadow).toBe(false);
      }
    });
  });
});
```

`tests/game/baseCost.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { refund, takeIce, waterOf } from '../../src/game/baseCost';
import { Cargo } from '../../src/game/cargo';
import { itemKg, type ItemKind } from '../../src/game/mass';
import { GRANITE, ICE, ICY_ROCK } from '../../src/geology/materials';

const IDS = ['iron', 'copper', 'nickel', 'aluminium', 'water', 'gold', 'titanium'];
const ore = (id: string): ItemKind => ({ kind: 'ore', slot: IDS.indexOf(id) + 1 });
const block = (material: number): ItemKind => ({ kind: 'block', material });
const stackOf = (c: Cargo, item: ItemKind) => c.stacks.find((s) => JSON.stringify(s.item) === JSON.stringify(item));
const hold = () => new Cargo(T.gear.holdKg);

describe('water in an item', () => {
  it('tells the water in an item', () => {
    expect(waterOf(block(ICE), IDS)).toBe(1);
    expect(waterOf(block(ICY_ROCK), IDS)).toBe(0.4);
    expect(waterOf(ore('water'), IDS)).toBe(1);
    expect(waterOf(block(GRANITE), IDS)).toBe(0);
    expect(waterOf(ore('iron'), IDS)).toBe(0);
  });
});

describe('refunds', () => {
  it('gives back everything owed, merging with the hold', () => {
    const h = hold();
    h.add(ore('nickel'), 100);
    const paid = new Cargo(Infinity);
    paid.add(ore('nickel'), 50);
    paid.add(block(GRANITE), itemKg(block(GRANITE)));
    expect(refund(h, paid)).toEqual({ ok: true, kg: 50 + itemKg(block(GRANITE)) });
    expect(stackOf(h, ore('nickel'))).toMatchObject({ count: 2, kg: 150 });
    expect(paid.empty()).toBe(true);
  });

  it('refuses, moving nothing, when the hold cannot take it all', () => {
    const h = new Cargo(1000);
    h.add(ore('iron'), 900);
    const paid = new Cargo(Infinity);
    paid.add(ore('copper'), 200);
    expect(refund(h, paid)).toEqual({ ok: false, why: 'Hold too full for the refund (200 kg)' });
    expect(h.kg()).toBe(900);
    expect(paid.kg()).toBe(200);
  });

  it('takes a refund that fills the hold to the brim despite float drift, and the hold still loads', () => {
    const h = new Cargo(1);
    h.add(ore('iron'), 0.2);
    h.add(ore('iron'), 0.6);
    const paid = new Cargo(Infinity);
    paid.add(ore('copper'), 0.2); // 1 − (0.2 + 0.6) < 0.2 in floats
    expect(paid.kg()).toBeGreaterThan(h.free());
    expect(refund(h, paid).ok).toBe(true);
    expect(() => Cargo.fromJSON(h.toJSON())).not.toThrow();
  });
});

describe("the extractor's feed", () => {
  it('takes one ice-bearing item at a time and tells its water', () => {
    const h = hold(), ice = itemKg(block(ICE)), icy = itemKg(block(ICY_ROCK));
    h.add(block(GRANITE), itemKg(block(GRANITE)));
    h.add(block(ICE), ice);
    h.add(ore('water'), 300);
    h.add(block(ICY_ROCK), icy);
    expect(takeIce(h, IDS)).toBeCloseTo(ice, 9);
    expect(takeIce(h, IDS)).toBeCloseTo(300, 9);
    expect(takeIce(h, IDS)).toBeCloseTo(icy * 0.4, 9);
    expect(takeIce(h, IDS)).toBe(0);
    expect(h.stacks).toHaveLength(1);
  });
});
```

`tests/game/baseAir.test.ts`: the base import becomes
`import { BREATH_SECONDS_PER_KG, Base, sunHeight, type NewModule } from '../../src/game/base';`; drop the `Cargo` import;
`mod` becomes `({ kind, x, y, z, yaw, legs: [...LEGS] })`; delete `outpost()` and the tests "is breathable in a group
with an airlock, and in an airlock once cycled in", "cycles an airlock in 2 s with both doors shut meanwhile" and
"finds the airlock E works on and keeps its doors clear".

`tests/game/itemIcons.test.ts`: delete "has a blank module picture for every module when there is no WebGL" and its
`NO_MODULE_ICONS`/`MODULE_KINDS` imports.

`tests/game/save.test.ts`, `tests/game/baseRooms.test.ts`, `tests/game/buildHatch.test.ts`: drop `paid: new
Cargo(Infinity)` from every `base.add({...})` (and the `Cargo` import where nothing else uses it).

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run tests/data/modules.test.ts tests/game/baseShape.test.ts tests/game/baseView.test.ts`
Expected: FAIL (`MODULE_KINDS` still lists six; `solidIn` still takes `open`; the view still adds its lamp).

- [ ] **Step 3: Remove the code**

`src/data/modules.ts` becomes:
```ts
import { CRYO_ICE, ICE, ICE_CRUST, ICY_ROCK, METHANE_ICE, STAINED_ICE } from '../geology/materials';
import type { CommodityId } from './resources';

/** The machines (base part 1b, 1): bought items, standing on legs, placed and taken back in build mode. */
export type MachineKind = 'solar' | 'extractor' | 'generator';
export type ModuleKind = MachineKind;
export const MODULE_KINDS: readonly ModuleKind[] = ['solar', 'extractor', 'generator'];
export const isMachineKind = (v: unknown): v is MachineKind => v === 'solar' || v === 'extractor' || v === 'generator';

export interface ModuleDef {
  kind: ModuleKind;
  name: string;
  /** Footprint half extents in the machine's frame, m (x across, z along). */
  half: { x: number; z: number };
  /** M from the floor to the top. */
  height: number;
  /** The solar array's rated output, the generator's and the extractor's most drawn, kW. */
  kw: number;
  /** Where the four legs stand, as a share of the half extents. */
  legs: number;
}

/** Every machine's size and power (base design, 2). */
export const MODULES: Readonly<Record<ModuleKind, ModuleDef>> = {
  solar: { kind: 'solar', name: 'Solar array', half: { x: 2, z: 1.25 }, height: 3.2, kw: 2, legs: 0.85 },
  extractor: { kind: 'extractor', name: 'Water extractor', half: { x: 1.25, z: 1.25 }, height: 2.5, kw: 2, legs: 0.85 },
  generator: { kind: 'generator', name: 'Oxygen generator', half: { x: 1, z: 1 }, height: 2, kw: 3, legs: 0.85 },
};

/** What build mode places, in the strip's order: keys 1 to 4 choose them. */
export type BuildKind = MachineKind | 'hatch';
export const BUILD_KINDS: readonly BuildKind[] = ['solar', 'extractor', 'generator', 'hatch'];
export const isBuildKind = (v: unknown): v is BuildKind => typeof v === 'string' && (BUILD_KINDS as readonly string[]).includes(v);
export const BUILD_NAMES: Readonly<Record<BuildKind, string>> = {
  solar: 'Solar array', extractor: 'Water extractor', generator: 'Oxygen generator', hatch: 'Airlock hatch',
};
/** The lander's starter kit on each planet (base part 1b, 1). */
export const STARTER_KIT: Readonly<Record<BuildKind, number>> = { solar: 1, extractor: 1, generator: 1, hatch: 2 };
/** Base part 1's modules, removed from old saves with their cost given back (base part 1b, 6). */
export const LEGACY_KINDS: readonly string[] = ['habitat', 'corridor', 'airlock'];

/** Water ore is all water. */
export const WATER_ORE: CommodityId = 'water';

/** Share of a block's mass that is water (base design, 3). */
export const WATER_SHARE: Readonly<Record<number, number>> = {
  [ICE]: 1, [ICE_CRUST]: 0.9, [STAINED_ICE]: 0.9, [CRYO_ICE]: 0.85, [METHANE_ICE]: 0.5, [ICY_ROCK]: 0.4,
};

/** A block material's water share; 0 for one holding none. */
export const waterShare = (material: number): number => WATER_SHARE[material] ?? 0;
```

`src/game/baseShape.ts` becomes:
```ts
import { MODULES, type ModuleKind } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import type { Solidity } from './player';

const B = T.base, SO = B.solar;

/** Everything with a collision shape: the machines, a hatch and the builder unit. */
export type ShapeKind = ModuleKind | 'hatch' | 'builder';

/** A shape's footprint half extents and height. */
export function extent(kind: ShapeKind): { hx: number; hz: number; height: number } {
  if (kind === 'hatch') {
    const [w, h, d] = B.hatch.size;
    return { hx: w / 2, hz: d / 2, height: h };
  }
  if (kind === 'builder') {
    const [w, h, d] = B.builder.size;
    return { hx: w / 2, hz: d / 2, height: h };
  }
  const m = MODULES[kind];
  return { hx: m.half.x, hz: m.half.z, height: m.height };
}

/** A piece as its collision shape sees it: where it stands (the middle of its floor) and its turn. */
export interface ShapeModule { kind: ShapeKind; x: number; y: number; z: number; yaw: number }

/**
 * Whether a point in a piece's frame (h above its floor) is solid: a box from the floor up, but for the solar array,
 * a mast up to the panel and then the panel as a slab, so you walk under it.
 */
export function solidIn(kind: ShapeKind, lx: number, h: number, lz: number): boolean {
  const e = extent(kind);
  if (h < 0 || h > e.height || Math.abs(lx) > e.hx || Math.abs(lz) > e.hz) return false;
  if (kind === 'solar') return (Math.abs(lx) <= SO.mast && Math.abs(lz) <= SO.mast) || h >= SO.panelLow;
  return true;
}

/** Whether a point in a machine's frame is in the space it takes up above its floor (ground there blocks building). */
export const hullIn = (kind: ModuleKind, lx: number, h: number, lz: number): boolean => solidIn(kind, lx, h, lz);

interface Placed { m: ShapeModule; c: number; s: number; r2: number }

/**
 * The pieces' collision shapes together: what the player, the mule and the shoulder camera move against, with the
 * world's blocks. Built once per change of the base; answering allocates nothing and returns at once outside the
 * base's bounding box.
 */
export class BaseShape {
  private readonly mods: Placed[];
  private readonly lo = { x: Infinity, y: Infinity, z: Infinity };
  private readonly hi = { x: -Infinity, y: -Infinity, z: -Infinity };

  constructor(mods: readonly ShapeModule[]) {
    this.mods = mods.map((m) => {
      const e = extent(m.kind), r = Math.hypot(e.hx, e.hz);
      this.lo.x = Math.min(this.lo.x, m.x - r);
      this.hi.x = Math.max(this.hi.x, m.x + r);
      this.lo.z = Math.min(this.lo.z, m.z - r);
      this.hi.z = Math.max(this.hi.z, m.z + r);
      this.lo.y = Math.min(this.lo.y, m.y);
      this.hi.y = Math.max(this.hi.y, m.y + e.height);
      return { m, c: Math.cos(m.yaw), s: Math.sin(m.yaw), r2: r * r };
    });
  }

  get count(): number {
    return this.mods.length;
  }

  /** Whether any piece is solid at a world point. */
  solid(x: number, y: number, z: number): boolean {
    if (x < this.lo.x || x > this.hi.x || y < this.lo.y || y > this.hi.y || z < this.lo.z || z > this.hi.z) return false;
    for (const p of this.mods) {
      const dx = x - p.m.x, dz = z - p.m.z;
      if (dx * dx + dz * dz > p.r2) continue;
      if (solidIn(p.m.kind, dx * p.c - dz * p.s, y - p.m.y, dx * p.s + dz * p.c)) return true;
    }
    return false;
  }

  /** The world's solidity with the pieces added: 1 where a piece is solid, else the world's own value. */
  over(world: Solidity): Solidity {
    return (x, y, z) => (this.solid(x, y, z) ? 1 : world(x, y, z));
  }
}

/** No pieces. */
export const NO_SHAPE = new BaseShape([]);
```

`src/game/baseCost.ts` becomes:
```ts
import { WATER_ORE, waterShare } from '../data/modules';
import { Cargo, sameItem } from './cargo';
import type { ItemKind } from './mass';
import { formatMass } from './pickup';

/** The share of an item's mass that is water: an ice-bearing block's, all of water ore, else 0. */
export function waterOf(item: ItemKind, commodities: readonly string[]): number {
  if (item.kind === 'block') return waterShare(item.material);
  return item.kind === 'ore' && commodities[item.slot - 1] === WATER_ORE ? 1 : 0;
}

export type RefundResult = { ok: true; kg: number } | { ok: false; why: string };

/** Puts everything in `paid` into the hold, merging with its stacks; refused, moving nothing, when it would not fit. */
export function refund(hold: Cargo, paid: Cargo): RefundResult {
  const kg = paid.kg();
  if (!hold.fits(kg)) return { ok: false, why: `Hold too full for the refund (${formatMass(kg)})` };
  for (const s of paid.stacks) {
    const t = hold.stacks.find((x) => sameItem(x.item, s.item));
    if (t) {
      t.count += s.count;
      t.kg += s.kg;
    } else hold.stacks.push({ item: structuredClone(s.item), count: s.count, kg: s.kg, keep: false });
  }
  paid.stacks.length = 0;
  return { ok: true, kg };
}

/**
 * The extractor's feed (base design, 3): takes the first ice-bearing item from the hold (a block with water, or a
 * lump of water ore) and returns the kg of water it holds; 0 when there is none. The rest of its mass is lost.
 */
export function takeIce(hold: Cargo, commodities: readonly string[]): number {
  const i = hold.stacks.findIndex((s) => waterOf(s.item, commodities) > 0);
  if (i < 0) return 0;
  const share = waterOf(hold.stacks[i].item, commodities);
  return hold.takeAt(i, 1) * share;
}
```

`src/game/base.ts`:
- delete `AirHere`, `NO_AIR`, `LockState`, `WorldPort`, `Group`, `Snap`, `snapTo`;
- `interface Module`: delete `paid` (and its doc line);
- in `Base`: delete the fields `locks`, `joined`, `links`, `groupList`, `groupOf` and the methods `lock`, `cycle`,
  `air`, `lockNear`, `doorClear`, `ports`, `isJoined`, `freePorts`, `groups`, `groupOfModule`, `shapeModules`,
  `roomAt`, `makeGroups`, `shapeOf`; `add` becomes
```ts
  add(m: NewModule): Module {
    const mod: Module = { id: this.nextId++, kind: m.kind, x: m.x, y: m.y, z: m.z, yaw: m.yaw, legs: [...m.legs], fromKit: m.fromKit ?? false };
    this.modules.push(mod);
    this.revision++;
    return mod;
  }
```
  `remove` loses its `this.locks.delete(id);`; `step` loses its airlock loop (it starts with `this.fillRooms(dt);`
  then the accumulator); in `fromJSON`'s `machine` the pushed module loses `paid: new Cargo(Infinity),`;
- `refresh` becomes
```ts
  private refresh(): void {
    if (this.cache === this.revision) return;
    this.cache = this.revision;
    const shapes: ShapeModule[] = this.modules.map((m) => ({ kind: m.kind, x: m.x, y: m.y, z: m.z, yaw: m.yaw }));
    for (const h of this.hatches) shapes.push({ kind: 'hatch', x: h.x + 0.5, y: h.y, z: h.z + 0.5, yaw: hatchYaw(h.dir) });
    if (this.builder) shapes.push({ kind: 'builder', x: this.builder.x, y: this.builder.y, z: this.builder.z, yaw: this.builder.yaw });
    this.shapeNow = new BaseShape(shapes);
  }
```
- `Placement` loses `snapped`; `plan` becomes
```ts
/**
 * Works out a machine's ghost (base design, 1 and 5): where aimed and turned by `yaw`, legs from the ground under its
 * four legs and middle. Reasons, the first found: too far from the lander; blocked by a machine, a hatch, the builder,
 * the lander, the player or the mule; ground missing or in rock at the probe's top (too steep); legs too long (too
 * steep); ground in its room (blocked); the kit.
 */
export function plan(base: Base, kind: ModuleKind, aim: Vec3, yaw: number, env: PlaceEnv): Placement {
  const out: Placement = { kind, x: aim.x, y: aim.y, z: aim.z, yaw: wrap(yaw), legs: [0, 0, 0, 0], why: null };
  const fail = (why: string): Placement => {
    out.why = why;
    return out;
  };
  if (Math.hypot(out.x - env.lander.x, out.z - env.lander.z) > B.range) return fail('Too far from the lander');
  const rect = rectOf(out);
  if (base.modules.some((m) => overlap(rect, rectOf(m)))) return fail('Blocked');
  if (base.hatches.some((h) => overlap(rect, hatchRect(h)))) return fail('Blocked');
  if (base.builder && overlap(rect, builderRect(base.builder))) return fail('Blocked');
  if (distToRect(rect, env.lander) < B.landerClear) return fail('Blocked');
  if (env.bodies.some((b) => distToRect(rect, b) < T.onFoot.radius)) return fail('Blocked');
  const top = out.y + B.legMax + 1;
  const points: [number, number][] = [...legPoints(kind, out.x, out.z, out.yaw), [out.x, out.z]];
  const ground = points.map(([x, z]) => groundBelow(env.world, x, z, top, B.groundDepth));
  // Ground that starts in rock at a leg or has none under it is a hillside.
  if (ground.some((g) => Number.isNaN(g) || g === -Infinity)) return fail('Too steep');
  const y = (out.y = Math.max(...ground) + B.legMin);
  out.legs = ground.slice(0, 4).map((g) => y - g);
  if (ground.some((g) => y - g > B.legMax + LEG_TOL)) return fail('Too steep');
  if (hullBlocked(kind, out.x, y, out.z, out.yaw, env.world)) return fail('Blocked');
  const why = env.short(kind);
  return why ? fail(why) : out;
}
```
  (`hatchRect` and `builderRect` move above `plan`);
- `moduleT`'s low corner becomes `[-d.half.x, -Math.max(0, ...m.legs), -d.half.z]`;
- `removeRefusal` becomes
```ts
/** Why X may not take a machine back (base design, 5), or null: you are inside it. */
export function removeRefusal(base: Base, id: number, chest: Vec3): string | null {
  const m = base.get(id);
  if (!m) return 'Nothing to take down';
  const d = MODULES[m.kind], [lx, lz] = toLocal(m, chest.x, chest.z);
  return Math.abs(lx) <= d.half.x && Math.abs(lz) <= d.half.z && chest.y >= m.y && chest.y <= m.y + d.height ? 'You are inside it' : null;
}
```
- the `env.short(kind as BuildKind)` cast in `plan` and `p.kind as BuildKind` casts elsewhere become plain `kind` /
  `p.kind` (ModuleKind is now a BuildKind).

`src/game/moduleModels.ts`: delete `MODULE_VIEW`, `inward`, `HABITAT_LAP`, `collar`, `habitat`, `Profile`, `grow`,
`outline`, `profileShape`, `sweep`, `tubeProfiles`, `clip`, `doorwayCut`, `RIM`, `tube`, and the `inner` and `floor`
colours; `ModuleModel` becomes `{ root: THREE.Group; body: THREE.Group; legs: THREE.Mesh[] }` (docs for each as
before); `buildModule` becomes
```ts
/** Builds a machine's model from the shared materials. */
export function buildModule(kind: ModuleKind, mats: ModelMaterials): ModuleModel {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  if (kind === 'solar') solar(body, mats);
  else if (kind === 'extractor') extractor(body, mats);
  else generator(body, mats);
  const d = MODULES[kind], leg = mats.get(C.trim, { metal: 0.4, rough: 0.5 });
  const legs = CORNERS.map(([sx, sz]) =>
    part(new THREE.CylinderGeometry(0.07, 0.09, 1, 6).translate(0, -0.5, 0), leg, root, sx * d.half.x * d.legs, 0, sz * d.half.z * d.legs));
  const model: ModuleModel = { root, body, legs };
  setLegs(model, [B.legMin, B.legMin, B.legMin, B.legMin]);
  return model;
}
```

`src/game/baseView.ts`: delete the lamp (`L`, the `lamp` field, its `add(this.lamp, 'base-lamp')`, the lamp lines
of `update` and `dispose`), the module screens (`Shown` becomes `{ model: ModuleModel; age: number }`; `sync` builds
`buildModule(m.kind, this.mats)` and stores `{ model, age }`; `drop` no longer frees a screen), the doors block and
`doorsRev`; `hasScreens()` becomes `return this.hatchShown.size > 0;`; `drawScreens` paints only the hatch screens;
`update` becomes `update(base: Base, dt: number): void` (unfolding, then the hatch-screen block). The doc comment:
"The base in the scene (base part 1b): machines on their legs, unfolding when new; hatches with their status screens;
the leak marker. A hatch-screen stand-in and the marker are shown until the scene's shaders are warmed."

`src/game/itemIcons.ts`: delete `ModuleIcons`, `NO_MODULE_ICONS`, `makeModuleIcons` and the `MODULE_KINDS`,
`ModuleKind`, `MODULE_VIEW` imports.

`src/game/session.ts`: `this.baseView?.update(b, dt);`; the `base.add({...})` in `buildHere` loses
`paid: new Cargo(Infinity),`; the casts to `BuildKind` on module kinds may go.

`src/data/tuning.ts`, under `base`: delete `snap`, `joinGap`, `doorReach`, `wall`, `slab`, `habitatWall`, `door`,
`tubeCorner`, `lamp` and `screenSize` (the hatch's screen uses `hatch.screenSize`; `screenPx` stays for its canvas).

- [ ] **Step 4: Check nothing is left**

Run: `git grep -n -i -E "habitat|corridor|airlock|tubeProfiles|doorClear|lockNear|shortfall|costParts" -- src`
Expected: only `LEGACY_KINDS` and the conversion's comment in `src/data/modules.ts` / `src/game/base.ts`,
`'Airlock hatch'` in `BUILD_NAMES`, and doc comments that say "airlock hatch".

- [ ] **Step 5: Run the tests and the build**

Run: `npx vitest run && npx tsc --noEmit && npm run build && npm test`
Expected: PASS (main and perf).

- [ ] **Step 6: Commit**

```bash
git add src/data/modules.ts src/data/tuning.ts src/game/base.ts src/game/baseShape.ts src/game/baseCost.ts src/game/moduleModels.ts src/game/baseView.ts src/game/itemIcons.ts src/game/session.ts tests/data/modules.test.ts tests/game/base.test.ts tests/game/baseShape.test.ts tests/game/baseView.test.ts tests/game/moduleModels.test.ts tests/game/baseCost.test.ts tests/game/baseAir.test.ts tests/game/itemIcons.test.ts tests/game/save.test.ts tests/game/baseRooms.test.ts tests/game/buildHatch.test.ts
git commit -m "fix(game): take out the habitat, corridor and airlock modules and the module cost code"
```

---

### Task 11: README, real-GPU check on five worlds, screenshots page (done by the controller)

Spec 8 (real GPU), the README, and the Desktop page.

- README: the base section rewritten for part 1b (the builder unit and its recipes, blocks that seal and leak,
  hatches and rooms, the room line and the leak marker, the kit and free building, old saves); commit
  `docs: README on base part 1b`.
- Real-GPU check in Chrome with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`, `npm run dev`, on one planet
  of each of the five types: the builder unit arrives 6 m out; dig regolith and make bricks (`debugBuilder()`,
  "Take all"); build a 3 × 3 × 2 room on a brick floor with a hatch; leave one wall block out and see the leak marker
  and "Room: leaks"; place it and see "Room: filling" then "Room: sealed" (with `debugFillBase` for oxygen); try a
  regolith block in the wall and see it refused; cross the hatch and see BASE AIR; dig a wall block and see "Room
  depressurised"; frames hold 60 with vsync on, and no frame over 50 ms on placing, digging or the builder's arrival.
- A screenshots page (local HTML file on the Desktop, images beside it) for the user: the builder unit, its screen,
  the room being built with the leak marker, the sealed room from inside, the build strip with counts, on each world.

---

## Spec coverage

| Spec | Task |
|---|---|
| 1 Decisions: blocks, builder, airtight, hatch entry, machines from the kit, starter kit, free building | 1, 3, 4, 5, 8, 9 |
| 2 Blocks: codes, colours, hardness, seals; what seals | 1 |
| 3 Builder unit: arrival, model, use, cards, buttons, queue, tray, network, inputs order, recipes, waiting, own power, tray to backpack then mule, masses | 2, 3, 6, 7, 8 |
| 4 Hatch: size, cells, E and the 2 s crossing, status screen on the inside face | 5, 6, 8 |
| 4 Room: flood fill, 1,500 cells, inside side, hatch with no closed side leaks | 4, 5 |
| 4 Finding the leak: boundary cell, escape path, open sky, placed-block box, marker, HUD line | 4, 6, 8 |
| 4 Air: fill rate and cost, BASE AIR, no drain, jetpack off, refill near the face, depressurised, rechecks, no oxygen | 5, 8 |
| 4 Building airtight: live recheck, room line, leaks badge, refusing a leaking wall block, digging allowed | 8 |
| 5 Build mode: strip with counts, keys 1 to 4, machine ghost rules, hatch on the grid with reasons, kit, X, not in its room, footprints | 5, 9 |
| 6 Saving: machines, hatches, builder, kit, rooms, stores; old saves converted with the refund | 3, 5 |
| 7 Code: files, removal, tuning | all, 10 |
| 8 Testing: unit tests as listed; real GPU on five worlds; screenshots page | 1 to 10, 11 |
