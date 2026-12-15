# Machine arms — implementation plan

**Goal:** stage 2 of the base logistics. The builder unit and every water extractor get a jointed arm on a short post
beside them. The arm takes block and ore drops lying on the ground within 5 m of its post that its machine needs now:
for the builder, the blocks its queued jobs lack (next job first, never more than they need); for the extractor,
ice-bearing blocks and water ore while its hopper has room. It takes one drop at a time, the nearest needed one, in a
visible cycle of about 2.5 s: 1 s to reach, 0.3 s to grip, 1.2 s to lift, swing round and lower it into the hopper.
Drops are claimed, so no two arms reach for the same one. Picking a claimed drop up with F, or the ground under it
changing, sends the arm back empty. With nothing to take, the arm rests folded over its post. The machines' present
supplies stay as they are: the builder still takes from your backpack beside it, the mule within its reach and the
hold within 30 m, and the extractor from the hold. A drop in the claw when the game saves is saved as the machine's
input. The loading port gets no arm.

**Architecture:** two new pure modules and one new model file.
- `src/game/machineArm.ts` (no Three.js) holds the motion and the inputs:
  - `MachineArm`: the reach–grip–swing–fold state machine, the choice of target and the claim, moving a carried drop.
  - `ArmInput`: a machine's input store, plus what rides in claws on its way in.
  - `solveArm`: the joint angles for the claw point.
- `src/game/arms.ts` (no Three.js) holds `BaseArms`, which keeps one arm per machine as the base changes, and works out
  what each machine wants (`builderSite` / `extractorSite` give where the posts stand).
- `src/voxel/drops.ts` gains claims (drop id → arm key) and held drops. A held drop rides in the claw as an ordinary
  drop, so the existing instanced drop mesh draws it.
- `BuilderUnit` gains `input` (an `ArmInput`) and `wanted(material)`. `Base` gains `iceIn`, the extractor hopper's
  arm-fed input.
- `src/game/armModel.ts` builds the arm from the builder unit's existing materials and poses it.
- The session steps the arms after the builder and draws them after the mule. The builder's sources start with its
  input, and the extractor's feed takes from `iceIn` before the hold.

**Tech Stack:** TypeScript, Three.js 0.171, Vite, Vitest.

**Spec:** [docs/design/logistics.md](../design/logistics.md) section 2 (binding), with the storyboard
`docs/storyboards/machine-arms-mockup.html`: the arm on a post beside the builder, the dashed 5 m reach, only needed
drops taken, lift–swing–lower into the hopper, and the extractor's arm. It must keep
[docs/design/base-blocks.md](../design/base-blocks.md) (the builder's queue, tray and sources) and the base network
(the extractor's hold feed) working.

## Global Constraints

- Nothing about how the work was produced may appear anywhere: not in commits, code, comments or docs. No
  `Co-Authored-By` or "Generated with" lines, and no folders named after tools.
- Stage files by name (`git add <file> <file>`). Never use `git add -A` or `git add .`.
- Commit messages follow the repo's style: `feat(game): ...`, `fix(game): ...`, `docs: ...`.
- Every number that is behaviour goes in `src/data/tuning.ts` under `base.arm`, with a comment (Task 1 adds them all).
  Numeric-method constants (`SLACK`) stay in code under a "Numeric method, not behaviour" comment. Model shapes (link
  thickness, claw size, how far the post sinks) stay in `armModel.ts`.
- `machineArm.ts` and `arms.ts` never import Three.js. `drops.ts` stays renderer-free.
- No per-frame allocation:
  - `MachineArm.step` allocates nothing, except the item a gripped drop becomes (once a cycle).
  - `BaseArms.step` and the two `want` functions allocate nothing. Both `want` functions are made once.
  - `BuilderUnit.wanted` reuses a scratch array.
  - `solveArm` writes into a passed `ArmPose`, and `poseArm` only sets existing positions and rotations.
  - `Session.drawArms` loops by index over `BaseArms.list` with one scratch `ArmPose`.
  - The drop scan runs only while an arm waits, every `scanEvery`.
- No lights or material variants during play.
  - The arm is boxes and cylinders in three materials the builder unit already makes: its body `0xd9a441 {rough 0.6}`,
    its trim `0x5a6068` (default finish) and its tray `0x3a3e45` (default finish).
  - The builder's arm is built in `BuilderView`'s constructor and is in the scene (shown) when
    `PlanetScene.warmShaders()` runs.
  - Extractor arms are built with their machine in `BaseView.sync`, as machines already are, from the same materials,
    so no program is new.
  - The carried drop is drawn by the existing instanced drop mesh.
- The builder's queue, job start, tray, sources and screen, and the extractor's hold feed, keep their behaviour. The
  arm's input only goes first.
- The full test suite runs **once**, at the end of the last code task (Task 4). Each task's steps run only its focused
  test files plus `npx tsc --noEmit -p .`.
- Real-GPU browser checks only in Chrome started with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` (never
  swiftshader). Frames hold 60 with vsync on.

## Plan rulings

Where the spec is silent or had to be read: the decision, then why.

1. Plan ruling: the arm logic lives in a new pure module, `src/game/machineArm.ts`.
   - It holds `MachineArm` (state machine `rest → reach → grip → swing → (reach | fold) → rest`, target choice, claims
     by arm key), `ArmInput` and `solveArm`.
   - It knows nothing of builders or extractors: what a machine wants comes in as a `Want` function (a rank, or below 0
     for "not wanted").
   - Which arms exist and what each machine wants live in a second pure module, `src/game/arms.ts` (`BaseArms`).
   - Why: both can be tested with a real `Drops` on flat ground, with no Three.js, renderer or session. The session,
     already 2,400 lines, gains only a few lines.
2. Plan ruling: what the builder needs now is `BuilderUnit.wanted(material)`.
   - It walks the queue in order and gives each job the input's blocks the way a job start takes them (stack order,
     accepted materials).
   - It returns the index of the first job still short that takes that material, or −1 when none is.
   - The arm takes the lowest rank first, and the nearest drop within a rank. That gives "next job first", and the
     storyboard's "the nearest regolith".
   - The running job is not counted, because it took its inputs when it started.
   - The backpack, the mule and the hold are not subtracted. The spec says the arm's drops come first and the present
     supplies stay as they are, so a short job is filled from the ground before the hold is drawn on.
   - Only blocks are wanted, because no recipe takes ore.
   - The arm checks again when it would grip. If the drop is no longer wanted (the queue was cleared, say), it lets the
     drop go and folds back empty.
3. Plan ruling: what the arm delivers goes to the builder's own input store, `BuilderUnit.input`.
   - It is an `ArmInput` whose `put` is an unlimited `Cargo`.
   - `Session.builderSources` lists `u.input.put` first, before the backpack, the mule and the hold. So the arm's drops
     come first, job starts take from them, and the screen's card counts and "Make all" include them.
     `BuilderUnit.step` itself is unchanged.
   - Blocks left in the input when no job wants them (after Clear) stay for later jobs and count on the cards.
   - "Take all" gives them back after the tray, but only once no job is queued, so nothing brought is ever stranded.
4. Plan ruling: the extractor's equivalent is one shared hopper input, `Base.iceIn` (an `ArmInput`), because
   `Base.hopper` (the item being melted) is already one store for the whole base.
   - The hopper "has room" while `iceIn.count()` (put plus riding) plus the other extractor arms reaching or gripping
     is under `iceHopper` (4 items). The item being melted is not counted.
   - An arm wants a drop that holds water: a block with `waterShare > 0`, or ore whose slot is the planet's water
     commodity. That is exactly what `takeIce` accepts from the hold. The test runs inline on the drop, with no item
     object.
   - The feed becomes `feedIce(base.iceIn.put, hold, commodities)` in `baseCost.ts`: the hopper's ice first, then the
     hold's.
   - The screen's "No ice in the hold" text is unchanged.
5. Plan ruling: claims live in `Drops` as a `Map<dropId, armKey>`, with these calls: `claim(d, key)` (false when
   another arm has it), `owner(id)` (`NO_OWNER` = −1 when unclaimed), `release(id, key)`, `hold(d, key)` and
   `letGo(d, key)`.
   - A claim goes when:
     - the drop is taken (`take`, which is what F does);
     - it ages out;
     - it is pushed out past `maxDrops`;
     - it starts flying to a taker (the viewer);
     - a ground recheck makes it fall or lifts it.
   - A ground change elsewhere keeps the claim, because only drops whose ground really changed are touched.
   - Every step, an arm that is reaching or gripping checks `owner(target.id) === key`. Otherwise it folds back empty.
   - F still aims at a claimed drop lying on the ground, as the spec wants, so you can pick it up first.
6. Plan ruling: the carried drop stays in `Drops.items` with `held = true`.
   - The arm puts it at the claw (`claw − over`) every step, and the existing instanced drop mesh draws it in its
     material's colour. So there is no new mesh, colour or material for the block in the claw.
   - A held drop does not fall, turn or age, is not aimed at (F can't take it out of the claw), is not saved, and is
     never pushed out past `maxDrops`. The overflow trim drops the oldest drops that are not held, in one pass, with
     their claims.
   - If its machine is taken back mid-swing, the arm lets it go (`letGo`): it falls from where it is, unclaimed, and its
     ride leaves the input.
7. Plan ruling: on grip the arm calls `input.ride(key, item, kg)`, and on release `input.land(key)` moves the item into
   `put`.
   - `ArmInput.toJSON()` writes `put` plus everything riding, so a drop in the claw at save time is saved as the
     machine's input (the move finishes on load). `Drops.saved()` leaves held drops out, so nothing is saved twice.
   - The arm's pose and phase are not saved: a loaded arm starts at rest with nothing claimed.
   - `BuilderJSON.input` and `BaseJSON.iceIn` are optional: an older record loads with empty inputs, and the version
     numbers stay as they are.
   - A builder input holding anything but blocks is refused as corrupt.
8. Plan ruling: the motion is the claw's point (the wrist) moved round the post in cylindrical terms: turn about the
   post, distance out, height over its foot.
   - Each move eases (smoothstep) from where the claw is to where it goes, with the turn the short way round. The
     reach and the swing add an arc of `lift` (0.8 m) at their middle, so the arm swings up and round its machine
     rather than through it.
   - Reach: 1 s from wherever it is to `over` (0.35 m) above the drop's middle.
   - Grip: 0.3 s in place while the fingers shut.
   - Swing: 1.2 s to the `into` point over the hopper, carrying the drop.
   - Fold: 1 s back to the rest point. Going back empty is the same fold.
   - Time left over at a phase's end carries into the next, so a cycle lasts 2.5 s to within one frame.
   - After a drop lands, the arm looks again at once: a next drop is reached for straight from the hopper, otherwise
     it folds.
   - It looks for drops every `scanEvery` (0.25 s) while resting or folding.
9. Plan ruling: the joints come from `solveArm(arm, out)`, a two-link solve.
   - Upper arm and forearm are 2.8 m each (5.6 m from the shoulder, enough for 5 m along the ground with the drop up
     to about 2.5 m below the shoulder), elbow up, in the vertical plane at the arm's turn.
   - The wrist angle keeps the claw hanging straight down: `upper + fore + wrist = −π/2`.
   - At rest (wrist 0.5 m out and 0.6 m over the shoulder, toward the machine) the elbow folds back past upright: the
     spec's "folded over its post".
   - `poseArm` sets `turret.rotation.y = yaw`, `upper/fore/wrist.rotation.x = −angle`, and the finger offsets from
     `grip`. These are only number writes into existing objects, so nothing is allocated.
10. Plan ruling: where the posts stand, in the machine's frame (tuning `post`).
    - Builder (1.3, −0.4): 0.3 m off its +x side, in its back half, away from the tray front (+z) where you stand to
      use E. Its foot is on the builder's ground (`u.y`).
    - Extractor (1.55, −0.95): 0.3 m off its +x side beside the +x −z corner leg, clear of the tank pipe at z = 0.
      Its foot is at that leg's foot (`m.y − m.legs[1]`).
    - Both lie inside `protect.margin` (0.5 m) of the footprint, so `Base.protects` already keeps the blocks under
      them whole, with no new rule. Tests check both.
    - The drawn post reaches 0.6 m below its foot (a model shape), so it meets ground a little lower than the
      machine's.
    - The post is not a collision piece and not part of the placement footprint. It is 0.3 m across, outside the
      walking box of the machine, and adding a shape kind would touch `BaseShape`, `protects`, placement and the
      mule's planner for a thin pole.
    - E is unaffected: the builder's E ray tests only its box.
11. Plan ruling: a drop counts as within reach only when all of these hold:
    - it lies resting and settled (not falling, not flying, not held, not a restored drop still waiting for its ground);
    - it is unclaimed;
    - it is within `reach` (5 m) of the post's foot along the ground;
    - its grip point is within the arm's full stretch less `SLACK` (5 cm) of the shoulder, so the claw always really
      gets there.
12. Plan ruling: the cost per frame.
    - A resting or folding arm scans every 0.25 s. The scan is one pass over `drops.items` that rejects on the
      squared horizontal distance before anything else. `want` runs only for drops in reach. `BuilderUnit.wanted` is
      O(queue × input stacks) with a reused scratch array.
    - A moving arm does not scan. It costs one `owner` lookup, a smoothstep and a few trig calls a frame.
    - Drawing an arm is one solve and a few rotation writes.
    - Arms only exist for the builder and the extractors (a handful).
13. Plan ruling: arm keys. The builder's arm is `BUILDER_ARM` = 0; an extractor's arm is its module's id (from 1). That
    key is also the arm's claim owner.
    - `BaseArms.sync` runs when `base.revision` changes (machines placed or taken back, the builder unloaded) or the
      base object changes. It makes arms for new machines and lets go for those gone (ruling 6).
    - The views are found by the same key: `BuilderView.arm`, and `BaseView.armOf(id)`.
14. Plan ruling: arms need no power and run whenever the visit runs (also while you are aboard), but not while paused
    or waiting for ground. The spec ties them to no power figure, and the builder has its own panel.
15. Plan ruling: the loading port gets no arm (spec). Things set down near the builder or an extractor are lying drops
    like any other, and their arm takes them if its machine needs them.
16. Plan ruling: `Session.debugArms()` (exposed as `game.debugArms` in dev) reports each arm's key, kind, phase, target
    id, claw and foot, the builder input count and `iceIn`, for the real-GPU check.

## Files

| File | Change |
|---|---|
| `src/data/tuning.ts` | `base.arm` (Task 1) |
| `src/voxel/drops.ts` | `NO_OWNER`, `Drop.held`, claims, `hold`, `letGo`, the held-safe trim, held drops skipped in step, aim and save (Task 1) |
| `src/game/machineArm.ts` | new: `ArmInput`, `MachineArm`, `solveArm`, `dropItem`, types (Task 2) |
| `src/game/builderUnit.ts` | `input`, `wanted`, `takeAll` leftovers, JSON `input` (Task 3) |
| `src/game/base.ts` | `iceIn` and its JSON (Task 3) |
| `src/game/baseCost.ts` | `feedIce` (Task 3) |
| `src/game/arms.ts` | new: `BUILDER_ARM`, `builderSite`, `extractorSite`, `BaseArms` (Task 3) |
| `src/game/armModel.ts` | new: `ArmModel`, `buildArm`, `poseArm` (Task 4) |
| `src/game/builderView.ts` | the builder's arm (Task 4) |
| `src/game/baseView.ts` | each extractor's arm, `armOf` (Task 4) |
| `src/game/session.ts` | `arms`, `stepArms`, `drawArms`, builder sources, extractor feed, `debugArms` (Task 4) |
| `src/main.ts` | `debugArms` (Task 4) |
| `tests/voxel/drops.test.ts` | claims and held drops (Task 1) |
| `tests/game/machineArm.test.ts` | new (Task 2) |
| `tests/game/builderUnit.test.ts` | the arm's input (Task 3) |
| `tests/game/arms.test.ts` | new (Task 3) |
| `tests/game/armModel.test.ts` | new (Task 4) |
| `tests/game/builderView.test.ts` | the arm in the scene (Task 4) |
| `tests/game/baseView.test.ts` | extractor arms (Task 4) |
| `README.md` | Task 5 |

## Tuning (Task 1: under `base`, after the `leak` line)

```ts
    // Machine arms (logistics design, 2): a jointed arm on a post beside the builder unit and each water extractor.
    arm: {
      reach: 5,              // m from its post, along the ground, that it takes drops from
      reachSeconds: 1,       // s from where it is to over a drop
      gripSeconds: 0.3,      // s to grip it
      swingSeconds: 1.2,     // s to lift it, swing round and lower it into the hopper: 2.5 s a drop in all
      foldSeconds: 1,        // s to fold back over its post with nothing to take, or going back empty
      scanEvery: 0.25,       // s between looks for a drop while it waits
      link: 2.8,             // m, the upper arm and the forearm each: 5.6 m from the shoulder at full stretch
      shoulder: 1.2,         // m from the post's foot up to the shoulder joint
      lift: 0.8,             // m the claw arcs up over the straight way while it reaches and swings
      over: 0.35,            // m over a drop's middle the wrist stops, so the fingers close round it
      rest: [0.5, 0.6],      // m, the folded wrist: out from the post toward its machine, and over the shoulder
      iceHopper: 4,          // ice-bearing items the extractor's hopper takes from its arms, besides the one melting
      post: { builder: [1.3, -0.4], extractor: [1.55, -0.95] }, // m in the machine's frame (x, z): each post, in the protected margin, off its front
      into: { builder: [-0.45, 1.85, -0.2], extractor: [0, 2.65, 0] }, // m in the machine's frame (x, up from its floor, z): where the claw lets go, over the hopper
    },
```

---

### Task 1: Claims and held drops

Spec 2 (claims: no other arm reaches for a claimed drop; F or the ground changing ends the claim; the drop rides in the
claw; a drop in the claw is not saved as a drop).

**Files:** modify `src/data/tuning.ts`, `src/voxel/drops.ts`, `tests/voxel/drops.test.ts`.

**Interfaces**

Consumes: `TUNING.blockDig` (`maxDrops`, `dropSize`).

Produces:
```ts
// src/voxel/drops.ts
export const NO_OWNER: number;                       // −1
export interface Drop { /* … */ held?: boolean }
export class Drops {
  claim(d: Drop, owner: number): boolean;
  owner(id: number): number;
  release(id: number, owner: number): void;
  hold(d: Drop, owner: number): boolean;
  letGo(d: Drop, owner: number): void;
}
// src/data/tuning.ts
TUNING.base.arm: { reach, reachSeconds, gripSeconds, swingSeconds, foldSeconds, scanEvery, link, shoulder, lift, over, rest, iceHopper, post, into }
```

- [ ] **Step 1: Write the failing tests**

In `tests/voxel/drops.test.ts`, change the import to
`import { Drops, NO_OWNER } from '../../src/voxel/drops';` and add at the end:
```ts
describe('claims and held drops (machine arms design, 2)', () => {
  const pick = (): Pickup => ({ kind: 'block', material: GRANITE, slot: 0, tonnes: 0 });
  /** Drops set down at each x (z = 5) on world()'s ground, lasting until taken, and left to rest. */
  function lying(xs: number[]) {
    const wd = world(), d = new Drops(wd.solidity, 3.8);
    d.setLife(Infinity);
    d.put(xs.map(pick), xs.map((x) => ({ x, y: 11, z: 5 })));
    run(d, 3);
    return { ...wd, d };
  }

  it('lets one arm claim a drop: another is refused, and only the owner releases it', () => {
    const { d } = lying([30.5]), dr = d.items[0];
    expect(d.owner(dr.id)).toBe(NO_OWNER);
    expect(d.claim(dr, 1)).toBe(true);
    expect(d.claim(dr, 1)).toBe(true);
    expect(d.claim(dr, 2)).toBe(false);
    d.release(dr.id, 2);
    expect(d.owner(dr.id)).toBe(1);
    d.release(dr.id, 1);
    expect(d.owner(dr.id)).toBe(NO_OWNER);
  });

  it('ends a claim when the drop is taken (F) or its own ground changes, not when ground elsewhere does', () => {
    const { w, d } = lying([20.5, 15.5, 30.5]), [over, inWall, still] = d.items;
    d.claim(over, 1);
    d.claim(inWall, 2);
    d.claim(still, 3);
    w.open = true; // the ground under the first goes
    w.wall = true; // a block placed onto the second lifts it
    d.groundChanged();
    run(d, 0.1);
    expect(d.owner(over.id)).toBe(NO_OWNER);
    expect(d.owner(inWall.id)).toBe(NO_OWNER);
    expect(d.owner(still.id)).toBe(3);
    expect(d.take(still.id)).not.toBeNull();
    expect(d.owner(still.id)).toBe(NO_OWNER);
  });

  it('still lets F aim at a claimed drop, but not at one held in a claw', () => {
    const { d } = lying([30.5]), dr = d.items[0], eye = { x: dr.x - 2, y: dr.y, z: dr.z }, dir = { x: 1, y: 0, z: 0 };
    d.claim(dr, 1);
    expect(d.aimed(eye, dir, 5)).toBe(dr);
    expect(d.hold(dr, 2)).toBe(false);
    expect(d.hold(dr, 1)).toBe(true);
    expect(d.aimed(eye, dir, 5)).toBeNull();
  });

  it('keeps a held drop where its arm puts it: it does not fall or age, is not saved, and is never pushed out', () => {
    const { d } = lying([30.5, 31.5]), [a] = d.items;
    d.claim(a, 1);
    d.hold(a, 1);
    a.x = 33;
    a.y = 14;
    d.setLife(1); // both are 3 s old: the other ages out
    run(d, 0.1);
    expect(d.items).toEqual([a]);
    expect([a.x, a.y]).toEqual([33, 14]);
    expect(d.saved()).toEqual([]);
    d.setLife(Infinity);
    for (let i = 0; i < T.blockDig.maxDrops; i++) d.spawn(block({ x: 40 }));
    expect(d.items).toHaveLength(T.blockDig.maxDrops);
    expect(d.items).toContain(a);
    expect(d.owner(a.id)).toBe(1);
  });

  it('lets a held drop go to fall from where it is, unclaimed', () => {
    const { d } = lying([30.5]), dr = d.items[0];
    d.claim(dr, 1);
    d.hold(dr, 1);
    dr.y = 13;
    d.letGo(dr, 2); // not its arm: nothing happens
    expect(dr.held).toBe(true);
    d.letGo(dr, 1);
    expect([dr.held, d.owner(dr.id)]).toEqual([false, NO_OWNER]);
    run(d, 3);
    expect(dr.resting).toBe(true);
    expect(dr.y).toBeLessThan(10.2);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run tests/voxel/drops.test.ts`
Expected: FAIL (`NO_OWNER`, `claim`, `hold`, `letGo` don't exist).

- [ ] **Step 3: Implement**

`src/data/tuning.ts`: add the `arm` block from the Tuning section under `base`, after the `leak` line.

`src/voxel/drops.ts`:

In `interface Drop`, after `unsettled?: boolean;` add:
```ts
  /** Gripped by a machine's arm (machine arms design, 2): it rides in the claw, where the arm moves it. */
  held?: boolean;
```

After `REST_PROBE`'s block add:
```ts
/** The owner a drop no arm has claimed reports. */
export const NO_OWNER = -1;
```

Replace the `flying` helper with
```ts
/** Whether F can't aim at a drop: one flying to the camera or held in a claw. One function, so aiming allocates nothing. */
const unaimable = (d: Drop): boolean => d.flight >= 0 || d.held === true;
```
and in `aimed`, pass `unaimable` where it passed `flying`.

In the class, after `private readonly aim = { dist: 0 };` add
```ts
  /** Which arm has claimed each drop (machine arms design, 2), by drop id. */
  private readonly claims = new Map<number, number>();
```

`saved()`: change the condition to `if (d.flight < 0 && !d.held)` and the doc to "The drops lying (not flying, not in a claw), as a save keeps them: the newest maxDrops."

In `restore` and `spawn`, replace
```ts
    const over = this.items.length - T.blockDig.maxDrops;
    if (over > 0) this.items.splice(0, over);
```
with `this.trim();` and keep `spawn`'s comment above it. Add:
```ts
  /** Past maxDrops the oldest drops go, with their claims; never one held in a claw. One pass, in place. */
  private trim(): void {
    let over = this.items.length - T.blockDig.maxDrops;
    if (over <= 0) return;
    let w = 0;
    for (let r = 0; r < this.items.length; r++) {
      const d = this.items[r];
      if (over > 0 && !d.held) {
        this.claims.delete(d.id);
        over--;
        continue;
      }
      this.items[w++] = d;
    }
    this.items.length = w;
  }

  /** Claims a lying drop for an arm; false when another arm has it. */
  claim(d: Drop, owner: number): boolean {
    const o = this.claims.get(d.id);
    if (o !== undefined) return o === owner;
    this.claims.set(d.id, owner);
    return true;
  }

  /** The arm that claimed a drop, or NO_OWNER. */
  owner(id: number): number {
    return this.claims.get(id) ?? NO_OWNER;
  }

  /** Gives up an arm's claim; the drop stays where it lies. */
  release(id: number, owner: number): void {
    if (this.claims.get(id) === owner) this.claims.delete(id);
  }

  /**
   * The claiming arm grips its drop: it rides in the claw, moved by the arm; it neither falls, turns nor ages, is not
   * aimed at or saved, and is never pushed out. False when the arm has no claim on it.
   */
  hold(d: Drop, owner: number): boolean {
    if (this.claims.get(d.id) !== owner) return false;
    d.held = true;
    return true;
  }

  /** The arm lets its drop go where it is (its machine was taken back): it falls from there, unclaimed. */
  letGo(d: Drop, owner: number): void {
    if (this.claims.get(d.id) !== owner) return;
    d.held = false;
    d.resting = false;
    d.vy = 0;
    this.claims.delete(d.id);
  }
```

`take(id)`: after `const [d] = this.items.splice(i, 1);` add `this.claims.delete(id);`.

`step(...)`: at the top of the loop body, before `d.age += dt;`, add
```ts
      // In a claw: the arm moves it.
      if (d.held) continue;
```
In the age-out branch, before `this.items.splice(i, 1);`, add `this.claims.delete(d.id);`. Where a flight begins
(`d.flight = 0;`), add `this.claims.delete(d.id);`. In the resting branch, replace the two `look` lines with
```ts
        if (look && ground(d.x, d.y - half, d.z)) {
          d.y = climb(d.x, d.y, d.z, Math.ceil((1 + half) / CLIMB) + 1);
          // Its ground changed under it: an arm reaching for it goes back.
          this.claims.delete(d.id);
        } else if (look && !ground(d.x, d.y - half - REST_PROBE, d.z)) {
          d.resting = false;
          this.claims.delete(d.id);
        }
```

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/voxel/drops.test.ts && npx tsc --noEmit -p .`
Expected: PASS (the existing drop tests are unchanged: nothing is held or claimed in them).

- [ ] **Step 5: Commit**

```bash
git add src/data/tuning.ts src/voxel/drops.ts tests/voxel/drops.test.ts
git commit -m "feat(game): a drop can be claimed by one machine arm and held in its claw, and F or its ground changing ends the claim"
```

---

### Task 2: The arm on its own (pure)

Spec 2 (reach 5 m from the post along the ground; one drop at a time, the nearest needed one; reach 1 s, grip 0.3 s,
swing and lower 1.2 s; the drop rides in the claw and joins the input when released; claims; F sends it back empty;
resting folded; a drop in the claw saved as input) and the tests (takes a needed drop within 5 m, ignores unneeded or
out-of-reach drops, about 2.5 s; two arms never take the same drop; picking up a claimed drop sends the arm back
empty).

**Files:** create `src/game/machineArm.ts`, `tests/game/machineArm.test.ts`.

**Interfaces**

Consumes: Task 1 (`Drops.claim/owner/release/hold/letGo/take`, `NO_OWNER`, `TUNING.base.arm`), `Cargo`, `itemKg`.

Produces:
```ts
// src/game/machineArm.ts
export type ArmDrops = Pick<Drops, 'items' | 'claim' | 'owner' | 'release' | 'hold' | 'letGo' | 'take'>;
export type ArmPhase = 'rest' | 'reach' | 'grip' | 'swing' | 'fold';
export type ArmKind = 'builder' | 'extractor';
export interface ArmSite { foot: Vec3; into: Vec3; restYaw: number }
export type Want = (d: Drop, arm: MachineArm) => number;
export interface ArmPose { yaw: number; upper: number; fore: number; wrist: number; grip: number }
export const dropItem: (d: Drop) => ItemKind;
export class ArmInput {
  constructor(put?: Cargo);
  readonly put: Cargo;
  count(): number;
  ride(key: number, item: ItemKind, kg: number): void;
  land(key: number): boolean;
  unride(key: number): void;
  toJSON(): ReturnType<Cargo['toJSON']>;
  static fromJSON(j: unknown): ArmInput;
}
export class MachineArm {
  constructor(key: number, kind: ArmKind, site: ArmSite);
  readonly key: number; readonly kind: ArmKind; readonly site: ArmSite;
  phase: ArmPhase; t: number; target: Drop | null;
  readonly claw: { x: number; y: number; z: number }; yaw: number; grip: number;
  step(dt: number, drops: ArmDrops, want: Want, input: ArmInput): boolean;
  release(drops: ArmDrops, input: ArmInput | null): void;
}
export function solveArm(arm: MachineArm, out: ArmPose): ArmPose;
```

- [ ] **Step 1: Write the failing tests**

`tests/game/machineArm.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { ArmInput, MachineArm, solveArm, type ArmPose, type ArmSite, type Want } from '../../src/game/machineArm';
import { itemKg } from '../../src/game/mass';
import { ICE, REGOLITH, SAND } from '../../src/geology/materials';
import { Drops, NO_OWNER, type Pickup } from '../../src/voxel/drops';

const DT = 1 / 60;
const A = T.base.arm;
const CYCLE = A.reachSeconds + A.gripSeconds + A.swingSeconds;
const far = { x: 500, y: 500, z: 500 };
type Solidity = (x: number, y: number, z: number) => number;
const flat: Solidity = (_x, y) => (y < 0 ? 1 : -1);
/** The post's foot at the origin; the hopper 1.5 m off along −x, 1.8 m up. */
const SITE: ArmSite = { foot: { x: 0, y: 0, z: 0 }, into: { x: -1.5, y: 1.8, z: 0 }, restYaw: -Math.PI / 2 };
const block = (material: number): Pickup => ({ kind: 'block', material, slot: 0, tonnes: 0 });
const regolith: Want = (d) => (d.kind === 'block' && d.material === REGOLITH ? 0 : -1);
const none: Want = () => -1;

/** Drops (material, x, z) set down on the ground and left to rest, lasting until taken. */
function world(solidity: Solidity, ...at: [number, number, number][]): Drops {
  const drops = new Drops(solidity, 1.6);
  drops.setLife(Infinity);
  drops.put(at.map(([m]) => block(m)), at.map(([, x, z]) => ({ x, y: 0.5, z })));
  for (let i = 0; i < 120; i++) drops.step(DT, far);
  return drops;
}

/** Steps the arms then the drops (as a frame does) for `seconds`; the times (from the start) drops landed. */
function run(drops: Drops, arms: [MachineArm, Want, ArmInput][], seconds: number): number[] {
  const landed: number[] = [];
  let t = 0;
  for (let s = 0; s < seconds - 1e-9; s += DT) {
    t += DT;
    for (const [arm, want, input] of arms) if (arm.step(DT, drops, want, input)) landed.push(t);
    drops.step(DT, far);
  }
  return landed;
}

describe('a machine arm', () => {
  it('takes the nearest wanted drop within 5 m into its input in about 2.5 s, and leaves unwanted and far ones', () => {
    expect(CYCLE).toBeCloseTo(2.5, 9);
    const drops = world(flat, [REGOLITH, 3, 0], [ICE, 2, 1], [REGOLITH, 5.5, 0]);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput();
    const times = run(drops, [[arm, regolith, input]], 12);
    expect(times).toHaveLength(1);
    expect(times[0]).toBeGreaterThanOrEqual(CYCLE);
    expect(times[0]).toBeLessThanOrEqual(CYCLE + 3 * DT);
    expect(input.put.count(REGOLITH)).toBe(1);
    expect(drops.items.map((d) => [d.material, d.x])).toEqual([[ICE, 2], [REGOLITH, 5.5]]);
    expect(arm.phase).toBe('rest');
    expect(arm.target).toBeNull();
  });

  it('takes the best-ranked wanted drop before a nearer one, then the next straight from the hopper', () => {
    const drops = world(flat, [SAND, 1.5, 0], [REGOLITH, 4, 0]);
    const rank: Want = (d) => (d.material === REGOLITH ? 0 : d.material === SAND ? 1 : -1);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput();
    run(drops, [[arm, rank, input]], 0.1);
    expect(arm.target?.material).toBe(REGOLITH);
    const times = run(drops, [[arm, rank, input]], 6);
    expect(times).toHaveLength(2);
    expect(times[1] - times[0]).toBeLessThanOrEqual(CYCLE + 3 * DT);
    expect([input.put.count(REGOLITH), input.put.count(SAND)]).toEqual([1, 1]);
  });

  it('never sends two arms for one drop, and sends each for its own when there are two', () => {
    const one = world(flat, [REGOLITH, 1, 0]);
    const a = new MachineArm(1, 'builder', SITE), b = new MachineArm(2, 'extractor', { ...SITE, foot: { x: 2, y: 0, z: 0 } });
    const ia = new ArmInput(), ib = new ArmInput();
    run(one, [[a, regolith, ia], [b, regolith, ib]], 0.1);
    expect([a.phase, b.phase].sort()).toEqual(['reach', 'rest']);
    run(one, [[a, regolith, ia], [b, regolith, ib]], 5);
    expect(ia.count() + ib.count()).toBe(1);
    expect(one.items).toHaveLength(0);
    const two = world(flat, [REGOLITH, 1, 0], [REGOLITH, 1, 1]);
    const c = new MachineArm(1, 'builder', SITE), e = new MachineArm(2, 'extractor', { ...SITE, foot: { x: 2, y: 0, z: 0 } });
    const ic = new ArmInput(), ie = new ArmInput();
    run(two, [[c, regolith, ic], [e, regolith, ie]], 0.1);
    expect(c.target!.id).not.toBe(e.target!.id);
    run(two, [[c, regolith, ic], [e, regolith, ie]], 5);
    expect([ic.count(), ie.count()]).toEqual([1, 1]);
  });

  it('goes back empty when you pick its drop up first (F), and folds over its post', () => {
    const drops = world(flat, [REGOLITH, 3, 0]);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput();
    run(drops, [[arm, regolith, input]], 0.5);
    expect(arm.phase).toBe('reach');
    const id = arm.target!.id;
    expect(drops.owner(id)).toBe(7);
    expect(drops.take(id)).not.toBeNull();
    expect(drops.owner(id)).toBe(NO_OWNER);
    run(drops, [[arm, regolith, input]], DT);
    expect([arm.phase, arm.target]).toEqual(['fold', null]);
    run(drops, [[arm, regolith, input]], 3);
    expect(arm.phase).toBe('rest');
    expect(input.count()).toBe(0);
    expect(arm.claw.x).toBeCloseTo(Math.sin(SITE.restYaw) * A.rest[0], 9);
    expect(arm.claw.y).toBeCloseTo(A.shoulder + A.rest[1], 9);
    expect(arm.claw.z).toBeCloseTo(Math.cos(SITE.restYaw) * A.rest[0], 9);
  });

  it('goes back empty when the ground under its drop changes', () => {
    const w = { hole: false };
    const holed: Solidity = (x, y, z) => ((w.hole && Math.abs(x - 3) < 1 && Math.abs(z) < 1 ? y < -3 : y < 0) ? 1 : -1);
    const drops = world(holed, [REGOLITH, 3, 0]);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput();
    run(drops, [[arm, regolith, input]], 0.5);
    const d = arm.target!;
    w.hole = true;
    drops.groundChanged();
    run(drops, [[arm, regolith, input]], 2 * DT);
    expect(arm.phase).toBe('fold');
    expect(drops.owner(d.id)).toBe(NO_OWNER);
    expect(d.resting).toBe(false);
  });

  it('goes back empty when its machine no longer wants the drop as it would grip', () => {
    let wanted = true;
    const want: Want = (d) => (wanted && d.material === REGOLITH ? 0 : -1);
    const drops = world(flat, [REGOLITH, 3, 0]);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput();
    run(drops, [[arm, want, input]], 0.5);
    const d = arm.target!;
    wanted = false;
    run(drops, [[arm, want, input]], 0.9);
    expect(arm.phase).toBe('fold');
    expect([drops.owner(d.id), d.held ?? false, d.resting, input.count()]).toEqual([NO_OWNER, false, true, 0]);
  });

  it('carries the drop in its claw, saved as input while it rides, and lets it fall if its machine goes', () => {
    const drops = world(flat, [REGOLITH, 3, 0]);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput();
    run(drops, [[arm, regolith, input]], A.reachSeconds + A.gripSeconds + 0.6);
    expect(arm.phase).toBe('swing');
    expect(arm.grip).toBe(1);
    const d = arm.target!;
    expect(d.held).toBe(true);
    expect([d.x, d.y + A.over, d.z].map((v, i) => v - [arm.claw.x, arm.claw.y, arm.claw.z][i]).every((v) => Math.abs(v) < 1e-9)).toBe(true);
    expect(drops.saved()).toEqual([]);
    expect([input.put.count(REGOLITH), input.count()]).toEqual([0, 1]);
    expect(ArmInput.fromJSON(JSON.parse(JSON.stringify(input.toJSON()))).put.count(REGOLITH)).toBe(1);
    expect(drops.aimed({ x: d.x - 2, y: d.y, z: d.z }, { x: 1, y: 0, z: 0 }, 5)).toBeNull();
    arm.release(drops, input);
    expect([d.held, drops.owner(d.id), input.count(), arm.phase]).toEqual([false, NO_OWNER, 0, 'rest']);
    run(drops, [[arm, none, input]], 3);
    expect(d.resting).toBe(true);
    expect(d.y).toBeLessThan(0.2);
  });

  it('works out joints that put the wrist on the claw with the claw hanging down, folded over its post at rest', () => {
    const drops = world(flat, [REGOLITH, 4, 2]);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput(), L = A.link;
    const p: ArmPose = { yaw: 0, upper: 0, fore: 0, wrist: 0, grip: 0 };
    const check = () => {
      expect(solveArm(arm, p)).toBe(p);
      const out = L * Math.cos(p.upper) + L * Math.cos(p.upper + p.fore);
      expect(SITE.foot.x + Math.sin(p.yaw) * out).toBeCloseTo(arm.claw.x, 9);
      expect(SITE.foot.z + Math.cos(p.yaw) * out).toBeCloseTo(arm.claw.z, 9);
      expect(SITE.foot.y + A.shoulder + L * Math.sin(p.upper) + L * Math.sin(p.upper + p.fore)).toBeCloseTo(arm.claw.y, 9);
      expect(p.upper + p.fore + p.wrist).toBeCloseTo(-Math.PI / 2, 9);
      expect(p.grip).toBe(arm.grip);
    };
    check();
    expect(p.upper).toBeGreaterThan(Math.PI / 2); // folded: the elbow back past upright, over the post
    for (let i = 0; i < 6; i++) {
      run(drops, [[arm, regolith, input]], 0.45);
      check();
    }
  });
});

describe('an arm-fed input', () => {
  it('keeps what rides in a claw apart until it lands, and saves it as put in', () => {
    const inp = new ArmInput(), item = { kind: 'block', material: REGOLITH } as const, kg = itemKg(item);
    inp.ride(3, item, kg);
    expect([inp.count(), inp.put.count(REGOLITH)]).toEqual([1, 0]);
    expect(ArmInput.fromJSON(JSON.parse(JSON.stringify(inp.toJSON()))).put.count(REGOLITH)).toBe(1);
    expect(inp.land(3)).toBe(true);
    expect(inp.land(3)).toBe(false);
    expect([inp.count(), inp.put.count(REGOLITH)]).toEqual([1, 1]);
    inp.ride(4, item, kg);
    inp.unride(4);
    expect(inp.count()).toBe(1);
    expect(() => ArmInput.fromJSON({ v: 9 })).toThrow();
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run tests/game/machineArm.test.ts`
Expected: FAIL (module missing).

- [ ] **Step 3: Implement**

`src/game/machineArm.ts`:
```ts
import { TUNING as T } from '../data/tuning';
import { NO_OWNER, type Drop, type Drops } from '../voxel/drops';
import type { Vec3 } from '../voxel/solidity';
import { Cargo } from './cargo';
import { itemKg, type ItemKind } from './mass';

const A = T.base.arm;
/** Numeric method, not behaviour: m short of full stretch a drop's grip point must lie, so the joints never lock straight. */
const SLACK = 0.05;

/** What an arm uses of the drops. */
export type ArmDrops = Pick<Drops, 'items' | 'claim' | 'owner' | 'release' | 'hold' | 'letGo' | 'take'>;
export type ArmPhase = 'rest' | 'reach' | 'grip' | 'swing' | 'fold';
export type ArmKind = 'builder' | 'extractor';
/** Where an arm works: its post's foot, the point over the hopper where it lets go, and where its folded claw points. */
export interface ArmSite { foot: Vec3; into: Vec3; restYaw: number }
/** How much the machine wants a drop now: a rank (lower first, e.g. the builder's job index), or below 0 for not at all. */
export type Want = (d: Drop, arm: MachineArm) => number;
/** The joints: the turn about the post, the upper arm's lift, the elbow's and the wrist's bends (radians), the claw. */
export interface ArmPose { yaw: number; upper: number; fore: number; wrist: number; grip: number }

const smooth = (s: number): number => s * s * (3 - 2 * s);
function wrapAngle(a: number): number {
  const t = Math.PI * 2;
  let r = a % t;
  if (r <= -Math.PI) r += t;
  else if (r > Math.PI) r -= t;
  return r;
}

/** A drop as the item it becomes. */
export const dropItem = (d: Drop): ItemKind => (d.kind === 'block' ? { kind: 'block', material: d.material } : { kind: 'ore', slot: d.slot });

/**
 * A machine's arm-fed input (machine arms design, 2): what its arms put in, and what rides in their claws on the way.
 * What rides counts toward its room and is saved as put in, so a save mid-swing finishes the move on load.
 */
export class ArmInput {
  private readonly riding: { key: number; item: ItemKind; kg: number }[] = [];

  constructor(readonly put: Cargo = new Cargo(Infinity)) {}

  /** Items put in and riding in. Allocates nothing. */
  count(): number {
    let n = this.riding.length;
    const st = this.put.stacks;
    for (let i = 0; i < st.length; i++) n += st[i].count;
    return n;
  }

  /** An arm gripped an item for this input. */
  ride(key: number, item: ItemKind, kg: number): void {
    this.unride(key);
    this.riding.push({ key, item, kg });
  }

  /** The arm let its item go into the hopper; false when it carried none. */
  land(key: number): boolean {
    const i = this.riding.findIndex((r) => r.key === key);
    if (i < 0) return false;
    const [r] = this.riding.splice(i, 1);
    this.put.add(r.item, r.kg);
    return true;
  }

  /** The arm's item will not arrive (its machine is gone, the drop fell). */
  unride(key: number): void {
    const i = this.riding.findIndex((r) => r.key === key);
    if (i >= 0) this.riding.splice(i, 1);
  }

  toJSON(): ReturnType<Cargo['toJSON']> {
    const c = Cargo.fromJSON(structuredClone(this.put.toJSON()));
    for (const r of this.riding) c.add(r.item, r.kg);
    return c.toJSON();
  }

  static fromJSON(j: unknown): ArmInput {
    return new ArmInput(Cargo.fromJSON(j));
  }
}

/**
 * A machine's arm (machine arms design, 2): on a post beside its machine, it takes drops lying within reach that the
 * machine wants, one at a time: reaching (reachSeconds), gripping (gripSeconds), then lifting, swinging round and
 * lowering it into the hopper (swingSeconds), where it joins the input. With nothing to take it folds over its post.
 * Its claw point moves round the post (a turn, a distance out, a height over the foot), eased, arcing up by `lift`
 * while it reaches and swings.
 */
export class MachineArm {
  phase: ArmPhase = 'rest';
  /** Seconds into the phase. */
  t = 0;
  /** The drop it reaches for, grips or carries. */
  target: Drop | null = null;
  /** The wrist (the claw's grip point) now, and the arm's turn about its post (Three's yaw: 0 along +z). */
  readonly claw = { x: 0, y: 0, z: 0 };
  yaw = 0;
  /** The claw: 0 open, 1 shut. */
  grip = 0;
  private sinceScan = Infinity;
  // The move under way, round the post: where it began (0) and where it ends (1), its time and arc.
  private a0 = 0;
  private r0 = 0;
  private h0 = 0;
  private a1 = 0;
  private r1 = 0;
  private h1 = 0;
  private dur = 1;
  private lift = 0;
  private r = 0;
  private h = 0;

  constructor(readonly key: number, readonly kind: ArmKind, readonly site: ArmSite) {
    this.a0 = this.a1 = this.yaw = site.restYaw;
    this.r0 = this.r1 = this.r = A.rest[0];
    this.h0 = this.h1 = this.h = A.shoulder + A.rest[1];
    this.place();
  }

  /**
   * Runs dt seconds. Resting or folding, it looks for a drop every scanEvery. A drop taken from it (F) or moved by
   * its ground while it reaches or grips sends it back empty, as does one its machine no longer wants when it would
   * grip. A carried drop is moved with the claw. True when a drop landed in the input. Allocates nothing but the item
   * a gripped drop becomes.
   */
  step(dt: number, drops: ArmDrops, want: Want, input: ArmInput): boolean {
    let landed = false;
    this.t += dt;
    const d = this.target;
    if (this.phase === 'reach' || this.phase === 'grip') {
      if (!d || drops.owner(d.id) !== this.key) this.fold();
      else if (this.t >= this.dur && this.phase === 'reach') {
        this.t -= this.dur;
        this.phase = 'grip';
        this.moveRound(this.a1, this.r1, this.h1, A.gripSeconds, 0);
      } else if (this.t >= this.dur) {
        this.t -= this.dur;
        if (want(d, this) < 0 || !drops.hold(d, this.key)) {
          drops.release(d.id, this.key);
          this.fold();
        } else {
          const item = dropItem(d);
          input.ride(this.key, item, itemKg(item, d.tonnes));
          this.phase = 'swing';
          const i = this.site.into;
          this.moveTo(i.x, i.y, i.z, A.swingSeconds, A.lift);
        }
      }
    } else if (this.phase === 'swing') {
      if (d && this.t >= this.dur) {
        drops.take(d.id);
        input.land(this.key);
        landed = true;
        this.target = null;
        this.phase = 'rest';
        this.sinceScan = 0;
        // The next drop straight from the hopper, else fold.
        if (!this.choose(drops, want)) this.fold();
      }
    } else {
      if (this.phase === 'fold' && this.t >= this.dur) this.phase = 'rest';
      this.sinceScan += dt;
      if (this.sinceScan >= A.scanEvery) {
        this.sinceScan = 0;
        this.choose(drops, want);
      }
    }
    this.place();
    const c = this.target;
    if (c && c.held) {
      c.x = this.claw.x;
      c.y = this.claw.y - A.over;
      c.z = this.claw.z;
    }
    return landed;
  }

  /** Its machine is gone: a carried drop falls from the claw (and leaves the input), one reached for is let go. */
  release(drops: ArmDrops, input: ArmInput | null): void {
    const d = this.target;
    if (d && d.held) {
      drops.letGo(d, this.key);
      input?.unride(this.key);
    } else if (d) drops.release(d.id, this.key);
    this.target = null;
    this.phase = 'rest';
  }

  /**
   * Claims the drop to take: lying, settled and unclaimed, within reach of the post along the ground and within the
   * arm's stretch of the shoulder, wanted; the best rank, then the nearest. False when there is none.
   */
  private choose(drops: ArmDrops, want: Want): boolean {
    const f = this.site.foot, sh = f.y + A.shoulder, r2 = A.reach * A.reach, far = (2 * A.link - SLACK) ** 2;
    const items = drops.items;
    let best: Drop | null = null, bestRank = Infinity, bestD = Infinity;
    for (let i = 0; i < items.length; i++) {
      const d = items[i];
      if (d.flight >= 0 || d.held || !d.resting || d.unsettled) continue;
      const dx = d.x - f.x, dz = d.z - f.z, h2 = dx * dx + dz * dz;
      if (h2 > r2) continue;
      const dy = d.y + A.over - sh;
      if (h2 + dy * dy > far || drops.owner(d.id) !== NO_OWNER) continue;
      const rank = want(d, this);
      if (rank < 0 || rank > bestRank || (rank === bestRank && h2 >= bestD)) continue;
      best = d;
      bestRank = rank;
      bestD = h2;
    }
    if (!best || !drops.claim(best, this.key)) return false;
    this.target = best;
    this.phase = 'reach';
    this.t = 0;
    this.moveTo(best.x, best.y + A.over, best.z, A.reachSeconds, A.lift);
    return true;
  }

  /** Back over its post, empty. */
  private fold(): void {
    this.target = null;
    this.phase = 'fold';
    this.t = 0;
    this.moveRound(this.site.restYaw, A.rest[0], A.shoulder + A.rest[1], A.foldSeconds, 0);
  }

  private moveTo(x: number, y: number, z: number, dur: number, lift: number): void {
    const f = this.site.foot;
    this.moveRound(Math.atan2(x - f.x, z - f.z), Math.hypot(x - f.x, z - f.z), y - f.y, dur, lift);
  }

  private moveRound(a: number, r: number, h: number, dur: number, lift: number): void {
    this.a0 = this.yaw;
    this.r0 = this.r;
    this.h0 = this.h;
    this.a1 = a;
    this.r1 = r;
    this.h1 = h;
    this.dur = dur;
    this.lift = lift;
  }

  /** The claw where the move has it now: eased, the turn the short way round, arcing up at its middle. */
  private place(): void {
    const s = smooth(Math.min(1, Math.max(0, this.t / this.dur)));
    this.yaw = this.a0 + wrapAngle(this.a1 - this.a0) * s;
    this.r = this.r0 + (this.r1 - this.r0) * s;
    this.h = this.h0 + (this.h1 - this.h0) * s + this.lift * Math.sin(Math.PI * s);
    const f = this.site.foot;
    this.claw.x = f.x + Math.sin(this.yaw) * this.r;
    this.claw.y = f.y + this.h;
    this.claw.z = f.z + Math.cos(this.yaw) * this.r;
    this.grip = this.phase === 'grip' ? s : this.phase === 'swing' ? 1 : 0;
  }
}

/**
 * The joints that put the wrist on the claw point (two equal links, elbow up, in the vertical plane at the arm's turn),
 * the claw hanging straight down (upper + fore + wrist = −π/2). Lifts are up from level. Writes `out`; allocates nothing.
 */
export function solveArm(arm: MachineArm, out: ArmPose): ArmPose {
  const f = arm.site.foot, L = A.link;
  const h = Math.hypot(arm.claw.x - f.x, arm.claw.z - f.z), v = arm.claw.y - (f.y + A.shoulder);
  const d = Math.min(Math.hypot(h, v), 2 * L - 1e-9);
  const e = Math.atan2(v, h), k = Math.acos(d / (2 * L));
  out.yaw = arm.yaw;
  out.upper = e + k;
  out.fore = -2 * k;
  out.wrist = -Math.PI / 2 - (e - k);
  out.grip = arm.grip;
  return out;
}
```

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/game/machineArm.test.ts && npx tsc --noEmit -p .`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/game/machineArm.ts tests/game/machineArm.test.ts
git commit -m "feat(game): a machine arm reaches for the nearest wanted drop within 5 m, grips it and swings it into its machine in 2.5 s"
```

---

### Task 3: The builder and the extractor take from their arms

Spec 2 (which machines; what each takes: the builder's queued jobs' materials, next job first, no more than they need;
the extractor's ice-bearing blocks and ore while its hopper has room; item drops never; present supplies unchanged;
saving a drop in the claw as the machine's input) and the tests (takes no more than the queue needs; the extractor's
arm while its hopper has room; two arms; present supplies).

**Files:** modify `src/game/builderUnit.ts`, `src/game/base.ts`, `src/game/baseCost.ts`,
`tests/game/builderUnit.test.ts`; create `src/game/arms.ts`, `tests/game/arms.test.ts`.

**Interfaces**

Consumes: Task 2 (`ArmInput`, `MachineArm`, `ArmDrops`, `ArmSite`, `Want`), `turn` from `base.ts`, `waterShare`,
`WATER_ORE`, `takeIce`.

Produces:
```ts
// src/game/builderUnit.ts
export interface BuilderJSON { /* … */ input?: ReturnType<Cargo['toJSON']> }
class BuilderUnit { input: ArmInput; wanted(material: number): number }
// src/game/base.ts
export interface BaseJSON { /* … */ iceIn?: ReturnType<Cargo['toJSON']> }
class Base { iceIn: ArmInput }
// src/game/baseCost.ts
export function feedIce(input: Cargo, hold: Cargo, commodities: readonly string[]): number;
// src/game/arms.ts
export const BUILDER_ARM: number; // 0
export function builderSite(u: { x: number; y: number; z: number; yaw: number }): ArmSite;
export function extractorSite(m: Module): ArmSite;
export class BaseArms {
  constructor(commodities: readonly string[]);
  readonly list: MachineArm[];
  step(dt: number, base: Base, drops: ArmDrops): number;
  sync(base: Base, drops: ArmDrops): void;
}
```

- [ ] **Step 1: Write the failing tests**

In `tests/game/builderUnit.test.ts`, extend the materials import to
`import { BRICK, GLASS, GRANITE, ICE, REGOLITH, SAND, SANDSTONE, SHALE } from '../../src/geology/materials';` and add:
```ts
describe("what the builder's arm brings (machine arms design, 2)", () => {
  it('wants what its queued jobs lack, next job first, beyond what its input holds', () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    expect(u.wanted(REGOLITH)).toBe(-1);
    u.enqueue('brick', 1);
    u.enqueue('glass', 1);
    expect([u.wanted(REGOLITH), u.wanted(SANDSTONE), u.wanted(ICE)]).toEqual([0, 1, -1]);
    for (let i = 0; i < 2; i++) u.input.put.add(block(REGOLITH), itemKg(block(REGOLITH)));
    expect([u.wanted(REGOLITH), u.wanted(SAND)]).toEqual([1, 1]);
    for (let i = 0; i < 2; i++) u.input.put.add(block(SAND), itemKg(block(SAND)));
    expect([u.wanted(REGOLITH), u.wanted(SAND), u.wanted(SANDSTONE)]).toEqual([-1, -1, -1]);
  });

  it('starts jobs from its input before the other sources', () => {
    const u = new BuilderUnit(0, 0, 0, 0), hold = cargo([REGOLITH, 4]);
    u.input.put.add(block(SAND), itemKg(block(SAND)));
    u.enqueue('brick', 1);
    u.step(0, [u.input.put, hold]);
    expect(u.job?.recipe).toBe('brick');
    expect([u.input.count(), hold.count(REGOLITH)]).toEqual([0, 3]);
  });

  it('hands back what its arm brought after the tray once no job waits, and keeps its input as JSON', () => {
    const u = new BuilderUnit(0, 0, 0, 0), got: number[] = [];
    const into = (item: ItemKind) => (item.kind === 'block' ? (got.push(item.material), true) : false);
    u.tray.brick = 1;
    u.input.put.add(block(SAND), itemKg(block(SAND)));
    u.enqueue('glass', 1);
    expect(u.takeAll(into)).toBe(1);
    expect(got).toEqual([BRICK]);
    u.clear();
    expect(u.takeAll(into)).toBe(1);
    expect(got).toEqual([BRICK, SAND]);
    u.input.ride(0, block(REGOLITH), itemKg(block(REGOLITH)));
    expect(BuilderUnit.fromJSON(JSON.parse(JSON.stringify(u.toJSON()))).input.put.count(REGOLITH)).toBe(1);
    expect(BuilderUnit.fromJSON({ ...u.toJSON(), input: undefined }).input.count()).toBe(0);
    const pack = { v: 1, limitKg: null, stacks: [{ item: { kind: 'item', id: 'pack', pack: null }, count: 1, kg: 1, keep: false }] };
    expect(() => BuilderUnit.fromJSON({ ...u.toJSON(), input: pack })).toThrow('Builder unit is corrupt');
    expect(() => BuilderUnit.fromJSON({ ...u.toJSON(), input: { v: 9 } })).toThrow('Builder unit is corrupt');
  });
});
```

`tests/game/arms.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { BUILDER_ARM, BaseArms, builderSite, extractorSite } from '../../src/game/arms';
import { Base, builderRect, distToRect, rectOf, toLocal } from '../../src/game/base';
import { feedIce } from '../../src/game/baseCost';
import { BuilderUnit } from '../../src/game/builderUnit';
import { Cargo } from '../../src/game/cargo';
import { itemKg } from '../../src/game/mass';
import { ICE, REGOLITH } from '../../src/geology/materials';
import { Drops, type Pickup } from '../../src/voxel/drops';

const DT = 1 / 60;
const A = T.base.arm;
const far = { x: 500, y: 500, z: 500 };
const COMM: readonly string[] = [];
const block = (material: number): Pickup => ({ kind: 'block', material, slot: 0, tonnes: 0 });
const legs = [0.3, 0.3, 0.3, 0.3];

/** Drops (material, x, z) on flat ground at y = 0, rested, lasting until taken. */
function lay(...at: [number, number, number][]): Drops {
  const drops = new Drops((_x, y) => (y < 0 ? 1 : -1), 1.6);
  drops.setLife(Infinity);
  drops.put(at.map(([m]) => block(m)), at.map(([, x, z]) => ({ x, y: 0.5, z })));
  for (let i = 0; i < 120; i++) drops.step(DT, far);
  return drops;
}

/** Steps the arms then the drops, as a frame does; how many drops landed. */
function run(arms: BaseArms, base: Base, drops: Drops, seconds: number): number {
  let n = 0;
  for (let s = 0; s < seconds - 1e-9; s += DT) {
    n += arms.step(DT, base, drops);
    drops.step(DT, far);
  }
  return n;
}

/** A base whose builder (at the origin, its front to −z) runs a long job and has one brick queued. */
function busyBuilder(): Base {
  const base = new Base(), u = new BuilderUnit(0, 0, 0, Math.PI);
  u.enqueue('brick', 1);
  u.job = { recipe: 'glass', left: 1000 };
  base.setBuilder(u);
  return base;
}

describe('where the arms stand', () => {
  it('stands each post just off its machine, behind its front, on blocks the base keeps whole', () => {
    const u = new BuilderUnit(4, 2, -3, Math.PI), s = builderSite(u), base = new Base();
    base.setBuilder(u);
    expect(distToRect(builderRect(u), s.foot)).toBeGreaterThan(0.2);
    expect(distToRect(builderRect(u), s.foot)).toBeLessThan(T.base.protect.margin);
    expect(toLocal(u, s.foot.x, s.foot.z)[1]).toBeLessThan(0);
    expect(s.foot.y).toBe(2);
    expect(s.into.y).toBeCloseTo(2 + A.into.builder[1], 9);
    expect(base.protects({ x: Math.floor(s.foot.x), y: Math.floor(s.foot.y) - 1, z: Math.floor(s.foot.z) })).toBe(true);
    const m = base.add({ kind: 'extractor', x: 20, y: 1, z: 0, yaw: Math.PI / 2, legs: [0.4, 0.6, 0.5, 0.3] }), e = extractorSite(m);
    expect(distToRect(rectOf(m), e.foot)).toBeGreaterThan(0.2);
    expect(distToRect(rectOf(m), e.foot)).toBeLessThan(T.base.protect.margin);
    expect(e.foot.y).toBeCloseTo(1 - 0.6, 9);
    expect(e.into.y).toBeCloseTo(1 + A.into.extractor[1], 9);
    expect(base.protects({ x: Math.floor(e.foot.x), y: Math.floor(e.foot.y) - 1, z: Math.floor(e.foot.z) })).toBe(true);
  });
});

describe('the arms at work (machine arms design, 2)', () => {
  it('brings the builder only what its queue lacks, from within 5 m, and leaves the rest', () => {
    const base = busyBuilder(), f = builderSite(base.builder!).foot;
    const drops = lay([REGOLITH, f.x - 2, f.z + 1], [REGOLITH, f.x + 1, f.z + 3], [REGOLITH, f.x - 3, f.z - 2], [ICE, f.x, f.z + 2], [REGOLITH, f.x + 6, f.z]);
    const arms = new BaseArms(COMM);
    expect(run(arms, base, drops, 12)).toBe(2);
    expect(arms.list.map((a) => a.key)).toEqual([BUILDER_ARM]);
    expect(base.builder!.input.put.count(REGOLITH)).toBe(2);
    expect(drops.items.map((d) => d.material).sort((a, b) => a - b)).toEqual([ICE, REGOLITH, REGOLITH].sort((a, b) => a - b));
  });

  it("fills the extractor's hopper with ice from within 5 m up to iceHopper, and takes more as the extractor uses it", () => {
    const base = new Base(), m = base.add({ kind: 'extractor', x: 0, y: 0.3, z: 0, yaw: 0, legs }), f = extractorSite(m).foot;
    const ice: [number, number, number][] = [];
    for (let i = 0; i < A.iceHopper + 2; i++) ice.push([ICE, f.x + 1 + (i % 3), f.z - 1 - Math.floor(i / 3)]);
    const drops = lay(...ice, [REGOLITH, f.x + 1, f.z + 1]);
    const arms = new BaseArms(COMM);
    run(arms, base, drops, 30);
    expect(base.iceIn.count()).toBe(A.iceHopper);
    expect(drops.items).toHaveLength(3);
    expect(feedIce(base.iceIn.put, new Cargo(Infinity), COMM)).toBeGreaterThan(0);
    expect(base.iceIn.count()).toBe(A.iceHopper - 1);
    run(arms, base, drops, 4);
    expect(base.iceIn.count()).toBe(A.iceHopper);
    expect(drops.items.filter((d) => d.material === ICE)).toHaveLength(1);
  });

  it("feeds the extractor from its hopper's ice first, then the hold's", () => {
    const input = new Cargo(Infinity), hold = new Cargo(Infinity), ice = { kind: 'block', material: ICE } as const;
    input.add(ice, itemKg(ice));
    hold.add(ice, itemKg(ice));
    expect(feedIce(input, hold, COMM)).toBeCloseTo(itemKg(ice), 9);
    expect([input.count(ICE), hold.count(ICE)]).toEqual([0, 1]);
    expect(feedIce(input, hold, COMM)).toBeCloseTo(itemKg(ice), 9);
    expect(hold.count(ICE)).toBe(0);
    expect(feedIce(input, hold, COMM)).toBe(0);
  });

  it('never sends two arms for one drop', () => {
    const base = new Base();
    const m1 = base.add({ kind: 'extractor', x: 0, y: 0.3, z: 0, yaw: 0, legs });
    base.add({ kind: 'extractor', x: 0, y: 0.3, z: -4, yaw: 0, legs });
    const f = extractorSite(m1).foot, drops = lay([ICE, f.x + 1.5, f.z - 2]);
    const arms = new BaseArms(COMM);
    run(arms, base, drops, 0.1);
    expect(arms.list).toHaveLength(2);
    expect(arms.list.filter((a) => a.phase === 'reach')).toHaveLength(1);
    run(arms, base, drops, 4);
    expect(base.iceIn.count()).toBe(1);
  });

  it("saves a drop in the claw as the machine's input, and lets it fall when the machine goes", () => {
    const base = busyBuilder(), f = builderSite(base.builder!).foot, drops = lay([REGOLITH, f.x - 2, f.z + 1]);
    const arms = new BaseArms(COMM);
    run(arms, base, drops, A.reachSeconds + A.gripSeconds + 0.3);
    const arm = arms.list[0], d = arm.target!;
    expect(arm.phase).toBe('swing');
    expect(Base.fromJSON(JSON.parse(JSON.stringify(base.toJSON()))).builder!.input.put.count(REGOLITH)).toBe(1);
    expect(drops.saved()).toEqual([]);
    expect(base.builder!.input.put.count(REGOLITH)).toBe(0);
    base.setBuilder(null);
    run(arms, base, drops, 3);
    expect(arms.list).toEqual([]);
    expect([d.held, d.resting]).toEqual([false, true]);
    expect(drops.items).toEqual([d]);
  });

  it("keeps the extractor hopper's ice through a save, and loads an older base with none", () => {
    const base = new Base(), ice = { kind: 'block', material: ICE } as const;
    base.iceIn.put.add(ice, itemKg(ice));
    expect(Base.fromJSON(JSON.parse(JSON.stringify(base.toJSON()))).iceIn.put.count(ICE)).toBe(1);
    const old: Record<string, unknown> = { ...base.toJSON() };
    delete old.iceIn;
    expect(Base.fromJSON(old).iceIn.count()).toBe(0);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run tests/game/builderUnit.test.ts tests/game/arms.test.ts`
Expected: FAIL (`wanted`, `input`, `iceIn`, `feedIce`, `arms.ts` missing).

- [ ] **Step 3: Implement**

`src/game/builderUnit.ts`:
- Import `import { ArmInput } from './machineArm';` and `import type { Cargo } from './cargo';` (already imported as a
  type; keep it).
- `BuilderJSON` gains `input?: ReturnType<Cargo['toJSON']>`.
- In the class, after `readonly tray`, add
  ```ts
  /** What its arm brought (machine arms design, 2): the first of its sources. */
  input = new ArmInput();
  /** Scratch for `wanted`: the input's blocks left per stack while they are shared out. */
  private readonly share: number[] = [];
  ```
- Add after `clear()`:
  ```ts
  /**
   * Whether its arm should bring a block of `material` (machine arms design, 2): the queued jobs, in order, are given the
   * input's blocks as a job start takes them; the first job still short that takes `material` gives its index (the
   * arm's rank). −1 when no job is short of it, so the arm never brings more than the queue needs. Allocates nothing.
   */
  wanted(material: number): number {
    const st = this.input.put.stacks, sh = this.share;
    for (let i = 0; i < st.length; i++) sh[i] = st[i].item.kind === 'block' ? st[i].count : 0;
    for (let j = 0; j < this.queue.length; j++) {
      const r = this.queue[j];
      let need = RECIPES[r].count;
      for (let i = 0; i < st.length && need > 0; i++) {
        const it = st[i].item;
        if (it.kind !== 'block' || !accepts(r, it.material)) continue;
        const k = Math.min(need, sh[i]);
        sh[i] -= k;
        need -= k;
      }
      if (need > 0 && accepts(r, material)) return j;
    }
    return -1;
  }
  ```
- `takeAll`: change its doc to `"Take all": each tray block, in card order, then (with no job queued) what the arm
  brought, while \`into\` takes it; returns how many moved.` and before `return n;` add
  ```ts
    // With no job waiting, blocks the arm brought that no job will use come back too.
    if (!this.queue.length) {
      const c = this.input.put;
      for (let i = c.stacks.length - 1; i >= 0; i--) {
        const s = c.stacks[i], kg = s.kg / s.count;
        while (c.stacks[i] === s && into(s.item, kg)) {
          c.takeAt(i, 1);
          n++;
        }
      }
    }
  ```
- `toJSON`: add `input: this.input.toJSON(),` after `tray`.
- `fromJSON`: before `return u;` add
  ```ts
    // Older records have no input: it starts empty. It holds blocks only.
    if (o.input !== undefined) {
      let input: ArmInput;
      try {
        input = ArmInput.fromJSON(o.input);
      } catch {
        throw bad();
      }
      if (!input.put.stacks.every((s) => s.item.kind === 'block')) throw bad();
      u.input = input;
    }
  ```

`src/game/base.ts`:
- Import `import { ArmInput } from './machineArm';`.
- `BaseJSON` gains `iceIn?: ReturnType<Cargo['toJSON']>;`.
- After `hopper = 0;` add
  ```ts
  /** Ice the extractors' arms brought, waiting for the hopper (machine arms design, 2): fed before the hold's. */
  iceIn = new ArmInput();
  ```
- `toJSON`: add `iceIn: this.iceIn.toJSON(),` after `owed`.
- `fromJSON`, in the version 2 branch after `refund(b.owed, Cargo.fromJSON(o.owed));`:
  ```ts
        // Older records have none: it starts empty.
        if (o.iceIn !== undefined) b.iceIn = ArmInput.fromJSON(o.iceIn);
  ```

`src/game/baseCost.ts`, after `takeIce`:
```ts
/** The extractor's feed with its arms (machine arms design, 2): the ice its arms brought first, then the hold's. */
export function feedIce(input: Cargo, hold: Cargo, commodities: readonly string[]): number {
  const w = takeIce(input, commodities);
  return w > 0 ? w : takeIce(hold, commodities);
}
```

`src/game/arms.ts`:
```ts
import { WATER_ORE, waterShare } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import type { Drop } from '../voxel/drops';
import { turn, type Base, type Module } from './base';
import type { BuilderUnit } from './builderUnit';
import { MachineArm, type ArmDrops, type ArmSite, type Want } from './machineArm';

const A = T.base.arm;
/** The builder unit's arm's key (and claim owner); an extractor's arm is keyed by its machine's id, from 1. */
export const BUILDER_ARM = 0;

/** An arm's site from its machine's middle and turn, its post's foot height, and its post and hopper points (frame). */
function site(x: number, y: number, z: number, yaw: number, footY: number, post: readonly number[], into: readonly number[]): ArmSite {
  const [px, pz] = turn(post[0], post[1], yaw), [ix, iz] = turn(into[0], into[2], yaw);
  const foot = { x: x + px, y: footY, z: z + pz }, at = { x: x + ix, y: y + into[1], z: z + iz };
  return { foot, into: at, restYaw: Math.atan2(at.x - foot.x, at.z - foot.z) };
}

/** The builder's arm: its post off the builder's +x side, behind its front, on the builder's ground. */
export const builderSite = (u: { x: number; y: number; z: number; yaw: number }): ArmSite =>
  site(u.x, u.y, u.z, u.yaw, u.y, A.post.builder, A.into.builder);

/** An extractor's arm: its post off its +x side beside the +x −z leg, standing where that leg's foot does. */
export const extractorSite = (m: Module): ArmSite => site(m.x, m.y, m.z, m.yaw, m.y - m.legs[1], A.post.extractor, A.into.extractor);

/**
 * The base's arms (machine arms design, 2): one for the builder unit, one for each water extractor, made and dropped
 * as the base changes. The builder's takes the blocks its queue lacks; an extractor's, water-bearing drops while the
 * shared hopper has room.
 */
export class BaseArms {
  readonly list: MachineArm[] = [];
  private base: Base | null = null;
  private unit: BuilderUnit | null = null;
  private rev = -1;
  private readonly wantBlock: Want = (d) => (d.kind === 'block' && this.unit ? this.unit.wanted(d.material) : -1);
  private readonly wantIce: Want = (d, arm) =>
    (this.base && this.icy(d) && this.base.iceIn.count() + this.reaching(arm) < A.iceHopper ? 0 : -1);

  constructor(private readonly commodities: readonly string[]) {}

  /** Runs every arm dt seconds; how many drops landed in their machines. Allocates nothing once in step with the base. */
  step(dt: number, base: Base, drops: ArmDrops): number {
    this.sync(base, drops);
    let n = 0;
    for (let i = 0; i < this.list.length; i++) {
      const a = this.list[i], input = a.kind === 'builder' ? (this.unit?.input ?? null) : base.iceIn;
      if (input && a.step(dt, drops, a.kind === 'builder' ? this.wantBlock : this.wantIce, input)) n++;
    }
    return n;
  }

  /** An arm for the builder and each extractor; one whose machine is gone lets go of its drop. */
  sync(base: Base, drops: ArmDrops): void {
    if (base === this.base && base.revision === this.rev) return;
    const old = this.base;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const a = this.list[i];
      const stays = base === old && (a.kind === 'builder' ? base.builder === this.unit : base.get(a.key)?.kind === 'extractor');
      if (stays) continue;
      a.release(drops, a.kind === 'builder' ? (this.unit?.input ?? null) : (old?.iceIn ?? null));
      this.list.splice(i, 1);
    }
    this.base = base;
    this.rev = base.revision;
    this.unit = base.builder;
    if (base.builder && !this.list.some((a) => a.key === BUILDER_ARM)) this.list.push(new MachineArm(BUILDER_ARM, 'builder', builderSite(base.builder)));
    for (const m of base.modules)
      if (m.kind === 'extractor' && !this.list.some((a) => a.key === m.id)) this.list.push(new MachineArm(m.id, 'extractor', extractorSite(m)));
  }

  /** Whether a drop holds water: what the hold feed takes (an ice-bearing block, a lump of water ore). */
  private icy(d: Drop): boolean {
    return d.kind === 'block' ? waterShare(d.material) > 0 : this.commodities[d.slot - 1] === WATER_ORE;
  }

  /** Extractor arms other than `arm` reaching for or gripping ice: hopper room they will fill. */
  private reaching(arm: MachineArm): number {
    let n = 0;
    for (let i = 0; i < this.list.length; i++) {
      const o = this.list[i];
      if (o !== arm && o.kind === 'extractor' && (o.phase === 'reach' || o.phase === 'grip')) n++;
    }
    return n;
  }
}
```

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/game/builderUnit.test.ts tests/game/arms.test.ts tests/game/machineArm.test.ts tests/game/baseCost.test.ts tests/game/save.test.ts && npx tsc --noEmit -p .`
Expected: PASS (the save round trips compare `toJSON()` both ways, so the new `input` and `iceIn` fields round-trip).

- [ ] **Step 5: Commit**

```bash
git add src/game/builderUnit.ts src/game/base.ts src/game/baseCost.ts src/game/arms.ts tests/game/builderUnit.test.ts tests/game/arms.test.ts
git commit -m "feat(game): the builder's arm brings what its queue lacks and the extractor's fills its hopper with ice, and a drop in a claw saves as input"
```

---

### Task 4: The drawn arms in the game (last code task: one full run)

Spec 2 (the arm: base, upper arm, forearm and claw on a short post, built at load from existing materials; motion;
idle folded; the builder's present supplies; the extractor's hold feed) and the tests (present supplies still work).

**Files:** create `src/game/armModel.ts`, `tests/game/armModel.test.ts`; modify `src/game/builderView.ts`,
`src/game/baseView.ts`, `src/game/session.ts`, `src/main.ts`, `tests/game/builderView.test.ts`,
`tests/game/baseView.test.ts`.

**Interfaces**

Consumes: Task 2 (`MachineArm`, `ArmPose`, `solveArm`), Task 3 (`BaseArms`, `BUILDER_ARM`, `BuilderUnit.input`,
`Base.iceIn`, `feedIce`), `ModelMaterials`, `part`, `disposeGeometry`, `MODULE_KEY`.

Produces:
```ts
// src/game/armModel.ts
export interface ArmModel { root: THREE.Group; turret: THREE.Group; upper: THREE.Group; fore: THREE.Group; wrist: THREE.Group; fingers: [THREE.Mesh, THREE.Mesh] }
export function buildArm(mats: ModelMaterials): ArmModel;
export function poseArm(m: ArmModel, arm: MachineArm, p: ArmPose): void;
// src/game/builderView.ts
class BuilderView { readonly arm: ArmModel }
// src/game/baseView.ts
class BaseView { armOf(id: number): ArmModel | undefined }
// src/game/session.ts
debugArms(): { arms: { key: number; kind: string; phase: string; target: number | null; claw: Vec3; foot: Vec3 }[]; builderInput: number; iceIn: number };
```

- [ ] **Step 1: Write the failing tests**

`tests/game/armModel.test.ts`:
```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildArm, poseArm } from '../../src/game/armModel';
import { buildBuilder } from '../../src/game/builderView';
import { ModelMaterials } from '../../src/game/itemModels';
import { ArmInput, MachineArm, type ArmPose } from '../../src/game/machineArm';
import { REGOLITH } from '../../src/geology/materials';
import { Drops } from '../../src/voxel/drops';

const DT = 1 / 60;
const far = { x: 500, y: 500, z: 500 };

describe('the arm model', () => {
  it("is boxes and cylinders in the builder unit's materials, adding none, casting shadows", () => {
    const mats = new ModelMaterials();
    buildBuilder(mats);
    const n = mats.size(), m = buildArm(mats);
    expect(mats.size()).toBe(n);
    let meshes = 0;
    m.root.traverse((c) => {
      if (!(c instanceof THREE.Mesh)) return;
      meshes++;
      expect(c.castShadow).toBe(true);
      expect(['BoxGeometry', 'CylinderGeometry']).toContain(c.geometry.type);
    });
    expect(meshes).toBeGreaterThanOrEqual(6);
  });

  it('stands on its post, puts its wrist on the claw point with the claw hanging down, and opens and shuts', () => {
    const site = { foot: { x: 5, y: 1, z: -2 }, into: { x: 3.5, y: 2.8, z: -2 }, restYaw: -Math.PI / 2 };
    const drops = new Drops((_x, y) => (y < 1 ? 1 : -1), 1.6);
    drops.setLife(Infinity);
    drops.put([{ kind: 'block', material: REGOLITH, slot: 0, tonnes: 0 }], [{ x: 8, y: 1.5, z: 0 }]);
    for (let i = 0; i < 120; i++) drops.step(DT, far);
    const arm = new MachineArm(1, 'builder', site), input = new ArmInput(), m = buildArm(new ModelMaterials());
    const p: ArmPose = { yaw: 0, upper: 0, fore: 0, wrist: 0, grip: 0 }, at = new THREE.Vector3(), down = new THREE.Vector3();
    const gaps: number[] = [];
    for (let i = 0; i < 160; i++) {
      arm.step(DT, drops, () => 0, input);
      drops.step(DT, far);
      if (i % 20) continue;
      poseArm(m, arm, p);
      m.root.updateMatrixWorld(true);
      expect(m.root.position.toArray()).toEqual([5, 1, -2]);
      m.wrist.getWorldPosition(at);
      expect(at.distanceTo(new THREE.Vector3(arm.claw.x, arm.claw.y, arm.claw.z))).toBeLessThan(1e-6);
      down.set(0, 0, 1).transformDirection(m.wrist.matrixWorld);
      expect(down.y).toBeCloseTo(-1, 6);
      gaps.push(m.fingers[1].position.x - m.fingers[0].position.x);
    }
    expect(Math.max(...gaps)).toBeGreaterThan(Math.min(...gaps));
  });
});
```

`tests/game/builderView.test.ts`, the third test: replace
```ts
    expect(added).toEqual([{ o: v.model, key: MODULE_KEY }]);
    expect(v.model.visible).toBe(true);
```
with
```ts
    // Its arm goes in with it, so the arm's meshes are in the scene when the shaders warm.
    expect(added).toEqual([{ o: v.model, key: MODULE_KEY }, { o: v.arm.root, key: MODULE_KEY }]);
    expect([v.model.visible, v.arm.root.visible]).toEqual([true, true]);
```
After `expect(v.model.visible).toBe(false);` add `expect(v.arm.root.visible).toBe(false);`. After the
`expect(v.model.visible).toBe(true);` that follows `v.sync({ x: 3, ... })` add `expect(v.arm.root.visible).toBe(true);`.

`tests/game/baseView.test.ts`, add:
```ts
  it('gives each water extractor an arm, in the scene with it, and frees it with the machine', () => {
    const { added, view } = stage();
    const base = new Base();
    const e = base.add(mod('extractor', 10, 0)), s = base.add(mod('solar', 30, 0));
    view.sync(base, false);
    const arm = view.armOf(e.id)!;
    expect(added.some((a) => a.o === arm.root && a.key === MODULE_KEY)).toBe(true);
    expect(view.armOf(s.id)).toBeUndefined();
    base.remove(e.id);
    view.sync(base, false);
    expect(view.armOf(e.id)).toBeUndefined();
    expect(added.some((a) => a.o === arm.root)).toBe(false);
  });
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run tests/game/armModel.test.ts tests/game/builderView.test.ts tests/game/baseView.test.ts`
Expected: FAIL (`armModel.ts`, `BuilderView.arm`, `BaseView.armOf` missing).

- [ ] **Step 3: Implement**

`src/game/armModel.ts`:
```ts
import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import { part, type ModelMaterials } from './itemModels';
import { solveArm, type ArmPose, type MachineArm } from './machineArm';

const A = T.base.arm;
/** Colours and finishes the builder unit already uses: its orange body, its trim, its dark tray. */
const C = { arm: 0xd9a441, trim: 0x5a6068, claw: 0x3a3e45 } as const;
/** M the post reaches under its foot, so it meets ground a little lower than its machine's. */
const SINK = 0.6;
/** M from the wrist's middle to a shut finger (round a drop) and the more an open one stands off. */
const SHUT = T.blockDig.dropSize / 2 + 0.02, OPEN = 0.08;

/** A machine arm's model (machine arms design, 2): the root at the post's foot; the joints are posed by `poseArm`. */
export interface ArmModel {
  root: THREE.Group;
  /** At the shoulder; turns about y. */
  turret: THREE.Group;
  /** The upper arm, the forearm and the claw: each bends about x, its link along its +z. */
  upper: THREE.Group;
  fore: THREE.Group;
  wrist: THREE.Group;
  fingers: [THREE.Mesh, THREE.Mesh];
}

/**
 * A post with a shoulder joint, an upper arm and a forearm (link m each) and a two-fingered claw, from the builder
 * unit's materials, so nothing new compiles.
 */
export function buildArm(mats: ModelMaterials): ArmModel {
  const root = new THREE.Group(), turret = new THREE.Group(), upper = new THREE.Group(), fore = new THREE.Group(), wrist = new THREE.Group();
  const arm = mats.get(C.arm, { rough: 0.6 }), trim = mats.get(C.trim), claw = mats.get(C.claw), L = A.link;
  part(new THREE.CylinderGeometry(0.12, 0.16, A.shoulder + SINK, 8), trim, root, 0, (A.shoulder - SINK) / 2, 0);
  turret.position.y = A.shoulder;
  root.add(turret);
  part(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8), trim, turret).rotation.z = Math.PI / 2;
  turret.add(upper);
  part(new THREE.BoxGeometry(0.16, 0.16, L), arm, upper, 0, 0, L / 2);
  fore.position.z = L;
  upper.add(fore);
  part(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 8), trim, fore).rotation.z = Math.PI / 2;
  part(new THREE.BoxGeometry(0.12, 0.12, L), arm, fore, 0, 0, L / 2);
  wrist.position.z = L;
  fore.add(wrist);
  part(new THREE.BoxGeometry(2 * (SHUT + OPEN) + 0.06, 0.06, 0.08), claw, wrist, 0, 0, 0.04);
  const fingers = [-1, 1].map((s) => part(new THREE.BoxGeometry(0.04, 0.06, 0.24), claw, wrist, s * (SHUT + OPEN), 0, 0.2)) as [THREE.Mesh, THREE.Mesh];
  root.traverse((c) => {
    if (c instanceof THREE.Mesh) c.castShadow = c.receiveShadow = true;
  });
  return { root, turret, upper, fore, wrist, fingers };
}

/** Poses the model as the arm stands now: on its post, joints from `solveArm`, fingers by the grip. Allocates nothing. */
export function poseArm(m: ArmModel, arm: MachineArm, p: ArmPose): void {
  solveArm(arm, p);
  const f = arm.site.foot;
  m.root.position.set(f.x, f.y, f.z);
  m.turret.rotation.y = p.yaw;
  // A lift up from level is a negative turn about x for a link along +z.
  m.upper.rotation.x = -p.upper;
  m.fore.rotation.x = -p.fore;
  m.wrist.rotation.x = -p.wrist;
  const x = SHUT + OPEN * (1 - p.grip);
  m.fingers[0].position.x = -x;
  m.fingers[1].position.x = x;
}
```

`src/game/builderView.ts`:
- Import `import { buildArm, type ArmModel } from './armModel';`.
- Class: add `readonly arm: ArmModel;`. In the constructor, after `add(this.model, MODULE_KEY);`:
  ```ts
    // Its arm (machine arms design, 2) goes in now too, so its meshes are in the scene when the shaders warm.
    this.arm = buildArm(mats);
    add(this.arm.root, MODULE_KEY);
  ```
- At the end of `sync` and of `warmed`, add `this.arm.root.visible = this.model.visible;`.
- `dispose`: add `this.detach(this.arm.root);` and `disposeGeometry(this.arm.root);`.
- Class doc: "... then shown only once the lander has unloaded it; its arm with it (the session poses it)."

`src/game/baseView.ts`:
- Import `import { buildArm, type ArmModel } from './armModel';`.
- Field `private readonly arms = new Map<number, ArmModel>();`.
- `armOf(id: number): ArmModel | undefined { return this.arms.get(id); }`, next to `modelOf`.
- `sync`: in the loop freeing models whose id is gone, also free the arm:
  ```ts
    for (const [id, a] of this.arms) {
      if (ids.has(id)) continue;
      this.detach(a.root);
      disposeGeometry(a.root);
      this.arms.delete(id);
    }
  ```
  In the loop adding new machines, after `this.shown.set(m.id, …)`:
  ```ts
      // A water extractor's arm (machine arms design, 2), from the shared materials the builder's arm compiled.
      if (m.kind === 'extractor') {
        const arm = buildArm(this.mats);
        this.add(arm.root, MODULE_KEY);
        this.arms.set(m.id, arm);
      }
  ```
- `dispose`: free every arm the same way and clear the map.
- Class doc: add "each extractor's arm (posed by the session);".

`src/game/session.ts`:
- Imports: `import { BUILDER_ARM, BaseArms } from './arms';`, `import { poseArm } from './armModel';`,
  `import type { ArmPose } from './machineArm';`. Replace `import { takeIce } from './baseCost';` with
  `import { feedIce } from './baseCost';`.
- Fields:
  ```ts
  /** The machines' arms on this visit (machine arms design, 2). */
  private arms: BaseArms | null = null;
  /** Scratch for posing an arm's model. */
  private readonly armPose: ArmPose = { yaw: 0, upper: 0, fore: 0, wrist: 0, grip: 0 };
  ```
- The feed:
  ```ts
  /** The extractor's feed: the ice its arms brought first, then the water in the hold's next ice-bearing item. */
  private readonly feed = (): number => feedIce(this.base.iceIn.put, this.lander.hold, this.planet?.meta.geology.commodities ?? []);
  ```
- In the visit's opening, after `if (r && r.pad === this.pad && r.drops) s.restoreDrops(r.drops);`:
  `this.arms = new BaseArms(p.meta.geology.commodities);`. Where the visit closes (beside
  `this.builderView = null;`): `this.arms = null;`.
- `builderSources`: change the doc to "Where the builder takes blocks from, in order: what its arm brought (machine arms
  design, 2), then (base part 1b, 3) the backpack (you beside it), the mule, the hold." and start the list with it:
  `const out: Cargo[] = [u.input.put], bag = …`.
- `frame`: after `this.stepBuilder(dt);` add `this.stepArms(dt);`. After `this.drawMule();` (the one in `frame`) add
  `this.drawArms();`. In the visit's opening, after the `this.drawMule();` that follows `warmShaders`, add
  `this.drawArms();`.
- Add next to `stepBuilder`:
  ```ts
  /** The machines' arms (machine arms design, 2): each takes what its machine needs from the drops within its reach. */
  private stepArms(dt: number): void {
    const drops = this.scene.dig?.drops;
    if (drops && this.arms) this.arms.step(dt, this.base, drops);
  }
  ```
  and next to `drawMule`:
  ```ts
  /** Poses each arm's model where its arm is. Allocates nothing. */
  private drawArms(): void {
    const a = this.arms;
    if (!a) return;
    for (let i = 0; i < a.list.length; i++) {
      const arm = a.list[i], m = arm.key === BUILDER_ARM ? this.builderView?.arm : this.baseView?.armOf(arm.key);
      if (m) poseArm(m, arm, this.armPose);
    }
  }
  ```
- Debug hook, after `debugBuilder`:
  ```ts
  /** Browser checks: each machine arm's phase, target and claw, and what the machines hold from their arms. */
  debugArms(): { arms: { key: number; kind: string; phase: string; target: number | null; claw: Vec3; foot: Vec3 }[]; builderInput: number; iceIn: number } {
    const list = this.arms?.list ?? [];
    return {
      arms: list.map((a) => ({ key: a.key, kind: a.kind, phase: a.phase, target: a.target?.id ?? null, claw: { ...a.claw }, foot: { ...a.site.foot } })),
      builderInput: this.base.builder?.input.count() ?? 0,
      iceIn: this.base.iceIn.count(),
    };
  }
  ```

`src/main.ts`: add `debugArms: () => session.debugArms(),` after `debugBuilder`.

- [ ] **Step 4: Run the focused tests, then the whole suite once, and build**

Run: `npx vitest run tests/game/armModel.test.ts tests/game/builderView.test.ts tests/game/baseView.test.ts && npx tsc --noEmit -p .`
Expected: PASS.

Run: `npx vitest run`
Expected: PASS. This is the one full run the user asked for, after all code tasks. A failure here is a bug to fix in
the task it belongs to (most likely a test that lists a builder's or base's JSON keys, or counts the builder view's
scene objects).

Run: `npm run build`
Expected: PASS.

- [ ] **Step 5: Look at it**

`npm run dev`, in Chrome with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`.
- Queue two bricks at the builder with no regolith in the backpack, the mule or the hold. Set down four regolith and
  a basalt within 5 m of its arm (through the loading port's Set down strip, or by digging).
- The arm reaches for the nearest regolith, grips it, swings up and round and lowers it into the hopper (about 2.5 s).
  It takes four in all, the job starts after the second, and the basalt stays. Then it folds over its post.
- Pick up a drop it is reaching for with F: it goes back empty.
- Place the extractor and set ice down by it: its arm fills the hopper (`game.debugArms().iceIn` up to 4).
- Fix anything that does not match the storyboard before committing.

- [ ] **Step 6: Commit**

```bash
git add src/game/armModel.ts src/game/builderView.ts src/game/baseView.ts src/game/session.ts src/main.ts tests/game/armModel.test.ts tests/game/builderView.test.ts tests/game/baseView.test.ts
git commit -m "feat(game): the builder unit and the water extractors have a drawn arm on a post that takes what they need from the ground"
```

---

### Task 5: README, real-GPU check on five worlds, screenshots page (done by the controller)

Spec 2's real-GPU check, the README, and the screenshots page in `reviews/`.

- README:
  - In "The loading port" bullet, change "machine arms, storage units, conveyor belts and ordering from the capsule
    come next." to "machine arms came next (below); storage units, conveyor belts and ordering from the capsule
    follow."
  - Under "### The base", after the "The builder unit." bullet's table, add:
  ```md
  - **Machine arms.** The builder unit and each water extractor have a jointed arm on a post beside them. It takes
    block and ore drops lying within 5 m that its machine needs now, one at a time: it reaches, grips, swings round
    and lowers the drop into the hopper, about 2.5 s a drop, and rests folded over its post when there is nothing to
    take. The builder's arm brings the blocks its queued jobs lack (next job first, never more); the extractor's
    brings ice blocks and water ore while its hopper has room for 4. Two arms never go for the same drop, and picking
    one up with F first sends the arm back empty. The machines still take from your backpack, the mule and the hold
    as before. It is stage 2 of [docs/design/logistics.md](docs/design/logistics.md).
  ```
  - Commit `docs: README on the machine arms` (stage `README.md` by name).
- Real-GPU check in Chrome with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`, `npm run dev`, on one planet
  of each of the five types. Each needs pictures of:
  - the builder's arm folded at rest;
  - mid-reach, gripping, mid-swing with the block in the claw, and lowering it over the hopper (`game.debugArms()`
    phases `reach`, `grip`, `swing`);
  - the extractor's arm doing the same with ice (`debugGive(5, n)` for ice blocks, set down by it), with `iceIn`
    rising to 4;
  - an arm sent back by F on its drop;
  - a save mid-swing and a reload, with the builder's input up by one and no drop left where it was.

  Frames hold 60 with vsync on, no frame is over 50 ms on an arm's first move or when an extractor is placed (nothing
  compiles: the arm's materials are the builder's), and two arms with the same drop in reach send only one.
- A screenshots page for the user: a local HTML file in the project's git-ignored `reviews/` folder (e.g.
  `reviews/machine-arms-review.html`, never the Desktop). It follows the storyboard's four frames (the arm and its
  reach, only what jobs need, lift–swing–lower into the hopper, the extractor's arm) on each world, plus the F
  send-back and the folded rest.

---

## Spec coverage

| Spec | Task |
|---|---|
| 2 Which machines: the builder and the water extractor; not the solar array, the generator or the loading port | 3 (`BaseArms` makes arms for builder and extractors only), 4 (models) |
| 2 The arm: base, upper arm, forearm, claw on a short post, built at load from existing materials | 4 (rulings 9, 10; shader rule) |
| 2 Reach 5 m from the post along the ground | 1 (tuning), 2 (`choose`, ruling 11) |
| 2 What it takes: the builder's queued jobs' materials, next job first, no more than needed | 3 (`wanted`, ruling 2) |
| 2 What it takes: the extractor's ice-bearing blocks and ore while its hopper has room | 3 (`wantIce`, `iceIn`, ruling 4) |
| 2 Item drops never taken | 1–2 (arms only see `Drops`, which hold blocks and ore; item drops are `GroundItems`) |
| 2 Order: arm's drops first, present supplies unchanged | 3 (input first in `step` test), 4 (`builderSources`, `feedIce`) |
| 2 Motion: one at a time, nearest needed, 1 + 0.3 + 1.2 s, the drop rides and joins the input on release | 2 (ruling 8) |
| 2 Claims; F or the ground changing sends it back empty | 1, 2 (rulings 5, 6) |
| 2 Idle: folded over its post | 2 (rest pose, ruling 9) |
| 2 Saving: a drop in the claw saved as input; the pose not saved | 1 (`saved` skips held), 2–3 (`ArmInput.toJSON`, ruling 7) |
| Tests: builder takes needed drops within 5 m, ignores unneeded or far, no more than the queue needs, about 2.5 s | 2, 3 |
| Tests: extractor takes ice-bearing drops within 5 m while its hopper has room | 3 |
| Tests: two arms never take the same drop; picking up a claimed drop sends the arm back empty | 1, 2, 3 |
| Tests: present supplies still work | 3 (input first, then the others), 4 (full run: the builder's existing source tests) |
| Real-GPU check on every world: both arms' cycles, 60 fps | 5 |
