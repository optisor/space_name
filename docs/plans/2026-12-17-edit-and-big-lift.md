# Moving and taking back pieces, and the big lift: Implementation Plan

**Goal:** In build mode, the built piece you point at glows with its name and keys. X takes it back and M moves it,
with everything it holds. Add a 2 × 2 Big lift next to the Lift.

**Architecture:**
- **Moving:** base.ts gains a pure pick-up / set-down / put-back API that keeps a piece's identity, contents and kit
  origin. The session adds a moving state to build mode. A box outline (made at the start of the visit) and a HUD tag
  show the aimed piece.
- **The big lift** is the lift with a `size` of 1 or 2. Every lift footprint test, the planning, the stops, the
  collision cage, the models, the rider keeping, the power and the saves take the size. A new build kind, `biglift`,
  lays size 2.

**Tech Stack:** TypeScript, Three.js 0.171, Vite, Vitest (tests under tests/ only; jsdom per file for DOM tests).

**Spec:** docs/design/edit-and-big-lift.md

## Global Constraints

- Keys: X takes back (existing `remove`); M moves. Add the action `move: ['KeyM']` to src/data/keys.ts.
- Tag text: `<Name> · X: take back · M: move`. Moving prompt, exactly: `click: set down · wheel or R: turn · right-click or Esc: put back`.
- Picking up refuses as `takeBackRefusal` does, except that a storage unit's contents do not refuse. An upright metre with metres above refuses with `Move the metres above it first`.
- A moved piece keeps its contents (store), its `fromKit` and its kind. The kit count never changes on a move. Wires are dropped on pick-up. On set-down they are planned anew by the existing placement wire planning. Put-back restores the old wires exactly.
- Saving while moving saves the piece in its old place.
- Big lift: kind `biglift`, name `Big lift`, starter kit 1, in BUILD_GROUPS' Moving things after `lift`. The footprint is 2 × 2: the aimed cell is the corner nearest the viewer, and the rest lies away from the viewer along x and z. Power is 6 kW while moving (add `lift.bigPower: 6` to tuning, next to the lift's power). The mule rides the big lift only.
- No new materials or lights during play; no per-frame allocation; behaviour numbers in src/data/tuning.ts; pure modules don't import Three.js.
- Tests: run only the focused files you touch and `npx tsc --noEmit`, never the full suite. Stage files by name. No AI attribution in commits. Commit on main.

---

### Task 1: Pick up, set down, put back (pure base)

**Files:** src/game/base.ts (and the stores module it uses for storage contents, if separate), src/data/keys.ts (`move`). Tests: tests/game/ (new `baseMove.test.ts`), tests/data/keys.test.ts.

**Produces:**

```ts
// src/game/base.ts
export interface Moving { piece: Piece; /* everything needed to restore it exactly: its record, store contents, wires */ }
export function moveRefusal(base: Base, p: Piece, chest: Vec3): string | null;
class Base {
  /** Lifts a piece out of the base: removed from the world (no collision, no placement clash) but kept in `moving`. A belt metre: caller drops the rider first. */
  pickUp(p: Piece): Moving;
  readonly moving: Moving | null;
  /** Puts the moving piece back exactly where it was, with its old wires and contents; moving = null. */
  putBack(): void;
  /** Builds the moving piece at a placement of its own kind: same fromKit, same contents (store moved to the new id), kit unchanged, wires from the placement; moving = null. */
  setDown(p: BuildPlacement): void;
}
```

`toJSON` with a piece moving writes the base as if `putBack` had run, without changing the live base. Revision bumps
as for other changes.

- [ ] Failing tests:
  - pick up and put back round-trips every piece kind: module, storage with contents, hatch, belt, upright belt, pole, bracket, lamp, pole lamp, lift. Ids, wires, contents and fromKit are all equal.
  - set down moves a storage unit with its contents to a new place, with the kit unchanged.
  - set down of a pole plans and adds its new wires.
  - toJSON while moving includes the piece at its old place.
  - moveRefusal: storage with contents allowed; inside a machine refused; upright metre with one above refused with the exact text.
- [ ] Implement, run the focused tests and tsc, commit `feat(base): pick a piece up, set it down, put it back`.

### Task 2: The aimed piece glows, M moves it (session, view, HUD)

**Files:** src/game/session.ts, src/game/buildMode.ts (a moving mode: ghost of a given kind and yaw, plan through the normal planners), src/game/baseView.ts or a small new src/game/aimGlow.ts (the outline), src/game/hud.ts plus game.css (the tag), src/game/buildMenu.ts only if needed for the phase. Tests: tests/game/ for the pure parts (box of a piece, `pieceBox(base, piece) → {min, max}` in base.ts; tag text; the moving prompt), extending hud.test.ts.

**Consumes:** Task 1. The session's existing `removeAimed` (X) aims with `pickPieceInSight` (session.ts ~2317).

Behaviour (spec §1, §3):
- **The aim and the glow:**
  - In build mode, the aimed piece is found with `pickPieceInSight`, worked out again only when the view or `base.revision` changes.
  - The outline box (LineSegments, cyan, built once at the start of the visit and kept in the scene hidden until needed) is fitted to `pieceBox`.
  - The HUD tag shows under the crosshair.
  - The glow and tag are hidden when nothing is aimed, while moving, and when build mode closes.
- **M:**
  - Checks `moveRefusal` and shows any refusal as a message.
  - For a belt metre, drops its rider as `removeAimed` does.
  - Then `base.pickUp`, and syncs the base view (the piece disappears).
  - Then enters moving: BuildMode shows the piece's ghost (its kind and yaw), planned by the same planners as building, with the bar folded like placing.
- **While moving:**
  - A left click sets it down if the placement is ok (`base.setDown`), then syncs, saves, and returns to the phase build mode was in.
  - The wheel or R turns it.
  - Right click, Esc or B puts it back (`base.putBack`), syncs, and returns. Closing build mode for any reason, going aboard, dying or `stop()` puts it back first.
  - The prompt is the moving prompt. X does nothing while moving.
- No per-frame allocation in the aim update.

- [ ] Failing tests for the pure parts (pieceBox for each piece kind, tag and prompt texts, the HUD tag shown or hidden).
- [ ] Implement, run the focused tests and tsc, commit `feat(build): the aimed piece glows; M moves it`.

### Task 3: The big lift, data and planning (pure)

**Files:** src/data/modules.ts (`biglift`: BUILD_KINDS after `lift`, BUILD_NAMES `Big lift`, STARTER_KIT 1, BUILD_GROUPS Moving things after lift), src/data/tuning.ts (`lift.bigPower: 6`), src/game/lift.ts (`LiftRun` gets `size`; `liftStops` checks the sides around the size × size footprint), src/game/base.ts:
- `Lift.size: 1 | 2`, saved, with old saves defaulting to 1;
- `liftAt`, `insideLift` and every lift footprint test cover x..x+size-1 and z..z+size-1;
- `planLift(base, cell, env, size, viewDir)` lays size 2 at the 2 × 2 nearest-corner footprint, with all the same rules per cell;
- `LiftPlacement` carries `size`;
- `build` and `takeBack` map `biglift`.

src/game/power.ts: a lift's draw is `bigPower` for size 2. The session's BuildMode/BuildEnv calls planLift with size 2 for `biglift`.

Tests: tests/game/lift.test.ts, the planLift tests, the power test, the save round trip, modules/groups.

- [ ] Failing tests:
  - groups and kit include biglift;
  - liftStops for size 2 finds a stop opening off any of the 8 side cells;
  - planLift size 2: lays in a clear 2 × 2 shaft; refuses when one of its 4 bottom cells has no ground, one cell is blocked, or the shaft is 1 wide;
  - the corner/away-from-viewer footprint for the 4 view quadrants;
  - liftAt covers all 4 columns;
  - power draws 6 kW for size 2 while moving;
  - an old save without size loads as size 1, and size 2 round-trips.
- [ ] Implement, run the focused tests and tsc, commit `feat(lift): the big lift's shaft, stops, power and save`.

### Task 4: The big lift in the world (cage, models, riding, mule, icon)

**Files:**
- src/game/baseShape.ts: the cage collision is size × size.
- src/game/moduleModels.ts: `buildLiftRun`/`buildLiftCage` take the size. They give a 2 × 2 cage and rails at the 4 outer corners, from the same materials.
- src/game/baseView.ts: models, call buttons on the 2 × 2 sides, the ghost.
- src/game/liftStep.ts: `inColumn` and the keep-in bounds use the size, and drops and items are carried over the 2 × 2 floor.
- The mule: when the mule stands in a big lift's column on its floor, it is carried with the cage and kept in while it moves, as the player is. Find how the mule's position is stepped (src/game/mule.ts) and add the smallest hook, through `stepLifts`.
- src/game/liftPanel.ts if it assumes 1 × 1.
- src/game/itemIcons.ts: the biglift picture, from its model.
- The session's E-precedence and call buttons for size 2.

Tests: the existing liftStep, baseShape and model tests, extended for size 2, plus a mule-carry test at the pure level.

- [ ] Failing tests:
  - a size 2 cage is solid over 2 × 2 at its floor;
  - inColumn and keep-in over 2 × 2;
  - drops on any of the 4 cells ride;
  - a mule on the floor of a moving big cage moves with it, and a mule beside it does not;
  - the model has 4 corner rails and a 2 × 2 floor;
  - the call buttons sit on the outer sides.
- [ ] Implement, run the focused tests and tsc, commit `feat(lift): the big lift drawn, ridden, and carrying the mule`.

---

After the tasks, the controller:
- runs the final review;
- runs a real-GPU check on 5 worlds:
  - aim at a piece and see the glow and tag;
  - X a piece back;
  - M a storage unit with contents to a new place and check the contents;
  - M a pole and check its wires join;
  - put a piece back with a right click;
  - dig a 2 × 2 shaft, lay a big lift, and ride it with the mule;
- runs the full suite;
- updates the README;
- pushes.
