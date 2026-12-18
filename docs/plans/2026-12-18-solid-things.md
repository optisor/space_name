# Solid things, belts that carry, the lift screen at the top stop: implementation plan

**Goal:** The lander, the mule, the machine arms and the lift towers stop you, the mule and the shoulder camera in
their real shape. An arm or the mule pushes you aside, but never crushes you. Belts carry you, the mule and what you
drop on them. Each lift's screen sits at eye height beside its top stop's call button.

**Architecture:**
- **Still shapes.** `BaseShape` gains two kinds: `'lander'` and the towers (`'tower'`, `'bigtower'`). Each is solid by
  parts: round sections and capsules for the lander, boxes for a tower. A small pure module, `capsule.ts`, holds the
  segment distance both of these use. `Base.refresh` adds the lander (once its pad is known) and one tower per lift.
- **Moving shapes.** A new pure module, `movingShapes.ts`, holds each arm as three capsules (upper arm, forearm, claw)
  and the mule as a box with an open bed. Both are rewritten in place each frame. The session splits its solidity:
  - `stillSolid` (today's `solid`): the world and the still pieces. The mule moves against it, and pushes are checked
    against it.
  - `solid`: `stillSolid` plus the moving shapes. The player, unstick and the shoulder camera use it.
- **Pushing.**
  - **Arms.** `MachineArm.ahead` tells where an arm's claw will be after dt, without moving it. A guard passed to
    `BaseArms.step` turns that into capsules. The guard makes the arm wait when those capsules would meet the mule, or
    would push you where you can't go. A push with room is made through `Player.shove`.
  - **The mule.** It gets `blockers`, checked in its `place()`. Arms block it, and so do you when you can't be nudged.
    After it moves, the session nudges you clear, or carries you while you stand on its bed.
- **Belts.** `BeltNet` finds the metre under a point (`carryAt`, a cell map built in `rebuild`) and gives its motion:
  - the player adds it through `MoveEnv.carry`;
  - the mule through `Mule.carry`;
  - ground items through `GroundItems.slide`;
  - resting drops board free metres (`boardResting`).
- **The lift screen.** `liftScreenMount` in `screenMounts.ts` puts the screen beside the top stop's opening. `Base`
  keeps each lift's top-stop opening, not saved. The session sets it where it places the call buttons; the view moves
  the tower's screen group there.

**Tech Stack:** TypeScript, Three.js 0.171, Vite, Vitest.

**Spec:** [docs/design/solid-things.md](../design/solid-things.md)

## Global Constraints

- Behaviour numbers go in `src/data/tuning.ts`, each with a comment like its neighbours:
  - `lift.tower.beam: 0.06`, `lift.tower.legOut: 0.1`, `lift.tower.head: 0.3`, `lift.tower.headDepth: 0.4`;
  - `lift.screenHeight: 1.55`;
  - `base.arm.solid: { upper: 0.12, fore: 0.1, claw: 0.2, clawDrop: 0.3 }`;
  - `gear.muleShape: { body: 0.65, rim: 0.94, bedZ: 0.2, bedL: 1.5, bedW: 1.3, wall: 0.2, ride: 0.05 }`;
  - `gear.muleNudge: 1`;
  - `belts.ride: 0.1`.
  The lander's parts are model shapes: they live in `baseShape.ts` beside the other collision shapes, matching
  `buildLander`.
- **The solidity query is hot** (the player, the mule, the shoulder camera):
  - new shapes allocate nothing per call and keep the bounding-box early-out;
  - moving shapes are written in place each frame (typed arrays grown only when there are more arms), like
    `BaseShape.setCage`;
  - no `for…of` over tuples or destructuring in the point tests.
- Pure modules don't import Three.js: `baseShape.ts`, `capsule.ts`, `movingShapes.ts`, `machineArm.ts`, `belts.ts`,
  `groundItems.ts`, `player.ts`, `mule.ts`, `screenMounts.ts`, `lift.ts`, `base.ts`.
- **Saves.** Nothing in the save format changes. A drop that boards a belt is an ordinary rider, which already saves;
  a tool on a belt is an ordinary ground item. Old saves must load: `tests/game/save.test.ts` passes unchanged.
- Every existing test passes unchanged, except where a task names a changed expectation.
- Tests: while working, run only the focused test files a task names, and `npx tsc --noEmit`. The full suite runs once,
  in the last task.
- Stage files by name; never `git add -A` or `git add .`. No AI attribution anywhere: no Co-Authored-By, no "Generated
  with", no tool-named folders. Commit on `main`.

## File map

| File | Change |
|---|---|
| Create `src/game/capsule.ts` | Distance from a point to a capsule's axis; whether a point is in a capsule |
| Create `src/game/movingShapes.ts` | Arm capsules and the mule's box, written in place; point tests; pushes |
| `src/game/baseShape.ts` | `'lander'`, `'tower'`, `'bigtower'` kinds and their parts; towers don't `cover` |
| `src/game/base.ts` | `refresh` adds the lander and the towers; each lift's top-stop opening |
| `src/game/machineArm.ts` | `ArmPoint`, `clawAt`, `ahead`, `solveAt` |
| `src/game/arms.ts` | `BaseArms.step` takes a guard; resting drops board belts |
| `src/game/player.ts` | `MoveEnv.carry`, `room`, `shove` |
| `src/game/mule.ts` | `blockers`, `carry` |
| `src/game/belts.ts` | Cell map, `carryAt`, `boardResting` |
| `src/game/groundItems.ts` | `slide` |
| `src/game/lift.ts` | `StopOpening` |
| `src/game/screenMounts.ts` | `liftScreenMount`; lifts' frames read the opening |
| `src/game/moduleModels.ts` | The tower's screen in a `screenMount` group; `placeTowerScreen` |
| `src/game/baseView.ts` | `CallButton` is `StopOpening`; `setLiftButtons` places the screen |
| `src/game/session.ts` | Solidities, arm guard, mule blockers, nudges, riding, belt carry, openings |
| `src/data/tuning.ts` | The keys above |
| `README.md` | Solid things, belts that carry, the lift screen |
| Tests under `tests/game/` | `baseShape`, `capsule`, `movingShapes`, `machineArm`, `arms`, `player`, `mule`, `belts`, `groundItems`, `screenMounts`, `moduleModels` |

---

### Task 1: The lander and the lift towers are solid

**Files:**
- Create: `src/game/capsule.ts`, `tests/game/capsule.test.ts`
- Modify: `src/data/tuning.ts`, `src/game/baseShape.ts`, `src/game/base.ts` (`refresh`)
- Test: `tests/game/baseShape.test.ts`, `tests/game/base.test.ts`

**Interfaces:**
- Produces (used by Tasks 2 to 4):

```ts
// src/game/capsule.ts (pure)
/** Floats per capsule in a flat array: its ends a (x, y, z) and b (x, y, z), then its radius. */
export const CAP = 7;
/** Squared distance from (x, y, z) to the axis of capsule `i` (its first float) in `c`. Allocates nothing. */
export function segDist2(c: Float64Array, i: number, x: number, y: number, z: number): number;
/** Whether (x, y, z) is inside capsule `i` of `c`. */
export function inCapsule(c: Float64Array, i: number, x: number, y: number, z: number): boolean;
// src/game/baseShape.ts
export type ShapeKind = ModuleKind | 'hatch' | 'builder' | 'port' | 'post' | 'belt' | 'pole' | 'lander' | 'tower' | 'bigtower';
```

- [ ] **Step 1: Write the failing tests**

`tests/game/capsule.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { CAP, inCapsule, segDist2 } from '../../src/game/capsule';

describe('capsules', () => {
  it('measures to the nearest point of the axis, ends included', () => {
    const c = new Float64Array([0, 0, 0, 2, 0, 0, 0.5]);
    expect(CAP).toBe(7);
    expect(segDist2(c, 0, 1, 1, 0)).toBeCloseTo(1, 9);
    expect(segDist2(c, 0, 3, 0, 0)).toBeCloseTo(1, 9);
    expect(segDist2(c, 0, -1, 0, 1)).toBeCloseTo(2, 9);
    expect(inCapsule(c, 0, 1, 0.49, 0)).toBe(true);
    expect(inCapsule(c, 0, 1, 0.51, 0)).toBe(false);
  });

  it('treats a capsule with both ends at one point as a ball, and reads the capsule at its offset', () => {
    const c = new Float64Array([9, 9, 9, 9, 9, 9, 0.1, 1, 1, 1, 1, 1, 1, 0.3]);
    expect(inCapsule(c, CAP, 1, 1.29, 1)).toBe(true);
    expect(inCapsule(c, CAP, 1, 1.31, 1)).toBe(false);
    expect(inCapsule(c, 0, 1, 1.29, 1)).toBe(false);
  });
});
```

Add to `tests/game/baseShape.test.ts`:

```ts
describe('the lander and the lift towers (solid things)', () => {
  const c = Math.SQRT1_2;

  it('makes the lander solid in its real shape: body, legs and pads, open between the legs', () => {
    expect(extent('lander')).toEqual({ hx: 2.4, hz: 2.4, height: 4.2 });
    expect(solidIn('lander', 0, 1.8, 0)).toBe(true);              // the descent stage
    expect(solidIn('lander', 0, 3, 1.2)).toBe(true);              // the cabin
    expect(solidIn('lander', 0, 0.5, 0)).toBe(false);             // under the nozzle
    expect(solidIn('lander', 1.2, 1, 0)).toBe(false);             // under the stage, between the legs
    expect(solidIn('lander', 2 * c, 0.05, 2 * c)).toBe(true);     // a foot pad
    expect(solidIn('lander', 1.65 * c, 1, 1.65 * c)).toBe(true);  // a leg half way down
    expect(solidIn('lander', 0, 1, 2)).toBe(false);               // the hatch side, between two legs
    expect(solidIn('lander', 0, 4.4, 0)).toBe(false);             // the mast is not solid
  });

  it('stops a walker at a lander leg from every side outside it, and lets one stand on a pad', () => {
    const s = new BaseShape([at('lander', 0, 0, 0)]).over(FLAT), fx = 2 * c, fz = 2 * c;
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8, sx = fx + 3 * Math.cos(a), sz = fz + 3 * Math.sin(a);
      if (Math.hypot(sx, sz) < 3.2) continue; // starts under the lander's body
      const pl = new Player(sx, 0, sz);
      walk(pl, s, Math.atan2(Math.cos(a), Math.sin(a)), 3);
      expect(Math.hypot(pl.x - fx, pl.z - fz)).toBeGreaterThan(0.25);
    }
    // On a pad's outer half, clear of its leg (which leans in toward the body), the feet rest on the pad's top.
    const pl = new Player(fx + 0.47 * c, 0.2, fz + 0.47 * c);
    const still: MoveInput = { forward: 0, strafe: 0, run: false, jump: false, yaw: 0 };
    for (let i = 0; i < 30; i++) pl.step(1 / 60, still, { gravity: 1.6, wind: { x: 0, z: 0 }, roofed: true }, s);
    expect(pl.y).toBeCloseTo(0.1, 1);
  });

  it("makes a lift's tower solid: its legs, its rings and braced sides, its head; the cage's sides stay open", () => {
    expect(extent('tower')).toEqual({ hx: 0.6, hz: 0.6, height: 5.3 });
    expect(extent('bigtower')).toEqual({ hx: 1.1, hz: 1.1, height: 5.3 });
    expect(solidIn('tower', 0.46, 1, 0.46)).toBe(true);   // a leg, in the footprint's corner
    expect(solidIn('tower', 0.55, 1, 0.55)).toBe(true);   // the same leg, grown out past the footprint
    expect(solidIn('tower', 0.38, 1, 0.38)).toBe(false);  // inside the cage
    expect(solidIn('tower', 0, 1, 0.46)).toBe(false);     // the open side under the ring
    expect(solidIn('tower', 0, 2.48, 0.47)).toBe(true);   // the lower ring
    expect(solidIn('tower', 0, 3.5, -0.47)).toBe(true);   // a braced side
    expect(solidIn('tower', 0, 3.5, 0)).toBe(false);      // the middle, where the cable runs
    expect(solidIn('tower', 0.3, 5.2, 0)).toBe(true);     // the head frame
    expect(solidIn('bigtower', 0.96, 1, -0.96)).toBe(true);
    expect(solidIn('bigtower', 0, 1, 0.96)).toBe(false);
  });

  it('leaves a parked cage at the top stop as roomy as before', () => {
    const shape = new BaseShape([at('tower', 0.5, 0, 0.5)], [{ id: 1, x: 0, z: 0, y0: -10, top: 1, y: 0 }]);
    const pl = new Player(0.5, 0, 0.5);
    walk(pl, shape.over(FLAT), Math.PI, 2); // out through the +z side
    expect(pl.z).toBeGreaterThan(1.5);
  });
});
```

Add to `tests/game/base.test.ts`, beside the shape tests:

```ts
it("adds the lander once its pad is known, and each lift's tower over its top stop", () => {
  const b = new Base();
  expect(b.shape().solid(0, 1.8, 0)).toBe(false);
  b.setLander({ x: 0, y: 0, z: 0 });
  expect(b.shape().solid(0, 1.8, 0)).toBe(true);
  expect(b.shape().covers(0, 0, 0)).toBe(true);
  b.addLift({ x: 10, z: 10, y0: -10, y1: 0, fromKit: true });
  expect(b.shape().solid(10.04, 3, 10.04)).toBe(true);   // a tower leg over the top stop
  expect(b.shape().solid(10.5, 1, 10.04)).toBe(false);   // an open side under the ring
  expect(b.shape().covers(10.5, 10.5, 0)).toBe(false);   // towers don't cover ground: the mule can plan into a big lift
});
```

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/game/capsule.test.ts tests/game/baseShape.test.ts tests/game/base.test.ts`
Expected: FAIL. `capsule.ts` does not exist, and `'lander'` and `'tower'` are not shape kinds.

- [ ] **Step 3: Write `src/game/capsule.ts`**

```ts
/** Floats per capsule in a flat array: its ends a (x, y, z) and b (x, y, z), then its radius. */
export const CAP = 7;

/** Squared distance from (x, y, z) to the axis of capsule `i` (its first float) in `c`. Allocates nothing. */
export function segDist2(c: Float64Array, i: number, x: number, y: number, z: number): number {
  const ax = c[i], ay = c[i + 1], az = c[i + 2], dx = c[i + 3] - ax, dy = c[i + 4] - ay, dz = c[i + 5] - az;
  const l2 = dx * dx + dy * dy + dz * dz;
  let t = l2 > 0 ? ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const px = ax + dx * t - x, py = ay + dy * t - y, pz = az + dz * t - z;
  return px * px + py * py + pz * pz;
}

/** Whether (x, y, z) is inside capsule `i` of `c`. */
export function inCapsule(c: Float64Array, i: number, x: number, y: number, z: number): boolean {
  const r = c[i + 6];
  return segDist2(c, i, x, y, z) <= r * r;
}
```

- [ ] **Step 4: Tuning**

In `T.lift.tower` add:

```ts
      beam: 0.06,      // m, the rings' beams: the lower ring's solid band starts this far under `clear`
      legOut: 0.1,     // m a leg is solid past the footprint (outward only, so the cage's inside is as before)
      head: 0.3,       // m the head frame stands over the top ring (solid)
      headDepth: 0.4,  // m across z of the solid head frame, centred
```

- [ ] **Step 5: The shapes in `baseShape.ts`**

```ts
import { CAP, inCapsule } from './capsule';

export type ShapeKind = ModuleKind | 'hatch' | 'builder' | 'port' | 'post' | 'belt' | 'pole' | 'lander' | 'tower' | 'bigtower';

const TW = T.lift.tower;
// In EXTENTS:
  lander: { hx: 2.4, hz: 2.4, height: 4.2 },
  tower: { hx: 0.5 + TW.legOut, hz: 0.5 + TW.legOut, height: TW.height + TW.head },
  bigtower: { hx: 1 + TW.legOut, hz: 1 + TW.legOut, height: TW.height + TW.head },

/** A part thinner than this is solid this thick, so the body's ring of samples can't slip past it (solid things). */
const THIN = 0.2;
/** Octagons as circles through their flats. */
const OCT = Math.cos(Math.PI / 8);
/**
 * The lander's body (buildLander) as round sections, 4 floats each: bottom, top, radius at the bottom and at the top.
 * The nozzle, the descent stage, the cabin and the cone; the mast is not solid.
 */
const LANDER_BODY = new Float64Array([
  0.7, 1.2, 0.6 * OCT, 0.35 * OCT,
  1.2, 2.3, 1.5 * OCT, 1.5 * OCT,
  2.3, 3.6, 1.4 * OCT, 1.15 * OCT,
  3.6, 4.2, 1.15 * OCT, 0,
]);
/** Its four legs and their braces as capsules (THIN thick), and its foot pads' middles (x, z); a pad is PAD_R round and PAD_H tall. */
const LANDER_LEGS = new Float64Array(8 * CAP);
const LANDER_PADS = new Float64Array(8);
const PAD_R = 0.38, PAD_H = 0.1;
for (let i = 0; i < 4; i++) {
  const a = Math.PI / 4 + (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
  const tx = c * 1.3, tz = s * 1.3, fx = c * 2, fz = s * 2, k = 0.35;
  LANDER_LEGS.set([tx, 1.9, tz, fx, 0.12, fz, THIN / 2], 2 * i * CAP);
  LANDER_LEGS.set([c * 1.45, 1.25, s * 1.45, fx + (tx - fx) * k, 0.12 + (1.9 - 0.12) * k, fz + (tz - fz) * k, THIN / 2], (2 * i + 1) * CAP);
  LANDER_PADS[2 * i] = fx;
  LANDER_PADS[2 * i + 1] = fz;
}

/** Whether a point in the lander's frame (h over its pad point) is solid. Allocates nothing. */
function landerSolid(lx: number, h: number, lz: number): boolean {
  const rr = lx * lx + lz * lz;
  for (let i = 0; i < LANDER_BODY.length; i += 4) {
    const y0 = LANDER_BODY[i], y1 = LANDER_BODY[i + 1];
    if (h < y0 || h > y1) continue;
    const r = LANDER_BODY[i + 2] + ((LANDER_BODY[i + 3] - LANDER_BODY[i + 2]) * (h - y0)) / (y1 - y0);
    if (rr <= r * r) return true;
  }
  if (h <= PAD_H) {
    for (let i = 0; i < 8; i += 2) {
      const dx = lx - LANDER_PADS[i], dz = lz - LANDER_PADS[i + 1];
      if (dx * dx + dz * dz <= PAD_R * PAD_R) return true;
    }
  }
  for (let i = 0; i < LANDER_LEGS.length; i += CAP) if (inCapsule(LANDER_LEGS, i, lx, h, lz)) return true;
  return false;
}

/**
 * Whether a point in a lift tower's frame (h over the top stop's floor, from the footprint's middle) is solid: the four
 * legs (the cage's post squares, grown outward by legOut), from the lower ring up each side's band (its beams and the
 * braces between them), and the head frame over the top. Below the lower ring the sides are open.
 */
function towerSolid(size: number, lx: number, h: number, lz: number): boolean {
  const half = size / 2, p = T.lift.post, ax = Math.abs(lx), az = Math.abs(lz);
  if (ax >= half - p && az >= half - p) return h <= TW.height;
  if (ax > half || az > half) return false;
  if (h > TW.height) return az <= TW.headDepth / 2;
  return h >= TW.clear - TW.beam && (ax >= half - p || az >= half - p);
}
```

In `solidIn`, after the extent check:

```ts
  if (kind === 'lander') return landerSolid(lx, h, lz);
  if (kind === 'tower' || kind === 'bigtower') return towerSolid(kind === 'tower' ? 1 : 2, lx, h, lz);
```

In `covers`, skip the towers: `if (p.m.kind === 'tower' || p.m.kind === 'bigtower') continue;`. Update its comment: the towers don't cover ground, so the mule can still plan into a big lift.

- [ ] **Step 6: `Base.refresh` adds them**

After the port's shapes:

```ts
    // The lander (solid things): its body, legs and pads, once its pad point is known.
    const ld = this.landerAt;
    if (ld) shapes.push({ kind: 'lander', x: ld.x, y: ld.y, z: ld.z, yaw: 0 });
    // Each lift's power tower over its top stop.
    for (const l of this.lifts) shapes.push({ kind: l.size === 2 ? 'bigtower' : 'tower', x: l.x + l.size / 2, y: l.y1, z: l.z + l.size / 2, yaw: 0 });
```

`setLander` already bumps `revision`. The session already calls it each visit.

- [ ] **Step 7: Run the tests and the type check**

Run: `npx vitest run tests/game/capsule.test.ts tests/game/baseShape.test.ts tests/game/base.test.ts tests/game/arms.test.ts tests/game/muleGround.test.ts && npx tsc --noEmit`
Expected: PASS. If a walker test fails because a body sample slips past a leg, check that `THIN` is the leg's diameter
and not its radius before changing the test.

- [ ] **Step 8: Commit**

```bash
git add src/game/capsule.ts src/game/baseShape.ts src/game/base.ts src/data/tuning.ts tests/game/capsule.test.ts tests/game/baseShape.test.ts tests/game/base.test.ts
git commit -m "feat(base): the lander and the lift towers are solid in their real shape"
```

---

### Task 2: Moving shapes: the arms and the mule are solid, and the mule doesn't meet itself

**Files:**
- Create: `src/game/movingShapes.ts`, `tests/game/movingShapes.test.ts`
- Modify: `src/data/tuning.ts`, `src/game/machineArm.ts`, `src/game/session.ts`
- Test: `tests/game/machineArm.test.ts`, `tests/game/mule.test.ts`

**Interfaces:**
- Consumes: `CAP`, `inCapsule` (Task 1).
- Produces (used by Tasks 3 to 5):

```ts
// src/game/machineArm.ts
/** A claw point and the move's turn, radius, height over the foot and grip at some time. */
export interface ArmPoint { x: number; y: number; z: number; yaw: number; r: number; h: number; grip: number }
class MachineArm {
  /** Where the claw is `t` s into the move under way (held at its end), into `out`; changes nothing. */
  clawAt(t: number, out: ArmPoint): ArmPoint;
  /** Where the claw will be after dt more of this move, into `out`; changes nothing. */
  ahead(dt: number, out: ArmPoint): ArmPoint;
}
/** The joints that put the wrist of an arm on `foot` on claw point (cx, cy, cz) turned `yaw`; writes `out`. */
export function solveAt(foot: Vec3, cx: number, cy: number, cz: number, yaw: number, grip: number, out: ArmPose): ArmPose;
// src/game/movingShapes.ts (pure)
export const ARM_CAPS = 3;
/** Writes an arm's capsules (upper arm, forearm, claw) for its foot, turn and claw point into `out` from float `at`. */
export function armCapsules(foot: Vec3, yaw: number, cx: number, cy: number, cz: number, pose: ArmPose, out: Float64Array, at: number): void;
/** Whether a point in the mule's frame (h over its height, forward −z) is in its tracks, chassis or bed walls. */
export function muleIn(lx: number, h: number, lz: number): boolean;
export class MovingShapes {
  setArms(list: readonly MachineArm[]): void;
  setMule(x: number, y: number, z: number, heading: number): void;
  clearMule(): void;
  solid(x: number, y: number, z: number): boolean;
  /** The arms' capsules now, and how many. */
  readonly caps: Float64Array; readonly capCount: number;
}
/** A solidity with the moving shapes added: 1 where one is solid, else `s`'s value. */
export function withMoving(s: Solidity, m: MovingShapes): Solidity;
```

- [ ] **Step 1: Write the failing tests**

Add to `tests/game/machineArm.test.ts`:

```ts
it('tells where its claw will be dt ahead without moving it, and gets there', () => {
  const drops = world(flat, [REGOLITH, 3, 0]), arm = new MachineArm(7, 'extractor', SITE), input = new ArmInput();
  for (let s = 0; s < 0.5; s += DT) arm.step(DT, drops, regolith, input);
  const p = { x: 0, y: 0, z: 0, yaw: 0, r: 0, h: 0, grip: 0 }, before = { ...arm.claw };
  arm.ahead(DT, p);
  expect(arm.claw).toEqual(before);
  arm.step(DT, drops, regolith, input);
  expect(arm.claw.x).toBeCloseTo(p.x, 9);
  expect(arm.claw.y).toBeCloseTo(p.y, 9);
  expect(arm.claw.z).toBeCloseTo(p.z, 9);
});

it('solves the same joints from a claw point as from the arm', () => {
  const arm = new MachineArm(7, 'extractor', SITE), a: ArmPose = { yaw: 0, upper: 0, fore: 0, wrist: 0, grip: 0 }, b = { ...a };
  solveArm(arm, a);
  solveAt(SITE.foot, arm.claw.x, arm.claw.y, arm.claw.z, arm.yaw, arm.grip, b);
  expect(b).toEqual(a);
});
```

`tests/game/movingShapes.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { ArmInput, MachineArm, type ArmPose, type ArmSite } from '../../src/game/machineArm';
import { ARM_CAPS, MovingShapes, armCapsules, muleIn, withMoving } from '../../src/game/movingShapes';
import type { Solidity } from '../../src/game/player';

const A = T.base.arm, MS = T.gear.muleShape;
const SITE: ArmSite = { foot: { x: 0, y: 0, z: 0 }, into: { x: -1.5, y: 1.8, z: 0 }, restYaw: Math.PI / 2, clear: 2.1 };
const pose = (): ArmPose => ({ yaw: 0, upper: 0, fore: 0, wrist: 0, grip: 0 });
const FLOOR: Solidity = (_x, y) => (y < 0 ? 1 : -1);

describe('arm capsules', () => {
  it('runs from the shoulder to the elbow, the elbow to the wrist, and the claw down from the wrist', () => {
    const c = new Float64Array(ARM_CAPS * 7);
    // Claw 3 m out along +x (yaw π/2), 1.2 m up: level with the shoulder.
    armCapsules(SITE.foot, Math.PI / 2, 3, A.shoulder, 0, pose(), c, 0);
    expect([c[0], c[1], c[2]]).toEqual([0, A.shoulder, 0]);
    expect(c[6]).toBe(A.solid.upper);
    expect(c[7 + 3]).toBeCloseTo(3, 9);           // the forearm ends at the wrist
    expect(c[14 + 4]).toBeCloseTo(A.shoulder - A.solid.clawDrop, 9);
    expect(Math.hypot(c[3] - c[0], c[4] - c[1], c[5] - c[2])).toBeCloseTo(A.link, 9);
    expect(c[4]).toBeGreaterThan(A.shoulder);     // elbow up
  });

  it("is solid along an arm's beams wherever the arm is now, open beside them, and reuses its arrays", () => {
    const m = new MovingShapes(), arm = new MachineArm(7, 'extractor', SITE);
    m.setArms([arm]);
    const caps = m.caps;
    const mx = (m.caps[7] + m.caps[10]) / 2, my = (m.caps[8] + m.caps[11]) / 2, mz = (m.caps[9] + m.caps[12]) / 2;
    expect(m.solid(mx, my, mz)).toBe(true);
    expect(m.solid(mx, my + 0.5, mz)).toBe(false);
    m.setArms([arm]);
    expect(m.caps).toBe(caps);
  });
});

describe("the mule's shape", () => {
  it('is solid up to its bed floor over the footprint, and at its bed walls above that; the bed is open', () => {
    expect(muleIn(0, 0.3, 0)).toBe(true);
    expect(muleIn(0.69, 0.6, -0.99)).toBe(true);
    expect(muleIn(0, MS.body + 0.1, MS.bedZ)).toBe(false);           // inside the bed
    expect(muleIn(MS.bedW / 2 - 0.05, MS.body + 0.1, MS.bedZ)).toBe(true); // a side wall
    expect(muleIn(0, MS.rim + 0.01, MS.bedZ + MS.bedL / 2 - 0.05)).toBe(false);
    expect(muleIn(0.75, 0.3, 0)).toBe(false);
  });

  it('turns with its heading and is gone once cleared', () => {
    const m = new MovingShapes();
    m.setMule(10, 0, 0, Math.PI / 2); // facing −x: its 2 m length along x
    expect(m.solid(10.9, 0.3, 0)).toBe(true);
    expect(m.solid(10, 0.3, 0.9)).toBe(false);
    m.clearMule();
    expect(m.solid(10.9, 0.3, 0)).toBe(false);
  });

  it("adds the moving shapes over a world's solidity", () => {
    const m = new MovingShapes();
    m.setMule(0, 0, 0, 0);
    expect(withMoving(FLOOR, m)(0, 0.3, 0)).toBe(1);
    expect(withMoving(FLOOR, m)(5, 0.3, 0)).toBe(-1);
  });
});
```

Add to `tests/game/mule.test.ts` (importing `MovingShapes` and `withMoving` from `../../src/game/movingShapes`):

```ts
it("follows as before while its own shape is in the walker's solidity but not in its own", () => {
  const m = new Mule(0, 0, 0), shapes = new MovingShapes();
  run(m, floor, 10, far, (mm) => shapes.setMule(mm.x, mm.y, mm.z, mm.heading));
  expect(flat(m, far)).toBeLessThan(G.muleFollow + 0.5);
  expect(withMoving(floor, shapes)(m.x, m.y + 0.3, m.z)).toBe(1);
});
```

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/game/machineArm.test.ts tests/game/movingShapes.test.ts tests/game/mule.test.ts`
Expected: FAIL. `ahead`, `solveAt` and `movingShapes.ts` don't exist.

- [ ] **Step 3: Tuning**

```ts
    // in base.arm:
      solid: { upper: 0.12, fore: 0.1, claw: 0.2, clawDrop: 0.3 }, // m, solid things: the beams' radii as capsules (at least 0.1, so 0.2 thick), the claw's, and how far under the wrist it reaches
    // in gear:
    muleShape: { body: 0.65, rim: 0.94, bedZ: 0.2, bedL: 1.5, bedW: 1.3, wall: 0.2, ride: 0.05 }, // m, its solid shape (muleModel): tracks and chassis up to the bed floor, the bed's walls up to the rim, the bed's middle back along its length, its length and width, a wall's solid thickness, and how near its top feet ride with it
    muleNudge: 1,            // m/s you slide off its nose sideways while it pushes you from the front
```

- [ ] **Step 4: `machineArm.ts`: `clawAt`, `ahead`, `solveAt`**

Split today's `place()` so the pose at any time can be read without moving the arm:

```ts
export interface ArmPoint { x: number; y: number; z: number; yaw: number; r: number; h: number; grip: number }
const NOW: ArmPoint = { x: 0, y: 0, z: 0, yaw: 0, r: 0, h: 0, grip: 0 };

  clawAt(t: number, out: ArmPoint): ArmPoint {
    const u = Math.min(1, Math.max(0, t / this.dur)), s = smooth(u), q = A.rise;
    let across = s, h: number;
    if (this.phase === 'grip') h = this.h0 + (this.h1 - this.h0) * s;
    else if (u < q) {
      across = 0;
      h = this.h0 + (this.top - this.h0) * smooth(u / q);
    } else if (u > 1 - q) {
      across = 1;
      h = this.top + (this.h1 - this.top) * smooth((u - 1 + q) / q);
    } else {
      across = smooth((u - q) / (1 - 2 * q));
      h = this.top;
    }
    const f = this.site.foot;
    out.yaw = this.a0 + wrapAngle(this.a1 - this.a0) * across;
    out.r = this.r0 + (this.r1 - this.r0) * across;
    out.h = h;
    out.x = f.x + Math.sin(out.yaw) * out.r;
    out.y = f.y + h;
    out.z = f.z + Math.cos(out.yaw) * out.r;
    out.grip = this.g0 + (this.g1 - this.g0) * s;
    return out;
  }

  ahead(dt: number, out: ArmPoint): ArmPoint {
    return this.clawAt(this.t + dt, out);
  }

  private place(): void {
    const p = this.clawAt(this.t, NOW);
    this.yaw = p.yaw;
    this.r = p.r;
    this.h = p.h;
    this.claw.x = p.x;
    this.claw.y = p.y;
    this.claw.z = p.z;
    this.grip = p.grip;
  }
```

`ahead` does not see a phase change inside dt: the next move starts from where this one ends, eased, so its first
frame barely moves. `solveArm(arm, out)` becomes
`solveAt(arm.site.foot, arm.claw.x, arm.claw.y, arm.claw.z, arm.yaw, arm.grip, out)`, with today's body moved into
`solveAt`. The existing machine arm tests must pass unchanged.

- [ ] **Step 5: Write `src/game/movingShapes.ts`**

```ts
import { TUNING as T } from '../data/tuning';
import { CAP, inCapsule } from './capsule';
import { solveAt, type ArmPose, type MachineArm } from './machineArm';
import type { Solidity } from './player';
import type { Vec3 } from '../voxel/solidity';

const A = T.base.arm, AS = A.solid, G = T.gear, MS = G.muleShape;
/** Capsules per arm: the upper arm, the forearm and the claw. */
export const ARM_CAPS = 3;
const HX = G.muleWidth / 2, HZ = G.muleLength / 2;
/** The mule's footprint's half diagonal, squared: points farther from its middle are never in it. */
const MULE_R2 = HX * HX + HZ * HZ;

function setCap(c: Float64Array, i: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number): void {
  c[i] = ax; c[i + 1] = ay; c[i + 2] = az; c[i + 3] = bx; c[i + 4] = by; c[i + 5] = bz; c[i + 6] = r;
}

export function armCapsules(foot: Vec3, yaw: number, cx: number, cy: number, cz: number, pose: ArmPose, out: Float64Array, at: number): void {
  solveAt(foot, cx, cy, cz, yaw, 0, pose);
  const sy = foot.y + A.shoulder, cu = Math.cos(pose.upper);
  const ex = foot.x + A.link * cu * Math.sin(yaw), ey = sy + A.link * Math.sin(pose.upper), ez = foot.z + A.link * cu * Math.cos(yaw);
  setCap(out, at, foot.x, sy, foot.z, ex, ey, ez, AS.upper);
  setCap(out, at + CAP, ex, ey, ez, cx, cy, cz, AS.fore);
  setCap(out, at + 2 * CAP, cx, cy, cz, cx, cy - AS.clawDrop, cz, AS.claw);
}

export function muleIn(lx: number, h: number, lz: number): boolean {
  const ax = Math.abs(lx);
  if (h < 0 || h > MS.rim || ax > HX || Math.abs(lz) > HZ) return false;
  if (h <= MS.body) return true;
  const bx = MS.bedW / 2, bz = MS.bedL / 2, rz = Math.abs(lz - MS.bedZ);
  if (ax > bx || rz > bz) return false;
  return ax > bx - MS.wall || rz > bz - MS.wall;
}

/**
 * The moving pieces' shapes (solid things): each arm as three capsules where it is now, and the mule as its box with an
 * open bed. The session writes them in place each frame; the point test allocates nothing and returns at once outside
 * each arm's box and the mule's reach.
 */
export class MovingShapes {
  caps = new Float64Array(0);
  capCount = 0;
  /** Each arm's capsules' box, 6 floats: low x, y, z, high x, y, z. */
  private box = new Float64Array(0);
  private readonly pose: ArmPose = { yaw: 0, upper: 0, fore: 0, wrist: 0, grip: 0 };
  readonly mule = { on: false, x: 0, y: 0, z: 0, c: 1, s: 0 };

  setArms(list: readonly MachineArm[]): void {
    const n = list.length * ARM_CAPS;
    if (n * CAP > this.caps.length) {
      this.caps = new Float64Array(n * CAP);
      this.box = new Float64Array(list.length * 6);
    }
    this.capCount = n;
    for (let k = 0; k < list.length; k++) {
      const a = list[k], at = k * ARM_CAPS * CAP;
      armCapsules(a.site.foot, a.yaw, a.claw.x, a.claw.y, a.claw.z, this.pose, this.caps, at);
      const b = k * 6;
      this.box[b] = this.box[b + 1] = this.box[b + 2] = Infinity;
      this.box[b + 3] = this.box[b + 4] = this.box[b + 5] = -Infinity;
      for (let i = at; i < at + ARM_CAPS * CAP; i += CAP) {
        const r = this.caps[i + 6];
        for (let e = 0; e < 6; e += 3) {
          for (let d = 0; d < 3; d++) {
            const v = this.caps[i + e + d];
            if (v - r < this.box[b + d]) this.box[b + d] = v - r;
            if (v + r > this.box[b + 3 + d]) this.box[b + 3 + d] = v + r;
          }
        }
      }
    }
  }

  setMule(x: number, y: number, z: number, heading: number): void {
    const m = this.mule;
    m.on = true;
    m.x = x; m.y = y; m.z = z;
    m.c = Math.cos(heading);
    m.s = Math.sin(heading);
  }

  clearMule(): void {
    this.mule.on = false;
  }

  solid(x: number, y: number, z: number): boolean {
    for (let k = 0, at = 0; at < this.capCount * CAP; k++, at += ARM_CAPS * CAP) {
      const b = k * 6;
      if (x < this.box[b] || y < this.box[b + 1] || z < this.box[b + 2] || x > this.box[b + 3] || y > this.box[b + 4] || z > this.box[b + 5]) continue;
      for (let i = at; i < at + ARM_CAPS * CAP; i += CAP) if (inCapsule(this.caps, i, x, y, z)) return true;
    }
    const m = this.mule;
    if (!m.on) return false;
    const dx = x - m.x, dz = z - m.z;
    if (dx * dx + dz * dz > MULE_R2) return false;
    return muleIn(dx * m.c - dz * m.s, y - m.y, dx * m.s + dz * m.c);
  }
}

export const withMoving = (s: Solidity, m: MovingShapes): Solidity => (x, y, z) => (m.solid(x, y, z) ? 1 : s(x, y, z));
```

- [ ] **Step 6: The session's solidities**

```ts
  /** The arms and the mule as they stand this frame (solid things). */
  private readonly moving = new MovingShapes();
  /**
   * The still world: the ground, placed blocks and the base's pieces. The mule moves against it (its own body and the
   * arms are not in it: its ground checks remember what they saw), and pushes are checked against it.
   */
  private readonly stillSolid: Solidity = (x, y, z) => (this.shape.solid(x, y, z) ? 1 : (this.scene.dig?.solidAt(x, y, z) ?? NaN));
  /** What the player, unstick and the shoulder camera move against: the still world and the moving shapes. */
  private readonly solid: Solidity = withMoving(this.stillSolid, this.moving);
```

- `stepMule` passes `this.stillSolid` to `m.step`. After the step: `if (this.muleReady) this.moving.setMule(m.x, m.y, m.z, m.heading); else this.moving.clearMule();`.
- The mule drawing's `m.rise(this.solid)` becomes `m.rise(this.stillSolid)`.
- `stepArms` ends with `if (this.arms) this.moving.setArms(this.arms.list);`.
- When a visit ends (where `this.arms = null`): `this.moving.setArms([])` and `this.moving.clearMule()`.

- [ ] **Step 7: Run the tests and the type check**

Run: `npx vitest run tests/game/machineArm.test.ts tests/game/movingShapes.test.ts tests/game/mule.test.ts tests/game/armModel.test.ts tests/game/arms.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/game/movingShapes.ts src/game/machineArm.ts src/game/session.ts src/data/tuning.ts tests/game/movingShapes.test.ts tests/game/machineArm.test.ts tests/game/mule.test.ts
git commit -m "feat(base): arms and the mule are solid to you and the camera; the mule moves against the still world"
```

---

### Task 3: Arms push you aside, never crush you, and wait for the mule

**Files:**
- Modify: `src/game/player.ts`, `src/game/movingShapes.ts`, `src/game/arms.ts`, `src/game/session.ts`
- Test: `tests/game/player.test.ts`, `tests/game/movingShapes.test.ts`, `tests/game/arms.test.ts`

**Interfaces:**
- Consumes: `MachineArm.ahead`, `armCapsules`, `ARM_CAPS`, `MovingShapes` (Task 2).
- Produces (used by Task 4):

```ts
// src/game/player.ts
class Player {
  /** Whether the body fits moved by (dx, dz), stepping up an edge when on the ground. Changes nothing. */
  room(s: Solidity, dx: number, dz: number): boolean;
  /** Moves the body by (dx, dz) in steps of at most 0.1 m, stepping up edges on the ground; true when it got all the way. */
  shove(s: Solidity, dx: number, dz: number): boolean;
}
// src/game/movingShapes.ts
export interface Push { x: number; z: number }
export type PushResult = 'clear' | 'push' | 'stuck';
/** The most a push moves you in a frame, m. */
export const MAX_PUSH = 0.3;
/** The sideways push that takes a body (feet at x, y, z) clear of capsules [at, at + n) of `c`. */
export function capsPush(c: Float64Array, at: number, n: number, x: number, y: number, z: number, out: Push): PushResult;
class MovingShapes {
  /** Whether capsules [at, at + n) of `c` touch the mule where it is now (5 points along each). */
  capsHitMule(c: Float64Array, at: number, n: number): boolean;
}
// src/game/arms.ts
export type ArmGuard = (a: MachineArm, dt: number) => boolean;
class BaseArms {
  step(dt, base, drops, waits?, groundAt?, hold?, guard?: ArmGuard | null): number; // an arm whose guard says true waits this frame
}
```

- [ ] **Step 1: Write the failing tests**

Add to `tests/game/player.test.ts`:

```ts
describe('pushed', () => {
  it('is shoved along the floor', () => {
    const p = new Player(0.5, 0, 0.5);
    run(p, floor, 0.5, idle);
    expect(p.room(floor, 0.3, 0)).toBe(true);
    expect(p.shove(floor, 0.3, 0)).toBe(true);
    expect(p.x).toBeCloseTo(0.8, 6);
  });

  it('is not shoved into a wall: room says so, and a shove goes only as far as it can', () => {
    const wall: Solid = (x, y) => (y < 0 || x >= 1.1 ? 1 : -1);
    const p = new Player(0.5, 0, 0.5);
    run(p, wall, 0.5, idle);
    expect(p.room(wall, 0.3, 0)).toBe(false);
    const x0 = p.x;
    expect(p.shove(wall, 0.3, 0)).toBe(false);
    expect(p.x).toBeGreaterThanOrEqual(x0);
    expect(p.x + O.radius).toBeLessThan(1.1);
  });

  it('steps up a low edge when shoved onto it', () => {
    const p = new Player(1.5, 0, 0.5);
    run(p, ledge(0.3), 0.5, idle);
    expect(p.shove(ledge(0.3), 0.3, 0)).toBe(true);
    expect(p.y).toBeCloseTo(0.3, 1);
  });
});
```

Add to `tests/game/movingShapes.test.ts`:

```ts
import { capsPush, MAX_PUSH } from '../../src/game/movingShapes';
import { Player } from '../../src/game/player';

describe('pushes from an arm', () => {
  /** A beam along z at chest height through x = 0. */
  const beam = (x: number) => new Float64Array([x, 1.2, -3, x, 1.2, 3, 0.1]);
  const out = { x: 0, z: 0 };

  it('is clear when the beam does not touch the body', () => {
    expect(capsPush(beam(0), 0, 1, 1, 0, 0, out)).toBe('clear');
  });

  it("pushes the body sideways, away from the beam, just clear of it", () => {
    expect(capsPush(beam(0), 0, 1, 0.3, 0, 0, out)).toBe('push');
    expect(out.z).toBeCloseTo(0, 9);
    expect(0.3 + out.x).toBeCloseTo(T.onFoot.radius + 0.1 + 0.01, 6);
  });

  it('is stuck when the beam is straight over or under the axis, or the push is more than MAX_PUSH', () => {
    expect(capsPush(new Float64Array([0, 0.5, 0, 0, 1.5, 0, 0.1]), 0, 1, 0, 0, 0, out)).toBe('stuck');
    expect(capsPush(beam(0), 0, 1, 0.005, 0, 0, out)).toBe('stuck');
    expect(MAX_PUSH).toBe(0.3);
  });

  it('meets the mule where it is now', () => {
    const m = new MovingShapes();
    m.setMule(0, 0, 0, 0);
    expect(m.capsHitMule(new Float64Array([-2, 0.5, 0, 2, 0.5, 0, 0.1]), 0, 1)).toBe(true);
    expect(m.capsHitMule(new Float64Array([-2, 2, 0, 2, 2, 0, 0.1]), 0, 1)).toBe(false);
  });
});
```

Add to `tests/game/arms.test.ts`, in `the arms at work`:

```ts
it('holds an arm still while its guard says wait, and lets it carry on after', () => {
  const base = busyBuilder(), f = builderSite(base.builder!).foot, drops = lay([REGOLITH, f.x - 2, f.z + 1]), arms = new BaseArms(COMM);
  let wait = false;
  const guard = () => wait;
  for (let s = 0; s < 0.5; s += DT) arms.step(DT, base, drops, null, FLAT_GROUND, null, guard);
  const a = arms.list.find((x) => x.key === BUILDER_ARM)!;
  expect(a.phase).not.toBe('rest');
  wait = true;
  const claw = { ...a.claw }, t = a.t;
  for (let s = 0; s < 1; s += DT) arms.step(DT, base, drops, null, FLAT_GROUND, null, guard);
  expect(a.claw).toEqual(claw);
  expect(a.t).toBe(t);
  wait = false;
  expect(run(arms, base, drops, 4)).toBe(1);
});
```

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/game/player.test.ts tests/game/movingShapes.test.ts tests/game/arms.test.ts`
Expected: FAIL. `room`, `shove`, `capsPush`, `capsHitMule` and the guard don't exist.

- [ ] **Step 3: `Player.room` and `Player.shove`**

```ts
  room(s: Solidity, dx: number, dz: number): boolean {
    const x = this.x + dx, z = this.z + dz;
    if (!this.blocked(s, x, this.y, z)) return true;
    if (!this.onGround) return false;
    for (let k = 1; k * LIFT <= this.stepUp + 1e-9; k++) {
      const lift = (k * Math.round(LIFT * 100)) / 100;
      if (!this.blocked(s, x, this.y + lift, z, true) && !this.blocked(s, this.x, this.y + lift, this.z, true)) return true;
    }
    return false;
  }

  shove(s: Solidity, dx: number, dz: number): boolean {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / SUB));
    for (let i = 0; i < n; i++) if (!this.tryFlat(s, dx / n, dz / n)) return false;
    if (this.onGround) this.snapDown(s);
    return true;
  }
```

- [ ] **Step 4: `capsPush` and `capsHitMule` in `movingShapes.ts`**

```ts
export interface Push { x: number; z: number }
export type PushResult = 'clear' | 'push' | 'stuck';
export const MAX_PUSH = 0.3;
/** How far past touching a push takes a body, m, so the next check finds it clear. */
const SKIN = 0.01;
const O = T.onFoot;
const NEAR = { x: 0, y: 0, z: 0 };

/**
 * The point of capsule i's axis nearest a vertical axis at (px, pz) from y0 to y1, into NEAR; the squared distance.
 * Numeric method: a ternary search along the capsule (the distance is convex along it), 24 rounds.
 */
function nearAxis(c: Float64Array, i: number, px: number, y0: number, y1: number, pz: number): number {
  const d = (t: number, write: boolean): number => {
    const x = c[i] + (c[i + 3] - c[i]) * t, y = c[i + 1] + (c[i + 4] - c[i + 1]) * t, z = c[i + 2] + (c[i + 5] - c[i + 2]) * t;
    const vy = y < y0 ? y0 - y : y > y1 ? y - y1 : 0;
    if (write) { NEAR.x = x; NEAR.y = y; NEAR.z = z; }
    return (x - px) * (x - px) + vy * vy + (z - pz) * (z - pz);
  };
  let lo = 0, hi = 1;
  for (let k = 0; k < 24; k++) {
    const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3;
    if (d(a, false) <= d(b, false)) hi = b;
    else lo = a;
  }
  return d((lo + hi) / 2, true);
}
```

`d` is a closure made per call. Hoist it to module level with the capsule index and axis kept in module scratch
variables, so `nearAxis` allocates nothing. The code above shows the method.

```ts
export function capsPush(c: Float64Array, at: number, n: number, x: number, y: number, z: number, out: Push): PushResult {
  out.x = out.z = 0;
  let any = false;
  for (let i = at; i < at + n * CAP; i += CAP) {
    const reach = O.radius + c[i + 6], d2 = nearAxis(c, i, x, y, y + O.height, z);
    if (d2 >= reach * reach) continue;
    any = true;
    const hx = x - NEAR.x, hz = z - NEAR.z, hl = Math.hypot(hx, hz), v2 = d2 - hl * hl;
    if (hl < 0.01) return 'stuck';
    const need = Math.sqrt(Math.max(0, reach * reach - v2)) - hl + SKIN;
    out.x += (hx / hl) * need;
    out.z += (hz / hl) * need;
  }
  if (!any) return 'clear';
  return Math.hypot(out.x, out.z) > MAX_PUSH ? 'stuck' : 'push';
}

  capsHitMule(c: Float64Array, at: number, n: number): boolean {
    const m = this.mule;
    if (!m.on) return false;
    for (let i = at; i < at + n * CAP; i += CAP) {
      const r = c[i + 6];
      for (let k = 0; k <= 4; k++) {
        const t = k / 4, dx = c[i] + (c[i + 3] - c[i]) * t - m.x, dz = c[i + 2] + (c[i + 5] - c[i + 2]) * t - m.z;
        const h = c[i + 1] + (c[i + 4] - c[i + 1]) * t - m.y, lx = dx * m.c - dz * m.s, lz = dx * m.s + dz * m.c;
        if (h >= -r && h <= MS.rim + r && Math.abs(lx) <= HX + r && Math.abs(lz) <= HZ + r) return true;
      }
    }
    return false;
  }
```

- [ ] **Step 5: The guard in `BaseArms.step`**

Add the parameter `guard: ArmGuard | null = null` after `hold`. In the loop, after the `waits` check:
`if (guard?.(a, dt)) continue;`. A waiting arm neither moves nor looks. Document it in the method's comment.

- [ ] **Step 6: The session's arm guard**

```ts
  private readonly armAt: ArmPoint = { x: 0, y: 0, z: 0, yaw: 0, r: 0, h: 0, grip: 0 };
  private readonly armNext = new Float64Array(ARM_CAPS * CAP);
  private readonly shapePose: ArmPose = { yaw: 0, upper: 0, fore: 0, wrist: 0, grip: 0 };
  private readonly push: Push = { x: 0, z: 0 };
  /**
   * Whether an arm waits this frame (solid things): where it will be would meet the mule, or would push you where
   * there is no room (no crushing). A push with room is made now, before the arm moves.
   */
  private readonly armGuard: ArmGuard = (a, dt) => {
    const p = a.ahead(dt, this.armAt);
    armCapsules(a.site.foot, p.yaw, p.x, p.y, p.z, this.shapePose, this.armNext, 0);
    if (this.moving.capsHitMule(this.armNext, 0, ARM_CAPS)) return true;
    if (this.aboard) return false;
    const pl = this.player, r = capsPush(this.armNext, 0, ARM_CAPS, pl.x, pl.y, pl.z, this.push);
    if (r === 'clear') return false;
    return r === 'stuck' || !pl.shove(this.stillSolid, this.push.x, this.push.z);
  };
```

Pass it as the last argument of `this.arms.step(...)` in `stepArms`.

- [ ] **Step 7: Run the tests and the type check**

Run: `npx vitest run tests/game/player.test.ts tests/game/movingShapes.test.ts tests/game/arms.test.ts tests/game/machineArm.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/game/player.ts src/game/movingShapes.ts src/game/arms.ts src/game/session.ts tests/game/player.test.ts tests/game/movingShapes.test.ts tests/game/arms.test.ts
git commit -m "feat(base): an arm pushes you aside, waits rather than crush you, and waits for the mule"
```

---

### Task 4: The mule nudges you aside, goes round arms, and carries you on its bed

**Files:**
- Modify: `src/game/mule.ts`, `src/game/movingShapes.ts`, `src/game/session.ts`
- Test: `tests/game/mule.test.ts`, `tests/game/movingShapes.test.ts`

**Interfaces:**
- Consumes: `MovingShapes`, `Push`, `PushResult`, `MAX_PUSH`, `Player.room`, `Player.shove` (Tasks 2 and 3).
- Produces:

```ts
// src/game/mule.ts
class Mule {
  /** Solid things: a move whose footprint this says is blocked is refused, like a wall (null: none). */
  blockers: ((x: number, y: number, z: number, heading: number) => boolean) | null;
}
// src/game/movingShapes.ts
/** The push that takes a body (feet at x, y, z) clear of a mule at (mx, my, mz) facing heading; with dt, the slide off its nose. */
export function mulePush(mx: number, my: number, mz: number, heading: number, x: number, y: number, z: number, dt: number, out: Push): PushResult;
class MovingShapes {
  /** As mulePush, for the mule where it is now ('clear' with none). */
  mulePushNow(x: number, y: number, z: number, dt: number, out: Push): PushResult;
  /** Whether feet at (x, y, z) stand on the mule: within its footprint, on its bed floor or the top of its walls. */
  onMule(x: number, y: number, z: number): boolean;
  /** Whether a mule at (x, y, z) facing heading would touch an arm where it is now. */
  muleHitsArms(x: number, y: number, z: number, heading: number): boolean;
}
```

- [ ] **Step 1: Write the failing tests**

Add to `tests/game/mule.test.ts`:

```ts
it('treats a blocker as a wall, and drives on once it is gone', () => {
  const m = new Mule(0, 0, 0);
  let wall = true;
  m.blockers = (x) => wall && x > 3;
  run(m, floor, 8, far);
  expect(m.x).toBeLessThanOrEqual(3);
  wall = false;
  run(m, floor, 12, far);
  expect(m.x).toBeGreaterThan(10);
});
```

Add to `tests/game/movingShapes.test.ts`:

```ts
import { mulePush } from '../../src/game/movingShapes';

describe('the mule nudges', () => {
  const out = { x: 0, z: 0 }, R = T.onFoot.radius, G = T.gear;

  it('pushes a body at its side straight out sideways', () => {
    // Facing −z; a body 0.9 m to its right (+x) overlaps 0.15 m.
    expect(mulePush(0, 0, 0, 0, 0.9, 0, 0, 1 / 60, out)).toBe('push');
    expect(0.9 + out.x).toBeCloseTo(G.muleWidth / 2 + R + 0.01, 6);
    expect(out.z).toBeCloseTo(0, 9);
  });

  it('pushes a body at its nose ahead, and slides it off sideways', () => {
    expect(mulePush(0, 0, 0, 0, 0.1, 0, -1.3, 1 / 60, out)).toBe('push');
    expect(out.z).toBeLessThan(0);
    expect(out.x).toBeCloseTo(G.muleNudge / 60, 6);
  });

  it('leaves a body standing on it, or clear of it, alone', () => {
    expect(mulePush(0, 0, 0, 0, 0, T.gear.muleShape.body, 0.2, 1 / 60, out)).toBe('clear');
    expect(mulePush(0, 0, 0, 0, 2, 0, 0, 1 / 60, out)).toBe('clear');
  });

  it('knows who stands on it, and when an arm is in its way', () => {
    const m = new MovingShapes(), MS = T.gear.muleShape;
    m.setMule(0, 0, 0, 0);
    expect(m.onMule(0, MS.body, MS.bedZ)).toBe(true);
    expect(m.onMule(0, 0, 3)).toBe(false);
    m.setArms([]);
    expect(m.muleHitsArms(0, 0, 0, 0)).toBe(false);
  });
});
```

Add one `muleHitsArms` case with a real arm: an extractor arm (`SITE`) whose fresh rest pose has its claw at shoulder
plus `rest[1]` over its post. Test a mule standing on the post's foot: `true`, since the claw capsule reaches down
into the box. Test it 5 m away: `false`.

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/game/mule.test.ts tests/game/movingShapes.test.ts`
Expected: FAIL.

- [ ] **Step 3: `Mule.blockers`**

```ts
  /** Solid things: what else blocks a move (the arms where they stand, you when you can't be nudged); null for nothing. */
  blockers: ((x: number, y: number, z: number, heading: number) => boolean) | null = null;
```

In `place()`, after the no-move early return and before the swept and passable check:

```ts
    if (this.blockers?.(x, this.y, z, h)) return false;
```

A climb under way does not call it (the design's ruling: you are nudged after it moves, or lifted onto it).

- [ ] **Step 4: `mulePush`, `mulePushNow`, `onMule`, `muleHitsArms`**

```ts
export function mulePush(mx: number, my: number, mz: number, heading: number, x: number, y: number, z: number, dt: number, out: Push): PushResult {
  out.x = out.z = 0;
  // Standing on it (feet at or over its bed floor) or wholly over or under it: no push.
  if (y >= my + MS.body - MS.ride || y + O.height <= my) return 'clear';
  const c = Math.cos(heading), s = Math.sin(heading), dx = x - mx, dz = z - mz;
  const lx = dx * c - dz * s, lz = dx * s + dz * c, r = O.radius;
  const px = HX + r - Math.abs(lx), pz = HZ + r - Math.abs(lz);
  if (px <= 0 || pz <= 0) return 'clear';
  const sx = lx < 0 ? -1 : 1, sz = lz < 0 ? -1 : 1;
  let ox = 0, oz = 0;
  if (px <= pz) ox = sx * (px + SKIN);
  else {
    // At its nose or tail: out ahead, and sliding off sideways so it does not push you along in front of it.
    oz = sz * (pz + SKIN);
    ox = sx * G.muleNudge * dt;
  }
  out.x = c * ox + s * oz;
  out.z = -s * ox + c * oz;
  return Math.hypot(ox, oz) > MAX_PUSH ? 'stuck' : 'push';
}

  mulePushNow(x: number, y: number, z: number, dt: number, out: Push): PushResult {
    const m = this.mule;
    if (!m.on) return 'clear';
    return mulePush(m.x, m.y, m.z, Math.atan2(m.s, m.c), x, y, z, dt, out);
  }

  onMule(x: number, y: number, z: number): boolean {
    const m = this.mule;
    if (!m.on) return false;
    const dx = x - m.x, dz = z - m.z, lx = dx * m.c - dz * m.s, lz = dx * m.s + dz * m.c;
    if (Math.abs(lx) > HX || Math.abs(lz) > HZ) return false;
    const h = y - m.y;
    return Math.abs(h - MS.body) <= MS.ride || Math.abs(h - MS.rim) <= MS.ride;
  }

  muleHitsArms(x: number, y: number, z: number, heading: number): boolean {
    const m = this.mule, was = m.on, ox = m.x, oy = m.y, oz = m.z, oc = m.c, os = m.s;
    this.setMule(x, y, z, heading);
    const hit = this.capsHitMule(this.caps, 0, this.capCount);
    m.on = was; m.x = ox; m.y = oy; m.z = oz; m.c = oc; m.s = os;
    return hit;
  }
```

- [ ] **Step 5: The session**

The blockers are set wherever the session makes or loads a mule (`new Mule(` at two places):

```ts
  /** The mule's other blockers (solid things): the arms, and you when there is no room to nudge you. */
  private readonly muleBlock = (x: number, y: number, z: number, heading: number): boolean => {
    if (this.moving.muleHitsArms(x, y, z, heading)) return true;
    if (this.aboard) return false;
    const pl = this.player, r = mulePush(x, y, z, heading, pl.x, pl.y, pl.z, 0, this.push);
    return r === 'stuck' || (r === 'push' && !pl.room(this.stillSolid, this.push.x, this.push.z));
  };
```

`stepMule` becomes:

```ts
    const pl = this.player, riding = !this.aboard && this.moving.onMule(pl.x, pl.y, pl.z), x0 = m.x, z0 = m.z;
    m.step(dt, this.player, this.stillSolid, ground, gravity);
    this.moving.setMule(m.x, m.y, m.z, m.heading);
    if (!this.aboard) this.afterMule(dt, riding, m.x - x0, m.z - z0);
```

```ts
  /**
   * You after the mule moved (solid things): carried by its move while standing on it (not turned), then nudged clear
   * of it; with no room left (it climbed onto you) lifted out on top of it.
   */
  private afterMule(dt: number, riding: boolean, dx: number, dz: number): void {
    const pl = this.player;
    if (riding && (dx !== 0 || dz !== 0)) pl.shove(this.stillSolid, dx, dz);
    const r = this.moving.mulePushNow(pl.x, pl.y, pl.z, dt, this.push);
    if (r === 'clear') return;
    if (r === 'push' && pl.shove(this.stillSolid, this.push.x, this.push.z)) return;
    if (pl.unstick(this.solid) === 'moved') this.stepLag = 0;
  }
```

- [ ] **Step 6: Run the tests and the type check**

Run: `npx vitest run tests/game/mule.test.ts tests/game/movingShapes.test.ts tests/game/muleClimb.test.ts tests/game/muleDrive.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/game/mule.ts src/game/movingShapes.ts src/game/session.ts tests/game/mule.test.ts tests/game/movingShapes.test.ts
git commit -m "feat(gear): the mule nudges you aside, goes round arms, and carries you on its bed"
```

---

### Task 5: Belts carry you and the mule

**Files:**
- Modify: `src/data/tuning.ts`, `src/game/belts.ts`, `src/game/player.ts`, `src/game/mule.ts`, `src/game/session.ts`
- Test: `tests/game/belts.test.ts`, `tests/game/player.test.ts`, `tests/game/mule.test.ts`

**Interfaces:**
- Consumes: `Push` (Task 3).
- Produces (used by Task 6):

```ts
// src/game/belts.ts
class BeltNet {
  /** The flat or ramp metre whose slab a body (feet or lowest point at y) rests on: at most `above` over its top, a little under its floor; −1 for none or an upright metre. Allocates nothing. */
  metreUnder(x: number, y: number, z: number, above: number): number;
  /** The belt's motion (m/s, its way at belt speed) under feet at (x, y, z), into `out`; false when not on a flat or ramp metre. */
  carryAt(x: number, y: number, z: number, out: { x: number; z: number }): boolean;
}
// src/game/player.ts
export interface MoveEnv { /* existing */ carry?: { x: number; z: number } } // the ground's own motion under the feet (a belt), m/s, while on the ground
// src/game/mule.ts
class Mule {
  /** Moves the footprint by (dx, dz), keeping its heading, where it is passable; false (it stays) otherwise, or while parked or climbing. */
  carry(s: Solidity, dx: number, dz: number): boolean;
}
```

- [ ] **Step 1: Write the failing tests**

Add to `tests/game/belts.test.ts`:

```ts
describe('belts carry what stands on them (solid things)', () => {
  const H = T.belts.height, v = { x: 0, z: 0 };

  it('gives the way of a flat metre at belt speed to feet on its slab', () => {
    const net = new BeltNet();
    net.rebuild([...row(3), belt(0, 0, 5, 0)]);
    expect(net.carryAt(1.5, H, 0.5, v)).toBe(true);
    expect(v).toEqual({ x: T.belts.speed, z: 0 });
    expect(net.carryAt(0.5, H, 5.5, v)).toBe(true);
    expect(v).toEqual({ x: 0, z: T.belts.speed });
  });

  it('carries off the end metre too, and nothing past it, above it or beside it', () => {
    const net = new BeltNet();
    net.rebuild(row(3));
    expect(net.carryAt(2.9, H, 0.5, v)).toBe(true);
    expect(net.carryAt(3.1, 0, 0.5, v)).toBe(false);
    expect(net.carryAt(1.5, H + 0.5, 0.5, v)).toBe(false);
    expect(net.carryAt(1.5, H, 1.5, v)).toBe(false);
  });

  it('carries on a metre resting on partial ground, and not on an upright one', () => {
    const net = new BeltNet();
    net.rebuild([belt(0, 0, 0, 1, 0.4), { ...belt(5, 0, 0, 1), up: true }]);
    expect(net.carryAt(0.5, 0.4 + H, 0.5, v)).toBe(true);
    expect(net.carryAt(5.5, H, 0.5, v)).toBe(false);
  });
});
```

Add to `tests/game/player.test.ts`:

```ts
describe('on a belt', () => {
  const carried = (c: { x: number; z: number }) => ({ ...env(1.6), carry: c });

  it('is carried at belt speed while standing, and walks at walk plus belt speed', () => {
    const p = new Player(0.5, 0, 0.5);
    run(p, floor, 0.5, idle);
    for (let t = 0; t < 2; t += 1 / 60) p.step(1 / 60, idle, carried({ x: 1, z: 0 }), floor);
    expect(p.x).toBeCloseTo(2.5, 1);
    const q = new Player(0.5, 0, 0.5), r = new Player(0.5, 0, 0.5);
    for (let t = 0; t < 2; t += 1 / 60) {
      q.step(1 / 60, east, env(1.6), floor);
      r.step(1 / 60, east, carried({ x: 1, z: 0 }), floor);
    }
    expect(r.x - q.x).toBeCloseTo(2, 1);
  });

  it('is not carried in the air', () => {
    const p = new Player(0.5, 5, 0.5);
    p.step(1 / 60, idle, carried({ x: 1, z: 0 }), floor);
    expect(p.x).toBe(0.5);
  });
});
```

Add to `tests/game/mule.test.ts`:

```ts
it('is carried along by a belt, and stays where the way is blocked', () => {
  const m = new Mule(0, 0, 0);
  run(m, floor, 0.5, { x: 0, y: 0, z: 0 });
  expect(m.carry(floor, 0.5, 0)).toBe(true);
  expect(m.x).toBeCloseTo(0.5, 6);
  const wall: Solid = (x, y) => (y < 0 || (x > 2 && y < 3) ? 1 : -1);
  expect(m.carry(wall, 1, 0)).toBe(false); // its side would reach x = 2.2
  expect(m.x).toBeCloseTo(0.5, 6);
});
```

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/game/belts.test.ts tests/game/player.test.ts tests/game/mule.test.ts`
Expected: FAIL.

- [ ] **Step 3: Tuning**

```ts
    ride: 0.1,       // m over a belt's top a body's feet may be and still be carried (solid things)
```

- [ ] **Step 4: `BeltNet.metreUnder` and `carryAt`**

```ts
import { DIRS, linkBelts, type Belt, type RiderJSON } from './base';

/** A cell as one number for the metre map (coordinates within ±32768). */
const cellNum = (x: number, y: number, z: number): number => ((x + 32768) * 65536 + (y + 32768)) * 65536 + (z + 32768);

  /** Each metre's floor (its slab's foot) and its carry (its way at belt speed); the metres by cell. */
  private fl = new Float64Array(0);
  private cvx = new Float64Array(0);
  private cvz = new Float64Array(0);
  private readonly byCell = new Map<number, number>();

  // In rebuild, with the other per-metre arrays:
    this.fl = Float64Array.from(belts, (b) => b.y + b.floor);
    this.cvx = Float64Array.from(belts, (b) => DIRS[b.dir][0] * T.belts.speed);
    this.cvz = Float64Array.from(belts, (b) => DIRS[b.dir][1] * T.belts.speed);
    this.byCell.clear();
    belts.forEach((b, i) => this.byCell.set(cellNum(b.x, b.y, b.z), i));

  metreUnder(x: number, y: number, z: number, above: number): number {
    const ix = Math.floor(x), iz = Math.floor(z), iy = Math.floor(y + 0.05);
    for (let k = 0; k < 3; k++) {
      const i = this.byCell.get(cellNum(ix, iy - k, iz));
      if (i === undefined || this.upm[i]) continue;
      const f = this.fl[i];
      if (y >= f - 0.05 && y <= f + T.belts.height + above) return i;
    }
    return -1;
  }

  carryAt(x: number, y: number, z: number, out: { x: number; z: number }): boolean {
    const i = this.metreUnder(x, y, z, T.belts.ride);
    if (i < 0) return false;
    out.x = this.cvx[i];
    out.z = this.cvz[i];
    return true;
  }
```

A metre's carry is its own way (`DIRS[dir]`), so an end metre carries you off its end, and a metre turning into the
next carries you along its own way until you are over the next.

- [ ] **Step 5: `MoveEnv.carry` in `Player.step`**

```ts
export interface MoveEnv {
  gravity: number;
  wind: { x: number; z: number };
  roofed: boolean;
  /** The ground's own motion under the feet (a belt, solid things), m/s; added to the walk while on the ground. */
  carry?: { x: number; z: number };
}
```

In `step`, before the sub-steps:

```ts
    const cx = this.onGround && env.carry ? env.carry.x : 0, cz = this.onGround && env.carry ? env.carry.z : 0;
    const dist = Math.max(Math.hypot(this.vx + cx, this.vz + cz) * dt, Math.abs(this.vy) * dt);
```

In the loop: `this.moveFlat(s, (this.vx + cx) * h, (this.vz + cz) * h);`. The walker's own velocity is not changed, so
stepping off a belt keeps no belt speed.

- [ ] **Step 6: `Mule.carry`**

```ts
  carry(s: Solidity, dx: number, dz: number): boolean {
    if (this.parkedOn !== null || this.climbStage === CLIMB || (dx === 0 && dz === 0)) return false;
    if (s !== this.lastSolid) {
      this.lastSolid = s;
      this.gen++;
    }
    spent = 0;
    cap = Infinity;
    this.out = false;
    const x = this.x + dx, z = this.z + dz;
    if (!this.passable(s, x, z, this.heading)) return false;
    this.x = x;
    this.z = z;
    this.y = this.checkRest;
    this.base = this.checkCentre;
    this.gA = this.checkA;
    this.gR = this.checkR;
    return true;
  }
```

- [ ] **Step 7: The session**

```ts
  private readonly beltCarry = { x: 0, z: 0 };
  private readonly muleCarry = { x: 0, z: 0 };
```

In `walk`, before `pl.step`:

```ts
    // A belt under the feet carries you along its way (solid things).
    const net = this.arms?.net;
    env.carry = net && net.carryAt(pl.x, pl.y, pl.z, this.beltCarry) ? this.beltCarry : undefined;
```

In `stepMule`, after `m.step` and before `setMule`:

```ts
    const net = this.arms?.net;
    if (net && net.carryAt(m.x, m.y, m.z, this.muleCarry)) m.carry(this.stillSolid, this.muleCarry.x * dt, this.muleCarry.z * dt);
```

The mule's move delta for riding (Task 4) is taken after this, so you ride along on a carried mule too.

- [ ] **Step 8: Run the tests and the type check**

Run: `npx vitest run tests/game/belts.test.ts tests/game/player.test.ts tests/game/mule.test.ts tests/game/upbelt.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add src/data/tuning.ts src/game/belts.ts src/game/player.ts src/game/mule.ts src/game/session.ts tests/game/belts.test.ts tests/game/player.test.ts tests/game/mule.test.ts
git commit -m "feat(base): belts carry you and the mule along their way"
```

---

### Task 6: What you drop on a belt rides it

**Files:**
- Modify: `src/game/belts.ts`, `src/game/arms.ts`, `src/game/groundItems.ts`, `src/game/session.ts`
- Test: `tests/game/belts.test.ts`, `tests/game/groundItems.test.ts`, `tests/game/arms.test.ts`

**Interfaces:**
- Consumes: `BeltNet.metreUnder`, `carryAt` (Task 5).
- Produces:

```ts
// src/game/belts.ts
export type BoardDrops = Pick<Drops, 'items' | 'claim' | 'hold' | 'owner'>;
class BeltNet {
  /**
   * Resting, unclaimed drops lying on a flat or ramp metre board it, as riders (BELT_OWNER), from where they lie along
   * it. One on a taken metre is set on the belt's top to wait. Allocates nothing.
   */
  boardResting(drops: BoardDrops): void;
}
// src/game/groundItems.ts
class GroundItems {
  /** Items resting on a belt slide along it at its speed and fall off its end (solid things). Allocates nothing. */
  slide(dt: number, carryAt: (x: number, y: number, z: number, out: { x: number; z: number }) => boolean): void;
}
```

- [ ] **Step 1: Write the failing tests**

Add to `tests/game/belts.test.ts`:

```ts
describe('dropped on a belt (solid things)', () => {
  const ground = () => {
    const drops = new Drops((_x, y) => (y < 0 ? 1 : -1), 1.6), net = new BeltNet();
    drops.setLife(Infinity);
    return { drops, net };
  };
  const drop = (drops: Drops, x: number, z: number) => {
    drops.put([{ kind: 'block', material: GRANITE, slot: 0, tonnes: 0 }], [{ x, y: 0.6, z }]);
    for (let k = 0; k < 120; k++) drops.step(FRAME, { x: 500, y: 500, z: 500 });
    return drops.items[drops.items.length - 1];
  };

  it('boards a block lying on a metre, which then rides to the end and waits there', () => {
    const { drops, net } = ground();
    net.rebuild(row(3));
    net.step(FRAME, drops);
    const d = drop(drops, 0.5, 0.5);
    net.boardResting(drops);
    expect(net.riderAt(0)).toBe(d);
    expect(drops.owner(d.id)).toBe(BELT_OWNER);
    frames(net, drops, 4 * 60);
    expect(net.riderAt(2)).toBe(d);
  });

  it('sets a second block on the taken metre on the belt top, and boards it once the metre is free', () => {
    const { drops, net } = ground();
    net.rebuild(row(4));
    net.step(FRAME, drops);
    const a = drop(drops, 0.5, 0.5);
    net.boardResting(drops);
    const b = drop(drops, 0.6, 0.5);
    net.boardResting(drops);
    expect(net.riderAt(0)).toBe(a);
    expect(drops.owner(b.id)).toBe(NO_OWNER);
    expect(b.y - T.blockDig.dropSize / 2).toBeCloseTo(net.surface(0, 0.5), 6);
    for (let k = 0; k < 90; k++) {
      net.step(FRAME, drops);
      net.boardResting(drops);
    }
    expect(drops.owner(b.id)).toBe(BELT_OWNER);
  });

  it('leaves drops in flight, held, claimed or on an upright metre alone', () => {
    const { drops, net } = ground();
    net.rebuild([{ ...belt(0, 0, 0, 1), up: true }]);
    net.step(FRAME, drops);
    const d = drop(drops, 0.5, 0.5);
    net.boardResting(drops);
    expect(drops.owner(d.id)).toBe(NO_OWNER);
    net.rebuild(row(2));
    drops.claim(d, 7);
    net.boardResting(drops);
    expect(net.riderAt(0)).toBe(null);
  });
});
```

Add to `tests/game/groundItems.test.ts`:

```ts
it('slides along a belt and drops off its end (solid things)', () => {
  const g = new GroundItems((_x, y) => (y < 0 ? 1 : -1), 1.6), net = new BeltNet();
  net.rebuild([1, 2, 3].map((i) => ({ id: i, x: i - 1, y: 0, z: 0, dir: 1 as const, fromKit: true, floor: 0 })));
  const item = g.put(laser, { x: 0.5, y: 0.5, z: 0.5 });
  run(g, 1);
  const carry = (x: number, y: number, z: number, o: { x: number; z: number }) => net.carryAt(x, y, z, o);
  for (let t = 0; t < 5; t += 1 / 60) {
    g.slide(1 / 60, carry);
    g.step(1 / 60);
  }
  expect(item.x).toBeGreaterThanOrEqual(3);
  expect(item.x).toBeLessThan(3.1);
  expect(item.resting).toBe(true);
});
```

(Import `BeltNet` from `../../src/game/belts`.)

Add to `tests/game/arms.test.ts`, in `arms and belts`: in its run of belts ending at a storage unit's arm, lay a
block on the run's middle metre with `lay` instead of putting it on a start. After 10 s it has boarded, ridden to the
end and been taken into the store: the store holds one more block.

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/game/belts.test.ts tests/game/groundItems.test.ts tests/game/arms.test.ts`
Expected: FAIL.

- [ ] **Step 3: `BeltNet.boardResting`**

```ts
  boardResting(drops: BoardDrops): void {
    const half = T.blockDig.dropSize / 2;
    for (const d of drops.items) {
      if (d.held || !d.resting || d.flight >= 0 || drops.owner(d.id) !== NO_OWNER) continue;
      const i = this.metreUnder(d.x, d.y - half, d.z, T.belts.maxStep);
      if (i < 0) continue;
      if (this.rider[i]) {
        // Waits on the belt's top until the metre is free.
        d.y = this.surface(i, 0.5) + half;
        continue;
      }
      if (!drops.claim(d, BELT_OWNER) || !drops.hold(d, BELT_OWNER)) continue;
      const j = this.nxt[i], ex = this.bx[i] - this.ax[i], ez = this.bz[i] - this.az[i], l2 = ex * ex + ez * ez;
      const p = j < 0 || l2 === 0 ? 0 : ((d.x - this.ax[i]) * ex + (d.z - this.az[i]) * ez) / l2;
      this.rider[i] = d;
      this.prog[i] = Math.min(0.99, Math.max(0, p));
      this.tag[i] = NO_ORDER;
      this.place(i);
    }
  }
```

A drop in a metre's back half boards at the metre's middle (progress 0), at most half a metre on. The queue rule in
`step` still keeps it a metre behind any rider ahead.

- [ ] **Step 4: Call it**

In `BaseArms.step`, right after `this.net.step(dt, drops);`, add `this.net.boardResting(drops);`. It runs before any
arm looks, so a drop on a belt is the belt's before an arm can claim it (the design's ruling).

- [ ] **Step 5: `GroundItems.slide`**

```ts
  private readonly v = { x: 0, z: 0 };

  slide(dt: number, carryAt: (x: number, y: number, z: number, out: { x: number; z: number }) => boolean): void {
    for (const g of this.items) {
      if (!g.resting || g.unsettled || !carryAt(g.x, g.y, g.z, this.v)) continue;
      g.x += this.v.x * dt;
      g.z += this.v.z * dt;
      // It looks at its ground again where it now is: past the end it falls, or rests on the ground there.
      g.resting = false;
    }
  }
```

- [ ] **Step 6: The session**

Make the carry once:
`private readonly carryAt = (x: number, y: number, z: number, o: { x: number; z: number }): boolean => this.arms?.net.carryAt(x, y, z, o) ?? false;`.
In `frame`, before `this.groundItems.step(dt)`, call `this.groundItems.slide(dt, this.carryAt);`.

- [ ] **Step 7: Run the tests and the type check**

Run: `npx vitest run tests/game/belts.test.ts tests/game/groundItems.test.ts tests/game/arms.test.ts tests/game/save.test.ts && npx tsc --noEmit`
Expected: PASS. `save.test.ts` passes unchanged: nothing new is saved.

- [ ] **Step 8: Commit**

```bash
git add src/game/belts.ts src/game/arms.ts src/game/groundItems.ts src/game/session.ts tests/game/belts.test.ts tests/game/groundItems.test.ts tests/game/arms.test.ts
git commit -m "feat(base): blocks and ore dropped on a belt ride it; tools slide off its end"
```

---

### Task 7: The lift screen beside the call button at the top stop

**Files:**
- Modify: `src/data/tuning.ts`, `src/game/lift.ts`, `src/game/base.ts`, `src/game/screenMounts.ts`,
  `src/game/moduleModels.ts`, `src/game/baseView.ts`, `src/game/session.ts`
- Test: `tests/game/screenMounts.test.ts`, `tests/game/moduleModels.test.ts`, `tests/game/baseView.test.ts`

**Interfaces:**
- Produces:

```ts
// src/game/lift.ts
/** A stop's opening (mines stage 4): the open cell (x, z) beside the footprint at floor y, and the way out to it (dx, dz). */
export interface StopOpening { y: number; x: number; z: number; dx: number; dz: number }
// src/game/base.ts
class Base {
  /** A lift's top-stop opening, as the session found it placing the call buttons; not saved, not a base change. */
  setLiftOpening(id: number, o: StopOpening | null): void;
  liftOpening(id: number): StopOpening | null;
}
// src/game/screenMounts.ts
/** A lift's screen mount in its tower's frame: beside the top stop's opening (`o`), or over the ring with none. Into `out`. */
export function liftScreenMount(l: { x: number; z: number; size: number }, o: StopOpening | null, out: ScreenMount): ScreenMount;
// src/game/moduleModels.ts
/** Moves a tower's screen (its plate and plane, the group 'screenMount') to a mount. */
export function placeTowerScreen(tower: THREE.Object3D, m: ScreenMount): void;
// src/game/baseView.ts
export type CallButton = StopOpening;
class BaseView { setLiftButtons(id: number, buttons: readonly CallButton[], screen: ScreenMount): void }
```

- [ ] **Step 1: Write the failing tests**

Add to `tests/game/screenMounts.test.ts`, in `screen mounts`:

```ts
it("puts a lift's screen at eye height beside its top stop's call button, on the opening's side", () => {
  const b = new Base(), id = b.addLift({ x: 0, z: 0, y0: -10, y1: 0, fromKit: true }).id;
  b.setLiftOpening(id, { y: 0, x: 0, z: -1, dx: 0, dz: -1 });
  const p = screenPoint(b, id, v())!;
  expect([p.x, p.y, p.z].map((n) => +n.toFixed(3))).toEqual([0.99, T.lift.screenHeight, -0.27]);
  const box = screenBox(b, id, { min: v(), max: v() })!;
  // Flat against the opening cell's +x side (the button's corner), clear of the way out.
  expect(box.max.x).toBeLessThanOrEqual(1 + 1e-9);
  expect(box.min.x).toBeGreaterThan(0.95);
  expect(box.min.z).toBeCloseTo(-0.52, 2);
  expect(box.max.z).toBeCloseTo(-0.02, 2);
});

it("puts a big lift's screen beside its button's corner too", () => {
  const b = new Base(), id = b.addLift({ x: 0, z: 0, y0: -10, y1: 0, fromKit: true, size: 2 }).id;
  b.setLiftOpening(id, { y: 0, x: 1, z: -1, dx: 0, dz: -1 });
  const p = screenPoint(b, id, v())!;
  expect([p.x, p.z].map((n) => +n.toFixed(3))).toEqual([1.99, -0.27]);
});

it('keeps the screen over the ring while no top-stop opening is known', () => {
  const b = new Base(), id = b.addLift({ x: 0, z: 0, y0: -10, y1: 0, fromKit: true }).id;
  b.setLiftOpening(id, null);
  expect(screenPoint(b, id, v())!.y).toBeCloseTo(2.75, 6);
});
```

Add to `screenLooked`:

```ts
it('finds a lift by its screen beside the top stop, looked at from the opening', () => {
  const b = new Base(), id = b.addLift({ x: 0, z: 0, y0: -10, y1: 0, fromKit: true }).id;
  b.setLiftOpening(id, { y: 0, x: 0, z: -1, dx: 0, dz: -1 });
  expect(screenLooked(b, { x: 0.4, y: 1.55, z: -0.27 }, { x: 1, y: 0, z: 0 }, 3, Infinity)).toBe(id);
});
```

Add to `tests/game/moduleModels.test.ts`:

```ts
it("moves a tower's screen with its plate to a mount", () => {
  const t = buildLiftTower(mats(), 1), m = { x: 0.49, y: 1.55, z: -0.77, yaw: -Math.PI / 2 };
  placeTowerScreen(t, m);
  t.updateMatrixWorld(true);
  const p = towerScreen(t)!.getWorldPosition(new THREE.Vector3());
  expect([p.x, p.y, p.z].map((n) => +n.toFixed(3))).toEqual([0.49, 1.55, -0.77]);
});
```

(Use the file's own materials helper in place of `mats()`.) Update any existing test that reads the tower screen's
`position`: read its world position instead. It is now inside the `screenMount` group.

In `tests/game/baseView.test.ts`, call `setLiftButtons(id, buttons, mount)` with a mount, and check that the tower's
screen group took it.

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/game/screenMounts.test.ts tests/game/moduleModels.test.ts tests/game/baseView.test.ts`
Expected: FAIL.

- [ ] **Step 3: Tuning and `StopOpening`**

```ts
    screenHeight: 1.55, // m over the top stop's floor of the lift's screen's middle, at eye height beside the call button (solid things)
```

Add `StopOpening` to `lift.ts`. In `baseView.ts`, replace the `CallButton` interface with
`export type CallButton = StopOpening;`.

- [ ] **Step 4: `Base.setLiftOpening` and `liftOpening`**

```ts
  private readonly openings = new Map<number, StopOpening>();

  setLiftOpening(id: number, o: StopOpening | null): void {
    if (o) this.openings.set(id, o);
    else this.openings.delete(id);
  }

  liftOpening(id: number): StopOpening | null {
    return this.openings.get(id) ?? null;
  }
```

`removeLift` also deletes its entry. Neither bumps `revision`: the shapes don't change.

- [ ] **Step 5: `liftScreenMount` in `screenMounts.ts`**

```ts
/** M the screen stands off the shaft's face, and in from the opening cell's side, so it touches neither. */
const OFF_FACE = 0.02, OFF_SIDE = 0.01;

export function liftScreenMount(l: { x: number; z: number; size: number }, o: StopOpening | null, out: ScreenMount): ScreenMount {
  const def = LIFT_MOUNTS[l.size === 2 ? 1 : 0];
  if (!o) {
    out.x = def.x; out.y = def.y; out.z = def.z; out.yaw = def.yaw;
    return out;
  }
  const half = l.size / 2;
  // The footprint cell beside the opening, from the footprint's middle, and the face's way along (as the view places
  // the button: on the side of the face away from the middle, or +along for a 1 m lift).
  const cx = o.x - o.dx + 0.5 - (l.x + half), cz = o.z - o.dz + 0.5 - (l.z + half), ax = -o.dz, az = o.dx;
  const at = cx * ax + cz * az, sgn = at < 0 ? -1 : 1, along = at + sgn * (0.5 - OFF_SIDE), out_ = half + OFF_FACE + SW / 2;
  out.x = o.dx * out_ + ax * along;
  out.z = o.dz * out_ + az * along;
  out.y = T.lift.screenHeight;
  // It faces across the opening, away from the corner it stands at.
  out.yaw = Math.atan2(-sgn * ax, -sgn * az);
  return out;
}
```

In `frame()`, the lift branch becomes:

```ts
  o.m = liftScreenMount(l, base.liftOpening(l.id), LIFT_M);
```

with a module scratch `const LIFT_M: ScreenMount = { x: 0, y: 0, z: 0, yaw: 0 };`. `screenMount('lift', size)` stays as
the mount with no opening known.

- [ ] **Step 6: The tower's screen group and `placeTowerScreen`**

In `buildLiftTower`, replace `screenAt(root, mats, screenMount('lift', size), screen);` with:

```ts
  // Its status screen (solid things): plate and plane in one group, moved by placeTowerScreen to the top stop's
  // opening once that is known; until then over the lower ring.
  const mount = new THREE.Group();
  mount.name = 'screenMount';
  root.add(mount);
  screenAt(mount, mats, { x: 0, y: 0, z: 0, yaw: 0 }, screen);
  placeTowerScreen(root, screenMount('lift', size));
```

```ts
export function placeTowerScreen(tower: THREE.Object3D, m: ScreenMount): void {
  const g = tower.getObjectByName('screenMount');
  if (!g) return;
  g.position.set(m.x, m.y, m.z);
  g.rotation.y = m.yaw;
}
```

Update the tower's doc comment: the screen is beside the top stop's call button, or over the ring until that is known.

- [ ] **Step 7: `BaseView.setLiftButtons` places the screen**

```ts
  setLiftButtons(id: number, buttons: readonly CallButton[], screen: ScreenMount): void {
    const s = this.liftShown.get(id);
    if (!s) return;
    placeTowerScreen(s.tower, screen);
    // ... as today
  }
```

- [ ] **Step 8: The session sets the openings**

`placeLiftButtons` no longer returns early without a view: the openings are needed for E on the screen.

```ts
    for (const l of this.base.lifts) {
      const out: CallButton[] = [];
      // ... as today
      const top = out.find((b) => b.y === l.y1) ?? null;
      this.base.setLiftOpening(l.id, top);
      view?.setLiftButtons(l.id, out, liftScreenMount(l, top, { x: 0, y: 0, z: 0, yaw: 0 }));
    }
```

It runs on a base change, a block change, and every 2 s, so the screen follows the button as you dig. It allocates
only then.

- [ ] **Step 9: Run the tests and the type check**

Run: `npx vitest run tests/game/screenMounts.test.ts tests/game/moduleModels.test.ts tests/game/baseView.test.ts tests/game/pieceScreen.test.ts tests/game/lift.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 10: Commit**

```bash
git add src/data/tuning.ts src/game/lift.ts src/game/base.ts src/game/screenMounts.ts src/game/moduleModels.ts src/game/baseView.ts src/game/session.ts tests/game/screenMounts.test.ts tests/game/moduleModels.test.ts tests/game/baseView.test.ts
git commit -m "feat(base): each lift's screen at eye height beside its top stop's call button"
```

---

### Task 8 (controller): README, full suite, real-GPU checks

**Files:**
- Modify: `README.md`

- [ ] **Step 1: README**

In `### The base`:
- **Machine arms:** add that an arm is solid, its post, beams and claw: it pushes you aside as it swings, and waits
  rather than crush you against rock, or while the mule passes.
- **Conveyor belts:** add that a belt carries you (your walk plus 1 m/s, off its end), the mule, and blocks and ore you
  drop on it, which ride to an arm at the end; tools you drop slide off the end. Upright belts carry only their riders.
- **Equipment screens:** the lift's screen is at eye height beside the call button at its top stop, on the side of the
  opening.
- **The lift / Power tower:** the tower's legs, rings and braced sides are solid; the cage's sides below the ring stay
  open.

In `## Playing on foot`, add one bullet:

- **Solid things.** The lander (body, legs and pads), the mule (tracks and bed) and the lift towers are solid: walk
  between the lander's legs, stand on a pad or in the mule's bed. The mule nudges you out of its way and carries you
  while you stand in its bed. The design is in [docs/design/solid-things.md](docs/design/solid-things.md).

Change the controls table row `E at a machine, battery, solar array or lift's screen` only if its words no longer fit
(the lift's screen is still a lift's screen).

- [ ] **Step 2: Final review, full suite, type check**

Run the final review against the spec. Then run:
`npx vitest run && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 3: Real-GPU checks (ANGLE D3D11) on 5 worlds**

On each world:
- **The lander.** Walk into each leg from outside and stop. Walk between two legs and under the stage's edge. Jump onto
  a pad. Pull the shoulder camera back against the body and see it stop short.
- **The mule.** Walk into its side and stop. Jump into its bed, let it follow you somewhere, and ride along. Stand in
  its way: it nudges you aside. Stand with your back to a wall in its way: it stops short and waits.
- **The arms.** Stand in a storage arm's swing: it shoves you aside. Stand between its claw's path and the machine's
  wall: it waits, then carries on once you step away. Park the mule under the builder arm's reach while it works: the
  arm waits.
- **The lift tower.** Walk into a leg, and out of the cage at the top stop through each open side. Jetpack onto the
  ring.
- **Belts.** Stand on a belt and ride it off the end. Walk with and against it. Drive the mule onto one. Drop a block
  on one, and a second on the same metre: both ride, a metre apart. Drop a laser on one: it slides off the end.
- **The lift screen.** On a lift whose top stop is down a pit, find the screen beside the call button, readable at eye
  height. E opens it, and E at the shaft still calls the cage. Dig a new opening at the top stop and see the screen
  follow the button.
- **Saves.** Save and reload: the screen is back by the button, riders and tools are where they were, and an old save
  loads.
- **Frame time.** Watch the frame times standing by the base with four arms working and the mule near: no worse than
  before.

- [ ] **Step 4: Commit and push**

```bash
git add README.md
git commit -m "docs: README for solid things, belts that carry, the lift screen at the top stop"
git push origin main
```

---

## Self-review against the spec

- **What becomes solid.**
  - The lander's body, legs and pads, open between the legs; the lift tower's legs, rings, braced sides and head,
    with the cage's sides open: Task 1.
  - The arms' post (already), beams and claw, and the mule's tracks and bed with the bed open: Task 2.
  - They stop you, the mule and the shoulder camera: the walker and the camera use `solid` (Task 2). The mule uses
    `stillSolid`, which has the lander and the towers (Task 1), and its `blockers` for the arms (Task 4).
  - You can stand on them and jump onto them: the shapes are solid from below like the ground (Tasks 1 and 2), and the
    pad and bed tests check it.
- **Not solid.** Brackets, lamps, wires and ghosts are not in any shape. Bodies and drops are not shapes. The sensor
  head and flippers are not in `muleIn`. A held drop is not in the arm capsules. Screens are not shapes.
- **Thin parts 0.2 m.** `THIN` (Task 1); the beam radii in tuning (Task 2). Tower legs grow outward only (`legOut`,
  Task 1).
- **Pushing.**
  - Arms push sideways (`capsPush`, Task 3).
  - The mule pushes the shortest way and slides you off its nose (`mulePush`, Task 4).
  - No crushing: the arm guard waits (Task 3), the mule's blocker refuses the move (Task 4).
  - Arms wait for the mule (`capsHitMule`, Task 3); the mule steers round arms (`muleHitsArms`, Task 4).
- **Riding.**
  - Belts carry you, adding your walk, and off the end (Task 5).
  - Belts carry the mule (Task 5).
  - Dropped blocks and ore board; a taken metre's drop waits on top (Task 6).
  - Tools slide (Task 6).
  - Upright metres carry nothing (Task 5).
  - The mule's bed carries you, not turned (Task 4).
- **The lift screen.** Eye height beside the top stop's button, on the opening's side, for both sizes; following the
  button; over the ring while no opening is known (Task 7).
- **Saves.** Nothing new is saved: boarded drops are riders, tools are ground items. `save.test.ts` runs in Task 6.
  Old saves unstick a body inside a new shape: existing session code, checked in Task 8.
- **Hot path.**
  - `solidIn` for the lander and the towers uses flat typed arrays and indexed loops (Task 1).
  - `MovingShapes.solid` keeps a box per arm and the mule's reach as early-outs, and is written in place (Task 2).
  - `carryAt` is a map lookup (Task 5).
  - Pushes and blockers run once per arm or mule move, not per point (Tasks 3 and 4).
