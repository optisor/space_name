# Mountain decor, and rocks that roll all the way down: implementation plan

**Goal:** A kicked rock rolls on down steep ground, gathering speed, and stops where the ground levels out or against
something as tall as itself; mountain ground gets scree, talus, crags and perched boulders, with lava bombs and cinder
on volcanoes and layered slabs and blocks on mesas, plateaus and fault cliffs, about as much as now.

**Architecture:**
- **Rolling** (`src/decor/roll.ts`): ball-on-a-rough-slope physics (5/7 g sin θ down the fall line, 0.3 g cos θ
  resistance, 8 m/s at most); it rolls over decor lower than itself. Long rolls ask `DecorField.request` for the squares
  on their way (built by `work()` inside its budget), wait a frame for one not yet indexed, and settle as two changes.
  The field's index stops allocating (no closures, reused cell lists).
- **Mountain ground** (`src/decor/mountain.ts`, new): a family per scatter cell (flat, steep, craggy, volcanic,
  layered) from the landforms' own `inside` tests, the slope and talus; `cellLook` turns a family into what the cell's
  draws become.
- **Two new kinds** (`src/decor/kinds.ts`, `themes.ts`, `gen.ts`, `hint.ts`): `crag` (a layered box of the world's
  rock) and `bomb` (a basalt rock look). Scree, talus, slabs and perched boulders are rock themes.
- **The scatter** (`src/decor/scatter.ts`) asks `familyAt` and `cellLook` per cell; flat ground makes exactly today's
  pieces. Scatter version 4.

**Tech Stack:** TypeScript, Three.js 0.171, Vite, Vitest.

**Spec:** [docs/design/mountain-decor.md](../design/mountain-decor.md)

## Global Constraints

- New numbers go in `src/data/tuning.ts` under `decor`, each with a comment like its neighbours.
- **`src/decor/` stays free of Three.js.** `mountain.ts` may import `src/landforms` (pure).
- **No allocation a frame** in a rolling piece's step: `Roller.step`, `rollRoom`, `DecorField.move` (quiet),
  `indexedAt`, `request` when the square is indexed or first in the queue.
- **Determinism:** the family and look of a cell use no random draws; crags draw only where a cell has some. Flat
  ground makes the same pieces as today (tested).
- **Budgets:** square builds stay inside `work()`'s 3 ms; the far pool is 100 shapes; piece counts on mountain ground
  within 15% of today's (tested on the moon and the giant).
- **Saves:** `T.decor.gen` goes to 4 in Task 5: old saves lose non-wreck decor changes once.
- **Tests per task:** the task's focused files, plus all of `tests/decor`, plus `npx tsc --noEmit`. No full-suite runs.
  `tests/decor` takes about 70 s (the generated worlds).
- **Commits:** stage files by name, never `git add -A` or `git add .`. No Co-Authored-By, no "Generated with", no
  tool-named folders. Plain conventional messages. Commit on `main` after each task.

## File map

| File | Task | What |
|---|---|---|
| `src/data/tuning.ts` | 1, 2, 4, 5 | `roll` (downhill, resist, top, far, time, ahead); `mountain`; `gen` 4 |
| `src/decor/roll.ts` | 1, 2 | physics, rolling over lower pieces, waiting for squares |
| `src/decor/field.ts` | 1, 2 | `overlapsCloser(…, over)`, `indexedAt`, `request`, two-change settle, index without garbage |
| `src/decor/kinds.ts` | 3 | `crag`, `bomb` |
| `src/decor/themes.ts` | 3 | crag and bomb themes; theme names |
| `src/decor/gen.ts` | 3 | the crag generator; bomb spots; accents |
| `src/decor/hint.ts` | 3 | crag and bomb lines |
| `src/render/decorView.ts` | 3 | world-rock colour for every kind of colour 0 |
| `src/decor/mountain.ts` (new) | 4 | families, `familyAt`, `mountainsNear`, `cellLook` |
| `src/decor/scatter.ts` | 5 | mountain looks, crags |
| `tests/decor/roll.test.ts` | 1, 2 | |
| `tests/decor/field.test.ts` | 2 | |
| `tests/decor/kinds.test.ts`, `gen.test.ts`, `hint.test.ts`, `tests/render/decorView.test.ts` | 3 | |
| `tests/decor/mountain.test.ts` (new) | 4 | |
| `tests/decor/scatter.test.ts`, `themes.test.ts` | 5 | |
| `tests/decor/worlds.test.ts` | 5, 6 | |

---

## Task 1: A kicked rock rolls on down steep ground and stops where it levels out

**Files:** `src/data/tuning.ts`, `src/decor/field.ts`, `src/decor/roll.ts`, `tests/decor/roll.test.ts`

**Interfaces:**
- Consumes: `DecorField.near`, `locate`, `move`, `settle`, `world.height`; `RollWorld`.
- Produces:
  - `T.decor.roll = { skin: 0.05, downhill: 0.714, resist: 0.3, stop: 0.05, top: 8, far: 1500, time: 240, max: 8, step: 0.05, rise: 0.3 }` (`slow` removed).
  - `DecorField.overlapsCloser(x0: number, z0: number, x: number, z: number, r: number, skip: number, over: number = D.step): boolean`
  - `rollRoom` unchanged signature; it now passes `over = Math.max(D.step, own height)`.
  - `Roller.step` unchanged signature; new physics.

- [ ] **Step 1: Write the failing tests.** In `tests/decor/roll.test.ts`:

Replace the comment in `'pushes a rock ahead of a walker and lets it roll to a stop on the flat'`:

```ts
    // Pushed 6 cm clear, then from 1.2 m/s slowing at 0.3 × 3.8 = 1.14 m/s²: about 0.69 m on the flat.
```

Replace the whole test `'runs on down a steep slope of a heavy world'` with these two:

```ts
  it('gathers speed down ground steeper than it holds on', () => {
    // Falling 0.6 m a metre along +x (31°): 3.8 × (0.714 sin θ − 0.3 cos θ) = 0.42 m/s² on the storm world.
    const slope = (x: number) => -0.6 * (x - 1000);
    const a = rollingRock(world(slope)), w = open(slope), roll = new Roller(), stopped: number[] = [];
    const px = a.x - a.r - T.onFoot.radius - 0.01;
    roll.nudge(a.f, w, px, slope(px), a.z, 1, 0, 1.2, 1 / 60);
    for (let i = 0; i < 60; i++) roll.step(a.f, w, 1 / 60, stopped);
    expect(roll.list.length).toBe(1);
    expect(Math.hypot(roll.list[0].vx, roll.list[0].vz)).toBeGreaterThan(1.5);
    a.f.locate(a.id);
    expect(a.f.arr[a.f.off + X] - a.x).toBeGreaterThan(1.2);
  });

  it('slows to a stop on gentle ground it holds on', () => {
    // 15°: 3.8 × (0.714 sin θ − 0.3 cos θ) = −0.40 m/s², so from 1.2 m/s about 1.8 m.
    const t = Math.tan((15 * Math.PI) / 180), slope = (x: number) => -t * (x - 1000);
    const a = rollingRock(world(slope)), w = open(slope), roll = new Roller(), stopped: number[] = [];
    const px = a.x - a.r - T.onFoot.radius - 0.01;
    roll.nudge(a.f, w, px, slope(px), a.z, 1, 0, 1.2, 1 / 60);
    for (let i = 0; i < 600 && roll.list.length; i++) roll.step(a.f, w, 1 / 60, stopped);
    expect(roll.list.length).toBe(0);
    a.f.locate(a.id);
    const moved = a.f.arr[a.f.off + X] - a.x;
    expect(moved).toBeGreaterThan(1.2);
    expect(moved).toBeLessThan(2.6);
  });
```

In `'lets a rock that touches a neighbour be pushed away from it, never into one'`, replace its first lines up to the
`expect(knee)` line with:

```ts
    const { f, id, x, z, r } = rollingRock(), w = open();
    f.locate(id);
    const own = f.arr[f.off + H];
    let knee = -1;
    for (let si = 46; si <= 54 && knee < 0; si++) for (let sk = 46; sk <= 54 && knee < 0; sk++) {
      const { data, ids } = f.liveSquare(si, sk, BIG);
      for (let i = 0; i < ids.length; i++) if (ids[i] !== id && data[i * STRIDE + H] >= Math.max(T.decor.step, own)) { knee = ids[i]; break; }
    }
    expect(knee).toBeGreaterThanOrEqual(0);
```

Replace the whole test `'rolls over a pebble but not a knee-high neighbour'` with:

```ts
  it('rolls over a piece lower than itself but not one as tall or taller (mountain decor design, 1)', () => {
    const { f, id, x, z, r } = rollingRock(), w = open();
    f.locate(id);
    const own = f.arr[f.off + H];
    let lower = -1, taller = -1;
    for (let si = 46; si <= 54; si++) for (let sk = 46; sk <= 54; sk++) for (const pass of [BIG, SMALL] as const) {
      const { data, ids } = f.liveSquare(si, sk, pass);
      for (let i = 0; i < ids.length; i++) {
        const h = data[i * STRIDE + H];
        if (ids[i] === id) continue;
        if (lower < 0 && h < own) lower = ids[i];
        else if (taller < 0 && h >= Math.max(T.decor.step, own)) taller = ids[i];
      }
    }
    expect(lower).toBeGreaterThanOrEqual(0);
    expect(taller).toBeGreaterThanOrEqual(0);
    const put = (n: number, ax: number) => {
      f.locate(n);
      const q = f.turnOf(n), reach = reachOf(f.arr, f.off);
      f.move(n, ax + r + reach + 0.1, z, q);
    };
    // The neighbour stands 10 cm clear of the rock's side; a 30 cm step towards it meets it.
    put(lower, x);
    expect(rollRoom(f, w, id, x + 0.3, z, 0, x, z)).toBe(true);
    f.move(lower, x + 100, z + 100, f.turnOf(lower));
    put(taller, x);
    expect(rollRoom(f, w, id, x + 0.3, z, 0, x, z)).toBe(false);
  });
```

- [ ] **Step 2: Run them and see them fail.**

Run: `npx vitest run tests/decor/roll.test.ts`
Expected: `gathers speed down ground steeper than it holds on` fails (the rock stops at `far` 4 m / slows), and
`rolls over a piece lower than itself…` fails on the first `rollRoom … toBe(true)` when the lower piece is a step
tall or more.

- [ ] **Step 3: Tuning.** In `src/data/tuning.ts` replace the `roll` line and its comment with:

```ts
    // Rolling (design, 4; mountain decor design, 1): m clear of the walker; a rolling ball's share of g sin θ down the
    // fall line (5/7); rolling resistance as a share of g cos θ (it holds on ground under about 23°); m/s it stops under
    // where the ground holds it, and m/s at most; m and s a roll lasts at most (a safety net); pieces rolling at once; m
    // per step; ground rise refused per step as a share of its radius.
    roll: { skin: 0.05, downhill: 0.714, resist: 0.3, stop: 0.05, top: 8, far: 1500, time: 240, max: 8, step: 0.05, rise: 0.3 },
```

- [ ] **Step 4: The field's rule for what blocks a roll.** In `src/decor/field.ts` replace:

```ts
  /**
   * Whether a piece of radius r moved from (x0, z0) to (x, z) runs into a live piece other than `skip`: one whose
   * footprint is within r of (x, z), at least a step tall, and nearer to it than it was at (x0, z0). Moving away from or along a piece it
   * already touches is free; moving into one is not.
   */
  overlapsCloser(x0: number, z0: number, x: number, z: number, r: number, skip: number): boolean {
    for (const id of this.near(x, z, r, this.ids)) {
      // Pieces under the walker's step-over height are rolled over.
      if (id === skip || !this.locate(id) || this.arr[this.off + H] < D.step) continue;
```

with:

```ts
  /**
   * Whether a piece of radius r moved from (x0, z0) to (x, z) runs into a live piece other than `skip`: one whose
   * footprint is within r of (x, z), at least `over` tall, and nearer to it than it was at (x0, z0). Moving away from
   * or along a piece it already touches is free; moving into one is not.
   */
  overlapsCloser(x0: number, z0: number, x: number, z: number, r: number, skip: number, over: number = D.step): boolean {
    for (const id of this.near(x, z, r, this.ids)) {
      // Pieces lower than `over` are rolled over (the walker's step, or a rolling piece's own height).
      if (id === skip || !this.locate(id) || this.arr[this.off + H] < over) continue;
```

- [ ] **Step 5: The roll.** Replace `src/decor/roll.ts` with:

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
 * rise × its radius, has ground under it, and nothing solid, no decor as tall as it or taller (lower decor it rolls
 * over: mountain decor design, 1) and not the walker touch its footprint.
 */
export function rollRoom(field: DecorField, w: RollWorld, id: number, x: number, z: number, fromY: number, x0 = NaN, z0 = NaN): boolean {
  if (!field.locate(id)) return false;
  const r = field.arr[field.off + R], h = field.arr[field.off + H], y = field.world.height(x, z);
  if (y - fromY > RL.rise * r) return false;
  if (w.solid(x, y - 0.3, z) <= 0) return false;
  for (const [c, s] of ROUND) {
    // Over the ground at each point of its rim, so a slope it lies on is not a wall.
    const px = x + c * r * 0.95, pz = z + s * r * 0.95, gy = field.world.height(px, pz);
    if (!(w.solid(px, gy + 0.1, pz) <= 0) || !(w.solid(px, gy + h * 0.6, pz) <= 0)) return false;
  }
  // Coming from (x0, z0): a neighbour it already touches only blocks a step towards it.
  if (field.overlapsCloser(x0, z0, x, z, r, id, Math.max(D.step, h))) return false;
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
      if (d < 1e-6 || (ox * dx + oz * dz) / d < 0.3 || (py >= a[o + Y] + a[o + H] - 0.1 && d < a[o + R] + O.radius && py > field.world.height(px, pz) + 0.15)) continue;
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

  /**
   * Rolls each rolling piece on by dt (mountain decor design, 1): down the fall line it gains downhill × g sin θ,
   * against its way it loses resist × g cos θ, and it goes no faster than top. It stops slower than stop on ground that
   * holds it (downhill × tan θ no more than resist), with no room for its next step, or past far or time; those that
   * stop settle (one change each), are listed in `stopped` and leave.
   */
  step(field: DecorField, w: RollWorld, dt: number, stopped: number[]): void {
    stopped.length = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const l = this.list[i];
      if (!field.locate(l.id) || !field.live(l.id)) {
        field.settle(l.id);
        this.list.splice(i, 1);
        continue;
      }
      const x = field.arr[field.off + X], z = field.arr[field.off + Z], hw = field.world, g = w.gravity;
      // The ground's rise over a metre each way (tan θ along x and z), and the cosine of its slope.
      const gx = hw.height(x + 0.5, z) - hw.height(x - 0.5, z), gz = hw.height(x, z + 0.5) - hw.height(x, z - 0.5);
      const tan = Math.hypot(gx, gz), cos = 1 / Math.sqrt(1 + tan * tan);
      // Down the fall line: (gx, gz) / tan θ × sin θ is (gx, gz) × cos θ.
      l.vx -= g * RL.downhill * gx * cos * dt;
      l.vz -= g * RL.downhill * gz * cos * dt;
      const v = Math.hypot(l.vx, l.vz), slowed = Math.min(RL.top, Math.max(0, v - g * RL.resist * cos * dt));
      if (v > 0) {
        l.vx *= slowed / v;
        l.vz *= slowed / v;
      }
      l.time += dt;
      const want = slowed * dt;
      const got = want > 0 ? this.slide(field, w, l.id, l.vx * dt, l.vz * dt, l.q) : 0;
      l.dist += got;
      const holds = RL.downhill * tan <= RL.resist;
      if ((slowed < RL.stop && holds) || got < want * 0.999 || l.dist >= RL.far || l.time >= RL.time) {
        stopped.push(l.id);
        this.list.splice(i, 1);
        field.settle(l.id);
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
      if (!rollRoom(field, w, id, nx, nz, fromY, x, z)) break;
      x = nx;
      z = nz;
      moved += len / n;
    }
    if (moved <= 0) return 0;
    turn(q, mz / len, -mx / len, moved / r);
    // Quiet: the renderer follows it each step, the rest hear of it once, when it settles.
    field.move(id, x, z, q, true);
    return moved;
  }
}
```

- [ ] **Step 6: Run the focused tests, all decor tests and the type check.**

Run: `npx vitest run tests/decor/roll.test.ts` — Expected: all pass.
Run: `npx vitest run tests/decor` — Expected: all pass.
Run: `npx tsc --noEmit` — Expected: no errors (nothing else reads `roll.slow`).

- [ ] **Step 7: Commit.**

```
git add src/data/tuning.ts src/decor/field.ts src/decor/roll.ts tests/decor/roll.test.ts
git commit -m "fix(decor): a kicked rock rolls on down steep ground and stops where it levels out"
```

---

## Task 2: A long roll builds the squares on its way and stays solid where it goes

**Files:** `src/data/tuning.ts`, `src/decor/field.ts`, `src/decor/roll.ts`, `tests/decor/field.test.ts`, `tests/decor/roll.test.ts`

**Interfaces:**
- Consumes: Task 1's `Roller`, `rollRoom`, `T.decor.roll`; `DecorField.work`, `build` (private), `queue` (private).
- Produces:
  - `T.decor.roll.ahead = 1` (s).
  - `DecorField.indexedAt(x: number, z: number): boolean`
  - `DecorField.request(x: number, z: number): boolean`
  - `DecorField.settle(id)` reports two changes for a roll longer than `T.decor.square`.
  - `DecorField` index: `insert`/`remove` without closures, emptied lists reused (`spare`, at most 256).

- [ ] **Step 1: Write the failing tests.** Add to `tests/decor/field.test.ts`, inside `describe('DecorField …')`:

```ts
  it('builds the square a rolling piece asks for first, and says which squares are indexed (mountain decor design, 1)', () => {
    const f = new DecorField(world());
    f.want(1010, 1010, 0);
    expect(f.indexedAt(1010, 1010)).toBe(true);
    expect(f.indexedAt(1510, 1510)).toBe(false);
    expect(f.indexedAt(-5, 10)).toBe(false);
    expect(f.request(1510, 1510)).toBe(true);
    expect(f.request(-5, 10)).toBe(false);
    expect(f.request(10, 4005)).toBe(false);
    f.work(1000);
    expect(f.indexedAt(1510, 1510)).toBe(true);
    const { data, ids } = f.liveSquare(75, 75, BIG);
    expect(ids.length).toBeGreaterThan(0);
    expect(f.near(data[X], data[Z], 0.01, []).includes(ids[0])).toBe(true);
  });

  it('finds a piece moved through many index cells only where it is now', () => {
    const { f, id } = setup();
    f.locate(id);
    const x0 = f.arr[f.off + X], z0 = f.arr[f.off + Z], q = f.turnOf(id);
    for (let k = 1; k <= 200; k++) f.move(id, x0 + k * 0.5, z0, q, true);
    expect(f.near(x0, z0, 0.01, []).includes(id)).toBe(false);
    expect(f.near(x0 + 50, z0, 0.01, []).includes(id)).toBe(false);
    expect(f.near(x0 + 100, z0, 0.01, []).includes(id)).toBe(true);
    const m = mid(f, id);
    expect(m.x).toBeCloseTo(x0 + 100, 3);
    expect(f.solidAt(m.x, m.y, m.z)).toBe(true);
  });
```

Add to `tests/decor/roll.test.ts` (imports: add `Y` to the `shape` import and `type DecorWorld` is already there):

```ts
/** A 35° slope falling along +x from x 1000 to 1150, then flat at −105 m. */
const fall = (x: number) => -0.7 * (Math.min(1150, x) - 1000);
/** The slope's world, a landing area keeping it bare from about x 1018 to 1420 near z 1010 (no decor in the way down). */
const mountain = (): DecorWorld => ({ ...world(fall), pads: [{ x: 1222, z: 1010, radius: 200 }] });

/** A rolling rock just uphill of the bare ground, with nothing as tall as it (no piece, no wreck) in its way to x 1200. */
function downhillRock(): { f: DecorField; id: number; x: number; z: number; r: number; h: number } {
  const f = new DecorField(mountain()), seen: number[] = [], cands: { id: number; x: number; z: number; r: number; h: number }[] = [];
  f.want(1010, 1010, 0);
  for (let si = 49; si <= 51; si++) for (let sk = 49; sk <= 51; sk++) for (const pass of [BIG, SMALL] as const) {
    const { data, ids } = f.liveSquare(si, sk, pass);
    for (let i = 0; i < ids.length; i++) {
      const o = i * STRIDE;
      if (Math.abs(data[o + Z] - 1010) > 20 || !rolls(f, ids[i])) continue;
      cands.push({ id: ids[i], x: data[o + X], z: data[o + Z], r: data[o + R], h: data[o + H] });
    }
  }
  cands.sort((a, b) => b.x - a.x);
  const clear = (c: (typeof cands)[number]): boolean => {
    for (let px = c.x; px <= 1200; px += 0.25) for (const n of f.near(px, c.z, c.r, seen)) {
      if (n === c.id) continue;
      f.locate(n);
      if (f.arr[f.off + H] >= Math.max(T.decor.step, c.h)) return false;
    }
    return true;
  };
  const c = cands.find(clear);
  if (!c) throw new Error('no rolling rock with a clear way down');
  return { f, ...c };
}

/** Kicks it down the slope and runs the roll (and the field's building) until it stops, two minutes at most. */
function kickDown(c: ReturnType<typeof downhillRock>, w: RollWorld): Roller {
  const roll = new Roller(), stopped: number[] = [], px = c.x - c.r - T.onFoot.radius - 0.01;
  roll.nudge(c.f, w, px, fall(px), c.z, 1, 0, 1.2, 1 / 60);
  expect(roll.list.length).toBe(1);
  for (let i = 0; i < 60 * 120 && roll.list.length; i++) {
    roll.step(c.f, w, 1 / 60, stopped);
    c.f.work(50);
  }
  return roll;
}

describe('a long roll (mountain decor design, 1)', () => {
  it('rolls all the way down a long steep slope and stops where the ground levels out, on the ground', () => {
    const c = downhillRock(), changes: number[][] = [];
    c.f.onChange = (x0, z0, x1, z1) => changes.push([x0, z0, x1, z1]);
    const roll = kickDown(c, open(fall));
    expect(roll.list.length).toBe(0);
    c.f.locate(c.id);
    const x = c.f.arr[c.f.off + X], y = c.f.arr[c.f.off + Y], z = c.f.arr[c.f.off + Z];
    // Down 150 m of slope at up to 8 m/s, then 8² / (2 × 1.14) = 28 m on the flat.
    expect(x).toBeGreaterThan(1160);
    expect(x).toBeLessThan(1200);
    expect(z).toBeCloseTo(c.z, 3);
    expect(y).toBeCloseTo(-105, 3);
    expect(c.f.solidAt(x, y + 0.05, z)).toBe(true);
    expect(c.f.near(c.x, c.z, 0.01, []).includes(c.id)).toBe(false);
    // Two changes, each round one end of the roll, not the box between.
    expect(changes.length).toBe(2);
    for (const [x0, , x1] of changes) expect(x1 - x0).toBeLessThan(2);
  });

  it('stops at the edge of the loaded ground', () => {
    const c = downhillRock();
    const w: RollWorld = { solid: (x, y) => (x > 1100 ? NaN : y - fall(x) < 0 ? 1 : -1), gravity: 3.8, body: null };
    const roll = kickDown(c, w);
    expect(roll.list.length).toBe(0);
    c.f.locate(c.id);
    const x = c.f.arr[c.f.off + X];
    expect(x + c.r * 0.95).toBeLessThanOrEqual(1100 + 1e-3);
    expect(x + c.r * 0.95).toBeGreaterThan(1099.9);
  });

  it('stops against a piece as tall as itself, and rolls over a lower one without moving it', () => {
    const c = downhillRock();
    let low = -1, tall = -1;
    for (let si = 49; si <= 51; si++) for (let sk = 49; sk <= 51; sk++) for (const pass of [BIG, SMALL] as const) {
      const { data, ids } = c.f.liveSquare(si, sk, pass);
      for (let i = 0; i < ids.length; i++) {
        const h = data[i * STRIDE + H];
        if (ids[i] === c.id) continue;
        if (low < 0 && h < c.h) low = ids[i];
        else if (tall < 0 && h >= Math.max(T.decor.step, c.h)) tall = ids[i];
      }
    }
    expect(low).toBeGreaterThanOrEqual(0);
    expect(tall).toBeGreaterThanOrEqual(0);
    c.f.move(low, 1060, c.z, c.f.turnOf(low));
    c.f.move(tall, 1100, c.z, c.f.turnOf(tall));
    c.f.locate(tall);
    const reach = reachOf(c.f.arr, c.f.off);
    kickDown(c, open(fall));
    c.f.locate(c.id);
    const gap = 1100 - c.f.arr[c.f.off + X];
    expect(gap).toBeGreaterThan(reach + c.r - 1e-3);
    expect(gap).toBeLessThan(reach + c.r + 0.06);
    expect(c.f.state.moved.get(low)).toMatchObject({ x: 1060, z: c.z });
  });
});
```

- [ ] **Step 2: Run them and see them fail.**

Run: `npx vitest run tests/decor/field.test.ts tests/decor/roll.test.ts`
Expected: TypeScript errors / failures: `indexedAt` and `request` do not exist; the long roll stops where the indexed
squares end (x about 1040) and reports one 160 m change.

- [ ] **Step 3: Tuning.** In `src/data/tuning.ts` extend the `roll` comment and line:

```ts
    // Rolling (design, 4; mountain decor design, 1): m clear of the walker; a rolling ball's share of g sin θ down the
    // fall line (5/7); rolling resistance as a share of g cos θ (it holds on ground under about 23°); m/s it stops under
    // where the ground holds it, and m/s at most; m and s a roll lasts at most (a safety net); pieces rolling at once; m
    // per step; ground rise refused per step as a share of its radius; s ahead it asks for the square it will be in.
    roll: { skin: 0.05, downhill: 0.714, resist: 0.3, stop: 0.05, top: 8, far: 1500, time: 240, max: 8, step: 0.05, rise: 0.3, ahead: 1 },
```

- [ ] **Step 4: The field.** In `src/decor/field.ts`:

Under `const D = T.decor, G = D.game;` add:

```ts
/** Emptied index cell lists kept for reuse, at most. */
const SPARE = 256;
```

After `private readonly rolling = new Map<number, Float32Array>();` add:

```ts
  /** Emptied index cell lists, reused so a long roll through new cells makes no garbage. */
  private readonly spare: number[][] = [];
```

After the `ready(si, sk)` method add:

```ts
  /** Whether the square holding (x, z) is built and indexed: its pieces are solid. False off the planet. */
  indexedAt(x: number, z: number): boolean {
    const S = D.square, n = perSide(this.world), i = Math.floor(x / S), k = Math.floor(z / S);
    if (i < 0 || k < 0 || i >= n || k >= n) return false;
    return this.squares.get(squareOf(this.world, i, k))?.indexed === true;
  }

  /**
   * Asks for the square holding (x, z) first in the queue, so the next work() builds and indexes it: a rolling piece's
   * way (mountain decor design, 1). False off the planet; true when it is indexed or asked for.
   */
  request(x: number, z: number): boolean {
    const S = D.square, n = perSide(this.world), i = Math.floor(x / S), k = Math.floor(z / S);
    if (i < 0 || k < 0 || i >= n || k >= n) return false;
    const sq = squareOf(this.world, i, k);
    if (this.squares.get(sq)?.indexed) return true;
    const at = this.queue.indexOf(sq);
    if (at === 0) return true;
    if (at > 0) this.queue.splice(at, 1);
    this.queue.unshift(sq);
    return true;
  }
```

Replace the `settle` method with:

```ts
  /**
   * A rolling piece stopped: its roll is saved and reported as one change, from where it began to where it is; a roll
   * longer than a square as two, round each end (mountain decor design, 1), never the box between.
   */
  settle(id: number): void {
    const from = this.rolling.get(id);
    if (!from) return;
    this.rolling.delete(id);
    this.state.revision++;
    const now = this.movedData.get(id);
    if (!now) return this.changed(from);
    if (Math.hypot(now[X] - from[X], now[Z] - from[Z]) > D.square) {
      this.changed(from);
      this.changed(now);
      return;
    }
    const both = new Float32Array(2 * STRIDE);
    both.set(from);
    both.set(now, STRIDE);
    this.changed(both);
  }
```

Replace the three methods `cells`, `insert` and `remove` with:

```ts
  /** Adds a piece to each index cell its footprint touches. Allocates nothing once the spare lists are warm. */
  private insert(id: number): void {
    if (!this.locate(id)) return;
    const a = this.arr, o = this.off, r = reachOf(a, o), c = G.index;
    const i1 = Math.floor((a[o + X] + r) / c), k0 = Math.floor((a[o + Z] - r) / c), k1 = Math.floor((a[o + Z] + r) / c);
    for (let i = Math.floor((a[o + X] - r) / c); i <= i1; i++) for (let k = k0; k <= k1; k++) {
      const key = cellKey(i, k);
      let l = this.index.get(key);
      if (!l) {
        l = this.spare.pop() ?? [];
        this.index.set(key, l);
      }
      if (!l.includes(id)) l.push(id);
    }
  }

  /** Takes a piece out of each index cell its footprint touches; an emptied cell's list is kept for reuse. */
  private remove(id: number): void {
    if (!this.locate(id)) return;
    const a = this.arr, o = this.off, r = reachOf(a, o), c = G.index;
    const i1 = Math.floor((a[o + X] + r) / c), k0 = Math.floor((a[o + Z] - r) / c), k1 = Math.floor((a[o + Z] + r) / c);
    for (let i = Math.floor((a[o + X] - r) / c); i <= i1; i++) for (let k = k0; k <= k1; k++) {
      const key = cellKey(i, k), l = this.index.get(key);
      if (!l) continue;
      const at = l.indexOf(id);
      if (at < 0) continue;
      // The last into its place: no new array, as splice would make.
      l[at] = l[l.length - 1];
      l.length--;
      if (l.length) continue;
      this.index.delete(key);
      if (this.spare.length < SPARE) this.spare.push(l);
    }
  }
```

- [ ] **Step 5: The roll waits for squares.** Replace `src/decor/roll.ts` with Task 1's file with these changes:

Replace the `ROUND` constant with:

```ts
/** Eight points round a rim, (cos, sin) pairs: read by index so a step makes no iterator. */
const RIM = Float64Array.from({ length: 16 }, (_, i) => (i % 2 ? Math.sin : Math.cos)((Math.floor(i / 2) * Math.PI) / 4));
```

and in `rollRoom` replace the rim loop with:

```ts
  for (let j = 0; j < 16; j += 2) {
    // Over the ground at each point of its rim, so a slope it lies on is not a wall.
    const px = x + RIM[j] * r * 0.95, pz = z + RIM[j + 1] * r * 0.95, gy = field.world.height(px, pz);
    if (!(w.solid(px, gy + 0.1, pz) <= 0) || !(w.solid(px, gy + h * 0.6, pz) <= 0)) return false;
  }
```

In `class Roller`, after `private readonly noBody …` add:

```ts
  /** The last slide stopped at a square not yet indexed (it waits for it), not at a wall. */
  private waited = false;
```

Replace the doc comment and body of `step` with:

```ts
  /**
   * Rolls each rolling piece on by dt (mountain decor design, 1): down the fall line it gains downhill × g sin θ,
   * against its way it loses resist × g cos θ, and it goes no faster than top. It asks for the square it will be in
   * `ahead` seconds on, and waits (keeping its speed) at one not yet indexed. It stops slower than stop on ground that
   * holds it (downhill × tan θ no more than resist), with no room for its next step, or past far or time; those that
   * stop settle (one change each, two for a long roll), are listed in `stopped` and leave.
   */
  step(field: DecorField, w: RollWorld, dt: number, stopped: number[]): void {
    stopped.length = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const l = this.list[i];
      if (!field.locate(l.id) || !field.live(l.id)) {
        field.settle(l.id);
        this.list.splice(i, 1);
        continue;
      }
      const x = field.arr[field.off + X], z = field.arr[field.off + Z], hw = field.world, g = w.gravity;
      // The ground's rise over a metre each way (tan θ along x and z), and the cosine of its slope.
      const gx = hw.height(x + 0.5, z) - hw.height(x - 0.5, z), gz = hw.height(x, z + 0.5) - hw.height(x, z - 0.5);
      const tan = Math.hypot(gx, gz), cos = 1 / Math.sqrt(1 + tan * tan);
      // Down the fall line: (gx, gz) / tan θ × sin θ is (gx, gz) × cos θ.
      l.vx -= g * RL.downhill * gx * cos * dt;
      l.vz -= g * RL.downhill * gz * cos * dt;
      const v = Math.hypot(l.vx, l.vz), slowed = Math.min(RL.top, Math.max(0, v - g * RL.resist * cos * dt));
      if (v > 0) {
        l.vx *= slowed / v;
        l.vz *= slowed / v;
      }
      l.time += dt;
      const want = slowed * dt;
      this.waited = false;
      const got = want > 0 ? this.slide(field, w, l.id, l.vx * dt, l.vz * dt, l.q) : 0;
      l.dist += got;
      // The square it will be in, asked for ahead so work() builds it before it gets there.
      if (field.locate(l.id)) field.request(field.arr[field.off + X] + l.vx * RL.ahead, field.arr[field.off + Z] + l.vz * RL.ahead);
      const holds = RL.downhill * tan <= RL.resist, blocked = got < want * 0.999 && !this.waited;
      if ((slowed < RL.stop && holds) || blocked || l.dist >= RL.far || l.time >= RL.time) {
        stopped.push(l.id);
        this.list.splice(i, 1);
        field.settle(l.id);
      }
    }
  }
```

Replace the loop in `slide` with:

```ts
    for (let k = 0; k < n; k++) {
      const nx = x + mx / n, nz = z + mz / n, fromY = field.world.height(x, z);
      // Into a square not yet indexed its pieces are not solid: ask for it and wait; off the planet it is a wall.
      if (!field.indexedAt(nx, nz)) {
        this.waited = field.request(nx, nz);
        break;
      }
      if (!rollRoom(field, w, id, nx, nz, fromY, x, z)) break;
      x = nx;
      z = nz;
      moved += len / n;
    }
```

- [ ] **Step 6: Run the focused tests, all decor tests and the type check.**

Run: `npx vitest run tests/decor/field.test.ts tests/decor/roll.test.ts` — Expected: all pass.
Run: `npx vitest run tests/decor` — Expected: all pass.
Run: `npx tsc --noEmit` — Expected: no errors.

- [ ] **Step 7: Commit.**

```
git add src/data/tuning.ts src/decor/field.ts src/decor/roll.ts tests/decor/field.test.ts tests/decor/roll.test.ts
git commit -m "fix(decor): a long roll builds the squares on its way and stays solid where it goes"
```

---

## Task 3: Crags and lava bombs

**Files:** `src/decor/kinds.ts`, `src/decor/themes.ts`, `src/decor/gen.ts`, `src/decor/hint.ts`,
`src/render/decorView.ts`, `tests/decor/kinds.test.ts`, `tests/decor/gen.test.ts`, `tests/decor/hint.test.ts`,
`tests/render/decorView.test.ts`

**Interfaces:**
- Consumes: `KINDS`, `THEMES`, `genPiece`, `box`, `BOX_W`, `decorHint`, `createDecorKit`, `groupYield`.
- Produces:
  - `KIND.crag = 14`, `KIND.bomb = 15`; `KINDS[14] = { name: 'Crag', big: 'A crag', prim: BOX, rockLook: false, material: WORLD, ores: [], rolls: false, colour: 0 }`; `KINDS[15] = { name: 'Lava bomb', big: 'A lava bomb', prim: DOME, rockLook: true, material: BASALT, ores: [], rolls: true, colour: 0x3a2f2a }`.
  - In `themes.ts`: `export const ANGULAR = 0, ROUNDED = 1, SLABS = 2, KNOBBLY = 3;` (rock), `export const FIN = 0, RIB = 1, LEDGE = 2, BLOCK = 3;` (crag), `export const CINDER = 3;` (bomb); `THEMES[KIND.crag]`, `THEMES[KIND.bomb]`.
  - `gen.ts`: `crag(r, th, out)` (private), `ACCENT` 16 entries.
  - A kind of colour 0 is drawn in its world's rock colour (`decorView`).

- [ ] **Step 1: Write the failing tests.**

`tests/decor/kinds.test.ts`: add `BASALT` is already imported; add imports `import { groupYield } from '../../src/decor/yield';`.
Replace the rolling test's expectation:

```ts
  it('rolls only rocks, ice boulders, impact glass, concretions, salt-stained ice and lava bombs', () => {
    expect(KINDS.filter((k) => k.rolls).map((k) => k.id).sort((a, b) => a - b))
      .toEqual([KIND.rock, KIND.iceBoulder, KIND.glass, KIND.concretion, KIND.stainedIce, KIND.bomb]);
  });
```

and add:

```ts
  it('adds crags and lava bombs for the mountains (mountain decor design, 4)', () => {
    expect(KINDS[KIND.crag]).toMatchObject({ name: 'Crag', big: 'A crag', prim: BOX, rockLook: false, rolls: false, colour: 0 });
    expect(KINDS[KIND.bomb]).toMatchObject({ name: 'Lava bomb', big: 'A lava bomb', prim: DOME, rockLook: true, rolls: true });
    expect(materialOf(KIND.crag, 'moon')).toBe(BRECCIA);
    expect(materialOf(KIND.bomb, 'moon')).toBe(BASALT);
    // x, y, z, r, h, lift, yaw, tilt, shade, kind, shape, group, size, cy.
    const crag = Float32Array.from([0, 0, 0, 2, 3, 0, 0, 0.5, 1, KIND.crag, 0, 0, 4, 0]);
    expect(groupYield(crag, 'moon', []).blocks).toEqual([{ material: BRECCIA, n: T.decor.maxBlocks }]);
    const bomb = Float32Array.from([0, 0, 0, 0.4, 0.35, 0, 0, 0.5, 1, KIND.bomb, 0, 0, 0.9, 0.1]);
    expect(groupYield(bomb, 'giant', []).blocks).toEqual([{ material: BASALT, n: 1 }]);
  });
```

`tests/decor/gen.test.ts`: add inside the `describe`:

```ts
  it('draws a crag as stacked layers of rock, each no wider than the one under it, its foot under the ground (mountain decor design, 4)', () => {
    for (let t = 0; t < 4; t++) for (let seed = 1; seed <= 6; seed++) {
      const g = draw(seed, KIND.crag, t, 4)[LOOK_OF[KIND.crag]], n = g.nv / 8, bands = THEMES[KIND.crag][t].bands;
      expect(n === bands || n === bands + 1, `theme ${t} seed ${seed}: ${n} layers`).toBe(true);
      let wx = Infinity, wz = Infinity, top = -Infinity;
      for (let k = 0; k < n; k++) {
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (let v = k * 8; v < k * 8 + 8; v++) {
          x0 = Math.min(x0, g.pos[v * 3]);
          x1 = Math.max(x1, g.pos[v * 3]);
          y0 = Math.min(y0, g.pos[v * 3 + 1]);
          y1 = Math.max(y1, g.pos[v * 3 + 1]);
          z0 = Math.min(z0, g.pos[v * 3 + 2]);
          z1 = Math.max(z1, g.pos[v * 3 + 2]);
        }
        expect(x1 - x0).toBeLessThanOrEqual(wx + 1e-6);
        expect(z1 - z0).toBeLessThanOrEqual(wz + 1e-6);
        expect(y0).toBeCloseTo(k === 0 ? -0.3 : top, 5);
        wx = x1 - x0;
        wz = z1 - z0;
        top = y1;
      }
      expect(top).toBeCloseTo(1, 5);
    }
  });
```

`tests/decor/hint.test.ts`: add `import { KINDS } from '../../src/decor/kinds';` (merge with the `KIND` import), change
`for (let k = 0; k < 14; k++)` to `for (let k = 0; k < KINDS.length; k++)`, and add:

```ts
  it('reads crags and lava bombs (mountain decor design, 4)', () => {
    expect(decorHint(KIND.crag, 3, 0, 0, ctx())).toBe('Crag: impact breccia harder than the slope round it, left standing as the slope wore back');
    expect(decorHint(KIND.bomb, 0.4, 0, 0, ctx({ typeId: 'giant' }))).toBe('Lava bomb: a blob of lava the volcano threw, cooled in the air. Basalt');
    expect(decorHint(KIND.stainedIce, 1, 0, 0, ctx({ typeId: 'ice' }))).toBe('Salt-stained ice: brine welled up through the chaos here and froze');
  });
```

`tests/render/decorView.test.ts`: replace the pool test's title and count:

```ts
  it('makes a pool of 100 shapes: per kind and theme, per side for geodes, two details for rock looks', () => {
    expect(kit.pool.size).toBe(100);
```

and add after it:

```ts
  it('paints crags in the world\'s rock colour, as rocks', () => {
    expect(kit.paint.base(KIND.crag)).toEqual(kit.paint.base(KIND.rock));
  });
```

- [ ] **Step 2: Run them and see them fail.**

Run: `npx vitest run tests/decor/kinds.test.ts tests/decor/gen.test.ts tests/decor/hint.test.ts tests/render/decorView.test.ts`
Expected: failures: `KIND.crag` / `KIND.bomb` undefined, pool 88.

- [ ] **Step 3: The kinds.** In `src/decor/kinds.ts` replace the `KIND` constant with:

```ts
/** Decor kind numbers, as a piece stores them (surface decor design, 2). A wind pillar is a stem and a cap. */
export const KIND = {
  rock: 0, meteorite: 1, iceBoulder: 2, iceSpike: 3, geode: 4, pillar: 5, pillarCap: 6, basalt: 7, vent: 8, wreck: 9,
  glass: 10, concretion: 11, sulfur: 12, stainedIce: 13, crag: 14, bomb: 15,
} as const;
```

and after the `stainedIce` row in `KINDS` add:

```ts
  // Mountain decor (mountain decor design, 4): a crag is a layered box of the world's rock standing out of a slope; a
  // lava bomb a blob of basalt the volcano threw.
  k(KIND.crag, 'Crag', 'A crag', BOX, false, WORLD, [], false, 0),
  k(KIND.bomb, 'Lava bomb', 'A lava bomb', DOME, true, BASALT, [], true, 0x3a2f2a),
```

Update the `colour` doc in `DecorKind`:

```ts
  /** Display colour; 0 for its world's rock colour (rocks, crags). */
  colour: number;
```

- [ ] **Step 4: The themes.** In `src/decor/themes.ts`, after `const WRECK: Four = …` add:

```ts
// Fins (tall, few layers narrowing fast), ribs (long and low), ledges (many flat layers), blocks (squat, cracked).
const CRAG: Four = [
  th({ bands: 3, cuts: 3, slender: 0.6 }), th({ bands: 3, cuts: 1, slender: 1.3 }),
  th({ bands: 5, slender: 1.6, cracks: 1 }), th({ bands: 2, slender: 1.1, cracks: 2 }),
];
// Bread-crust (cracked), spindle (drawn out), cow-pat (flattened), cinder (lumpy and pitted).
const BOMB: Four = [
  th({ lump: 0.06, cracks: 3, ay: [0.7, 0.85], az: [0.75, 0.9] }), th({ lump: 0.05, ay: [0.45, 0.6], az: [0.45, 0.6] }),
  th({ lump: 0.08, cracks: 1, ay: [0.3, 0.42], az: [0.8, 0.95] }), th({ lump: 0.16, freq: 3, pits: 8, ay: [0.6, 0.8] }),
];

/** Rock themes by name (mountain decor design, 3): scree and talus are angular, perched boulders rounded, layers slabs. */
export const ANGULAR = 0, ROUNDED = 1, SLABS = 2, KNOBBLY = 3;
/** Crag themes by name. */
export const FIN = 0, RIB = 1, LEDGE = 2, BLOCK = 3;
/** The lava bomb theme the small pass takes on volcanoes. */
export const CINDER = 3;
```

and replace the `THEMES` line with:

```ts
/** Each kind's four themes, in KIND order. */
export const THEMES: readonly Four[] = [ROCK, METEORITE, ICE, SPIKE, GEODE, PILLAR, ROCK, BASALT, VENT, WRECK, ROCK, CONCRETION, ROCK, ICE, CRAG, BOMB];
```

- [ ] **Step 5: The generator.** In `src/decor/gen.ts`:

Replace `ACCENT` with:

```ts
/**
 * Each kind's accent colour (display hex), in KIND order: what `acc` mixes toward. Frost on ice, rust on meteorites,
 * concretions and lava bombs, pale strata on pillars, crust on vents and sulfur, salt stain on stained ice.
 */
export const ACCENT: readonly number[] = [
  0x2e2b28, 0x7a4326, 0xffffff, 0xffffff, 0x8f8a84, 0xd8b896, 0xe8e2d6, 0x5c6168, 0xf2e7a0, 0x3d434a, 0x55606e, 0x8a4b2a, 0xfff6c8, 0x7a4a2a,
  0x2e2b28, 0x8a3b22,
];
```

In `rockLook` replace the `spots` line with:

```ts
  const spots = kind === KIND.meteorite || kind === KIND.sulfur ? 0.5 : kind === KIND.bomb ? 0.35 : 0;
```

After the `basalt` function add:

```ts
/**
 * A crag (mountain decor design, 4): the theme's bands, or one more, layers of rock stacked as boxes from y −0.3 (its
 * foot, sunk into the slope) to 1, each narrower than the one under it by the theme's cuts and shifted within it, each
 * its own tone (strata); a cracked theme darkens every other layer. Inside its unit box: x ±1, z ±BOX_W. 8 vertices a layer.
 */
function crag(r: () => number, th: Theme, out: GeoOut): void {
  const v0 = out.nv, i0 = out.ni, n = th.bands + (r() < 0.5 ? 0 : 1), step = 1.3 / n;
  let y = -0.3, hx = 0.97 + 0.03 * r(), hz = BOX_W * (0.85 + 0.15 * r()), cx = 0, cz = 0;
  for (let k = 0; k < n; k++) {
    const top = k === n - 1 ? 1 : -0.3 + step * (k + 1) + step * 0.5 * (r() - 0.5);
    const tone = 0.8 + 0.3 * r() - (th.cracks > 0 && k % 2 === 1 ? 0.15 : 0);
    box(out, cx - hx, y, cz - hz, cx + hx, top, cz + hz, tone);
    y = top;
    // The next layer narrower, shifted but inside this one.
    const nx = hx * (1 - 0.04 * th.cuts - 0.06 * r()), nz = hz * (1 - 0.02 * th.cuts - 0.04 * r());
    cx += (hx - nx) * (2 * r() - 1);
    cz += (hz - nz) * (2 * r() - 1);
    hx = nx;
    hz = nz;
  }
  out.normals(v0, i0);
}
```

In `genPiece`'s `switch`, before `default`, add:

```ts
    case KIND.crag: return crag(r, th, out);
```

- [ ] **Step 6: The lines.** In `src/decor/hint.ts`, in `decorHint`'s `switch`, replace the `default` line with:

```ts
    case KIND.crag: return `Crag: ${lower(MATERIALS[WORLD_ROCK[c.typeId]].name)} harder than the slope round it, left standing as the slope wore back`;
    case KIND.bomb: return 'Lava bomb: a blob of lava the volcano threw, cooled in the air. Basalt';
    default: return 'Salt-stained ice: brine welled up through the chaos here and froze';
```

- [ ] **Step 7: The colour.** In `src/render/decorView.ts` `createDecorKit`, replace the `bases` line with:

```ts
  const bases = KINDS.map((k) => (k.colour === 0 ? rock : srgbToLinear(k.colour))), accents = ACCENT.map(srgbToLinear);
```

and the pool comment with `// The pool: per kind, one shape per theme (and per side for geodes), detail 0 and 1 for rock looks (100 in all).`

- [ ] **Step 8: Run the focused tests, all decor tests and the type check.**

Run: `npx vitest run tests/decor/kinds.test.ts tests/decor/gen.test.ts tests/decor/hint.test.ts tests/render/decorView.test.ts` — Expected: all pass (the generator's every-kind tests now cover crags and bombs: inside the box, top at 1, foot at least 0.8 wide, distinct seeds).
Run: `npx vitest run tests/decor` — Expected: all pass.
Run: `npx tsc --noEmit` — Expected: no errors.

- [ ] **Step 9: Commit.**

```
git add src/decor/kinds.ts src/decor/themes.ts src/decor/gen.ts src/decor/hint.ts src/render/decorView.ts tests/decor/kinds.test.ts tests/decor/gen.test.ts tests/decor/hint.test.ts tests/render/decorView.test.ts
git commit -m "feat(decor): crags of layered rock and lava bombs, for the mountains"
```

---

## Task 4: Which mountain a cell is part of, and how it looks

**Files:** `src/data/tuning.ts`, `src/decor/mountain.ts` (new), `tests/decor/mountain.test.ts` (new)

**Interfaces:**
- Consumes: `landformModule(id).inside(l, x, z)` (`src/landforms`), `Landform`, `LandformId`, `TALUS`, `ss`, `KIND`, Task 3's theme names.
- Produces (`src/decor/mountain.ts`):
  - `export const FLAT = 0, STEEP = 1, CRAGGY = 2, VOLCANIC = 3, LAYERED = 4; export type Family = …`
  - `export const FAMILY_OF: Readonly<Partial<Record<LandformId, Family>>>`
  - `export type Inside = (l: Landform, x: number, z: number) => boolean; export const insideByRegistry: Inside`
  - `export function mountainsNear(all: readonly Landform[], cx: number, cz: number, half: number): Landform[]`
  - `export function familyAt(near: readonly Landform[], x: number, z: number, slope: number, material: number, ux: number, uz: number, inside: Inside = insideByRegistry): Family`
  - `export interface CellLook { kind: number; rockTheme: number; smallTheme: number; thick: number; boulderTheme: number; bury: readonly [number, number]; boulderLo: number; crags: number; cragThemes: readonly [number, number] }`
  - `export function newLook(): CellLook; export function cellLook(fam: Family, material: number, slope: number, crest: boolean, out: CellLook): CellLook`
  - `T.decor.mountain = { steep: 25, steepest: 50, thick: [0.75, 0.5], probe: 6, crest: 0.8, foot: 15, crag: 10, craggy: 1.5, fallen: 6, perch: 1.5, perchBury: [0, 0.05], talusBury: [0.05, 0.15] }`

- [ ] **Step 1: Write the failing tests.** Create `tests/decor/mountain.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { KIND } from '../../src/decor/kinds';
import {
  CRAGGY, FAMILY_OF, FLAT, LAYERED, STEEP, VOLCANIC, cellLook, familyAt, mountainsNear, newLook, type Family, type Inside,
} from '../../src/decor/mountain';
import { ANGULAR, BLOCK, CINDER, FIN, LEDGE, RIB, ROUNDED, SLABS } from '../../src/decor/themes';
import { REGOLITH, TALUS } from '../../src/geology/materials';
import type { Landform, LandformId } from '../../src/landforms/types';

const M = T.decor.mountain, B = T.decor.boulders;
const lf = (id: LandformId, x = 0, z = 0, radius = 300): Landform => ({ id, x, z, radius, size: 100, angle: 0, seed: 1, data: [] });
/** Inside within half its radius of its middle. */
const half: Inside = (l, x, z) => Math.hypot(x - l.x, z - l.z) < l.radius / 2;
const at = (fam: Family, material: number, slope: number, crest: boolean) => ({ ...cellLook(fam, material, slope, crest, newLook()) });

describe('mountain ground (mountain decor design, 2)', () => {
  it('sorts the mountain landforms into three kinds and leaves the rest out', () => {
    expect(FAMILY_OF).toEqual({
      ridges: CRAGGY, doubleRidge: CRAGGY, blades: CRAGGY, spires: CRAGGY, volcano: VOLCANIC, caldera: VOLCANIC,
      mesas: LAYERED, plateau: LAYERED, faultCliff: LAYERED,
    });
  });

  it('keeps the mountain landforms that can reach a square, its foot reach included', () => {
    const all = [lf('volcano', 1000, 1000), lf('crater', 1000, 1000), lf('ridges', 2000, 2000), lf('mesas', 1330, 1000), lf('plateau', 1340, 1000)];
    expect(mountainsNear(all, 1010, 1010, 10).map((l) => l.id)).toEqual(['volcano', 'mesas']);
  });

  it('is the last mountain landform the cell is inside, whatever its slope', () => {
    const v = lf('volcano'), s = lf('spires'), p = lf('plateau');
    expect(familyAt([v], 10, 0, 5, REGOLITH, 0, 0, half)).toBe(VOLCANIC);
    expect(familyAt([v, s], 10, 0, 5, REGOLITH, 0, 0, half)).toBe(CRAGGY);
    expect(familyAt([s, p], 10, 0, 5, REGOLITH, 0, 0, half)).toBe(LAYERED);
  });

  it('counts any ground of 25° or more, and talus, as steep', () => {
    expect(familyAt([], 0, 0, 24.9, REGOLITH, 0, 0, half)).toBe(FLAT);
    expect(familyAt([], 0, 0, M.steep, REGOLITH, 0, 0, half)).toBe(STEEP);
    expect(familyAt([], 0, 0, 10, TALUS, 0, 0, half)).toBe(STEEP);
    expect(familyAt([lf('volcano')], 200, 0, 10, REGOLITH, 0, 0, half)).toBe(FLAT);
  });

  it('gives steep ground and talus the mountain 15 m uphill of it: a fault cliff\'s foot is the cliff\'s', () => {
    const c = lf('faultCliff');
    // 160 m from its middle: outside; 15 m toward it: inside.
    expect(familyAt([c], 160, 0, 30, REGOLITH, -M.foot, 0, half)).toBe(LAYERED);
    expect(familyAt([c], 160, 0, 10, TALUS, -M.foot, 0, half)).toBe(LAYERED);
    expect(familyAt([c], 160, 0, 10, REGOLITH, -M.foot, 0, half)).toBe(FLAT);
    expect(familyAt([c], 160, 0, 30, REGOLITH, M.foot, 0, half)).toBe(STEEP);
  });

  it('asks the landform itself by default', () => {
    // A volcano is inside its whole circle.
    expect(familyAt([lf('volcano', 0, 0, 300)], 250, 0, 5, REGOLITH, 0, 0)).toBe(VOLCANIC);
  });
});

describe('the look of mountain ground (mountain decor design, 3)', () => {
  it('leaves open ground as it was', () => {
    expect(at(FLAT, REGOLITH, 10, false)).toEqual({
      kind: KIND.rock, rockTheme: -1, smallTheme: -1, thick: 1, boulderTheme: -1, bury: B.bury, boulderLo: 1, crags: 0, cragThemes: [FIN, RIB],
    });
  });

  it('covers volcanoes in lava bombs, cinder in the small pass, and nothing else', () => {
    const l = at(VOLCANIC, TALUS, 35, true);
    expect([l.kind, l.rockTheme, l.smallTheme, l.boulderTheme, l.thick, l.crags, l.boulderLo]).toEqual([KIND.bomb, -1, CINDER, -1, 1, 0, 1]);
  });

  it('gives steep ground angular scree, thicker the steeper, and crags', () => {
    const lo = at(STEEP, REGOLITH, 25, false), hi = at(STEEP, REGOLITH, 50, false);
    expect([lo.kind, lo.rockTheme, lo.smallTheme, lo.boulderTheme]).toEqual([KIND.rock, ANGULAR, ANGULAR, ANGULAR]);
    expect(lo.thick).toBeCloseTo(0.75, 6);
    expect(hi.thick).toBeCloseTo(1.25, 6);
    expect(lo.crags).toBe(M.crag);
    expect(lo.cragThemes).toEqual([FIN, RIB]);
    expect(at(CRAGGY, REGOLITH, 30, false).crags).toBe(M.crag * M.craggy);
    expect(at(STEEP, REGOLITH, 24, false).crags).toBe(0);
  });

  it('perches big rounded boulders on crests, barely buried', () => {
    const l = at(STEEP, REGOLITH, 30, true);
    expect([l.boulderTheme, l.boulderLo, l.crags]).toEqual([ROUNDED, M.perch, 0]);
    expect(l.bury).toEqual(M.perchBury);
  });

  it('piles angular blocks on talus, with fallen blocks under layered mountains', () => {
    const s = at(CRAGGY, TALUS, 30, false), l = at(LAYERED, TALUS, 30, false);
    expect([s.boulderTheme, s.crags]).toEqual([ANGULAR, 0]);
    expect(s.bury).toEqual(M.talusBury);
    expect([l.rockTheme, l.boulderTheme, l.crags]).toEqual([SLABS, ANGULAR, M.fallen]);
    expect(l.cragThemes).toEqual([BLOCK, BLOCK]);
  });

  it('lays layered mountains in slabs, ledges and cap blocks', () => {
    const side = at(LAYERED, REGOLITH, 30, false), top = at(LAYERED, REGOLITH, 30, true);
    expect([side.rockTheme, side.smallTheme, side.boulderTheme, side.crags]).toEqual([SLABS, SLABS, SLABS, M.crag]);
    expect(side.cragThemes).toEqual([LEDGE, BLOCK]);
    expect([top.boulderTheme, top.crags]).toEqual([SLABS, M.crag]);
    expect(top.cragThemes).toEqual([BLOCK, BLOCK]);
  });
});
```

- [ ] **Step 2: Run it and see it fail.**

Run: `npx vitest run tests/decor/mountain.test.ts`
Expected: fails to import `src/decor/mountain`.

- [ ] **Step 3: Tuning.** In `src/data/tuning.ts`, after the `look` line inside `decor`, add:

```ts
    // Mountain decor (mountain decor design, 2 and 3): degrees from which ground is steep and at which scree is
    // thickest; scree's multiplier at steep and its rise to steepest; m the slope is probed round a cell's middle, m a
    // crest stands over the probes' mean, m uphill a steep or talus cell looks for the mountain it belongs to; crags
    // per hectare on steep mountain ground (times craggy on ridges, blades and spires), fallen blocks per hectare on a
    // layered mountain's talus; the smallest perched boulder, m; the buried share of perched boulders and talus blocks.
    mountain: {
      steep: 25, steepest: 50, thick: [0.75, 0.5], probe: 6, crest: 0.8, foot: 15, crag: 10, craggy: 1.5, fallen: 6,
      perch: 1.5, perchBury: [0, 0.05], talusBury: [0.05, 0.15],
    },
```

- [ ] **Step 4: The module.** Create `src/decor/mountain.ts`:

```ts
import { TUNING as T } from '../data/tuning';
import { TALUS } from '../geology/materials';
import { landformModule } from '../landforms';
import type { Landform, LandformId } from '../landforms/types';
import { ss } from './density';
import { KIND } from './kinds';
import { ANGULAR, BLOCK, CINDER, FIN, LEDGE, RIB, ROUNDED, SLABS } from './themes';

const M = T.decor.mountain, B = T.decor.boulders;

/** What mountain ground a cell is (mountain decor design, 2): none, any steep ground, and the three kinds of mountain. */
export const FLAT = 0, STEEP = 1, CRAGGY = 2, VOLCANIC = 3, LAYERED = 4;
export type Family = typeof FLAT | typeof STEEP | typeof CRAGGY | typeof VOLCANIC | typeof LAYERED;

/** The landforms that are mountains, by the look they get. */
export const FAMILY_OF: Readonly<Partial<Record<LandformId, Family>>> = {
  ridges: CRAGGY, doubleRidge: CRAGGY, blades: CRAGGY, spires: CRAGGY,
  volcano: VOLCANIC, caldera: VOLCANIC,
  mesas: LAYERED, plateau: LAYERED, faultCliff: LAYERED,
};

/** Whether (x, z) counts as on a landform. */
export type Inside = (l: Landform, x: number, z: number) => boolean;
/** The landform's own test, the one the viewer labels with. */
export const insideByRegistry: Inside = (l, x, z) => landformModule(l.id).inside(l, x, z);

/** The mountain landforms whose circle, with a foot's reach, can reach the square of half side `half` round (cx, cz). */
export function mountainsNear(all: readonly Landform[], cx: number, cz: number, half: number): Landform[] {
  return all.filter((l) => {
    if (FAMILY_OF[l.id] === undefined) return false;
    const reach = l.radius + half + M.foot;
    return Math.abs(l.x - cx) <= reach && Math.abs(l.z - cz) <= reach;
  });
}

/**
 * The family of the cell at (x, z) (design, 2): the last of `near` (placement order) it is inside; a steep (`slope`
 * of steep or more) or talus cell also takes one it is inside at (x + ux, z + uz), its uphill point. Otherwise steep
 * or talus ground is STEEP and the rest FLAT. Draws no randoms.
 */
export function familyAt(near: readonly Landform[], x: number, z: number, slope: number, material: number, ux: number, uz: number,
  inside: Inside = insideByRegistry): Family {
  const reach = slope >= M.steep || material === TALUS;
  let fam: Family = FLAT;
  for (const l of near) {
    const f = FAMILY_OF[l.id];
    if (f === undefined) continue;
    if (inside(l, x, z) || (reach && inside(l, x + ux, z + uz))) fam = f;
  }
  return fam === FLAT && reach ? STEEP : fam;
}

/**
 * What a cell's draws become (design, 3): the kind its rocks and boulders are; the theme of its big-pass rocks, its
 * small pass and its boulders (−1: the area's); the small pass's multiplier; its boulders' buried share and smallest
 * size; crags per hectare and the two themes they are drawn from.
 */
export interface CellLook {
  kind: number;
  rockTheme: number;
  smallTheme: number;
  thick: number;
  boulderTheme: number;
  bury: readonly [number, number];
  boulderLo: number;
  crags: number;
  cragThemes: readonly [number, number];
}

const FIN_RIB = [FIN, RIB] as const, LEDGE_BLOCK = [LEDGE, BLOCK] as const, BLOCKS = [BLOCK, BLOCK] as const;

export const newLook = (): CellLook => ({
  kind: KIND.rock, rockTheme: -1, smallTheme: -1, thick: 1, boulderTheme: -1, bury: B.bury, boulderLo: 1, crags: 0, cragThemes: FIN_RIB,
});

/** The look of a cell of family `fam`, its top `material`, its `slope` in degrees, on a crest or not, into `out`. */
export function cellLook(fam: Family, material: number, slope: number, crest: boolean, out: CellLook): CellLook {
  out.kind = fam === VOLCANIC ? KIND.bomb : KIND.rock;
  out.rockTheme = out.smallTheme = out.boulderTheme = -1;
  out.thick = 1;
  out.bury = B.bury;
  out.boulderLo = 1;
  out.crags = 0;
  out.cragThemes = FIN_RIB;
  if (fam === FLAT) return out;
  // Volcanoes: lava bombs for every rock, cinder for the small pass, nothing else.
  if (fam === VOLCANIC) {
    out.smallTheme = CINDER;
    return out;
  }
  const layered = fam === LAYERED;
  out.rockTheme = out.smallTheme = out.boulderTheme = layered ? SLABS : ANGULAR;
  // Scree thicker the steeper.
  out.thick = M.thick[0] + M.thick[1] * ss(M.steep, M.steepest, slope);
  if (material === TALUS) {
    // Talus at the foot: big angular blocks; under a layered mountain, fallen blocks of it too.
    out.boulderTheme = ANGULAR;
    out.bury = M.talusBury;
    if (layered) {
      out.crags = M.fallen;
      out.cragThemes = BLOCKS;
    }
  } else if (crest) {
    // Perched boulders on crests; cap blocks on layered ones.
    out.boulderTheme = layered ? SLABS : ROUNDED;
    out.bury = M.perchBury;
    out.boulderLo = M.perch;
    if (layered) {
      out.crags = M.crag;
      out.cragThemes = BLOCKS;
    }
  } else if (slope >= M.steep) {
    out.crags = M.crag * (fam === CRAGGY ? M.craggy : 1);
    out.cragThemes = layered ? LEDGE_BLOCK : FIN_RIB;
  }
  return out;
}
```

- [ ] **Step 5: Run the focused tests, all decor tests and the type check.**

Run: `npx vitest run tests/decor/mountain.test.ts` — Expected: all pass.
Run: `npx vitest run tests/decor` — Expected: all pass.
Run: `npx tsc --noEmit` — Expected: no errors.

- [ ] **Step 6: Commit.**

```
git add src/data/tuning.ts src/decor/mountain.ts tests/decor/mountain.test.ts
git commit -m "feat(decor): which mountain a cell belongs to, and the look that gives it"
```

---

## Task 5: Mountain decor in the scatter

**Files:** `src/data/tuning.ts`, `src/decor/scatter.ts`, `tests/decor/scatter.test.ts`, `tests/decor/themes.test.ts`,
`tests/decor/worlds.test.ts`

**Interfaces:**
- Consumes: Task 4's `FLAT`, `Family`, `familyAt`, `mountainsNear`, `cellLook`, `newLook`, `T.decor.mountain`; Task 3's
  `KIND.crag`, `KIND.bomb`, `THEMES`, theme names; `BOX_W`.
- Produces:
  - `scatterSquare(w: DecorWorld, si: number, sk: number, pass: Pass, looks = true): Float32Array` (`looks` false: the plain look, for tests).
  - A crag piece: `x, y` (lowest ground under its footprint), `z, r` (half length), `h` (from y to its top), lift 0,
    yaw (along the contour), tilt 0.5, shade, `KIND.crag`, `shapeCode(0, theme)`, its own group, size `max(2r, h)`, cy = y.
  - `T.decor.gen = 4`.

- [ ] **Step 1: Write the failing tests.** In `tests/decor/themes.test.ts` replace the version test with:

```ts
  it('raises the scatter version to 4 (mountain decor design, 6)', () => {
    expect(T.decor.gen).toBe(4);
  });
```

In `tests/decor/scatter.test.ts` change the imports to:

```ts
import { describe, expect, it } from 'vitest';
import type { PlanetTypeId } from '../../src/data/planetTypes';
import { TUNING as T } from '../../src/data/tuning';
import { KIND } from '../../src/decor/kinds';
import { BIG, SMALL, SMALL_BASE, scatterSquare, type DecorWorld, type Pass } from '../../src/decor/scatter';
import { GROUP, H, KIND_AT, LIFT, SHAPE, SIZE, STRIDE, X, Y, YAW, Z } from '../../src/decor/shape';
import { ANGULAR, BLOCK, CINDER, FIN, RIB, ROUNDED, SLABS } from '../../src/decor/themes';
import { BASALT, ICE, REGOLITH, SANDSTONE, TALUS } from '../../src/geology/materials';
import { landformModule, registerLandform } from '../../src/landforms';
import type { Landform } from '../../src/landforms/types';
import { WORLD_LOOKS } from '../../src/render/presets';
```

(keep any names the file already imported and still uses), and add after the `area` helper:

```ts
/** A world on a plane falling along +x at `deg` degrees (the moon by default, no landforms). */
const slope = (deg: number, typeId: PlanetTypeId = 'moon', material = REGOLITH, over: Partial<DecorWorld> = {}): DecorWorld => {
  const t = Math.tan((deg * Math.PI) / 180);
  return flat(typeId, material, { site: (x) => ({ material, slope: deg, height: -t * x }), height: (x) => -t * x, ...over });
};
/** Every piece of one pass over n × n squares from square (i0, i0), a row of STRIDE numbers each. */
function rows(w: DecorWorld, pass: Pass, looks = true, i0 = 50, n = 5): number[][] {
  const out: number[][] = [];
  for (let i = i0; i < i0 + n; i++) for (let k = i0; k < i0 + n; k++) {
    const a = scatterSquare(w, i, k, pass, looks);
    for (let o = 0; o < a.length; o += STRIDE) out.push(Array.from(a.subarray(o, o + STRIDE)));
  }
  return out;
}
const themeIn = (p: number[]): number => Math.floor(p[SHAPE] / 2) & 3;
```

and add a new `describe` at the end of the file:

```ts
describe('mountain decor (mountain decor design, 2 to 6)', () => {
  it('makes the same pieces as before on flat ground', () => {
    for (const w of [flat('storm'), flat('giant', BASALT), flat('moon')]) for (const pass of [BIG, SMALL] as const) {
      expect(scatterSquare(w, 50, 50, pass)).toEqual(scatterSquare(w, 50, 50, pass, false));
    }
  });

  it('gives steep ground angular rocks and scree, and crags along the contour standing out of the slope', () => {
    const w = slope(35), all = [...rows(w, BIG), ...rows(w, SMALL)];
    const rocks = all.filter((p) => p[KIND_AT] === KIND.rock), crags = all.filter((p) => p[KIND_AT] === KIND.crag);
    expect(rocks.length).toBeGreaterThan(100);
    expect(rocks.every((p) => themeIn(p) === ANGULAR)).toBe(true);
    expect(crags.length).toBeGreaterThanOrEqual(3);
    for (const c of crags) {
      const ground = -Math.tan((35 * Math.PI) / 180) * c[X];
      expect(Math.abs(c[YAW] - Math.PI / 2)).toBeLessThanOrEqual(0.31);
      expect(c[Y]).toBeLessThan(ground);
      expect(c[Y] + c[H]).toBeGreaterThanOrEqual(ground + 1.2 - 1e-3);
      expect([FIN, RIB]).toContain(themeIn(c));
    }
  });

  it('thickens scree with the slope', () => {
    const n = (deg: number) => rows(slope(deg), SMALL).length;
    expect(n(45) / n(30)).toBeGreaterThan(1.3);
  });

  it('keeps about as many pieces on steep ground as the plain look', () => {
    const w = slope(35), n = (looks: boolean) => rows(w, BIG, looks).length + rows(w, SMALL, looks).length;
    const r = n(true) / n(false);
    expect(r).toBeGreaterThan(0.85);
    expect(r).toBeLessThan(1.1);
  });

  it('covers a volcano in lava bombs, cinder in the small pass, and no crags', () => {
    const volcano: Landform = { id: 'volcano', x: 1050, z: 1050, radius: 500, size: 200, angle: 0, seed: 1, data: [0, 30, 10] };
    const w = slope(30, 'giant', REGOLITH, { landforms: [volcano] }), big = rows(w, BIG), small = rows(w, SMALL);
    const kinds = new Set([...big, ...small].map((p) => p[KIND_AT]));
    expect(kinds.has(KIND.rock)).toBe(false);
    expect(kinds.has(KIND.crag)).toBe(false);
    expect(big.filter((p) => p[KIND_AT] === KIND.bomb).length).toBeGreaterThan(10);
    const cinder = small.filter((p) => p[KIND_AT] === KIND.bomb);
    expect(cinder.length).toBeGreaterThan(100);
    expect(cinder.every((p) => themeIn(p) === CINDER)).toBe(true);
  });

  it('lays a layered mountain in slabs, with fallen blocks on the talus at its foot', () => {
    const real = landformModule('plateau');
    registerLandform({ ...real, inside: (l, x, z) => Math.hypot(x - l.x, z - l.z) < l.radius });
    try {
      const plateau: Landform = { id: 'plateau', x: 1080, z: 1080, radius: 500, size: 100, angle: 0, seed: 1, data: [3] };
      const w = slope(30, 'moon', TALUS, { landforms: [plateau] }), big = rows(w, BIG, true, 50, 8), small = rows(w, SMALL, true, 50, 8);
      const crags = big.filter((p) => p[KIND_AT] === KIND.crag);
      expect(crags.length).toBeGreaterThanOrEqual(1);
      expect(crags.every((p) => themeIn(p) === BLOCK)).toBe(true);
      expect(small.filter((p) => p[KIND_AT] === KIND.rock).every((p) => themeIn(p) === SLABS)).toBe(true);
      expect(big.filter((p) => p[KIND_AT] === KIND.rock).every((p) => themeIn(p) === SLABS || themeIn(p) === ANGULAR)).toBe(true);
    } finally {
      registerLandform(real);
    }
  });

  it('perches big rounded boulders on a crest and nowhere off it', () => {
    const ridge = (x: number) => -Math.abs(x - 1010);
    const w = flat('moon', REGOLITH, { site: (x) => ({ material: REGOLITH, slope: 45, height: ridge(x) }), height: ridge });
    const perched = rows(w, BIG, true, 49, 3).filter((p) => p[KIND_AT] === KIND.rock && themeIn(p) === ROUNDED);
    expect(perched.length).toBeGreaterThan(0);
    for (const p of perched) {
      expect(Math.abs(p[X] - 1010)).toBeLessThanOrEqual(5.01);
      expect(p[SIZE]).toBeGreaterThanOrEqual(T.decor.mountain.perch - 1e-6);
    }
  });
});
```

In `tests/decor/worlds.test.ts` (a named changed expectation: a lava bomb is a volcano's rock), replace the `seen`
line with:

```ts
    // A lava bomb is a volcano's rock (mountain decor design, 3).
    const seen: Set<number>[] = at.slice(0, 3).map((s) => new Set(disc(w, s.x, s.z, 150).map((p) => (p.kind === KIND.bomb ? KIND.rock : p.kind))));
```

- [ ] **Step 2: Run them and see them fail.**

Run: `npx vitest run tests/decor/scatter.test.ts tests/decor/themes.test.ts`
Expected: the version test fails (3), the mountain tests fail (no crags, no bombs, `looks` ignored). The flat-ground
test passes already (it pins today's output).

- [ ] **Step 3: Tuning.** In `src/data/tuning.ts` replace the `gen` line with:

```ts
    gen: 4,                  // scatter version, saved with the changes: raise it with any change here that moves pieces (4: mountain decor)
```

- [ ] **Step 4: The scatter.** In `src/decor/scatter.ts`:

Replace the imports from `./kinds` and `./shape` with:

```ts
import { KIND } from './kinds';
import { FLAT, cellLook, familyAt, mountainsNear, newLook, type Family } from './mountain';
import { BOX_W, GROUP, STRIDE, rockDome } from './shape';
```

Replace the doc and signature of `scatterSquare` with:

```ts
/**
 * The pieces of square (si, sk) in one pass: STRIDE floats each, deterministic from the seed, square and pass. With
 * `looks` (the game's way) mountain ground gets its own decor (mountain decor design, 3); without it, the plain look.
 */
export function scatterSquare(w: DecorWorld, si: number, sk: number, pass: Pass, looks = true): Float32Array {
```

Replace `  const out = new Out();` with:

```ts
  const out = new Out();
  // The mountains that can reach this square, and a look reused cell to cell.
  const M = D.mountain, peaks = looks ? mountainsNear(w.landforms, cxm, czm, S / 2) : [], look = newLook();
```

Replace the `rockPiece` comment and its first two lines with:

```ts
  /** A rock-look piece of size d with a share f buried; u (0 to 1) picks its axes within its theme: `th`, or its area's when −1. */
  const rockPiece = (x: number, z: number, d: number, f: number, yaw: number, tilt: number, shade: number, u: number, kind: number, lift = 0, th = -1): number => {
    const theme = th >= 0 ? th : themeAt(w.seed, x, z), dome = rockDome(d, f, rockAxesFor(kind, theme, u)), y = w.height(x, z);
```

Replace `rockKind` with:

```ts
  /** n rock-look pieces of a kind over the cell at (cx, cz), sizes by the law from lo to hi, buried f0 to f1, of a theme (−1: the area's). */
  const rockKind = (cx: number, cz: number, kind: number, e: number, lo: number, hi: number, f0: number, f1: number, exp: number = a, theme = -1) => {
    for (let i = 0, n = count(rand, e); i < n; i++) {
      const x = cx + (rand() - 0.5) * C, z = cz + (rand() - 0.5) * C, d = lawSize(rand(), lo, hi, exp), f = f0 + (f1 - f0) * rand();
      const yaw = rand() * TAU, tilt = rand(), shade = 0.75 + 0.5 * rand(), u = rand();
      if (!bare(x, z)) rockPiece(x, z, d, f, yaw, tilt, shade, u, kind, 0, theme);
    }
  };
  /**
   * A crag in the cell at (cx, cz) (mountain decor design, 3): one of two themes; 3 to 8 m long along the slope's
   * contour (the ground rising (gx, gz) a metre), give or take 17°; standing from the lowest ground under its
   * footprint, so its uphill side is buried, 1.2 to 4.7 m out of the slope at its middle.
   */
  const cragAt = (cx: number, cz: number, themes: readonly [number, number], gx: number, gz: number): void => {
    const x = cx + (rand() - 0.5) * C, z = cz + (rand() - 0.5) * C, theme = themes[rand() < 0.5 ? 0 : 1], ct = THEMES[KIND.crag][theme];
    const r = 1.5 + 2.5 * skew(rand(), 1 / ct.slender), tall = 1.2 + 3.5 * skew(rand(), ct.slender), shade = 0.8 + 0.4 * rand(), spin = rand();
    if (bare(x, z)) return;
    const yaw = (Math.hypot(gx, gz) > 0.05 ? Math.atan2(-gx, -gz) : spin * TAU) + (spin - 0.5) * 0.6;
    const c = Math.cos(yaw), s = Math.sin(yaw), half = r * BOX_W, mid = w.height(x, z);
    let y = mid;
    for (let j = 0; j < 4; j++) {
      // Corner (lx, lz) of its box in the world (the inverse of inPiece's turn).
      const lx = j & 1 ? r : -r, lz = j & 2 ? half : -half;
      y = Math.min(y, w.height(x + lx * c + lz * s, z - lx * s + lz * c));
    }
    const h = mid - y + tall;
    out.push(x, y, z, r, h, 0, yaw, 0.5, shade, KIND.crag, shapeCode(0, theme), out.n, Math.max(2 * r, h), y);
  };
```

Replace these lines of the cell loop:

```ts
    // The ceiling (design, 3): past it every rock and boulder in the cell is kept with the same chance (both passes).
    const keep = Math.min(1, (D.cap * C * C) / Math.max(1e-9, per1m * allShare * ha + boulders));
    rockKind(cx, cz, KIND.rock, per1m * passShare * ha * keep, lo, hi, 0.15, 0.45);
    if (pass === BIG) rockKind(cx, cz, KIND.rock, boulders * keep, 1, style.maxSize, B.bury[0], B.bury[1], B.exp);
```

with:

```ts
    // The ceiling (design, 3): past it every rock and boulder in the cell is kept with the same chance (both passes).
    const ceil = (D.cap * C * C) / Math.max(1e-9, per1m * allShare * ha + boulders), keep = Math.min(1, ceil);
    // Mountain ground (mountain decor design, 2): the slope's way and a crest from the ground 6 m round the middle, the
    // family from the landforms there and uphill. No random draws, so flat ground makes today's pieces.
    let fam: Family = FLAT, gx = 0, gz = 0, crest = false;
    if (looks && (peaks.length > 0 || s.slope >= M.steep || m === TALUS)) {
      const P = M.probe, hm = w.height(cx, cz), he = w.height(cx + P, cz), hw = w.height(cx - P, cz), hn = w.height(cx, cz + P), hs = w.height(cx, cz - P);
      gx = (he - hw) / (2 * P);
      gz = (hn - hs) / (2 * P);
      const g = Math.hypot(gx, gz), up = g > 1e-6 ? M.foot / g : 0;
      fam = familyAt(peaks, cx, cz, s.slope, m, gx * up, gz * up);
      crest = hm - (he + hw + hn + hs) / 4 > M.crest;
    }
    const L = cellLook(fam, m, s.slope, crest, look), rocks = per1m * passShare * ha;
    // Scree thicker the steeper, never past the ceiling.
    rockKind(cx, cz, L.kind, pass === SMALL ? rocks * Math.min(keep * L.thick, ceil) : rocks * keep, lo, hi, 0.15, 0.45, a,
      pass === SMALL ? L.smallTheme : L.rockTheme);
    if (pass === BIG) {
      // Crags take boulders' places one for one, so the count stays as it was.
      const cragE = Math.min(boulders, L.crags * ha) * keep;
      rockKind(cx, cz, L.kind, boulders * keep - cragE, Math.min(L.boulderLo, style.maxSize), style.maxSize, L.bury[0], L.bury[1], B.exp, L.boulderTheme);
      if (cragE > 0) for (let i = 0, n = count(rand, cragE); i < n; i++) cragAt(cx, cz, L.cragThemes, gx, gz);
    }
```

- [ ] **Step 5: Run the focused tests, all decor tests and the type check.**

Run: `npx vitest run tests/decor/scatter.test.ts tests/decor/themes.test.ts` — Expected: all pass.
Run: `npx vitest run tests/decor` — Expected: all pass, `worlds.test.ts` included (its counts and budgets hold: the
small pass never passes the ceiling, crags replace boulders).
Run: `npx tsc --noEmit` — Expected: no errors.

- [ ] **Step 6: Commit.**

```
git add src/data/tuning.ts src/decor/scatter.ts tests/decor/scatter.test.ts tests/decor/themes.test.ts tests/decor/worlds.test.ts
git commit -m "feat(decor): mountains get scree, talus, crags and perched boulders, a look for each kind of mountain"
```

---

## Task 6: Mountain decor on generated worlds, and what it costs

**Files:** `tests/decor/worlds.test.ts`

**Interfaces:**
- Consumes: `scatterSquare(…, looks)`, the test file's `worldOf`, `disc`, `spots`.
- Produces: `disc(w, x, z, r, passes = [BIG, SMALL], looks = true)`; three tests.

- [ ] **Step 1: Write the tests.** In `tests/decor/worlds.test.ts` replace `disc` with:

```ts
/** Every piece of the passes whose middle is within r of (x, z); `looks` false for the plain look. */
function disc(w: DecorWorld, x: number, z: number, r: number, passes: readonly Pass[] = [BIG, SMALL], looks = true): Piece[] {
  const S = T.decor.square, out: Piece[] = [];
  for (let si = Math.floor((x - r) / S); si <= Math.floor((x + r) / S); si++) for (let sk = Math.floor((z - r) / S); sk <= Math.floor((z + r) / S); sk++) {
    if (si < 0 || sk < 0 || si * S >= w.size || sk * S >= w.size) continue;
    for (const pass of passes) {
      const a = scatterSquare(w, si, sk, pass, looks);
      for (let o = 0; o < a.length; o += STRIDE) {
        if (Math.hypot(a[o + X] - x, a[o + Z] - z) > r) continue;
        out.push({ x: a[o + X], z: a[o + Z], size: a[o + SIZE], tall: a[o + H] + a[o + LIFT], kind: a[o + KIND_AT] });
      }
    }
  }
  return out;
}
```

Add `import type { Landform } from '../../src/landforms/types';` and, at the end of the file:

```ts
/** The first of the giant's seeds with a volcano and a ridge whose middle is clear of every volcano and caldera. */
function giantMountains(): { w: DecorWorld; volcano: Landform; ridge: Landform } {
  for (const seed of [11, 1004]) {
    const w = worldOf(seed, 'giant'), volcano = w.landforms.find((l) => l.id === 'volcano');
    const ridge = w.landforms.find((l) => l.id === 'ridges'
      && !w.landforms.some((v) => (v.id === 'volcano' || v.id === 'caldera') && Math.hypot(v.x - l.x, v.z - l.z) < v.radius));
    if (volcano && ridge) return { w, volcano, ridge };
  }
  throw new Error('no giant with a volcano and a clear ridge');
}

describe('mountain decor on generated worlds (mountain decor design, 3, 5 and 7)', () => {
  it('giant: lava bombs on a volcano, crags on a ridge', () => {
    const { w, volcano: v, ridge } = giantMountains();
    // Halfway from the volcano's middle toward the planet's.
    const d = Math.hypot(w.size / 2 - v.x, w.size / 2 - v.z) || 1, k = Math.min(1, (0.5 * v.radius) / d);
    const on = disc(w, v.x + (w.size / 2 - v.x) * k, v.z + (w.size / 2 - v.z) * k, 40);
    const bombs = on.filter((p) => p.kind === KIND.bomb).length, rocks = on.filter((p) => p.kind === KIND.rock).length;
    expect(bombs).toBeGreaterThan(20);
    expect(bombs).toBeGreaterThan(rocks);
    const crags = disc(w, ridge.x, ridge.z, 60, [BIG]).filter((p) => p.kind === KIND.crag).length;
    expect(crags).toBeGreaterThanOrEqual(1);
    console.log(`giant: ${bombs} lava bombs and ${rocks} rocks on the volcano's flank; ${crags} crags within 60 m of a ridge's middle`);
  });

  it('giant: about as many pieces as the plain look at typical spots', () => {
    const w = worldOf(11, 'giant'), at = spots(w, 6);
    let now = 0, plain = 0;
    for (const s of at) {
      now += disc(w, s.x, s.z, 40).length;
      plain += disc(w, s.x, s.z, 40, [BIG, SMALL], false).length;
    }
    console.log(`giant: ${now} pieces in six 40 m discs with mountain looks, ${plain} without`);
    expect(now / plain).toBeGreaterThan(0.7);
    expect(now / plain).toBeLessThan(1.1);
  });

  it('giant: the scatter costs little more on mountain ground', () => {
    const { w, ridge } = giantMountains(), S = T.decor.square, i0 = Math.floor(ridge.x / S) - 3, k0 = Math.floor(ridge.z / S) - 3;
    const ms = (looks: boolean): number => {
      const t0 = performance.now();
      for (let i = i0; i < i0 + 6; i++) for (let k = k0; k < k0 + 6; k++) {
        scatterSquare(w, i, k, BIG, looks);
        scatterSquare(w, i, k, SMALL, looks);
      }
      return (performance.now() - t0) / 36;
    };
    ms(false);
    const plain = Math.min(ms(false), ms(false)), mountain = Math.min(ms(true), ms(true));
    console.log(`giant: a square ${plain.toFixed(2)} ms plain, ${mountain.toFixed(2)} ms with mountain looks`);
    expect(mountain).toBeLessThanOrEqual(plain * 1.3 + 0.2);
  });
});
```

- [ ] **Step 2: Run them.**

Run: `npx vitest run tests/decor/worlds.test.ts`
Expected: all pass, with the three log lines. These pin Tasks 4 and 5 on real planets; if the count ratio is outside
0.7 to 1.1, the fix is in `T.decor.mountain.thick` (not the test), and the design's section 5 numbers are updated to
the logged ones.

- [ ] **Step 3: All decor tests and the type check.**

Run: `npx vitest run tests/decor` — Expected: all pass.
Run: `npx tsc --noEmit` — Expected: no errors.

- [ ] **Step 4: Commit.**

```
git add tests/decor/worlds.test.ts
git commit -m "test(decor): mountain decor on generated giants, its count and its cost"
```
