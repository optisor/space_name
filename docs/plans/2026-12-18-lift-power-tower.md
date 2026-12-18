# The lift's power tower: implementation plan

**Goal:** The lift is powered only through a wire you can see, joined to a tall tower over the top of its shaft.

**Architecture:** A lift becomes a wire node at its tower's socket. Every list of wire nodes (isNode, wirePoint,
networkOf, wiresFor, the power step's nodes) gains the lifts. The lift's placement carries planned wires like a pole's,
so the generic place, pick up, put back and set down paths handle them. The power user of a lift joins only its own
node. The view adds a tower model over the run.

**Tech stack:** TypeScript, Three.js 0.171, Vitest.

**Spec:** [docs/design/lift-power-tower.md](../design/lift-power-tower.md)

## Global constraints

- Behaviour numbers go in `src/data/tuning.ts` under `T.lift.tower`:
  - `height: 5`: m, the tower's top over the top stop's floor.
  - `clear: 2.5`: m, the ring of beams over that floor.
  - `socket: 4.5`: m, the socket's height over that floor.
- No new materials or lights during play; models use `ModelMaterials` (`mats.get`) like the other pieces.
- No per-frame allocation.
- Pure modules (`src/game/base.ts`, `power.ts`, `lift.ts`) don't import Three.js.
- Tests: run focused tests while working; the controller runs the full suite at the end.
- No AI attribution anywhere (commits included); stage files by name, never `git add -A` or `git add .`.

---

### Task 1: The lift as a wire node, wire-only power, the tower's room, old saves

**Files:**
- `src/data/tuning.ts`
- `src/game/base.ts`
- `src/game/power.ts`
- `src/game/session.ts` (only where a lift placement is finished, so its wires are made)
- Tests in `tests/game/base.power.test.ts`, `tests/game/power.test.ts` and the base lift tests (`tests/game/*lift*`,
  `baseMove`), plus the save tests.

**Produces (used by Task 2):**
- `liftSocket(l: { x; z; y1; size? }): Vec3`, exported from `base.ts`. It is the socket point: on the leg at the
  footprint's +x/+z outer corner (`x + size`, `z + size`), `y1 + T.lift.tower.socket` high.
- `towerTop(l): number`, exported from `lift.ts`. It is the highest cell y the tower takes:
  `l.y1 + Math.ceil(T.lift.tower.height) - 1`.
- `LiftPlacement.wires: Wire[]`.

**Steps (test first for each):**
1. **Tuning.** Add `T.lift.tower = { height: 5, clear: 2.5, socket: 4.5 }`, each with a comment.
2. **A lift is a node.**
   - `Base.isNode` is true for a lift id.
   - `wirePoint(base, id)` gives `liftSocket` for a lift.
   - `networkOf` and `wiresFor` include lifts as nodes.
   - `removeLift` drops its wires.
3. **Power.**
   - In `Base.step`, push each lift as a node `{ id, ...liftSocket(l) }`, with no kw and no battery.
   - Its user (fixed or probe, as today) carries `node: l.id`.
   - In `stepPower`, a user with `node` set joins exactly that node: no 5 m search, and unjoined if the node is missing.
   - Tests:
     - an unwired lift near a sourced pole has no power ("No power");
     - wired to the pole, it has power;
     - a probe on a wired line still reads "Not enough power" when short.
   - Update the existing lift power tests in `base.power.test.ts`: their lifts must now be wired (`base.addWire(lift,
     pole)`).
4. **Placement.**
   - `planLift` checks the tower's cells (the footprint, from `y1` to `towerTop`) open and free of pieces, as it
     checks the run up to `liftTop`.
   - `wireHits` uses a box up to the tower's top.
   - It fills `out.wires = wiresFor(base, liftSocket(out), env, [the lift's own box])`, as a source does. No wire is
     not a refusal.
   - `Base.place` adds a lift placement's wires like a pole's.
   - `liftAt(x, y, z)` (and so blocks, poles and lamps) covers the tower's cells.
   - Check `blockRefusal`, `planPole`, `planLamp` and `plan` refuse in the tower's cells.
5. **Moving.**
   - Pick up and put back already keep and restore wires generically. Check it with a test.
   - Setting a lift down makes the new placement's wires.
6. **Old saves.**
   - When a save loads (`Base.fromJSON`, or wherever lifts and wires are restored), a save written before this change
     has lifts that no wire ends at. Wire each such lift once by `wiresFor` from its socket.
   - Do this only for saves without the new marker: add a save field such as `liftWires: true`, written always, so a
     lift unwired on purpose in a new save stays unwired.
   - Test both cases.
   - `wiresFor` needs a `PowerEnv` (open cells) that a load may not have. If so, wire on the first step that has an env
     (the session's), or skip the clear-line check for old saves. Choose one and note it in the report.
7. **Session.** `debugBuildLift` and the build click finish a lift placement through the same `Base.build` path. Check
   its wires are made.

**Commit:** `feat(lift): wired to power through its tower's socket, wire only`

### Task 2: The tower drawn, and its ghost

**Files:**
- `src/game/moduleModels.ts`
- `src/game/baseView.ts`
- `src/game/buildMode.ts` (the ghost)
- `src/game/itemIcons.ts` (the lift's and the big lift's pictures, with the tower)
- Tests in `tests/game/moduleModels.test.ts`

**Consumes:** `T.lift.tower`, `towerTop`, `liftSocket` and `LiftPlacement.wires` from Task 1.

**Steps:**
1. **Model.** Add `buildLiftTower(mats, size = 1): THREE.Group`. Its origin is the middle of the top stop's floor.
   - Four legs at the outer corners from 0 to `height`, the same steel as the run's rails, a little thicker.
   - A ring of 4 beams at `clear`, a ring at `height`.
   - X braces on each side between `clear` and `height`.
   - A head beam across the top, with a sheave wheel: a cylinder on its side, in the dark trim.
   - A socket box on the +x/+z leg at `socket`, with a small glow mark.
   - Existing materials only.
   - Tests:
     - legs at the corners;
     - the top at `height`;
     - nothing below `clear` except the legs, so the sides stay open;
     - the same materials as the cage.
2. **View.** `baseView` adds the tower over each lift's run, at `(x + size/2, y1, z + size/2)`, and keeps it with the
   lift. Wires already draw from `wirePoint`, so the lift's wires show once Task 1 is in.
3. **Ghost.**
   - The lift ghost (`buildMode`) shows the tower over the run at the planned top.
   - It shows the planned wires the way the solar array's and battery's ghosts show theirs. Reuse that code.
4. **Icons.** The lift's and the big lift's build-bar pictures include the tower.

**Commit:** `feat(lift): the power tower drawn over the shaft, in the ghost and the build bar`

### Task 3 (controller): README, design links, GPU checks on 5 worlds, push
