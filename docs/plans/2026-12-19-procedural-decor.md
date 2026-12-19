# Procedural decor that always breaks: implementation plan

**Goal:** Every piece of surface decor is drawn from its own seed (outline, surface detail and make-up), every area
has a theme its pieces follow, every tool breaks every kind, a broken piece pops its lumps out where it stood as a dug
block does, meteorites and geodes take any laser (slower), and a broken gas vent stops its tap and grows back after a
day on the planet.

**Architecture:**
- **Pure shape code in `src/decor/`** (no Three.js):
  - `themes.ts`: the four themes per kind, the area a point is in, a piece's seed, and its axes read back from its floats.
  - `gen.ts`: the generator. It draws one piece in unit space (the space today's stock shapes use) into growable
    vertex lists, one per look (stone, ice, metal, glassy), with a tone and an accent per vertex.
  - `mesh.ts`: places generated pieces in the world (the same matrix the instanced drawing uses) into merged vertex
    lists with 8-bit normals and colours, records each piece's vertex and index ranges, and joins lists leaving out
    pieces that are gone.
- **Drawing in `src/render/decorView.ts`:** the near ring (ring-0 chunks, the small pass near you, moved pieces and
  wrecks) is drawn from merged per-look meshes; the middle and far rings stay instanced, from a pool of 88 generated
  shapes. Hiding a broken piece folds its index range to one vertex. A rolling piece gets its own small mesh.
- **The field** gains `healthOf`, `wear`, `touching`, `blast`, `tallest`, `isRolling`, `tick` and `onReturn`;
  `PlanetScene` breaks decor with every tool through one `breakDecor(tool, id)` that drops the lumps itself.
- **Vents** record where and when they broke in `DecorState` (`regrow`, `clock`); the base's vent tap asks the session
  whether its vent has gas.

**Tech Stack:** TypeScript, Three.js 0.171, Vite, Vitest (jsdom).

**Spec:** [docs/design/procedural-decor.md](../design/procedural-decor.md)

## Global Constraints

- New behaviour numbers go in `src/data/tuning.ts` under `decor`, each with a comment like its neighbours. Task 1 adds
  every key: `crush`, `vent.regrow`, `look.area`, `look.wobble`, `look.detail`. Task 2 raises `gen` to 3.
- **Pure modules don't import Three.js:** every file in `src/decor/`, `src/game/base.ts`, `src/game/pieceStatus.ts`.
- **Hot paths allocate nothing:** `DecorField.solidAt`, `aim`, `touching`, `blast`, `tallest`, `wear`; hiding a broken
  piece; a rolling piece's step. Generation reuses its scratch lists; only finished meshes are allocated.
- **Determinism.** The generator draws its randoms from the piece's seed alone. The scatter makes the same random
  draws in the same order as today; themes only reshape the numbers drawn.
- **Saves.** Decor state stays behind `DecorState.toJSON`/`fromJSON`; the new fields are optional on read.
- Every existing test passes unchanged, except where a task names a changed or removed expectation.
- Tests: each task runs only the test files it names, and `npx tsc --noEmit`.
- Stage files by name; never `git add -A` or `git add .`. No AI attribution anywhere: no Co-Authored-By, no
  "Generated with", no tool-named folders. Commit on `main` after each task.

## File map

| File | Task | What |
|---|---|---|
| `src/data/tuning.ts` | 1, 2 | new `decor` keys; `gen` 3 |
| `src/decor/kinds.ts` | 1 | no `minTier`, no `breaks`; vents break into rock and sulfur |
| `src/decor/yield.ts` | 1, 6 | no `tierRefusal`; `decorPickups`, `lumpSpots` inside the footprint, `VENT_BROKEN` |
| `src/decor/themes.ts` (new) | 2 | themes, areas, seeds, axes |
| `src/decor/scatter.ts` | 2 | themes in the size draws and the shape number |
| `src/decor/gen.ts` (new) | 3 | the generator |
| `src/decor/mesh.ts` (new) | 4 | placing and merging |
| `src/decor/shape.ts` | 5 | `rockAxes` removed |
| `src/render/rocks.ts` | 5 | the old rock kit removed |
| `src/render/decorView.ts` | 5 | pool, merged meshes, hiding, rolling meshes |
| `src/scene/planetScene.ts` | 1, 5, 6, 7, 8 | drawing, breaking with every tool, regrown vents |
| `src/decor/field.ts` | 5, 6, 7, 8 | `isRolling`, `healthOf`, `wear`, `touching`, `blast`, `tallest`, `tick`, `onReturn` |
| `src/voxel/drops.ts` | 6 | `burst` |
| `src/game/session.ts` | 1, 6, 8 | messages, the decor clock, the tap's gas |
| `src/decor/state.ts` | 8 | `regrow`, `clock`, `ventStopped` |
| `src/game/base.ts`, `src/game/pieceStatus.ts` | 8 | the vent tap's "No gas" |

---

### Task 1: Every kind breaks, with any laser

**Files:**
- Modify: `src/data/tuning.ts`, `src/decor/kinds.ts`, `src/decor/yield.ts`, `src/scene/planetScene.ts`, `src/game/session.ts`
- Test: `tests/decor/kinds.test.ts`, `tests/decor/yield.test.ts`, `tests/scene/decorAim.test.ts`

**Interfaces:**
- Consumes: `groupHealth`, `groupYield` (`src/decor/yield.ts`); `tierDamage`, `health` (`src/voxel/damage.ts`).
- Produces:

```ts
// src/decor/kinds.ts
export interface DecorKind { id: KindId; name: string; big: string; prim: Prim; rockLook: boolean; material: number; ores: readonly (readonly [CommodityId, number])[]; rolls: boolean; colour: number }
// src/data/tuning.ts (T.decor)
crush: 1; vent: { …; regrow: 1800 }; look: { area: 60, wobble: 8, detail: [1, 3] }
// src/scene/planetScene.ts: decorCuttable() is true for any located piece with the laser; onDecorRefused is gone.
```

- [ ] **Step 1: Write the failing tests**

In `tests/decor/kinds.test.ts`, replace the tests 'rolls only rocks, ice boulders, impact glass, concretions and
salt-stained ice; vents never break' and 'gates meteorites and geodes at Laser 2' (named removed expectations) with:

```ts
  it('rolls only rocks, ice boulders, impact glass, concretions and salt-stained ice', () => {
    expect(KINDS.filter((k) => k.rolls).map((k) => k.id).sort((a, b) => a - b))
      .toEqual([KIND.rock, KIND.iceBoulder, KIND.glass, KIND.concretion, KIND.stainedIce]);
  });

  it('breaks every kind, with no laser gate: a vent gives the world\'s rock and sulfur (procedural decor design, 5 and 6)', () => {
    expect(KINDS.every((k) => !('minTier' in k) && !('breaks' in k))).toBe(true);
    expect(materialOf(KIND.vent, 'giant')).toBe(BASALT);
    expect(oreOf(KIND.vent, ['iron', 'sulfur'])).toEqual({ slot: 2, perM3: 0.6 });
  });
```

In `tests/decor/yield.test.ts`, change the import line to

```ts
import { CRUMBLED, groupHealth, groupYield, lumpSpots, yieldPickups } from '../../src/decor/yield';
import { health, tierDamage } from '../../src/voxel/damage';
```

(delete the old `import { health } from '../../src/voxel/damage';` line), and replace the test 'gates meteorites and
geodes at Laser 2, and never breaks a vent' (a named removed expectation) with:

```ts
  it('lets any laser cut a meteorite, slower at a lower tier (procedural decor design, 5)', () => {
    const met = g(p(KIND.meteorite, 1, 1)), hp = groupHealth(met, 'moon');
    expect(hp).toBeCloseTo(2 * health(5, false), 6);
    expect(hp / tierDamage(1)).toBeGreaterThan(hp / tierDamage(2));
  });

  it('breaks a vent into the world\'s rock (procedural decor design, 6)', () => {
    // A dome of r 1.6, h 0.6: 3.22 m³.
    expect(groupYield(g(p(KIND.vent, 1.6, 0.6)), 'giant', []).blocks).toEqual([{ material: BASALT, n: 3 }]);
  });
```

In `tests/scene/decorAim.test.ts`, delete `onDecorRefused: vi.fn(), ` from the `Object.assign` in `setup`, and replace
the test 'does not count a refused piece as cut, so the pack is not drained for it' (a named removed expectation) with:

```ts
  it('cuts meteorites and vents with Laser 1 (procedural decor design, 5)', () => {
    for (const kind of [KIND.meteorite, KIND.vent, KIND.rock]) {
      const t = setup('laser', kind);
      t.call('updateAim');
      expect(t.call('decorCuttable')).toBe(true);
    }
  });
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `npx vitest run tests/decor/kinds.test.ts tests/decor/yield.test.ts tests/scene/decorAim.test.ts`
Expected: FAIL (kinds still have `minTier`; a vent gives no blocks; a meteorite is not cuttable with Laser 1).

- [ ] **Step 3: Tuning keys**

In `src/data/tuning.ts`, in `decor`, after the `knee:` line add:

```ts
    crush: 1,                // m tall: the vehicle crushes decor this tall or less at once; a taller group stops it while it grinds
```

replace the `vent:` line and its comment with:

```ts
    // The vent tap (design, 8): kg of water an hour at the machines' rate, m it snaps to a vent from; the plumes: m
    // they animate within, at most at once, s between puffs, and m the camera goes before the vents are looked up again;
    // s on the planet a broken vent takes to crust over and puff again (procedural decor design, 6: a day at the machines' rate).
    vent: { kgPerH: 8, snap: 4, puffRange: 300, puffMax: 16, puff: [3, 8], recheck: 10, regrow: 1800 },
```

and after the `wreck:` line add:

```ts
    // Procedural shapes (procedural decor design, 2 and 4): m across a theme's area, m its borders wander, and the sizes
    // (m) from which a body is split once and twice.
    look: { area: 60, wobble: 8, detail: [1, 3] },
```

- [ ] **Step 4: Kinds without gates**

In `src/decor/kinds.ts`, delete the two interface lines `  minTier: 1 | 2 | 3;` and `  breaks: boolean;`, and
replace the helper `k` and the `KINDS` list with:

```ts
const k = (
  id: KindId, name: string, big: string, prim: Prim, rockLook: boolean, material: number, ores: DecorKind['ores'],
  rolls: boolean, colour: number,
): DecorKind => ({ id, name, big, prim, rockLook, material, ores, rolls, colour });

/** Every kind, in KIND order. Every kind breaks, with any laser (procedural decor design, 5). */
export const KINDS: readonly DecorKind[] = [
  k(KIND.rock, 'Rock', 'A boulder', DOME, true, WORLD, [], true, 0),
  k(KIND.meteorite, 'Meteorite', 'A meteorite', DOME, true, IRON_NICKEL, [['nickel', 0.6], ['iron', 0.6]], false, 0x3b3734),
  k(KIND.iceBoulder, 'Ice boulder', 'An ice boulder', DOME, true, ICE, [], true, 0xbfe6ff),
  k(KIND.iceSpike, 'Ice spike', 'An ice spike', CONE, false, ICE, [], false, 0xd8f0ff),
  k(KIND.geode, 'Crystal geode', 'A geode', DOME, false, VEIN_QUARTZ, [['voidcrystal', 0.15], ['frostopal', 0.15], ['moonglass', 0.15]], false, 0x6c6660),
  k(KIND.pillar, 'Wind pillar', 'A wind pillar', COLUMN, false, SANDSTONE, [], false, 0xa5785a),
  k(KIND.pillarCap, 'Wind pillar', 'A wind pillar', DOME, true, LIMESTONE, [], false, 0x5b4a3e),
  k(KIND.basalt, 'Basalt column', 'A basalt column', COLUMN, false, BASALT, [], false, 0x35383d),
  // A vent's mound breaks into the world's rock, with sulfur where the palette holds it (procedural decor design, 6).
  k(KIND.vent, 'Gas vent', 'A gas vent', DOME, false, WORLD, [['sulfur', 0.6]], false, 0xc9b84a),
  k(KIND.wreck, 'Old probe', 'An old probe', BOX, false, PROBE_ALLOY, [], false, 0x9aa3ad),
  k(KIND.glass, 'Impact glass', 'A glass bomb', DOME, true, IMPACT_MELT, [['moonglass', 0.4]], true, 0x2a2b30),
  k(KIND.concretion, 'Iron concretion', 'A concretion', DOME, false, NONE, [['stormpearl', 1.5], ['iron', 2]], true, 0x5a3a2c),
  k(KIND.sulfur, 'Sulfur crust', 'A sulfur mound', DOME, true, NONE, [['sulfur', 1.2]], false, 0xd8c24a),
  k(KIND.stainedIce, 'Salt-stained ice', 'An ice block', DOME, true, STAINED_ICE, [['salts', 0.2]], true, 0xb08a6a),
];
```

In `src/decor/yield.ts`, delete the function `tierRefusal` with its doc comment, and change the kinds import to
`import { KIND, NONE, WORLD_ROCK, materialOf, oreOf } from './kinds';`.

- [ ] **Step 5: The scene cuts any piece; the session drops the refusal**

In `src/scene/planetScene.ts`:
- change `import { groupHealth, tierRefusal } from '../decor/yield';` to `import { groupHealth } from '../decor/yield';`;
- delete the two lines `  /** A laser that can't cut the aimed piece: why. */` and `  onDecorRefused: (why: string) => void = () => {};`;
- replace `decorCuttable` with:

```ts
  /** Whether the hand laser cuts the aimed decor piece: one is aimed and still there (every kind breaks, with any laser). */
  decorCuttable(): boolean {
    const d = this.decorHit, f = this.decor;
    return !!d && !!f && this.tool === 'laser' && f.locate(d.id);
  }
```

- in `stepHand`, change the first comment to `// A decor piece aimed takes the damage as one group (surface decor design, 5), at any tier.`
  and delete these five lines:

```ts
      const why = tierRefusal(f.arr[f.off + KIND_AT], this.tier);
      if (why) {
        this.onDecorRefused(why);
        return;
      }
```

In `src/game/session.ts`, delete the line `    s.onDecorRefused = (why) => this.onMessageOnce(why, true);`.

- [ ] **Step 6: Run the tests to see them pass**

Run: `npx vitest run tests/decor/kinds.test.ts tests/decor/yield.test.ts tests/scene/decorAim.test.ts tests/decor/hint.test.ts tests/decor/build.test.ts`
Expected: PASS. Run `npx tsc --noEmit`: no errors.

- [ ] **Step 7: Commit**

```bash
git add src/data/tuning.ts src/decor/kinds.ts src/decor/yield.ts src/scene/planetScene.ts src/game/session.ts tests/decor/kinds.test.ts tests/decor/yield.test.ts tests/scene/decorAim.test.ts
git commit -m "feat(decor): every kind breaks with any laser; vents give rock and sulfur"
```

---

### Task 2: Themes per area, in the scatter

**Files:**
- Create: `src/decor/themes.ts`
- Modify: `src/decor/scatter.ts`, `src/data/tuning.ts`
- Test: `tests/decor/themes.test.ts` (new), `tests/decor/scatter.test.ts`, `tests/decor/worlds.test.ts`

**Interfaces:**
- Consumes: `hash3` (`src/core/random.ts`); `T.decor.look`, `T.decor.shrink`; `rockDome`, `SHAPE`, `SIZE`, `R`, `H`, `CY`, `Y`, `LIFT` (`src/decor/shape.ts`).
- Produces:

```ts
// src/decor/themes.ts
export interface Theme { lump: number; freq: number; cuts: number; ay: readonly [number, number]; az: readonly [number, number]; slender: number; cracks: number; bands: number; pits: number; frost: number; parts: readonly [number, number] }
export const THEMES: readonly (readonly [Theme, Theme, Theme, Theme])[];   // by kind
export function themeAt(seed: number, x: number, z: number): number;      // 0 to 3
export const shapeCode: (side: number, theme: number) => number;          // side + 2 × theme
export const themeOf: (a: ArrayLike<number>, o: number) => number;
export const sideOf: (a: ArrayLike<number>, o: number) => number;
export function rockAxesFor(kind: number, theme: number, u: number): { y: number; z: number };
export const skew: (u: number, slender: number) => number;
export function axesOf(a: ArrayLike<number>, o: number): { y: number; z: number };
export const pieceSeed: (seed: number, id: number) => number;
```

- [ ] **Step 1: Write the failing tests**

Create `tests/decor/themes.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { KIND } from '../../src/decor/kinds';
import { BIG, scatterSquare, type DecorWorld } from '../../src/decor/scatter';
import { H, KIND_AT, STRIDE, X, Z, rockDome } from '../../src/decor/shape';
import { THEMES, axesOf, pieceSeed, rockAxesFor, shapeCode, sideOf, skew, themeAt, themeOf } from '../../src/decor/themes';
import { BASALT } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';

describe('themes (procedural decor design, 2)', () => {
  it('gives one of four themes per area: the same for near points, all four over a long walk', () => {
    let same = 0;
    const seen = new Set<number>();
    for (let i = 0; i < 400; i++) {
      const x = 37 + i * 9.7, z = 500 + ((i * 37) % 300), t = themeAt(5, x, z);
      expect(themeAt(5, x, z)).toBe(t);
      expect(t >= 0 && t < 4).toBe(true);
      seen.add(t);
      if (themeAt(5, x + 2, z + 2) === t) same++;
    }
    expect(seen.size).toBe(4);
    expect(same / 400).toBeGreaterThan(0.85);
  });

  it('keeps a piece\'s side and theme in its shape number', () => {
    const a = new Float32Array(STRIDE);
    a[10] = shapeCode(1, 3);
    expect([sideOf(a, 0), themeOf(a, 0)]).toEqual([1, 3]);
  });

  it('picks rock axes inside the theme\'s ranges, and reads them back from a piece\'s floats', () => {
    for (let t = 0; t < 4; t++) for (const u of [0, 0.3, 0.99]) {
      const ax = rockAxesFor(KIND.rock, t, u), th = THEMES[KIND.rock][t];
      expect(ax.y).toBeGreaterThanOrEqual(th.ay[0]);
      expect(ax.y).toBeLessThanOrEqual(th.ay[1]);
      expect(ax.z).toBeGreaterThanOrEqual(th.az[0]);
      expect(ax.z).toBeLessThanOrEqual(th.az[1]);
      const d = rockDome(2, 0.3, ax);
      const a = Float32Array.from([0, 5, 0, d.r, d.h, 0, 0, 0.5, 1, KIND.rock, shapeCode(0, t), 0, 2, 5 + d.cy]);
      const back = axesOf(a, 0);
      expect(back.y).toBeCloseTo(ax.y, 4);
      expect(back.z).toBeCloseTo(ax.z, 4);
    }
  });

  it('skews a draw toward tall with a slender theme and toward short with a squat one, within 0 to 1', () => {
    expect(skew(0.5, 0.6)).toBeGreaterThan(0.5);
    expect(skew(0.5, 1.6)).toBeLessThan(0.5);
    expect([skew(0, 0.6), skew(1, 1.6)]).toEqual([0, 1]);
  });

  it('gives every piece its own seed, the same every time', () => {
    expect(pieceSeed(7, 4096 * 3 + 5)).toBe(pieceSeed(7, 4096 * 3 + 5));
    expect(pieceSeed(7, 4096 * 3 + 5)).not.toBe(pieceSeed(7, 4096 * 3 + 6));
    expect(pieceSeed(7, 2 ** 31)).not.toBe(pieceSeed(8, 2 ** 31));
  });
});

describe('the scatter follows the themes (procedural decor design, 2)', () => {
  const basalt: DecorWorld = {
    seed: 3, typeId: 'giant', size: 4000, style: WORLD_LOOKS.giant.rocks, site: () => ({ material: BASALT, slope: 0, height: 0 }),
    height: () => 0, landforms: [], deposits: [], palette: [], pads: [],
  };

  it('raises the scatter version to 3', () => {
    expect(T.decor.gen).toBe(3);
  });

  it('stamps each piece with its area\'s theme', () => {
    const a = scatterSquare(basalt, 60, 60, BIG);
    expect(a.length).toBeGreaterThan(0);
    for (let o = 0; o < a.length; o += STRIDE) expect(themeOf(a, o)).toBe(themeAt(3, a[o + X], a[o + Z]));
  });

  it('makes basalt columns taller in the slender theme than in the squat one', () => {
    const sum = [0, 0, 0, 0], n = [0, 0, 0, 0];
    for (let i = 40; i < 70; i++) for (let k = 40; k < 70; k++) {
      const a = scatterSquare(basalt, i, k, BIG);
      for (let o = 0; o < a.length; o += STRIDE) {
        if (a[o + KIND_AT] !== KIND.basalt) continue;
        sum[themeOf(a, o)] += a[o + H];
        n[themeOf(a, o)]++;
      }
    }
    expect(n[0]).toBeGreaterThan(20);
    expect(n[2]).toBeGreaterThan(20);
    expect(sum[0] / n[0]).toBeGreaterThan(sum[2] / n[2] + 0.4);
  });
});
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `npx vitest run tests/decor/themes.test.ts`
Expected: FAIL (`src/decor/themes.ts` does not exist).

- [ ] **Step 3: Write `src/decor/themes.ts`**

```ts
import { hash3 } from '../core/random';
import { TUNING as T } from '../data/tuning';
import { CY, H, LIFT, R, SHAPE, SIZE, Y } from './shape';

/**
 * How a kind's pieces look in one area (procedural decor design, 2). Lumps and cuts shape the outline; cracks, bands,
 * pits and frost the surface; parts the make-up (blades, crystals, balls). `slender` under 1 skews the scatter's height
 * draw tall and its width draw thin; over 1, short and broad. `ay` and `az` are a rock look's height and depth axes
 * against its width.
 */
export interface Theme {
  lump: number;
  freq: number;
  cuts: number;
  ay: readonly [number, number];
  az: readonly [number, number];
  slender: number;
  cracks: number;
  bands: number;
  pits: number;
  frost: number;
  parts: readonly [number, number];
}

const BASE: Theme = {
  lump: 0.1, freq: 1.6, cuts: 0, ay: [0.42, 0.62], az: [0.62, 0.87], slender: 1, cracks: 0, bands: 0, pits: 0, frost: 0, parts: [1, 1],
};
const th = (o: Partial<Theme>): Theme => ({ ...BASE, ...o });
type Four = readonly [Theme, Theme, Theme, Theme];

// Angular blocks, rounded, flat slabs, knobbly.
const ROCK: Four = [
  th({ cuts: 4, lump: 0.06, ay: [0.45, 0.62], az: [0.7, 0.9], cracks: 1 }),
  th({ lump: 0.08, ay: [0.48, 0.62], az: [0.75, 0.9] }),
  th({ cuts: 2, lump: 0.06, ay: [0.32, 0.45], az: [0.8, 0.95], cracks: 2 }),
  th({ cuts: 1, lump: 0.18, freq: 2.6 }),
];
// Pitted, deeply pitted and lumpy, faceted, smooth and tall.
const METEORITE: Four = [
  th({ cuts: 1, lump: 0.08, pits: 6 }), th({ lump: 0.14, freq: 2.2, pits: 10 }), th({ cuts: 3, lump: 0.05, pits: 4 }),
  th({ lump: 0.05, pits: 8, ay: [0.5, 0.62] }),
];
// Faceted under heavy frost, rounded, sharp, lumpy.
const ICE: Four = [
  th({ cuts: 2, lump: 0.08, frost: 0.8 }), th({ lump: 0.1, frost: 0.4 }), th({ cuts: 3, lump: 0.05, frost: 0.9 }),
  th({ cuts: 1, lump: 0.16, freq: 2.4, frost: 0.6 }),
];
// Tall slender pairs, fans, squat few, frosted crowds.
const SPIKE: Four = [
  th({ parts: [1, 2], slender: 0.7, frost: 0.5 }), th({ parts: [3, 5], frost: 0.7 }), th({ parts: [2, 3], slender: 1.4, frost: 0.3 }),
  th({ parts: [4, 6], slender: 0.85, frost: 0.9 }),
];
const GEODE: Four = [th({ lump: 0.06, parts: [3, 5] }), th({ lump: 0.08, parts: [5, 8] }), th({ lump: 0.05, parts: [2, 4], cracks: 2 }), th({ lump: 0.1, parts: [6, 9] })];
const PILLAR: Four = [th({ bands: 4, slender: 0.7, lump: 0.05 }), th({ bands: 6, lump: 0.08 }), th({ bands: 3, slender: 1.4, lump: 0.1 }), th({ bands: 8, slender: 0.85, lump: 0.04 })];
// Tall and slender, as today, short and broad, tall with tilted tops.
const BASALT: Four = [th({ slender: 0.6, cuts: 1 }), th({ cuts: 2, cracks: 1 }), th({ slender: 1.6, cracks: 2 }), th({ slender: 0.8, cuts: 3, cracks: 1 })];
const VENT: Four = [th({ lump: 0.06 }), th({ lump: 0.1 }), th({ lump: 0.04 }), th({ lump: 0.12 })];
const CONCRETION: Four = [th({ parts: [1, 1] }), th({ parts: [2, 3] }), th({ parts: [3, 4] }), th({ parts: [2, 2], lump: 0.06 })];
const WRECK: Four = [th({}), th({}), th({}), th({})];

/** Each kind's four themes, in KIND order. */
export const THEMES: readonly Four[] = [ROCK, METEORITE, ICE, SPIKE, GEODE, PILLAR, ROCK, BASALT, VENT, WRECK, ROCK, CONCRETION, ROCK, ICE];

/** The theme (0 to 3) of the area holding (x, z): areas of look.area metres whose borders wander by look.wobble. */
export function themeAt(seed: number, x: number, z: number): number {
  const A = T.decor.look.area, W = T.decor.look.wobble;
  const u = x + W * Math.sin(z / 23 + (seed % 97)), v = z + W * Math.sin(x / 29 + (seed % 89));
  return Math.floor(hash3(Math.floor(u / A), Math.floor(v / A), seed ^ 0x5bd1e995) * 4);
}

/** A piece's shape number: its side (a geode's half) and its theme. */
export const shapeCode = (side: number, theme: number): number => side + 2 * theme;
export const themeOf = (a: ArrayLike<number>, o: number): number => Math.floor(a[o + SHAPE] / 2) & 3;
export const sideOf = (a: ArrayLike<number>, o: number): number => a[o + SHAPE] % 2;

/** A rock look's height and depth axes from one draw u (0 to 1), inside its theme's ranges. */
export function rockAxesFor(kind: number, theme: number, u: number): { y: number; z: number } {
  const t = THEMES[kind][theme], v = (u * 7.31) % 1;
  return { y: t.ay[0] + (t.ay[1] - t.ay[0]) * u, z: t.az[0] + (t.az[1] - t.az[0]) * v };
}

/** A draw u (0 to 1) reshaped by a theme: under 1 toward 1, over 1 toward 0; the ends stay. */
export const skew = (u: number, slender: number): number => Math.pow(u, slender);

/** The axes a rock look was made with, read back from its floats (the inverse of rockDome). */
export function axesOf(a: ArrayLike<number>, o: number): { y: number; z: number } {
  const half = a[o + SIZE] / 2, [kr, kh] = T.decor.shrink, cy = a[o + CY] - a[o + Y] - a[o + LIFT];
  const z = (2 * a[o + R]) / (half * kr) - 1, y = (a[o + H] / kh - cy) / half;
  return { y: Math.min(1, Math.max(0.25, y)), z: Math.min(1, Math.max(0.4, z)) };
}

/** A piece's own seed, from the planet's seed and its id (ids reach past 2³¹: wrecks). */
export const pieceSeed = (seed: number, id: number): number =>
  (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((id >>> 0) ^ 0x27d4eb2d, 0xc2b2ae35) ^ Math.floor(id / 4294967296)) >>> 0;
```

- [ ] **Step 4: Themes in the scatter**

In `src/data/tuning.ts`, change `    gen: 2,` to `    gen: 3,` (the comment stays).

In `src/decor/scatter.ts`:
- change `import { GROUP, STRIDE, rockAxes, rockDome } from './shape';` to

```ts
import { GROUP, STRIDE, rockDome } from './shape';
import { THEMES, rockAxesFor, shapeCode, skew, themeAt } from './themes';
```

- replace `rockPiece` and `plain` with:

```ts
  /** A rock-look piece of size d with a share f buried; u (0 to 1) picks its axes within its area's theme. */
  const rockPiece = (x: number, z: number, d: number, f: number, yaw: number, tilt: number, shade: number, u: number, kind: number, lift = 0): number => {
    const theme = themeAt(w.seed, x, z), dome = rockDome(d, f, rockAxesFor(kind, theme, u)), y = w.height(x, z);
    return out.push(x, y, z, dome.r, dome.h, lift, yaw, tilt, shade, kind, shapeCode(0, theme), out.n, d, y + lift + dome.cy);
  };
  /** A piece of a plain shape: radius r, height h; its size (for the drawing rings) is its width or height, the larger. */
  const plain = (x: number, z: number, r: number, h: number, yaw: number, shade: number, kind: number, side = 0, group = out.n): number => {
    const y = w.height(x, z);
    return out.push(x, y, z, r, h, 0, yaw, 0.5, shade, kind, shapeCode(side, themeAt(w.seed, x, z)), group, Math.max(2 * r, h), y);
  };
```

- in `rockKind`, change `const yaw = rand() * TAU, tilt = rand(), shade = 0.75 + 0.5 * rand(), shape = Math.min(3, Math.floor(rand() * 4));`
  to `const yaw = rand() * TAU, tilt = rand(), shade = 0.75 + 0.5 * rand(), u = rand();` and
  `if (!bare(x, z)) rockPiece(x, z, d, f, yaw, tilt, shade, shape, kind);` to `if (!bare(x, z)) rockPiece(x, z, d, f, yaw, tilt, shade, u, kind);`;
- in the wind pillar loop, replace its first two lines with:

```ts
      const x = cx + (rand() - 0.5) * C, z = cz + (rand() - 0.5) * C, pt = THEMES[KIND.pillar][themeAt(w.seed, x, z)];
      const tall = 3 + 5 * skew(rand(), pt.slender), r = 0.6 + 0.8 * skew(rand(), 1 / pt.slender);
      const yaw = rand() * TAU, tilt = rand(), shade = 0.8 + 0.4 * rand(), u = rand();
```

  and `rockPiece(x, z, 2.8 * r, 0.3, yaw, tilt, shade, shape, KIND.pillarCap, 0.85 * tall - 0.2)` to
  `rockPiece(x, z, 2.8 * r, 0.3, yaw, tilt, shade, u, KIND.pillarCap, 0.85 * tall - 0.2)`;
- in the basalt loop, replace its first line and the column height line with:

```ts
      const x = cx + (rand() - 0.5) * C, z = cz + (rand() - 0.5) * C, bt = THEMES[KIND.basalt][themeAt(w.seed, x, z)];
      const r = 0.35 + 0.15 * skew(rand(), 1 / bt.slender), yaw = rand() * TAU, cols = 3 + Math.floor(7 * rand());
```

  and `const h = 1 + 3 * rand(), shade = 0.8 + 0.4 * rand();` to `const h = 1 + 3 * skew(rand(), bt.slender), shade = 0.8 + 0.4 * rand();`;
- in `ventAt`, change `const ang = r() * TAU, dist = 3 + 7 * r(), d = 1 + 2 * r(), f = 0.45 + 0.15 * r(), sh = Math.min(3, Math.floor(r() * 4));`
  to `const ang = r() * TAU, dist = 3 + 7 * r(), d = 1 + 2 * r(), f = 0.45 + 0.15 * r(), su = r();` and
  `rockPiece(px, pz, d, f, ang, 0.5, 0.9, sh, KIND.sulfur)` to `rockPiece(px, pz, d, f, ang, 0.5, 0.9, su, KIND.sulfur)`;
- in the penitente block, after `const s = w.site(fx, fz);` add
  `    const st = THEMES[KIND.iceSpike][themeAt(w.seed, fx, fz)];` and change
  `const ang = rand() * TAU, dist = 7 * Math.sqrt(rand()), r = 0.25 + 0.35 * rand(), h = 1 + 2.5 * rand(), shade = 0.85 + 0.3 * rand();` to
  `const ang = rand() * TAU, dist = 7 * Math.sqrt(rand()), r = 0.25 + 0.35 * skew(rand(), 1 / st.slender), h = 1 + 2.5 * skew(rand(), st.slender), shade = 0.85 + 0.3 * rand();`.

The geode halves keep `plain(..., KIND.geode, 0, first)` and `plain(..., KIND.geode, 1, first)`: the old `shape`
argument is now the side.

- [ ] **Step 5: Run the tests to see them pass**

Run: `npx vitest run tests/decor/themes.test.ts tests/decor/scatter.test.ts tests/decor/worlds.test.ts tests/decor/field.test.ts tests/decor/state.test.ts`
Expected: PASS. The worlds test's targets are floors (2 pieces over 1 m and 25 of 0.3 m or more per 40 m disc on
average); themes move sizes only within today's ranges. Run `npx tsc --noEmit`: no errors.

- [ ] **Step 6: Commit**

```bash
git add src/decor/themes.ts src/decor/scatter.ts src/data/tuning.ts tests/decor/themes.test.ts
git commit -m "feat(decor): a theme per area shapes its pieces' sizes (scatter version 3)"
```

---
### Task 3: The shape generator

**Files:**
- Create: `src/decor/gen.ts`
- Test: `tests/decor/gen.test.ts` (new)

**Interfaces:**
- Consumes: `THEMES`, `Theme` (Task 2); `KIND`, `KINDS` (`src/decor/kinds.ts`); `BOX_W` (`src/decor/shape.ts`); `mulberry32` (`src/core/random.ts`); `valueNoise3` (`src/world/noise.ts`); `T.decor.look.detail` (Task 1).
- Produces:

```ts
// src/decor/gen.ts
export const STONE = 0, ICY = 1, METAL = 2, GLASSY = 3, LOOKS = 4;
export const LOOK_OF: readonly number[];     // a kind's body look
export const ACCENT: readonly number[];      // a kind's accent colour (display hex)
export class GeoOut {
  pos: Float32Array; nrm: Float32Array; tone: Float32Array; acc: Float32Array; idx: Uint32Array; nv: number; ni: number;
  reset(): void; vert(x: number, y: number, z: number, tone?: number, acc?: number): number; tri(a: number, b: number, c: number): void;
  normals(v0: number, i0: number): void;
}
export const SPHERES: readonly { v: Float32Array; t: Uint16Array }[];   // 12, 42, 162 vertices
export const detailOf: (size: number) => number;
export function genPiece(seed: number, kind: number, theme: number, side: number, size: number, ax: { y: number; z: number }, round: boolean, outs: readonly GeoOut[]): void;
```

Unit space is today's stock shapes': a rock look is centred on its drawn middle with half axes (1, ax.y, ax.z); every
other kind stands on y 0 with radius 1 and height 1 (a box: half length 1 along x, half width `BOX_W` along z).
`genPiece` appends to the outs; the caller resets them.

- [ ] **Step 1: Write the failing tests**

Create `tests/decor/gen.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { GLASSY, GeoOut, LOOKS, LOOK_OF, SPHERES, detailOf, genPiece } from '../../src/decor/gen';
import { BOX, COLUMN, CONE, KIND, KINDS } from '../../src/decor/kinds';
import { BOX_W } from '../../src/decor/shape';
import { THEMES } from '../../src/decor/themes';

const outs = () => Array.from({ length: LOOKS }, () => new GeoOut());
const draw = (seed: number, kind: number, theme = 0, size = 1.5, side = 0, ax = { y: 0.5, z: 0.8 }) => {
  const o = outs();
  genPiece(seed, kind, theme, side, size, ax, false, o);
  return o;
};
/** Every vertex of every look. */
const verts = (o: GeoOut[]) => o.flatMap((g) => Array.from({ length: g.nv }, (_, v) => [g.pos[v * 3], g.pos[v * 3 + 1], g.pos[v * 3 + 2]]));
/** Whether a unit-space point is inside a unit solid shape, with a tolerance. */
function inside(prim: number, [x, y, z]: number[], tol = 0.02): boolean {
  const r = Math.hypot(x, z);
  if (y > 1 + tol) return false;
  if (prim === BOX) return Math.abs(x) <= 1 + tol && Math.abs(z) <= BOX_W + tol;
  if (prim === COLUMN || y < 0) return r <= 1 + tol;
  if (prim === CONE) return r <= 1 - y + tol;
  return Math.hypot(r, y) <= 1 + tol;
}
const PLAIN = KINDS.filter((k) => !k.rockLook).map((k) => k.id);
const ROCKS = KINDS.filter((k) => k.rockLook).map((k) => k.id);

describe('the shape generator (procedural decor design, 1 to 4)', () => {
  it('splits its unit spheres into 12, 42 and 162 vertices, every face outward', () => {
    expect(SPHERES.map((s) => [s.v.length / 3, s.t.length / 3])).toEqual([[12, 20], [42, 80], [162, 320]]);
    for (const s of SPHERES) for (let i = 0; i < s.t.length; i += 3) {
      const [a, b, c] = [s.t[i], s.t[i + 1], s.t[i + 2]].map((k) => [s.v[k * 3], s.v[k * 3 + 1], s.v[k * 3 + 2]]);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      expect(n[0] * (a[0] + b[0] + c[0]) + n[1] * (a[1] + b[1] + c[1]) + n[2] * (a[2] + b[2] + c[2])).toBeGreaterThan(0);
    }
  });

  it('draws rocks with more detail as they grow: under 1 m, 1 to 3 m, 3 m and more', () => {
    expect([0.5, 2, 4].map(detailOf)).toEqual([0, 1, 2]);
    expect([0.5, 2, 4].map((s) => draw(1, KIND.rock, 1, s)[LOOK_OF[KIND.rock]].nv)).toEqual([12, 42, 162]);
  });

  it('grows the same piece from the same seed, and another from another seed', () => {
    for (const kind of [...ROCKS, ...PLAIN]) {
      const a = verts(draw(5, kind)), b = verts(draw(5, kind)), c = verts(draw(6, kind));
      expect(a).toEqual(b);
      expect(c).not.toEqual(a);
    }
  });

  it('keeps a rock look\'s extents within 65 to 125% of the axes its solid dome was set from', () => {
    for (const kind of ROCKS) for (let t = 0; t < 4; t++) for (let seed = 1; seed <= 8; seed++) for (const size of [0.5, 2, 4]) {
      const ax = { y: 0.3 + 0.03 * seed, z: 0.6 + 0.03 * seed }, p = verts(draw(seed, kind, t, size, 0, ax)), want = [1, ax.y, ax.z];
      for (let i = 0; i < 3; i++) {
        const half = (Math.max(...p.map((q) => q[i])) - Math.min(...p.map((q) => q[i]))) / 2;
        expect(half, `kind ${kind} theme ${t} seed ${seed} size ${size} axis ${i}`).toBeGreaterThanOrEqual(0.65 * want[i]);
        expect(half, `kind ${kind} theme ${t} seed ${seed} size ${size} axis ${i}`).toBeLessThanOrEqual(1.25 * want[i]);
      }
    }
  });

  it('draws every plain kind inside its solid shape, its top near the solid\'s', () => {
    for (const kind of PLAIN) for (let t = 0; t < 4; t++) for (let seed = 1; seed <= 8; seed++) {
      for (const side of kind === KIND.geode ? [0, 1] : [0]) for (const size of [0.5, 2, 4]) {
        const p = verts(draw(seed, kind, t, size, side));
        expect(p.every((q) => inside(KINDS[kind].prim, q)), `kind ${kind} theme ${t} seed ${seed} side ${side}`).toBe(true);
        expect(Math.max(...p.map((q) => q[1]))).toBeGreaterThanOrEqual(0.85);
      }
    }
  });

  it('builds the make-up from the theme: blades, crystals, balls', () => {
    for (let t = 0; t < 4; t++) for (let seed = 1; seed <= 10; seed++) {
      const ts = THEMES[KIND.iceSpike][t], blades = draw(seed, KIND.iceSpike, t)[LOOK_OF[KIND.iceSpike]].nv / 5;
      expect(blades).toBeGreaterThanOrEqual(ts.parts[0]);
      expect(blades).toBeLessThanOrEqual(ts.parts[1]);
      const tg = THEMES[KIND.geode][t], gems = draw(seed, KIND.geode, t)[GLASSY].nv / 13;
      expect(gems).toBeGreaterThanOrEqual(tg.parts[0]);
      expect(gems).toBeLessThanOrEqual(tg.parts[1]);
      const tc = THEMES[KIND.concretion][t], balls = draw(seed, KIND.concretion, t)[LOOK_OF[KIND.concretion]].nv / 12;
      expect(balls).toBeGreaterThanOrEqual(tc.parts[0]);
      expect(balls).toBeLessThanOrEqual(tc.parts[1]);
    }
  });

  it('gives some probes a solar wing and some an antenna, from their seed', () => {
    const wings = new Set<number>(), bodies = new Set<number>();
    for (let seed = 1; seed <= 30; seed++) {
      const o = draw(seed, KIND.wreck);
      wings.add(o[GLASSY].nv);
      bodies.add(o[LOOK_OF[KIND.wreck]].nv);
    }
    expect([...wings].sort((a, b) => a - b)).toEqual([0, 8]);
    expect([...bodies].sort((a, b) => a - b)).toEqual([8, 24]);
  });

  it('paints surface detail into tone and accent: frost on ice tops, strata on pillars', () => {
    const ice = draw(3, KIND.iceBoulder, 2, 2)[LOOK_OF[KIND.iceBoulder]];
    let top = 0, low = 0;
    for (let v = 0; v < ice.nv; v++) {
      const y = ice.pos[v * 3 + 1];
      if (y > 0.3) top = Math.max(top, ice.acc[v]);
      if (y < 0) low = Math.max(low, ice.acc[v]);
    }
    expect(top).toBeGreaterThan(0.5);
    expect(low).toBeLessThan(0.2);
    const p = draw(3, KIND.pillar, 1, 5)[LOOK_OF[KIND.pillar]];
    expect(new Set(Array.from(p.tone.subarray(0, p.nv)).map((x) => x.toFixed(2))).size).toBeGreaterThan(1);
  });

  it('reuses its buffers once they have grown', () => {
    const o = outs();
    genPiece(1, KIND.rock, 0, 0, 4, { y: 0.5, z: 0.8 }, false, o);
    const buf = o[0].pos;
    for (const g of o) g.reset();
    genPiece(2, KIND.rock, 0, 0, 4, { y: 0.5, z: 0.8 }, false, o);
    expect(o[0].pos).toBe(buf);
  });
});
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `npx vitest run tests/decor/gen.test.ts`
Expected: FAIL (`src/decor/gen.ts` does not exist).

- [ ] **Step 3: Write `src/decor/gen.ts`**

```ts
import { mulberry32 } from '../core/random';
import { TUNING as T } from '../data/tuning';
import { valueNoise3 } from '../world/noise';
import { KIND, KINDS } from './kinds';
import { BOX_W } from './shape';
import { THEMES, type Theme } from './themes';

const TAU = Math.PI * 2;

/** The drawn looks, one material each (procedural decor design, 4). */
export const STONE = 0, ICY = 1, METAL = 2, GLASSY = 3, LOOKS = 4;
/** A kind's body look. */
export const LOOK_OF: readonly number[] = KINDS.map((k) =>
  k.id === KIND.meteorite || k.id === KIND.wreck ? METAL
    : k.id === KIND.iceBoulder || k.id === KIND.iceSpike || k.id === KIND.stainedIce ? ICY
      : k.id === KIND.glass ? GLASSY : STONE);
/**
 * Each kind's accent colour (display hex), in KIND order: what `acc` mixes toward. Frost on ice, rust on meteorites
 * and concretions, pale strata on pillars, crust on vents and sulfur, salt stain on stained ice.
 */
export const ACCENT: readonly number[] = [
  0x2e2b28, 0x7a4326, 0xffffff, 0xffffff, 0x8f8a84, 0xd8b896, 0xe8e2d6, 0x5c6168, 0xf2e7a0, 0x3d434a, 0x55606e, 0x8a4b2a, 0xfff6c8, 0x7a4a2a,
];

/**
 * Growable vertex lists for one look: positions, normals, a tone (brightness, about 0.5 to 1.2) and an accent share
 * (0 to 1) per vertex, and triangles. Reused from piece to piece: reset() keeps the buffers.
 */
export class GeoOut {
  pos = new Float32Array(768);
  nrm = new Float32Array(768);
  tone = new Float32Array(256);
  acc = new Float32Array(256);
  idx = new Uint32Array(1536);
  nv = 0;
  ni = 0;

  reset(): void {
    this.nv = 0;
    this.ni = 0;
  }

  /** Adds a vertex with its tone and accent share; returns its index. */
  vert(x: number, y: number, z: number, tone = 1, acc = 0): number {
    if (this.nv === this.tone.length) this.grow();
    const v = this.nv++, p = v * 3;
    this.pos[p] = x;
    this.pos[p + 1] = y;
    this.pos[p + 2] = z;
    this.tone[v] = tone;
    this.acc[v] = acc;
    return v;
  }

  tri(a: number, b: number, c: number): void {
    if (this.ni + 3 > this.idx.length) {
      const idx = new Uint32Array(this.idx.length * 2);
      idx.set(this.idx);
      this.idx = idx;
    }
    this.idx[this.ni++] = a;
    this.idx[this.ni++] = b;
    this.idx[this.ni++] = c;
  }

  /** Area-weighted normals of the vertices from v0, from the triangles from i0. */
  normals(v0: number, i0: number): void {
    const p = this.pos, n = this.nrm, t = this.idx;
    n.fill(0, v0 * 3, this.nv * 3);
    for (let i = i0; i < this.ni; i += 3) {
      const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      n[a] += x; n[a + 1] += y; n[a + 2] += z;
      n[b] += x; n[b + 1] += y; n[b + 2] += z;
      n[c] += x; n[c + 1] += y; n[c + 2] += z;
    }
    for (let v = v0; v < this.nv; v++) {
      const q = v * 3, l = Math.hypot(n[q], n[q + 1], n[q + 2]) || 1;
      n[q] /= l;
      n[q + 1] /= l;
      n[q + 2] /= l;
    }
  }

  private grow(): void {
    const n = this.tone.length * 2, pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), tone = new Float32Array(n), acc = new Float32Array(n);
    pos.set(this.pos);
    nrm.set(this.nrm);
    tone.set(this.tone);
    acc.set(this.acc);
    this.pos = pos;
    this.nrm = nrm;
    this.tone = tone;
    this.acc = acc;
  }
}

// ---------- unit spheres: an icosahedron split 0, 1 and 2 times (outward, counter-clockwise faces) ----------

const PHI = (1 + Math.sqrt(5)) / 2;
const ICO_V = [-1, PHI, 0, 1, PHI, 0, -1, -PHI, 0, 1, -PHI, 0, 0, -1, PHI, 0, 1, PHI, 0, -1, -PHI, 0, 1, -PHI, PHI, 0, -1, PHI, 0, 1, -PHI, 0, -1, -PHI, 0, 1];
const ICO_T = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];

function unit(v: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < v.length; i += 3) {
    const l = Math.hypot(v[i], v[i + 1], v[i + 2]);
    out.push(v[i] / l, v[i + 1] / l, v[i + 2] / l);
  }
  return out;
}

/** Each triangle into four, the new vertices pushed out onto the sphere; the winding is kept. */
function split(s: { v: number[]; t: number[] }): { v: number[]; t: number[] } {
  const v = [...s.v], t: number[] = [], mid = new Map<number, number>();
  const at = (a: number, b: number): number => {
    const key = Math.min(a, b) * 65536 + Math.max(a, b), m = mid.get(key);
    if (m !== undefined) return m;
    const x = s.v[a * 3] + s.v[b * 3], y = s.v[a * 3 + 1] + s.v[b * 3 + 1], z = s.v[a * 3 + 2] + s.v[b * 3 + 2], l = Math.hypot(x, y, z);
    v.push(x / l, y / l, z / l);
    mid.set(key, v.length / 3 - 1);
    return v.length / 3 - 1;
  };
  for (let i = 0; i < s.t.length; i += 3) {
    const a = s.t[i], b = s.t[i + 1], c = s.t[i + 2], ab = at(a, b), bc = at(b, c), ca = at(c, a);
    t.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  return { v, t };
}

const S0 = { v: unit(ICO_V), t: ICO_T }, S1 = split(S0), S2 = split(S1);
/** Unit spheres by detail: 12, 42 and 162 vertices; 20, 80 and 320 triangles. */
export const SPHERES: readonly { v: Float32Array; t: Uint16Array }[] = [S0, S1, S2].map((s) => ({ v: Float32Array.from(s.v), t: Uint16Array.from(s.t) }));

/** A body's detail by the piece's size: 0 under look.detail[0] m, 1 under look.detail[1] m, else 2. */
export const detailOf = (size: number): number => (size < T.decor.look.detail[0] ? 0 : size < T.decor.look.detail[1] ? 1 : 2);

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---------- building blocks: rings round the y axis, in increasing angle (x toward z) ----------

/** n vertices round the y axis from angle a0, at radius rad(j, a) and height hy(j, a); returns the first index. */
function ring(out: GeoOut, n: number, a0: number, rad: (j: number, a: number) => number, hy: (j: number, a: number) => number, tone: number, acc = 0): number {
  const first = out.nv;
  for (let j = 0; j < n; j++) {
    const a = a0 + (j * TAU) / n, r = rad(j, a);
    out.vert(Math.cos(a) * r, hy(j, a), Math.sin(a) * r, tone, acc);
  }
  return first;
}

/** The side between a ring and the next one up (or in, for a lip), facing out. */
function band(out: GeoOut, a: number, b: number, n: number): void {
  for (let j = 0; j < n; j++) {
    const j1 = (j + 1) % n;
    out.tri(a + j, b + j, a + j1);
    out.tri(a + j1, b + j, b + j1);
  }
}

/** A fan from a top vertex c to a ring, facing up. */
function capTop(out: GeoOut, b: number, n: number, c: number): void {
  for (let j = 0; j < n; j++) out.tri(c, b + ((j + 1) % n), b + j);
}

/** Corner i of a box is (x1 if i & 1, y1 if i & 2, z1 if i & 4); two triangles a face, facing out. */
const BOX_FACES = [1, 3, 7, 1, 7, 5, 0, 6, 2, 0, 4, 6, 2, 6, 7, 2, 7, 3, 0, 1, 5, 0, 5, 4, 4, 5, 7, 4, 7, 6, 0, 2, 3, 0, 3, 1];
function box(out: GeoOut, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tone: number): number {
  const v = out.nv;
  for (let i = 0; i < 8; i++) out.vert(i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0, tone, 0);
  for (let i = 0; i < BOX_FACES.length; i += 3) out.tri(v + BOX_FACES[i], v + BOX_FACES[i + 1], v + BOX_FACES[i + 2]);
  return v;
}

/** A six-sided crystal from (bx, by, bz) along (dx, dy, dz): a prism to 70% of its length, then a point. 13 vertices. */
function prism(out: GeoOut, bx: number, by: number, bz: number, dx: number, dy: number, dz: number, len: number, rad: number): void {
  const l = Math.hypot(dx, dy, dz), v0 = out.nv, i0 = out.ni;
  dx /= l;
  dy /= l;
  dz /= l;
  // u across the axis and w = u × d, so (u, d, w) turn as (x, y, z) do and the rings face out.
  let ux = Math.abs(dy) < 0.9 ? dz : 0, uy = Math.abs(dy) < 0.9 ? 0 : -dz, uz = Math.abs(dy) < 0.9 ? -dx : dy;
  const ul = Math.hypot(ux, uy, uz);
  ux /= ul;
  uy /= ul;
  uz /= ul;
  const wx = uy * dz - uz * dy, wy = uz * dx - ux * dz, wz = ux * dy - uy * dx;
  for (let k = 0; k < 2; k++) {
    const t = k === 0 ? 0 : 0.7 * len, rr = k === 0 ? rad : 0.9 * rad;
    for (let j = 0; j < 6; j++) {
      const a = (j * TAU) / 6, c = Math.cos(a) * rr, s = Math.sin(a) * rr;
      out.vert(bx + dx * t + ux * c + wx * s, by + dy * t + uy * c + wy * s, bz + dz * t + uz * c + wz * s, k === 0 ? 0.8 : 1.1, 0);
    }
  }
  const tip = out.vert(bx + dx * len, by + dy * len, bz + dz * len, 1.2, 0);
  band(out, v0, v0 + 6, 6);
  for (let j = 0; j < 6; j++) out.tri(v0 + 6 + j, tip, v0 + 6 + ((j + 1) % 6));
  out.normals(v0, i0);
}

/** n from a theme's [least, most] parts. */
const partsOf = (r: () => number, th: Theme): number => th.parts[0] + Math.floor(r() * (th.parts[1] - th.parts[0] + 1));

// ---------- the kinds ----------

/**
 * A rock look: a sphere pushed out and in by noise (lump), pitted (meteorites), cut flat by planes (cuts, from detail 1),
 * cracked (dark tone along planes through it), frosted toward the top (frost) or spotted (rust, crust), then squashed to
 * its axes. Wind-rounded worlds halve the lumps and cuts.
 */
function rockLook(r: () => number, nz: number, th: Theme, detail: number, ax: { y: number; z: number }, round: boolean, kind: number, out: GeoOut): void {
  const s = SPHERES[detail], v0 = out.nv, i0 = out.ni, k = round ? 0.5 : 1;
  const lump = th.lump * k, cuts = detail === 0 ? 0 : Math.round(th.cuts * k);
  const planes: number[] = [], cracks: number[] = [], pits: number[] = [];
  for (let c = 0; c < cuts; c++) {
    const a = r() * TAU, e = (r() - 0.3) * 0.9, ce = Math.cos(e);
    planes.push(Math.cos(a) * ce, Math.sin(e), Math.sin(a) * ce, 0.8 + 0.12 * r());
  }
  for (let c = 0; c < th.cracks; c++) {
    const a = r() * TAU, e = (r() - 0.5) * 1.2, ce = Math.cos(e);
    cracks.push(Math.cos(a) * ce, Math.sin(e), Math.sin(a) * ce, (r() - 0.5) * 0.6);
  }
  for (let c = 0; c < th.pits; c++) {
    const a = r() * TAU, e = r() * 1.2 - 0.2, ce = Math.cos(e);
    pits.push(Math.cos(a) * ce, Math.sin(e), Math.sin(a) * ce, 0.2 + 0.15 * r(), 0.05 + 0.06 * r());
  }
  const spots = kind === KIND.meteorite || kind === KIND.sulfur ? 0.5 : 0;
  for (let i = 0; i < s.v.length; i += 3) {
    let x = s.v[i], y = s.v[i + 1], z = s.v[i + 2], tone = 0.9 + 0.2 * valueNoise3(x * 4, y * 4, z * 4, nz + 7), acc = 0;
    for (let c = 0; c < pits.length; c += 5) {
      const d = Math.hypot(x - pits[c], y - pits[c + 1], z - pits[c + 2]);
      if (d >= pits[c + 3]) continue;
      const sink = 1 - pits[c + 4] * (1 - d / pits[c + 3]);
      x *= sink;
      y *= sink;
      z *= sink;
      tone *= 0.75;
    }
    const n = 1 + lump * (2 * valueNoise3(x * th.freq + 3.1, y * th.freq, z * th.freq, nz) - 1);
    x *= n;
    y *= n;
    z *= n;
    for (let c = 0; c < planes.length; c += 4) {
      const d = x * planes[c] + y * planes[c + 1] + z * planes[c + 2] - planes[c + 3];
      if (d <= 0) continue;
      x -= d * planes[c];
      y -= d * planes[c + 1];
      z -= d * planes[c + 2];
      tone *= 0.97;
    }
    for (let c = 0; c < cracks.length; c += 4) if (Math.abs(x * cracks[c] + y * cracks[c + 1] + z * cracks[c + 2] - cracks[c + 3]) < 0.06) tone *= 0.55;
    if (th.frost > 0) acc = th.frost * smooth(0.05, 0.6, y + 0.3 * (valueNoise3(x * 3, y * 7, z * 3, nz + 11) - 0.5));
    if (spots > 0) acc = Math.max(acc, spots * smooth(0.62, 0.8, valueNoise3(x * 3, y * 3, z * 3, nz + 13)));
    out.vert(x, y * ax.y, z * ax.z, tone, acc);
  }
  for (let i = 0; i < s.t.length; i += 3) out.tri(v0 + s.t[i], v0 + s.t[i + 1], v0 + s.t[i + 2]);
  out.normals(v0, i0);
}

/**
 * A geode half: a dome, its lumps only inward, cut flat through the group's middle (side 0 is the +x half, cut at
 * x = −0.57), the cut face dark and cracked, with 2 to 9 crystals standing out of it (glassy).
 */
function geode(r: () => number, nz: number, th: Theme, detail: number, side: number, shell: GeoOut, gems: GeoOut): void {
  const s = SPHERES[detail], v0 = shell.nv, i0 = shell.ni, sign = side === 0 ? 1 : -1, cut = 0.57, cracks: number[] = [];
  for (let c = 0; c < th.cracks; c++) cracks.push(r() * TAU, (r() - 0.5) * 0.6);
  for (let i = 0; i < s.v.length; i += 3) {
    const k = 1 - th.lump * valueNoise3(s.v[i] * 2.2 + 1, s.v[i + 1] * 2.2, s.v[i + 2] * 2.2, nz);
    let x = s.v[i] * k;
    const y = Math.max(0, s.v[i + 1] * k), z = s.v[i + 2] * k, flat = sign > 0 ? x < -cut : x > cut;
    if (flat) x = -sign * cut;
    let tone = flat ? 0.55 : 0.9 + 0.2 * valueNoise3(x * 4, y * 4, z * 4, nz + 7);
    for (let c = 0; c < cracks.length; c += 2) if (Math.abs(Math.cos(cracks[c]) * y + Math.sin(cracks[c]) * z - cracks[c + 1]) < 0.05) tone *= 0.6;
    shell.vert(x, y, z, tone, flat ? 0.6 : 0);
  }
  for (let i = 0; i < s.t.length; i += 3) shell.tri(v0 + s.t[i], v0 + s.t[i + 1], v0 + s.t[i + 2]);
  shell.normals(v0, i0);
  for (let c = 0, n = partsOf(r, th); c < n; c++) {
    const by = 0.12 + 0.33 * r(), bz = (r() - 0.5) * 0.6;
    prism(gems, -sign * cut, by, bz, -sign, (r() - 0.5) * 0.4, (r() - 0.5) * 0.4, 0.05 + 0.05 * r(), 0.025 + 0.025 * r());
  }
}

/** Ice blades in a fan: the first upright in the middle, the rest round it, each tip inside the cone; frost toward the tips. */
function spikes(r: () => number, th: Theme, out: GeoOut): void {
  const n = partsOf(r, th), v0 = out.nv, i0 = out.ni, a0 = r() * TAU;
  for (let j = 0; j < n; j++) {
    const a = a0 + (j * TAU) / n + (r() - 0.5) * 0.6, rho = j === 0 ? 0 : 0.25 + 0.35 * r(), w = 0.1 + 0.12 * r(), d = 0.05;
    const h = j === 0 ? 0.97 : Math.min(0.97 - 0.3 * rho, 0.5 + 0.45 * r());
    const rx = Math.cos(a), rz = Math.sin(a), cx = rx * rho, cz = rz * rho, c0 = out.nv;
    // Corners in increasing angle round the blade's middle, across (radial) and along (tangent) the blade.
    for (let q = 0; q < 4; q++) {
      const f = Math.PI / 4 + (q * Math.PI) / 2, u = Math.sign(Math.cos(f)) * d, v = Math.sign(Math.sin(f)) * w;
      out.vert(cx + rx * u - rz * v, -0.05, cz + rz * u + rx * v, 0.85, 0);
    }
    const tip = out.vert(rx * rho * 0.3, h, rz * rho * 0.3, 1.1, th.frost);
    for (let q = 0; q < 4; q++) out.tri(c0 + q, tip, c0 + ((q + 1) % 4));
    out.tri(c0, c0 + 1, c0 + 2);
    out.tri(c0, c0 + 2, c0 + 3);
  }
  out.normals(v0, i0);
}

/** A wind pillar's stem: 8 to 12 sides, tapering to 0.8, its strata as rings alternately cut in (darker) and paler. */
function pillar(nz: number, th: Theme, detail: number, out: GeoOut): void {
  const n = 8 + 2 * detail, rings = 2 * th.bands, v0 = out.nv, i0 = out.ni;
  let prev = -1;
  for (let m = 0; m <= rings; m++) {
    const y = m === 0 ? -0.05 : m / rings, notch = m % 2 === 1 ? 0.9 : 1, pale = Math.floor(m / 2) % 2 === 1 ? 0.35 : 0;
    const at = ring(out, n, 0, (_j, a) => (1 - 0.2 * Math.max(0, y)) * notch * (1 - th.lump * valueNoise3(Math.cos(a) * 2, y * 3, Math.sin(a) * 2, nz)), () => y, m % 2 === 1 ? 0.8 : 1, pale);
    if (prev >= 0) band(out, prev, at, n);
    prev = at;
  }
  capTop(out, prev, n, out.vert(0, 1, 0, 1, 0));
  out.normals(v0, i0);
}

/** A basalt column: a six-sided prism with corners 90 to 100% out, 0 to 2 dark crack rings, a chamfered top tilted by its theme. */
function basalt(r: () => number, th: Theme, out: GeoOut): void {
  const v0 = out.nv, i0 = out.ni, a0 = r() * (TAU / 6), corner = [0, 1, 2, 3, 4, 5].map(() => 0.9 + 0.1 * r());
  const tilt = 0.03 * th.cuts * r(), face = r() * TAU, top = (a: number) => 1 - (tilt * (1 + Math.cos(a - face))) / 2;
  const cracks: number[] = [];
  for (let c = 0; c < th.cracks; c++) cracks.push(0.2 + 0.6 * r());
  cracks.sort((a, b) => a - b);
  let prev = ring(out, 6, a0, (j) => corner[j], () => -0.05, 0.9);
  for (const y of cracks) {
    const at = ring(out, 6, a0, (j) => corner[j] * 0.97, () => y, 0.6);
    band(out, prev, at, 6);
    prev = at;
  }
  const bevel = ring(out, 6, a0, (j) => corner[j], (_j, a) => top(a) - 0.05, 1);
  band(out, prev, bevel, 6);
  const rim = ring(out, 6, a0, (j) => corner[j] * 0.88, (_j, a) => top(a), 1.1);
  band(out, bevel, rim, 6);
  capTop(out, rim, 6, out.vert(0, 1 - tilt / 2, 0, 1.1, 0));
  out.normals(v0, i0);
}

/** A gas vent: a mound, a crusted rim and a dark crater floor. 49 vertices. */
function vent(nz: number, th: Theme, out: GeoOut): void {
  const v0 = out.nv, i0 = out.ni, n = 12, lump = (a: number, y: number) => 1 - th.lump * valueNoise3(Math.cos(a) * 2, y * 2, Math.sin(a) * 2, nz);
  const base = ring(out, n, 0, (_j, a) => lump(a, 0), () => -0.05, 0.9);
  const mid = ring(out, n, 0, (_j, a) => 0.66 * lump(a, 0.45), () => 0.45, 0.95, 0.3);
  const rim = ring(out, n, 0, (_j, a) => 0.32 * lump(a, 0.9), () => 0.9, 1, 1);
  const inner = ring(out, n, 0, () => 0.24, () => 0.84, 0.8, 1);
  band(out, base, mid, n);
  band(out, mid, rim, n);
  band(out, rim, inner, n);
  capTop(out, inner, n, out.vert(0, 0.6, 0, 0.45, 0));
  out.normals(v0, i0);
}

/** An iron concretion: 1 to 4 fused balls inside its dome, the first the largest, with rust spots. */
function concretion(r: () => number, nz: number, th: Theme, out: GeoOut): void {
  const s = SPHERES[0], v0 = out.nv, i0 = out.ni;
  for (let b = 0, n = partsOf(r, th); b < n; b++) {
    const rad = b === 0 ? 0.62 : 0.22 + 0.16 * r(), a = r() * TAU, y = b === 0 ? 0.35 : 0.45 * rad;
    const far = b === 0 ? 0 : Math.min(0.4 + 0.2 * r(), Math.sqrt(Math.max(0, (0.98 - rad) ** 2 - y * y)));
    const cx = Math.cos(a) * far, cz = Math.sin(a) * far, first = out.nv;
    for (let i = 0; i < s.v.length; i += 3) {
      const x = s.v[i], yy = s.v[i + 1], z = s.v[i + 2], k = rad * (1 - th.lump * valueNoise3(x * 2 + b, yy * 2, z * 2, nz));
      out.vert(cx + x * k, y + yy * k, cz + z * k, 0.9 + 0.2 * valueNoise3(x * 5, yy * 5, z * 5, nz + b), 0.6 * smooth(0.6, 0.8, valueNoise3(x * 3, yy * 3, z * 3, nz + 17 + b)));
    }
    for (let i = 0; i < s.t.length; i += 3) out.tri(first + s.t[i], first + s.t[i + 1], first + s.t[i + 2]);
  }
  out.normals(v0, i0);
}

/** An old probe: a dented body; half have an antenna on the −x end (metal), 60% a folded solar wing on the +z side (glassy). */
function wreck(r: () => number, body: GeoOut, glassy: GeoOut): void {
  const v0 = body.nv, i0 = body.ni, W = BOX_W;
  box(body, -0.9, 0, -0.78 * W, 0.9, 0.96, 0.78 * W, 0.95);
  for (const c of [2, 3, 6, 7]) {
    const p = (v0 + c) * 3;
    body.pos[p] *= 1 - 0.05 * r();
    body.pos[p + 1] -= 0.04 * r();
    body.pos[p + 2] *= 1 - 0.05 * r();
  }
  if (r() < 0.5) {
    box(body, -0.98, 0.3, -0.02, -0.94, 0.98, 0.02, 0.8);
    box(body, -0.99, 0.92, -0.08, -0.9, 1, 0.08, 1.1);
  }
  body.normals(v0, i0);
  if (r() < 0.6) {
    const g0 = glassy.nv, gi = glassy.ni;
    box(glassy, -0.85, 0.15, 0.84 * W, 0.5, 0.85, 0.97 * W, 1);
    glassy.normals(g0, gi);
  }
}

/**
 * Draws one piece in unit space into `outs` by look (procedural decor design, 1 and 3), from its own seed, its kind,
 * its area's theme, its side (a geode's half), its size (the detail) and, for a rock look, its axes. Appends; the
 * caller resets the outs.
 */
export function genPiece(seed: number, kind: number, theme: number, side: number, size: number, ax: { y: number; z: number }, round: boolean, outs: readonly GeoOut[]): void {
  const r = mulberry32(seed ^ 0x2545f491), nz = seed & 0xffff, th = THEMES[kind][theme & 3], d = detailOf(size), out = outs[LOOK_OF[kind]];
  if (KINDS[kind].rockLook) return rockLook(r, nz, th, d, ax, round, kind, out);
  switch (kind) {
    case KIND.iceSpike: return spikes(r, th, out);
    case KIND.geode: return geode(r, nz, th, d, side, out, outs[GLASSY]);
    case KIND.pillar: return pillar(nz, th, d, out);
    case KIND.basalt: return basalt(r, th, out);
    case KIND.vent: return vent(nz, th, out);
    case KIND.concretion: return concretion(r, nz, th, out);
    default: return wreck(r, out, outs[GLASSY]);
  }
}
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `npx vitest run tests/decor/gen.test.ts`
Expected: PASS. Run `npx tsc --noEmit`: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/decor/gen.ts tests/decor/gen.test.ts
git commit -m "feat(decor): a shape generator that grows every piece from its own seed and its area's theme"
```

---

### Task 4: Placing and merging pieces

**Files:**
- Create: `src/decor/mesh.ts`
- Test: `tests/decor/mesh.test.ts` (new)

**Interfaces:**
- Consumes: `GeoOut`, `LOOKS`, `genPiece` (Task 3); `axesOf`, `pieceSeed`, `sideOf`, `themeOf` (Task 2); `pieceQuat`, floats (`src/decor/shape.ts`).
- Produces:

```ts
// src/decor/mesh.ts
export interface Painter { base(kind: number): readonly number[]; accent(kind: number): readonly number[] }   // linear RGB
export class MeshOut {
  pos: Float32Array; nrm: Int8Array; col: Uint8Array; idx: Uint32Array; nv: number; ni: number;
  readonly ids: number[]; readonly xz: number[]; readonly vs: number[]; readonly vc: number[]; readonly is: number[]; readonly ic: number[];
  add(id: number, mx: number, mz: number, g: GeoOut, px: number, py: number, pz: number, q: ArrayLike<number>, sx: number, sy: number, sz: number, base: readonly number[], accent: readonly number[], shade: number): void;
  append(o: MeshOut, keep: (id: number) => boolean): void;
}
export const newOuts: () => MeshOut[];
export function joinOuts(parts: Iterable<readonly MeshOut[]>, keep: (id: number) => boolean): MeshOut[];
export function anchorOf(a: ArrayLike<number>, o: number, out: number[]): number[];
export function drawPiece(a: ArrayLike<number>, o: number, id: number, seed: number, round: boolean, paint: Painter, turn: ArrayLike<number> | null, outs: readonly MeshOut[], local?: boolean): void;
export function drawPieces(data: Float32Array, ids: ArrayLike<number>, seed: number, round: boolean, paint: Painter, turn: ((i: number) => ArrayLike<number> | null) | null, outs: readonly MeshOut[]): void;
```

A piece is placed exactly as `pieceMatrix` places an instance: a rock look at (X, CY, Z) scaled by SIZE / 2, turned by
its tilt and yaw; any other kind on its foot (X, Y + LIFT, Z) scaled (R, H, R), turned by its yaw. `turn` overrides
the turn (a rolled piece). `local` draws it scaled only, at the origin, for a rolling piece's own mesh.

- [ ] **Step 1: Write the failing tests**

Create `tests/decor/mesh.test.ts`:

```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GeoOut, LOOKS, LOOK_OF, genPiece } from '../../src/decor/gen';
import { KIND, KINDS } from '../../src/decor/kinds';
import { anchorOf, drawPiece, joinOuts, newOuts, type Painter } from '../../src/decor/mesh';
import { KIND_AT, SIZE } from '../../src/decor/shape';
import { axesOf, pieceSeed, shapeCode, sideOf, themeOf } from '../../src/decor/themes';
import { pieceMatrix } from '../../src/render/decorView';

const paint: Painter = { base: () => [0.5, 0.5, 0.5], accent: () => [1, 1, 1] };
/** x, y, z, r, h, lift, yaw, tilt, shade, kind, shape, group, size, cy. */
const rock = Float32Array.from([10, 2, 20, 0.6, 0.5, 0, 0.7, 0.3, 1.1, KIND.rock, shapeCode(0, 2), 0, 1.4, 2.2]);
const column = Float32Array.from([5, 1, 6, 0.4, 3, 0, 1.2, 0.5, 0.9, KIND.basalt, shapeCode(0, 1), 0, 3, 1]);

describe('placing generated pieces (procedural decor design, 4)', () => {
  it('places a piece as the instanced drawing does: the same matrix on its unit shape', () => {
    for (const a of [rock, column]) {
      const outs = newOuts(), unit = Array.from({ length: LOOKS }, () => new GeoOut()), kind = a[KIND_AT];
      drawPiece(a, 0, 77, 9, false, paint, null, outs);
      genPiece(pieceSeed(9, 77), kind, themeOf(a, 0), sideOf(a, 0), a[SIZE], KINDS[kind].rockLook ? axesOf(a, 0) : { y: 1, z: 1 }, false, unit);
      const m = pieceMatrix(a, 0, null, new THREE.Matrix4()), g = unit[LOOK_OF[kind]], o = outs[LOOK_OF[kind]], v = new THREE.Vector3();
      expect(o.nv).toBe(g.nv);
      for (let i = 0; i < g.nv; i++) {
        v.set(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]).applyMatrix4(m);
        expect(o.pos[i * 3]).toBeCloseTo(v.x, 4);
        expect(o.pos[i * 3 + 1]).toBeCloseTo(v.y, 4);
        expect(o.pos[i * 3 + 2]).toBeCloseTo(v.z, 4);
      }
    }
  });

  it('joins squares, leaving out pieces that are gone, each triangle still on its own vertices', () => {
    const a = newOuts(), b = newOuts();
    drawPiece(rock, 0, 1, 9, false, paint, null, a);
    drawPiece(column, 0, 2, 9, false, paint, null, b);
    const stone = joinOuts([a, b], () => true)[0];
    expect(stone.ids).toEqual([1, 2]);
    expect(stone.xz).toEqual([10, 20, 5, 6]);
    expect(stone.is[1]).toBe(a[0].ni);
    expect(Math.min(...stone.idx.subarray(stone.is[1], stone.is[1] + stone.ic[1]))).toBe(stone.vs[1]);
    const kept = joinOuts([a, b], (id) => id === 2)[0];
    expect(kept.ids).toEqual([2]);
    expect(kept.nv).toBe(b[0].nv);
    expect(Array.from(kept.idx.subarray(0, kept.ni))).toEqual(Array.from(b[0].idx.subarray(0, b[0].ni)));
  });

  it('colours each vertex from its kind, shade and tone, and keeps normals unit length', () => {
    const outs = newOuts();
    drawPiece(column, 0, 2, 9, false, paint, null, outs);
    const o = outs[0];
    for (let v = 0; v < o.nv; v++) {
      const n = Math.hypot(o.nrm[v * 3], o.nrm[v * 3 + 1], o.nrm[v * 3 + 2]) / 127;
      expect(n).toBeGreaterThan(0.95);
      expect(n).toBeLessThan(1.05);
    }
    // Base 0.5 × shade 0.9 × a basalt tone of 0.6 to 1.1, and no accent on basalt.
    expect(Math.min(...o.col.subarray(0, o.nv * 3))).toBeGreaterThanOrEqual(Math.floor(0.5 * 0.9 * 0.6 * 255) - 1);
    expect(Math.max(...o.col.subarray(0, o.nv * 3))).toBeLessThanOrEqual(Math.ceil(0.5 * 0.9 * 1.1 * 255) + 1);
  });

  it('draws a piece in its own frame for a rolling mesh: scaled, not turned or moved', () => {
    const outs = newOuts();
    drawPiece(rock, 0, 1, 9, false, paint, null, outs, true);
    expect(anchorOf(rock, 0, [0, 0, 0])).toEqual([10, expect.closeTo(2.2, 5), 20]);
    let most = 0;
    for (let i = 0; i < outs[0].nv * 3; i++) most = Math.max(most, Math.abs(outs[0].pos[i]));
    expect(most).toBeLessThanOrEqual(0.7 * 1.25 + 1e-6);
  });
});
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `npx vitest run tests/decor/mesh.test.ts`
Expected: FAIL (`src/decor/mesh.ts` does not exist).

- [ ] **Step 3: Write `src/decor/mesh.ts`**

```ts
import { GeoOut, LOOKS, genPiece } from './gen';
import { KINDS } from './kinds';
import { CY, H, KIND_AT, LIFT, R, SHADE, SIZE, STRIDE, X, Y, Z, pieceQuat } from './shape';
import { axesOf, pieceSeed, sideOf, themeOf } from './themes';

/** A kind's colours in linear RGB (0 to 1): its body and its accent. */
export interface Painter {
  base(kind: number): readonly number[];
  accent(kind: number): readonly number[];
}

const q8 = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 255);
const n8 = (v: number): number => Math.round(Math.min(1, Math.max(-1, v)) * 127);

/**
 * Pieces of one look placed in the world (procedural decor design, 4): positions, 8-bit normals and colours,
 * triangles, and per piece its id, its middle (x, z), its vertex range (vs, vc) and its index range (is, ic).
 */
export class MeshOut {
  pos = new Float32Array(3072);
  nrm = new Int8Array(3072);
  col = new Uint8Array(3072);
  idx = new Uint32Array(6144);
  nv = 0;
  ni = 0;
  readonly ids: number[] = [];
  readonly xz: number[] = [];
  readonly vs: number[] = [];
  readonly vc: number[] = [];
  readonly is: number[] = [];
  readonly ic: number[] = [];

  /**
   * Appends a unit-space part, scaled by (sx, sy, sz), turned by the quaternion q and moved to (px, py, pz); coloured
   * base × shade × tone, mixed toward accent by its accent share; recorded under id with its middle (mx, mz).
   */
  add(id: number, mx: number, mz: number, g: GeoOut, px: number, py: number, pz: number, q: ArrayLike<number>,
    sx: number, sy: number, sz: number, base: readonly number[], accent: readonly number[], shade: number): void {
    this.room(g.nv, g.ni);
    const v0 = this.nv, i0 = this.ni, qx = q[0], qy = q[1], qz = q[2], qw = q[3];
    for (let v = 0; v < g.nv; v++) {
      const s = v * 3, d = (v0 + v) * 3;
      // Position: scale, then turn (v + w·t + q × t with t = 2 q × v), then move.
      let x = g.pos[s] * sx, y = g.pos[s + 1] * sy, z = g.pos[s + 2] * sz;
      let tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
      this.pos[d] = x + qw * tx + (qy * tz - qz * ty) + px;
      this.pos[d + 1] = y + qw * ty + (qz * tx - qx * tz) + py;
      this.pos[d + 2] = z + qw * tz + (qx * ty - qy * tx) + pz;
      // Normal: divided by the scale, normalised, turned.
      x = g.nrm[s] / sx;
      y = g.nrm[s + 1] / sy;
      z = g.nrm[s + 2] / sz;
      const l = Math.hypot(x, y, z) || 1;
      x /= l;
      y /= l;
      z /= l;
      tx = 2 * (qy * z - qz * y);
      ty = 2 * (qz * x - qx * z);
      tz = 2 * (qx * y - qy * x);
      this.nrm[d] = n8(x + qw * tx + (qy * tz - qz * ty));
      this.nrm[d + 1] = n8(y + qw * ty + (qz * tx - qx * tz));
      this.nrm[d + 2] = n8(z + qw * tz + (qx * ty - qy * tx));
      const t = g.tone[v] * shade, a = g.acc[v];
      this.col[d] = q8(base[0] * t * (1 - a) + accent[0] * a);
      this.col[d + 1] = q8(base[1] * t * (1 - a) + accent[1] * a);
      this.col[d + 2] = q8(base[2] * t * (1 - a) + accent[2] * a);
    }
    for (let i = 0; i < g.ni; i++) this.idx[i0 + i] = g.idx[i] + v0;
    this.nv += g.nv;
    this.ni += g.ni;
    this.ids.push(id);
    this.xz.push(mx, mz);
    this.vs.push(v0);
    this.vc.push(g.nv);
    this.is.push(i0);
    this.ic.push(g.ni);
  }

  /** Copies the pieces of another list that `keep` keeps, their triangles moved onto their new vertex range. */
  append(o: MeshOut, keep: (id: number) => boolean): void {
    for (let k = 0; k < o.ids.length; k++) {
      if (!keep(o.ids[k])) continue;
      const vs = o.vs[k], vc = o.vc[k], is = o.is[k], ic = o.ic[k];
      this.room(vc, ic);
      const v0 = this.nv, shift = v0 - vs;
      this.pos.set(o.pos.subarray(vs * 3, (vs + vc) * 3), v0 * 3);
      this.nrm.set(o.nrm.subarray(vs * 3, (vs + vc) * 3), v0 * 3);
      this.col.set(o.col.subarray(vs * 3, (vs + vc) * 3), v0 * 3);
      for (let i = 0; i < ic; i++) this.idx[this.ni + i] = o.idx[is + i] + shift;
      this.ids.push(o.ids[k]);
      this.xz.push(o.xz[2 * k], o.xz[2 * k + 1]);
      this.vs.push(v0);
      this.vc.push(vc);
      this.is.push(this.ni);
      this.ic.push(ic);
      this.nv += vc;
      this.ni += ic;
    }
  }

  private room(nv: number, ni: number): void {
    if ((this.nv + nv) * 3 > this.pos.length) {
      const n = Math.max(this.pos.length * 2, (this.nv + nv) * 3), pos = new Float32Array(n), nrm = new Int8Array(n), col = new Uint8Array(n);
      pos.set(this.pos);
      nrm.set(this.nrm);
      col.set(this.col);
      this.pos = pos;
      this.nrm = nrm;
      this.col = col;
    }
    if (this.ni + ni > this.idx.length) {
      const idx = new Uint32Array(Math.max(this.idx.length * 2, this.ni + ni));
      idx.set(this.idx);
      this.idx = idx;
    }
  }
}

/** One empty list per look. */
export const newOuts = (): MeshOut[] => Array.from({ length: LOOKS }, () => new MeshOut());

/** The lists of several squares joined, look by look, leaving out the pieces `keep` refuses (broken, moved away). */
export function joinOuts(parts: Iterable<readonly MeshOut[]>, keep: (id: number) => boolean): MeshOut[] {
  const outs = newOuts();
  for (const p of parts) for (let l = 0; l < LOOKS; l++) outs[l].append(p[l], keep);
  return outs;
}

/** Where a piece's unit shape is anchored: a rock look's drawn middle, any other kind's foot. */
export function anchorOf(a: ArrayLike<number>, o: number, out: number[]): number[] {
  out[0] = a[o + X];
  out[1] = KINDS[a[o + KIND_AT]].rockLook ? a[o + CY] : a[o + Y] + a[o + LIFT];
  out[2] = a[o + Z];
  return out;
}

const SCRATCH = Array.from({ length: LOOKS }, () => new GeoOut());
const QUAT: [number, number, number, number] = [0, 0, 0, 1], IDENT = [0, 0, 0, 1], AT = [0, 0, 0], AX = { y: 1, z: 1 };

/** Generates the piece at offset o (id `id`) and places it into `outs` by look (procedural decor design, 4). */
export function drawPiece(a: ArrayLike<number>, o: number, id: number, seed: number, round: boolean, paint: Painter,
  turn: ArrayLike<number> | null, outs: readonly MeshOut[], local = false): void {
  for (const s of SCRATCH) s.reset();
  const kind = a[o + KIND_AT], rock = KINDS[kind].rockLook;
  genPiece(pieceSeed(seed, id), kind, themeOf(a, o), sideOf(a, o), a[o + SIZE], rock ? axesOf(a, o) : AX, round, SCRATCH);
  const q = local ? IDENT : turn ?? pieceQuat(a, o, QUAT);
  if (local) AT[0] = AT[1] = AT[2] = 0;
  else anchorOf(a, o, AT);
  const sx = rock ? a[o + SIZE] / 2 : a[o + R], sy = rock ? a[o + SIZE] / 2 : a[o + H];
  for (let look = 0; look < LOOKS; look++) {
    const g = SCRATCH[look];
    if (g.ni) outs[look].add(id, a[o + X], a[o + Z], g, AT[0], AT[1], AT[2], q, sx, sy, sx, paint.base(kind), paint.accent(kind), a[o + SHADE]);
  }
}

/** Every piece of a list (STRIDE floats each, with its ids), each with its own turn when `turn` gives one. */
export function drawPieces(data: Float32Array, ids: ArrayLike<number>, seed: number, round: boolean, paint: Painter,
  turn: ((i: number) => ArrayLike<number> | null) | null, outs: readonly MeshOut[]): void {
  for (let i = 0; i < ids.length; i++) drawPiece(data, i * STRIDE, ids[i], seed, round, paint, turn ? turn(i) : null, outs);
}
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `npx vitest run tests/decor/mesh.test.ts tests/decor/gen.test.ts`
Expected: PASS. Run `npx tsc --noEmit`: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/decor/mesh.ts tests/decor/mesh.test.ts
git commit -m "feat(decor): place generated pieces in the world and merge them by look"
```

---

### Task 5: Drawing: a themed pool far, unique merged meshes near, rolling pieces on their own

**Files:**
- Modify: `src/render/decorView.ts`, `src/render/rocks.ts`, `src/decor/shape.ts`, `src/decor/field.ts`, `src/scene/planetScene.ts`
- Test: `tests/render/decorView.test.ts`, `tests/render/rocks.test.ts`, `tests/decor/shape.test.ts`, `tests/scene/decorDraw.test.ts` (new)

**Interfaces:**
- Consumes: `GeoOut`, `LOOK_OF`, `LOOKS`, `ACCENT`, `genPiece` (Task 3); `MeshOut`, `Painter`, `drawPiece`, `drawPieces`, `newOuts` (Task 4); `THEMES`, `themeOf`, `sideOf` (Task 2).
- Produces:

```ts
// src/render/decorView.ts
export interface DecorKit { seed: number; round: boolean; pool: Map<string, THREE.BufferGeometry>; materials: THREE.MeshStandardMaterial[]; depth: THREE.MeshDepthMaterial | null; paint: Painter; dispose(): void }
/** A drawn mesh: instanced (ranges null) or merged (ranges: index start and count per piece), with its pieces' ids and middles. */
export interface DecorMesh { mesh: THREE.Mesh; ids: Float64Array; xz: Float32Array; ranges: Uint32Array | null }
export function createDecorKit(seed: number, typeId: PlanetTypeId, world: WorldUniforms): DecorKit;
export function geometryKey(a: ArrayLike<number>, o: number): string;   // `${kind}:${theme}:${side}:${detail}`
export function pieceMatrix(a: ArrayLike<number>, o: number, q: ArrayLike<number> | null, out: THREE.Matrix4): THREE.Matrix4;
export function buildDecorMeshes(data: Float32Array, ids: Float64Array, kit: DecorKit, minSize: number): DecorMesh[];
export function buildUniqueMeshes(outs: readonly MeshOut[], kit: DecorKit): DecorMesh[];
export function buildLooseMeshes(decor: DecorField, kit: DecorKit, x?: number, z?: number, range?: number, skip?: (id: number) => boolean): DecorMesh[];
export function hideInstance(meshes: readonly DecorMesh[], id: number): boolean;
export function rollingMesh(a: ArrayLike<number>, o: number, id: number, kit: DecorKit): THREE.Group;
export function disposeDecorMesh(d: DecorMesh): void;
export function disposeRolling(g: THREE.Group): void;
export class VentPuffs { /* unchanged */ }
// src/render/rocks.ts keeps only: export { chaosStrength, densityAt, rimStrength, type RockSite, type SiteFn } from '../decor/density';
// src/decor/shape.ts: rockAxes is gone.
// src/decor/field.ts
class DecorField { isRolling(id: number): boolean }
// src/scene/planetScene.ts (private): rolling: Map<number, THREE.Group>; freeRolling(): void
```

The near ring (ring-0 chunks and the small pass near you) and the moved layer are drawn unique and merged; the middle
and far rings from the pool. A chunk's squares are generated one at a time as they join, inside today's frame budget.

- [ ] **Step 1: Write the failing tests**

Replace `tests/render/decorView.test.ts` with:

```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DecorField } from '../../src/decor/field';
import { KIND } from '../../src/decor/kinds';
import { drawPieces, newOuts } from '../../src/decor/mesh';
import type { DecorWorld } from '../../src/decor/scatter';
import { STRIDE } from '../../src/decor/shape';
import { shapeCode } from '../../src/decor/themes';
import { REGOLITH } from '../../src/geology/materials';
import {
  buildDecorMeshes, buildLooseMeshes, buildUniqueMeshes, createDecorKit, disposeDecorMesh, geometryKey, hideInstance, pieceMatrix,
  rollingMesh, type DecorMesh,
} from '../../src/render/decorView';
import { WORLD_LOOKS } from '../../src/render/presets';
import { createWorldUniforms } from '../../src/render/terrainMaterial';

/** x, y, z, r, h, lift, yaw, tilt, shade, kind, shape, group, size, cy. */
const rows = (...p: number[][]) => Float32Array.from(p.flat());
const rock = (x: number, size: number, theme = 0) => [x, 0, 0, size * 0.4, size * 0.3, 0, 0.5, 0.5, 1, KIND.rock, shapeCode(0, theme), 0, size, 0.1];
const column = (x: number) => [x, 0, 0, 0.4, 3, 0, 0, 0.5, 1, KIND.basalt, 0, 0, 3, 0];
const merged = (a: Float32Array, ids: number[], kit: ReturnType<typeof createDecorKit>) => {
  const outs = newOuts();
  drawPieces(a, Float64Array.from(ids), kit.seed, kit.round, kit.paint, null, outs);
  return buildUniqueMeshes(outs, kit);
};

describe('decor drawing (procedural decor design, 4)', () => {
  const kit = createDecorKit(1, 'giant', createWorldUniforms(WORLD_LOOKS.giant));

  it('makes a pool of 88 shapes: per kind and theme, per side for geodes, two details for rock looks', () => {
    expect(kit.pool.size).toBe(88);
    const a = rows(rock(0, 2, 1), rock(1, 0.5, 3));
    expect(geometryKey(a, 0)).toBe(`${KIND.rock}:1:0:1`);
    expect(geometryKey(a, STRIDE)).toBe(`${KIND.rock}:3:0:0`);
    expect(kit.pool.has(geometryKey(rows(column(0)), 0))).toBe(true);
  });

  it('places a pool rock at its drawn middle scaled by half its size, and a column on its foot scaled to its shape', () => {
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    pieceMatrix(rows(rock(3, 2)), 0, null, m).decompose(p, q, s);
    expect([p.x, p.y, p.z]).toEqual([3, expect.closeTo(0.1, 5), 0]);
    expect(s.x).toBeCloseTo(1, 6);
    pieceMatrix(rows(column(5)), 0, null, m).decompose(p, q, s);
    expect([s.x, s.y, s.z].map((v) => Number(v.toFixed(5)))).toEqual([0.4, 3, 0.4]);
  });

  it('draws the middle and far rings instanced from the pool, one mesh per shape', () => {
    const a = rows(rock(0, 2, 1), rock(1, 2, 1), rock(2, 0.5, 1), column(3)), ids = Float64Array.from([10, 11, 12, 13]);
    const counts = (min: number) => buildDecorMeshes(a, ids, kit, min).map((d) => (d.mesh as THREE.InstancedMesh).count).sort();
    expect(counts(0)).toEqual([1, 1, 2]);
    expect(counts(1)).toEqual([1, 2]);
  });

  it('draws the near ring as one merged mesh per look, every piece its own shape', () => {
    const meshes = merged(rows(rock(0, 2), rock(1, 2), column(3)), [10, 11, 13], kit);
    expect(meshes).toHaveLength(1);
    const d = meshes[0], p = d.mesh.geometry.getAttribute('position');
    expect(Array.from(d.ids)).toEqual([10, 11, 13]);
    expect(Array.from(d.xz)).toEqual([0, 0, 1, 0, 3, 0]);
    expect(d.mesh.geometry.getAttribute('color').itemSize).toBe(3);
    // The two rocks have the same size and theme, 1 m apart, but not the same shape.
    let same = true;
    for (let v = 0; v < 42; v++) if (Math.abs(p.getX(v) + 1 - p.getX(v + 42)) > 1e-4 || Math.abs(p.getY(v) - p.getY(v + 42)) > 1e-4) same = false;
    expect(same).toBe(false);
  });

  it('hides a broken piece in place: an instance zeroed, or a merged piece\'s triangles folded to one point', () => {
    const inst = buildDecorMeshes(rows(rock(0, 2), rock(1, 2)), Float64Array.from([10, 11]), kit, 0);
    expect(hideInstance(inst, 11)).toBe(true);
    const m = new THREE.Matrix4();
    (inst[0].mesh as THREE.InstancedMesh).getMatrixAt(1, m);
    expect(m.elements.every((v) => v === 0)).toBe(true);
    const [d] = merged(rows(rock(0, 2), rock(1, 2)), [10, 11], kit), idx = d.mesh.geometry.index!.array as Uint32Array;
    const s = d.ranges![2], n = d.ranges![3], before = Array.from(idx.subarray(0, s));
    expect(hideInstance([d], 11)).toBe(true);
    expect(new Set(idx.subarray(s, s + n)).size).toBe(1);
    expect(Array.from(idx.subarray(0, s))).toEqual(before);
    expect(hideInstance([d], 99)).toBe(false);
  });

  it('frees a merged mesh\'s own geometry, never a pool shape', () => {
    const [own] = merged(rows(rock(0, 2)), [10], kit), [inst] = buildDecorMeshes(rows(rock(0, 2)), Float64Array.from([10]), kit, 0);
    let freed = 0;
    own.mesh.geometry.addEventListener('dispose', () => freed++);
    inst.mesh.geometry.addEventListener('dispose', () => (freed += 10));
    disposeDecorMesh(own);
    disposeDecorMesh(inst);
    expect(freed).toBe(1);
  });

  it('gives a rolling piece its own small mesh, in its own frame', () => {
    const g = rollingMesh(rows(rock(5, 2)), 0, 10, kit);
    expect(g.children).toHaveLength(1);
    expect(new THREE.Box3().setFromObject(g).max.x).toBeLessThan(1.5);
  });

  it('reads the light grid and vertex colours in every material; a shadow material on curved worlds only', () => {
    for (const m of kit.materials) {
      expect(m.userData.lit).toBe(true);
      expect(m.vertexColors).toBe(true);
    }
    expect(kit.depth).toBeNull();
    expect(createDecorKit(3, 'asteroid', createWorldUniforms(WORLD_LOOKS.asteroid)).depth).not.toBeNull();
  });
});

describe('wrecks and moved pieces (surface decor design, 12)', () => {
  const world = (): DecorWorld => ({
    seed: 3, typeId: 'moon', size: 4000, style: WORLD_LOOKS.moon.rocks, site: () => ({ material: REGOLITH, slope: 0, height: 0 }),
    height: () => 0, landforms: [], deposits: [], palette: [], pads: [{ x: 2000, z: 2000, radius: 20 }],
  });
  const kit = createDecorKit(1, 'moon', createWorldUniforms(WORLD_LOOKS.moon));
  const count = (m: DecorMesh[]) => new Set(m.flatMap((d) => Array.from(d.ids))).size;

  it('draws every live wreck, keeps a searched one and drops a broken one', () => {
    const f = new DecorField(world()), n = f.wreckIds().length;
    expect(n).toBeGreaterThan(0);
    expect(count(buildLooseMeshes(f, kit))).toBe(n);
    f.search(f.wreckIds()[0]);
    expect(count(buildLooseMeshes(f, kit))).toBe(n);
    f.breakGroup(f.wreckIds()[0]);
    expect(count(buildLooseMeshes(f, kit))).toBe(n - 1);
    expect(count(buildLooseMeshes(f, kit, 0, 0, Infinity, (id) => id === f.wreckIds()[1]))).toBe(n - 2);
  });
});
```

In `tests/render/rocks.test.ts`, delete the tests 'builds eight rock shapes from one kit', 'shares the shadow depth
material on curved worlds only' and 'reads the light grid the world carries' (named removed expectations: the decor
kit's last test holds them), and change the imports to:

```ts
// tests/render/rocks.test.ts
import { describe, expect, it } from 'vitest';
import { BASALT, REGOLITH, SAND, TALUS } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';
import { chaosStrength, densityAt, rimStrength } from '../../src/render/rocks';
import type { Landform } from '../../src/landforms/types';
```

In `tests/decor/shape.test.ts`, delete the test 'draws each shape with the axes rockAxes gives' (a named removed
expectation: the generator's extents test holds it), remove `rockAxes, ` from the shape import, and delete the line
`import { rockGeometries } from '../../src/render/rocks';`.

Create `tests/scene/decorDraw.test.ts`:

```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DecorField } from '../../src/decor/field';
import { KIND } from '../../src/decor/kinds';
import { BIG, type DecorWorld } from '../../src/decor/scatter';
import { KIND_AT, STRIDE, X, Z } from '../../src/decor/shape';
import { REGOLITH } from '../../src/geology/materials';
import { createDecorKit, type DecorMesh } from '../../src/render/decorView';
import { WORLD_LOOKS } from '../../src/render/presets';
import { createWorldUniforms } from '../../src/render/terrainMaterial';
import { PlanetScene } from '../../src/scene/planetScene';

// The scene's drawing of rolling pieces (procedural decor design, 4), run on a bare scene object: no renderer.

const world: DecorWorld = {
  seed: 11, typeId: 'storm', size: 4000, style: WORLD_LOOKS.storm.rocks, site: () => ({ material: REGOLITH, slope: 0, height: 0 }),
  height: () => 0, landforms: [], deposits: [], palette: [], pads: [],
};

function bare() {
  const decor = new DecorField(world), scene = new THREE.Scene(), kit = createDecorKit(world.seed, world.typeId, createWorldUniforms(WORLD_LOOKS.storm));
  decor.want(1010, 1010, 0);
  const s = Object.create(PlanetScene.prototype) as Record<string, unknown>;
  Object.assign(s, {
    decor, decorKit: kit, scene, chunks: [], near: [], moved: [], rolling: new Map(), anchor: [0, 0, 0], see: false,
    movedAt: new THREE.Vector3(), movedDirty: false, movedState: null, movedRevision: -1,
  });
  const call = (name: string, ...args: unknown[]) => (PlanetScene.prototype as unknown as Record<string, (...a: unknown[]) => unknown>)[name].apply(s, args);
  return { s, call, decor, scene, kit };
}

describe('drawing rolling decor (procedural decor design, 4)', () => {
  it('gives a rolling piece its own mesh that follows it, and frees it into the moved layer when it stops', () => {
    const { s, call, decor, scene, kit } = bare(), { data, ids } = decor.liveSquare(50, 50, BIG);
    let i = 0;
    while (data[i * STRIDE + KIND_AT] !== KIND.rock) i++;
    const id = ids[i], x = data[i * STRIDE + X], z = data[i * STRIDE + Z];
    decor.move(id, x + 0.3, z, [0, 0, 0, 1], true);
    expect(decor.isRolling(id)).toBe(true);
    call('rollDrawn', id, [0, 0, 0, 1]);
    const rolling = s.rolling as Map<number, THREE.Group>, g = rolling.get(id)!;
    expect(scene.children).toContain(g);
    expect(g.position.x).toBeCloseTo(x + 0.3, 4);
    decor.settle(id);
    expect(decor.isRolling(id)).toBe(false);
    call('rebuildMoved', decor, kit, new THREE.Vector3(x, 0, z));
    expect(rolling.has(id)).toBe(false);
    expect(scene.children).not.toContain(g);
    expect((s.moved as DecorMesh[]).some((d) => Array.from(d.ids).includes(id))).toBe(true);
  });
});
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `npx vitest run tests/render/decorView.test.ts tests/scene/decorDraw.test.ts`
Expected: FAIL (`buildUniqueMeshes`, the pool and `isRolling` do not exist).

- [ ] **Step 3: The old rock kit goes**

Replace `src/render/rocks.ts` with:

```ts
// The rock density rules live with the decor (surface decor design, 3); the shapes come from the decor generator.
export { chaosStrength, densityAt, rimStrength, type RockSite, type SiteFn } from '../decor/density';
```

In `src/decor/shape.ts`, delete the function `rockAxes` with its doc comment, and the line
`import { mulberry32 } from '../core/random';`.

- [ ] **Step 4: Write the new `src/render/decorView.ts`**

Replace everything above `/** Puffs over the nearest vents` (the `VentPuffs` class stays as it is) with:

```ts
import * as THREE from 'three';
import type { PlanetTypeId } from '../data/planetTypes';
import { TUNING as T } from '../data/tuning';
import type { DecorField } from '../decor/field';
import { ACCENT, GeoOut, LOOK_OF, LOOKS, genPiece } from '../decor/gen';
import { KIND, KINDS } from '../decor/kinds';
import { drawPiece, drawPieces, newOuts, type MeshOut, type Painter } from '../decor/mesh';
import { CY, H, KIND_AT, LIFT, R, SHADE, SIZE, STRIDE, TILT, X, Y, YAW, Z } from '../decor/shape';
import { THEMES, sideOf, themeOf } from '../decor/themes';
import { srgbToLinear } from './colour';
import { injectLight, LIGHT_KEY } from './lightShader';
import { WORLD_LOOKS } from './presets';
import { createCurveDepthMaterial, curveVertex, type WorldUniforms } from './terrainMaterial';

/**
 * One planet's decor drawing assets (procedural decor design, 4): the pool of generated shapes the middle and far rings
 * draw instanced, one vertex-coloured material per look, the shadow material of curved worlds, and the colours.
 */
export interface DecorKit {
  seed: number;
  round: boolean;
  pool: Map<string, THREE.BufferGeometry>;
  materials: THREE.MeshStandardMaterial[];
  depth: THREE.MeshDepthMaterial | null;
  paint: Painter;
  dispose(): void;
}

/**
 * A drawn mesh: instanced from the pool (ranges null) or merged from unique pieces (ranges: each piece's index start
 * and count). ids and xz (its middle) are by instance or by piece.
 */
export interface DecorMesh { mesh: THREE.Mesh; ids: Float64Array; xz: Float32Array; ranges: Uint32Array | null }

/** A material that reads the light grid and gets the horizon drop, as the rocks' does; vertex colours carry the detail. */
function litMaterial(world: WorldUniforms, key: string, o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ flatShading: true, vertexColors: true, ...o });
  m.userData.lit = true;
  m.onBeforeCompile = (shader) => {
    injectLight(shader, world);
    Object.assign(shader.uniforms, { uCurve: world.uCurve, uEye: world.uEye });
    shader.vertexShader = curveVertex(shader.vertexShader);
  };
  m.customProgramCacheKey = () => `decor-${key}-v${LIGHT_KEY}`;
  return m;
}

/** A pool shape from a generated part: its tone as a grey vertex colour (the instance colour tints it). */
function poolGeometry(g: GeoOut): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry(), col = new Float32Array(g.nv * 3);
  for (let v = 0; v < g.nv; v++) col.fill(g.tone[v], v * 3, v * 3 + 3);
  geo.setAttribute('position', new THREE.BufferAttribute(g.pos.slice(0, g.nv * 3), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(g.nrm.slice(0, g.nv * 3), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(Uint16Array.from(g.idx.subarray(0, g.ni)), 1));
  geo.computeBoundingSphere();
  return geo;
}

const poolKey = (kind: number, theme: number, side: number, detail: number): string => `${kind}:${theme}:${side}:${detail}`;

export function createDecorKit(seed: number, typeId: PlanetTypeId, world: WorldUniforms): DecorKit {
  const style = WORLD_LOOKS[typeId].rocks, round = style.round, rock = srgbToLinear(style.colour);
  const bases = KINDS.map((k) => (k.id === KIND.rock ? rock : srgbToLinear(k.colour))), accents = ACCENT.map(srgbToLinear);
  const paint: Painter = { base: (k) => bases[k], accent: (k) => accents[k] };
  // The pool: per kind, one shape per theme (and per side for geodes), detail 0 and 1 for rock looks (88 in all).
  const pool = new Map<string, THREE.BufferGeometry>(), outs = Array.from({ length: LOOKS }, () => new GeoOut());
  for (const k of KINDS) for (let t = 0; t < 4; t++) for (let side = 0; side < (k.id === KIND.geode ? 2 : 1); side++) {
    for (const d of k.rockLook ? [0, 1] : [1]) {
      for (const o of outs) o.reset();
      const th = THEMES[k.id][t], ax = { y: (th.ay[0] + th.ay[1]) / 2, z: (th.az[0] + th.az[1]) / 2 };
      genPiece((seed ^ Math.imul(k.id * 16 + t * 2 + side + 1, 0x9e3779b1)) >>> 0, k.id, t, side, d === 0 ? 0.8 : 1.5, ax, round, outs);
      pool.set(poolKey(k.id, t, side, d), poolGeometry(outs[LOOK_OF[k.id]]));
    }
  }
  const materials = [
    litMaterial(world, 'stone', { roughness: 0.95, metalness: 0 }),
    litMaterial(world, 'ice', { roughness: 0.35, metalness: 0 }),
    litMaterial(world, 'metal', { roughness: 0.5, metalness: 0.6 }),
    litMaterial(world, 'crystal', { roughness: 0.2, metalness: 0.1 }),
  ];
  const depth = world.uCurve.value > 0 ? createCurveDepthMaterial(world) : null;
  return {
    seed, round, pool, materials, depth, paint,
    dispose() {
      for (const g of pool.values()) g.dispose();
      for (const m of materials) m.dispose();
      depth?.dispose();
    },
  };
}

/** Which pool shape draws a piece far away: its kind, its area's theme, its side (geodes) and, for rock looks, detail 0 under 1 m. */
export function geometryKey(a: ArrayLike<number>, o: number): string {
  const k = a[o + KIND_AT], rock = KINDS[k].rockLook;
  return poolKey(k, themeOf(a, o), k === KIND.geode ? sideOf(a, o) : 0, rock && a[o + SIZE] < 1 ? 0 : 1);
}

const E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
/**
 * A pool instance's matrix: a rock look at its drawn middle, scaled by half its size and turned by its tilt and yaw;
 * any other on its foot, scaled to its radius and height, turned by its yaw. `q` overrides the turn.
 */
export function pieceMatrix(a: ArrayLike<number>, o: number, q: ArrayLike<number> | null, out: THREE.Matrix4): THREE.Matrix4 {
  if (KINDS[a[o + KIND_AT]].rockLook) {
    const t = a[o + TILT] - 0.5;
    Q.setFromEuler(E.set(t * 0.5, a[o + YAW], t * 0.4));
    P.set(a[o + X], a[o + CY], a[o + Z]);
    S.setScalar(a[o + SIZE] / 2);
  } else {
    Q.setFromEuler(E.set(0, a[o + YAW], 0));
    P.set(a[o + X], a[o + Y] + a[o + LIFT], a[o + Z]);
    S.set(a[o + R], a[o + H], a[o + R]);
  }
  if (q) Q.set(q[0], q[1], q[2], q[3]);
  return out.compose(P, Q, S);
}

/** Instanced meshes from the pool for the pieces of size `minSize` and up (the middle and far rings), one per shape. */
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
    const kind = data[list[0] * STRIDE + KIND_AT];
    const mesh = new THREE.InstancedMesh(kit.pool.get(key)!, kit.materials[LOOK_OF[kind]], list.length);
    const own = new Float64Array(list.length), xz = new Float32Array(2 * list.length);
    list.forEach((i, slot) => {
      const o = i * STRIDE, [r, g, b] = kit.paint.base(data[o + KIND_AT]);
      mesh.setMatrixAt(slot, pieceMatrix(data, o, null, m4));
      mesh.setColorAt(slot, c.setRGB(r * data[o + SHADE], g * data[o + SHADE], b * data[o + SHADE], THREE.LinearSRGBColorSpace));
      own[slot] = ids[i];
      xz[2 * slot] = data[o + X];
      xz[2 * slot + 1] = data[o + Z];
    });
    mesh.castShadow = mesh.receiveShadow = true;
    if (kit.depth) mesh.customDepthMaterial = kit.depth;
    out.push({ mesh, ids: own, xz, ranges: null });
  }
  return out;
}

/** Merged meshes of unique pieces (the near ring), one per look that has any, each knowing its pieces' index ranges. */
export function buildUniqueMeshes(outs: readonly MeshOut[], kit: DecorKit): DecorMesh[] {
  const out: DecorMesh[] = [];
  outs.forEach((o, look) => {
    if (!o.ni) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(o.pos.slice(0, o.nv * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(o.nrm.slice(0, o.nv * 3), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(o.col.slice(0, o.nv * 3), 3, true));
    g.setIndex(new THREE.BufferAttribute(o.idx.slice(0, o.ni), 1));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, kit.materials[look]), n = o.ids.length, ranges = new Uint32Array(2 * n);
    for (let i = 0; i < n; i++) {
      ranges[2 * i] = o.is[i];
      ranges[2 * i + 1] = o.ic[i];
    }
    mesh.castShadow = mesh.receiveShadow = true;
    if (kit.depth) mesh.customDepthMaterial = kit.depth;
    out.push({ mesh, ids: Float64Array.from(o.ids), xz: Float32Array.from(o.xz), ranges });
  });
  return out;
}

/**
 * The pieces outside the squares' lists that are there, as merged unique meshes: the wrecks and the pieces rolled from
 * their places (with their saved turn) within range of (x, z), but those `skip` names (rolling now, drawn on their
 * own). Searched wrecks stay; broken ones, and any under the base or over lost ground, go.
 */
export function buildLooseMeshes(decor: DecorField, kit: DecorKit, x = 0, z = 0, range = Infinity, skip: (id: number) => boolean = () => false): DecorMesh[] {
  const ids: number[] = [], rows: number[] = [], turns: (number[] | null)[] = [], wrecks = new Set(decor.wreckIds());
  for (const id of [...decor.movedIds(), ...wrecks]) {
    if (skip(id) || !decor.live(id)) continue;
    // turnOf looks the piece up itself, so locate it after.
    const turn = decor.state.moved.has(id) ? decor.turnOf(id) : null;
    if (!decor.locate(id)) continue;
    if (!wrecks.has(id) && Math.hypot(decor.arr[decor.off + X] - x, decor.arr[decor.off + Z] - z) > range) continue;
    ids.push(id);
    turns.push(turn);
    for (let j = 0; j < STRIDE; j++) rows.push(decor.arr[decor.off + j]);
  }
  const outs = newOuts();
  drawPieces(Float32Array.from(rows), ids, kit.seed, kit.round, kit.paint, (i) => turns[i], outs);
  return buildUniqueMeshes(outs, kit);
}

// All sixteen elements zero (makeScale leaves the last at 1), so the instance draws nothing.
const ZERO = new THREE.Matrix4().set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
/**
 * Hides a piece where it is drawn, allocating nothing: an instance's matrix zeroed, or a merged piece's index range
 * folded onto its first vertex (only that range is uploaded). False when none of the meshes draws it.
 */
export function hideInstance(meshes: readonly DecorMesh[], id: number): boolean {
  let found = false;
  for (const d of meshes) {
    const slot = d.ids.indexOf(id);
    if (slot < 0) continue;
    found = true;
    if (!d.ranges) {
      (d.mesh as THREE.InstancedMesh).setMatrixAt(slot, ZERO);
      (d.mesh as THREE.InstancedMesh).instanceMatrix.needsUpdate = true;
      return true;
    }
    const index = d.mesh.geometry.index!, a = index.array as Uint32Array, s = d.ranges[2 * slot], n = d.ranges[2 * slot + 1];
    a.fill(a[s], s, s + n);
    index.addUpdateRange(s, n);
    index.needsUpdate = true;
  }
  return found;
}

/** A rolling piece's own mesh (one per look it has), drawn in its own frame: the caller moves and turns it. */
export function rollingMesh(a: ArrayLike<number>, o: number, id: number, kit: DecorKit): THREE.Group {
  const outs = newOuts(), g = new THREE.Group();
  drawPiece(a, o, id, kit.seed, kit.round, kit.paint, null, outs, true);
  for (const d of buildUniqueMeshes(outs, kit)) g.add(d.mesh);
  return g;
}

/** Frees a drawn mesh: a merged one's own geometry, an instanced one's instance buffers (never a pool shape). */
export function disposeDecorMesh(d: DecorMesh): void {
  if (d.ranges) d.mesh.geometry.dispose();
  else (d.mesh as THREE.InstancedMesh).dispose();
}

/** Frees a rolling piece's own geometries. */
export function disposeRolling(g: THREE.Group): void {
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.geometry.dispose();
  });
}

```

A merged piece drawn in two looks (a geode's shell and crystals, a probe's body and wing) is hidden in each, which is
why `hideInstance` walks every mesh for a merged piece and stops at the first for an instanced one.

- [ ] **Step 5: The field says which pieces roll**

In `src/decor/field.ts`, after `movedIds()` add:

```ts
  /** Whether a piece is rolling now (moved quietly, not yet settled). */
  isRolling(id: number): boolean {
    return this.rolling.has(id);
  }
```

- [ ] **Step 6: The scene draws the near ring unique, and rolling pieces on their own**

In `src/scene/planetScene.ts`:

1. Replace the `decorView` import line with:

```ts
import { anchorOf, drawPieces, joinOuts, newOuts, type MeshOut } from '../decor/mesh';
import {
  buildDecorMeshes, buildLooseMeshes, buildUniqueMeshes, createDecorKit, disposeDecorMesh, disposeRolling, hideInstance, rollingMesh,
  VentPuffs, type DecorKit, type DecorMesh,
} from '../render/decorView';
```

2. In `interface Chunk`, replace the `pending` line and its comment with:

```ts
  /** A build in progress: the squares joined so far, spread over frames; for the near ring, their pieces drawn so far. */
  pending: { ring: number; k: number; data: Float32Array[]; ids: Float64Array[]; outs: MeshOut[] | null } | null;
```

3. Replace the `nearParts` field and its comment with:

```ts
  /** The small pass of the squares seen lately, drawn (by square), kept so a new camera square draws only what is new. */
  private nearParts = new Map<number, MeshOut[]>();
```

   and replace `  private readonly rollTurn: [number, number, number, number] = [0, 0, 0, 1];` with:

```ts
  /** Pieces rolling now, each drawn by its own mesh until it stops (procedural decor design, 4). */
  private readonly rolling = new Map<number, THREE.Group>();
  private readonly anchor = [0, 0, 0];
```

4. After each of the two lines `    this.moved = [];` (where a planet opens and where it closes) add
   `    this.freeRolling();`.

5. Replace `freeMeshes` with:

```ts
  private freeMeshes(list: readonly DecorMesh[]): void {
    for (const d of list) {
      this.scene.remove(d.mesh);
      disposeDecorMesh(d);
    }
  }

  /** Frees the meshes of rolling pieces (a planet closes, or a visit's state comes). */
  private freeRolling(): void {
    for (const g of this.rolling.values()) {
      this.scene.remove(g);
      disposeRolling(g);
    }
    this.rolling.clear();
  }
```

6. In `showDecor`, after `    for (const d of this.moved) d.mesh.visible = on;` add
   `    for (const g of this.rolling.values()) g.visible = on;`.

7. In `updateDecor`, in the near layer's build, replace
   `        this.nearParts.set(si * sides + sk, decor.liveSquare(si, sk, SMALL));` with:

```ts
        const part = decor.liveSquare(si, sk, SMALL), outs = newOuts();
        drawPieces(part.data, part.ids, kit.seed, kit.round, kit.paint, null, outs);
        this.nearParts.set(si * sides + sk, outs);
```

   and replace

```ts
        const parts = [...this.nearParts.values()];
        this.freeMeshes(this.near);
        this.near = buildDecorMeshes(joinFloats(parts.map((x) => x.data)), joinIds(parts.map((x) => x.ids)), kit, 0);
```

   with:

```ts
        // Pieces broken or rolled away since a square was drawn are left out as the squares are joined.
        const keep = (id: number) => !decor.state.moved.has(id) && decor.live(id);
        this.freeMeshes(this.near);
        this.near = buildUniqueMeshes(joinOuts(this.nearParts.values(), keep), kit);
```

8. In the chunk loop, replace `        c.pending = { ring: want, k: 0, data: [], ids: [] };` with
   `        c.pending = { ring: want, k: 0, data: [], ids: [], outs: want === 0 ? newOuts() : null };`,
   after `        pend.ids.push(r.ids);` add

```ts
        // The near ring's pieces are generated square by square as they join, inside the frame's budget.
        if (pend.outs) drawPieces(r.data, r.ids, kit.seed, kit.round, kit.paint, null, pend.outs);
```

   and replace `      c.decor = buildDecorMeshes(data, ids, kit, min);` with
   `      c.decor = pend.outs ? buildUniqueMeshes(pend.outs, kit) : buildDecorMeshes(data, ids, kit, min);`.

9. Replace `rebuildMoved` and `rollDrawn` with:

```ts
  private rebuildMoved(decor: DecorField, kit: DecorKit, cam: THREE.Vector3): void {
    this.movedDirty = false;
    this.movedState = decor.state;
    this.movedRevision = decor.state.revision;
    this.movedAt.copy(cam);
    // A piece that stopped rolling leaves its own mesh and joins the moved layer.
    for (const [id, g] of this.rolling) {
      if (decor.isRolling(id)) continue;
      this.scene.remove(g);
      disposeRolling(g);
      this.rolling.delete(id);
    }
    this.freeMeshes(this.moved);
    // Rolled pieces within the middle ring of the camera (they are knee-high at most), and every wreck.
    this.moved = buildLooseMeshes(decor, kit, cam.x, cam.z, T.decor.rings.mid, (id) => this.rolling.has(id));
    this.addMeshes(this.moved);
  }

  /**
   * A step of a roll: the piece is drawn by its own mesh, moved and turned each step. On its first step the mesh is
   * made and the piece is hidden where the chunks, the near layer or the moved layer draw it.
   */
  private rollDrawn(id: number, q: readonly number[]): void {
    const decor = this.decor, kit = this.decorKit;
    if (!decor || !kit || !decor.locate(id)) return;
    let g = this.rolling.get(id);
    if (!g) {
      for (const c of this.chunks) hideInstance(c.decor, id);
      hideInstance(this.near, id);
      hideInstance(this.moved, id);
      g = rollingMesh(decor.arr, decor.off, id, kit);
      g.visible = !this.see;
      this.scene.add(g);
      this.rolling.set(id, g);
    }
    anchorOf(decor.arr, decor.off, this.anchor);
    g.position.set(this.anchor[0], this.anchor[1], this.anchor[2]);
    g.quaternion.set(q[0], q[1], q[2], q[3]);
  }
```

10. In `hideGone`, replace the three lines

```ts
        d.mesh.getMatrixAt(slot, this.scratch);
        const x = this.scratch.elements[12], z = this.scratch.elements[14];
        if (x < x0 || x > x1 || z < z0 || z > z1) continue;
```

    with:

```ts
        const x = d.xz[2 * slot], z = d.xz[2 * slot + 1];
        if (x < x0 || x > x1 || z < z0 || z > z1) continue;
```

11. In `redrawDecor`, replace

```ts
      // What was joined is stale now; a later build joins the squares again.
      this.nearParts.clear();
```

    with:

```ts
      // A ground change makes the drawn squares stale; a break or a move is left out when they are joined again.
      if (this.groundChange) this.nearParts.clear();
```

12. In `setDecorState`, after `    this.decor?.useState(s);` add `    this.freeRolling();`.

`joinFloats` and `joinIds` stay: the chunk join still uses them for the middle and far rings.

- [ ] **Step 7: Run the tests to see them pass**

Run: `npx vitest run tests/render/decorView.test.ts tests/render/rocks.test.ts tests/decor/shape.test.ts tests/decor/mesh.test.ts tests/scene/decorDraw.test.ts tests/scene/decorAim.test.ts tests/decor/roll.test.ts`
Expected: PASS. Run `npx tsc --noEmit`: no errors.

- [ ] **Step 8: Commit**

```bash
git add src/render/decorView.ts src/render/rocks.ts src/decor/shape.ts src/decor/field.ts src/scene/planetScene.ts tests/render/decorView.test.ts tests/render/rocks.test.ts tests/decor/shape.test.ts tests/scene/decorDraw.test.ts
git commit -m "feat(decor): draw every near piece with its own shape, a themed pool beyond, rolling pieces on their own"
```

---

### Task 6: A broken piece drops its lumps like a dug block

**Files:**
- Modify: `src/decor/yield.ts`, `src/decor/field.ts`, `src/voxel/drops.ts`, `src/scene/planetScene.ts`, `src/game/session.ts`
- Test: `tests/decor/yield.test.ts`, `tests/decor/field.test.ts`, `tests/voxel/drops.test.ts`, `tests/scene/decorAim.test.ts`

**Interfaces:**
- Consumes: `chargeKeeps`, `ToolId` (`src/voxel/tools.ts`); `groupYield`, `yieldPickups`, `groupHealth` (`src/decor/yield.ts`); `T.blockDig.dropPop`.
- Produces:

```ts
// src/decor/yield.ts
export const VENT_BROKEN = 'The vent is broken: its gas stops until it crusts over again, in about a day';
export function decorPickups(tool: ToolId, members: Float32Array, typeId: PlanetTypeId, palette: readonly string[]): Pickup[];
export function lumpSpots(members: Float32Array, n: number): Vec3[];   // now inside the footprint, at half height
// src/decor/field.ts
class DecorField { healthOf(id: number): number; wear(id: number, amount: number): boolean }
// src/voxel/drops.ts
class Drops { burst(list: readonly Pickup[], at: readonly Vec3[]): void }
// src/scene/planetScene.ts
onDecorBroken: (members: Float32Array, tool: ToolId, lumps: number) => void;
private breakDecor(tool: ToolId, id: number): void;
```

- [ ] **Step 1: Write the failing tests**

In `tests/decor/yield.test.ts`, change the yield import to
`import { CRUMBLED, VENT_BROKEN, decorPickups, groupHealth, groupYield, lumpSpots, yieldPickups } from '../../src/decor/yield';`,
add `import { chargeKeeps } from '../../src/voxel/tools';`, and replace the test 'lays its lumps round where it stood,
outside its footprint' (a named changed expectation) with:

```ts
  it('pops its lumps out where it stood: inside its footprint, from half its height (procedural decor design, 5)', () => {
    const m = g(p(KIND.rock, 1.2, 1)), spots = lumpSpots(m, 4);
    expect(spots).toHaveLength(4);
    for (const s of spots) {
      expect(Math.hypot(s.x - 10, s.z - 10)).toBeLessThanOrEqual(0.6 * 1.2 + 1e-6);
      expect(s.y).toBeCloseTo(0.5, 6);
    }
  });

  it('drops every lump for the laser, borer and vehicle, and loses half by the blast\'s hash for a charge', () => {
    const m = g(p(KIND.rock, 3, 3));
    for (const tool of ['laser', 'borer', 'vehicle'] as const) expect(decorPickups(tool, m, 'giant', [])).toHaveLength(T.decor.maxBlocks);
    const blast = decorPickups('charge', m, 'giant', []);
    expect(blast).toEqual(decorPickups('charge', m, 'giant', []));
    expect(blast).toHaveLength([...Array(T.decor.maxBlocks).keys()].filter((i) => chargeKeeps(10, i, 10)).length);
    expect(VENT_BROKEN).toBe('The vent is broken: its gas stops until it crusts over again, in about a day');
  });
```

In `tests/decor/field.test.ts`, add inside the `DecorField` describe:

```ts
  it('wears a group down to its health, worked out once (procedural decor design, 5)', () => {
    const { f, id } = setup(), hp = f.healthOf(id);
    expect(hp).toBeGreaterThan(0);
    expect(f.wear(id, hp / 2)).toBe(false);
    expect(f.wear(id, hp / 2)).toBe(true);
  });
```

In `tests/voxel/drops.test.ts`, add inside the `drops` describe:

```ts
  it('pops lumps of broken decor up like dug blocks, pushing out the oldest past the limit (procedural decor design, 5)', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6), lump = { kind: 'block' as const, material: GRANITE, slot: 0, tonnes: 0 };
    d.burst([lump], [{ x: 20.5, y: 12, z: 5.5 }]);
    expect(d.items[0]).toMatchObject({ vy: T.blockDig.dropPop, resting: false, x: 20.5, z: 5.5 });
    const first = d.items[0].id;
    d.burst(Array.from({ length: T.blockDig.maxDrops }, () => lump), [{ x: 20.5, y: 12, z: 5.5 }]);
    expect(d.items).toHaveLength(T.blockDig.maxDrops);
    expect(d.items.some((i) => i.id === first)).toBe(false);
  });
```

In `tests/scene/decorAim.test.ts`, in `setup`'s `Object.assign`, replace
`planet: { meta: { typeId: 'storm' } }, healthGroup: -1, healthField: null, groupHealth: 0,` with
`planet: { meta: { typeId: 'storm', geology: { commodities: [] } } },`, and add inside the describe:

```ts
  it('breaks a worn-through piece and pops its lumps out where it stood (procedural decor design, 5)', () => {
    const t = setup('laser'), burst = vi.fn();
    Object.assign(t.s, { dig: { info: () => ({ exists: true, material: 1 }), drops: { burst } } });
    t.call('updateAim');
    t.call('stepHand', 1e6);
    expect(t.decor.live(t.id)).toBe(false);
    const lumps = burst.mock.calls.length ? burst.mock.calls[0][0].length : 0;
    expect(t.s.onDecorBroken).toHaveBeenCalledWith(expect.any(Float32Array), 'laser', lumps);
    expect(t.call('decorAimed')).toBeNull();
  });
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `npx vitest run tests/decor/yield.test.ts tests/decor/field.test.ts tests/voxel/drops.test.ts tests/scene/decorAim.test.ts`
Expected: FAIL (`decorPickups`, `wear`, `burst` do not exist; lumps land outside the footprint).

- [ ] **Step 3: Lumps by tool, from inside the footprint**

In `src/decor/yield.ts`, change the shape import to `import { KIND_AT, STRIDE, X, Y, Z, reachOf, topOf, volumeOf } from './shape';`,
add `import { chargeKeeps, type ToolId } from '../voxel/tools';`, add after `CRUMBLED`:

```ts
export const VENT_BROKEN = 'The vent is broken: its gas stops until it crusts over again, in about a day';
```

and replace `lumpSpots` with:

```ts
/**
 * n spots spread over 60% of the group's lead footprint, at half the group's height: its lumps pop out of where it
 * stood, as a dug block's drops do (procedural decor design, 5).
 */
export function lumpSpots(members: Float32Array, n: number): Vec3[] {
  let top = members[Y];
  for (let o = 0; o < members.length; o += STRIDE) top = Math.max(top, topOf(members, o));
  const r = 0.6 * reachOf(members, 0), y = members[Y] + (top - members[Y]) / 2, out: Vec3[] = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, d = r * Math.sqrt((i + 0.5) / Math.max(1, n));
    out.push({ x: members[X] + Math.cos(a) * d, y, z: members[Z] + Math.sin(a) * d });
  }
  return out;
}

/**
 * What a group broken by a tool drops (procedural decor design, 5), as the tool's blocks do: every lump for the laser,
 * the borer and the vehicle; a charge keeps each lump by the blast's own hash (chargeDropShare of them are lost).
 */
export function decorPickups(tool: ToolId, members: Float32Array, typeId: PlanetTypeId, palette: readonly string[]): Pickup[] {
  const all = yieldPickups(groupYield(members, typeId, palette), members, typeId);
  if (tool !== 'charge' || !members.length) return all;
  const x = Math.floor(members[X]), y = Math.floor(members[Y]), z = Math.floor(members[Z]);
  return all.filter((_, i) => chargeKeeps(x, y + i, z));
}
```

- [ ] **Step 4: Health and wear in the field**

In `src/decor/field.ts`, add `import { groupHealth } from './yield';`, add the field
`  private readonly hp = new Map<number, number>();` after `  private readonly damage = new Map<number, number>();`,
add `    this.hp.clear();` after `    this.damage.clear();` in `useState`, add `    this.hp.delete(g);` after
`    this.damage.delete(g);` in `breakGroup`, and after `addDamage` add:

```ts
  /** A group's health (its lumps times one block's health at its hardness), worked out once per group. */
  healthOf(id: number): number {
    const g = this.groupOf(id);
    let h = this.hp.get(g);
    if (h === undefined) {
      h = groupHealth(this.members(g), this.world.typeId);
      this.hp.set(g, h);
    }
    return h;
  }

  /** Adds damage to a piece's group; true once it reaches the group's health (the caller breaks it). */
  wear(id: number, amount: number): boolean {
    const g = this.groupOf(id);
    return this.addDamage(g, amount) >= this.healthOf(g) * (1 - 1e-9);
  }
```

- [ ] **Step 5: Drops pop out like a dug block's**

In `src/voxel/drops.ts`, after `put` add:

```ts
  /**
   * Lays the lumps of broken decor as a dug block's drops (procedural decor design, 5): each pops up from its point at
   * dropPop and falls; past maxDrops the oldest go, as when digging.
   */
  burst(list: readonly Pickup[], at: readonly Vec3[]): void {
    list.forEach((p, i) => {
      const a = at[i] ?? at[at.length - 1];
      this.items.push({
        id: this.next++, kind: p.kind, material: p.material, slot: p.slot, tonnes: p.tonnes, x: a.x, y: a.y, z: a.z,
        vy: T.blockDig.dropPop, age: 0, resting: false, spin: dropSpin(a.x, a.z), flight: -1, from: { x: a.x, y: a.y, z: a.z },
      });
    });
    this.trim();
    this.revision++;
  }
```

- [ ] **Step 6: The scene breaks decor and drops its lumps itself**

In `src/scene/planetScene.ts`:
- change `import { groupHealth } from '../decor/yield';` to `import { decorPickups, lumpSpots } from '../decor/yield';`;
- delete the fields `healthGroup`, `healthField` and `groupHealth` with their comment
  (`/** The aimed decor group whose health is in groupHealth, and its field. */`);
- replace the `onDecorBroken` field and its comment with:

```ts
  /** A broken decor group's floats, the tool and how many lumps it dropped (the session spills a wreck, says what happened). */
  onDecorBroken: (members: Float32Array, tool: ToolId, lumps: number) => void = () => {};
```

- in `stepHand`, in the decor branch, replace everything from the comment
  `// The group's health is worked out once per aimed group, not each firing frame.` down to the `return;` that ends
  the branch with:

```ts
      if (f.wear(d.id, tierDamage(this.tier) * dt)) {
        this.breakDecor('laser', d.id);
        this.decorHit = null;
      }
      return;
```

- after `stepHand` add:

```ts
  /** Breaks a decor group with a tool (procedural decor design, 5): its lumps pop out where it stood, as a dug block's. */
  private breakDecor(tool: ToolId, id: number): void {
    const f = this.decor, p = this.planet;
    if (!f || !p) return;
    const members = f.breakGroup(id), list = decorPickups(tool, members, p.meta.typeId, p.meta.geology.commodities), drops = this.dig?.drops;
    if (list.length && drops) drops.burst(list, lumpSpots(members, list.length));
    this.onDecorBroken(members, tool, list.length);
  }
```

- [ ] **Step 7: The session only spills wrecks and speaks**

In `src/game/session.ts`, change `import { CRUMBLED, groupYield, lumpSpots, yieldPickups } from '../decor/yield';` to
`import { CRUMBLED, VENT_BROKEN } from '../decor/yield';`, and replace the whole `s.onDecorBroken = (members) => { … };`
handler and the comment above it with:

```ts
    // A broken decor group (procedural decor design, 5): the scene has dropped its lumps. A wreck spills what it still
    // holds, saying nothing of it (surface decor design, 7); a vent says its gas stops; a laser that found nothing says so.
    s.onDecorBroken = (members, tool, lumps) => {
      if (this.scene.decor) {
        for (let o = 0; o < members.length; o += STRIDE) {
          if (members[o + KIND_AT] === KIND.wreck) this.searchWreck(this.wreckIdAt(members[o + X], members[o + Z]), true);
        }
      }
      if (members.length && members[KIND_AT] === KIND.vent) this.onMessage(VENT_BROKEN);
      else if (!lumps && tool === 'laser') this.onMessage(CRUMBLED);
    };
```

- [ ] **Step 8: Run the tests to see them pass**

Run: `npx vitest run tests/decor/yield.test.ts tests/decor/field.test.ts tests/voxel/drops.test.ts tests/scene/decorAim.test.ts`
Expected: PASS. Run `npx tsc --noEmit`: no errors.

- [ ] **Step 9: Commit**

```bash
git add src/decor/yield.ts src/decor/field.ts src/voxel/drops.ts src/scene/planetScene.ts src/game/session.ts tests/decor/yield.test.ts tests/decor/field.test.ts tests/voxel/drops.test.ts tests/scene/decorAim.test.ts
git commit -m "feat(decor): a broken piece pops its lumps out where it stood, as a dug block does"
```

---

### Task 7: The charge, the borer and the vehicle break decor

**Files:**
- Modify: `src/decor/field.ts`, `src/scene/planetScene.ts`
- Test: `tests/decor/field.test.ts`, `tests/scene/decorTools.test.ts` (new)

**Interfaces:**
- Consumes: `wear`, `breakDecor` (Task 6); `T.decor.crush` (Task 1); `T.blockDig.chargeMin`, `chargeMax`, `borerSize`.
- Produces:

```ts
// src/decor/field.ts
class DecorField {
  touching(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, out: number[]): number[];   // group ids
  blast(x: number, y: number, z: number, r: number, out: number[]): number[];                                  // group ids
  tallest(id: number): number;                                                                                // m over its ground
}
// src/scene/planetScene.ts (private)
decorBlast(x: number, y: number, z: number, r: number): void;
grindDecor(tool: ToolId, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, dt: number): boolean;
driveDecor(slice: readonly BlockPos[], dt: number): boolean;
```

- [ ] **Step 1: Write the failing tests**

In `tests/decor/field.test.ts`, add inside the `DecorField` describe:

```ts
  it('finds the groups a box or a blast reaches, and how tall each stands (procedural decor design, 5)', () => {
    const { f, id } = setup(), m = mid(f, id), g = f.groupOf(id), out: number[] = [];
    expect(f.touching(m.x - 0.1, m.y, m.z - 0.1, m.x + 0.1, m.y + 0.1, m.z + 0.1, out)).toContain(g);
    expect(f.touching(m.x - 0.1, m.top + 2, m.z - 0.1, m.x + 0.1, m.top + 3, m.z + 0.1, out)).not.toContain(g);
    expect(f.blast(m.x + m.r + 1, m.y, m.z, 1.5, out)).toContain(g);
    expect(f.blast(m.x + m.r + 3, m.y, m.z, 1.5, out)).not.toContain(g);
    f.locate(id);
    expect(f.tallest(id)).toBeGreaterThanOrEqual(f.arr[f.off + LIFT] + f.arr[f.off + H] - 1e-6);
  });
```

Create `tests/scene/decorTools.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { DecorField } from '../../src/decor/field';
import { BIG, type DecorWorld } from '../../src/decor/scatter';
import { STRIDE, X, Z } from '../../src/decor/shape';
import { REGOLITH } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';
import { PlanetScene } from '../../src/scene/planetScene';

// Every tool on decor (procedural decor design, 5), run on a bare scene object: no renderer.

const world: DecorWorld = {
  seed: 11, typeId: 'moon', size: 4000, style: WORLD_LOOKS.moon.rocks, site: () => ({ material: REGOLITH, slope: 0, height: 0 }),
  height: () => 0, landforms: [], deposits: [], palette: [], pads: [],
};

function setup() {
  const decor = new DecorField(world);
  decor.want(1010, 1010, 60);
  decor.work(1e9);
  const s = Object.create(PlanetScene.prototype) as Record<string, unknown>;
  Object.assign(s, {
    decor, tier: 1, decorGroups: [], dig: { drops: { burst: vi.fn() } }, planet: { meta: { typeId: 'moon', geology: { commodities: [] } } },
    onDecorBroken: vi.fn(),
  });
  const call = (name: string, ...args: unknown[]) => (PlanetScene.prototype as unknown as Record<string, (...a: unknown[]) => unknown>)[name].apply(s, args);
  return { s, call, decor };
}

/** The first piece of the 7 × 7 indexed squares round (1010, 1010) whose group's height passes the test. */
function find(decor: DecorField, test: (tall: number) => boolean): { id: number; x: number; z: number } {
  for (let i = 47; i <= 53; i++) for (let k = 47; k <= 53; k++) {
    const { data, ids } = decor.liveSquare(i, k, BIG);
    for (let j = 0; j < ids.length; j++) if (test(decor.tallest(ids[j]))) return { id: ids[j], x: data[j * STRIDE + X], z: data[j * STRIDE + Z] };
  }
  throw new Error('none found');
}
const box = (p: { x: number; z: number }) => [p.x - 0.05, 0, p.z - 0.05, p.x + 0.05, 1, p.z + 0.05];

describe('every tool breaks decor (procedural decor design, 5)', () => {
  it('breaks every group a charge\'s blast reaches, at once', () => {
    const t = setup(), p = find(t.decor, (h) => h > 0);
    t.call('decorBlast', p.x, 0.5, p.z, 2);
    expect(t.decor.live(p.id)).toBe(false);
    expect(t.s.onDecorBroken).toHaveBeenCalledWith(expect.any(Float32Array), 'charge', expect.any(Number));
  });

  it('lets the vehicle crush a small piece at once and grind a tall one, which stops it', () => {
    const t = setup(), small = find(t.decor, (h) => h <= T.decor.crush), tall = find(t.decor, (h) => h > T.decor.crush);
    t.call('grindDecor', 'vehicle', ...box(small), 1e-6);
    expect(t.decor.live(small.id)).toBe(false);
    expect(t.call('driveDecor', [{ x: Math.floor(tall.x), y: 0, z: Math.floor(tall.z) }], 1e-6)).toBe(true);
    expect(t.decor.live(tall.id)).toBe(true);
    t.call('grindDecor', 'vehicle', ...box(tall), 1e6);
    expect(t.decor.live(tall.id)).toBe(false);
  });

  it('grinds what the borer\'s layer touches at its tier\'s rate, however small', () => {
    const t = setup(), small = find(t.decor, (h) => h > 0 && h <= T.decor.crush);
    expect(t.call('grindDecor', 'borer', ...box(small), 1e-6)).toBe(true);
    expect(t.decor.live(small.id)).toBe(true);
    t.call('grindDecor', 'borer', ...box(small), 1e6);
    expect(t.decor.live(small.id)).toBe(false);
  });
});
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `npx vitest run tests/decor/field.test.ts tests/scene/decorTools.test.ts`
Expected: FAIL (`touching`, `blast`, `tallest` and the scene's tool methods do not exist).

- [ ] **Step 3: What a box or a blast reaches**

In `src/decor/field.ts`, after `under` add:

```ts
  /**
   * The groups (by their first piece) with a live piece whose solid meets the box, into `out` (procedural decor design,
   * 5): its footprint touches the box's x and z, and its height, from half a metre under its foot to its top, meets
   * y0..y1. Allocates nothing.
   */
  touching(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, out: number[]): number[] {
    out.length = 0;
    for (const id of this.near((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2, this.ids)) {
      if (!this.locate(id)) continue;
      const a = this.arr, o = this.off, r = reachOf(a, o);
      const nx = Math.max(x0, Math.min(x1, a[o + X])) - a[o + X], nz = Math.max(z0, Math.min(z1, a[o + Z])) - a[o + Z];
      if (nx * nx + nz * nz > r * r || topOf(a, o) < y0 || a[o + Y] + a[o + LIFT] - 0.5 > y1) continue;
      const g = this.groupOf(id);
      if (!out.includes(g)) out.push(g);
    }
    return out;
  }

  /** The groups with a live piece whose solid comes within r of (x, y, z), into `out`: a charge's blast. Allocates nothing. */
  blast(x: number, y: number, z: number, r: number, out: number[]): number[] {
    out.length = 0;
    for (const id of this.near(x, z, r, this.ids)) {
      if (!this.locate(id)) continue;
      const a = this.arr, o = this.off, side = Math.max(0, Math.hypot(a[o + X] - x, a[o + Z] - z) - reachOf(a, o));
      const up = Math.max(0, a[o + Y] + a[o + LIFT] - 0.5 - y, y - topOf(a, o));
      if (Math.hypot(side, up) > r) continue;
      const g = this.groupOf(id);
      if (!out.includes(g)) out.push(g);
    }
    return out;
  }

  /** How tall a piece's group stands over its ground: its tallest member's lift and height. Allocates nothing. */
  tallest(id: number): number {
    const g = this.groupOf(id);
    if (!this.locate(g)) return 0;
    if (g >= WRECK_BASE || this.movedData.has(g)) return this.arr[this.off + LIFT] + this.arr[this.off + H];
    const a = this.arr, n = g % ID_SPAN, lead = n - (n >= SMALL_BASE ? SMALL_BASE : 0);
    let top = 0;
    for (let o = 0; o < a.length; o += STRIDE) if (a[o + GROUP] === lead) top = Math.max(top, a[o + LIFT] + a[o + H]);
    return top;
  }
```

(The field already imports `GROUP`, `H`, `LIFT`, `STRIDE`, `X`, `Y`, `Z`, `reachOf`, `topOf`, `ID_SPAN`, `SMALL_BASE`
and `WRECK_BASE`.)

- [ ] **Step 4: The scene's tools meet decor**

In `src/scene/planetScene.ts`:
- after the `decorOut` field add:

```ts
  /** The decor groups a tool reaches this step (reused, so a step allocates nothing). */
  private readonly decorGroups: number[] = [];
```

- after `breakDecor` add:

```ts
  /** A charge's blast breaks every decor group its sphere reaches, at once, whatever its hardness (procedural decor design, 5). */
  private decorBlast(x: number, y: number, z: number, r: number): void {
    const f = this.decor;
    if (!f) return;
    for (const g of f.blast(x, y, z, r, this.decorGroups)) this.breakDecor('charge', g);
  }

  /**
   * The borer or the vehicle on the decor groups a box touches, at its tier's rate (procedural decor design, 5): the
   * vehicle crushes a group no taller than decor.crush at once. True while a group it grinds still stands.
   */
  private grindDecor(tool: ToolId, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, dt: number): boolean {
    const f = this.decor;
    if (!f) return false;
    let standing = false;
    for (const g of f.touching(x0, y0, z0, x1, y1, z1, this.decorGroups)) {
      if ((tool === 'vehicle' && f.tallest(g) <= T.decor.crush) || f.wear(g, tierDamage(this.tier) * dt)) this.breakDecor(tool, g);
      else standing = true;
    }
    return standing;
  }

  /** The vehicle meets the decor in a slice of its tunnel; true when a tall group there stops it while it grinds. */
  private driveDecor(slice: readonly BlockPos[], dt: number): boolean {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (const b of slice) {
      x0 = Math.min(x0, b.x);
      y0 = Math.min(y0, b.y);
      z0 = Math.min(z0, b.z);
      x1 = Math.max(x1, b.x + 1);
      y1 = Math.max(y1, b.y + 1);
      z1 = Math.max(z1, b.z + 1);
    }
    return this.grindDecor('vehicle', x0, y0, z0, x1, y1, z1, dt);
  }
```

- in `stepCharges`, after `      this.hit('charge', chargeBlocks(c.at, c.size), chargeDamage(c.tier), true, c.tier);` add:

```ts
      // Decor in the blast shatters at once: the blocks' sphere, plus half a block.
      const across = Math.max(T.blockDig.chargeMin, Math.min(T.blockDig.chargeMax, Math.round(c.size)));
      this.decorBlast(c.at.x + 0.5, c.at.y + 0.5, c.at.z + 0.5, across / 2 + 0.5);
```

- in `stepBorer`, replace

```ts
    if (step === 'dig') {
      const r = this.hit('borer', layer, tierDamage(this.tier) * dt, false);
      if (!r) return;
      const standing = Object.values(r.damaged).reduce((s, v) => s + v, 0);
      if (standing === 0 && !r.incomplete) b.y--;
```

  with:

```ts
    if (step === 'dig') {
      // Decor on the layer is ground with it; the borer goes down once both are gone (procedural decor design, 5).
      const side = T.blockDig.borerSize, lo = -Math.floor((side - 1) / 2);
      const grinding = this.grindDecor('borer', b.x + lo, b.y, b.z + lo, b.x + lo + side, b.y + 1, b.z + lo + side, dt);
      const r = this.hit('borer', layer, tierDamage(this.tier) * dt, false);
      if (!r) return;
      const standing = Object.values(r.damaged).reduce((s, v) => s + v, 0);
      if (standing === 0 && !grinding && !r.incomplete) b.y--;
```

- in `stepDrive`, after `      const slice = vehicleSlice(eye, dir, n);` add `      if (this.driveDecor(slice, dt)) return;`.

- [ ] **Step 5: Run the tests to see them pass**

Run: `npx vitest run tests/decor/field.test.ts tests/scene/decorTools.test.ts tests/scene/decorAim.test.ts`
Expected: PASS. Run `npx tsc --noEmit`: no errors.

- [ ] **Step 6: Commit**

```bash
git add src/decor/field.ts src/scene/planetScene.ts tests/decor/field.test.ts tests/scene/decorTools.test.ts
git commit -m "feat(decor): charges shatter decor, the borer grinds it, the vehicle crushes small pieces and stops at big ones"
```

---

### Task 8: Gas vents grow back

**Files:**
- Modify: `src/decor/state.ts`, `src/decor/field.ts`, `src/scene/planetScene.ts`, `src/game/base.ts`, `src/game/pieceStatus.ts`, `src/game/session.ts`
- Test: `tests/decor/state.test.ts`, `tests/decor/field.test.ts`, `tests/game/base.power.test.ts`, `tests/game/pieceStatus.test.ts`

**Interfaces:**
- Consumes: `T.decor.vent.regrow`, `T.decor.vent.snap`; `breakGroup`, `healthOf`'s cache (`src/decor/field.ts`).
- Produces:

```ts
// src/decor/state.ts
export interface DecorJSON { v: 1; gen: number; gone: number[]; searched: number[]; moved: number[]; regrow?: number[]; clock?: number }
export interface Regrow { at: number; x: number; z: number }
class DecorState { readonly regrow: Map<number, Regrow>; clock: number; ventStopped(x: number, z: number, r: number): boolean }
// src/decor/field.ts
class DecorField { onReturn: (x0: number, z0: number, x1: number, z1: number) => void; tick(dt: number): void }
// src/game/base.ts
export const NO_GAS = 'No gas: the vent is broken';
export type MachineState = … | 'noGas';
class Base { ventGas: (x: number, z: number) => boolean }
```

- [ ] **Step 1: Write the failing tests**

In `tests/decor/state.test.ts`, in the test 'saves only the changes and reads them back', change the `toJSON`
expectation (a named changed expectation) to:

```ts
    expect(j).toEqual({
      v: 1, gen: T.decor.gen, gone: [4096 * 7 + 3], searched: [2 ** 31 + 1], moved: [4096 * 9 + 2050, 10.5, 20.25, 0, 0.6, 0, 0.8], regrow: [], clock: 0,
    });
```

and add inside the describe:

```ts
  it('saves broken vents growing back and the planet\'s clock, and reads records without them (procedural decor design, 7)', () => {
    const s = new DecorState();
    s.clock = 120.5;
    s.regrow.set(4096 * 3 + 4, { at: 100, x: 12.5, z: 30 });
    const back = DecorState.fromJSON(JSON.parse(JSON.stringify(s.toJSON())));
    expect(back.clock).toBe(120.5);
    expect(back.regrow.get(4096 * 3 + 4)).toEqual({ at: 100, x: 12.5, z: 30 });
    expect(back.ventStopped(13, 30, 4)).toBe(true);
    expect(back.ventStopped(20, 30, 4)).toBe(false);
    const old = DecorState.fromJSON({ v: 1, gen: T.decor.gen, gone: [], searched: [], moved: [] });
    expect([old.clock, old.regrow.size]).toEqual([0, 0]);
    expect(() => DecorState.fromJSON({ v: 1, gen: T.decor.gen, gone: [], searched: [], moved: [], regrow: [1, 2, 3] })).toThrow();
    // Another scatter version keeps the clock, not the vents.
    const other = DecorState.fromJSON({ ...s.toJSON(), gen: T.decor.gen + 1 });
    expect([other.clock, other.regrow.size]).toEqual([120.5, 0]);
  });
```

In `tests/decor/field.test.ts`, add inside the `DecorField` describe:

```ts
  it('grows a broken vent back after a day on the planet, its spot stopped meanwhile (procedural decor design, 6)', () => {
    const w = world({ typeId: 'giant', style: WORLD_LOOKS.giant.rocks, pads: [{ x: 1000, z: 1000, radius: 6 }] });
    const f = new DecorField(w), out: number[] = [], back: number[] = [];
    for (let x = 860; x <= 1140; x += 20) for (let z = 860; z <= 1140; z += 20) f.liveSquare(Math.floor(x / 20), Math.floor(z / 20), BIG);
    const id = f.ventsNear(1000, 1000, 300, out)[0];
    f.locate(id);
    const x = f.arr[f.off + X], y = f.arr[f.off + Y], z = f.arr[f.off + Z];
    f.want(x, z, 0);
    f.onReturn = (x0, z0, x1, z1) => back.push(x0, z0, x1, z1);
    f.breakGroup(id);
    expect(f.live(id)).toBe(false);
    expect(f.state.ventStopped(x + 1, z, T.decor.vent.snap)).toBe(true);
    f.tick(T.decor.vent.regrow - 1);
    expect(f.live(id)).toBe(false);
    f.tick(2);
    expect(f.live(id)).toBe(true);
    expect(f.solidAt(x, y + 0.1, z)).toBe(true);
    expect(f.state.ventStopped(x, z, T.decor.vent.snap)).toBe(false);
    expect(back).toHaveLength(4);
  });
```

In `tests/game/base.power.test.ts`, add `NO_GAS` to the file's import from `../../src/game/base`, and after the test
'stops a vent tap at its Stop at share of the water store' add:

```ts
  it('stops a vent tap while its vent is broken, and says so (procedural decor design, 6)', () => {
    const base = new Base();
    const solar = base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    base.add({ kind: 'venttap', x: 10.5, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] });
    base.addWire(solar, base.addPole({ x: 7, y: 0, z: -2, bracket: false, fromKit: true }).id);
    base.ventGas = (x) => x !== 10.5;
    base.step(1, 1, () => 0);
    expect(base.water).toBe(0);
    expect(base.network.machines[1].text).toBe(NO_GAS);
    base.ventGas = () => true;
    base.step(1, 1, () => 0);
    expect(base.water).toBeGreaterThan(0);
  });
```

In `tests/game/pieceStatus.test.ts`, after the test 'vent tap: Tapping, no ice line' add:

```ts
  it('vent tap over a broken vent: no gas, a warning (procedural decor design, 6)', () => {
    const b = new Base(), id = mod(b, 'venttap').id;
    vi.spyOn(b, 'machineState').mockReturnValue('noGas');
    expect(pieceStatus(b, id, world())!.world[1]).toEqual({ text: 'No gas: the vent is broken', warn: true });
    vi.restoreAllMocks();
  });
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `npx vitest run tests/decor/state.test.ts tests/decor/field.test.ts tests/game/base.power.test.ts tests/game/pieceStatus.test.ts`
Expected: FAIL (no `regrow`, `clock`, `tick`, `ventGas`, `NO_GAS`).

- [ ] **Step 3: The saved vents and clock**

Replace `src/decor/state.ts` with:

```ts
import { TUNING as T } from '../data/tuning';
import { WRECK_BASE } from './scatter';

/**
 * The saved changes of a planet's decor (surface decor design, 11; procedural decor design, 7). `moved` is flat: id, x,
 * z, qx, qy, qz, qw. `regrow` is flat: id, the clock when it broke, x, z (broken vents growing back). `clock` is the
 * seconds spent on the planet. A record without `regrow` or `clock` has none growing back and the clock at 0.
 */
export interface DecorJSON { v: 1; gen: number; gone: number[]; searched: number[]; moved: number[]; regrow?: number[]; clock?: number }
/** Where a rolled piece came to rest: its middle, and its turn as a unit quaternion. */
export interface Moved { x: number; z: number; q: [number, number, number, number] }
/** A broken vent growing back: the decor clock when it broke, and its middle. */
export interface Regrow { at: number; x: number; z: number }

const bad = () => new Error('Decor record is corrupt');
const isId = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

export class DecorState {
  /** Broken groups, by their first piece's id. */
  readonly gone = new Set<number>();
  readonly searched = new Set<number>();
  readonly moved = new Map<number, Moved>();
  /** Broken vents growing back, by id (procedural decor design, 6). */
  readonly regrow = new Map<number, Regrow>();
  /** Seconds spent on the planet. */
  clock = 0;
  /** Counts changes, so the owner knows when to save. */
  revision = 0;

  toJSON(): DecorJSON {
    const moved: number[] = [], regrow: number[] = [];
    for (const [id, m] of this.moved) moved.push(id, m.x, m.z, ...m.q);
    for (const [id, r] of this.regrow) regrow.push(id, r.at, r.x, r.z);
    return { v: 1, gen: T.decor.gen, gone: [...this.gone], searched: [...this.searched], moved, regrow, clock: this.clock };
  }

  /** Whether a broken vent, not yet grown back, had its middle within r of (x, z): a vent tap there has no gas. */
  ventStopped(x: number, z: number, r: number): boolean {
    for (const v of this.regrow.values()) if (Math.hypot(v.x - x, v.z - z) <= r) return true;
    return false;
  }

  /**
   * Checks a saved record. One of another scatter version keeps only its wrecks' changes (searched, broken) and the
   * clock: wrecks are placed apart from the scatter, so their ids still hold; every other piece is new again.
   */
  static fromJSON(j: unknown): DecorState {
    const o = j as Partial<DecorJSON> | null;
    if (!o || typeof o !== 'object' || o.v !== 1 || !Number.isInteger(o.gen)) throw bad();
    if (!Array.isArray(o.gone) || !Array.isArray(o.searched) || !Array.isArray(o.moved) || o.moved.length % 7 !== 0) throw bad();
    if (o.regrow !== undefined && (!Array.isArray(o.regrow) || o.regrow.length % 4 !== 0)) throw bad();
    if (o.clock !== undefined && (!finite(o.clock) || o.clock < 0)) throw bad();
    const s = new DecorState(), same = o.gen === T.decor.gen;
    s.clock = o.clock ?? 0;
    for (const id of o.gone) {
      if (!isId(id)) throw bad();
      if (same || id >= WRECK_BASE) s.gone.add(id);
    }
    for (const id of o.searched) {
      if (!isId(id)) throw bad();
      if (same || id >= WRECK_BASE) s.searched.add(id);
    }
    if (!same) return s;
    for (let i = 0; i < o.moved.length; i += 7) {
      const v = o.moved.slice(i, i + 7);
      if (!isId(v[0]) || !v.slice(1).every(finite)) throw bad();
      s.moved.set(v[0], { x: v[1], z: v[2], q: [v[3], v[4], v[5], v[6]] });
    }
    const rg = o.regrow ?? [];
    for (let i = 0; i < rg.length; i += 4) {
      const v = rg.slice(i, i + 4);
      if (!isId(v[0]) || !v.slice(1).every(finite)) throw bad();
      s.regrow.set(v[0], { at: v[1], x: v[2], z: v[3] });
    }
    return s;
  }
}
```

- [ ] **Step 4: The field breaks vents into regrowth and grows them back**

In `src/decor/field.ts`:
- after the `onRoll` field add:

```ts
  /** Called with the box of a piece that is there again (a regrown vent): the renderer builds its squares again. */
  onReturn: (x0: number, z0: number, x1: number, z1: number) => void = () => {};
```

- in `breakGroup`, after `    this.state.gone.add(g);` add:

```ts
    // A broken vent grows back (procedural decor design, 6): when and where it broke is saved.
    if (parts.length && parts[KIND_AT] === KIND.vent) this.state.regrow.set(g, { at: this.state.clock, x: parts[X], z: parts[Z] });
```

- after `wear` add:

```ts
  /**
   * Time on the planet passes (procedural decor design, 6): a vent broken vent.regrow seconds ago crusts over and is
   * there again (solid, drawn, puffing), and is saved as no longer gone.
   */
  tick(dt: number): void {
    const s = this.state;
    s.clock += dt;
    if (!s.regrow.size) return;
    for (const [g, v] of s.regrow) {
      if (s.clock - v.at < D.vent.regrow) continue;
      s.regrow.delete(g);
      s.gone.delete(g);
      s.revision++;
      this.damage.delete(g);
      this.hp.delete(g);
      if (this.live(g) && this.squares.get(Math.floor(g / ID_SPAN))?.indexed) this.forEachMember(g, (m) => this.insert(m));
      // A vent is under 2 m round: its box with a margin.
      this.revision++;
      this.onChange(v.x - 3, v.z - 3, v.x + 3, v.z + 3);
      this.onReturn(v.x - 3, v.z - 3, v.x + 3, v.z + 3);
    }
  }
```

- [ ] **Step 5: The scene draws a regrown vent**

In `src/scene/planetScene.ts`, after `    this.decor.onRoll = (id, q) => this.rollDrawn(id, q);` add:

```ts
    // A regrown vent (procedural decor design, 6) is drawn again: its chunk and the near layer are built again.
    this.decor.onReturn = (x0, z0, x1, z1) => {
      this.groundChange = true;
      try {
        this.redrawDecor(x0, z0, x1, z1);
      } finally {
        this.groundChange = false;
      }
    };
```

- [ ] **Step 6: The vent tap has no gas over a broken vent**

In `src/game/base.ts`:
- change the `MachineState` type to
  `export type MachineState = 'running' | 'off' | 'noPower' | 'noIce' | 'noWater' | 'waterFull' | 'oxygenFull' | 'noOre' | 'trayFull' | 'noGas';`
  and add below it:

```ts
/** A vent tap's line while the vent under it is broken (procedural decor design, 6). */
export const NO_GAS = 'No gas: the vent is broken';
```

- after `  private readonly machineStates = new Map<number, MachineState>();` add:

```ts
  /** Whether the vent under a vent tap at (x, z) has gas: set by the session from the decor; true with none. */
  ventGas: (x: number, z: number) => boolean = () => true;
```

- in `tick`, in the `venttap` branch of the active machines, replace
  `        if (s.on && this.water < s.stopAt * B.waterMaxKg - EPS) active.add(m.id);` with
  `        if (s.on && this.water < s.stopAt * B.waterMaxKg - EPS && this.ventGas(m.x, m.z)) active.add(m.id);`;
- in the machine states, in the `venttap` branch, replace its `st` and `text` lines with:

```ts
        const st: MachineState = !s.on ? 'off' : !this.ventGas(m.x, m.z) ? 'noGas' : !active.has(m.id) ? 'waterFull' : g > EPS ? 'running' : 'noPower';
        states.set(m.id, st);
        text = st === 'off' ? 'Switched off' : st === 'noGas' ? NO_GAS : st === 'waterFull' ? (s.stopAt === 1 ? 'Water store full' : `Water store at ${share(s.stopAt)}`)
          : st === 'running' ? `Tapping · ${kw(g)}` : 'No power';
```

In `src/game/pieceStatus.ts`, change `import { liftKW, type Base, type Lift, type MachineState } from './base';` to
`import { liftKW, NO_GAS, type Base, type Lift, type MachineState } from './base';`, and in `stateLine` add before
`    default:` the line:

```ts
    case 'noGas': return { text: NO_GAS, warn: true };
```

In `src/game/session.ts`:
- in `frame`, after `        f.work(D.ms);` add `        f.tick(dt);`;
- after `    s.setDecorState(r?.decor ?? new DecorState());` add:

```ts
    // A vent tap has no gas while the vent under it is broken (procedural decor design, 6).
    this.base.ventGas = (x, z) => !s.decor?.state.ventStopped(x, z, T.decor.vent.snap);
```

- [ ] **Step 7: Run the tests to see them pass**

Run: `npx vitest run tests/decor/state.test.ts tests/decor/field.test.ts tests/game/base.power.test.ts tests/game/pieceStatus.test.ts tests/game/save.test.ts`
Expected: PASS. Run `npx tsc --noEmit`: no errors.

- [ ] **Step 8: Commit**

```bash
git add src/decor/state.ts src/decor/field.ts src/scene/planetScene.ts src/game/base.ts src/game/pieceStatus.ts src/game/session.ts tests/decor/state.test.ts tests/decor/field.test.ts tests/game/base.power.test.ts tests/game/pieceStatus.test.ts
git commit -m "feat(decor): a broken gas vent stops its tap and grows back after a day on the planet"
```
