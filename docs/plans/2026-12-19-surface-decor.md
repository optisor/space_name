# Surface decor: solid, much more of it, and useful: implementation plan

**Goal:** Every piece of surface decor has a real shape. You stand on it, climb it and go round it, and knee-high rocks
roll aside when you walk into them. There is 3 to 30 times as much of it, in thirteen kinds that fit each world's
geology. You can break any piece but a vent with the laser for blocks and ore, and read what it hints at on the visor.
You can search old probe wrecks once for loot. A new machine, the vent tap, stands over a gas vent and fills the base's
water store.

**Architecture:**
- **A pure decor package, `src/decor/`.** No Three.js in it.
  - `kinds.ts`: the thirteen kinds.
  - `shape.ts`: a piece's floats and its solid shape tests.
  - `density.ts`: the old rock density rules, moved from `render/rocks.ts`, with the multipliers.
  - `scatter.ts`: the deterministic scatter of one 20 m square, in two passes.
  - `wrecks.ts`: the wrecks per planet and their loot.
  - `state.ts`: the saved changes.
  - `field.ts`: the game's index of built squares, the one source of truth.
  - `roll.ts`: knee-high rocks rolling.
  - `yield.ts`: what a broken piece gives.
  - `hint.ts`: the visor's lines.
  - `build.ts`: building refusals.
- **The field is the one source.** `PlanetScene` makes one `DecorField` per planet.
  - The renderer draws from its squares.
  - The session puts it in `stillSolid`, so the walker, the mule, the shoulder camera and the roof check meet decor.
  - The laser aims at it, and the visor reads it.
  - Saved changes (`DecorState`) live in the field and go into the player record.
- **Drawing.** `src/render/decorView.ts` replaces the rock meshes.
  - Each 200 m chunk is drawn from the big pass of its 100 squares, cut by distance rings.
  - A near layer draws the small pass round you.
  - A moved layer draws rolled pieces.
  - Broken pieces are hidden in place by zeroing their instance.
- **The vent tap** is a new machine kind that adds water to the base's store in `Base.tick`, as the extractor does,
  with the extractor's screen settings.

**Tech Stack:** TypeScript, Three.js 0.171, Vite, Vitest.

**Spec:** [docs/design/surface-decor.md](../design/surface-decor.md)

## Global Constraints

- Behaviour numbers go in `src/data/tuning.ts`, in one new `decor` block, each with a comment like its neighbours.
  Task 1 lists every key.
- **Pure modules don't import Three.js:** every file in `src/decor/`, `base.ts`, `buildMode.ts`'s planning part,
  `pieceSettings.ts`, `pieceStatus.ts`.
- **Hot paths allocate nothing:**
  - `DecorField.solidAt`, `inPiece`, `rayPiece`, `DecorField.aim`, `Roller.step` and `Roller.nudge`;
  - `nudge` reuses one id list.
  - `DecorField.locate` reports through the field's `arr` and `off` fields, not a new object.
- **Determinism.** The scatter draws the same randoms in the same order for the same square and pass, whatever else
  is loaded. Any change to the scatter's numbers or rules raises `T.decor.gen`.
- **Saves stay loadable.** `decor` in the player record is optional; a record without it loads with no changes.
  `tests/game/save.test.ts` passes unchanged. `venttap` joins `OLD_KIT`.
- Every existing test passes unchanged, except where a task names a changed or removed expectation.
- Tests: while working, run only the focused test files a task names, and `npx tsc --noEmit`. The full suite runs once,
  in the last task.
- Stage files by name; never `git add -A` or `git add .`. Never commit anything under `.superpowers`. No AI attribution
  anywhere: no Co-Authored-By, no "Generated with", no tool-named folders. Commit on `main` after each task.

## File map

| File | Change |
|---|---|
| Create `src/decor/kinds.ts` | The kinds, the world's rock, ores |
| Create `src/decor/shape.ts` | Piece layout, solid tests, ray, volume, rock axes and domes |
| Create `src/decor/density.ts` | Density rules moved from `render/rocks.ts`, with multipliers |
| Create `src/decor/scatter.ts` | `DecorWorld`, passes, ids, `scatterSquare` |
| Create `src/decor/wrecks.ts` | Wreck sites, wreck pieces, loot |
| Create `src/decor/state.ts` | `DecorState` and its JSON |
| Create `src/decor/field.ts` | `DecorField` |
| Create `src/decor/roll.ts` | `Roller` |
| Create `src/decor/yield.ts` | Yields, health, laser gates, pickups |
| Create `src/decor/hint.ts` | Visor lines |
| Create `src/decor/build.ts` | Placement boxes and refusals |
| Create `src/render/decorView.ts` | Kit, meshes, hiding, vent puffs |
| `src/data/tuning.ts` | `decor` |
| `src/geology/materials.ts`, `src/data/densities.ts`, `src/render/presets.ts` | `PROBE_ALLOY` |
| `src/render/rocks.ts` | Re-exports the density rules; `rockGeometries` uses `rockAxes`; `scatterRocks` and `buildRockMeshes` go |
| `src/viewer/carvable.ts` | `keepRocks` goes (its rule moves into the field) |
| `src/scene/planetScene.ts` | The field, decor drawing, decor aim and laser |
| `src/scene/laserBeam.ts` | `showTo` |
| `src/game/save.ts` | `decor` in the record |
| `src/game/session.ts` | Solidity, building squares, mule covers, rolling, breaking, visor, search, refusals, saves |
| `src/game/loadingPort.ts` | `whatE` gains `'wreck'` |
| `src/game/buildMode.ts` | `decor` and `vent` in `BuildEnv` |
| `src/data/modules.ts`, `src/game/base.ts`, `src/game/pieceSettings.ts`, `src/game/pieceStatus.ts`, `src/game/moduleModels.ts`, `src/game/baseShape.ts`, `src/game/screenMounts.ts` | The vent tap |
| `README.md` | Surface decor |
| Tests | `tests/decor/*.test.ts` (new), `tests/render/rocks.test.ts`, `tests/viewer/carvable.test.ts`, `tests/render/decorView.test.ts` (new), `tests/game/save.test.ts`, `tests/game/loadingPort.test.ts`, `tests/game/buildMode.test.ts`, `tests/data/modules.test.ts`, `tests/game/base.power.test.ts`, `tests/game/pieceSettings.test.ts`, `tests/game/pieceStatus.test.ts` |

---

### Task 1: Decor kinds, tuning and probe alloy

**Files:**
- Create: `src/decor/kinds.ts`
- Modify: `src/data/tuning.ts`, `src/geology/materials.ts`, `src/data/densities.ts`, `src/render/presets.ts`
- Test: `tests/decor/kinds.test.ts`

**Interfaces:**
- Produces (used by every later task):

```ts
// src/decor/kinds.ts
export const KIND: { rock: 0; meteorite: 1; iceBoulder: 2; iceSpike: 3; geode: 4; pillar: 5; pillarCap: 6; basalt: 7; vent: 8; wreck: 9; glass: 10; concretion: 11; sulfur: 12; stainedIce: 13 };
export type KindId = (typeof KIND)[keyof typeof KIND];
export const DOME = 0, COLUMN = 1, CONE = 2, BOX = 3;
export type Prim = 0 | 1 | 2 | 3;
export const WORLD = -1, NONE = 0;
export interface DecorKind { id: KindId; name: string; big: string; prim: Prim; rockLook: boolean; material: number; ores: readonly (readonly [CommodityId, number])[]; minTier: 1 | 2 | 3; rolls: boolean; breaks: boolean; colour: number }
export const KINDS: readonly DecorKind[];
export const WORLD_ROCK: Readonly<Record<PlanetTypeId, number>>;
export function materialOf(kind: number, typeId: PlanetTypeId): number;
export function oreOf(kind: number, palette: readonly string[]): { slot: number; perM3: number } | null;
// src/geology/materials.ts
export const PROBE_ALLOY = 56;
// src/data/tuning.ts
TUNING.decor: { gen; square; cell; minSize; split; sizeExp; cap; padClear; more; step; knee; shrink; game; rings; roll; reach; search; metalNear; hintRange; smallOre; maxBlocks; vent; wreck };
```

- [ ] **Step 1: Write the failing tests**

`tests/decor/kinds.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { DENSITY } from '../../src/data/densities';
import { TUNING as T } from '../../src/data/tuning';
import { lightStone } from '../../src/data/recipes';
import { BOX, COLUMN, CONE, DOME, KIND, KINDS, NONE, WORLD_ROCK, materialOf, oreOf } from '../../src/decor/kinds';
import {
  BASALT, BRECCIA, CARBONACEOUS, ICE, ICY_ROCK, IRON_NICKEL, MATERIALS, PROBE_ALLOY, SANDSTONE, seals,
} from '../../src/geology/materials';
import { MATERIAL_LOOKS } from '../../src/render/presets';

describe('decor kinds (surface decor design, 2)', () => {
  it('lists the thirteen kinds in KIND order with their solid shapes', () => {
    expect(KINDS.map((k) => k.id)).toEqual(Object.values(KIND));
    expect(KINDS[KIND.iceSpike].prim).toBe(CONE);
    expect([KINDS[KIND.pillar].prim, KINDS[KIND.basalt].prim]).toEqual([COLUMN, COLUMN]);
    expect(KINDS[KIND.wreck].prim).toBe(BOX);
    expect(KINDS[KIND.meteorite].prim).toBe(DOME);
  });

  it('rolls only rocks, ice boulders, impact glass, concretions and salt-stained ice; vents never break', () => {
    expect(KINDS.filter((k) => k.rolls).map((k) => k.id).sort((a, b) => a - b))
      .toEqual([KIND.rock, KIND.iceBoulder, KIND.glass, KIND.concretion, KIND.stainedIce]);
    expect(KINDS.filter((k) => !k.breaks).map((k) => k.id)).toEqual([KIND.vent]);
  });

  it('gates meteorites and geodes at Laser 2', () => {
    expect(KINDS.filter((k) => k.minTier > 1).map((k) => k.id)).toEqual([KIND.meteorite, KIND.geode]);
  });

  it('breaks rocks into the world rock and the rest into their own material', () => {
    expect(WORLD_ROCK).toEqual({ moon: BRECCIA, storm: SANDSTONE, giant: BASALT, ice: ICY_ROCK, asteroid: CARBONACEOUS });
    expect(materialOf(KIND.rock, 'giant')).toBe(BASALT);
    expect(materialOf(KIND.meteorite, 'moon')).toBe(IRON_NICKEL);
    expect(materialOf(KIND.iceSpike, 'ice')).toBe(ICE);
    expect(materialOf(KIND.concretion, 'storm')).toBe(NONE);
  });

  it('picks the first ore the palette holds, with its slot', () => {
    expect(oreOf(KIND.meteorite, ['iron', 'nickel'])).toEqual({ slot: 2, perM3: 0.6 });
    expect(oreOf(KIND.meteorite, ['water', 'iron'])).toEqual({ slot: 2, perM3: 0.6 });
    expect(oreOf(KIND.concretion, ['iron', 'stormpearl'])).toEqual({ slot: 2, perM3: 1.5 });
    expect(oreOf(KIND.sulfur, ['iron'])).toBeNull();
    expect(oreOf(KIND.rock, ['iron'])).toBeNull();
  });
});

describe('probe alloy (surface decor design, 5)', () => {
  it('is a light sealing block of hardness 3 that the builder never takes', () => {
    expect(MATERIALS[PROBE_ALLOY]).toMatchObject({ name: 'Probe alloy', hardness: 3, solid: true, porous: false });
    expect(DENSITY[PROBE_ALLOY]).toBe(0.8);
    expect(seals(PROBE_ALLOY)).toBe(true);
    expect(lightStone(PROBE_ALLOY)).toBe(false);
    expect(MATERIAL_LOOKS[PROBE_ALLOY]).toBeDefined();
  });
});

describe('decor tuning', () => {
  it('has the design numbers', () => {
    const D = T.decor;
    expect([D.square, D.cell, D.minSize, D.split, D.cap, D.step, D.knee]).toEqual([20, 5, 0.3, 0.6, 0.6, 0.25, 0.6]);
    expect(D.more.ice).toEqual({ plain: 8, rim: 20, talus: 15, scree: 15, lava: 1, chaos: 30 });
    expect([D.game.player, D.game.mule]).toEqual([48, 44]);
    expect(D.vent.kgPerH).toBe(8);
  });
});
```

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/decor/kinds.test.ts`
Expected: FAIL. There is no `src/decor/kinds.ts`, no `PROBE_ALLOY` and no `T.decor`.

- [ ] **Step 3: Probe alloy**

In `src/geology/materials.ts`, after the made blocks:

```ts
/** Salvage (surface decor design, 5): an old probe's hull. Never written by a generator. */
export const PROBE_ALLOY = 56;
```

In the `MATERIALS` list, after `CUT_STONE`:

```ts
    def(PROBE_ALLOY, 'probealloy', 'Probe alloy', 0xb9c2cc, 3),
```

In `src/data/densities.ts`, import `PROBE_ALLOY` and add `[PROBE_ALLOY]: 0.8,` after the made blocks' line, with the
comment `// aluminium honeycomb and frame (surface decor design, 5)`.

In `src/render/presets.ts`, import `PROBE_ALLOY` and add `[PROBE_ALLOY]: PATTERN.polygons,` to `PATTERN_OF`.

- [ ] **Step 4: Tuning**

In `src/data/tuning.ts`, before `laserBeam`:

```ts
  // Surface decor (surface decor design). Densities are per hectare, sizes in m.
  decor: {
    gen: 1,                  // scatter version, saved with the changes: raise it with any change here that moves pieces
    square: 20,              // m, side of a decor square: its pieces come from the seed and the square alone
    cell: 5,                 // m, side of a scatter cell: the ground is read once at its middle
    minSize: 0.3,            // m, the smallest piece; smaller is the ground's look
    split: 0.6,              // m, rocks this size and up are in the big pass, smaller in the small pass
    sizeExp: 2.6,            // the count of rocks of size d or more goes as d^−sizeExp (the old scatter's)
    cap: 0.6,                // pieces per m² at most, from minSize up; past it every rock is kept with the same chance
    padClear: 5,             // m past a landing area's radius with no decor
    // Multipliers on the rock density's parts (design, 3): open ground, crater rims, steep ground, talus, lava, chaos.
    more: {
      moon: { plain: 4, rim: 12, talus: 10, scree: 10, lava: 1, chaos: 1 },
      storm: { plain: 3, rim: 1, talus: 6, scree: 6, lava: 1, chaos: 1 },
      giant: { plain: 3, rim: 1, talus: 6, scree: 6, lava: 10, chaos: 1 },
      ice: { plain: 8, rim: 20, talus: 15, scree: 15, lava: 1, chaos: 30 },
      asteroid: { plain: 3, rim: 1, talus: 1, scree: 1, lava: 1, chaos: 1 },
    },
    step: 0.25,              // m tall: lower pieces are stepped over
    knee: 0.6,               // m tall: rolling kinds from step to this roll; taller decor refuses building
    shrink: [0.9, 0.95],     // a rock-look piece's solid dome against its drawn half width and its drawn top
    // The game's decor: m built round you and round the mule, ms of building a frame, squares kept, m per index cell.
    game: { player: 48, mule: 44, ms: 3, keep: 400, index: 4 },
    // Drawing rings by a chunk's nearest edge, m, and the smallest piece drawn in the middle and far rings, m.
    rings: { near: 48, mid: 150, midMin: 0.6, farMin: 1.5 },
    // Rolling (design, 4): m clear of the walker, m/s² slowing, share of the slope's pull, m/s it stops under, m and s
    // it rolls at most, pieces rolling at once, m per step, ground rise refused per step as a share of its radius.
    roll: { skin: 0.05, slow: 1.2, downhill: 0.6, stop: 0.05, far: 4, time: 3, max: 8, step: 0.05, rise: 0.3 },
    reach: 7,                // m, the laser and the visor read decor this far
    search: 2.5,             // m from a wreck's middle E searches it
    metalNear: 400,          // m from a metal deposit meteorites are 4 times as common
    hintRange: 600,          // m a meteorite's hint looks for metal
    smallOre: 0.02,          // t, ore lumps lighter than this are not made
    maxBlocks: 8,            // blocks a broken piece gives at most
    // The vent tap (design, 8): kg of water an hour at the machines' rate, m it snaps to a vent from; the plumes: m
    // they animate within, at most at once, and s between puffs.
    vent: { kgPerH: 8, snap: 4, puffRange: 300, puffMax: 16, puff: [3, 8] },
    wreck: { near: [150, 400], extra: 2 }, // m from each landing area its wreck lies; wrecks anywhere else
  },
```

- [ ] **Step 5: `src/decor/kinds.ts`**

```ts
import type { PlanetTypeId } from '../data/planetTypes';
import type { CommodityId } from '../data/resources';
import {
  BASALT, BRECCIA, CARBONACEOUS, ICE, ICY_ROCK, IMPACT_MELT, IRON_NICKEL, LIMESTONE, PROBE_ALLOY, SANDSTONE, STAINED_ICE,
  VEIN_QUARTZ,
} from '../geology/materials';

/** Decor kind numbers, as a piece stores them (surface decor design, 2). A wind pillar is a stem and a cap. */
export const KIND = {
  rock: 0, meteorite: 1, iceBoulder: 2, iceSpike: 3, geode: 4, pillar: 5, pillarCap: 6, basalt: 7, vent: 8, wreck: 9,
  glass: 10, concretion: 11, sulfur: 12, stainedIce: 13,
} as const;
export type KindId = (typeof KIND)[keyof typeof KIND];

/** A piece's solid shape (design, 4): a half ellipsoid, an upright cylinder, an upright cone, a turned box. */
export const DOME = 0, COLUMN = 1, CONE = 2, BOX = 3;
export type Prim = typeof DOME | typeof COLUMN | typeof CONE | typeof BOX;

/** A kind's lumps: the world's rock (WORLD_ROCK), or none. Any other value is a material. */
export const WORLD = -1, NONE = 0;

export interface DecorKind {
  id: KindId;
  name: string;
  /** Its building refusal's subject: "A boulder is in the way". */
  big: string;
  prim: Prim;
  /** Drawn with the rock shapes, placed by size and middle height as rocks are. */
  rockLook: boolean;
  material: number;
  /** Its ores with tonnes per m³: the first the planet's palette holds is used. */
  ores: readonly (readonly [CommodityId, number])[];
  minTier: 1 | 2 | 3;
  rolls: boolean;
  breaks: boolean;
  /** Display colour; rocks take their world's. */
  colour: number;
}

const k = (
  id: KindId, name: string, big: string, prim: Prim, rockLook: boolean, material: number, ores: DecorKind['ores'],
  minTier: 1 | 2 | 3, rolls: boolean, breaks: boolean, colour: number,
): DecorKind => ({ id, name, big, prim, rockLook, material, ores, minTier, rolls, breaks, colour });

/** Every kind, in KIND order. */
export const KINDS: readonly DecorKind[] = [
  k(KIND.rock, 'Rock', 'A boulder', DOME, true, WORLD, [], 1, true, true, 0),
  k(KIND.meteorite, 'Meteorite', 'A meteorite', DOME, true, IRON_NICKEL, [['nickel', 0.6], ['iron', 0.6]], 2, false, true, 0x3b3734),
  k(KIND.iceBoulder, 'Ice boulder', 'An ice boulder', DOME, true, ICE, [], 1, true, true, 0xbfe6ff),
  k(KIND.iceSpike, 'Ice spike', 'An ice spike', CONE, false, ICE, [], 1, false, true, 0xd8f0ff),
  k(KIND.geode, 'Crystal geode', 'A geode', DOME, false, VEIN_QUARTZ, [['voidcrystal', 0.15], ['frostopal', 0.15], ['moonglass', 0.15]], 2, false, true, 0x6c6660),
  k(KIND.pillar, 'Wind pillar', 'A wind pillar', COLUMN, false, SANDSTONE, [], 1, false, true, 0xa5785a),
  k(KIND.pillarCap, 'Wind pillar', 'A wind pillar', DOME, true, LIMESTONE, [], 1, false, true, 0x5b4a3e),
  k(KIND.basalt, 'Basalt column', 'A basalt column', COLUMN, false, BASALT, [], 1, false, true, 0x35383d),
  k(KIND.vent, 'Gas vent', 'A gas vent', DOME, false, NONE, [], 1, false, false, 0xc9b84a),
  k(KIND.wreck, 'Old probe', 'An old probe', BOX, false, PROBE_ALLOY, [], 1, false, true, 0x9aa3ad),
  k(KIND.glass, 'Impact glass', 'A glass bomb', DOME, true, IMPACT_MELT, [['moonglass', 0.4]], 1, true, true, 0x2a2b30),
  k(KIND.concretion, 'Iron concretion', 'A concretion', DOME, false, NONE, [['stormpearl', 1.5], ['iron', 2]], 1, true, true, 0x5a3a2c),
  k(KIND.sulfur, 'Sulfur crust', 'A sulfur mound', DOME, true, NONE, [['sulfur', 1.2]], 1, false, true, 0xd8c24a),
  k(KIND.stainedIce, 'Salt-stained ice', 'An ice block', DOME, true, STAINED_ICE, [['salts', 0.2]], 1, true, true, 0xb08a6a),
];

/** The rock each world's rocks are made of (design, 2). */
export const WORLD_ROCK: Readonly<Record<PlanetTypeId, number>> = {
  moon: BRECCIA, storm: SANDSTONE, giant: BASALT, ice: ICY_ROCK, asteroid: CARBONACEOUS,
};

/** The block material a kind breaks into on a world; NONE for none. */
export function materialOf(kind: number, typeId: PlanetTypeId): number {
  const m = KINDS[kind].material;
  return m === WORLD ? WORLD_ROCK[typeId] : m;
}

/** A kind's ore on a planet: the first of its ores the palette holds, its ore slot and tonnes per m³; null for none. */
export function oreOf(kind: number, palette: readonly string[]): { slot: number; perM3: number } | null {
  for (const [id, perM3] of KINDS[kind].ores) {
    const i = palette.indexOf(id);
    if (i >= 0) return { slot: i + 1, perM3 };
  }
  return null;
}
```

- [ ] **Step 6: Run the tests and the type check**

Run: `npx vitest run tests/decor/kinds.test.ts tests/data/recipes.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/decor/kinds.ts src/data/tuning.ts src/geology/materials.ts src/data/densities.ts src/render/presets.ts tests/decor/kinds.test.ts
git commit -m "feat(decor): the decor kinds, their tuning and probe alloy"
```

---

### Task 2: A piece's shape

**Files:**
- Create: `src/decor/shape.ts`
- Modify: `src/render/rocks.ts` (`rockGeometries` uses `rockAxes`)
- Test: `tests/decor/shape.test.ts`

**Interfaces:**
- Consumes: `KINDS`, `BOX`, `COLUMN`, `CONE` (Task 1).
- Produces:

```ts
// src/decor/shape.ts
/** Floats per piece: x, ground y, z, radius, height, lift, yaw, tilt, shade, kind, shape, group, size, drawn middle y. */
export const STRIDE = 14;
export const X = 0, Y = 1, Z = 2, R = 3, H = 4, LIFT = 5, YAW = 6, TILT = 7, SHADE = 8, KIND_AT = 9, SHAPE = 10, GROUP = 11, SIZE = 12, CY = 13;
export const ROOT = 1;
export const BOX_W: number;
export function inPiece(a: ArrayLike<number>, o: number, x: number, y: number, z: number): boolean;
export function reachOf(a: ArrayLike<number>, o: number): number;
export function topOf(a: ArrayLike<number>, o: number): number;
export function rayPiece(a: ArrayLike<number>, o: number, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, reach: number): number;
export function volumeOf(a: ArrayLike<number>, o: number): number;
export function rockAxes(seed: number, n: number): { y: number; z: number };
export function rockDome(d: number, f: number, ax: { y: number; z: number }): { cy: number; r: number; h: number };
export function pieceQuat(a: ArrayLike<number>, o: number, out: [number, number, number, number]): [number, number, number, number];
```

- [ ] **Step 1: Write the failing tests**

`tests/decor/shape.test.ts`:

```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { KIND } from '../../src/decor/kinds';
import {
  BOX_W, STRIDE, inPiece, pieceQuat, rayPiece, reachOf, rockAxes, rockDome, topOf, volumeOf,
} from '../../src/decor/shape';
import { rockGeometries } from '../../src/render/rocks';

/** One piece: x, y, z, r, h, lift, yaw, tilt, shade, kind, shape, group, size, cy. */
const piece = (kind: number, r: number, h: number, o: { x?: number; y?: number; z?: number; lift?: number; yaw?: number } = {}) => {
  const a = new Float32Array(STRIDE);
  a.set([o.x ?? 0, o.y ?? 0, o.z ?? 0, r, h, o.lift ?? 0, o.yaw ?? 0, 0.5, 1, kind, 0, 0, 2 * r, o.y ?? 0]);
  return a;
};

describe('a piece is solid in its shape (surface decor design, 4)', () => {
  it('a dome: in under its curve, out over it, a column below its foot', () => {
    const a = piece(KIND.rock, 1, 0.5);
    expect(inPiece(a, 0, 0, 0.49, 0)).toBe(true);
    expect(inPiece(a, 0, 0.9, 0.3, 0)).toBe(false);
    expect(inPiece(a, 0, 0.9, 0.1, 0)).toBe(true);
    expect(inPiece(a, 0, 0.99, -0.5, 0)).toBe(true);
    expect(inPiece(a, 0, 0, -1.01, 0)).toBe(false);
    expect(inPiece(a, 0, 1.01, 0, 0)).toBe(false);
  });

  it('a column has a flat top; a cone narrows to its tip', () => {
    const col = piece(KIND.basalt, 0.4, 3);
    expect(inPiece(col, 0, 0.39, 2.99, 0)).toBe(true);
    expect(inPiece(col, 0, 0, 3.01, 0)).toBe(false);
    const cone = piece(KIND.iceSpike, 0.5, 2);
    expect(inPiece(cone, 0, 0.2, 1, 0)).toBe(true);
    expect(inPiece(cone, 0, 0.3, 1, 0)).toBe(false);
  });

  it('a box is turned by its yaw', () => {
    const a = piece(KIND.wreck, 1.2, 1.1, { yaw: Math.PI / 2 });
    // Turned a quarter, its length lies along z.
    expect(inPiece(a, 0, 0, 0.5, 1.1)).toBe(true);
    expect(inPiece(a, 0, 1.1, 0.5, 0)).toBe(false);
    expect(reachOf(a, 0)).toBeCloseTo(1.2 * Math.hypot(1, BOX_W), 6);
  });

  it('a lifted piece (a pillar cap) has no root under it', () => {
    const cap = piece(KIND.pillarCap, 1.5, 0.8, { lift: 4 });
    expect(inPiece(cap, 0, 1.2, 3.5, 0)).toBe(false);
    expect(inPiece(cap, 0, 0, 4.2, 0)).toBe(true);
    expect(topOf(cap, 0)).toBeCloseTo(4.8, 6);
  });

  it('a ray finds where it enters, within reach', () => {
    const a = piece(KIND.rock, 1, 1, { x: 5 });
    expect(rayPiece(a, 0, 0, 0.5, 0, 1, 0, 0, 10)).toBeCloseTo(5 - Math.sqrt(0.75), 1);
    expect(rayPiece(a, 0, 0, 0.5, 0, 1, 0, 0, 3)).toBe(Infinity);
    expect(rayPiece(a, 0, 0, 2, 0, 1, 0, 0, 10)).toBe(Infinity);
  });

  it('knows each shape\'s volume', () => {
    expect(volumeOf(piece(KIND.rock, 1, 1), 0)).toBeCloseTo((2 / 3) * Math.PI, 6);
    expect(volumeOf(piece(KIND.basalt, 1, 1), 0)).toBeCloseTo(Math.PI, 6);
    expect(volumeOf(piece(KIND.iceSpike, 1, 3), 0)).toBeCloseTo(Math.PI, 6);
    expect(volumeOf(piece(KIND.wreck, 1.2, 1.1), 0)).toBeCloseTo(2.4 * 1.4 * 1.1, 5);
  });
});

describe('rock shapes', () => {
  it('draws each shape with the axes rockAxes gives', () => {
    const geos = rockGeometries(9, true);
    for (let n = 0; n < 4; n++) {
      const ax = rockAxes(9, n), box = new THREE.Box3().setFromBufferAttribute(geos[n].attributes.position as THREE.BufferAttribute);
      expect(box.max.y).toBeGreaterThan(ax.y * 0.9);
      expect(box.max.y).toBeLessThan(ax.y * 1.1);
      expect(box.max.z).toBeGreaterThan(ax.z * 0.9);
      expect(box.max.z).toBeLessThan(ax.z * 1.1);
    }
  });

  it('sets a rock\'s dome inside its drawn shape', () => {
    const d = rockDome(2, 0.3, { y: 0.5, z: 0.8 });
    expect(d.cy).toBeCloseTo(0.2, 6);
    expect(d.r).toBeCloseTo(1 * 0.9 * 0.9, 6);
    expect(d.h).toBeCloseTo((0.2 + 0.5) * 0.95, 6);
  });

  it('turns a piece as the renderer does (Euler XYZ of its tilt and yaw)', () => {
    const a = piece(KIND.rock, 1, 1, { yaw: 0.7 });
    a[7] = 0.9;
    const q = pieceQuat(a, 0, [0, 0, 0, 1]);
    const t = new THREE.Quaternion().setFromEuler(new THREE.Euler((0.9 - 0.5) * 0.5, 0.7, (0.9 - 0.5) * 0.4));
    expect(q[0]).toBeCloseTo(t.x, 6);
    expect(q[1]).toBeCloseTo(t.y, 6);
    expect(q[2]).toBeCloseTo(t.z, 6);
    expect(q[3]).toBeCloseTo(t.w, 6);
  });
});
```

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/decor/shape.test.ts`
Expected: FAIL. There is no `src/decor/shape.ts`.

- [ ] **Step 3: `src/decor/shape.ts`**

```ts
import { mulberry32 } from '../core/random';
import { TUNING as T } from '../data/tuning';
import { BOX, COLUMN, CONE, KINDS } from './kinds';

/**
 * A piece of decor as floats (surface decor design, 1): x, its ground height y, z; its solid shape's radius and height;
 * how far its shape's foot is lifted over y (a pillar's cap); its yaw, tilt and shade; its kind, shape variant and
 * group (the index of its group's first piece in its pass); its drawn size; and the drawn middle's height.
 */
export const STRIDE = 14;
export const X = 0, Y = 1, Z = 2, R = 3, H = 4, LIFT = 5, YAW = 6, TILT = 7, SHADE = 8, KIND_AT = 9, SHAPE = 10, GROUP = 11, SIZE = 12, CY = 13;
/** Under a foot on the ground every shape is a straight column this deep, m (design, 4). */
export const ROOT = 1;
/** A box's half width against its half length: the probe's 1.4 by 2.4 m body. */
export const BOX_W = 1.4 / 2.4;
const PRIM = KINDS.map((k) => k.prim);
const RAY_STEP = 0.02;

/** Whether (x, y, z) is inside the piece at offset o. Allocates nothing. */
export function inPiece(a: ArrayLike<number>, o: number, x: number, y: number, z: number): boolean {
  const r = a[o + R], h = a[o + H], lift = a[o + LIFT], t = y - (a[o + Y] + lift);
  if (t > h || t < (lift > 0 ? 0 : -ROOT)) return false;
  const dx = x - a[o + X], dz = z - a[o + Z], prim = PRIM[a[o + KIND_AT]];
  if (prim === BOX) {
    const c = Math.cos(a[o + YAW]), s = Math.sin(a[o + YAW]);
    return Math.abs(dx * c - dz * s) <= r && Math.abs(dx * s + dz * c) <= r * BOX_W;
  }
  const d2 = dx * dx + dz * dz;
  if (d2 > r * r) return false;
  if (t <= 0 || prim === COLUMN) return true;
  if (prim === CONE) {
    const k = r * (1 - t / h);
    return d2 <= k * k;
  }
  return d2 / (r * r) + (t * t) / (h * h) <= 1;
}

/** The radius round its middle that holds the piece's footprint (a box's half diagonal). */
export const reachOf = (a: ArrayLike<number>, o: number): number => (PRIM[a[o + KIND_AT]] === BOX ? a[o + R] * Math.hypot(1, BOX_W) : a[o + R]);

/** The height of the piece's top. */
export const topOf = (a: ArrayLike<number>, o: number): number => a[o + Y] + a[o + LIFT] + a[o + H];

/**
 * How far along the unit ray (dx, dy, dz) from (ox, oy, oz) it enters the piece, within `reach`; Infinity for not. It
 * steps 2 cm through the span the ray spends in the piece's bounding sphere. Allocates nothing.
 */
export function rayPiece(a: ArrayLike<number>, o: number, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, reach: number): number {
  const h = a[o + H], cx = a[o + X], cz = a[o + Z], cy = a[o + Y] + a[o + LIFT] + h / 2;
  const rad = Math.hypot(reachOf(a, o), h / 2) + 0.01;
  const px = ox - cx, py = oy - cy, pz = oz - cz, b = px * dx + py * dy + pz * dz, c = px * px + py * py + pz * pz - rad * rad;
  const disc = b * b - c;
  if (disc < 0) return Infinity;
  const s = Math.sqrt(disc), t1 = Math.min(reach, -b + s);
  for (let t = Math.max(0, -b - s); t <= t1; t += RAY_STEP) if (inPiece(a, o, ox + dx * t, oy + dy * t, oz + dz * t)) return t;
  return Infinity;
}

/** The piece's volume over its foot, m³. */
export function volumeOf(a: ArrayLike<number>, o: number): number {
  const r = a[o + R], h = a[o + H], prim = PRIM[a[o + KIND_AT]];
  if (prim === BOX) return 4 * r * r * BOX_W * h;
  if (prim === COLUMN) return Math.PI * r * r * h;
  if (prim === CONE) return (Math.PI * r * r * h) / 3;
  return (2 / 3) * Math.PI * r * r * h;
}

/** The y and z axes of a world's rock shape n: rockGeometries draws its shapes with these. */
export function rockAxes(seed: number, n: number): { y: number; z: number } {
  const rr = mulberry32(seed * 31 + n + 1);
  const z = 0.62 + 0.25 * rr();
  const y = 0.42 + 0.2 * rr();
  return { y, z };
}

/**
 * A rock-look piece of size d, a share f of it buried: its drawn middle over the ground (as the old scatter), and its
 * solid dome, shrink × its drawn half width (the mean of its x and z axes) and top.
 */
export function rockDome(d: number, f: number, ax: { y: number; z: number }): { cy: number; r: number; h: number } {
  const half = d / 2, cy = half * (0.5 - f), [kr, kh] = T.decor.shrink;
  return { cy, r: half * ((1 + ax.z) / 2) * kr, h: Math.max(0.02, (cy + half * ax.y) * kh) };
}

/** The piece's turn as the renderer draws it: Euler XYZ (tilt × 0.5, yaw, tilt × 0.4) for rock looks, else yaw alone. */
export function pieceQuat(a: ArrayLike<number>, o: number, out: [number, number, number, number]): [number, number, number, number] {
  const rock = KINDS[a[o + KIND_AT]].rockLook, t = a[o + TILT] - 0.5;
  const x = rock ? t * 0.5 : 0, y = a[o + YAW], z = rock ? t * 0.4 : 0;
  const c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2), s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2);
  out[0] = s1 * c2 * c3 + c1 * s2 * s3;
  out[1] = c1 * s2 * c3 - s1 * c2 * s3;
  out[2] = c1 * c2 * s3 + s1 * s2 * c3;
  out[3] = c1 * c2 * c3 - s1 * s2 * s3;
  return out;
}
```

- [ ] **Step 4: `rockGeometries` uses `rockAxes`**

In `src/render/rocks.ts`, import `rockAxes` from `'../decor/shape'`. In `shape(n, detail)` replace the `rr` and `ax`
lines and the `setXYZ` with:

```ts
    const ax = rockAxes(seed, n);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + (round ? 0.08 : 0.28) * (valueNoise3(x * 2, y * 2, z * 2, seed + n * 17) - 0.5) * 2;
      p.setXYZ(i, x * k, y * ax.y * k, z * ax.z * k);
    }
```

The draws are the same as before (z first, then y), so every rock keeps its shape.

- [ ] **Step 5: Run the tests and the type check**

Run: `npx vitest run tests/decor/shape.test.ts tests/render/rocks.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/decor/shape.ts src/render/rocks.ts tests/decor/shape.test.ts
git commit -m "feat(decor): a piece's solid shape, ray and volume"
```

---

### Task 3: The scatter and the wrecks

**Files:**
- Create: `src/decor/density.ts`, `src/decor/scatter.ts`, `src/decor/wrecks.ts`
- Modify: `src/render/rocks.ts` (moves the density rules out, re-exports them)
- Test: `tests/decor/scatter.test.ts`, `tests/decor/wrecks.test.ts`

**Interfaces:**
- Consumes: `KIND`, `T.decor` (Task 1); the piece layout, `rockAxes`, `rockDome` (Task 2).
- Produces:

```ts
// src/decor/density.ts (render/rocks.ts re-exports the first five)
export interface RockSite { material: number; slope: number; height: number }
export type SiteFn = (x: number, z: number) => RockSite;
export function rimStrength(landforms: readonly Landform[], x: number, z: number): number;
export function chaosStrength(landforms: readonly Landform[], x: number, z: number): number;
export function densityAt(style: RockStyle, s: RockSite, rim: number, chaos: number): number;
export interface More { plain: number; rim: number; talus: number; scree: number; lava: number; chaos: number }
export function moreDensityAt(style: RockStyle, more: More, s: RockSite, rim: number, chaos: number): number;
// src/decor/scatter.ts
export interface DecorWorld { seed: number; typeId: PlanetTypeId; size: number; style: RockStyle; site: SiteFn; height(x: number, z: number): number; landforms: readonly Landform[]; deposits: readonly Deposit[]; palette: readonly string[]; pads: readonly { x: number; z: number; radius: number }[] }
export const BIG = 0, SMALL = 1;
export type Pass = typeof BIG | typeof SMALL;
export const SMALL_BASE = 2048, ID_SPAN = 4096, WRECK_BASE = 2 ** 31;
export function perSide(w: DecorWorld): number;
export function squareOf(w: DecorWorld, si: number, sk: number): number;
export const pieceId: (sq: number, n: number) => number;
export function lawSize(u: number, lo: number, hi: number, a?: number): number;
export function scatterSquare(w: DecorWorld, si: number, sk: number, pass: Pass): Float32Array;
// src/decor/wrecks.ts
export interface Wreck { k: number; x: number; z: number; yaw: number }
export function wreckSites(w: DecorWorld): Wreck[];
export function wreckPiece(w: DecorWorld, s: Wreck, out: Float32Array, o: number): void;
```

- [ ] **Step 1: Move the density rules**

Create `src/decor/density.ts` holding `RockSite`, `SiteFn`, `ss`, `rimStrength`, `chaosStrength` and `densityAt`,
moved from `src/render/rocks.ts` unchanged, and add:

```ts
/** Multipliers on the rock density's parts (surface decor design, 3). */
export interface More { plain: number; rim: number; talus: number; scree: number; lava: number; chaos: number }
/** No multipliers: the old density. */
export const ONES: More = { plain: 1, rim: 1, talus: 1, scree: 1, lava: 1, chaos: 1 };

/** Rocks of 1 m or more per hectare at a site with each part of the density multiplied by its number in `more`. */
export function moreDensityAt(style: RockStyle, more: More, s: RockSite, rim: number, chaos: number): number {
  const soft = s.material === SAND || s.material === SALT ? 0.03 : 1;
  const steep = ss(18, 30, s.slope) * (1 - ss(44, 55, s.slope));
  return style.plain * more.plain * soft
    + style.rim * more.rim * rim
    + (s.material === TALUS ? style.scree * more.scree : style.talus * more.talus * steep)
    + (s.material === BASALT ? style.lava * more.lava : 0)
    + style.chaos * more.chaos * chaos;
}
```

and make `densityAt(style, s, rim, chaos)` return `moreDensityAt(style, ONES, s, rim, chaos)`. Import `RockStyle` as a
type from `'../render/presets'`. In `src/render/rocks.ts` replace the moved code with:

```ts
export { chaosStrength, densityAt, rimStrength, type RockSite, type SiteFn } from '../decor/density';
```

`tests/render/rocks.test.ts` still passes: it imports them from `render/rocks`.

- [ ] **Step 2: Write the failing tests**

`tests/decor/scatter.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { PlanetTypeId } from '../../src/data/planetTypes';
import { TUNING as T } from '../../src/data/tuning';
import { KIND } from '../../src/decor/kinds';
import { BIG, SMALL, SMALL_BASE, scatterSquare, type DecorWorld } from '../../src/decor/scatter';
import { GROUP, KIND_AT, LIFT, SIZE, STRIDE, X, Z } from '../../src/decor/shape';
import { BASALT, ICE, REGOLITH, SANDSTONE } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';

const flat = (typeId: PlanetTypeId, material = REGOLITH, over: Partial<DecorWorld> = {}): DecorWorld => ({
  seed: 7, typeId, size: 4000, style: WORLD_LOOKS[typeId].rocks, site: () => ({ material, slope: 0, height: 0 }),
  height: () => 0, landforms: [], deposits: [], palette: [], pads: [], ...over,
});
const kinds = (a: Float32Array): number[] => Array.from({ length: a.length / STRIDE }, (_, i) => a[i * STRIDE + KIND_AT]);
/** Every piece of both passes over n × n squares from square (i0, k0). */
function area(w: DecorWorld, n: number, i0 = 50, k0 = 50): Float32Array[] {
  const out: Float32Array[] = [];
  for (let i = i0; i < i0 + n; i++) for (let k = k0; k < k0 + n; k++) out.push(scatterSquare(w, i, k, BIG), scatterSquare(w, i, k, SMALL));
  return out;
}

describe('scatterSquare (surface decor design, 1 to 3)', () => {
  it('gives the same pieces for the same square and pass, and other pieces for the other pass', () => {
    const w = flat('storm');
    expect(scatterSquare(w, 60, 61, BIG)).toEqual(scatterSquare(w, 60, 61, BIG));
    expect(scatterSquare(w, 60, 61, SMALL)).not.toEqual(scatterSquare(w, 60, 61, BIG));
  });

  it('keeps every rock in its square, and each pass under 2048 pieces', () => {
    const w = flat('asteroid');
    for (const pass of [BIG, SMALL] as const) {
      const a = scatterSquare(w, 70, 80, pass);
      expect(a.length / STRIDE).toBeLessThan(SMALL_BASE);
      for (let o = 0; o < a.length; o += STRIDE) {
        if (a[o + KIND_AT] !== KIND.rock) continue;
        expect(a[o + X]).toBeGreaterThanOrEqual(1400);
        expect(a[o + X]).toBeLessThan(1420);
        expect(a[o + Z]).toBeGreaterThanOrEqual(1600);
        expect(a[o + Z]).toBeLessThan(1620);
      }
    }
  });

  it('puts the open-ground multiplier on the storm world\'s rocks of 1 m and more (22 × 3 a hectare)', () => {
    const w = flat('storm');
    let n = 0;
    for (const a of area(w, 25)) for (let o = 0; o < a.length; o += STRIDE) if (a[o + KIND_AT] === KIND.rock && a[o + SIZE] >= 1) n++;
    // 25 × 25 squares of 400 m² are 25 ha.
    expect(n / 25).toBeGreaterThan(66 * 0.85);
    expect(n / 25).toBeLessThan(66 * 1.15);
  });

  it('holds the asteroid\'s rubble to the ceiling of 0.6 pieces a square metre', () => {
    const w = flat('asteroid');
    let n = 0;
    for (const a of area(w, 10)) n += a.length / STRIDE;
    expect(n / (100 * 400)).toBeGreaterThan(T.decor.cap * 0.9);
    expect(n / (100 * 400)).toBeLessThan(T.decor.cap * 1.1);
  });

  it('makes the small pass from minSize to the split and the big pass from the split', () => {
    const w = flat('storm');
    for (const a of area(w, 4).filter((_, i) => i % 2 === 1)) for (let o = 0; o < a.length; o += STRIDE) {
      if (a[o + KIND_AT] !== KIND.rock) continue;
      expect(a[o + SIZE]).toBeGreaterThanOrEqual(T.decor.minSize - 1e-6);
      expect(a[o + SIZE]).toBeLessThanOrEqual(T.decor.split + 1e-6);
    }
    for (const a of area(w, 4).filter((_, i) => i % 2 === 0)) for (let o = 0; o < a.length; o += STRIDE) {
      if (a[o + KIND_AT] === KIND.rock) expect(a[o + SIZE]).toBeGreaterThanOrEqual(T.decor.split - 1e-6);
    }
  });

  it('puts each kind only on its worlds', () => {
    const on = (w: DecorWorld) => new Set(area(w, 12).flatMap(kinds));
    expect(on(flat('storm', SANDSTONE, { site: () => ({ material: SANDSTONE, slope: 20, height: 0 }) })).has(KIND.pillar)).toBe(true);
    for (const t of ['moon', 'giant', 'ice', 'asteroid'] as const) expect(on(flat(t)).has(KIND.pillar)).toBe(false);
    expect(on(flat('storm', SANDSTONE)).has(KIND.geode)).toBe(false);
    expect(on(flat('moon')).has(KIND.vent)).toBe(false);
    expect(on(flat('giant', BASALT)).has(KIND.basalt)).toBe(true);
    expect(on(flat('ice', ICE)).has(KIND.iceBoulder)).toBe(true);
  });

  it('makes concretions only where the palette holds storm pearl or iron', () => {
    const none = new Set(area(flat('storm', SANDSTONE), 8).flatMap(kinds));
    const some = new Set(area(flat('storm', SANDSTONE, { palette: ['stormpearl'] }), 8).flatMap(kinds));
    expect(none.has(KIND.concretion)).toBe(false);
    expect(some.has(KIND.concretion)).toBe(true);
  });

  it('keeps a wind pillar\'s stem and cap in one group, the cap lifted onto the stem', () => {
    const w = flat('storm', SANDSTONE, { site: () => ({ material: SANDSTONE, slope: 20, height: 0 }) });
    const a = area(w, 12).find((s) => kinds(s).includes(KIND.pillarCap))!;
    const ks = kinds(a), cap = ks.indexOf(KIND.pillarCap), stem = cap - 1;
    expect(ks[stem]).toBe(KIND.pillar);
    expect(a[cap * STRIDE + GROUP]).toBe(stem);
    expect(a[stem * STRIDE + GROUP]).toBe(stem);
    expect(a[cap * STRIDE + LIFT]).toBeGreaterThan(2);
  });

  it('keeps landing pads bare to their radius plus padClear', () => {
    const pad = { x: 1010, z: 1010, radius: 8 };
    const w = flat('asteroid', REGOLITH, { pads: [pad] });
    for (const a of area(w, 2, 50, 50)) for (let o = 0; o < a.length; o += STRIDE) {
      expect(Math.hypot(a[o + X] - pad.x, a[o + Z] - pad.z)).toBeGreaterThan(pad.radius + T.decor.padClear);
    }
  });

  it('puts two vents 40 to 130 m from each landing area on the giant, none on the moon', () => {
    const pad = { x: 2000, z: 2000, radius: 6 };
    const vents = (t: PlanetTypeId) => {
      const out: number[] = [];
      for (let i = 93; i < 107; i++) for (let k = 93; k < 107; k++) {
        const a = scatterSquare(flat(t, REGOLITH, { pads: [pad] }), i, k, BIG);
        for (let o = 0; o < a.length; o += STRIDE) {
          const d = Math.hypot(a[o + X] - pad.x, a[o + Z] - pad.z);
          if (a[o + KIND_AT] === KIND.vent && d >= 40 && d <= 130) out.push(d);
        }
      }
      return out;
    };
    expect(vents('giant').length).toBeGreaterThanOrEqual(2);
    expect(vents('moon')).toEqual([]);
  });
});
```

`tests/decor/wrecks.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { KIND } from '../../src/decor/kinds';
import { wreckPiece, wreckSites } from '../../src/decor/wrecks';
import { KIND_AT, STRIDE } from '../../src/decor/shape';
import type { DecorWorld } from '../../src/decor/scatter';
import { REGOLITH } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';

const pads = [{ x: 1000, z: 1000, radius: 6 }, { x: 3000, z: 2500, radius: 7 }];
const w: DecorWorld = {
  seed: 3, typeId: 'moon', size: 4000, style: WORLD_LOOKS.moon.rocks, site: () => ({ material: REGOLITH, slope: 0, height: 0 }),
  height: () => 2, landforms: [], deposits: [], palette: [], pads,
};

describe('old probe wrecks (surface decor design, 2 and 7)', () => {
  it('puts one 150 to 400 m from each landing area and two more on the planet, the same every time', () => {
    const s = wreckSites(w);
    expect(s).toHaveLength(pads.length + T.decor.wreck.extra);
    expect(wreckSites(w)).toEqual(s);
    pads.forEach((p, i) => {
      const d = Math.hypot(s[i].x - p.x, s[i].z - p.z);
      expect(d).toBeGreaterThanOrEqual(150);
      expect(d).toBeLessThanOrEqual(400);
    });
    for (const x of s) {
      expect(x.x).toBeGreaterThan(T.planet.edgeMargin - 1);
      expect(x.x).toBeLessThan(4000 - T.planet.edgeMargin + 1);
    }
  });

  it('makes a wreck a box piece on its ground', () => {
    const a = new Float32Array(STRIDE);
    wreckPiece(w, wreckSites(w)[0], a, 0);
    expect(a[KIND_AT]).toBe(KIND.wreck);
    expect(a[1]).toBe(2);
    expect(a[3]).toBeCloseTo(1.2, 6);
    expect(a[4]).toBeCloseTo(1.1, 6);
  });
});
```

- [ ] **Step 3: Run them to confirm they fail**

Run: `npx vitest run tests/decor/scatter.test.ts tests/decor/wrecks.test.ts`
Expected: FAIL. There is no `src/decor/scatter.ts` or `src/decor/wrecks.ts`.

- [ ] **Step 4: `src/decor/scatter.ts`**

```ts
import { mulberry32 } from '../core/random';
import type { PlanetTypeId } from '../data/planetTypes';
import { TUNING as T } from '../data/tuning';
import { BASALT, CRYO_ICE, ICE, ICE_CRUST, SAND, SANDSTONE, SILTSTONE, STAINED_ICE, TALUS } from '../geology/materials';
import type { Deposit } from '../geology/systems/types';
import type { Landform } from '../landforms/types';
import type { RockStyle } from '../render/presets';
import { chaosStrength, moreDensityAt, rimStrength, type SiteFn } from './density';
import { KIND } from './kinds';
import { GROUP, STRIDE, rockAxes, rockDome } from './shape';

const D = T.decor, TAU = Math.PI * 2;

/** What the scatter reads of a planet (surface decor design, 1). */
export interface DecorWorld {
  seed: number;
  typeId: PlanetTypeId;
  /** The planet's side, m. */
  size: number;
  style: RockStyle;
  /** The ground at a cell's middle: its material, slope and height. */
  site: SiteFn;
  /** The ground's height alone, where each piece stands. */
  height(x: number, z: number): number;
  landforms: readonly Landform[];
  deposits: readonly Deposit[];
  palette: readonly string[];
  pads: readonly { x: number; z: number; radius: number }[];
}

/** The big pass (rocks from the split, every kind but concretions) and the small pass (smaller rocks, concretions). */
export const BIG = 0, SMALL = 1;
export type Pass = typeof BIG | typeof SMALL;
/** A piece's id: its square × ID_SPAN, plus its index (small-pass indices from SMALL_BASE). Wrecks from WRECK_BASE. */
export const SMALL_BASE = 2048, ID_SPAN = 4096, WRECK_BASE = 2 ** 31;

export const perSide = (w: DecorWorld): number => Math.ceil(w.size / D.square);
export const squareOf = (w: DecorWorld, si: number, sk: number): number => si * perSide(w) + sk;
export const pieceId = (sq: number, n: number): number => sq * ID_SPAN + n;

/** A size from u in [0, 1) under the law that the count of size d or more goes as d^−a, between lo and hi. */
export function lawSize(u: number, lo: number, hi: number, a: number = D.sizeExp): number {
  const A = lo ** -a, B = hi ** -a;
  return (A - u * (A - B)) ** (-1 / a);
}

/** n for an expected count e: its whole part, and one more with the chance of its fraction (one draw always). */
function count(rand: () => number, e: number): number {
  const u = rand(), f = Math.floor(e);
  return f + (u < e - f ? 1 : 0);
}

const ICY = new Set([ICE, ICE_CRUST, CRYO_ICE, STAINED_ICE]);
const METALS = ['nickel', 'iron', 'pgm'];

/** Whether a deposit with a reach holds metal within metalNear of (x, z) (design, 2: meteorites mean metal nearby). */
function metalNear(deposits: readonly Deposit[], x: number, z: number): boolean {
  for (const d of deposits) if (d.reach > 0 && d.ores.some((o) => METALS.includes(o)) && Math.hypot(d.x - x, d.z - z) <= D.metalNear) return true;
  return false;
}

/** Whether (x, z) is on a crater's floor (within 0.7 radii), and whether that crater is fresh and 50 m across or more. */
function craterAt(near: readonly Landform[], x: number, z: number): { floor: boolean; fresh: boolean; wide: boolean } {
  const out = { floor: false, fresh: false, wide: false };
  for (const l of near) {
    if (l.id !== 'crater' && l.id !== 'glassCrater') continue;
    const r = l.data[0];
    if (!(r > 0) || Math.hypot(x - l.x, z - l.z) > 0.7 * r) continue;
    out.floor = true;
    if (l.id === 'crater' && l.data.length >= 3 && l.data[2] < 0.3) out.fresh = true;
    if (2 * r >= 50) out.wide = true;
  }
  return out;
}

/** The pieces of one pass, as plain numbers while they are made. */
class Out {
  readonly a: number[] = [];
  n = 0;
  push(x: number, y: number, z: number, r: number, h: number, lift: number, yaw: number, tilt: number, shade: number,
    kind: number, shape: number, group: number, size: number, cy: number): number {
    this.a.push(x, y, z, r, h, lift, yaw, tilt, shade, kind, shape, group, size, cy);
    return this.n++;
  }
}

/** The pieces of square (si, sk) in one pass: STRIDE floats each, deterministic from the seed, square and pass. */
export function scatterSquare(w: DecorWorld, si: number, sk: number, pass: Pass): Float32Array {
  const S = D.square, C = D.cell, x0 = si * S, z0 = sk * S, cxm = x0 + S / 2, czm = z0 + S / 2;
  const rand = mulberry32((w.seed ^ Math.imul(si + 7919, 73856093) ^ Math.imul(sk + 104729, 19349663) ^ Math.imul(pass + 1, 83492791)) >>> 0);
  const style = w.style, more = D.more[w.typeId], a = D.sizeExp, t = w.typeId;
  // Only landforms and pads that can reach this square.
  const near = w.landforms.filter((l) => {
    if (l.id !== 'crater' && l.id !== 'glassCrater' && l.id !== 'chaos') return false;
    const reach = (l.id === 'chaos' ? l.radius : 3 * (l.data[0] || 0)) + S;
    return Math.abs(l.x - cxm) <= reach && Math.abs(l.z - czm) <= reach;
  });
  const pads = w.pads.filter((p) => Math.abs(p.x - cxm) <= p.radius + D.padClear + S && Math.abs(p.z - czm) <= p.radius + D.padClear + S);
  const bare = (x: number, z: number) => pads.some((p) => Math.hypot(x - p.x, z - p.z) <= p.radius + D.padClear);
  const out = new Out();

  /** A rock-look piece of size d with a share f buried. */
  const rockPiece = (x: number, z: number, d: number, f: number, yaw: number, tilt: number, shade: number, shape: number, kind: number, lift = 0): number => {
    const dome = rockDome(d, f, rockAxes(w.seed, shape)), y = w.height(x, z);
    return out.push(x, y, z, dome.r, dome.h, lift, yaw, tilt, shade, kind, shape, out.n, d, y + lift + dome.cy);
  };
  /** A piece of a plain shape: radius r, height h; its size (for the drawing rings) is its width or height, the larger. */
  const plain = (x: number, z: number, r: number, h: number, yaw: number, shade: number, kind: number, shape = 0, group = out.n): number => {
    const y = w.height(x, z);
    return out.push(x, y, z, r, h, 0, yaw, 0.5, shade, kind, shape, group, Math.max(2 * r, h), y);
  };
  /** n rock-look pieces of a kind over the cell at (cx, cz), sizes by the law from lo to hi, buried f0 to f1. */
  const rockKind = (cx: number, cz: number, kind: number, e: number, lo: number, hi: number, f0: number, f1: number) => {
    for (let i = 0, n = count(rand, e); i < n; i++) {
      const x = cx + (rand() - 0.5) * C, z = cz + (rand() - 0.5) * C, d = lawSize(rand(), lo, hi), f = f0 + (f1 - f0) * rand();
      const yaw = rand() * TAU, tilt = rand(), shade = 0.75 + 0.5 * rand(), shape = Math.min(3, Math.floor(rand() * 4));
      if (!bare(x, z)) rockPiece(x, z, d, f, yaw, tilt, shade, shape, kind);
    }
  };

  const lo = pass === BIG ? D.split : D.minSize, hi = pass === BIG ? style.maxSize : D.split;
  // Rocks of this pass, and of every size, per rock of 1 m or more.
  const passShare = lo ** -a - hi ** -a, allShare = D.minSize ** -a - style.maxSize ** -a, ha = (C * C) / 10000;
  const hasPearl = w.palette.includes('stormpearl') || w.palette.includes('iron');
  for (let ci = 0; ci < S / C; ci++) for (let ck = 0; ck < S / C; ck++) {
    const cx = x0 + (ci + 0.5) * C, cz = z0 + (ck + 0.5) * C, s = w.site(cx, cz), m = s.material;
    const rim = style.rim ? rimStrength(near, cx, cz) : 0, chaos = style.chaos ? chaosStrength(near, cx, cz) : 0;
    const per1m = moreDensityAt(style, more, s, rim, chaos);
    // The ceiling (design, 3): past it every rock in the cell is kept with the same chance.
    const keep = Math.min(1, (D.cap * C * C) / Math.max(1e-9, per1m * allShare * ha));
    rockKind(cx, cz, KIND.rock, per1m * passShare * ha * keep, lo, hi, 0.15, 0.45);
    if (pass === SMALL) {
      // Iron concretions (design, 2): round balls weathered out of sandstone, where the palette has their ore.
      const e = t === 'storm' && hasPearl ? (m === SANDSTONE || m === SILTSTONE ? 60 : m === SAND ? 0 : 10) * ha : 0;
      for (let i = 0, n = count(rand, e); i < n; i++) {
        const x = cx + (rand() - 0.5) * C, z = cz + (rand() - 0.5) * C, r = 0.15 + 0.15 * rand(), yaw = rand() * TAU, shade = 0.8 + 0.4 * rand();
        if (!bare(x, z)) plain(x, z, r, 0.7 * r, yaw, shade, KIND.concretion);
      }
      continue;
    }
    const crater = craterAt(near, cx, cz), steep = s.slope >= 18 || m === TALUS;
    const met = (t === 'asteroid' ? 0.5 : 0.15) * (crater.floor && crater.fresh ? 6 : 1) * (metalNear(w.deposits, cx, cz) ? 4 : 1);
    rockKind(cx, cz, KIND.meteorite, met * ha, 0.5, 2, 0.3, 0.5);
    if (t === 'ice') rockKind(cx, cz, KIND.iceBoulder, ((ICY.has(m) ? 6 : 0) + 20 * chaos) * ha, 0.4, 3, 0.15, 0.4);
    if (t === 'moon') rockKind(cx, cz, KIND.iceBoulder, (crater.floor && crater.wide ? 15 : 0) * ha, 0.4, 3, 0.15, 0.4);
    if (t === 'moon' || t === 'asteroid') rockKind(cx, cz, KIND.glass, 40 * rim * ha, 0.3, 1.2, 0.2, 0.4);
    if (t === 'ice') rockKind(cx, cz, KIND.stainedIce, 30 * chaos * ha, 0.5, 2.5, 0.15, 0.4);
    // Crystal geodes (not the storm world): two halves split along their yaw, one group.
    for (let i = 0, n = count(rand, t === 'storm' ? 0 : (steep ? 0.24 : 0.08) * ha); i < n; i++) {
      const x = cx + (rand() - 0.5) * C, z = cz + (rand() - 0.5) * C, d = 1 + 1.5 * rand(), yaw = rand() * TAU, shade = 0.8 + 0.4 * rand();
      if (bare(x, z)) continue;
      const ux = Math.cos(yaw) * 0.2 * d, uz = -Math.sin(yaw) * 0.2 * d, first = out.n;
      plain(x + ux, z + uz, 0.35 * d, 0.45 * d, yaw, shade, KIND.geode, 0, first);
      plain(x - ux, z - uz, 0.35 * d, 0.45 * d, yaw, shade, KIND.geode, 1, first);
    }
    // Wind pillars (storm): a stem and a cap 1.4 times as wide, lifted onto it.
    const pil = t !== 'storm' ? 0 : s.slope >= 12 && s.slope <= 35 && (m === SANDSTONE || m === SILTSTONE || m === TALUS) ? 1.5 : m === SAND ? 0 : 0.2;
    for (let i = 0, n = count(rand, pil * ha); i < n; i++) {
      const x = cx + (rand() - 0.5) * C, z = cz + (rand() - 0.5) * C, tall = 3 + 5 * rand(), r = 0.6 + 0.8 * rand();
      const yaw = rand() * TAU, tilt = rand(), shade = 0.8 + 0.4 * rand(), shape = Math.min(3, Math.floor(rand() * 4));
      if (bare(x, z)) continue;
      const stem = plain(x, z, r, 0.85 * tall, yaw, shade, KIND.pillar);
      const cap = rockPiece(x, z, 2.8 * r, 0.3, yaw, tilt, shade, shape, KIND.pillarCap, 0.85 * tall - 0.2);
      out.a[cap * STRIDE + GROUP] = stem;
    }
    // Basalt columns where the ground is basalt: clusters of 3 to 9, packed round a middle one.
    for (let i = 0, n = count(rand, m === BASALT ? 2 * ha : 0); i < n; i++) {
      const x = cx + (rand() - 0.5) * C, z = cz + (rand() - 0.5) * C, r = 0.35 + 0.15 * rand(), yaw = rand() * TAU, cols = 3 + Math.floor(7 * rand());
      for (let j = 0; j < cols; j++) {
        const h = 1 + 3 * rand(), shade = 0.8 + 0.4 * rand();
        const ring = j === 0 ? 0 : 1.9 * r, ang = yaw + ((j - 1) * TAU) / 6;
        const px = x + Math.cos(ang) * ring, pz = z + Math.sin(ang) * ring;
        if (!bare(px, pz)) plain(px, pz, r, h, yaw, shade, KIND.basalt);
      }
    }
    // Gas vents (giant, ice) with sulfur crust round them on the giant.
    for (let i = 0, n = count(rand, t === 'giant' || t === 'ice' ? 0.05 * ha : 0); i < n; i++) {
      const x = cx + (rand() - 0.5) * C, z = cz + (rand() - 0.5) * C;
      ventAt(x, z, rand);
    }
  }

  /** A vent mound at (x, z), and 3 to 8 sulfur mounds 3 to 10 m round it on the giant when the palette has sulfur. */
  function ventAt(x: number, z: number, r: () => number): void {
    const rad = 1.2 + 0.8 * r(), h = 0.4 + 0.4 * r(), yaw = r() * TAU, shade = 0.85 + 0.3 * r(), mounds = 3 + Math.floor(6 * r());
    if (bare(x, z)) return;
    plain(x, z, rad, h, yaw, shade, KIND.vent);
    if (t !== 'giant' || !w.palette.includes('sulfur')) return;
    for (let j = 0; j < mounds; j++) {
      const ang = r() * TAU, dist = 3 + 7 * r(), d = 1 + 2 * r(), f = 0.45 + 0.15 * r(), sh = Math.min(3, Math.floor(r() * 4));
      const px = x + Math.cos(ang) * dist, pz = z + Math.sin(ang) * dist;
      if (!bare(px, pz)) rockPiece(px, pz, d, f, ang, 0.5, 0.9, sh, KIND.sulfur);
    }
  }

  if (pass === BIG && t === 'ice') {
    // Penitente fields (ice): in 4% of squares, on ice flatter than 10°, 8 to 24 spikes within 7 m.
    const u = rand(), fx = x0 + 3 + 14 * rand(), fz = z0 + 3 + 14 * rand(), n = 8 + Math.floor(17 * rand());
    const s = w.site(fx, fz);
    if (u < 0.04 && s.slope < 10 && ICY.has(s.material)) {
      for (let j = 0; j < n; j++) {
        const ang = rand() * TAU, dist = 7 * Math.sqrt(rand()), r = 0.25 + 0.35 * rand(), h = 1 + 2.5 * rand(), shade = 0.85 + 0.3 * rand();
        const px = fx + Math.cos(ang) * dist, pz = fz + Math.sin(ang) * dist;
        if (!bare(px, pz)) plain(px, pz, r, h, ang, shade, KIND.iceSpike);
      }
    }
  }
  if (pass === BIG && (t === 'giant' || t === 'ice')) {
    // Two vents 40 to 130 m from each landing area (design, 8), from the pad's own stream so every square agrees.
    w.pads.forEach((p, i) => {
      const r = mulberry32((w.seed ^ Math.imul(i + 1, 0x2c1b3c6d)) >>> 0);
      for (let j = 0; j < 2; j++) {
        const ang = r() * TAU, dist = 40 + 90 * r(), x = p.x + Math.cos(ang) * dist, z = p.z + Math.sin(ang) * dist;
        const own = mulberry32((w.seed ^ Math.imul(i + 1, 0x2c1b3c6d) ^ Math.imul(j + 1, 0x165667b1)) >>> 0);
        if (x >= x0 && x < x0 + S && z >= z0 && z < z0 + S) ventAt(x, z, own);
      }
    });
  }
  return Float32Array.from(out.a);
}
```

The pad vents' sulfur mounds may lie up to 12 m outside their square; nothing else does. The field indexes pieces where
they lie (Task 4), and the 3 × 3 squares round you are always built, so no piece that can reach you is missing.

- [ ] **Step 5: `src/decor/wrecks.ts`**

```ts
import { mulberry32 } from '../core/random';
import { TUNING as T } from '../data/tuning';
import { KIND } from './kinds';
import type { DecorWorld } from './scatter';

const D = T.decor, TAU = Math.PI * 2;

/** An old probe's place (surface decor design, 2): its number k, middle and yaw. */
export interface Wreck { k: number; x: number; z: number; yaw: number }

/** One wreck 150 to 400 m from each landing area, then `extra` anywhere within the landing margin; from the seed alone. */
export function wreckSites(w: DecorWorld): Wreck[] {
  const r = mulberry32((w.seed ^ 0x5eed1e) >>> 0), m = T.planet.edgeMargin, [n0, n1] = D.wreck.near;
  const inside = (v: number) => Math.max(m, Math.min(w.size - m, v));
  const out: Wreck[] = [];
  for (const p of w.pads) {
    const ang = r() * TAU, d = n0 + (n1 - n0) * r(), yaw = r() * TAU;
    out.push({ k: out.length, x: inside(p.x + Math.cos(ang) * d), z: inside(p.z + Math.sin(ang) * d), yaw });
  }
  for (let i = 0; i < D.wreck.extra; i++) {
    const x = m + (w.size - 2 * m) * r(), z = m + (w.size - 2 * m) * r(), yaw = r() * TAU;
    out.push({ k: out.length, x, z, yaw });
  }
  return out;
}

/** A wreck as a box piece at offset o: half length 1.2 m, 1.1 m tall, on its ground. */
export function wreckPiece(w: DecorWorld, s: Wreck, out: Float32Array, o: number): void {
  const y = w.height(s.x, s.z);
  out.set([s.x, y, s.z, 1.2, 1.1, 0, s.yaw, 0.5, 1, KIND.wreck, 0, 0, 2.4, y], o);
}
```

A wreck pushed to the margin may lie nearer than 150 m to its pad. The test's pads sit far enough in that none is
pushed.

- [ ] **Step 6: Run the tests and the type check**

Run: `npx vitest run tests/decor/scatter.test.ts tests/decor/wrecks.test.ts tests/render/rocks.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/decor/density.ts src/decor/scatter.ts src/decor/wrecks.ts src/render/rocks.ts tests/decor/scatter.test.ts tests/decor/wrecks.test.ts
git commit -m "feat(decor): the square scatter, its kinds per world, and the wrecks"
```

---

### Task 4: The saved changes and the decor field

**Files:**
- Create: `src/decor/state.ts`, `src/decor/field.ts`
- Modify: `src/game/save.ts`
- Test: `tests/decor/state.test.ts`, `tests/decor/field.test.ts`, `tests/game/save.test.ts`

**Interfaces:**
- Consumes: Tasks 1 to 3.
- Produces:

```ts
// src/decor/state.ts
export interface DecorJSON { v: 1; gen: number; gone: number[]; searched: number[]; moved: number[] }
export interface Moved { x: number; z: number; q: [number, number, number, number] }
export class DecorState { gone: Set<number>; searched: Set<number>; moved: Map<number, Moved>; revision: number; toJSON(): DecorJSON; static fromJSON(j: unknown): DecorState }
// src/decor/field.ts
export interface DecorGround { holds(x: number, y: number, z: number): boolean; covered(x: number, y: number, z: number): boolean }
export const OPEN_GROUND: DecorGround;
export interface DecorHit { id: number; dist: number; x: number; y: number; z: number }
export class DecorField {
  constructor(world: DecorWorld, state?: DecorState);
  readonly world: DecorWorld;
  state: DecorState;
  revision: number;
  arr: Float32Array; off: number;                   // where locate found a piece
  onChange: (x0: number, z0: number, x1: number, z1: number) => void;
  useState(s: DecorState): void;
  want(x: number, z: number, radius: number): void;  // builds the 3 × 3 round (x, z) now, queues the rest
  work(ms: number, now?: () => number): void;        // builds queued squares for at most ms
  locate(id: number): boolean;
  groupOf(id: number): number;
  live(id: number): boolean;
  solidAt(x: number, y: number, z: number): boolean;
  aim(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, reach: number, out: DecorHit): DecorHit | null;
  near(x: number, z: number, r: number, out: number[]): number[];
  overlaps(x: number, z: number, r: number, skip: number): boolean;
  under(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, allowVent: boolean): number;
  tallAt(x: number, z: number, margin: number, over: number): boolean;
  ventNear(x: number, z: number, r: number): number;
  members(id: number): Float32Array;
  breakGroup(id: number): Float32Array;
  move(id: number, x: number, z: number, q: [number, number, number, number]): void;
  turnOf(id: number): [number, number, number, number];
  search(id: number): void;
  setGround(g: DecorGround): void;
  groundChanged(x0: number, z0: number, x1: number, z1: number): void;
  liveSquare(si: number, sk: number, pass: Pass): { data: Float32Array; ids: Float64Array };
  movedIds(): IterableIterator<number>;
  wreckIds(): number[];
  addDamage(groupId: number, amount: number): number;
}
// src/game/save.ts
interface PlayerRecord { decor?: DecorState }
```

- [ ] **Step 1: Write the failing tests**

`tests/decor/state.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { DecorState } from '../../src/decor/state';

describe('DecorState (surface decor design, 11)', () => {
  it('saves only the changes and reads them back', () => {
    const s = new DecorState();
    s.gone.add(4096 * 7 + 3);
    s.searched.add(2 ** 31 + 1);
    s.moved.set(4096 * 9 + 2050, { x: 10.5, z: 20.25, q: [0, 0.6, 0, 0.8] });
    const j = s.toJSON();
    expect(j).toEqual({ v: 1, gen: T.decor.gen, gone: [4096 * 7 + 3], searched: [2 ** 31 + 1], moved: [4096 * 9 + 2050, 10.5, 20.25, 0, 0.6, 0, 0.8] });
    const back = DecorState.fromJSON(JSON.parse(JSON.stringify(j)));
    expect([...back.gone]).toEqual([...s.gone]);
    expect([...back.searched]).toEqual([...s.searched]);
    expect(back.moved.get(4096 * 9 + 2050)).toEqual({ x: 10.5, z: 20.25, q: [0, 0.6, 0, 0.8] });
  });

  it('drops the changes of another scatter version: all decor is new again', () => {
    const j = { v: 1, gen: T.decor.gen + 1, gone: [5], searched: [], moved: [] };
    expect(DecorState.fromJSON(j).gone.size).toBe(0);
  });

  it('refuses a corrupt record', () => {
    expect(() => DecorState.fromJSON({ v: 2, gen: 1, gone: [], searched: [], moved: [] })).toThrow();
    expect(() => DecorState.fromJSON({ v: 1, gen: T.decor.gen, gone: [-1], searched: [], moved: [] })).toThrow();
    expect(() => DecorState.fromJSON({ v: 1, gen: T.decor.gen, gone: [], searched: [], moved: [1, 2, 3] })).toThrow();
  });
});
```

`tests/decor/field.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { DecorField, type DecorHit } from '../../src/decor/field';
import { KIND } from '../../src/decor/kinds';
import { BIG, ID_SPAN, SMALL, WRECK_BASE, squareOf, type DecorWorld } from '../../src/decor/scatter';
import { H, KIND_AT, LIFT, R, STRIDE, X, Y, Z } from '../../src/decor/shape';
import { DecorState } from '../../src/decor/state';
import { REGOLITH } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';

const world = (over: Partial<DecorWorld> = {}): DecorWorld => ({
  seed: 11, typeId: 'storm', size: 4000, style: WORLD_LOOKS.storm.rocks, site: () => ({ material: REGOLITH, slope: 0, height: 0 }),
  height: () => 0, landforms: [], deposits: [], palette: [], pads: [], ...over,
});

/** The field round (1010, 1010), and its tallest piece there. */
function setup(): { f: DecorField; id: number } {
  const f = new DecorField(world());
  f.want(1010, 1010, 0);
  const sq = squareOf(f.world, 50, 50), { data, ids } = f.liveSquare(50, 50, BIG);
  let best = 0;
  for (let i = 1; i < ids.length; i++) if (data[i * STRIDE + H] > data[best * STRIDE + H]) best = i;
  expect(Math.floor(ids[best] / ID_SPAN)).toBe(sq);
  return { f, id: ids[best] };
}
const mid = (f: DecorField, id: number) => {
  f.locate(id);
  const a = f.arr, o = f.off;
  return { x: a[o + X], y: a[o + Y] + a[o + LIFT] + a[o + H] / 2, z: a[o + Z], top: a[o + Y] + a[o + LIFT] + a[o + H], r: a[o + R] };
};

describe('DecorField (surface decor design, 1, 4 and 11)', () => {
  it('is solid inside a built piece and open well above it', () => {
    const { f, id } = setup(), m = mid(f, id);
    expect(f.solidAt(m.x, m.y, m.z)).toBe(true);
    expect(f.solidAt(m.x, m.top + 0.5, m.z)).toBe(false);
  });

  it('builds the 3 × 3 squares round a point at once and the rest within its time', () => {
    const f = new DecorField(world());
    f.want(1010, 1010, 60);
    expect((f as unknown as { squares: Map<number, unknown> }).squares.size).toBe(9);
    f.work(1000);
    expect((f as unknown as { squares: Map<number, unknown> }).squares.size).toBeGreaterThan(9);
  });

  it('forgets a broken group, saved by its first piece', () => {
    const { f, id } = setup(), m = mid(f, id);
    const parts = f.breakGroup(id);
    expect(parts.length % STRIDE).toBe(0);
    expect(f.state.gone.has(f.groupOf(id))).toBe(true);
    expect(f.solidAt(m.x, m.y, m.z)).toBe(false);
    expect(f.live(id)).toBe(false);
  });

  it('moves a piece: solid at its new place, open at its old', () => {
    const { f, id } = setup(), m = mid(f, id);
    f.move(id, m.x + 6, m.z, [0, 0, 0, 1]);
    expect(f.solidAt(m.x, m.y, m.z)).toBe(false);
    expect(f.solidAt(m.x + 6, m.y, m.z)).toBe(true);
    expect(f.state.moved.get(id)).toEqual({ x: m.x + 6, z: m.z, q: [0, 0, 0, 1] });
    expect([...f.movedIds()]).toEqual([id]);
  });

  it('hides decor its ground no longer holds or a base piece covers, and shows it again', () => {
    const { f, id } = setup(), m = mid(f, id);
    f.setGround({ holds: () => true, covered: (x, _y, z) => Math.hypot(x - m.x, z - m.z) < 0.5 });
    expect(f.solidAt(m.x, m.y, m.z)).toBe(false);
    f.setGround({ holds: () => true, covered: () => false });
    expect(f.solidAt(m.x, m.y, m.z)).toBe(true);
  });

  it('aims at the nearest piece along a ray', () => {
    const { f, id } = setup(), m = mid(f, id), out: DecorHit = { id: -1, dist: 0, x: 0, y: 0, z: 0 };
    const hit = f.aim(m.x - m.r - 3, m.y, m.z, 1, 0, 0, T.decor.reach, out);
    // It starts 3 m short of the piece's widest point, so it meets that piece (or one nearer) within 3 m plus its radius.
    expect(hit?.dist).toBeLessThan(3 + m.r);
    expect(hit && f.live(hit.id)).toBe(true);
  });

  it('finds big decor under a footprint, and leaves small decor to be hidden', () => {
    const { f, id } = setup(), m = mid(f, id);
    f.locate(id);
    const big = f.arr[f.off + H] > T.decor.knee;
    const got = f.under(m.x - 0.2, m.z - 0.2, m.x + 0.2, m.z + 0.2, 0, 3, false);
    expect(got >= 0).toBe(big);
  });

  it('puts the wrecks in from the start', () => {
    const pads = [{ x: 1000, z: 1000, radius: 6 }];
    const f = new DecorField(world({ pads }));
    expect(f.wreckIds()).toEqual([WRECK_BASE, WRECK_BASE + 1, WRECK_BASE + 2]);
    f.locate(WRECK_BASE);
    const x = f.arr[f.off + X], z = f.arr[f.off + Z];
    expect(f.arr[f.off + KIND_AT]).toBe(KIND.wreck);
    expect(f.solidAt(x, 0.5, z)).toBe(true);
  });

  it('takes a saved state: gone pieces stay gone, moved ones where they stopped', () => {
    const { f, id } = setup(), m = mid(f, id), s = new DecorState();
    s.moved.set(id, { x: m.x + 5, z: m.z, q: [0, 0, 0, 1] });
    const g = new DecorField(world(), s);
    g.want(1010, 1010, 0);
    expect(g.solidAt(m.x + 5, m.y, m.z)).toBe(true);
    expect(g.solidAt(m.x, m.y, m.z)).toBe(false);
  });

  it('keeps no more than its squares', () => {
    const f = new DecorField(world());
    for (let i = 0; i < 60; i++) {
      f.want(200 + i * 60, 200, 0);
      f.work(0);
    }
    expect((f as unknown as { squares: Map<number, unknown> }).squares.size).toBeLessThanOrEqual(T.decor.game.keep);
  });
});
```

The last test makes 540 squares, more than `keep` (400), so the oldest are dropped.

In `tests/game/save.test.ts` add:

```ts
  it('keeps the decor changes of a planet, and loads an older record with none (surface decor design, 11)', () => {
    const r = record();
    r.decor = new DecorState();
    r.decor.gone.add(4096 * 3 + 1);
    const back = decodePlayer(encodePlayer(r));
    expect([...back.decor!.gone]).toEqual([4096 * 3 + 1]);
    delete r.decor;
    expect(decodePlayer(encodePlayer(r)).decor).toBeUndefined();
  });
```

`record()` is the file's helper that builds a version 4 record. Use the one the file has, under its own name.

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/decor/state.test.ts tests/decor/field.test.ts tests/game/save.test.ts`
Expected: FAIL. There is no `state.ts` or `field.ts`, and the record has no `decor`.

- [ ] **Step 3: `src/decor/state.ts`**

```ts
import { TUNING as T } from '../data/tuning';

/** The saved changes of a planet's decor (surface decor design, 11). `moved` is flat: id, x, z, qx, qy, qz, qw. */
export interface DecorJSON { v: 1; gen: number; gone: number[]; searched: number[]; moved: number[] }
/** Where a rolled piece came to rest: its middle, and its turn as a unit quaternion. */
export interface Moved { x: number; z: number; q: [number, number, number, number] }

const bad = () => new Error('Decor record is corrupt');
const isId = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

export class DecorState {
  /** Broken groups, by their first piece's id. */
  readonly gone = new Set<number>();
  readonly searched = new Set<number>();
  readonly moved = new Map<number, Moved>();
  /** Counts changes, so the owner knows when to save. */
  revision = 0;

  toJSON(): DecorJSON {
    const moved: number[] = [];
    for (const [id, m] of this.moved) moved.push(id, m.x, m.z, ...m.q);
    return { v: 1, gen: T.decor.gen, gone: [...this.gone], searched: [...this.searched], moved };
  }

  /** Checks a saved record; one of another scatter version gives no changes (all decor is new again). */
  static fromJSON(j: unknown): DecorState {
    const o = j as Partial<DecorJSON> | null;
    if (!o || typeof o !== 'object' || o.v !== 1 || !Number.isInteger(o.gen)) throw bad();
    if (!Array.isArray(o.gone) || !Array.isArray(o.searched) || !Array.isArray(o.moved) || o.moved.length % 7 !== 0) throw bad();
    const s = new DecorState();
    if (o.gen !== T.decor.gen) return s;
    for (const id of o.gone) {
      if (!isId(id)) throw bad();
      s.gone.add(id);
    }
    for (const id of o.searched) {
      if (!isId(id)) throw bad();
      s.searched.add(id);
    }
    for (let i = 0; i < o.moved.length; i += 7) {
      const v = o.moved.slice(i, i + 7);
      if (!isId(v[0]) || !v.slice(1).every((n) => typeof n === 'number' && Number.isFinite(n))) throw bad();
      s.moved.set(v[0], { x: v[1], z: v[2], q: [v[3], v[4], v[5], v[6]] });
    }
    return s;
  }
}
```

- [ ] **Step 4: `src/decor/field.ts`**

```ts
import { TUNING as T } from '../data/tuning';
import { KIND, KINDS } from './kinds';
import { BIG, ID_SPAN, SMALL, SMALL_BASE, WRECK_BASE, perSide, scatterSquare, squareOf, type DecorWorld, type Pass } from './scatter';
import { CY, GROUP, H, KIND_AT, LIFT, R, STRIDE, X, Y, Z, inPiece, pieceQuat, rayPiece, reachOf, topOf } from './shape';
import { DecorState } from './state';
import { wreckPiece, wreckSites } from './wrecks';

const D = T.decor, G = D.game;

/** What the field asks of the ground and the base (design, 9). */
export interface DecorGround {
  /** Whether the ground holds a piece standing at (x, z) on ground height y: dug out from under its middle, it is gone. */
  holds(x: number, y: number, z: number): boolean;
  /** Whether a base piece or a placed block covers the point: decor there is hidden while it does. */
  covered(x: number, y: number, z: number): boolean;
}
export const OPEN_GROUND: DecorGround = { holds: () => true, covered: () => false };

/** The piece a ray meets: its id, the distance along the ray, and the point. */
export interface DecorHit { id: number; dist: number; x: number; y: number; z: number }

interface Square { sq: number; si: number; sk: number; big: Float32Array; small: Float32Array; used: number; indexed: boolean }

const cellKey = (cx: number, cz: number): number => cx * 65536 + cz;

/**
 * A planet's decor as the game and the renderer see it (surface decor design, 1): squares built from the scatter round
 * you and the mule, an index of 4 m cells holding the live pieces, the wrecks, and the saved changes. Pieces broken,
 * moved away, hidden under the base or over dug ground are not in the index. Allocates nothing in its lookups.
 */
export class DecorField {
  revision = 0;
  /** Where locate found a piece: its floats and offset. */
  arr: Float32Array = new Float32Array(STRIDE);
  off = 0;
  /** Called with the box of every change of the decor (a break, a move, a ground change). */
  onChange: (x0: number, z0: number, x1: number, z1: number) => void = () => {};
  private readonly squares = new Map<number, Square>();
  private readonly index = new Map<number, number[]>();
  private readonly movedData = new Map<number, Float32Array>();
  private readonly wrecks: Float32Array;
  private readonly queue: number[] = [];
  private readonly damage = new Map<number, number>();
  private ground: DecorGround = OPEN_GROUND;
  private stamp = 0;
  private readonly seen: number[] = [];
  private readonly ids: number[] = [];

  constructor(readonly world: DecorWorld, public state: DecorState = new DecorState()) {
    const sites = wreckSites(world);
    this.wrecks = new Float32Array(sites.length * STRIDE);
    sites.forEach((s, k) => wreckPiece(world, s, this.wrecks, k * STRIDE));
    for (let k = 0; k < sites.length; k++) if (this.live(WRECK_BASE + k)) this.insert(WRECK_BASE + k);
    this.loadMoved();
  }

  /** Takes a saved state (a visit begins): every square and wreck is indexed again with its changes. */
  useState(s: DecorState): void {
    // Out of the index under the old state first, so no piece is left where the old state put it.
    const indexed = [...this.squares.values()].filter((q) => q.indexed);
    for (const q of indexed) this.unindexSquare(q);
    for (const id of this.movedData.keys()) this.remove(id);
    for (const id of this.wreckIds()) this.remove(id);
    this.movedData.clear();
    this.state = s;
    this.damage.clear();
    for (const id of this.wreckIds()) if (this.live(id)) this.insert(id);
    this.loadMoved();
    for (const q of indexed) this.indexSquare(q);
    this.revision++;
  }

  /** Builds the 3 × 3 squares round (x, z) now, and queues the others within `radius`. */
  want(x: number, z: number, radius: number): void {
    const S = D.square, n = perSide(this.world), ci = Math.floor(x / S), ck = Math.floor(z / S), reach = Math.ceil(radius / S);
    this.stamp++;
    for (let i = ci - reach; i <= ci + reach; i++) for (let k = ck - reach; k <= ck + reach; k++) {
      if (i < 0 || k < 0 || i >= n || k >= n) continue;
      const sq = squareOf(this.world, i, k), s = this.squares.get(sq);
      if (s?.indexed) {
        s.used = this.stamp;
        continue;
      }
      if (Math.abs(i - ci) <= 1 && Math.abs(k - ck) <= 1) this.build(i, k, true);
      else if (!this.queue.includes(sq)) this.queue.push(sq);
    }
  }

  /** Builds queued squares for at most `ms` milliseconds, then drops the oldest squares past `keep`. */
  work(ms: number, now: () => number = () => performance.now()): void {
    const end = now() + ms, n = perSide(this.world);
    while (this.queue.length && now() < end) {
      const sq = this.queue.shift()!;
      this.build(Math.floor(sq / n), sq % n, true);
    }
    if (this.squares.size <= G.keep) return;
    const old = [...this.squares.values()].sort((a, b) => a.used - b.used);
    for (let i = 0; i < old.length - G.keep; i++) this.drop(old[i]);
  }

  /** Finds a piece's floats: true with `arr` and `off` set, false when it is not built. */
  locate(id: number): boolean {
    const m = this.movedData.get(id);
    if (m) {
      this.arr = m;
      this.off = 0;
      return true;
    }
    if (id >= WRECK_BASE) {
      const o = (id - WRECK_BASE) * STRIDE;
      if (o >= this.wrecks.length) return false;
      this.arr = this.wrecks;
      this.off = o;
      return true;
    }
    const s = this.squares.get(Math.floor(id / ID_SPAN));
    if (!s) return false;
    const n = id % ID_SPAN, a = n >= SMALL_BASE ? s.small : s.big, o = (n >= SMALL_BASE ? n - SMALL_BASE : n) * STRIDE;
    if (o >= a.length) return false;
    this.arr = a;
    this.off = o;
    return true;
  }

  /** The id of the piece's group's first piece (itself when alone). */
  groupOf(id: number): number {
    if (id >= WRECK_BASE || this.movedData.has(id) || !this.locate(id)) return id;
    const n = id % ID_SPAN;
    return id - n + (n >= SMALL_BASE ? SMALL_BASE : 0) + this.arr[this.off + GROUP];
  }

  /** Whether a piece is there: not broken, not moved away from its square, its group's ground holding it and uncovered. */
  live(id: number): boolean {
    const g = this.groupOf(id);
    if (this.state.gone.has(g) || !this.locate(g)) return false;
    const a = this.arr, o = this.off;
    if (!this.ground.holds(a[o + X], a[o + Y], a[o + Z]) || this.ground.covered(a[o + X], a[o + Y] + 0.05, a[o + Z])) return false;
    return true;
  }

  solidAt(x: number, y: number, z: number): boolean {
    const ids = this.index.get(cellKey(Math.floor(x / G.index), Math.floor(z / G.index)));
    if (!ids) return false;
    for (let i = 0; i < ids.length; i++) if (this.locate(ids[i]) && inPiece(this.arr, this.off, x, y, z)) return true;
    return false;
  }

  /** The nearest piece along the unit ray within reach, into `out`; null for none. Looks at the cells every 0.5 m along it. */
  aim(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, reach: number, out: DecorHit): DecorHit | null {
    const seen = this.seen;
    seen.length = 0;
    out.id = -1;
    out.dist = Infinity;
    for (let t = 0; t <= reach + 1; t += 0.5) {
      const ids = this.index.get(cellKey(Math.floor((ox + dx * t) / G.index), Math.floor((oz + dz * t) / G.index)));
      if (!ids) continue;
      for (const id of ids) {
        if (seen.includes(id) || !this.locate(id)) continue;
        seen.push(id);
        const d = rayPiece(this.arr, this.off, ox, oy, oz, dx, dy, dz, Math.min(reach, out.dist));
        if (d < out.dist) {
          out.id = id;
          out.dist = d;
        }
      }
    }
    if (out.id < 0) return null;
    out.x = ox + dx * out.dist;
    out.y = oy + dy * out.dist;
    out.z = oz + dz * out.dist;
    return out;
  }

  /** The live pieces whose footprints come within r of (x, z), into `out`. */
  near(x: number, z: number, r: number, out: number[]): number[] {
    out.length = 0;
    const c = G.index, i0 = Math.floor((x - r) / c), i1 = Math.floor((x + r) / c), k0 = Math.floor((z - r) / c), k1 = Math.floor((z + r) / c);
    for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) {
      const ids = this.index.get(cellKey(i, k));
      if (!ids) continue;
      for (const id of ids) {
        if (out.includes(id) || !this.locate(id)) continue;
        if (Math.hypot(this.arr[this.off + X] - x, this.arr[this.off + Z] - z) <= r + reachOf(this.arr, this.off)) out.push(id);
      }
    }
    return out;
  }

  /** Whether a live piece other than `skip` has its footprint within r of (x, z). */
  overlaps(x: number, z: number, r: number, skip: number): boolean {
    for (const id of this.near(x, z, r, this.ids)) if (id !== skip) return true;
    return false;
  }

  /**
   * The first big piece (taller than knee, a vent, a wreck) whose footprint touches the box and whose height range meets
   * y0..y1; -1 for none. With allowVent, vents are passed over (the vent tap).
   */
  under(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, allowVent: boolean): number {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2;
    for (const id of this.near(cx, cz, Math.hypot(hx, hz), this.ids)) {
      if (!this.locate(id)) continue;
      const a = this.arr, o = this.off, k = a[o + KIND_AT], r = reachOf(a, o);
      const big = a[o + H] > D.knee || k === KIND.vent || k === KIND.wreck;
      if (!big || (allowVent && k === KIND.vent)) continue;
      const nx = Math.max(x0, Math.min(x1, a[o + X])) - a[o + X], nz = Math.max(z0, Math.min(z1, a[o + Z])) - a[o + Z];
      if (nx * nx + nz * nz > r * r) continue;
      if (topOf(a, o) > y0 && a[o + Y] + a[o + LIFT] < y1) return id;
    }
    return -1;
  }

  /** Whether a piece taller than `over` stands within `margin` of (x, z): a wall to the mule's planner (design, 10). */
  tallAt(x: number, z: number, margin: number, over: number): boolean {
    const ids = this.index.get(cellKey(Math.floor(x / G.index), Math.floor(z / G.index)));
    if (!ids) return false;
    for (const id of ids) {
      if (!this.locate(id)) continue;
      const a = this.arr, o = this.off;
      if (a[o + H] + a[o + LIFT] > over && Math.hypot(a[o + X] - x, a[o + Z] - z) <= reachOf(a, o) + margin) return true;
    }
    return false;
  }

  /** The nearest live vent with its middle within r of (x, z); -1 for none. */
  ventNear(x: number, z: number, r: number): number {
    let best = -1, bd = r;
    for (const id of this.near(x, z, r, this.ids)) {
      if (!this.locate(id) || this.arr[this.off + KIND_AT] !== KIND.vent) continue;
      const d = Math.hypot(this.arr[this.off + X] - x, this.arr[this.off + Z] - z);
      if (d <= bd) [best, bd] = [id, d];
    }
    return best;
  }

  /** A copy of the floats of every piece in the piece's group. */
  members(id: number): Float32Array {
    const g = this.groupOf(id);
    if (g >= WRECK_BASE || this.movedData.has(g) || !this.locate(g)) return this.locate(g) ? this.arr.slice(this.off, this.off + STRIDE) : new Float32Array(0);
    const a = this.arr, n = g % ID_SPAN, base = n >= SMALL_BASE ? SMALL_BASE : 0, lead = n - base, out: number[] = [];
    for (let o = 0; o < a.length; o += STRIDE) if (a[o + GROUP] === lead) for (let j = 0; j < STRIDE; j++) out.push(a[o + j]);
    return Float32Array.from(out);
  }

  /** Breaks a piece's group: saved as gone by its first piece, out of the index. Returns the members' floats. */
  breakGroup(id: number): Float32Array {
    const g = this.groupOf(id), parts = this.members(id);
    this.forEachMember(g, (m) => this.remove(m));
    this.state.gone.add(g);
    this.state.revision++;
    this.damage.delete(g);
    this.changed(parts);
    return parts;
  }

  /** A rolled piece comes to (x, z) turned by q: its own floats from then on, saved. */
  move(id: number, x: number, z: number, q: [number, number, number, number]): void {
    if (!this.locate(id)) return;
    const before = this.arr.slice(this.off, this.off + STRIDE);
    // Out of the index where it is (its square's floats, or its own once moved), then its own floats from here on.
    this.remove(id);
    const m = this.movedData.get(id) ?? before.slice();
    this.movedData.set(id, m);
    const y = this.world.height(x, z);
    m[CY] = y + (m[CY] - m[Y]);
    m[X] = x;
    m[Y] = y;
    m[Z] = z;
    this.insert(id);
    this.state.moved.set(id, { x, z, q: [q[0], q[1], q[2], q[3]] });
    this.state.revision++;
    this.changed(before);
    this.changed(m);
  }

  /** The turn a piece is drawn with: its saved one when moved, else from its yaw and tilt. */
  turnOf(id: number): [number, number, number, number] {
    const m = this.state.moved.get(id);
    if (m) return [m.q[0], m.q[1], m.q[2], m.q[3]];
    return this.locate(id) ? pieceQuat(this.arr, this.off, [0, 0, 0, 1]) : [0, 0, 0, 1];
  }

  search(id: number): void {
    this.state.searched.add(id);
    this.state.revision++;
    this.revision++;
  }

  /** New ground and cover rules: every built square is indexed again. */
  setGround(g: DecorGround): void {
    this.ground = g;
    this.reindex(() => true);
    this.revision++;
  }

  /** The ground or the base changed in a box: the squares round it are indexed again. */
  groundChanged(x0: number, z0: number, x1: number, z1: number): void {
    const S = D.square, m = S / 2;
    this.reindex((s) => s.si * S < x1 + m && (s.si + 1) * S > x0 - m && s.sk * S < z1 + m && (s.sk + 1) * S > z0 - m);
    this.revision++;
    this.onChange(x0, z0, x1, z1);
  }

  /** The live pieces of a square's pass for the renderer, building it (not indexed) if needed, with their ids. */
  liveSquare(si: number, sk: number, pass: Pass): { data: Float32Array; ids: Float64Array } {
    const s = this.squares.get(squareOf(this.world, si, sk)) ?? this.build(si, sk, false);
    const a = pass === BIG ? s.big : s.small, base = s.sq * ID_SPAN + (pass === SMALL ? SMALL_BASE : 0), keep: number[] = [];
    for (let i = 0; i < a.length / STRIDE; i++) if (!this.state.moved.has(base + i) && this.live(base + i)) keep.push(i);
    const data = new Float32Array(keep.length * STRIDE), ids = new Float64Array(keep.length);
    keep.forEach((i, j) => {
      data.set(a.subarray(i * STRIDE, (i + 1) * STRIDE), j * STRIDE);
      ids[j] = base + i;
    });
    return { data, ids };
  }

  movedIds(): IterableIterator<number> {
    return this.movedData.keys();
  }

  wreckIds(): number[] {
    return Array.from({ length: this.wrecks.length / STRIDE }, (_, k) => WRECK_BASE + k);
  }

  /** Adds laser damage to a group; returns its damage now (not saved: design, 5). */
  addDamage(groupId: number, amount: number): number {
    const d = (this.damage.get(groupId) ?? 0) + amount;
    this.damage.set(groupId, d);
    return d;
  }

  private build(si: number, sk: number, index: boolean): Square {
    const sq = squareOf(this.world, si, sk);
    let s = this.squares.get(sq);
    if (!s) {
      s = { sq, si, sk, big: scatterSquare(this.world, si, sk, BIG), small: scatterSquare(this.world, si, sk, SMALL), used: this.stamp, indexed: false };
      this.squares.set(sq, s);
    }
    s.used = this.stamp;
    if (index && !s.indexed) this.indexSquare(s);
    return s;
  }

  private indexSquare(s: Square): void {
    s.indexed = true;
    const base = s.sq * ID_SPAN;
    for (let i = 0; i < s.big.length / STRIDE; i++) if (!this.state.moved.has(base + i) && this.live(base + i)) this.insert(base + i);
    for (let i = 0; i < s.small.length / STRIDE; i++) {
      const id = base + SMALL_BASE + i;
      if (!this.state.moved.has(id) && this.live(id)) this.insert(id);
    }
  }

  private unindexSquare(s: Square): void {
    if (!s.indexed) return;
    const base = s.sq * ID_SPAN;
    for (let i = 0; i < s.big.length / STRIDE; i++) if (!this.state.moved.has(base + i)) this.remove(base + i);
    for (let i = 0; i < s.small.length / STRIDE; i++) if (!this.state.moved.has(base + SMALL_BASE + i)) this.remove(base + SMALL_BASE + i);
    s.indexed = false;
  }

  private drop(s: Square): void {
    this.unindexSquare(s);
    this.squares.delete(s.sq);
  }

  private reindex(which: (s: Square) => boolean): void {
    for (const s of this.squares.values()) if (s.indexed && which(s)) {
      this.unindexSquare(s);
      this.indexSquare(s);
    }
  }

  private loadMoved(): void {
    const n = perSide(this.world);
    for (const [id, m] of this.state.moved) {
      if (id >= WRECK_BASE) continue;
      const sq = Math.floor(id / ID_SPAN);
      this.build(Math.floor(sq / n), sq % n, false);
      if (!this.locate(id) || this.state.gone.has(this.groupOf(id))) continue;
      const own = this.arr.slice(this.off, this.off + STRIDE), y = this.world.height(m.x, m.z);
      own[CY] = y + (own[CY] - own[Y]);
      own[X] = m.x;
      own[Y] = y;
      own[Z] = m.z;
      this.movedData.set(id, own);
      this.insert(id);
    }
  }

  private forEachMember(g: number, f: (id: number) => void): void {
    if (g >= WRECK_BASE || this.movedData.has(g) || !this.locate(g)) {
      f(g);
      return;
    }
    const a = this.arr, n = g % ID_SPAN, base = g - n + (n >= SMALL_BASE ? SMALL_BASE : 0), lead = n - (n >= SMALL_BASE ? SMALL_BASE : 0);
    for (let i = 0; i < a.length / STRIDE; i++) if (a[i * STRIDE + GROUP] === lead) f(base + i);
  }

  /** Each index cell a piece's footprint touches. */
  private cells(id: number, f: (key: number) => void): void {
    if (!this.locate(id)) return;
    const a = this.arr, o = this.off, r = reachOf(a, o), c = G.index;
    for (let i = Math.floor((a[o + X] - r) / c); i <= Math.floor((a[o + X] + r) / c); i++)
      for (let k = Math.floor((a[o + Z] - r) / c); k <= Math.floor((a[o + Z] + r) / c); k++) f(cellKey(i, k));
  }

  private insert(id: number): void {
    this.cells(id, (key) => {
      const l = this.index.get(key);
      if (!l) this.index.set(key, [id]);
      else if (!l.includes(id)) l.push(id);
    });
  }

  private remove(id: number): void {
    this.cells(id, (key) => {
      const l = this.index.get(key), i = l ? l.indexOf(id) : -1;
      if (i < 0) return;
      l!.splice(i, 1);
      if (!l!.length) this.index.delete(key);
    });
  }

  private changed(parts: Float32Array): void {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let o = 0; o < parts.length; o += STRIDE) {
      const r = reachOf(parts, o);
      x0 = Math.min(x0, parts[o + X] - r);
      x1 = Math.max(x1, parts[o + X] + r);
      z0 = Math.min(z0, parts[o + Z] - r);
      z1 = Math.max(z1, parts[o + Z] + r);
    }
    this.revision++;
    if (x0 <= x1) this.onChange(x0, z0, x1, z1);
  }
}
```

A piece moved away from its square is known by `state.moved`: the square's indexing, unindexing and `liveSquare`
pass over it, so a state taken by `useState` hides the originals before `loadMoved` puts the pieces at their new
places. `move` sets `state.moved` after taking the piece out of the index at its old place.

- [ ] **Step 5: The player record**

In `src/game/save.ts`:
- import `DecorState`;
- add `decor?: DecorState;` to `PlayerRecord` with the comment `/** The planet's decor changes (surface decor design, 11); missing in records written before them. */`;
- in `encodePlayer` add `...(r.decor ? { decor: r.decor.toJSON() } : {}),`;
- in `decodePlayer` add `...(o.decor !== undefined ? { decor: DecorState.fromJSON(o.decor) } : {}),` beside `base`.

- [ ] **Step 6: Run the tests and the type check**

Run: `npx vitest run tests/decor/state.test.ts tests/decor/field.test.ts tests/game/save.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/decor/state.ts src/decor/field.ts src/game/save.ts tests/decor/state.test.ts tests/decor/field.test.ts tests/game/save.test.ts
git commit -m "feat(decor): the decor field and its saved changes"
```

---

### Task 5: Drawing the decor from the field

**Files:**
- Create: `src/render/decorView.ts`
- Modify: `src/scene/planetScene.ts`, `src/render/rocks.ts`, `src/viewer/carvable.ts`
- Test: `tests/render/decorView.test.ts`, `tests/render/rocks.test.ts`, `tests/viewer/carvable.test.ts`

**Interfaces:**
- Consumes: `DecorField`, `OPEN_GROUND`, `BIG`, `SMALL` (Task 4); `createRockKit`, `rockGeometries` (`render/rocks.ts`).
- Produces:

```ts
// src/render/decorView.ts
export interface DecorKit { rock: RockKit; geos: Record<string, THREE.BufferGeometry>; materials: { stone: THREE.MeshStandardMaterial; ice: THREE.MeshStandardMaterial; metal: THREE.MeshStandardMaterial; crystal: THREE.MeshStandardMaterial }; dispose(): void }
export interface DecorMesh { mesh: THREE.InstancedMesh; ids: Float64Array }
export function createDecorKit(seed: number, typeId: PlanetTypeId, world: WorldUniforms): DecorKit;
export function geometryKey(a: ArrayLike<number>, o: number): string;
export function pieceMatrix(a: ArrayLike<number>, o: number, q: [number, number, number, number] | null, out: THREE.Matrix4): THREE.Matrix4;
export function buildDecorMeshes(data: Float32Array, ids: Float64Array, kit: DecorKit, minSize: number): DecorMesh[];
export function hideInstance(meshes: readonly DecorMesh[], id: number): boolean;
export class VentPuffs { constructor(scene: THREE.Scene); update(dt: number, vents: readonly { x: number; y: number; z: number }[], eye: THREE.Vector3): void; dispose(): void }
// src/scene/planetScene.ts
class PlanetScene {
  decor: DecorField | null;
  setDecorState(s: DecorState): void;
  setDecorCovers(f: (x: number, z: number) => boolean): void;
  decorGroundChanged(x0: number, z0: number, x1: number, z1: number): void;
  setDecorVents(f: () => readonly { x: number; y: number; z: number }[]): void;
}
```

- [ ] **Step 1: Write the failing tests**

`tests/render/decorView.test.ts`:

```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { KIND } from '../../src/decor/kinds';
import { STRIDE } from '../../src/decor/shape';
import { buildDecorMeshes, createDecorKit, geometryKey, hideInstance, pieceMatrix } from '../../src/render/decorView';
import { WORLD_LOOKS } from '../../src/render/presets';
import { createWorldUniforms } from '../../src/render/terrainMaterial';

/** x, y, z, r, h, lift, yaw, tilt, shade, kind, shape, group, size, cy. */
const rows = (...p: number[][]) => Float32Array.from(p.flat());
const rock = (x: number, size: number, shape = 0) => [x, 0, 0, size * 0.4, size * 0.3, 0, 0.5, 0.5, 1, KIND.rock, shape, 0, size, 0.1];
const column = (x: number) => [x, 0, 0, 0.4, 3, 0, 0, 0.5, 1, KIND.basalt, 0, 0, 3, 0];

describe('decor drawing (surface decor design, 12)', () => {
  const kit = createDecorKit(1, 'giant', createWorldUniforms(WORLD_LOOKS.giant));

  it('draws rocks with the old rock shapes, detail 0 under 1 m', () => {
    const a = rows(rock(0, 2, 1), rock(1, 0.5, 1));
    expect(geometryKey(a, 0)).toBe('rock:1:1');
    expect(geometryKey(a, STRIDE)).toBe('rock:1:0');
    expect(geometryKey(rows(column(0)), 0)).toBe('basalt');
  });

  it('places a rock at its drawn middle scaled by half its size, and a column on its foot scaled to its shape', () => {
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    pieceMatrix(rows(rock(3, 2)), 0, null, m).decompose(p, q, s);
    expect([p.x, p.y, p.z]).toEqual([3, expect.closeTo(0.1, 5), 0]);
    expect(s.x).toBeCloseTo(1, 6);
    pieceMatrix(rows(column(5)), 0, null, m).decompose(p, q, s);
    expect([s.x, s.y, s.z].map((v) => Number(v.toFixed(5)))).toEqual([0.4, 3, 0.4]);
  });

  it('builds one instanced mesh per shape, skipping pieces under the ring\'s smallest size', () => {
    const a = rows(rock(0, 2, 1), rock(1, 2, 1), rock(2, 0.5, 1), column(3));
    const ids = Float64Array.from([10, 11, 12, 13]);
    expect(buildDecorMeshes(a, ids, kit, 0).map((d) => d.mesh.count).sort()).toEqual([1, 1, 2]);
    expect(buildDecorMeshes(a, ids, kit, 1).map((d) => d.mesh.count).sort()).toEqual([1, 2]);
  });

  it('hides a broken piece in place by zeroing its instance', () => {
    const meshes = buildDecorMeshes(rows(rock(0, 2, 1), rock(1, 2, 1)), Float64Array.from([10, 11]), kit, 0);
    expect(hideInstance(meshes, 11)).toBe(true);
    const m = new THREE.Matrix4();
    meshes[0].mesh.getMatrixAt(1, m);
    expect(m.elements.every((v) => v === 0)).toBe(true);
    expect(hideInstance(meshes, 99)).toBe(false);
  });

  it('reads the light grid in every material', () => {
    for (const m of Object.values(kit.materials)) expect(m.userData.lit).toBe(true);
  });
});
```

In `tests/render/rocks.test.ts`, delete the tests that call `scatterRocks` or `buildRockMeshes` (named removed
expectations; the decor tests of Tasks 3 and 5 hold the same rules):
- in `describe` of the scatter: 'scatters the same rocks for the same seed and chunk', 'places plains rocks of 1 m
  and more within 20% of the table', 'draws fewer small rocks with a larger minimum size but keeps the 1 m count',
  'keeps rocks inside the chunk, sunk into the ground, and within the size cap', 'buries each rock 15 to 45% of its
  nominal height H = d / 2', 'gives every rock a shade in 0.75 to 1.25 and an integer shape from 0 to 3';
- 'uses the detail-0 shapes for rocks under 1 m';
- 'scatter the same rocks whether or not far landforms are passed in, and more of them near a fresh rim', and 'reach
  a chunk from a crater centred outside it, within 3 radii';
- in 'builds eight rock shapes and instanced meshes for them from one kit', keep the eight shapes' checks and drop the
  `buildRockMeshes` lines.

Drop the now unused imports. The rim, chaos, density and kit tests stay.

In `tests/viewer/carvable.test.ts`, delete the `keepRocks` tests (named removed expectations; `DecorField` holds the
rule through `DecorGround.holds` and `covered`, tested in Task 4).

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/render/decorView.test.ts`
Expected: FAIL. There is no `src/render/decorView.ts`.

- [ ] **Step 3: `src/render/decorView.ts`**

```ts
import * as THREE from 'three';
import type { PlanetTypeId } from '../data/planetTypes';
import { TUNING as T } from '../data/tuning';
import { KIND, KINDS } from '../decor/kinds';
import { BOX_W, CY, H, KIND_AT, LIFT, R, SHADE, SHAPE, SIZE, STRIDE, TILT, X, Y, YAW, Z } from '../decor/shape';
import { srgbToLinear } from './colour';
import { injectLight, LIGHT_KEY } from './lightShader';
import { WORLD_LOOKS } from './presets';
import { createRockKit, type RockKit } from './rocks';
import { curveVertex, type WorldUniforms } from './terrainMaterial';

type Look = 'stone' | 'ice' | 'metal' | 'crystal';
const LOOK_OF: Record<number, Look> = {
  [KIND.meteorite]: 'metal', [KIND.wreck]: 'metal', [KIND.iceBoulder]: 'ice', [KIND.iceSpike]: 'ice', [KIND.stainedIce]: 'ice',
  [KIND.glass]: 'crystal',
};

export interface DecorKit {
  rock: RockKit;
  /** Unit shapes of the other kinds: foot at y 0, radius 1, height 1 (a box: half length 1). */
  geos: Record<string, THREE.BufferGeometry>;
  materials: Record<Look, THREE.MeshStandardMaterial>;
  dispose(): void;
}

/** A drawn mesh and the piece id of each of its instances. */
export interface DecorMesh { mesh: THREE.InstancedMesh; ids: Float64Array }

/** A material that reads the light grid and gets the horizon drop, as the rocks' does. */
function litMaterial(world: WorldUniforms, key: string, o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ flatShading: true, ...o });
  m.userData.lit = true;
  m.onBeforeCompile = (shader) => {
    injectLight(shader, world);
    Object.assign(shader.uniforms, { uCurve: world.uCurve, uEye: world.uEye });
    shader.vertexShader = curveVertex(shader.vertexShader);
  };
  m.customProgramCacheKey = () => `decor-${key}${LIGHT_KEY}`;
  return m;
}

/** Shifts a geometry so its foot sits at y 0. */
const onFoot = (g: THREE.BufferGeometry, h = 1): THREE.BufferGeometry => g.translate(0, h / 2, 0);

export function createDecorKit(seed: number, typeId: PlanetTypeId, world: WorldUniforms): DecorKit {
  const rock = createRockKit(seed, WORLD_LOOKS[typeId].rocks, world);
  const half = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const geos: Record<string, THREE.BufferGeometry> = {
    iceSpike: onFoot(new THREE.ConeGeometry(1, 1, 6)),
    geode: new THREE.SphereGeometry(1, 10, 6, 0, Math.PI, 0, Math.PI / 2),
    pillar: onFoot(new THREE.CylinderGeometry(0.8, 1, 1, 10)),
    basalt: onFoot(new THREE.CylinderGeometry(1, 1, 1, 6)),
    vent: onFoot(new THREE.CylinderGeometry(0.3, 1, 1, 14)),
    wreck: onFoot(new THREE.BoxGeometry(2, 1, 2 * BOX_W)),
    concretion: half,
  };
  const materials: Record<Look, THREE.MeshStandardMaterial> = {
    stone: litMaterial(world, 'stone', { roughness: 0.95, metalness: 0 }),
    ice: litMaterial(world, 'ice', { roughness: 0.35, metalness: 0 }),
    metal: litMaterial(world, 'metal', { roughness: 0.5, metalness: 0.6 }),
    crystal: litMaterial(world, 'crystal', { roughness: 0.2, metalness: 0.1 }),
  };
  return {
    rock, geos, materials,
    dispose() {
      rock.dispose();
      for (const g of Object.values(geos)) g.dispose();
      for (const m of Object.values(materials)) m.dispose();
    },
  };
}

/** Which shape draws a piece: rock looks use the rock shapes (detail 0 under 1 m), the rest their kind's. */
export function geometryKey(a: ArrayLike<number>, o: number): string {
  const k = a[o + KIND_AT];
  if (KINDS[k].rockLook) return `rock:${a[o + SHAPE]}:${a[o + SIZE] < 1 ? 0 : 1}`;
  return Object.keys(KIND).find((name) => KIND[name as keyof typeof KIND] === k)!;
}

const E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
/**
 * A piece's matrix: a rock look at its drawn middle, scaled by half its size and turned by its tilt and yaw (as the
 * old rocks); any other on its foot, scaled to its radius and height, turned by its yaw. `q` overrides the turn (a
 * rolled piece).
 */
export function pieceMatrix(a: ArrayLike<number>, o: number, q: [number, number, number, number] | null, out: THREE.Matrix4): THREE.Matrix4 {
  if (KINDS[a[o + KIND_AT]].rockLook) {
    const t = a[o + TILT] - 0.5;
    Q.setFromEuler(E.set(t * 0.5, a[o + YAW], t * 0.4));
    P.set(a[o + X], a[o + CY], a[o + Z]);
    S.setScalar(a[o + SIZE] / 2);
  } else {
    Q.setFromEuler(E.set(0, a[o + YAW], 0));
    P.set(a[o + X], a[o + Y] + a[o + LIFT], a[o + Z]);
    // Unit shapes: radius 1 (a box: half length 1, half width BOX_W), height 1.
    S.set(a[o + R], a[o + H], a[o + R]);
  }
  if (q) Q.set(q[0], q[1], q[2], q[3]);
  return out.compose(P, Q, S);
}

/** Instanced meshes for the pieces of size `minSize` and up, one per shape, each knowing its pieces' ids. */
export function buildDecorMeshes(data: Float32Array, ids: Float64Array, kit: DecorKit, minSize: number): DecorMesh[] {
  const groups = new Map<string, number[]>();
  for (let i = 0; i < data.length / STRIDE; i++) {
    if (data[i * STRIDE + SIZE] < minSize) continue;
    const key = geometryKey(data, i * STRIDE), g = groups.get(key);
    if (g) g.push(i);
    else groups.set(key, [i]);
  }
  const m4 = new THREE.Matrix4(), c = new THREE.Color(), out: DecorMesh[] = [];
  for (const [key, list] of groups) {
    const rock = key.startsWith('rock:'), [, shape, detail] = key.split(':');
    const geo = rock ? kit.rock.geos[(detail === '0' ? 4 : 0) + Number(shape)] : kit.geos[key];
    const k = data[list[0] * STRIDE + KIND_AT], look = LOOK_OF[k] ?? 'stone';
    const mesh = new THREE.InstancedMesh(geo, kit.materials[look], list.length), own = new Float64Array(list.length);
    list.forEach((i, slot) => {
      const o = i * STRIDE, kind = data[o + KIND_AT];
      mesh.setMatrixAt(slot, pieceMatrix(data, o, null, m4));
      const base = kind === KIND.rock ? kit.rock.base : c.setRGB(...srgbToLinear(KINDS[kind].colour), THREE.LinearSRGBColorSpace);
      mesh.setColorAt(slot, c.copy(base).multiplyScalar(data[o + SHADE]));
      own[slot] = ids[i];
    });
    mesh.castShadow = mesh.receiveShadow = true;
    if (kit.rock.depth) mesh.customDepthMaterial = kit.rock.depth;
    out.push({ mesh, ids: own });
  }
  return out;
}

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
/** Hides a piece where it is drawn: its instance's matrix zeroed. False when none of the meshes draws it. */
export function hideInstance(meshes: readonly DecorMesh[], id: number): boolean {
  for (const d of meshes) {
    const slot = d.ids.indexOf(id);
    if (slot < 0) continue;
    d.mesh.setMatrixAt(slot, ZERO);
    d.mesh.instanceMatrix.needsUpdate = true;
    return true;
  }
  return false;
}

/** Puffs over the nearest vents (and vent taps): a few sprites rising and fading, at most puffMax vents. */
export class VentPuffs {
  private readonly sprites: THREE.Sprite[] = [];
  private readonly material = new THREE.SpriteMaterial({ color: 0xe6ecdc, transparent: true, depthWrite: false, opacity: 0.4 });
  private clock = 0;

  constructor(private readonly scene: THREE.Scene) {
    const V = T.decor.vent;
    for (let i = 0; i < V.puffMax * 3; i++) {
      const s = new THREE.Sprite(this.material.clone());
      s.visible = false;
      this.sprites.push(s);
      scene.add(s);
    }
  }

  update(dt: number, vents: readonly { x: number; y: number; z: number }[], eye: THREE.Vector3): void {
    const V = T.decor.vent;
    this.clock += dt;
    const near = vents.filter((v) => Math.hypot(v.x - eye.x, v.z - eye.z) <= V.puffRange).slice(0, V.puffMax);
    this.sprites.forEach((s, i) => {
      const v = near[Math.floor(i / 3)];
      if (!v) {
        s.visible = false;
        return;
      }
      // Each vent puffs every puff[0] to puff[1] s, from its place; each of its three sprites is a third of a puff on.
      const period = V.puff[0] + ((Math.abs(Math.sin(v.x * 12.9898 + v.z * 78.233)) * 43758.5453) % 1) * (V.puff[1] - V.puff[0]);
      const k = ((this.clock / period + (i % 3) / 3) % 1);
      s.visible = true;
      s.position.set(v.x, v.y + 0.6 + k * 6, v.z);
      s.scale.setScalar(0.8 + k * 3);
      (s.material as THREE.SpriteMaterial).opacity = 0.45 * (1 - k);
    });
  }

  dispose(): void {
    for (const s of this.sprites) {
      this.scene.remove(s);
      (s.material as THREE.Material).dispose();
    }
    this.material.dispose();
  }
}
```

The geode's crystals are left for the controller's look pass: the half shell drawn with the crystal material inside is
enough for this task. Note it in the commit if left out.

- [ ] **Step 4: `PlanetScene` draws from the field**

In `src/scene/planetScene.ts`:

1. **The field.** In `open`, after the planet loads, make the field. Replace `this.rockKit = createRockKit(...)` with
   `this.decorKit = createDecorKit(p.meta.seed, p.meta.typeId, this.world)`.

   ```ts
   const g = p.meta.geology;
   this.decor = new DecorField({
     seed: p.meta.seed, typeId: p.meta.typeId, size: p.heights.size, style: look.rocks, site: rockSite(p, this.sampler),
     height: (x, z) => p.heights.height(x, z), landforms: g.landforms, deposits: g.deposits, palette: g.commodities,
     pads: p.meta.landingAreas,
   });
   this.decor.onChange = (x0, z0, x1, z1) => this.redrawDecor(x0, z0, x1, z1);
   this.puffs = new VentPuffs(this.scene);
   ```

2. **Its ground.** With digging on (`this.dig`), set the field's ground:

   ```ts
   const field = this.dig.field;
   this.decor.setGround({
     // keepRocks' rule (design, 9): half a metre under a dug column's ground must still be solid (NaN keeps it).
     holds: (x, y, z) => !this.isDug(x, z) || !(field.solidity(x, y - 0.5, z) <= 0),
     covered: (x, y, z) => this.placedAt(x, y, z) || this.decorCovers(x, z),
   });
   ```

   `decorCovers` is a field, `(x, z) => false` until `setDecorCovers` sets it.

3. **Chunks.** Rename `Chunk.rocks` to `decor: DecorMesh[]`, drop `rockData`, and add `ring: number` (-1 when
   unbuilt). Replace `updateRocks` with `updateDecor`:
   - **The ring.** A chunk's ring is 0 when its nearest edge is within `rings.near`, 1 within `rings.mid`, 2 within
     `q.rockRange`, and none beyond (freed).
   - **Its smallest piece:** 0 in ring 0, `max(q.rockMin, rings.midMin)` in ring 1, `max(q.rockMin, rings.farMin)`
     in ring 2.
   - **Building.** A chunk whose ring changed is rebuilt, at most one a frame (`rockBudget` is 1 after the first
     call, 12 after `setQuality`).
   - **What it draws.** It joins `decor.liveSquare(si, sk, BIG)` of its 10 × 10 squares (`CHUNK × spacing /
     T.decor.square` a side) into one array and one id list, and builds them with `buildDecorMeshes(data, ids, kit,
     min)`.
   - **Spreading the build.** Keep a cursor per chunk and join at most 25 squares a frame. Build the meshes when the
     last square is in, so one chunk never takes the whole 3 ms.

4. **The near layer.** A `near: DecorMesh[]` set: the small pass of every square within `rings.near` of the camera.
   - It is rebuilt when the camera's square changes, or when `decor.revision` changed and a near square was touched.
   - Join the squares' `liveSquare(si, sk, SMALL)` as for a chunk, at most 25 squares a frame, into a back set, and
     swap the set in when it is whole.
   - With no game (the viewer), call `decor.want(cam.x, cam.z, rings.near)` and `decor.work(T.decor.game.ms)` first,
     so the viewer draws what the game would see.

5. **The moved layer.** A `moved: DecorMesh[]` set for `decor.movedIds()`, rebuilt when `decor.state.revision`
   changed. Each piece is drawn with `pieceMatrix(arr, off, decor.turnOf(id), m4)` after `decor.locate(id)`.

6. **Changes.** `redrawDecor(x0, z0, x1, z1)`:
   - for a break or a move, `hideInstance` the gone ids in the chunks and the near layer overlapping the box;
   - for a ground change, rebuild those chunks (mark their ring -1).
   - `cutRocks` goes: `blocksChanged` calls `this.decor?.groundChanged(min.x - 1, min.z - 1, max.x + 1, max.z + 1)`
     instead, which calls back `redrawDecor`. Tell the two cases apart with a flag set in `decorGroundChanged`.

7. **The see-through view** hides every decor mesh as it hid the rocks: replace `c.rocks` in `setSee` with the
   chunk's, the near layer's and the moved layer's meshes.

8. **The public calls:**

   ```ts
   /** The saved decor changes of this visit (the session's record; the viewer leaves the empty one). */
   setDecorState(s: DecorState): void {
     this.decor?.useState(s);
     for (const c of this.chunks) c.ring = -1;
   }
   /** What hides decor under the base (design, 9): set by the session; base changes call decorGroundChanged. */
   setDecorCovers(f: (x: number, z: number) => boolean): void {
     this.decorCovers = f;
   }
   decorGroundChanged(x0: number, z0: number, x1: number, z1: number): void {
     this.decor?.groundChanged(x0, z0, x1, z1);
   }
   /** Where vent plumes rise: the live vents near the camera and the vent taps (set by the session). */
   setDecorVents(f: () => readonly { x: number; y: number; z: number }[]): void {
     this.decorVents = f;
   }
   ```

   Each frame, after `updateDecor`, call `this.puffs?.update(dt, this.decorVents(), this.camera.position)`. The
   default `decorVents` lists the live vents among the near layer's and ring 0 chunks' pieces (kept when they are
   built).

9. **Freeing.** On close, free every decor mesh, the kit and the puffs, and set `this.decor = null`.

Remove `scatterRocks` and `buildRockMeshes` from `src/render/rocks.ts`, and `keepRocks` from
`src/viewer/carvable.ts`, with their now unused imports.

- [ ] **Step 5: Run the tests and the type check**

Run: `npx vitest run tests/render/decorView.test.ts tests/render/rocks.test.ts tests/viewer/carvable.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/render/decorView.ts src/scene/planetScene.ts src/render/rocks.ts src/viewer/carvable.ts tests/render/decorView.test.ts tests/render/rocks.test.ts tests/viewer/carvable.test.ts
git commit -m "feat(decor): draw the decor from the field in three rings"
```

---

### Task 6: Decor is solid in the game

**Files:**
- Modify: `src/game/session.ts`
- Test: `tests/decor/walk.test.ts`

**Interfaces:**
- Consumes: `DecorField` (Task 4); `PlanetScene.decor`, `setDecorState`, `setDecorCovers`, `decorGroundChanged`
  (Task 5); `Player` (unchanged).
- Produces: nothing new. The session's `stillSolid`, the mule's planner covers and the saved record now include decor.

- [ ] **Step 1: Write the failing tests**

`tests/decor/walk.test.ts`. It checks the walker meets the field's shapes as the design says. It uses only the pure
parts, so it runs without a scene.

```ts
import { describe, expect, it } from 'vitest';
import { KIND } from '../../src/decor/kinds';
import { STRIDE, inPiece } from '../../src/decor/shape';
import { Player, type MoveEnv, type MoveInput, type Solidity } from '../../src/game/player';

/** Flat ground at y 0 and the given pieces. */
const world = (pieces: number[][]): Solidity => {
  const a = Float32Array.from(pieces.flat());
  return (x, y, z) => {
    for (let o = 0; o < a.length; o += STRIDE) if (inPiece(a, o, x, y, z)) return 1;
    return -y;
  };
};
/** x, y, z, r, h, lift, yaw, tilt, shade, kind, shape, group, size, cy. */
const dome = (x: number, r: number, h: number) => [x, 0, 0, r, h, 0, 0, 0.5, 1, KIND.rock, 0, 0, 2 * r, 0];
const column = (x: number, r: number, h: number) => [x, 0, 0, r, h, 0, 0, 0.5, 1, KIND.basalt, 0, 0, 2 * r, 0];
const env: MoveEnv = { gravity: 1.6, wind: { x: 0, z: 0 }, roofed: true };
/** Walks along +x (yaw −π/2 faces +x) for `s` seconds. */
const walk = (p: Player, s: Solidity, seconds: number, jump = false) => {
  const input: MoveInput = { forward: 1, strafe: 0, run: false, jump, yaw: -Math.PI / 2 };
  for (let t = 0; t < seconds; t += 1 / 60) p.step(1 / 60, input, env, s);
};

describe('walking among decor (surface decor design, 4)', () => {
  it('is stopped by a boulder taller than its step', () => {
    const p = new Player(0, 0, 0), s = world([dome(4, 1.5, 1.4)]);
    walk(p, s, 6);
    expect(p.x).toBeLessThan(4 - 1.5 * 0.5);
    expect(p.y).toBeLessThan(0.1);
  });

  it('steps over a pebble lower than its step', () => {
    const p = new Player(0, 0, 0), s = world([dome(3, 0.3, 0.2)]);
    walk(p, s, 6);
    expect(p.x).toBeGreaterThan(5);
  });

  it('stands on a basalt column\'s flat top', () => {
    const p = new Player(0, 0.8, 3), s = world([column(3, 0.5, 0.8)]);
    p.x = 3;
    p.z = 0;
    for (let t = 0; t < 1; t += 1 / 60) p.step(1 / 60, { forward: 0, strafe: 0, run: false, jump: false, yaw: 0 }, env, s);
    expect(p.y).toBeCloseTo(0.8, 1);
    expect(p.onGround).toBe(true);
  });
});
```

- [ ] **Step 2: Run them**

Run: `npx vitest run tests/decor/walk.test.ts`
Expected: PASS. These pin the walker's behaviour against the shapes before the session wires them in. If one fails,
the shapes (Task 2) are wrong for the walker; fix them before going on.

- [ ] **Step 3: The session**

In `src/game/session.ts`:

1. **`stillSolid` includes decor**, after the base's shapes and before the world's blocks:

   ```ts
   private readonly stillSolid: Solidity = (x, y, z) =>
     (this.shape.solid(x, y, z) || this.scene.decor?.solidAt(x, y, z) ? 1 : (this.scene.dig?.solidAt(x, y, z) ?? NaN));
   ```

   `dropSolid` and `worldSolid` stay as they are: drops ignore decor, and machines' legs stand on the ground (design,
   4 and 9). Update `stillSolid`'s doc comment to name decor.

2. **The squares round you and the mule.** At the start of each frame's world step (before the walk):

   ```ts
   const f = this.scene.decor, G = T.decor.game;
   if (f) {
     f.want(this.player.x, this.player.z, G.player);
     f.want(this.mule.x, this.mule.z, G.mule);
     f.work(G.ms);
   }
   ```

3. **The mule's planner sees tall decor as walls.** Make one covers object and pass it to `MuleGround` and
   `setShape`:

   ```ts
   /** The base's shapes and decor over the mule's climb, as walls to its route planner (surface decor design, 10). */
   private readonly muleCovers = {
     covers: (x: number, z: number, m: number) => this.shape.covers(x, z, m) || (this.scene.decor?.tallAt(x, z, m, T.gear.muleStep) ?? false),
   };
   ```

   `new MuleGround(p.heights, s.dig?.blocks ?? null, this.muleCovers)` and `this.muleGround?.setShape(this.muleCovers)`.

4. **A change of decor** tells the mule and whatever rests there, and is saved. When the scene opens:

   ```ts
   const f = this.scene.decor;
   if (f) {
     const base = f.onChange;
     f.onChange = (x0, z0, x1, z1) => {
       base(x0, z0, x1, z1);
       const at: { x: number; z: number }[] = [];
       for (let x = Math.floor(x0); x <= Math.floor(x1); x++) for (let z = Math.floor(z0); z <= Math.floor(z1); z++) at.push({ x, z });
       this.mule.groundChanged(at);
       this.groundItems.groundChanged();
       this.scene.dig?.drops.groundChanged();
       this.dirty = true;
     };
   }
   ```

5. **Hiding decor under the base.** At the visit's start call
   `this.scene.setDecorCovers((x, z) => this.shape.covers(x, z, 0.1))`. Where the base's shapes change (beside
   `this.muleGround?.setShape`), call
   `this.scene.decorGroundChanged(l.x - T.base.range - 20, l.z - T.base.range - 20, l.x + T.base.range + 20, l.z + T.base.range + 20)`
   with `l` the lander's pad point.

6. **Saves.** In the record's restore (beside `groundItems`), whatever the pad:
   `this.scene.setDecorState(r?.decor ?? new DecorState())`. In the record's save add
   `decor: this.scene.decor?.state`.

- [ ] **Step 4: Run the tests and the type check**

Run: `npx vitest run tests/decor/walk.test.ts tests/decor/field.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/game/session.ts tests/decor/walk.test.ts
git commit -m "feat(decor): decor is solid to you, the mule and the camera, and saved"
```

---

### Task 7: Knee-high rocks roll aside

**Files:**
- Create: `src/decor/roll.ts`
- Modify: `src/game/session.ts`
- Test: `tests/decor/roll.test.ts`

**Interfaces:**
- Consumes: `DecorField.near`, `locate`, `move`, `overlaps`, `turnOf` (Task 4).
- Produces:

```ts
// src/decor/roll.ts
export interface RollWorld { solid: Solidity; gravity: number; body: { x: number; y: number; z: number } | null }
export interface Rolling { id: number; vx: number; vz: number; dist: number; time: number; q: [number, number, number, number] }
export function rolls(field: DecorField, id: number): boolean;
export function rollRoom(field: DecorField, w: RollWorld, id: number, x: number, z: number, fromY: number): boolean;
export class Roller {
  readonly list: Rolling[];
  nudge(field: DecorField, w: RollWorld, px: number, py: number, pz: number, dx: number, dz: number, speed: number, dt: number): void;
  step(field: DecorField, w: RollWorld, dt: number, stopped: number[]): void;
}
```

- [ ] **Step 1: Write the failing tests**

`tests/decor/roll.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { DecorField } from '../../src/decor/field';
import { KIND } from '../../src/decor/kinds';
import { Roller, rolls, type RollWorld } from '../../src/decor/roll';
import { BIG, SMALL, type DecorWorld } from '../../src/decor/scatter';
import { H, KIND_AT, R, STRIDE, X, Z } from '../../src/decor/shape';
import { REGOLITH } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';

const RL = T.decor.roll;
const world = (height: (x: number, z: number) => number = () => 0): DecorWorld => ({
  seed: 5, typeId: 'storm', size: 4000, style: WORLD_LOOKS.storm.rocks, site: () => ({ material: REGOLITH, slope: 0, height: 0 }),
  height, landforms: [], deposits: [], palette: [], pads: [],
});
const open = (height: (x: number, z: number) => number = () => 0, wall = Infinity): RollWorld => ({
  solid: (x, y, z) => (x >= wall ? 1 : y - height(x, z) < 0 ? 1 : -1), gravity: 3.8, body: null,
});

/** A field round (1010, 1010) and a rolling rock in it with open ground 5 m round it along +x. */
function rollingRock(w = world()): { f: DecorField; id: number; x: number; z: number; r: number } {
  const f = new DecorField(w);
  f.want(1010, 1010, 0);
  for (const pass of [BIG, SMALL] as const) {
    const { data, ids } = f.liveSquare(50, 50, pass);
    for (let i = 0; i < ids.length; i++) {
      const o = i * STRIDE;
      if (data[o + KIND_AT] !== KIND.rock || !rolls(f, ids[i])) continue;
      const x = data[o + X], z = data[o + Z];
      if ([1, 2, 3, 4, 5].every((d) => !f.overlaps(x + d, z, data[o + R], ids[i]))) return { f, id: ids[i], x, z, r: data[o + R] };
    }
  }
  throw new Error('no rolling rock with room in the square');
}

describe('rolling (surface decor design, 4)', () => {
  it('rolls only rolling kinds from step to knee height', () => {
    const { f, id } = rollingRock();
    f.locate(id);
    expect(f.arr[f.off + H]).toBeGreaterThanOrEqual(T.decor.step);
    expect(f.arr[f.off + H]).toBeLessThanOrEqual(T.decor.knee);
  });

  it('pushes a rock ahead of a walker and lets it roll to a stop on the flat', () => {
    const { f, id, x, z, r } = rollingRock(), w = open(), roll = new Roller(), stopped: number[] = [];
    const px = x - r - T.onFoot.radius - 0.01;
    roll.nudge(f, w, px, 0, z, 1, 0, 1.2, 1 / 60);
    expect(roll.list.map((l) => l.id)).toEqual([id]);
    for (let t = 0; t < RL.time + 1 && roll.list.length; t += 1 / 60) roll.step(f, w, 1 / 60, stopped);
    f.locate(id);
    const moved = f.arr[f.off + X] - x;
    // Pushed 6 cm clear, then from 1.2 m/s slowing at 1.2 m/s²: about 0.66 m on the flat.
    expect(moved).toBeGreaterThan(0.45);
    expect(moved).toBeLessThan(0.85);
    expect(f.state.moved.has(id)).toBe(true);
  });

  it('runs on down a steep slope of a heavy world', () => {
    // Falling 0.6 m a metre along +x: 3.8 × 0.6 × 0.6 = 1.37 m/s² downhill, more than its slowing.
    const slope = (x: number) => -0.6 * (x - 1000);
    const a = rollingRock(world(slope)), w = open(slope), roll = new Roller(), stopped: number[] = [];
    const px = a.x - a.r - T.onFoot.radius - 0.01;
    roll.nudge(a.f, w, px, slope(px), a.z, 1, 0, 1.2, 1 / 60);
    for (let t = 0; t < RL.time + 1 && roll.list.length; t += 1 / 60) roll.step(a.f, w, 1 / 60, stopped);
    a.f.locate(a.id);
    expect(a.f.arr[a.f.off + X] - a.x).toBeGreaterThan(1);
  });

  it('never rolls into something solid: it stops at a wall', () => {
    const { f, id, x, z, r } = rollingRock(), w = open(() => 0, x + r + 0.1), roll = new Roller(), stopped: number[] = [];
    roll.nudge(f, w, x - r - T.onFoot.radius - 0.01, 0, z, 1, 0, 3, 1 / 60);
    for (let t = 0; t < RL.time + 1 && roll.list.length; t += 1 / 60) roll.step(f, w, 1 / 60, stopped);
    f.locate(id);
    expect(f.arr[f.off + X] + r * 0.95).toBeLessThan(x + r + 0.1);
  });

  it('leaves a rock with no room where it was', () => {
    const { f, id, x, z, r } = rollingRock(), w = open(() => 0, x + r * 0.95 + 0.005), roll = new Roller();
    roll.nudge(f, w, x - r - T.onFoot.radius - 0.01, 0, z, 1, 0, 1.2, 1 / 60);
    expect(roll.list).toEqual([]);
    f.locate(id);
    expect(f.arr[f.off + X]).toBe(x);
  });

  it('keeps its turn a unit quaternion', () => {
    const { f, id, x, z, r } = rollingRock(), w = open(), roll = new Roller(), stopped: number[] = [];
    roll.nudge(f, w, x - r - T.onFoot.radius - 0.01, 0, z, 1, 0, 1.2, 1 / 60);
    for (let i = 0; i < 20; i++) roll.step(f, w, 1 / 60, stopped);
    const q = f.turnOf(id);
    expect(Math.hypot(...q)).toBeCloseTo(1, 6);
  });
});
```

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/decor/roll.test.ts`
Expected: FAIL. There is no `src/decor/roll.ts`.

- [ ] **Step 3: `src/decor/roll.ts`**

```ts
import { TUNING as T } from '../data/tuning';
import type { Solidity } from '../game/player';
import type { DecorField } from './field';
import { KINDS } from './kinds';
import { H, KIND_AT, LIFT, R, X, Y, Z } from './shape';

const D = T.decor, RL = D.roll, O = T.onFoot;
const ROUND = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)] as const);

/** What a rolling piece meets (surface decor design, 4). */
export interface RollWorld {
  /** Everything solid but decor: the ground, placed blocks, base pieces, the mule and the arms. NaN counts as solid. */
  solid: Solidity;
  gravity: number;
  /** The walker's feet; null aboard. */
  body: { x: number; y: number; z: number } | null;
}

export interface Rolling { id: number; vx: number; vz: number; dist: number; time: number; q: [number, number, number, number] }

/** Whether a walker rolls a piece aside: a rolling kind on the ground, from step to knee height. */
export function rolls(field: DecorField, id: number): boolean {
  if (!field.locate(id)) return false;
  const a = field.arr, o = field.off;
  return KINDS[a[o + KIND_AT]].rolls && a[o + LIFT] === 0 && a[o + H] >= D.step && a[o + H] <= D.knee;
}

/**
 * Whether a piece fits with its middle at (x, z), coming from ground height fromY: the ground there rises no more than
 * rise × its radius, has ground under it, and nothing solid, no other decor and not the walker touch its footprint.
 */
export function rollRoom(field: DecorField, w: RollWorld, id: number, x: number, z: number, fromY: number): boolean {
  if (!field.locate(id)) return false;
  const r = field.arr[field.off + R], h = field.arr[field.off + H], y = field.world.height(x, z);
  if (y - fromY > RL.rise * r) return false;
  if (w.solid(x, y - 0.3, z) <= 0) return false;
  for (const [c, s] of ROUND) {
    // Over the ground at each point of its rim, so a slope it lies on is not a wall.
    const px = x + c * r * 0.95, pz = z + s * r * 0.95, gy = field.world.height(px, pz);
    if (!(w.solid(px, gy + 0.1, pz) <= 0) || !(w.solid(px, gy + h * 0.6, pz) <= 0)) return false;
  }
  if (field.overlaps(x, z, r, id)) return false;
  const b = w.body;
  return !(b && b.y < y + h && b.y + O.height > y && Math.hypot(b.x - x, b.z - z) < r + O.radius);
}

/** q turned about the unit axis (ax, 0, az) by `angle`, in the world's frame, kept a unit quaternion. */
function turn(q: [number, number, number, number], ax: number, az: number, angle: number): void {
  const s = Math.sin(angle / 2), rw = Math.cos(angle / 2), rx = ax * s, rz = az * s;
  const [x, y, z, w] = q;
  q[0] = rw * x + rx * w - rz * y;
  q[1] = rw * y - rx * z + rz * x;
  q[2] = rw * z + rx * y + rz * w;
  q[3] = rw * w - rx * x - rz * z;
  const n = Math.hypot(q[0], q[1], q[2], q[3]);
  for (let i = 0; i < 4; i++) q[i] /= n;
}

export class Roller {
  readonly list: Rolling[] = [];
  private readonly ids: number[] = [];
  private readonly noBody: RollWorld = { solid: () => -1, gravity: 0, body: null };

  /**
   * A walker with feet at (px, py, pz) going along the unit (dx, dz) at `speed` pushes each rolling piece ahead of it
   * that it would touch this step: clear of its body by the skin, then rolling on at its speed. A piece with no room
   * stays (it is then solid as any rock). At most RL.max roll at once.
   */
  nudge(field: DecorField, w: RollWorld, px: number, py: number, pz: number, dx: number, dz: number, speed: number, dt: number): void {
    const reach = O.radius + D.knee + speed * dt + RL.skin;
    for (const id of field.near(px, pz, reach, this.ids)) {
      if (this.list.length >= RL.max) return;
      if (this.list.some((l) => l.id === id) || !rolls(field, id)) continue;
      const a = field.arr, o = field.off, ox = a[o + X] - px, oz = a[o + Z] - pz, d = Math.hypot(ox, oz);
      if (d < 1e-6 || (ox * dx + oz * dz) / d < 0.3 || a[o + Y] + a[o + H] <= py + 0.1) continue;
      const want = speed * dt + RL.skin - (d - a[o + R] - O.radius);
      if (want <= 0) continue;
      // The push moves it away from the walker, so the walker is left out of its room check.
      this.noBody.solid = w.solid;
      this.noBody.gravity = w.gravity;
      const q = field.turnOf(id);
      if (this.slide(field, this.noBody, id, dx * want, dz * want, q) <= 0) continue;
      this.list.push({ id, vx: dx * speed, vz: dz * speed, dist: 0, time: 0, q });
    }
  }

  /** Rolls each rolling piece on by dt; those that stop are listed in `stopped` and leave the list. */
  step(field: DecorField, w: RollWorld, dt: number, stopped: number[]): void {
    stopped.length = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const l = this.list[i];
      if (!field.locate(l.id)) {
        this.list.splice(i, 1);
        continue;
      }
      const x = field.arr[field.off + X], z = field.arr[field.off + Z], hw = field.world;
      // Downhill pull along the ground's gradient, then rolling resistance against its way.
      l.vx -= w.gravity * RL.downhill * (hw.height(x + 0.5, z) - hw.height(x - 0.5, z)) * dt;
      l.vz -= w.gravity * RL.downhill * (hw.height(x, z + 0.5) - hw.height(x, z - 0.5)) * dt;
      const v = Math.hypot(l.vx, l.vz), slowed = Math.max(0, v - RL.slow * dt);
      if (v > 0) {
        l.vx *= slowed / v;
        l.vz *= slowed / v;
      }
      l.time += dt;
      const want = slowed * dt;
      const got = want > 0 ? this.slide(field, w, l.id, l.vx * dt, l.vz * dt, l.q) : 0;
      l.dist += got;
      if (slowed < RL.stop || got < want * 0.999 || l.dist >= RL.far || l.time >= RL.time) {
        stopped.push(l.id);
        this.list.splice(i, 1);
      }
    }
  }

  /** Moves a piece by (mx, mz) in RL.step steps while each has room, tumbling it; returns the distance moved. */
  private slide(field: DecorField, w: RollWorld, id: number, mx: number, mz: number, q: [number, number, number, number]): number {
    if (!field.locate(id)) return 0;
    const len = Math.hypot(mx, mz), n = Math.max(1, Math.ceil(len / RL.step)), r = field.arr[field.off + R];
    let x = field.arr[field.off + X], z = field.arr[field.off + Z], moved = 0;
    for (let k = 0; k < n; k++) {
      const nx = x + mx / n, nz = z + mz / n, fromY = field.world.height(x, z);
      if (!rollRoom(field, w, id, nx, nz, fromY)) break;
      x = nx;
      z = nz;
      moved += len / n;
    }
    if (moved <= 0) return 0;
    turn(q, mz / len, -mx / len, moved / r);
    field.move(id, x, z, q);
    return moved;
  }
}
```

- [ ] **Step 4: The session**

In `src/game/session.ts`:

```ts
/** Knee-high rocks rolling (surface decor design, 4). */
private readonly roller = new Roller();
private readonly rollStopped: number[] = [];
/** What a rolling piece meets: the world without decor, with the moving shapes. */
private readonly rollWorld: RollWorld = {
  solid: withMoving((x, y, z) => (this.shape.solid(x, y, z) ? 1 : (this.scene.dig?.solidAt(x, y, z) ?? NaN)), this.moving),
  gravity: 1, body: null,
};
```

In `walk`, before the player steps: when the walker is on the ground and the keys move it, nudge.

```ts
const f = this.scene.decor;
if (f && pl.onGround) {
  const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
  const wx = fx * input.forward + rx * input.strafe, wz = fz * input.forward + rz * input.strafe, len = Math.hypot(wx, wz);
  if (len > 1e-6) {
    const speed = (input.run && !load.over ? O.run : O.walk) * this.walkKit.speed * load.move;
    this.rollWorld.gravity = type.gravity;
    this.roller.nudge(f, this.rollWorld, pl.x, pl.y, pl.z, wx / len, wz / len, speed, dt);
  }
}
```

After the player steps, every frame (aboard too):

```ts
if (f && this.roller.list.length) {
  this.rollWorld.body = this.aboard ? null : this.player;
  this.roller.step(f, this.rollWorld, dt, this.rollStopped);
}
```

The field's `onChange` (Task 6) already tells the mule and marks the save dirty as pieces move.

- [ ] **Step 5: Run the tests and the type check**

Run: `npx vitest run tests/decor/roll.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/decor/roll.ts src/game/session.ts tests/decor/roll.test.ts
git commit -m "feat(decor): knee-high rocks roll aside and stay where they stop"
```

---

### Task 8: Breaking decor with the laser, and reading it on the visor

**Files:**
- Create: `src/decor/yield.ts`, `src/decor/hint.ts`
- Modify: `src/scene/planetScene.ts`, `src/scene/laserBeam.ts`, `src/game/session.ts`
- Test: `tests/decor/yield.test.ts`, `tests/decor/hint.test.ts`

**Interfaces:**
- Consumes: `DecorField.aim`, `members`, `breakGroup`, `addDamage`, `groupOf` (Task 4); `KINDS`, `oreOf`,
  `materialOf` (Task 1).
- Produces:

```ts
// src/decor/yield.ts
export interface Yield { blocks: { material: number; n: number }[]; ore: { slot: number; tonnes: number } | null }
export function groupYield(members: Float32Array, typeId: PlanetTypeId, palette: readonly string[]): Yield;
export function groupHealth(members: Float32Array, typeId: PlanetTypeId): number;
export function tierRefusal(kind: number, tier: number): string | null;
export function yieldPickups(y: Yield, members: Float32Array, typeId: PlanetTypeId): Pickup[];
export function lumpSpots(members: Float32Array, n: number): Vec3[];
export const CRUMBLED: string;
// src/decor/hint.ts
export interface HintCtx { typeId: PlanetTypeId; deposits: readonly Deposit[]; palette: readonly string[]; survey: boolean; searched: boolean }
export function decorHint(kind: number, h: number, x: number, z: number, c: HintCtx): string;
// src/scene/planetScene.ts
class PlanetScene { decorAimed(): DecorHit | null; onDecorBroken: (members: Float32Array) => void; onDecorRefused: (why: string) => void }
// src/scene/laserBeam.ts
class LaserBeam { showTo(start: Vec3, end: Vec3, dt: number, gravity: number, colour: THREE.Color): void }
```

- [ ] **Step 1: Write the failing tests**

`tests/decor/yield.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { KIND } from '../../src/decor/kinds';
import { STRIDE } from '../../src/decor/shape';
import { CRUMBLED, groupHealth, groupYield, lumpSpots, tierRefusal, yieldPickups } from '../../src/decor/yield';
import { BASALT, IRON_NICKEL, LIMESTONE, SANDSTONE } from '../../src/geology/materials';
import { health } from '../../src/voxel/damage';

/** x, y, z, r, h, lift, yaw, tilt, shade, kind, shape, group, size, cy. */
const p = (kind: number, r: number, h: number, lift = 0) => [10, 0, 10, r, h, lift, 0, 0.5, 1, kind, 0, 0, 2 * r, 0];
const g = (...ps: number[][]) => Float32Array.from(ps.flat());

describe('breaking decor (surface decor design, 5)', () => {
  it('gives its volume in blocks of its material, rounded, at most maxBlocks', () => {
    // A dome of r 1.2, h 1: 3.02 m³.
    expect(groupYield(g(p(KIND.rock, 1.2, 1)), 'giant', []).blocks).toEqual([{ material: BASALT, n: 3 }]);
    expect(groupYield(g(p(KIND.rock, 3, 3)), 'giant', []).blocks).toEqual([{ material: BASALT, n: T.decor.maxBlocks }]);
  });

  it('gives a meteorite iron-nickel and one nickel lump where the palette holds nickel', () => {
    const y = groupYield(g(p(KIND.meteorite, 1, 1)), 'moon', ['iron', 'nickel']);
    expect(y.blocks).toEqual([{ material: IRON_NICKEL, n: 2 }]);
    expect(y.ore).toEqual({ slot: 2, tonnes: expect.closeTo((2 / 3) * Math.PI * 0.6, 6) });
  });

  it('breaks a wind pillar as one: sandstone from its stem, limestone from its cap', () => {
    // A stem of r 0.8 and h 4 is 8.04 m³: its 8 blocks reach maxBlocks, so the cap adds none.
    expect(groupYield(g(p(KIND.pillar, 0.8, 4), p(KIND.pillarCap, 1.1, 0.6, 3.8)), 'storm', []).blocks)
      .toEqual([{ material: SANDSTONE, n: 8 }]);
    // A smaller stem leaves room for limestone from the cap.
    expect(groupYield(g(p(KIND.pillar, 0.5, 3), p(KIND.pillarCap, 1.1, 0.8, 2.8)), 'storm', []).blocks)
      .toEqual([{ material: SANDSTONE, n: 2 }, { material: LIMESTONE, n: 2 }]);
  });

  it('crumbles a small rock to nothing', () => {
    const y = groupYield(g(p(KIND.rock, 0.2, 0.2)), 'moon', []);
    expect(y).toEqual({ blocks: [], ore: null });
    expect(yieldPickups(y, g(p(KIND.rock, 0.2, 0.2)), 'moon')).toEqual([]);
    expect(CRUMBLED).toBe('Too small to keep: it crumbled');
  });

  it('makes no ore lump under smallOre', () => {
    expect(groupYield(g(p(KIND.concretion, 0.1, 0.07)), 'storm', ['stormpearl']).ore).toBeNull();
    expect(groupYield(g(p(KIND.concretion, 0.3, 0.21)), 'storm', ['stormpearl']).ore?.slot).toBe(1);
  });

  it('takes as long as digging its blocks: their count times a block\'s health', () => {
    expect(groupHealth(g(p(KIND.rock, 1.2, 1)), 'giant')).toBeCloseTo(3 * health(3, false), 6);
    expect(groupHealth(g(p(KIND.rock, 0.2, 0.2)), 'giant')).toBeCloseTo(0.5 * health(3, false), 6);
  });

  it('gates meteorites and geodes at Laser 2, and never breaks a vent', () => {
    expect(tierRefusal(KIND.meteorite, 1)).toBe('Too hard for Laser 1: it takes Laser 2 or better');
    expect(tierRefusal(KIND.meteorite, 2)).toBeNull();
    expect(tierRefusal(KIND.rock, 1)).toBeNull();
    expect(tierRefusal(KIND.vent, 3)).toBe('A gas vent: tap it with a vent tap');
  });

  it('lays its lumps round where it stood, outside its footprint', () => {
    const m = g(p(KIND.rock, 1.2, 1)), spots = lumpSpots(m, 4);
    expect(spots).toHaveLength(4);
    for (const s of spots) expect(Math.hypot(s.x - 10, s.z - 10)).toBeGreaterThan(1.2);
  });
});
```

`tests/decor/hint.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { decorHint, type HintCtx } from '../../src/decor/hint';
import { KIND } from '../../src/decor/kinds';
import type { Deposit } from '../../src/geology/systems/types';

const dep = (o: Partial<Deposit>): Deposit => ({ kind: 'nicu', id: 0, x: 0, z: 0, reach: 300, host: -1, y: 0, size: 10, seed: 1, ores: [], slots: [], data: [], ...o });
const ctx = (o: Partial<HintCtx> = {}): HintCtx => ({ typeId: 'moon', deposits: [], palette: [], survey: false, searched: false, ...o });

describe('reading decor (surface decor design, 6)', () => {
  it('says a meteorite means metal nearby, and the survey helmet says where', () => {
    const near = [dep({ x: 1240, z: 1000, ores: ['nickel', 'copper'] })];
    expect(decorHint(KIND.meteorite, 0.8, 1000, 1000, ctx({ deposits: near }))).toBe('Meteorite: iron-nickel. Metal nearby: Nickel');
    expect(decorHint(KIND.meteorite, 0.8, 1000, 1000, ctx({ deposits: near, survey: true })))
      .toBe('Meteorite: iron-nickel. Metal nearby: Nickel, about 240 m to the east');
    expect(decorHint(KIND.meteorite, 0.8, 1000, 1000, ctx())).toBe('Meteorite: iron-nickel. No metal ore within 600 m: it fell alone');
  });

  it('says what a vent\'s gas comes from', () => {
    expect(decorHint(KIND.vent, 0.6, 0, 0, ctx({ typeId: 'ice', deposits: [dep({ kind: 'cryoDikes', reach: 0 })] })))
      .toBe('Gas vent: water vapour and ammonia from a cryovolcanic dike below. A vent tap collects its water');
    expect(decorHint(KIND.vent, 0.6, 0, 0, ctx({ typeId: 'giant' })))
      .toBe('Gas vent: steam and sulfur gases from hot rock below. A vent tap collects its water');
  });

  it('says whether a wreck was searched', () => {
    expect(decorHint(KIND.wreck, 1.1, 0, 0, ctx())).toBe('Old probe: crashed long ago. E to search it');
    expect(decorHint(KIND.wreck, 1.1, 0, 0, ctx({ searched: true }))).toBe('Old probe: searched. Break it for probe alloy');
  });

  it('names a rock by its size and its world\'s rock', () => {
    expect(decorHint(KIND.rock, 1.5, 0, 0, ctx())).toBe('Boulder: impact breccia, broken from the ground here');
    expect(decorHint(KIND.rock, 0.3, 0, 0, ctx({ typeId: 'giant' }))).toBe('Rock: basalt, broken from the ground here');
  });

  it('has a line for every kind', () => {
    for (let k = 0; k < 14; k++) expect(decorHint(k, 1, 0, 0, ctx()).length).toBeGreaterThan(10);
  });
});
```

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/decor/yield.test.ts tests/decor/hint.test.ts`
Expected: FAIL. There is no `yield.ts` or `hint.ts`.

- [ ] **Step 3: `src/decor/yield.ts`**

```ts
import type { PlanetTypeId } from '../data/planetTypes';
import { TUNING as T } from '../data/tuning';
import { MATERIALS } from '../geology/materials';
import { health } from '../voxel/damage';
import type { Pickup } from '../voxel/drops';
import type { Vec3 } from '../voxel/solidity';
import { KINDS, NONE, WORLD_ROCK, materialOf, oreOf } from './kinds';
import { KIND_AT, STRIDE, X, Y, Z, reachOf, volumeOf } from './shape';

const D = T.decor;
export const CRUMBLED = 'Too small to keep: it crumbled';

/** What a broken group gives (surface decor design, 5). */
export interface Yield { blocks: { material: number; n: number }[]; ore: { slot: number; tonnes: number } | null }

/** Per member its volume rounded in blocks of its material, maxBlocks in all; one ore lump of the group's volume. */
export function groupYield(members: Float32Array, typeId: PlanetTypeId, palette: readonly string[]): Yield {
  const blocks: Yield['blocks'] = [];
  let total = 0, vol = 0;
  for (let o = 0; o < members.length; o += STRIDE) {
    const v = volumeOf(members, o), m = materialOf(members[o + KIND_AT], typeId);
    vol += v;
    const n = m === NONE ? 0 : Math.min(Math.round(v), D.maxBlocks - total);
    if (n <= 0) continue;
    total += n;
    const b = blocks.find((x) => x.material === m);
    if (b) b.n += n;
    else blocks.push({ material: m, n });
  }
  const ore = members.length ? oreOf(members[KIND_AT], palette) : null, tonnes = ore ? vol * ore.perM3 : 0;
  return { blocks, ore: ore && tonnes >= D.smallOre ? { slot: ore.slot, tonnes } : null };
}

/** Its blocks (at least half of one) times the health of a block of its hardest material. */
export function groupHealth(members: Float32Array, typeId: PlanetTypeId): number {
  let hard = 1;
  for (let o = 0; o < members.length; o += STRIDE) {
    const m = materialOf(members[o + KIND_AT], typeId);
    if (m !== NONE) hard = Math.max(hard, MATERIALS[m].hardness);
  }
  const n = groupYield(members, typeId, []).blocks.reduce((s, b) => s + b.n, 0);
  return (n > 0 ? n : 0.5) * health(hard, false);
}

/** Why a laser of `tier` can't break a kind, or null. */
export function tierRefusal(kind: number, tier: number): string | null {
  const k = KINDS[kind];
  if (!k.breaks) return 'A gas vent: tap it with a vent tap';
  return tier < k.minTier ? `Too hard for Laser ${tier}: it takes Laser ${k.minTier} or better` : null;
}

/** The drops of a yield: its blocks, then its ore lump (coloured as the group's rock). */
export function yieldPickups(y: Yield, members: Float32Array, typeId: PlanetTypeId): Pickup[] {
  const out: Pickup[] = [];
  for (const b of y.blocks) for (let i = 0; i < b.n; i++) out.push({ kind: 'block', material: b.material, slot: 0, tonnes: 0 });
  if (y.ore) {
    const m = materialOf(members[KIND_AT], typeId);
    out.push({ kind: 'ore', material: m === NONE ? WORLD_ROCK[typeId] : m, slot: y.ore.slot, tonnes: y.ore.tonnes });
  }
  return out;
}

/** n spots in a ring just outside the group's lead footprint, half a metre over its ground. */
export function lumpSpots(members: Float32Array, n: number): Vec3[] {
  const r = reachOf(members, 0) + 0.4, out: Vec3[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI * 2) / Math.max(1, n);
    out.push({ x: members[X] + Math.cos(a) * r, y: members[Y] + 0.5, z: members[Z] + Math.sin(a) * r });
  }
  return out;
}
```

- [ ] **Step 4: `src/decor/hint.ts`**

```ts
import type { PlanetTypeId } from '../data/planetTypes';
import { RESOURCES } from '../data/resources';
import { TUNING as T } from '../data/tuning';
import { compass } from '../geology/hints';
import { MATERIALS } from '../geology/materials';
import type { Deposit } from '../geology/systems/types';
import { KIND, WORLD_ROCK } from './kinds';

const D = T.decor;
const METALS = ['nickel', 'iron', 'pgm'];
/** What a vent's gas comes from, by the planet's icy deposits, first found wins. */
const VENT_SOURCES: readonly [string, string][] = [
  ['cryoDikes', 'water vapour and ammonia from a cryovolcanic dike below'],
  ['clathrate', 'methane and water vapour from clathrate ice below'],
  ['cleanIce', 'water vapour from buried ice'],
];

export interface HintCtx { typeId: PlanetTypeId; deposits: readonly Deposit[]; palette: readonly string[]; survey: boolean; searched: boolean }

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const name = (id: string) => RESOURCES[id]?.name ?? id;

function meteorite(x: number, z: number, c: HintCtx): string {
  let best: Deposit | null = null, bd = D.hintRange;
  for (const d of c.deposits) {
    if (d.reach <= 0 || !d.ores.some((o) => METALS.includes(o))) continue;
    const dist = Math.hypot(d.x - x, d.z - z);
    if (dist <= bd) [best, bd] = [d, dist];
  }
  const head = 'Meteorite: iron-nickel. ';
  if (best) {
    const ore = name(best.ores.find((o) => METALS.includes(o))!);
    return c.survey ? `${head}Metal nearby: ${ore}, about ${Math.round(bd / 10) * 10} m to the ${compass(best.x - x, best.z - z)}` : `${head}Metal nearby: ${ore}`;
  }
  const wide = c.deposits.find((d) => d.reach === 0 && d.ores.some((o) => METALS.includes(o)));
  if (wide) return `${head}${name(wide.ores.find((o) => METALS.includes(o))!)} lies in a layer under this ground`;
  return `${head}No metal ore within ${D.hintRange} m: it fell alone`;
}

/** The visor's line for an aimed piece (surface decor design, 6). `h` is its height. */
export function decorHint(kind: number, h: number, x: number, z: number, c: HintCtx): string {
  switch (kind) {
    case KIND.rock: return `${h > D.knee ? 'Boulder' : 'Rock'}: ${lower(MATERIALS[WORLD_ROCK[c.typeId]].name)}, broken from the ground here`;
    case KIND.meteorite: return meteorite(x, z, c);
    case KIND.iceBoulder: return c.typeId === 'moon' ? 'Water ice from the cold floor of this crater: melt it in a water extractor' : 'Ice boulder: water ice for the water extractor';
    case KIND.iceSpike: return 'Penitentes: ice cut into blades by sunlight. Clean water ice';
    case KIND.geode: {
      const gem = ['voidcrystal', 'frostopal', 'moonglass'].find((g) => c.palette.includes(g));
      return `Crystal geode: quartz grew in a gas bubble in old lava${gem ? `, with ${lower(name(gem))}` : ''}`;
    }
    case KIND.pillar: case KIND.pillarCap: return 'Wind pillar: soft sandstone under a hard limestone cap, cut by the wind';
    case KIND.basalt: return 'Basalt columns: lava cooled and cracked into columns. Lava reaches the surface here';
    case KIND.vent: {
      const src = VENT_SOURCES.find(([k]) => c.deposits.some((d) => d.kind === k));
      const what = src ? src[1] : c.typeId === 'giant' ? 'steam and sulfur gases from hot rock below' : 'water vapour from buried ice';
      return `Gas vent: ${what}. A vent tap collects its water`;
    }
    case KIND.wreck: return c.searched ? 'Old probe: searched. Break it for probe alloy' : 'Old probe: crashed long ago. E to search it';
    case KIND.glass: return `Impact glass: melt thrown out by a fresh crater${c.palette.includes('moonglass') ? '. Moon glass inside' : ''}`;
    case KIND.concretion: return `Iron concretion: it grew in groundwater in the sandstone. ${c.palette.includes('stormpearl') ? 'Storm pearl' : 'Iron'} inside`;
    case KIND.sulfur: return "Sulfur crust: the vent's gas left it";
    default: return 'Salt-stained ice: brine welled up through the chaos here and froze';
  }
}
```

Check that `RESOURCES.nickel.name` is "Nickel" and `compass(240, 0)` is "east" (it is: +x is east). Check
`MATERIALS[BRECCIA].name` is "Impact breccia", so the rock line reads "impact breccia".

- [ ] **Step 5: The beam to a point**

In `src/scene/laserBeam.ts`, split `show` so its drawing works from an end point:

```ts
  /** Draws the beam this frame from `start` to `end` (a decor hit): as `show`, without finding a block's face. */
  showTo(start: Vec3, end: Vec3, dt: number, gravity: number, colour: THREE.Color): void {
    this.end.x = end.x;
    this.end.y = end.y;
    this.end.z = end.z;
    this.draw(start, dt, gravity, colour);
  }
```

`show` sets `this.end` with `beamEnd(s, block, e)` and calls the same private `draw`. `draw` holds the rest of today's
`show` body.

- [ ] **Step 6: The scene aims at and breaks decor**

In `src/scene/planetScene.ts`:

1. **Fields:**

   ```ts
   private decorHit: DecorHit | null = null;
   private readonly decorOut: DecorHit = { id: -1, dist: 0, x: 0, y: 0, z: 0 };
   /** A broken group's floats (surface decor design, 5); the session drops its lumps. */
   onDecorBroken: (members: Float32Array) => void = () => {};
   /** A laser that can't cut the aimed piece: why. */
   onDecorRefused: (why: string) => void = () => {};
   decorAimed(): DecorHit | null {
     return this.decorHit;
   }
   ```

2. **`updateAim`** also aims at decor, and decor in front of a block wins:

   ```ts
   const cam = this.camera.position, dir = this.aim;
   this.decorHit = on && this.decor
     ? this.decor.aim(cam.x, cam.y, cam.z, dir.x, dir.y, dir.z, Math.min(this.reach(), T.decor.reach + this.reachBonus), this.decorOut)
     : null;
   if (this.decorHit && this.aimedHit && this.aimedHit.dist < this.decorHit.dist) this.decorHit = null;
   if (this.decorHit) {
     this.aimedHit = null;
     this.aimedInfo = null;
   }
   ```

   Run it after `aimNow` sets `this.aim`. When decor is aimed, draw the outline round the piece's box instead of a block:
   `o.position` at its middle, `o.scale` at its reach × 2, height, reach × 2. Hide the face mark.

3. **`stepHand`** damages the aimed piece:

   ```ts
   const d = this.tool === 'laser' && this.firing && this.activeOn && this.powered ? this.decorHit : null;
   if (d && this.decor && this.planet) {
     const f = this.decor;
     f.locate(d.id);
     const why = tierRefusal(f.arr[f.off + KIND_AT], this.tier);
     if (why) {
       this.onDecorRefused(why);
       return;
     }
     const g = f.groupOf(d.id), members = f.members(d.id);
     if (f.addDamage(g, tierDamage(this.tier) * dt) >= groupHealth(members, this.planet.meta.typeId) * (1 - 1e-9)) {
       this.onDecorBroken(f.breakGroup(d.id));
       this.decorHit = null;
     }
     return;
   }
   ```

4. **`stepBeam`** draws to the decor hit when there is one, in the kind's colour:
   `beam.showTo(from, d, dt, gravity, this.decorColour(kind))`. `decorColour` caches a `THREE.Color` per kind, as
   `dropColour` does per material.

- [ ] **Step 7: The session drops the lumps and reads the visor**

In `src/game/session.ts`, when the scene opens:

```ts
this.scene.onDecorBroken = (members) => {
  const p = this.planet!, y = groupYield(members, p.meta.typeId, p.meta.geology.commodities);
  const list = yieldPickups(y, members, p.meta.typeId);
  // A wreck broken before it was searched lets its loot fall out (design, 7).
  if (members[KIND_AT] === KIND.wreck) this.searchWreck(this.wreckIdAt(members[X], members[Z]), true);
  if (!list.length) {
    this.onMessage(CRUMBLED);
    return;
  }
  this.scene.putDrops(list, lumpSpots(members, list.length));
};
this.scene.onDecorRefused = (why) => this.onMessageOnce(why, true);
```

- `putDrops` is the scene's existing wrapper round `dig.drops.put`.
- `onMessageOnce` shows a message at most once a second (add it beside `onMessage` if there is no such throttle).
- `searchWreck` and `wreckIdAt` come in Task 9. Until then, leave the wreck line out and add it in Task 9.

In the visor update (every `T.equip.surveyEvery`), decor first:

```ts
const dh = this.scene.decorAimed(), f = this.scene.decor, p = this.planet;
if (dh && f && p && !this.aboard && f.locate(dh.id)) {
  const a = f.arr, o = f.off;
  this.visor = decorHint(a[o + KIND_AT], a[o + H], a[o + X], a[o + Z], {
    typeId: p.meta.typeId, deposits: p.meta.geology.deposits, palette: p.meta.geology.commodities,
    survey: this.kit.stats().survey > 0, searched: f.state.searched.has(dh.id),
  });
} else {
  // today's block survey line, unchanged
}
```

- [ ] **Step 8: Run the tests and the type check**

Run: `npx vitest run tests/decor/yield.test.ts tests/decor/hint.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add src/decor/yield.ts src/decor/hint.ts src/scene/planetScene.ts src/scene/laserBeam.ts src/game/session.ts tests/decor/yield.test.ts tests/decor/hint.test.ts
git commit -m "feat(decor): break decor with the laser for blocks and ore, and read it on the visor"
```

---

### Task 9: Searching old probes

**Files:**
- Modify: `src/decor/wrecks.ts`, `src/game/loadingPort.ts`, `src/game/session.ts`
- Test: `tests/decor/wrecks.test.ts`, `tests/game/loadingPort.test.ts`

**Interfaces:**
- Consumes: `wreckSites` (Task 3), `DecorField.search`, `wreckIds` (Task 4), `Gear.newPack`, `GroundItems.put`,
  `pileSpots`.
- Produces:

```ts
// src/decor/wrecks.ts
export interface Loot { id: ItemId; count: number; charge?: number }
export function wreckLoot(seed: number, k: number): Loot[];
export function lootText(l: readonly Loot[]): string;
// src/game/loadingPort.ts
export type EAction = /* … */ | 'wreck';
interface EState { /* … */ wreck?: boolean }
```

- [ ] **Step 1: Write the failing tests**

Add to `tests/decor/wrecks.test.ts`:

```ts
import { lootText, wreckLoot } from '../../src/decor/wrecks';

describe('a wreck\'s loot (surface decor design, 7)', () => {
  it('is the same for the same wreck, and always a pack and 2 to 6 charges', () => {
    for (let k = 0; k < 40; k++) {
      const l = wreckLoot(3, k);
      expect(wreckLoot(3, k)).toEqual(l);
      expect(l[0].id).toBe('pack');
      expect(l[0].charge).toBeGreaterThanOrEqual(0.2);
      expect(l[0].charge).toBeLessThanOrEqual(0.8);
      expect(l[1].id).toBe('charge');
      expect(l[1].count).toBeGreaterThanOrEqual(2);
      expect(l[1].count).toBeLessThanOrEqual(6);
    }
  });

  it('now and then holds a better laser or helmet', () => {
    const all = Array.from({ length: 400 }, (_, k) => wreckLoot(3, k)).flat().map((l) => l.id);
    const share = (ids: string[]) => all.filter((id) => ids.includes(id)).length / 400;
    expect(share(['laser2', 'laser3'])).toBeGreaterThan(0.22);
    expect(share(['laser2', 'laser3'])).toBeLessThan(0.38);
    expect(share(['helmet2', 'helmet3'])).toBeGreaterThan(0.18);
    expect(share(['helmet2', 'helmet3'])).toBeLessThan(0.32);
  });

  it('is listed plainly', () => {
    expect(lootText([{ id: 'pack', count: 1, charge: 0.5 }, { id: 'charge', count: 4 }, { id: 'laser2', count: 1 }]))
      .toBe('battery pack, 4 charges, Laser 2');
  });
});
```

Add to `tests/game/loadingPort.test.ts`:

```ts
  it('searches a wreck last, after every other use of E (surface decor design, 7)', () => {
    const none = {
      builderOpen: false, portOpen: false, hatch: false, inRoom: false, canBoard: false, portLooked: false, screenOpen: false,
      screenLooked: false, builderLooked: false, nearBuilder: false, nearBody: false,
    };
    expect(whatE({ ...none, wreck: true })).toBe('wreck');
    expect(whatE({ ...none, wreck: true, nearBody: true })).toBe('body');
    expect(whatE({ ...none })).toBeNull();
  });
```

Match `none` to the fields `EState` has; copy them from the file's existing `whatE` tests.

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/decor/wrecks.test.ts tests/game/loadingPort.test.ts`
Expected: FAIL. There is no `wreckLoot`, and `whatE` has no `'wreck'`.

- [ ] **Step 3: The loot**

Add to `src/decor/wrecks.ts`:

```ts
import { ITEMS, type ItemId } from '../data/items';

/** One kind of loot: an item, how many, and a pack's charge (0 to 1). */
export interface Loot { id: ItemId; count: number; charge?: number }

/**
 * A wreck's loot (design, 7), fixed by the planet's seed and its number: a battery pack charged 20 to 80%, 2 to 6
 * charges; in 30% a laser (Laser 2 three times in four, else Laser 3); in 25% a helmet (Lamp helmet two times in three,
 * else Survey helmet).
 */
export function wreckLoot(seed: number, k: number): Loot[] {
  const r = mulberry32((seed ^ Math.imul(k + 1, 0x9e3779b1)) >>> 0);
  const out: Loot[] = [{ id: 'pack', count: 1, charge: 0.2 + 0.6 * r() }, { id: 'charge', count: 2 + Math.floor(r() * 5) }];
  const laser = r(), which = r(), helmet = r(), kind = r();
  if (laser < 0.3) out.push({ id: which < 0.75 ? 'laser2' : 'laser3', count: 1 });
  if (helmet < 0.25) out.push({ id: kind < 2 / 3 ? 'helmet2' : 'helmet3', count: 1 });
  return out;
}

/** "battery pack, 4 charges, Laser 2". */
export function lootText(l: readonly Loot[]): string {
  return l.map((x) => (x.id === 'charge' ? `${x.count} charges` : x.id === 'pack' ? 'battery pack' : ITEMS[x.id].name)).join(', ');
}
```

- [ ] **Step 4: `whatE`**

In `src/game/loadingPort.ts`: add `| 'wreck'` to `EAction` and
`/** An unsearched wreck within T.decor.search (surface decor design, 7). */ wreck?: boolean;` to `EState`, and in
`whatE` after `if (s.nearBody) return 'body';` add `if (s.wreck) return 'wreck';`.

- [ ] **Step 5: The session**

In `src/game/session.ts`:

```ts
/** The unsearched wreck whose middle is within T.decor.search of you, or -1. */
private wreckNear(): number {
  const f = this.scene.decor, pl = this.player;
  if (!f) return -1;
  for (const id of f.wreckIds()) {
    if (f.state.searched.has(id) || !f.live(id) || !f.locate(id)) continue;
    if (Math.hypot(f.arr[f.off + X] - pl.x, f.arr[f.off + Z] - pl.z) <= T.decor.search + 1.2) return id;
  }
  return -1;
}

/** The wreck whose middle is at (x, z). */
private wreckIdAt(x: number, z: number): number {
  const f = this.scene.decor!;
  return f.wreckIds().find((id) => f.locate(id) && Math.hypot(f.arr[f.off + X] - x, f.arr[f.off + Z] - z) < 0.01) ?? -1;
}

/** Lays a wreck's loot on the ground beside it, once (design, 7); `quiet` from a break, which says nothing of it. */
private searchWreck(id: number, quiet = false): void {
  const f = this.scene.decor, p = this.planet;
  if (!f || !p || id < 0 || f.state.searched.has(id) || !f.locate(id)) return;
  const loot = wreckLoot(p.meta.seed, id - WRECK_BASE), at = { x: f.arr[f.off + X], y: f.arr[f.off + Y] + 0.3, z: f.arr[f.off + Z] };
  const items: Item[] = loot.map((l) => (l.id === 'pack' ? { id: 'pack', pack: this.gear.newPack(l.charge) }
    : l.id === 'charge' ? { id: 'charge', count: l.count } : { id: l.id }));
  const free = (x: number, z: number) => !f.solidAt(x, at.y, z);
  const spots = pileSpots(items.length, at, 0.6, free) ?? pileSpots(items.length, at, 0.6);
  items.forEach((it, i) => this.groundItems.put(it, spots[i]));
  f.search(id);
  if (!quiet) this.onMessage(`Searched the probe: ${lootText(loot)}`);
  this.saveNow();
}
```

In `board()`, pass `wreck: this.wreckNear() >= 0` into `whatE`, and add `case 'wreck': this.searchWreck(this.wreckNear()); break;`.

Add the wreck line to `onDecorBroken` (Task 8, Step 7) if it was left out.

Show the prompt "E: search the probe" where the HUD's `promptText` shows other E prompts: add `wreck: boolean` to its
`HudState` pick and a line for it after the body's.

- [ ] **Step 6: Run the tests and the type check**

Run: `npx vitest run tests/decor/wrecks.test.ts tests/game/loadingPort.test.ts tests/game/hud.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/decor/wrecks.ts src/game/loadingPort.ts src/game/session.ts src/game/hud.ts tests/decor/wrecks.test.ts tests/game/loadingPort.test.ts
git commit -m "feat(decor): search old probes once for their loot"
```

---

### Task 10: Building over decor

**Files:**
- Create: `src/decor/build.ts`
- Modify: `src/game/buildMode.ts`, `src/game/session.ts`
- Test: `tests/decor/build.test.ts`, `tests/game/buildMode.test.ts`

**Interfaces:**
- Consumes: `DecorField.under`, `ventNear` (Task 4).
- Produces:

```ts
// src/decor/build.ts
export interface FootBox { x0: number; z0: number; x1: number; z1: number; y0: number; y1: number }
export const VENT_IN_WAY: string;
export const NO_VENT: string;
export function placementBox(p: BuildPlacement, out?: FootBox): FootBox;
export function decorRefusal(field: DecorField, box: FootBox, allowVent: boolean): string | null;
export function blockRefusal(field: DecorField, b: { x: number; y: number; z: number }): string | null;
// src/game/buildMode.ts
interface BuildEnv { /* … */ decor?: (p: BuildPlacement) => string | null; vent?: (at: Vec3) => Vec3 | null }
```

- [ ] **Step 1: Write the failing tests**

`tests/decor/build.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { MODULES } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import { NO_VENT, VENT_IN_WAY, blockRefusal, decorRefusal, placementBox } from '../../src/decor/build';
import { DecorField } from '../../src/decor/field';
import { KIND } from '../../src/decor/kinds';
import { BIG, type DecorWorld } from '../../src/decor/scatter';
import { H, KIND_AT, STRIDE, X, Y, Z } from '../../src/decor/shape';
import { REGOLITH } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';

const world: DecorWorld = {
  seed: 21, typeId: 'giant', size: 4000, style: WORLD_LOOKS.giant.rocks, site: () => ({ material: REGOLITH, slope: 0, height: 0 }),
  height: () => 0, landforms: [], deposits: [], palette: [], pads: [{ x: 2000, z: 2000, radius: 6 }],
};

/** The field round the pad, and the first live piece of a kind or a test. */
function find(test: (a: Float32Array, o: number) => boolean): { f: DecorField; x: number; y: number; z: number } {
  const f = new DecorField(world);
  for (let i = 93; i < 107; i++) for (let k = 93; k < 107; k++) {
    f.want(i * 20 + 10, k * 20 + 10, 0);
    const { data } = f.liveSquare(i, k, BIG);
    for (let o = 0; o < data.length; o += STRIDE) if (test(data, o)) return { f, x: data[o + X], y: data[o + Y], z: data[o + Z] };
  }
  throw new Error('none found');
}

describe('building over decor (surface decor design, 9)', () => {
  it('boxes a turned machine by its footprint, legs to top', () => {
    const b = placementBox({ kind: 'solar', x: 10, y: 1, z: 5, yaw: Math.PI / 2, legs: [0.3, 0.2, 0.2, 0.2], why: null });
    const d = MODULES.solar;
    expect(b.x1 - b.x0).toBeCloseTo(2 * d.half.z, 6);
    expect(b.z1 - b.z0).toBeCloseTo(2 * d.half.x, 6);
    expect([b.y0, b.y1]).toEqual([expect.closeTo(0.7, 6), expect.closeTo(1 + d.height, 6)]);
  });

  it('refuses over a big piece, naming it, and not over open ground', () => {
    const { f, x, y, z } = find((a, o) => a[o + KIND_AT] === KIND.rock && a[o + H] > T.decor.knee);
    expect(decorRefusal(f, { x0: x - 0.5, z0: z - 0.5, x1: x + 0.5, z1: z + 0.5, y0: y, y1: y + 2 }, false)).toBe('A boulder is in the way: break it first');
    expect(blockRefusal(f, { x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) })).toBe('A boulder is in the way: break it first');
  });

  it('refuses over a vent, unless it is the vent tap', () => {
    const { f, x, y, z } = find((a, o) => a[o + KIND_AT] === KIND.vent);
    const box = { x0: x - 0.9, z0: z - 0.9, x1: x + 0.9, z1: z + 0.9, y0: y, y1: y + 2.2 };
    expect(decorRefusal(f, box, false)).toBe(VENT_IN_WAY);
    expect(decorRefusal(f, box, true)).toBeNull();
    expect(f.ventNear(x + 2, z, T.decor.vent.snap)).toBeGreaterThanOrEqual(0);
    expect(NO_VENT).toBe('A vent tap stands only over a gas vent');
  });
});
```

In `tests/game/buildMode.test.ts` add a case to the file's `BuildMode.update` tests, using its own env helper:

```ts
  it('takes the decor refusal of a placement the base allows (surface decor design, 9)', () => {
    const env = buildEnv({ decor: () => 'A boulder is in the way: break it first' });
    const p = openAt(new BuildMode(), 'solar', env);
    expect(p?.why).toBe('A boulder is in the way: break it first');
  });
```

`buildEnv` and `openAt` stand for the file's helpers that make a `BuildEnv` and run `update` once with a kind chosen.
Use its own names. Add a vent case the same way: with `vent: () => null` a `'venttap'` placement's `why` is `NO_VENT`.
Write that case in Task 11, once the kind exists.

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/decor/build.test.ts tests/game/buildMode.test.ts`
Expected: FAIL. There is no `src/decor/build.ts`, and `BuildEnv` has no `decor`.

- [ ] **Step 3: `src/decor/build.ts`**

```ts
import { MODULES } from '../data/modules';
import type { BuildPlacement } from '../game/buildMode';
import type { DecorField } from './field';
import { KIND, KINDS } from './kinds';
import { KIND_AT } from './shape';

/** A piece's footprint box and height range. */
export interface FootBox { x0: number; z0: number; x1: number; z1: number; y0: number; y1: number }

export const VENT_IN_WAY = 'A gas vent is in the way: only a vent tap stands over one';
export const NO_VENT = 'A vent tap stands only over a gas vent';

const set = (o: FootBox, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number): FootBox => {
  o.x0 = x0; o.z0 = z0; o.x1 = x1; o.z1 = z1; o.y0 = y0; o.y1 = y1;
  return o;
};

/** The box a placement takes: a machine's turned footprint from its lowest foot to its top; a cell piece its cells. */
export function placementBox(p: BuildPlacement, out: FootBox = { x0: 0, z0: 0, x1: 0, z1: 0, y0: 0, y1: 0 }): FootBox {
  switch (p.kind) {
    case 'hatch': return set(out, p.x, p.z, p.x + 1, p.z + 1, p.y, p.y + 2);
    case 'belt': case 'pole': case 'lamp': case 'polelamp': return set(out, p.x, p.z, p.x + 1, p.z + 1, p.y, p.y + 1);
    case 'lift': return set(out, p.x, p.z, p.x + p.size, p.z + p.size, p.y0, p.y1 + 1);
    default: {
      const d = MODULES[p.kind], c = Math.abs(Math.cos(p.yaw)), s = Math.abs(Math.sin(p.yaw));
      const hx = c * d.half.x + s * d.half.z, hz = s * d.half.x + c * d.half.z;
      return set(out, p.x - hx, p.z - hz, p.x + hx, p.z + hz, p.y - Math.max(0, ...p.legs), p.y + d.height);
    }
  }
}

/** Why big decor refuses a piece in the box, or null (design, 9). With allowVent a vent does not (the vent tap). */
export function decorRefusal(field: DecorField, box: FootBox, allowVent: boolean): string | null {
  const id = field.under(box.x0, box.z0, box.x1, box.z1, box.y0, box.y1, allowVent);
  if (id < 0 || !field.locate(id)) return null;
  const k = field.arr[field.off + KIND_AT];
  return k === KIND.vent ? VENT_IN_WAY : `${KINDS[k].big} is in the way: break it first`;
}

/** Why big decor refuses a block placed in cell b, or null. */
export function blockRefusal(field: DecorField, b: { x: number; y: number; z: number }): string | null {
  return decorRefusal(field, { x0: b.x, z0: b.z, x1: b.x + 1, z1: b.z + 1, y0: b.y, y1: b.y + 1 }, false);
}
```

- [ ] **Step 4: `BuildMode`**

In `src/game/buildMode.ts`:
- add to `BuildEnv`:

  ```ts
  /** Why decor refuses a placement the base allows (surface decor design, 9), or null. */
  decor?: (p: BuildPlacement) => string | null;
  /** The middle of the untapped vent a vent tap aimed at `at` snaps onto, or null (design, 8). */
  vent?: (at: Vec3) => Vec3 | null;
  ```
- in `update`, right after the placement is worked out and before `this.show(...)`:

  ```ts
  if (this.placement && !this.placement.why && env.decor) {
    const why = env.decor(this.placement);
    if (why) this.placement = { ...this.placement, why } as BuildPlacement;
  }
  ```

The vent snap goes in with the vent tap (Task 11).

- [ ] **Step 5: The session**

In `src/game/session.ts`, in the `BuildEnv` passed to `b.update`:

```ts
decor: (p) => {
  const f = this.scene.decor;
  return f ? decorRefusal(f, placementBox(p, this.footBox), placementKind(p) === 'venttap') : null;
},
```

`footBox` is a scratch `FootBox` field. Until Task 11 adds `'venttap'`, write the last argument as `false`.

For placed blocks, in `place()`: wrap the `blocked` callback given to `scene.placeAimed` so decor refuses first, and
say why.

```ts
let decorWhy: string | null = null;
const blocked = (b: BlockPos) => {
  const f = this.scene.decor;
  decorWhy = f ? blockRefusal(f, b) : null;
  return decorWhy !== null || playerIn(b);
};
const r = this.scene.placeAimed(material, source, blocked);
if (r && !r.ok && r.reason === 'player' && decorWhy) {
  this.onMessage(decorWhy, true);
  return;
}
```

`playerIn` is today's callback.

- [ ] **Step 6: Run the tests and the type check**

Run: `npx vitest run tests/decor/build.test.ts tests/game/buildMode.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/decor/build.ts src/game/buildMode.ts src/game/session.ts tests/decor/build.test.ts tests/game/buildMode.test.ts
git commit -m "feat(decor): building is refused over big decor, and hides small decor"
```

---

### Task 11: The vent tap

**Files:**
- Modify: `src/data/modules.ts`, `src/game/base.ts`, `src/game/pieceSettings.ts`, `src/game/pieceStatus.ts`,
  `src/game/moduleModels.ts`, `src/game/baseShape.ts`, `src/game/screenMounts.ts`, `src/game/buildMode.ts`,
  `src/game/session.ts`
- Test: `tests/data/modules.test.ts`, `tests/game/base.power.test.ts`, `tests/game/pieceSettings.test.ts`,
  `tests/game/pieceStatus.test.ts`, `tests/game/buildMode.test.ts`, `tests/game/moduleModels.test.ts`

**Interfaces:**
- Consumes: `NO_VENT`, `BuildEnv.vent` (Task 10); `DecorField.ventNear` (Task 4); `VentPuffs` (Task 5).
- Produces:

```ts
// src/data/modules.ts
export type MachineKind = /* … */ | 'venttap';
// MODULES.venttap = { kind: 'venttap', name: 'Vent tap', half: { x: 0.9, z: 0.9 }, height: 2.2, kw: 1, legs: 0.85 }
```

- [ ] **Step 1: Write the failing tests**

In `tests/data/modules.test.ts`, change the named expectations (they list today's kinds):

```ts
    expect(MODULE_KINDS).toEqual(['solar', 'extractor', 'generator', 'storage', 'battery', 'smr', 'bigreactor', 'enricher', 'venttap']);
    expect(MODULES.venttap).toEqual({ kind: 'venttap', name: 'Vent tap', half: { x: 0.9, z: 0.9 }, height: 2.2, kw: 1, legs: 0.85 });
```

```ts
    expect(BUILD_GROUPS.map((g) => g.kinds)).toEqual([
      ['solar', 'battery', 'pole', 'lamp', 'polelamp', 'smr', 'bigreactor'], ['extractor', 'generator', 'storage', 'enricher', 'venttap'],
      ['belt', 'upbelt', 'lift', 'biglift'], ['hatch'],
    ]);
```

```ts
    expect(BUILD_KINDS).toEqual(['solar', 'extractor', 'generator', 'hatch', 'storage', 'belt', 'pole', 'battery', 'lamp', 'polelamp', 'upbelt', 'lift', 'biglift', 'smr', 'bigreactor', 'enricher', 'venttap']);
    expect(STARTER_KIT).toEqual({ solar: 1, extractor: 1, generator: 1, hatch: 2, storage: 2, belt: 100, pole: 20, battery: 2, lamp: 20, polelamp: 10, upbelt: 30, lift: 1, biglift: 1, smr: 1, bigreactor: 0, enricher: 1, venttap: 1 });
    expect(BUILD_NAMES.venttap).toBe('Vent tap');
```

In `tests/game/base.power.test.ts`, beside 'runs an extractor through a network':

```ts
  it('runs a vent tap through a network: water with no ice (surface decor design, 8)', () => {
    const base = new Base();
    const solar = base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    base.add({ kind: 'venttap', x: 10.5, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] });
    const pole = base.addPole({ x: 7, y: 0, z: -2, bracket: false, fromKit: true }).id;
    base.addWire(solar, pole);
    base.step(1, 1, () => 0);
    expect(base.water).toBeCloseTo(T.decor.vent.kgPerH * H, 9);
    expect(base.network.machines[1]).toEqual({ name: 'Vent tap 1', text: 'Tapping · 1.0 kW' });
  });

  it('stops a vent tap at its Stop at share of the water store', () => {
    const base = new Base();
    const solar = base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    base.add({ kind: 'venttap', x: 10.5, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] });
    base.addWire(solar, base.addPole({ x: 7, y: 0, z: -2, bracket: false, fromKit: true }).id);
    base.water = T.base.waterMaxKg;
    base.step(1, 1, () => 0);
    expect(base.water).toBe(T.base.waterMaxKg);
    expect(base.network.machines[1].text).toBe('Water store full');
  });
```

`H` is the describe's hours per tick, as the extractor test uses it.

In `tests/game/pieceSettings.test.ts`, add `expect(screenKind('venttap')).toBe('extractor');` to the screen kind test.

In `tests/game/pieceStatus.test.ts`, add a case that a running vent tap's world screen line is
`'Tapping · 8 kg/h'`, built as the file builds the extractor's case.

In `tests/game/buildMode.test.ts`, add the vent cases:
- with `vent: () => null` a `'venttap'` placement's `why` is `NO_VENT`;
- with `vent: () => ({ x: 12, y: 0, z: 7 })` the placement stands at x 12, z 7.

In `tests/game/moduleModels.test.ts`, the model test that runs over every machine kind takes `venttap` with no change;
add it to any list there that names the kinds.

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/data/modules.test.ts tests/game/base.power.test.ts tests/game/pieceSettings.test.ts tests/game/pieceStatus.test.ts tests/game/buildMode.test.ts`
Expected: FAIL. There is no `venttap`.

- [ ] **Step 3: The data**

In `src/data/modules.ts`:
- `'venttap'` joins `MachineKind`, `MODULE_KINDS`, `BUILD_KINDS` (last), the Machines group (last), `BUILD_NAMES`
  (`'Vent tap'`) and `STARTER_KIT` (`venttap: 1`);
- `MODULES.venttap`:

  ```ts
  /** Over a gas vent (surface decor design, 8): fills the base's water store, drawing at most `kw`. */
  venttap: { kind: 'venttap', name: 'Vent tap', half: { x: 0.9, z: 0.9 }, height: 2.2, kw: 1, legs: 0.85 },
  ```

In `src/game/base.ts` add `'venttap'` to `OLD_KIT`.

- [ ] **Step 4: `Base.tick`**

In `src/game/base.ts`:
- `MACHINE_KINDS` gains `'venttap'`, and `fed` gains `venttap: 0`;
- `userPoint` gives the vent tap the extractor's point: add it to the kinds there;
- in the active machines loop:

  ```ts
  } else if (m.kind === 'venttap') {
    // A vent tap (surface decor design, 8) runs while switched on and the water store is under its Stop at.
    const s = this.setting(m.id, 'extractor');
    if (s.on && this.water < s.stopAt * B.waterMaxKg - EPS) active.add(m.id);
  ```

- in the users loop, before the extractor's `else`:

  ```ts
  } else if (kind === 'venttap') {
    const room = this.setting(m.id, 'extractor').stopAt * B.waterMaxKg - this.water;
    kw = Math.min(MODULES.venttap.kw, (MODULES.venttap.kw * room) / (T.decor.vent.kgPerH * hours) / Math.max(1, fed.venttap));
  ```

- after the melt:

  ```ts
  let tapKW = 0;
  for (const m of this.modules) if (m.kind === 'venttap') tapKW += r.granted.get(m.id) ?? 0;
  this.water = Math.min(B.waterMaxKg, this.water + (tapKW / MODULES.venttap.kw) * T.decor.vent.kgPerH * hours);
  ```

- in the machine lines for the hatch screen, beside the extractor's: running is `Tapping · ${kw(g)}`; at its share
  `'Water store full'` (or `Water store at x%` as the extractor says); else `'No power'` or `'Switched off'`;
- the kinds lists that pick machines for the network (`m.kind !== 'solar' && …`) gain `'venttap'`.

- [ ] **Step 5: Settings, status, screen mount, shape and model**

- `src/game/pieceSettings.ts`: `screenKind('venttap')` returns `'extractor'`, so it has the extractor's Power and Stop
  at, and `this.setting(id, 'extractor')` works for it.
- `src/game/pieceStatus.ts`: for a `venttap` module, the world screen's state line is `Tapping · 8 kg/h` while
  running (`T.decor.vent.kgPerH`), else the extractor's words for full, no power and off. It has no ice line.
- `src/game/screenMounts.ts`: the vent tap's screen mount is the extractor's, scaled to its half size (0.9).
- `src/game/baseShape.ts`: `EXTENTS.venttap` as a box of its half size and height, as the enricher's.
- `src/game/moduleModels.ts`: a `venttap` model and `BUILD_VIEW` entry:
  - a squat hood (a cylinder of radius 0.85 m and 1.2 m tall, with a domed top) on four legs;
  - a ring of condenser fins round its upper half (12 thin boxes);
  - a stack 0.15 m across rising 1 m from the top's middle;
  - the screen on its −z face, as the extractor's;
  - colours: the machines' grey body, darker fins.

- [ ] **Step 6: The snap and the puff**

In `src/game/buildMode.ts`, in `update`, before the placement chain:

```ts
if (kind === 'venttap') {
  const v = env.vent?.(hit) ?? null;
  if (!v) {
    this.placement = { ...plan(base, kind, hit, this.yaw, env.place), why: NO_VENT };
    this.show(this.placement, base);
    return this.placement;
  }
  hit = v;
}
```

Keep it inside the "aim moved or recheck" branch so it runs only when the placement is worked out again.

In `src/game/session.ts`'s `BuildEnv`:

```ts
vent: (at) => {
  const f = this.scene.decor, id = f ? f.ventNear(at.x, at.z, T.decor.vent.snap) : -1;
  if (!f || id < 0 || !f.locate(id)) return null;
  return { x: f.arr[f.off + X], y: f.arr[f.off + Y], z: f.arr[f.off + Z] };
},
```

and pass `placementKind(p) === 'venttap'` as `allowVent` (Task 10, Step 5).

A vent with a tap is hidden by the cover rule (Task 6), so `ventNear` never finds a tapped vent.

Plumes: `this.scene.setDecorVents(...)` lists the live vents near the camera (the scene's default) and every vent tap
at its stack's top (`m.x`, `m.y + 3.2`, `m.z`).

- [ ] **Step 7: Run the tests and the type check**

Run: `npx vitest run tests/data/modules.test.ts tests/game/base.power.test.ts tests/game/base.test.ts tests/game/pieceSettings.test.ts tests/game/pieceStatus.test.ts tests/game/screenMounts.test.ts tests/game/moduleModels.test.ts tests/game/baseShape.test.ts tests/game/buildMode.test.ts tests/game/save.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/data/modules.ts src/game/base.ts src/game/pieceSettings.ts src/game/pieceStatus.ts src/game/moduleModels.ts src/game/baseShape.ts src/game/screenMounts.ts src/game/buildMode.ts src/game/session.ts tests/data/modules.test.ts tests/game/base.power.test.ts tests/game/pieceSettings.test.ts tests/game/pieceStatus.test.ts tests/game/buildMode.test.ts tests/game/moduleModels.test.ts
git commit -m "feat(base): the vent tap, water from a gas vent"
```

---

### Task 12 (controller): README, full suite, real-GPU checks

**Files:**
- Modify: `README.md`

- [ ] **Step 1: README**

In the feature bullets for the planet surface, replace the rocks' line with:

- **Surface decor.** Rocks, boulders and pebbles are solid, and there are 3 to 30 times as many, more on crater rims,
  talus, lava and chaos. Each world has its own kinds:
  - meteorites, which mean metal nearby;
  - ice boulders and penitentes;
  - crystal geodes;
  - wind pillars;
  - basalt columns;
  - gas vents;
  - old probe wrecks;
  - impact glass, iron concretions, sulfur crust and salt-stained ice.

  You step over pebbles, push knee-high rocks aside (they roll a little downhill and stay where they stop), and
  climb the rest. Break any piece with the laser for blocks and ore (meteorites and geodes need Laser 2). Read what it
  hints at on the visor. Search a wreck once with E for a battery pack, charges and now and then a better laser or
  helmet. The design is in [docs/design/surface-decor.md](docs/design/surface-decor.md).

In `### The base`, add:

- **Vent tap.** Stands only over a gas vent (the ghost snaps onto one within 4 m) and fills the water store with 8 kg
  an hour on 1 kW, with no ice to haul. Every landing area on the heavy giant and the ice moon has two vents within
  130 m.

- [ ] **Step 2: Final review, full suite, type check**

Run the final review against the spec. Then run:
`npx vitest run && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 3: Real-GPU checks (ANGLE D3D11) on 5 worlds**

- **Frame time.** On high quality, stand still and walk at the busiest spot:
  - a fresh rim on the moon;
  - a chaos field on the ice moon;
  - anywhere on the asteroid;
  - a basalt field on the giant;
  - a slope of wind pillars on the storm world.

  No worse than 10% over before. Log the decor instance and triangle counts against the budget (80,000 and 2.5
  million on the asteroid).
- **Solid.** Walk into a boulder (stopped), over pebbles (stepped over), into a knee-high rock (it rolls and stops),
  and onto a basalt column with a jump. The mule follows you through a boulder field and goes round the big ones.
- **Breaking.**
  - A boulder gives blocks that fly to you.
  - A meteorite refuses Laser 1 and breaks with Laser 2.
  - A vent never breaks.
  - The visor names what you aim at, and the survey helmet adds where.
- **Wrecks.** E by a wreck lays its loot. A second E does nothing. After a reload it is still searched.
- **Vent tap.**
  - It is refused off a vent and snaps onto one.
  - With power, the water store climbs.
  - Its plume rises from its stack.
- **Building.**
  - A machine over a boulder is refused with its name.
  - Over pebbles it stands and they are hidden.
  - Taken back, they are there again.
- **Saves.** Break, roll and search, then reload: all as left. An old save loads with all decor new.

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "docs: README for surface decor and the vent tap"
```

---

## Self-review against the spec

- **1. One set of decor.**
  - Squares, two passes, cells: Task 3.
  - Ids: Tasks 3 and 4.
  - The smallest piece: Tasks 1 and 3.
  - The game independent of quality: Task 6 (`want` and `work` with `T.decor.game`), Task 5 (only drawing reads
    `QUALITY`).
- **2. The kinds.**
  - The table: Task 1.
  - Where each appears: Task 3.
  - The world's rock: Task 1.
  - Ores only from the palette: Tasks 1, 3 and 8.
  - Bare pads: Task 3.
  - Wrecks: Tasks 3 and 9.
- **3. How much.** Multipliers and the ceiling: Tasks 1 and 3 (tests for the storm plain and the asteroid).
- **4. Solid.**
  - Shapes: Task 2.
  - Walking, stepping, climbing: Tasks 2 and 6.
  - Rolling and what it never passes into: Task 7.
  - The mule: Task 6.
  - Drops and set-down spots: Tasks 6 and 9.
  - Camera and roof: Task 6 (`solid` and `stillSolid`).
- **5. Breaking.**
  - Laser aim and time: Task 8.
  - Tier gates: Tasks 1 and 8.
  - Yields, crumbling, groups: Task 8.
  - Probe alloy: Task 1.
  - Vents not breaking: Task 8.
- **6. Reading.** Visor lines for every kind; the survey helmet's where: Task 8.
- **7. Salvage.**
  - Search once, loot fixed, saved: Tasks 4 and 9.
  - A wreck broken unsearched drops its loot: Tasks 8 and 9.
- **8. The vent tap.** Kind, kit, snap, refusal, water, screen, plume: Task 11. Pad vents: Task 3.
- **9. Building and digging.**
  - Refusals: Task 10.
  - Hiding under pieces and blocks, old saves: Tasks 5 and 6.
  - Dug ground: Task 5 (`holds`).
- **10. The mule.** Its own squares, planner walls, change notices: Task 6.
- **11. Saves.** `decor` optional, `gen`, old saves: Task 4. Wiring: Task 6.
- **12. Performance.** Rings, spread builds, near and moved layers, hiding in place: Task 5. Index cells and `keep`:
  Task 4. The real-GPU check: Task 12.
- **Hot paths.** `solidAt`, `inPiece`, `rayPiece`, `aim`, `nudge`, `step` allocate nothing (Tasks 2, 4 and 7).
  `members`, `liveSquare` and `breakGroup` allocate, and run only on a break or a chunk build.
