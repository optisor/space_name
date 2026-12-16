# Conveyor belts — implementation plan

**Goal:** stage 4 of the base logistics.
- **Laying.** Belts are laid one metre at a time like blocks (build mode key 6), each metre pointing one of four grid
  directions. The kit carries 100 m.
- **Joining and motion.** A metre passes blocks and ore to the metre in front of it: level, or one block up or down,
  drawn as a ramp. Things ride 1 m apart at 1 m/s and queue at a run's end until taken off.
- **Ends.** A run's end belongs to the machine whose arm reaches it: the builder first, then the loading port (which
  gets an arm), then the nearest storage unit. That arm takes things off: the builder what its queue needs, a storage
  unit anything it has room for, the port anything the hold has room for.
- **Starts.** Storage arms put blocks the builder's queue needs onto runs that end at the builder. The builder's arm
  puts finished blocks from jobs marked "Belt" onto runs that end at a storage unit or the port.
- **Builder jobs.** Each job carries a Tray / Belt choice, set by a switch on its recipe card and flipped by clicking
  its picture in the queue.

**Architecture:**
- **Pieces.** Belt metres are base pieces like hatches: `Base.belts`, `planBelt`, saving, take-back, and a `'belt'`
  collision slab.
- **Motion** is a new pure module, `src/game/belts.ts` (`BeltNet`). It builds the run graph from the pieces and moves
  what rides.
- **What rides** is ordinary drops, claimed and held by the belt (owner `BELT_OWNER`), so the existing instanced drop
  mesh draws them and arms take them through the existing claims.
- **Arms.** `MachineArm` gains two moves:
  - putting a carried drop onto a belt start, where it is handed to the belt;
  - taking a drop off a belt end, handed from the belt to the arm.

  `BaseArms` decides who puts what where, and adds the port's arm.
- **Builder.** `BuilderUnit` gains per-job outputs and a belt outbox.
- **View.** A belt view of instanced meshes from existing materials, the build-mode ghost, and the builder screen's
  switches.

**Tech Stack:** TypeScript, Three.js 0.171, Vite, Vitest.

**Spec:** [docs/design/logistics.md](../design/logistics.md) section 4 (binding), with the storyboard
`docs/storyboards/conveyor-belts-mockup.html`. It builds on sections 2 and 3 and their code: `MachineArm`, `ArmInput`,
`BaseArms`, claims and held drops, storage units and hand-outs. Everything there keeps working.

## Global Constraints

- Nothing about how the work was produced may appear anywhere: not in commits, code, comments or docs. No
  `Co-Authored-By` or "Generated with" lines, and no folders named after tools.
- Stage files by name (`git add <file> <file>`). Never use `git add -A` or `git add .`.
- Commit messages follow the repo's style: `feat(game): ...`, `fix(game): ...`.
- Every number that is behaviour goes in `src/data/tuning.ts` with a comment. Model shapes stay in the model files.
- `belts.ts`, `machineArm.ts`, `arms.ts`, `base.ts`, `builderUnit.ts` and `drops.ts` never import Three.js.
- No per-frame allocation in `BeltNet.step`, `MachineArm.step`, `BaseArms.step` or the want functions. The exception
  is the item a gripped drop becomes, once a cycle. The run graph is rebuilt only when the pieces change (base
  revision). Decisions about what to put on a start run on an arm's scan, not every frame.
- No lights or new material kinds during play. The belt view is instanced meshes built from `mats.get(...)` standard
  materials. It is created at load and in the scene at `warmShaders()`, even with no belts, and its capacity grows by
  rebuilding the instanced mesh with the same materials. The port's arm is `buildArm(mats)`, built at load.
- Existing behaviour stays: blocks, digging and partial ground; the builder's queue, sources, tray and Take all;
  stage 2 arms; stage 3 storage units, gathering and hand-outs; the loading port's E screen.
- The full test suite runs once, at the end of the last code task (Task 4). Each task runs only its focused test files
  plus `npx tsc --noEmit -p .`.
- Real-GPU checks only in Chrome with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`.

## Plan rulings

1. **The piece.** `'belt'` joins `BuildKind` and `BUILD_KINDS` (last, key 6), with `BUILD_NAMES.belt = 'Belt'` and
   `STARTER_KIT.belt = 100` (metres). It is not a module.
   - `Base.belts: Belt[]`, where `Belt` is `{ id, x, y, z, dir: Dir, fromKit }` (cell coordinates).
   - Older saves load with no belts. An older kit without `belt` gets 100 less the metres placed.
   - Take-back (X on a belt metre) returns it to the kit (when `fromKit`). Anything riding on it becomes an ordinary
     resting drop at the cell, unclaimed.
2. **Placing** (`planBelt(base, cell, dir, env)`, like `planHatch`). The cell must:
   - be `EMPTY`, or partial ground the block rules would replace;
   - have solid below;
   - be within `B.range` of the lander;
   - be clear of the lander's `landerClear`, machines, the builder, hatches, `fixtures` (posts and port) and bodies,
     and not already a belt;
   - then pass the kit check.

   The env takes the same `world`, `lander`, `bodies` and `short` as `HatchEnv`. Build mode aims a belt with
   `aimCell()`, as hatches do, and its direction is `dirFacing(yaw)`; the wheel/R turns it a quarter, as for hatches.
   Placing on partial ground uses the same replace rule as placing a block (find it in the session's place path).
3. **Protection.** `Base.protects(b)` also covers the cell under each belt, so digging it is refused. The refusal text
   is "A belt stands on it": find where the existing protected-block message is chosen, and add the belt case.
4. **Collision.** Each belt adds a `'belt'` shape: a slab the cell's full width, `T.belts.height` (0.2 m) tall, which the
   walker steps onto (it is under the step-up), the mule's planner treats as passable ground, and drops ignore. If
   `ShapeKind` collision needs an `EXTENTS` entry, it is `[0.5, height, 0.5]` about the cell's middle.
5. **The graph** (`BeltNet.rebuild(belts)`, run on a base revision).
   - Each metre's next is the belt in the cell one step along `dir`, at the same y, else y+1, else y−1 (first found).
     The next metre must not point straight back.
   - Starts are metres nothing points into; ends are metres with no next.
   - Several metres may feed one (a join). A loop has no end and simply circulates. Into a join one feeder at a time
     has the turn, round-robin; the others' riders wait at their metres' middles (1 m short of the join's), so riders
     never overlap.
   - **Ramps (amended by the final review).** A step's slope lives in the column of the LOWER of the two metres, so it
     never clips the block under the higher one:
     - step up (A at y, next B at y+1): A is the slope, rising from y+H at its back edge to y+1+H at its front edge;
     - step down (A at y, next B at y−1): B is the slope, falling from y+H at its back edge to y−1+H at its front edge.
     - A step links only when both metres point the same way and the lower metre has that single feeder. A metre
       carries at most one slope, so a dip whose second step would put a second slope on the same metre does not link
       that step (the run ends there). A sloped metre that is a join does not link.
     - Headroom: the slope rises H into the cell above the lower metre, which must be clear. `planBelt` refuses a metre
       that would make a ramp whose headroom cell is solid ("No room for the ramp"); placing a block into the cell over
       a slope is refused ("A belt ramp runs under it"); a belt in that cell keeps the step from linking.
     - `linkBelts(belts)` (base.ts) gives each metre's next and slope; `BeltNet` exposes `slope(i)` and `surface(i, u)`.
       The riders' path, `BeltNet.top(i)` (the slope's middle) and `BeltView` all read that one source. The chevrons
       follow the slope, spaced along the ground so they run evenly. The collision slab stays flat under a slope.
   - Each metre's path for a rider runs from its middle-top to the next metre's middle-top across the ground; its
     height is the top it is over (this metre's for the first half, the next's for the second). Precompute per metre
     its top middle, the next's x and z, and its top's height at its back and front edges into flat arrays.
   - Pure; tests use plain belt lists.
6. **Riders.** A rider is a drop held and claimed by `BELT_OWNER` (−2).
   - `BeltNet` keeps per metre at most one rider and its progress `0..1` toward the next metre. It moves riders at
     `T.belts.speed` (1 m/s, so 1 m spacing comes from one rider per metre).
   - A rider moves on into the next metre only when that metre is free and its own progress reaches 1. Otherwise it
     waits at progress 1, if it is not on an end. On an end it waits at the end's middle (progress 0, `waiting`).
   - Each step it writes each rider drop's x/y/z (middle-top + half a drop) and leaves its spin.
   - `BeltNet.accept(d, beltIndex): boolean` takes a drop onto a free start: the drop must be held by the caller; it is
     transferred to `BELT_OWNER`.
   - `BeltNet.endRider(beltIndex): Drop | null` gives a waiting rider on an end.
   - `BeltNet.release(d, toKey)` hands an end rider to an arm: its claim and hold move to `toKey`, and it leaves the
     belt.
   - Drops gains `transfer(d, fromKey, toKey): boolean`, which moves claim and hold.
   - Riders are saved through the base: `Belt` JSON carries `rider?: { item, progress }`, and on load they are made
     again with `putHeld`. Held drops are not in `Drops.saved()`, so nothing is saved twice.
   - On a new visit (new drops), `BeltNet` remakes its riders from the base's saved riders.
7. **Who owns an end.**
   - `BaseArms.endOwner(beltIndex)` checks, in order: the builder's arm, the port's arm, then storage arms by distance.
     The first whose `reachesClaw` covers the end metre's top middle wins.
   - Computed on a base revision into a flat array; −1 when nobody's arm reaches it.
   - `BaseArms.runEnd(startIndex)` follows a start to its end, stopping after `belts.length` steps for loops.
8. **Arm moves.** `MachineArm` gains two moves.
   - **Put on a start.** `handOut(drops, store, material, dest, destInput)` gains a destination kind `'belt'` via a new
     `handOutToBelt(drops, store, material, beltIndex, net)`. At arrival over the start's top it calls
     `net.accept(d, i)`. If the start became occupied meanwhile, it waits there, holding, until free, giving up after
     `T.belts.putWait` (3 s) by putting the block back (`restore`) and folding.
   - **Builder outbox.** The builder's arm hands out from the builder's outbox: an `ArmInput`-like store of finished
     Belt blocks (see ruling 10) used as the `store`.
   - **Take off an end.** `takeFromBelt(drops, net, beltIndex, input)` reaches to the end rider. At grip it calls
     `net.release(d, key)`, then follows the normal swing into its own input (the builder's input, the store, or for the
     port arm the hold, see ruling 9).
   - Both moves reuse `moveTo`, timing and the held-drop positioning. Gathering and stage 3 hand-outs are unchanged.
9. **The port's arm.**
   - Key `PORT_ARM` (−3), kind `'port'`.
   - Its site: post at `T.base.arm.post.port` = `[0.9, -0.6]` from the port's middle (port frame = world, yaw 0), its
     foot on the port's ground, `into` over the chute top `[0, 1.3, 0]`, `clear` from the port's top.
   - It exists once `Base.port` is set.
   - Its input is an `ArmInput` whose `put` is the lander's hold (pass the hold `Cargo` to `BaseArms`). Room is
     checked with `hold.fits(kg)`.
   - It never gathers drops: its want is −1 for ground drops.
10. **Builder jobs.**
    - `BuilderUnit.queue` stays `RecipeId[]`, plus a parallel `out: ('tray' | 'belt')[]`.
    - `enqueue(r, n, out = 'tray')`. A finished job adds its block to `tray[r]`, or, for `'belt'`, to `outbox` (an
      `ArmInput` over an unlimited `Cargo`, block items).
    - `flip(i)` toggles queued job i.
    - Saving: `BuilderJSON.out?` and `outbox?`, both optional for older saves.
    - Take all also hands back the outbox.
    - The screen: a recipe card has a Tray / Belt switch (session state, default Tray) used when queueing from it. A
      queued Belt job's picture has an arrow badge. Clicking a queued picture calls `flip`.
    - The status line counts outbox blocks as "n to belt" when there are any.
11. **What goes on a start** (on a resting arm's scan, as stage 3's hand-out decision).
    - A storage arm, for each start within its `reachesClaw` whose `runEnd` is owned by the builder: if the builder
      wants a material it holds, counting riders already on that run and its own carried block, it hands one on.
    - The builder's arm, for each start within its reach whose run ends at a storage unit or the port: if its outbox
      holds anything, it hands one on.
    - One move at a time per arm.
    - Belts are another route next to stage 3's arm-to-arm hand-outs. When both are possible, the arm-to-arm one is
      tried first.
12. **What comes off an end** (on a resting arm's scan). The owner arm takes a waiting rider:
    - the builder's arm, any block (amended by the final review: a spare its queue doesn't need waits in its input, and
      Take all returns it, so no spare blocks its run);
    - a storage arm when the rider fits its room;
    - the port's arm when the hold fits it.

    Otherwise the rider waits, and the run queues behind it.
13. **Debug.** `Session.debugBelts()` reports the belts (cell, dir, next index, start/end, rider id and progress), each
    end's owner and the riders. It is exposed in dev as `game.debugBelts`, for the real-GPU check.

## Tuning

Add after `base.storage`:

```ts
    // Conveyor belts (logistics design, 4).
    belts: {
      speed: 1,        // m/s things ride: one per metre, so 1 m apart
      height: 0.2,     // m, the belt's frame: a low step you, the mule and drops pass over
      putWait: 3,      // s an arm holding a block over an occupied start waits before putting it back
    },
```

Under `base.arm.post` add `port: [0.9, -0.6]`; under `base.arm.into` add `port: [0, 1.3, 0]`.

---

### Task 1: Belt pieces in the base (pure)

**Files:** `src/data/modules.ts`, `src/data/tuning.ts`, `src/game/base.ts`, `src/game/baseShape.ts`,
`tests/game/base.test.ts` (and `tests/game/baseShape.test.ts` if collision tests live there), `tests/data/modules.test.ts`.

**Interfaces produced:** `'belt'` BuildKind (key 6) with kit 100; `Belt`; `Base.belts`; `addBelt`/`removeBelt` (or via
the existing `build`/`takeBack` paths with a `belt` placement/piece kind); `planBelt`; `BeltEnv` (= HatchEnv's fields);
`BeltPlacement { kind: 'belt'; x; y; z; dir; why }`; protection; the `'belt'` collision shape; saving; `T.belts`; the
`post.port`/`into.port` tuning.

Requirements: plan rulings 1–4. Riders' JSON (`rider?`) is defined here as an optional field that loads and saves
verbatim, so Task 2 can use it.

Tests first:
- `planBelt`:
  - accepts an empty supported cell in range;
  - refuses full, unsupported, out of range, inside the lander's clearance, overlapping a machine, the builder, a
    hatch, a post or the port, or an already-belted cell;
  - refuses with no kit left (with free building off);
  - the dir is kept.
- Building a belt placement adds a `Belt` and takes a metre from the kit. Taking it back returns the metre.
- `protects` covers the cell under a belt.
- The collision shapes include a `'belt'` slab per belt.
- Save → load keeps belts (with `rider` passed through). Older records load with none, and an older kit gets 100.

Steps: tests (fail) → implement → tests (pass) → `npx tsc --noEmit -p .` → commit
`feat(game): belt metres as base pieces, laid like blocks, 100 m in the kit`.

### Task 2: `BeltNet`: the graph and what rides (pure)

**Files:** new `src/game/belts.ts`, `src/voxel/drops.ts` (`transfer`), new `tests/game/belts.test.ts`,
`tests/voxel/drops.test.ts`.

**Interfaces consumed:** `Belt` (Task 1), `Drops.putHeld/hold/claim/owner/letGo`.

**Interfaces produced:**
- `BELT_OWNER = -2`;
- `class BeltNet { rebuild(belts); step(dt, drops); accept(d, i): boolean; endRider(i): Drop | null; release(d, toKey): boolean; isStart(i); isEnd(i); next(i); top(i): Vec3 (writes into a passed out); riders(): readonly … for saving; load(belts, drops) to remake riders from saved JSON; drop(i, drops) to spill a metre's rider when it is taken back }`;
- `Drops.transfer(d, fromKey, toKey)`.

Requirements: plan rulings 5–6.

Tests first:
- The graph: a straight run (start and end), a ramp up and a ramp down (next found at y±1), a join (two starts, one
  end), a loop (no end), and no next for a metre pointing back into its neighbour.
- Motion:
  - a rider accepted at a start reaches the end of a 5 m run in 4 s (±1 frame) and waits there;
  - a second rider queues 1 m behind;
  - after `release` of the end rider, the queue moves on;
  - `accept` refuses an occupied start;
  - riders are positioned on the path, rising on a ramp.
- `transfer` moves the claim and hold, and refuses when the `from` key is not the owner.
- Save → load remakes riders at their progress; a metre taken back spills its rider as a resting, unclaimed drop.
- `step` allocates nothing: write the test as the other files do, if they have such a check. Otherwise make sure by
  reading the code.

Steps as Task 1. Commit `feat(game): belts carry blocks and ore metre by metre, queueing at a run's end`.

### Task 3: Arms and belts; the port's arm; builder jobs to the belt (pure)

**Files:** `src/game/machineArm.ts`, `src/game/arms.ts`, `src/game/builderUnit.ts`, `tests/game/machineArm.test.ts`,
`tests/game/arms.test.ts`, `tests/game/builderUnit.test.ts`.

**Interfaces consumed:** Tasks 1–2.

**Interfaces produced:**
- `MachineArm.handOutToBelt(...)`, `MachineArm.takeFromBelt(...)`, `ArmKind` `'port'`;
- `BaseArms` gains:
  - a `BeltNet` (or takes one);
  - the hold `Cargo` (a constructor or `step` parameter: choose the less invasive, and say which);
  - the port's arm `PORT_ARM`;
  - `endOwner(i)`, `runEnd(i)`;
- `BuilderUnit`: `out`, `outbox`, `enqueue(r, n, out?)`, `flip(i)`, Take all including the outbox, JSON.

Requirements: plan rulings 7–12. `BaseArms.step` gains the belt step, run before the arms, so riders move. Keep every
existing test passing.

Tests first, with a real `Drops` on flat ground as `arms.test.ts` does:
- A storage unit beside a run's start, with the run ending by the builder: the unit puts the regolith the queued
  brick needs on the start (2, no more), it rides, and the builder's arm takes it off into the builder's input.
- A Belt job: its finished brick goes to the outbox, not the tray. The builder's arm puts it on a run that ends at a
  storage unit, whose arm takes it in.
- A run ending at the port: the port's arm puts what arrives into the hold. It waits when the hold is full.
- End ownership: the builder before the port before storage; nobody when no arm reaches.
- An end nobody wants (a full unit): riders queue and the start's arm stops putting on.
- `flip`, `enqueue` with out, Take all including the outbox, and save/load of out and outbox.
- Stage 3 hand-outs still happen when there are no belts (the existing tests).

Steps as Task 1. Commit `feat(game): arms put onto belt starts and take off their ends; the port gets an arm; builder jobs can go out by belt`.

### Task 4: The belts in the game (last code task: one full run)

**Files:**
- new `src/game/beltView.ts`;
- `src/game/buildMode.ts`, `src/game/itemIcons.ts`, `src/game/builderScreen.ts`, `src/game/baseView.ts` (the port arm
  model), `src/game/session.ts`, `src/main.ts`, `src/data/keys.ts`;
- tests: `tests/game/beltView.test.ts`, `tests/game/buildMode.test.ts`, `tests/game/builderScreen.test.ts`, and others
  as relevant.

Requirements:
- **The view.** `BeltView` draws each metre: the frame (dark trim material), the top (a lighter one) and a chevron mark,
  with a ramp for metres whose next is a block up or down.
  - It uses instanced meshes from `mats.get(...)` standard materials, built at load and in the scene at
    `warmShaders()`. It grows by rebuilding with the same materials.
  - It refreshes on a base revision.
  - The top's chevrons step forward along the run, so the belt visibly moves. That is a per-frame instance matrix
    update with no allocation.
- **Build mode.** Key 6 selects Belt (bind `Digit6` as Task 4 of stage 3 bound `Digit5`).
  - The ghost is a belt metre in the aimed cell, pointing `dirFacing(yaw)`, green or red with the reason. The wheel/R
    turns it.
  - Click places one metre. X on a belt metre takes it back. Check how `pickPiece` finds pieces, and add belts.
  - The strip picture is a belt metre (pictures, not text).
- **Digging.** The protected-block message for a belt's support says "A belt stands on it".
- **Builder screen.** Ruling 10's switch, badges and flip.
- **The port's arm** is drawn (`buildArm(mats)` at load, posed by `drawArms`).
- **Session.** Steps the belts with the arms (the belt step happens inside `BaseArms.step`), passes the hold, saves
  riders through the base, and remakes riders on a visit.
- **Debug.** `debugBelts()` (ruling 13), exposed in `main.ts` in dev.
- **Tests:**
  - `BeltView` builds instances for belts and ramps and grows past its capacity;
  - build mode chooses Belt with key 6, and its ghost points `dirFacing`;
  - the builder screen switch and flip;
  - `pickPiece` finds a belt.
- Then run the **full suite** once (`npx vitest run`) and `npm run build`, and report both.

Commit `feat(game): belts in the game: laid in build mode, drawn moving, the port's arm, builder jobs to the belt`.

### Task 5 (controller): README, real-GPU check on five worlds, review page

- README: a "Conveyor belts" bullet under The base, and the loading port's line updated.
- A real-GPU check on each world:
  - lay belts with the ghost (straight, a ramp up a block step);
  - storage → builder by belt;
  - a Belt job → storage;
  - a run to the port → the hold;
  - queueing at a full end;
  - the belt's motion;
  - frames keep the display pace;
  - no page errors.
- `reviews/conveyor-belts-review.html`.
