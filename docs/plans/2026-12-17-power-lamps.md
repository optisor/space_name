# Power lines and lamps (mines stage 2) Implementation Plan

**Goal:** You build power poles, batteries, wall lamps and pole lamps. Wires join poles and the sources' access points; anything within 5 m of a pole of a network with a source is powered; on a shortage the users furthest along the wires go off first; lit lamps light the mine through the light grid's lamp channel.

**Architecture:**
- `src/game/power.ts` is pure: it groups nodes into networks by wires, joins users by distance, sheds fixed users furthest first, gives flexible users the spare power, and charges batteries.
- `src/voxel/light.ts` gains a lamp channel: its own spread from each lit lamp through open cells, worked out again only near a change.
- `base.ts` holds poles, lamps, wires and battery charge, plans them (with the wire sight test and the "a wire runs there" refusal), saves them, and runs its tick through `power.ts`.
- The views draw the new pieces, the wires, and lit or dark lamp glass.
- The session wires build mode, keys, the lamps' light, and the debug helper.

**Tech Stack:** TypeScript, Three.js 0.171, Vitest (tests under `tests/`).

**Spec:** docs/design/mine-light-power.md, section 2 (stage 2), including its notes on the lamp pass and the wall glow.

## Global Constraints

- No new lights or materials during play. Lamps are light values in the grid. Lit and dark lamp glass are two materials made at the start of a visit.
- No allocation per frame in the power step's hot path, the light grid's region work, or the views' per-frame updates. Allocation when the base changes (a build, a take-back, a lamp going on or off) is fine.
- Every behaviour number lives in `src/data/tuning.ts`: `power` {wireReach: 10, area: 5, batteryKWh: 20, batteryKW: 5, lampKW: 0.1, liftKW: 3}, `light.lampReach` 6, plus the model sizes below.
- `power.ts` and `light.ts` do not import Three.js.
- Old saves load: missing `poles`, `lamps`, `wires` and `charge` mean none. Missing kit counts for the new kinds are the starter kit's.
- Plain words in comments and messages. No AI attribution anywhere. Stage files by name; never `git add -A` or `git add .`.
- Tests live under `tests/` (vitest includes only `tests/**/*.test.ts`). Run only the tests named in your task and `npx tsc --noEmit`. The full suite runs once, at the end.

## Shared names (every task uses these)

- **`src/data/modules.ts`:**
  - `MachineKind` gains `'battery'`.
  - `MODULES.battery` is `{ kind: 'battery', name: 'Battery', half: { x: 0.6, z: 0.6 }, height: 1.3, kw: 0, legs: 0.85 }`.
  - `isMachineKind` and `MODULE_KINDS` gain `'battery'`.
  - `BuildKind` becomes `MachineKind | 'hatch' | 'belt' | 'pole' | 'lamp' | 'polelamp'`.
  - `BUILD_KINDS` is `['solar', 'extractor', 'generator', 'hatch', 'storage', 'belt', 'pole', 'battery', 'lamp', 'polelamp']`.
  - `BUILD_NAMES` gains pole 'Power pole', battery 'Battery', lamp 'Wall lamp' and polelamp 'Pole lamp'.
  - `STARTER_KIT` gains pole 20, battery 2, lamp 20 and polelamp 10.
- **`src/data/keys.ts`:** `build7: ['Digit7']`, `build8: ['Digit8']`, `build9: ['Digit9']`, `build10: ['Digit0']`.
- **`base.ts` types:**
  - `Pole { id: number; x: number; y: number; z: number; bracket: boolean; fromKit: boolean }`: a cell. `bracket` means no floor below, so it is fixed to a wall or ceiling.
  - `Lamp { id: number; kind: 'lamp' | 'polelamp'; x: number; y: number; z: number; fromKit: boolean }`: a cell. A pole lamp stands in its cell on the floor below and takes the cell above too.
  - `Wire { a: number; b: number }`: node ids. A node is a pole's id, or the id of a module that is a source (solar or battery).
  - `Base.poles: Pole[]`, `Base.lamps: Lamp[]`, `Base.wires: Wire[]`, and `Base.charge: Map<number, number>` (a battery's kWh).
  - `Base.power: PowerReport`, the last tick's result (below).
- **Geometry, in `base.ts`:**
  - `wirePoint(base, nodeId): Vec3 | null`:
    - a floor pole is `(x + 0.5, y + T.power.poleHeight, z + 0.5)` with `poleHeight` 1.9;
    - a bracket is `(x + 0.5, y + 0.5, z + 0.5)`;
    - a source module is its access point, `accessPoint(m)`: the module's local point `(half.x + T.power.mastOut, 0)` turned by its yaw, at `y + T.power.mastHeight`, with `mastOut` 0.25 and `mastHeight` 1.8.
  - `userPoint`:
    - a wall lamp is its cell's middle;
    - a pole lamp is `(x + 0.5, y + T.power.poleLampLight, z + 0.5)` with `poleLampLight` 1.6;
    - a generator or extractor is `(m.x, m.y + 1, m.z)`.
- **`PowerReport`:**
  `{ networks: { id: number; inKW: number; usedKW: number; batteryKWh: number; batteryMaxKWh: number; off: number; }[]; on: ReadonlySet<number>; unjoined: number[] }`.
  - `on` and `unjoined` hold user ids: lamp ids and module ids.
  - A network's `id` is its 1-based order for the screen.

---

### Task 1: the power solver (`src/game/power.ts`)

**Files:** Create `src/game/power.ts`; Test `tests/game/power.test.ts`; Modify `src/data/tuning.ts` (add the `power` block from the Global Constraints, plus `poleHeight` 1.9, `mastOut` 0.25, `mastHeight` 1.8, `poleLampLight` 1.6).

**Interfaces (produced):**

```ts
export interface PowerNode { id: number; x: number; y: number; z: number; kw?: number; battery?: boolean }
export interface PowerUser { id: number; x: number; y: number; z: number; kw: number; flexible?: boolean }
export interface PowerInput { nodes: PowerNode[]; wires: readonly { a: number; b: number }[]; users: PowerUser[]; charge: Map<number, number> }
export interface PowerNet { id: number; inKW: number; usedKW: number; batteryKWh: number; batteryMaxKWh: number; off: number }
export interface PowerResult { networks: PowerNet[]; on: Set<number>; granted: Map<number, number>; unjoined: number[] }
/** One step of `hours`: mutates `input.charge` (battery kWh) and returns who got power. */
export function stepPower(input: PowerInput, hours: number, cfg?: typeof TUNING.power): PowerResult;
```

**Rules (the tests pin each one):**
1. **Networks** are the connected parts of the wire graph over the nodes. A node with no wire is a network of its own.
2. **Sources:**
   - A node with `kw > 0` gives `kw`.
   - A node with `battery` holds `charge.get(id) ?? 0` kWh, up to `batteryKWh`. It can give `min(batteryKW, kWh / hours)` and take `min(batteryKW, (batteryKWh − kWh) / hours)`.
   - A network with neither has no source. Users joined to it are not powered, but are still joined: it counts them in `off`.
3. **Joining:** each user joins the nearest node within `area` (straight distance, through anything). A tie goes to the lower node id. Users near no node are in `unjoined`.
4. **Wire distance:**
   - A node's distance is the shortest path along wires (sum of straight wire lengths) from any node with `kw > 0` or `battery` in its network.
   - A user's distance is its node's distance plus the straight step from that node to the user.
5. **Fixed users** (not `flexible`):
   - If supply (sources' kw plus the batteries' give limit) covers their total kW, all are on.
   - Otherwise drop the furthest (ties: higher user id first) until what is left fits. Each dropped user adds 1 to `off`.
   - Their kW is taken from solar first, then from the batteries, shared by each battery's give limit.
6. **Flexible users** (generator and extractor) come next, in the order given. Each gets `granted = min(kw, solar left)` from solar only, never from batteries. A user granted more than 0 is in `on`.
7. **Batteries charge** from the solar left after that, each up to its take limit, in node id order.
8. **Report:**
   - `inKW` is the sources' solar kW.
   - `usedKW` is the fixed users served plus the flexible users granted.
   - `batteryKWh` is the network's charge after the step, and `batteryMaxKWh` is the batteries' count × `batteryKWh`.
   - `granted` maps each user id to its kW (fixed users get their full kW).
   - Networks in `networks` are only those with at least one source or at least one joined user, numbered 1.. in order of their lowest node id.

**Tests** (`tests/game/power.test.ts`), one `it` per rule. At least:
- Two wired poles and a solar node make one network; an unwired pole is its own.
- A user 4.9 m from a pole joins and one 5.1 m away is unjoined, even through anything, because the solver has no world.
- A lamp near a pole of a network without a source is joined but not powered (`off` 1).
- A shortage:
  - Setup: solar 0.25 kW, three 0.1 kW lamps at wire distances 2, 6 and 9.
  - The 9 one is off. After adding a 0.1 kW battery give (charge 1 kWh), all three are on and the charge goes down.
  - An equal-distance tie drops the higher id.
- A flexible user gets only solar left over, never the battery.
- A battery charges from spare power, limited by `batteryKW` and capacity. A full one takes nothing.
- No sources and no users makes no network in the report.

Write the tests first, see them fail, implement, see them pass (`npx vitest run tests/game/power.test.ts`). Commit:
`git add src/game/power.ts tests/game/power.test.ts src/data/tuning.ts && git commit -m "feat(power): networks by wire, joining by area, furthest-first shortage, batteries"`

---

### Task 2: the light grid's lamp channel, and the wall glow (`src/voxel/light.ts`)

**Files:** Modify `src/voxel/light.ts` and `src/data/tuning.ts` (`light.lampReach: 6`); Test `tests/voxel/light.test.ts` (extend).

**Interfaces (produced):** `LightGrid.setLamps(lamps: readonly { x: number; y: number; z: number }[])`. Lamps are world cells, each a lit lamp's light cell. The call replaces the lit set.

**Behaviour:**
1. **Lamp light.**
   - A lamp's light spreads from its cell (if open) through open cells to all 26 neighbours. Steps cost 1, √2 and √3.
   - A diagonal step needs every cell it cuts the corner of to be open: an edge step needs both face cells, and a corner step needs the three face cells and the three edge cells.
   - Its value is `1 − distance / lampReach`, cut at 0.
   - The channel holds the sum over lamps, capped at 1 and stored as 0–255.
2. **`lampRegion(box)`** is private. It zeroes G in the box (local cells, clipped) and spreads again every lit lamp whose reach box meets the box, writing only inside the box.
   - Use a priority queue (binary heap) or Dial buckets in arrays made in the constructor, sized for one lamp's reach cube `(2 × ceil(lampReach) + 1)³`.
   - It has its own scratch distance array. It never touches `dist`, which holds the daylight distances that later daylight work reads back.
3. **Where it runs:**
   - `setLamps`: on the box of each lamp added or removed, padded by its reach.
   - `reset`: on the whole window.
   - Each band of a window move: the slide moves G too, and the new band holds stale values.
   - `changed(box)`: on the box padded by `lampReach`, because a dig can open a way for lamp light.
4. **The wall glow (spec note).**
   - In the final write step for both channels, a closed cell takes the **least** light among its open face neighbours, where it now takes the most. A closed cell with no open neighbour stays 0.
   - "Open" here means a cell known open: a daylight distance below `SHUT`. A `FAR` neighbour must be asked with `world.open`. An open but unreached one counts, with light 0.
   - Ground right under open sky still reads 255: its only open neighbour is the sky, or more sky.
   - A 1 m wall between a lit and a dark open space reads 0, so no glow reaches the dark side.

**Tests (extend `tests/voxel/light.test.ts`):**
- One lamp in a closed room:
  - its cell reads 1;
  - a cell 3 m along a straight tunnel reads `1 − 3/6` to within a byte;
  - a cell behind a 1 m wall reads 0, including a sampled blend at the wall's face;
  - a diagonal corner that is blocked lets no light through.
- Two lamps add, capped at 1.
- After `setLamps([])`, everything is 0.
- Digging a hole in the wall (then `changed`) lets lamp light through.
- Incremental equals fresh for the lamp channel too: lamps set, several digs, then `changed`, compared byte for byte with a fresh grid given the same lamps and reset at the same origin. Do the same after window moves in all six directions.
- A 1 m wall between a lit shaft and a dark tunnel: the dark side's floor, sampled with the trilinear helper the tests already have, reads 0 within one byte. This test fails with the old most-of-neighbours rule.

Commit: `git add src/voxel/light.ts tests/voxel/light.test.ts src/data/tuning.ts && git commit -m "feat(light): lamp light in the grid's second channel; walls take the least of their open neighbours"`

---

### Task 3: the base holds and plans poles, lamps, batteries and wires

**Files:**
- Modify:
  - `src/data/modules.ts`, `src/data/keys.ts` (shared names above);
  - `src/game/base.ts`: types, add/remove, `build` / `takeBack`, `toJSON` / `fromJSON`, geometry helpers, `planPole`, `planLamp`, `wiresFor`, `wireHits`, `protects`, and refusals in `plan`, `planHatch` and `planBelt`;
  - `src/game/baseShape.ts` if poles and lamps need collision (a floor pole: a thin solid post; lamps: no collision);
  - `src/data/tuning.ts` (sizes).
- Test: `tests/game/base.power.test.ts` (new), and fix existing tests that enumerate `BUILD_KINDS` or `STARTER_KIT`.

**What to build:**
1. **Catalog and keys** as in Shared names.
2. **The kit:**
   - `Kit` stays `Record<BuildKind, number>`.
   - `fromJSON`: a missing count for pole, battery, lamp or polelamp is the starter kit's count less those placed.
3. **Data and saving:**
   - `poles`, `lamps`, `wires`, and `charge` (as `{ id, kwh }[]`) are optional in `BaseJSON`. Missing means none.
   - Validate every field. A wire's ends must name an existing pole, or a solar or battery module, and no wire may be listed twice. Anything wrong throws 'Base is corrupt'.
   - A battery's charge is clamped to [0, batteryKWh].
   - Taking back a pole or source module removes its wires.
4. **`planPole(base, cell, env: PowerEnv): PolePlacement`**, with `{ kind: 'pole', x, y, z, bracket, wires: Wire[] (to make), why }`:
   - The cell must be open and must not hold a belt, a lamp, a pole, a hatch's cell, or a machine's protected footprint.
   - It is a floor pole if the cell below is closed and the cell above is open. Otherwise it is a bracket if any of its 6 neighbours is closed. Otherwise it is refused: "It needs a floor, a wall or a ceiling".
   - It is refused when a wire runs through it ("A power wire runs there") and when the kit is out (via `env.short`).
   - Wires: for each other network (connected part of today's wire graph over poles and source modules) with a node within `wireReach` and in clear sight, one wire to that network's nearest such node.
5. **`planLamp(base, kind, cell, env): LampPlacement`**, with `{ kind: 'lamp' | 'polelamp', x, y, z, why }`:
   - A wall lamp needs an open cell with a closed face neighbour.
   - A pole lamp needs an open cell, a closed cell below, and an open cell above.
   - Both are refused on a wire and on another piece.
6. **Machines.**
   - `plan()` for solar or battery also returns `wires` (the same rule, from its access point). `Base.build` adds them.
   - `plan`, `planHatch`, `planBelt`, `planPole` and `planLamp` all refuse "A power wire runs there" when the piece's box meets a wire's segment:
     - a machine: its footprint rectangle, from its feet to its height;
     - a hatch, a belt or a lamp: its cell;
     - a pole: its cell, or its cell and the one above for a floor pole.
   - A new wire's own end pieces do not count against it.
7. **`wireClear(a, b, env)`, the sight test.**
   - Walk from `a` to `b` in 5 cm steps, skipping the first and last 0.3 m.
   - Every sample must be in an open cell (`env.open(ix, iy, iz)`), outside every base shape (`base.shape().solid(x, y, z)`), and outside every pole or lamp cell other than the two ends'.
   - `PowerEnv` is `{ open(ix, iy, iz): boolean; short(kind): string | null }`.
8. **`wireHits(base, box): boolean`**, exported for the session's block placement. Use a segment-box test (slab method).
9. **`protects`:**
   - The cell under a floor pole and under a pole lamp is kept, so the block they stand on can't be dug.
   - A bracket's wall is not kept. The spec says digging leaves the pole as it is.

**Tests (`tests/game/base.power.test.ts`):**
- `planPole`: floor pole, bracket, refused in open air.
- A wire is made to the nearest node of each network in reach, and none to a node behind a block.
- A machine plan and a block cell are refused on a wire.
- A wall lamp needs a face; a pole lamp needs a floor and headroom.
- Save and load round trip with poles, lamps, wires and charge.
- An old save without the fields loads with the starter kit counts.
- A corrupt wire end throws.
- Taking back a pole drops its wires.

Commit: `git add <each file by name> && git commit -m "feat(power): poles, lamps, batteries and wires in the base: planning, refusals, saving"`

---

### Task 4: the base runs its power through the solver, and the power screen

**Files:** Modify `src/game/base.ts` (`tick`, `screenState`, `power` report, lamp on-states) and `src/game/screens.ts` (`baseScreen` network lines); Test `tests/game/base.power.test.ts` (extend) and existing base/screen tests.

**What to build:**
1. **`tick` builds a `PowerInput`:**
   - Nodes:
     - every pole at its `wirePoint`;
     - every solar module at its access point, with `kw = MODULES.solar.kw × max(0, sun)`;
     - every battery at its access point, with `battery: true`.
   - Wires: `base.wires`.
   - Users:
     - every lamp at its `userPoint`, with `kw = power.lampKW`;
     - generators and extractors as `flexible`, generators first. Each one's `kw` is today's want for one machine: the generator's is `min(MODULES.generator.kw, splitWant × splitKWhPerKg / hours / nGen)`, and the extractor's is the same with its melt want.
   - `charge`: `base.charge`.
2. **`stepPower`:**
   - Then split water and melt ice from the granted kW, as today but per machine from `granted`.
   - Machine texts as today. "No power" when granted is 0 because it is unjoined or has no source left.
   - Store `this.power` (the report) and keep `this.network` filled for anything still reading it: `solarKW` is the sum of `inKW`, `usedKW` the sum of `usedKW`, and `machines` as today.
   - Old bases: their machines now need an access point or pole within 5 m, as the spec says.
3. **Lamp states.** `Base.lampOn(id): boolean` is true when the lamp is in `power.on`. `Base.powerRevision` is a counter that rises whenever the set of lit lamps changes, so the session can push lamps to the light grid only then.
4. **The power screen.** In the hatch wall's base screen, add one line per network under the machines:
   - "Network 1: 4.0 kW in · 2.3 kW used · battery 12/20 kWh". The battery part appears only with batteries.
   - Then "3 lamps off: not enough power" when `off > 0`.
   - Then "Not joined: 2 lamps" for lamps among `unjoined` (count lamps and machines separately: "Not joined: 1 machine").
   - Keep the existing room limit and the "and N more" rule.

**Tests:**
- A base with one solar array, a pole wired to it 6 m away, and three lamps near the pole. In full sun, all are lit and the network line reads right.
- In no sun with an empty battery, all lamps are off and "3 lamps off" is shown.
- A charged battery keeps them lit and its charge falls over ticks.
- A generator 8 m from the solar array with no pole gets "No power". With a pole near it, wired, it splits water.
- `powerRevision` changes only when the lit set changes.

Commit: `git add src/game/base.ts src/game/screens.ts tests/game/base.power.test.ts <other tests changed> && git commit -m "feat(power): the base's tick runs through power networks; the power screen lists them"`

---

### Task 5: models, wires and lamps drawn

**Files:**
- Modify:
  - `src/game/moduleModels.ts`: battery model; an access mast on solar and battery models; a `buildPole(bracket)`, `buildWallLamp()` and `buildPoleLamp()`, each returning `{ root, glass?: THREE.Mesh }`.
  - `src/game/baseView.ts`: sync poles, lamps and wires; set each lamp's glass to the lit or dark material from `base.lampOn`.
  - `src/game/itemIcons.ts`: build strip icons for the four new kinds.
  - `src/game/hud.ts` if the strip needs room for 10.
  - `src/data/tuning.ts`: model sizes and colours.
- Test: extend `tests/game/baseView*.test.ts`, or add `tests/game/powerView.test.ts`.

**What to build:**
- **Models.** Built from `ModelMaterials` only; plain shapes in the game's look.
  - **Pole:** a 1.9 m grey post with a crossbar and an insulator at the wire point.
  - **Bracket:** a small box on the wall side it is fixed to, with the insulator at the cell's middle. It faces the first closed neighbour, in the order −y, +y, −x, +x, −z, +z.
  - **Battery:** a squat box with a green top light, and a mast with a socket at the access point.
  - **Wall lamp:** a small box on the closed face, with a glass square.
  - **Pole lamp:** a 1.6 m post with a lamp head.
- **Lamp glass.** The lit material uses `glow` (emissive, from `ModelMaterials`' glow key). The dark one is dark grey. Both are made at the start of a visit through `ModelMaterials`, so `addObject` patches them. Switching lit or dark only changes which material a glass mesh uses.
- **Wires.** One `THREE.LineSegments` with a fixed-size position buffer: `maxWires` 256 in tuning, 12 segments a wire, with a sag of 4% of the span at the middle.
  - Rebuilt only when `base.revision` changes.
  - Drawn with one `LineBasicMaterial` made at visit start: dark copper, unlit.
- **Sync.** `baseView` adds and removes objects through `addObject` / `removeObject` as pieces come and go, as it does for machines and belts. A rebuilt child under an existing root needs `scene.patchObject` (see the JSDoc on `addObject`).

**Tests:**
- `buildPole(false)` and `buildPole(true)` have their wire point where `wirePoint` says.
- The wire buffer holds 12 segments a wire, and the sag points down.
- Switching a lamp's glass between lit and dark makes no new material (count `ModelMaterials` entries before and after).

Commit: `git add <files by name> && git commit -m "feat(power): pole, bracket, battery, lamps and wires drawn"`

---

### Task 6: the session: build mode, keys, lamps' light, debug

**Files:**
- Modify:
  - `src/game/buildMode.ts`:
    - keys 7–0 via `BUILD_KEYS` gaining build7 to build10;
    - pole, lamp and polelamp aim at the cell a block would go into (as the belt does) and plan with `planPole` / `planLamp`;
    - battery plans like a machine;
    - the ghosts use the new models.
  - `src/game/session.ts`:
    - `PowerEnv`: `open` from the world's solidity at the cell's middle, plus the base shape;
    - the block-place `blocked` hook also refuses a cell on a wire ("A power wire runs there");
    - after each base step, when `base.powerRevision` changed, call `light.setLamps(...)` with each lit lamp's light cell (a wall lamp's cell; a pole lamp's cell above);
    - `debugPower()`.
  - `src/scene/planetScene.ts`: `setLamps(cells)`, passed on to the light grid.
  - `src/main.ts`: expose `debugPower` on `window.game` in dev builds.
- Test:
  - extend `tests/game/buildMode.test.ts` (keys 7–0 choose the new kinds; a pole aims at the block cell);
  - a session-level test if one exists for the block-place hook, else a unit test of the hook function.

**What to build:**
- **`debugPower()`** returns `{ networks: PowerNet[]; lamps: { id; lit; joined }[]; wires: Wire[]; poles: Pole[] }`.
- **Dev helpers for the browser check:**
  - `debugBuildPole(x, y, z)`, `debugBuildLamp(kind, x, y, z)` and `debugBuildBattery(x, z)`, which plan and build from the kit and return the refusal or null;
  - `debugSun(share)`, if no way to set the sun exists, to force a shortage.

Commit: `git add <files by name> && git commit -m "feat(power): build mode, keys, lamp light and debug for poles, lamps and batteries"`

---

### Task 7 (controller): checks, README

- Full suite, `npx tsc --noEmit`, and `npm run build`.
- Real-GPU check on five worlds:
  1. Dig the 15 m shaft and tunnel.
  2. Build a pole by the solar array, brackets down the shaft, and a floor pole in the tunnel. The wires form.
  3. Place 3 wall lamps in the tunnel. They light; `debugLight` in the tunnel is above 0.4. Take a screenshot.
  4. Take the shaft-bottom bracket back: the tunnel goes dark.
  5. Put it back. Force a shortage: the furthest lamp goes off.
  6. Place a block on a wire: refused.
  7. Frames hold, and there are no page or shader errors.
- README: a power lines and lamps bullet.
