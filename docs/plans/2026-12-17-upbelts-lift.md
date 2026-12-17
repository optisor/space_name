# Upright belts and the lift (mines stages 3 and 4) Implementation Plan

**Goal:**
- Upright belt metres carry blocks and ore straight up a column, fed at the bottom and tipping out at the top onto a belt.
- A 1 m lift cage, laid with one click up a shaft, carries you between stops at every tunnel, using 3 kW of base power while it moves.

**Architecture:**
- **Upright belts** are belt metres with an `up` mark, so they reuse the belt network:
  - `linkBelts` links them upward and onto the hand-over belt;
  - `BeltNet` moves their riders straight up;
  - `beltView` draws a frame with buckets.
- **The lift:**
  - A pure `src/game/lift.ts` holds the stops (worked out from the world), the cage height and the target, and steps the cage.
  - The base holds and saves lifts, refuses building in their cells, and makes each lift a power user.
  - The session makes the cage part of the collision shape, carries the player and loose drops on its floor, and opens a small panel of stops with E.

**Tech Stack:** TypeScript, Three.js 0.171, Vitest (tests under `tests/`).

**Spec:** docs/design/mine-light-power.md, sections 3 and 4. The decisions recorded 2026-12-17 cover the hand-over cell, laying, and the lift joining power at its top.

## Global Constraints

- No new lights or materials during play. No allocation per frame in the belt step, the lift step, or the views' per-frame updates.
- Every behaviour number lives in `src/data/tuning.ts`:
  - `belts.upKit` 30;
  - `lift` {speed: 2, maxHeight: 40, cageHeight: 2.2, callReach: 2.5};
  - `power.liftKW` 3 (already there).
- `lift.ts` does not import Three.js.
- Old saves load: missing `up` means a flat belt; missing `lifts` means none; missing kit counts are the starter kit's.
- Plain words in comments and messages. No AI attribution anywhere. Stage files by name; never `git add -A` or `git add .`.
- Tests live under `tests/`. Run only the tests named in your task and `npx tsc --noEmit`. The full suite runs once, at the end.

## Shared names

- **`src/data/modules.ts`:**
  - `BuildKind` gains `'upbelt'` and `'lift'`, and `BUILD_KINDS` appends them in that order.
  - `BUILD_NAMES`: upbelt 'Upright belt', lift 'Lift'.
  - `STARTER_KIT`: upbelt 30 (metres), lift 1.
- **`src/data/keys.ts`:** `build11: ['Minus']`, `build12: ['Equal']`. The strip labels them "−" and "=".
- **`base.ts`:**
  - `Belt` gains `up?: boolean` (saved as `up: true` only when set).
  - `Lift { id: number; x: number; z: number; y0: number; y1: number; cage: number; fromKit: boolean }`:
    - `y0` is the bottom cell, where the cage floor rests on the floor below;
    - `y1` is the top cell, one above the ground's surface;
    - `cage` is the cage floor's height in metres.
  - `Base.lifts: Lift[]`.
  - `Base.liftWants: Map<liftId, boolean>`, set by the session each frame the cage has a target, and read by `tick` as the lift's power need.
- **`lift.ts`:**
  - `liftStops(lift, open: (ix, iy, iz) => boolean): number[]`: floor heights of the stops, bottom to top.
  - `class LiftCage { target: number | null; step(dt, powered): number }`: returns the cage's move this step.
- **Debug, in the session:** `debugBuildUpBelt(x, y, z, dir)`, `debugBuildLift(x, y, z)` and `debugLift()`, which returns `{ lifts: { id, cage, target, stops, powered }[] }`; plus `debugCallLift(id, stopIndex)`.

---

### Task 1: upright belts in the base and the belt network

**Files:**
- Modify: `src/data/modules.ts`, `src/data/keys.ts` and `src/data/tuning.ts` (the shared names for `upbelt` and `lift`, and `belts.upKit`), `src/game/base.ts`, `src/game/belts.ts`.
- Test: `tests/game/upbelt.test.ts` (new), and existing belt and base tests if the catalog change touches them.

**What to build:**
1. **Catalog and keys** for both new kinds. `lift` is only listed here; Task 3 builds it.
   - Where an exhaustive `Record<BuildKind, …>` needs entries (icons, models, the HUD), add minimal safe stubs and list them in the report. Task 2 and Task 4 replace them.
2. **`Belt.up`.** It is saved and loaded. An old belt has none.
   - A belt and an upright metre cannot share a cell.
   - The kit counts `upbelt` metres apart from `belt` metres. Taking one back returns it to its own count.
3. **`linkBelts`:**
   - An upright metre's next is the upright metre directly above it (same x and z, y+1).
   - The top metre's next is the flat belt at `(x + dx, y + 1, z + dz)` for its facing `dir`. If there is none, it has no next (an end).
   - A flat belt links into an upright metre only at the same height (dy 0), and only into the column's bottom metre (one with no upright metre below it). The head-on rule doesn't apply to upright metres.
   - Joint heights `e0` and `e1` aren't used for upright metres. Give them `y + floor` and `y + 1 + floor` so nothing reading them breaks.
4. **`BeltNet` paths for an upright metre:**
   - The rider rises from the cell's bottom middle (`y + 0.2`) to its top (`y + 1.2`) as progress goes 0→1, with x and z fixed at the middle.
   - The top metre's path rises over progress 0–0.6 to `y + 1.2`, then moves over 0.6–1 to the next belt's middle, at that belt's top height.
   - Riders queue as on flat belts, one to a metre.
   - `top(i)` and `surface(i, u)` return sensible values for upright metres, so arms can put onto a column's bottom.
5. **`planUpBelt(base, cell, dir, env): BeltPlacement & { up: true }`:**
   - The cell must be open and clear of other pieces, wires (`wireHits`), pole and lamp cells, and lift cells (Task 3 adds the lift check here too).
   - The cell below must be closed ground or an upright metre.
   - The cell above the top metre must stay open. Refuse placing anything there later: `planBelt`, blocks, poles and lamps say "An upright belt tips out there".
   - The kit must not be out.
   - `Base.build` handles it.
6. **`protects`:** the block under a column's bottom metre is kept.

**Tests:**
- A column of three fed by a flat belt at its bottom carries a rider up and onto the hand-over belt one cell up and forward. Check the rider's y rises 1 m per metre at `belts.speed`.
- A column with no hand-over belt holds its rider at the top, and the next one waits a metre below.
- An arm's `accept` onto the bottom metre works.
- A flat belt can't link into a column's middle.
- Save and load keep `up`, and an old save loads flat.
- `planUpBelt` refuses open air, needs a floor or a metre below, refuses on a wire, and keeps the tip-out cell free.

Commit: `git add <files by name> && git commit -m "feat(belts): upright belt metres carry riders straight up a column and tip out onto the belt in front"`

---

### Task 2: upright belts drawn and built

**Files:**
- Modify: `src/game/beltView.ts` (the upright metre: a frame of two rails with buckets on a loop, instanced like flat metres and animated by the same belt time), `src/game/buildMode.ts`, `src/game/itemIcons.ts`, `src/game/hud.ts` (strip labels "−" and "="), `src/game/session.ts` (`debugBuildUpBelt`; the block-place hook refuses the tip-out cell), `src/main.ts`.
- Test: extend the beltView and buildMode tests.

**What to build:**
- **Build mode:**
  - With the upright belt chosen, aim at the cell a block would go into. If the aimed thing is an upright metre, aim at the cell above it.
  - Plan with `planUpBelt` facing the way you look (as belts do). R and the wheel turn its facing.
  - The ghost is the upright metre model.
- **Strip icon:** from the model.
- **The view's per-frame update:** no allocation.

**Tests:**
- Keys − and = choose the two new kinds.
- Aiming at an upright metre plans the cell above.
- The upright model's height is 1 m and its buckets move with belt time.

Commit: `git add <files by name> && git commit -m "feat(belts): upright belts drawn, built from the strip, and debug helper"`

---

### Task 3: the lift's model and the base's lifts

**Files:**
- Create: `src/game/lift.ts`.
- Modify: `src/data/tuning.ts` (the `lift` block); `src/game/base.ts` (`Lift`, `lifts`, `planLift`, build/takeBack, save/load, refusals, `protects`, the power user in `tick`, `userPoint` for lifts, `liftWants`); `src/game/screens.ts` (a lift off counts as a machine off: "1 machine off: …").
- Test: `tests/game/lift.test.ts` (new), plus `tests/game/base.power.test.ts`.

**What to build:**
1. **`liftStops(lift, open)`:**
   - The bottom stop is `y0` (the floor of the shaft) and the top stop is `y1`.
   - Every y in `(y0, y1)` is a stop where any of the four side cells at y is open, the cell above that side cell is open, and the cell below that side cell is closed.
   - It returns floor heights (cell y values), bottom to top.
2. **`LiftCage`:**
   - It holds `y` (the cage floor) and `target`.
   - `step(dt, powered)` moves toward the target at `lift.speed` when powered, stops exactly at the target (then `target = null`), and returns the move.
   - Unpowered, it doesn't move.
   - No allocation.
3. **`planLift(base, cell, env): LiftPlacement` `{ kind: 'lift', x, z, y0, y1, why }`:**
   - `cell` is the aimed floor cell. It must be open with closed ground below.
   - Go up while the cell is open, to the first cell whose middle is at or above the ground's height plus 1. That is `y1`, and it must be open too.
   - Refuse:
     - a run taller than `maxHeight` ("Too tall for a lift");
     - a run that reaches open sky in under 2 cells ("Lay it at the bottom of a shaft");
     - any cell of the run holding a belt, upright belt, pole, lamp, hatch or machine footprint, or on a wire ("A power wire runs there");
     - the kit being out.
4. **Base:**
   - `lifts` are saved and loaded with validation. A cage saved mid-move loads at the nearest stop; with no world at load, round to the nearest whole y within `[y0, y1]` and let the session snap it to a stop.
   - Take-back returns it to the kit.
   - Every plan (blocks via `blockRefusal`, belts, upright belts, poles, lamps, hatches, machines) refuses a lift cell: "The lift runs there".
   - Wires can't pass through lift cells: add their boxes to `pieceBoxes`.
   - `protects` keeps the block under `y0`.
5. **Power:**
   - In `tick`, each lift is a fixed user at `(x + 0.5, y1 + 0.5, z + 0.5)` with `kw = power.liftKW` when `liftWants.get(id)` is true, else not a user.
   - `Base.liftPowered(id)` is true when it was in `power.on` the last tick. A lift that wants nothing reads as powered if joined to a network with a source, so the panel can say "No power" before you press.

**Tests:**
- Stops for a made-up shaft with tunnels at two depths, including a tunnel dug later (call again) and one filled.
- The cage moves at 2 m/s and stops exactly at its target, and doesn't move unpowered.
- `planLift` lays to one above the surface, refuses too tall, refuses a run blocked by a belt, and refuses on a wire.
- A block in a lift cell is refused.
- Save and load, and the nearest-stop snap.
- A wanting lift on a network short of 3 kW is off, and furthest-first applies with lamps.
- `liftPowered`.

Commit: `git add <files by name> && git commit -m "feat(lift): lifts in the base: stops, the cage, planning, refusals, saving and power"`

---

### Task 4: the lift in play

**Files:**
- Modify:
  - `src/game/moduleModels.ts`: `buildLiftRun(height)`, the rails, and `buildLiftCage()`, a 1 × 1 × 2.2 cage of corner posts, a floor and a top frame, no door; call buttons as small boxes at each stop's open side.
  - `src/game/baseView.ts`: lift runs and cages; move the cage each frame.
  - `src/game/baseShape.ts`: the cage floor and its 4 corner posts are solid at the cage's height.
  - `src/game/player.ts`: a platform move.
  - `src/game/session.ts`: the cage step each frame, calling, riding, the panel, drops riding, `debugLift` / `debugCallLift` / `debugBuildLift`, build mode for the lift.
  - `src/game/buildMode.ts`: aim at the floor cell; the ghost is the whole run.
  - A new small DOM panel, `src/game/liftPanel.ts`, styled like the stores panel in `game.css`.
  - `src/main.ts`.
- Test: `tests/game/liftPanel.test.ts`, plus extensions to the player and buildMode tests.

**What to build:**
1. **Each frame:**
   - For each lift, set `base.liftWants` to whether its cage has a target, then step the cage with `powered = base.liftPowered(id)`.
   - Move the cage in the shape. Keep the shape object stable and update only the cage's y, so `BaseShape` isn't rebuilt every frame: add a `setCage(id, y)` to `BaseShape`.
2. **Riding:**
   - `Player` gains `carry(dy)`. When the player's feet rest on a cage floor (x and z inside the cage's cell, feet within 0.05 m of the floor), the session calls `player.carry(dy)` before `player.update`. When going up, the player moves first, then the cage, so neither passes through the other.
   - Drops whose middle is inside the cage's cell, resting within one drop size of its floor, move with it.
3. **Calling:** looking at a lift's call button or its rails within `lift.callReach` at a stop, E calls the cage to the stop nearest your feet. Unpowered, the HUD says "No power".
4. **The panel:**
   - Standing in the cage, E opens the lift panel: a column of stop buttons named "Surface" for the top and "−N m" for the others (depth below the top stop, whole metres), the current one marked, "No power" when unpowered.
   - Clicking a stop sets the target and closes the panel. Esc closes it.
   - The panel patches in place (no rebuild per frame), like the stores panel.
5. **Loading:** on a visit start, snap each cage to its nearest stop.
6. **Build mode** for the lift, with the ghost the whole run, red or green.

**Tests:**
- `player.carry` moves the player with the cage and keeps feet on the floor.
- The panel lists stops with the right names, marks the current one, and a click sets the target.
- Build mode with = plans a lift from the aimed floor cell.
- `BaseShape.setCage` moves the cage collision without rebuilding.

Commit: `git add <files by name> && git commit -m "feat(lift): the lift drawn, called, ridden and built; its panel of stops"`

---

### Task 5 (controller): checks, README

- Full suite, `npx tsc --noEmit`, and `npm run build`.
- Real-GPU check on five worlds:
  - **Upright belt:** dig the shaft and tunnel, lay a 12 m column from a tunnel belt to a surface belt to the loading port, and ride ore up it.
  - **Lift:** lay a lift in a 1 m shaft dug beside the first, and ride it from the bottom to the surface and back, carrying a block.
  - **Power:** cut the lift's power and see it stop with "No power".
  - Frames, page errors.
- README bullets.
