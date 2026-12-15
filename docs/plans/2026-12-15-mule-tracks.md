# The mule moves like a tracked vehicle — implementation plan

**Goal:** the pack mule stops snapping round and starting or stopping dead. It turns on the spot at a steady rate when
the way is far off (45°/s empty down to 25°/s at the 10 t limit), curves while driving with the outer track faster and
slows for sharp turns, eases away and to a stop (0 to full speed in 1 s empty, 2 s full) and slows in time for
waypoints, drops and you. It backs up to a point up to 3 m behind it instead of turning round twice, and lines up for a
climb with the same turn. On the drawn mule the tread links run round each track at that track's speed and each side's
road wheels turn with it, and the flipper arms' links do the same.

**Architecture:** a new pure module, `src/game/muleDrive.ts` (no Three.js, no solidity), holds the motion. Its
`Tracks` class keeps the speed, the turning-on-the-spot and reversing states, each track's speed and how far each has
run, and works out each step's move: the heading after a turn limited to the turn rate, the speed after an
acceleration limit, and the distance along that heading, with the braking for a stop point or a waypoint built in.
There are also small load-scaled limits (`turnRate`, `accel`, `topSpeed`, `stopReach`, `cornerSpeed`). In
`src/game/mule.ts` the steering keeps choosing a way, but it no longer moves along it: `tryMove` gives way to
`tryWay`, which looks ahead its stopping distance, has `Tracks` plan the move and checks the footprint where that move
ends. The climb's lining up uses `Tracks.pivot`, a climb rolls the tracks along its path, and falling stops them.
`src/game/muleModel.ts` gives the tracks rounded ends, one tread mesh per belt (each track and each arm) whose vertices
are moved round the belt, and hub bars on the wheels. The session draws them with `setTracks`.

**Tech Stack:** TypeScript, Three.js 0.171, Vite, Vitest.

**Spec:** [docs/design/mule-tracks.md](../design/mule-tracks.md) (binding), with the approved storyboard
`docs/storyboards/mule-tracks-mockup.html` (1A weighty turning, 2A moving tread and spinning wheels, no dust). It must
keep [docs/design/mule-path.md](../design/mule-path.md) working (route, replanning, waiting, stuck, the climb).

## Global Constraints

- Nothing about how the work was produced, anywhere: not in commits, code, comments or docs; no `Co-Authored-By`
  or "Generated with" lines; no folders named after tools.
- Stage files by name (`git add <file> <file>`); never `git add -A` or `git add .`.
- Commit messages in the repo's style: `feat(game): ...`, `fix(game): ...`, `docs: ...`.
- Every number that is behaviour goes in `src/data/tuning.ts` under `gear`, with a comment (Task 1 adds them all).
  Numeric-method constants (a settling share, a landing tolerance) stay in code under a "Numeric method, not
  behaviour" comment, as `mule.ts` already does. Model shapes (link counts and sizes, hub bars) stay in the model
  file.
- `muleDrive.ts` and `mule.ts` never import Three.js.
- No per-frame allocation: `Tracks` holds only numbers and writes its results into its own fields. `Mule.step`
  (`drive`, `tryWay`, `place`, `coast`, `lookFrom`) allocates nothing. `MuleModel.setTracks` rewrites the tread
  meshes' existing position arrays in place, loops by index and returns at once when nothing changed.
  `Session.drawMule` allocates nothing.
- No lights or material variants during play. Everything new on the model (the track end rollers, the tread meshes,
  the hub bars) is built with the mule at load from its own `dark` and `grey` materials, and is in the scene (shown)
  when `PlanetScene.warmShaders()` runs. There is no `InstancedMesh` and no texture.
- The planner, the route following, waiting, the stuck rule and the climb keep their behaviour. Only how the mule moves
  between them changes.
- The full test suite runs **once**, at the end of the last code task (Task 4). Each task's steps run only its focused
  test files plus `npx tsc --noEmit -p .`.
- Real-GPU browser checks only in Chrome started with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` (never
  swiftshader). Frames hold 60 with vsync on.

## Plan rulings

Where the spec is silent or had to be read: the decision, then why.

1. Plan ruling: the motion lives in a new pure module, `src/game/muleDrive.ts`: a `Tracks` class plus the load-scaled
   limits. `mule.ts` only asks it for each step's move and checks the ground there — `mule.ts` is already about 1200
   lines, and kept apart like this, the turn, speed, stopping and reversing rules can be tested in free space without
   solidity fixtures.
2. Plan ruling: the steering still chooses the way: the same candidates (the direct heading, the kept steering heading,
   then 20°/40°/60°/90°/135°/180° either side), the same kept heading and side flips. Each way must pass its look
   (ruling 6). `Tracks.plan` then turns the heading toward it by at most the turn rate × the step's time and moves only
   along the heading it then faces. That move is checked with `passable()` at the pose it ends in. If it is refused,
   the mule goes straight on without turning; if that is refused too, it turns on the spot (stopping); if nothing
   works, the steering tries the next candidate. It moves only once a check passes, and a step cut short by the
   budget changes nothing and carries over — the spec's "it moves only along the heading it actually faces", inside
   the existing checks and budgets.
3. Plan ruling: the turning law. When the way is more than `muleTurnPivot` (45°) off, it slows to a stop (still turning
   at the rate as it slows) and then turns on the spot at the full rate until it faces the way. A half turn is
   therefore exactly 180° / rate: 4 s empty, 7.2 s at the limit. Within 45° it turns while driving, at a share of the
   rate in proportion to how far off it is (the full rate at `muleTurnFull`, 30°, and beyond), and its speed is cut by
   `muleCurveSlow` × that share, so a full-rate turn is driven at half speed. Small corrections cost almost no speed,
   and the sharper the turn, the slower it goes. Below a tenth of the rate (a numeric settling share) the heading lands
   exactly on the way.
4. Plan ruling: everything scales linearly with the load's share of the 10 t limit: the turn rate (45→25°/s), the top
   speed (2→1 m/s, as now) and the time to full speed (1→2 s). Acceleration = top speed / that time, and braking uses
   the same figure — the spec's numbers at both ends.
5. Plan ruling: stopping distances. A stop point is passed to `drive` as a point and a `keep`: the 4 m circle round
   you, a climb's start, the end of a route that cannot reach you, or an escape spot. The mule goes no faster than
   lets it still stop within the room left after this step's move (v·dt + v²/2a ≤ room), never goes past it, and once
   within 1 mm (`ARRIVE`, numeric) and slow enough to stop in one step, it goes the rest of the way and stops. With
   `keep` 0 it lands on the point exactly, so escapes and climb starts land exactly as they do now. A waypoint on the
   way is passed at `cornerSpeed` for the turn the route makes there. Past 45° that is 0: it brakes to a stop at the
   reach circle (`mulePathReach`, where the waypoint counts as reached) and turns on the spot. For the waypoint before
   a climb it brakes to the point itself, so the braking carries on unbroken when that waypoint gives way to the
   climb's leg. It comes to rest (speed 0) at a climb's start before lining up.
6. Plan ruling: drops and walls the steering finds are seen in time by a look ahead. Each way is first looked at as
   far along it as the mule needs to stop from top speed (`stopReach`: v²/2a plus one step's move, about 1.03 m, or
   less if the stop point is nearer). That look allows the climb and drop it would allow standing there, carried on
   along the slope where it stands (the plane's rise along the way × the look's length). If that look fails but the
   old one-step look passes, the way is still taken, but only as fast as it can stop within that step: it creeps up
   to what it saw. So what is passable, where it waits at a rim, what it climbs and how it steers all stay exactly as
   now, while every refusal is seen soon enough to brake. In open ground it costs no extra solidity calls: the move's
   check reads columns the look has already remembered.
7. Plan ruling: the exceptions to smooth speed. A move the look did not cover (curving past a corner) that is refused
   stops it dead, as hitting something would. Falling, being buried and the escape search stop it dead. A step that
   only holds (settling, out of budget) keeps its speed for the next. Staying (G) slows it to a stop rather than
   stopping it dead.
8. Plan ruling: reversing. When the point it drives at is at most `muleReverse` (3 m) away and within 45° of straight
   behind, and it is not moving forward, it reverses: it faces away from the way, so the same candidates and checks
   are made with the footprint facing back. It reverses at `muleReverseSpeed` (half) of its speed, and keeps reversing
   while the point stays within 3 m and less than a right angle off straight back. A point farther off is reached by
   turning round. This applies to every point it drives at — you (a point 2 m beyond the 4 m keep), waypoints, a
   climb's start, an escape spot — the spec's "a point behind it".
9. Plan ruling: lining up for a climb uses `Tracks.pivot` at `turnRate(load)`. `muleTurnRate` becomes the 45°/s empty
   rate (the 90°/s for lining up goes) and `muleTurnRateLoaded` (25) joins it. This supersedes mule-path plan
   ruling 12's 90°/s.
10. Plan ruling: on a climb both tracks run the climb's path length each step (forward), and the arms' links run with
    their side. While it is in the air it holds still (it used to steer while falling) and its tracks stand. While a
    stopped climb's pose eases back to rest (`muleClimbEase`, 0.4 s) the mule holds still and planning pauses — the
    spec's "the tracks don't run while it falls or settles".
11. Plan ruling: the stuck and progress rules are untouched. Turning on the spot is not progress, and the 2 s
    replanning and 4 s side flip may fall during a long pivot, which is harmless because the direct heading does not
    depend on the side. The slowest half turn (7.2 s) is under `muleStuck` (10 s) — the spec says "stuck rules stay as
    they are".
12. Plan ruling: drawing the tread. Each belt (each main track and each flipper arm) is **one mesh**. Its
    position array holds a fixed set of link boxes, which `setTracks` rewrites in place each frame round a stadium
    loop (`beltAt`). That costs one draw call per belt and uses the mule's own `grey` material, with BoxGeometry's
    attribute set, so the program is the one already compiled. It does not use `InstancedMesh`, whose instancing
    define would link a new program in play, and it does not use a UV offset, since the tracks have no texture and
    adding a map would be a new shader variant. Nothing is allocated, and nothing is uploaded when no track moved. The
    tracks become a box plus two end rollers (cylinders), so the links run round rounded ends. Each road wheel and arm
    tip wheel gets a hub bar, because a flat-shaded 8-sided cap looks the same at any angle and its turning would not
    show. All of it is built at load and is in the scene at the shader warm-up.
13. Plan ruling: the flipper arms' tracks are the same belt mesh round each arm (0.85 m), run by their side's main-track
    distance, and the arm's tip wheel turns with it.
14. Plan ruling: existing tests whose timing depended on instant turns and speed changes get only longer runs. Where
    a test measures a speed over a fixed window, the window now starts after a run-up (the turn and the pull-away),
    and the distance is measured from where the window starts. No assertion changes what it checks.
15. Plan ruling: the tracks' state is not saved: a loaded mule starts at rest. `muleGauge` (1.06 m, the distance between
    the tracks' middles) is in `tuning.ts` because it sets the speed difference between the tracks, and the model places
    the tracks by it.
16. Plan ruling: the remembered-column table (`TABLE`, 1024) is left as it is. If the 120-calls test fails on calls in
    Task 2, the cause is the move's columns being overwritten between the look and the move, and the fix is
    `TABLE = 2048` (numeric method), never the test's numbers.

## Files

| File | Change |
|---|---|
| `src/data/tuning.ts` | `muleTurnRate` 90 → 45 and the new `gear` numbers (Task 1) |
| `src/game/muleDrive.ts` | new: `PIVOT`, `ARRIVE`, `turn`, `topSpeed`, `accel`, `turnRate`, `stopReach`, `cornerSpeed`, `Tracks` (Task 1) |
| `src/game/mule.ts` | steering through the tracks, look ahead, braking, stops (Task 2); reversing, lining up on the spot, tracks on climbs, holding while easing (Task 3) |
| `src/game/muleModel.ts` | rounded tracks, tread meshes, hub bars, arm treads, `beltAt`, `MuleModel.setTracks` (Task 4) |
| `src/game/session.ts` | `drawMule` runs the tracks; `debugMule` reports speed and track speeds (Task 4) |
| `tests/game/muleDrive.test.ts` | new (Task 1) |
| `tests/game/mule.test.ts` | one climb timing (Task 1); timings and new tests (Tasks 2, 3) |
| `tests/game/muleModel.test.ts` | the tread, wheels, materials (Task 4) |
| `README.md` | Task 5 |

## Tuning (Task 1: replaces the `muleTurnRate: 90` line under `gear`, the rest following it)

```ts
    muleTurnRate: 45,        // degrees a second it turns, on the spot or driving, empty (mule tracks design, 2): a half turn in 4 s
    muleTurnRateLoaded: 25,  // degrees a second at the cargo limit: a half turn in about 7 s
    muleTurnPivot: 45,       // degrees off its heading the way may be for it to turn while driving; farther, it stops and turns on the spot
    muleTurnFull: 30,        // degrees off at which, driving, it turns at the full rate (nearer, in proportion)
    muleCurveSlow: 0.5,      // share of its speed it gives up turning at the full rate while driving (a full-rate turn at half speed)
    muleAccel: 1, muleAccelLoaded: 2, // s from rest to full speed (and from full speed to rest), empty and at the limit
    muleReverse: 3,          // m at most to a point behind it that it reverses to rather than turning round
    muleReverseSpeed: 0.5,   // share of its speed it reverses at
    muleGauge: 1.06,         // m between the middles of its two tracks: turning at w rad/s runs them w × this apart
```

---

### Task 1: The tracks' motion (pure)

Spec 2 (turning on the spot and while driving, rates by load, pulling away and stopping, reversing) and 5 (heading and
speed limits, 180° in 4 s / about 7 s, top speed after 1 s, stopping without overshoot, 2 m behind in reverse and
5 m behind by turning, track speeds equal / opposite / outer faster / zero).

**Files:** modify `src/data/tuning.ts`, `tests/game/mule.test.ts` (one timing); create `src/game/muleDrive.ts`,
`tests/game/muleDrive.test.ts`.

**Interfaces**

Consumes: `TUNING.gear` (`muleSpeed`, `muleSpeedLoaded`, the new `muleTurn*`, `muleCurveSlow`, `muleAccel*`,
`muleReverse*`, `muleGauge`).

Produces:
```ts
// src/game/muleDrive.ts
export const PIVOT: number;                                   // rad
export const ARRIVE: number;                                  // m
export const turn: (a: number) => number;                     // wrapped into −π..π
export const topSpeed: (load: number) => number;              // m/s, load 0..1
export const accel: (load: number) => number;                 // m/s²
export const turnRate: (load: number) => number;              // rad/s
export function stopReach(load: number, dt: number): number;  // m
export function cornerSpeed(angle: number, top: number): number;
export class Tracks {
  speed: number; back: boolean; spinning: boolean;
  left: number; right: number; runL: number; runR: number;
  turnTo: number; next: number; dist: number; landed: boolean;
  reverse(heading: number, direct: number, room: number): boolean;
  plan(heading: number, want: number, dt: number, top: number, a: number, rate: number, room: number, exit: number): void;
  brake(heading: number, dt: number, a: number): void;
  pivot(heading: number, want: number, dt: number, rate: number): void;
  straightOn(heading: number): void;
  onTheSpot(to: number): void;
  commit(from: number, dt: number): void;
  still(): void;
  halt(): void;
  roll(ds: number, dt: number): void;
}
```

- [ ] **Step 1: Write the failing tests**

`tests/game/muleDrive.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { ARRIVE, PIVOT, Tracks, accel, cornerSpeed, stopReach, topSpeed, turn, turnRate } from '../../src/game/muleDrive';

const G = T.gear;
const DT = 1 / 60;
const RAD = Math.PI / 180;
type Step = { h: number; v: number; x: number; z: number; left: number; right: number; back: boolean };

/**
 * Drives free tracks (no ground) from the origin, facing `heading` (forward is (−sin, −cos)), toward the point (px, pz)
 * for `seconds`, as the mule's drive does: reversing decided, the move planned and made along the heading it turns to
 * (onto the point when it stops there), and committed; standing once there. Every step's state.
 */
function drive(px: number, pz: number, o: { heading?: number; load?: number; seconds?: number } = {}): Step[] {
  const t = new Tracks(), load = o.load ?? 0, out: Step[] = [];
  let x = 0, z = 0, h = o.heading ?? 0;
  for (let s = 0; s < (o.seconds ?? 20) - 1e-9; s += DT) {
    const room = Math.hypot(px - x, pz - z);
    if (room <= ARRIVE && t.speed === 0) t.still();
    else {
      const direct = Math.atan2(-(px - x), -(pz - z));
      t.reverse(h, direct, room);
      t.plan(h, direct, DT, topSpeed(load), accel(load), turnRate(load), room, 0);
      const from = h;
      h = t.turnTo;
      if (t.landed) {
        x = px;
        z = pz;
      } else {
        x -= Math.sin(h) * t.dist;
        z -= Math.cos(h) * t.dist;
      }
      t.commit(from, DT);
    }
    out.push({ h, v: t.speed, x, z, left: t.left, right: t.right, back: t.back });
  }
  return out;
}

describe('mule tracks', () => {
  it('turns, speeds up and looks ahead by its load: 45°/s and 1 s to 2 m/s empty, 25°/s and 2 s to 1 m/s at the limit', () => {
    expect(turnRate(0)).toBeCloseTo(45 * RAD, 12);
    expect(turnRate(1)).toBeCloseTo(25 * RAD, 12);
    expect(topSpeed(0)).toBe(2);
    expect(topSpeed(1)).toBe(1);
    expect(accel(0)).toBeCloseTo(2, 12);
    expect(accel(1)).toBeCloseTo(0.5, 12);
    expect(stopReach(0, DT)).toBeCloseTo(1 + 2 * DT, 12);
    expect(stopReach(1, DT)).toBeCloseTo(1 + DT, 12);
    expect(PIVOT).toBeCloseTo(45 * RAD, 12);
  });

  it('turns round on the spot at a steady rate: a half turn in 4 s empty and 7.2 s at the limit, its tracks opposite', () => {
    for (const [load, secs] of [[0, 4], [1, 7.2]] as const) {
      // Facing −z; the point is 30 m behind it (+z), too far to reverse to.
      const steps = drive(0, 30, { load, seconds: secs + 1 });
      const rate = turnRate(load);
      let h = 0, spun = 0;
      for (const s of steps) {
        const d = Math.abs(turn(s.h - h));
        expect(d).toBeLessThanOrEqual(rate * DT + 1e-12);
        if (d > 0 && s.x === 0 && s.z === 0) {
          spun++;
          expect(s.v).toBe(0);
          expect(s.left).toBeCloseTo(-s.right, 12);
          expect(Math.abs(s.right)).toBeGreaterThan(0);
          expect(Math.abs(s.right)).toBeLessThanOrEqual((rate * G.muleGauge) / 2 + 1e-12);
        }
        h = s.h;
      }
      expect(spun * DT).toBeCloseTo(secs, 1);
      expect(Math.abs(turn(steps[steps.length - 1].h - Math.PI))).toBeLessThan(1e-12);
    }
  });

  it('lines up on the spot at its rate, landing exactly on the heading asked', () => {
    const t = new Tracks(), rate = turnRate(0);
    let h = 0, n = 0;
    while (h !== 1 && n++ < 1000) {
      t.pivot(h, 1, DT, rate);
      expect(t.dist).toBe(0);
      expect(Math.abs(t.turnTo - h)).toBeLessThanOrEqual(rate * DT + 1e-12);
      const from = h;
      h = t.turnTo;
      t.commit(from, DT);
    }
    expect(h).toBe(1);
    expect(n * DT).toBeCloseTo(1 / rate, 1);
  });

  it('pulls away to full speed in 1 s empty and 2 s at the limit, its speed changing by at most accel × dt', () => {
    for (const [load, secs] of [[0, 1], [1, 2]] as const) {
      // The point straight ahead (−z), far off.
      const steps = drive(0, -40, { load, seconds: 3 });
      const a = accel(load), top = topSpeed(load);
      let v = 0, full = -1;
      steps.forEach((s, i) => {
        expect(Math.abs(s.v - v)).toBeLessThanOrEqual(a * DT + 1e-12);
        // Straight ahead: both tracks run forward at its speed.
        expect(s.left).toBeCloseTo(s.v, 12);
        expect(s.right).toBeCloseTo(s.v, 12);
        if (full < 0 && s.v >= top - 1e-12) full = (i + 1) * DT;
        v = s.v;
      });
      expect(full).toBeCloseTo(secs, 1);
    }
  });

  it('slows in time and stops on the point, never past it, empty and loaded', () => {
    for (const load of [0, 1]) {
      const steps = drive(0, -5, { load, seconds: 10 });
      const a = accel(load);
      let v = 0;
      for (const s of steps) {
        expect(s.z).toBeGreaterThanOrEqual(-5);
        expect(Math.abs(s.v - v)).toBeLessThanOrEqual(a * DT + 1e-12);
        v = s.v;
      }
      const end = steps[steps.length - 1];
      expect([end.x, end.z, end.v]).toEqual([0, -5, 0]);
    }
  });

  it('curves within 45°: at a rate in proportion, full at muleTurnFull at half speed, the outer track faster; past 45° it stops and turns on the spot', () => {
    const t = new Tracks(), top = topSpeed(0), a = accel(0), rate = turnRate(0);
    let h = 0;
    const hold = (off: number, steps: number) => {
      for (let i = 0; i < steps; i++) {
        t.plan(h, h + off * RAD, DT, top, a, rate, Infinity, 0);
        const from = h;
        h = t.turnTo;
        t.commit(from, DT);
      }
    };
    // Always 20° to its left: a steady curve, a heading that grows turning it left, so the right track is the outer one.
    hold(20, 300);
    const share = 20 / G.muleTurnFull;
    expect(t.speed).toBeCloseTo(top * (1 - G.muleCurveSlow * share), 9);
    expect(t.right - t.left).toBeCloseTo(rate * share * G.muleGauge, 9);
    expect(t.left).toBeGreaterThan(0);
    // 40° off: the full rate, at half speed.
    hold(40, 300);
    expect(t.speed).toBeCloseTo(top * (1 - G.muleCurveSlow), 9);
    expect(t.right - t.left).toBeCloseTo(rate * G.muleGauge, 9);
    // 60° off: it slows to a stop and turns on the spot.
    hold(60, 120);
    expect(t.speed).toBe(0);
    expect(t.spinning).toBe(true);
    expect(t.left).toBeCloseTo(-t.right, 12);
  });

  it('passes a waypoint at the speed its turn allows: full straight on, half at muleTurnFull and over, none past 45°', () => {
    expect(cornerSpeed(0, 2)).toBe(2);
    expect(cornerSpeed(15 * RAD, 2)).toBeCloseTo(2 * (1 - G.muleCurveSlow * (15 / G.muleTurnFull)), 12);
    expect(cornerSpeed(-40 * RAD, 2)).toBeCloseTo(2 * (1 - G.muleCurveSlow), 12);
    expect(cornerSpeed(50 * RAD, 2)).toBe(0);
  });

  it('reverses to a point 2 m behind at no more than half speed without turning, and turns round for one 5 m behind', () => {
    const back = drive(0, 2, { seconds: 10 });
    for (const s of back) {
      expect(Math.abs(turn(s.h))).toBeLessThan(1e-12);
      expect(s.v).toBeLessThanOrEqual(0);
      expect(s.v).toBeGreaterThanOrEqual(-G.muleReverseSpeed * topSpeed(0) - 1e-12);
    }
    expect(back.some((s) => s.back && s.v < 0)).toBe(true);
    const end = back[back.length - 1];
    expect([end.x, end.z]).toEqual([0, 2]);
    const round = drive(0, 5, { seconds: 15 });
    expect(round.every((s) => !s.back && s.v >= 0)).toBe(true);
    expect(Math.max(...round.map((s) => Math.abs(turn(s.h))))).toBeCloseTo(Math.PI, 9);
    expect(round[round.length - 1].z).toBeCloseTo(5, 9);
  });

  it("counts each track's run, rolls both alike on a climb, brakes without turning, and stands when halted or still", () => {
    const t = new Tracks();
    t.roll(0.05, DT);
    expect([t.runL, t.runR]).toEqual([0.05, 0.05]);
    expect(t.left).toBeCloseTo(0.05 / DT, 12);
    expect(t.right).toBeCloseTo(0.05 / DT, 12);
    t.speed = 1.5;
    t.still();
    expect([t.left, t.right, t.speed]).toEqual([0, 0, 1.5]);
    t.brake(1, DT, 2);
    expect(t.turnTo).toBe(1);
    expect(t.next).toBeCloseTo(1.5 - 2 * DT, 12);
    t.speed = 0.02;
    t.brake(1, DT, 2);
    expect(t.next).toBe(0);
    t.halt();
    expect([t.left, t.right, t.speed]).toEqual([0, 0, 0]);
    expect([t.runL, t.runR]).toEqual([0.05, 0.05]);
  });
});
```

In `tests/game/mule.test.ts`, the one test whose timing depends on lining up at 90°/s
("keeps a climb it is lining up when a plan finished meanwhile gives the same climb, ..."): what is left of its 180°
line-up now takes 3.5 s instead of 1.5 s. Change
```ts
    run(m, step, 6, far, (n) => {
      if (n.climbing && !was) climbs++;
```
to
```ts
    run(m, step, 9, far, (n) => {
      if (n.climbing && !was) climbs++;
```
and in "lines up and climbs on while blocks are dug 2 m to the side" change the comment
`// At the climb's start, facing back west: it turns 180° to line up, 2 s at muleTurnRate.` to
`// At the climb's start, facing back west: it turns 180° to line up, 4 s at muleTurnRate.` (its 12 s run already holds
the 4 s turn and the 3 s climb).

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run tests/game/muleDrive.test.ts`
Expected: FAIL (`src/game/muleDrive.ts` does not exist).

- [ ] **Step 3: Implement**

`src/data/tuning.ts`: replace `muleTurnRate: 90, ...` with the Tuning block above.

`src/game/muleDrive.ts`:
```ts
import { TUNING as T } from '../data/tuning';

const G = T.gear;
const RAD = Math.PI / 180;
/**
 * How far off its heading the way may be for it to turn while driving (farther, it stops and turns on the spot), and
 * how near straight back a point a short way behind must be for it to reverse there (mule tracks design, 2), rad.
 */
export const PIVOT = G.muleTurnPivot * RAD;
const FULL = G.muleTurnFull * RAD;
// Numeric method, not behaviour: the least share of its rate a nearly lined-up heading turns at, so it lines up exactly
// rather than ever more slowly; and how near its stop point (m) a mule slow enough to stop within a step is there.
const SETTLE = 0.1;
export const ARRIVE = 0.001;

/** An angle wrapped into −π to π. */
export const turn = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** Between the empty value and the value at the cargo limit, by the load's share of the limit (0 to 1). */
const byLoad = (empty: number, full: number, load: number): number => empty + (full - empty) * load;

/** m/s on the flat: muleSpeed empty down to muleSpeedLoaded at the cargo limit. */
export const topSpeed = (load: number): number => byLoad(G.muleSpeed, G.muleSpeedLoaded, load);
/** m/s² it speeds up and slows down at: from rest to top speed in muleAccel s empty, muleAccelLoaded s at the limit. */
export const accel = (load: number): number => topSpeed(load) / byLoad(G.muleAccel, G.muleAccelLoaded, load);
/** rad/s it turns at, on the spot or driving: muleTurnRate empty down to muleTurnRateLoaded at the limit. */
export const turnRate = (load: number): number => byLoad(G.muleTurnRate, G.muleTurnRateLoaded, load) * RAD;

/** m it must look ahead to stop in time from top speed, one step's move included. */
export function stopReach(load: number, dt: number): number {
  const v = topSpeed(load);
  return (v * v) / (2 * accel(load)) + v * dt;
}

/**
 * m/s it may pass a waypoint at where the way turns by `angle` (rad), its top speed being `top`: none past PIVOT (it
 * stops there and turns on the spot), else as fast as it drives turning at the rate that angle asks.
 */
export function cornerSpeed(angle: number, top: number): number {
  const a = Math.abs(angle);
  return a > PIVOT ? 0 : top * (1 - G.muleCurveSlow * Math.min(1, a / FULL));
}

/**
 * The mule's tracks (mule tracks design, 2): its speed, and each step's move worked out without the ground. The mule
 * asks plan() (or brake, pivot) for a move, checks the footprint where it ends, and commit()s it when it can be made.
 * Forward is (−sin heading, −cos heading); a heading that grows turns it left, so the right track runs faster.
 */
export class Tracks {
  /** m/s along its heading: + forward, − reversing. */
  speed = 0;
  /** Reversing to a point a short way behind it. */
  back = false;
  /** Turning on the spot (slowing to a stop first) until it faces the way. */
  spinning = false;
  /** m/s each track ran in the last step, left and right as it faces (+ forward); 0 in a step it did not move. */
  left = 0;
  right = 0;
  /** m each track has run in all, for drawing its tread and wheels. */
  runL = 0;
  runR = 0;
  /**
   * The move worked out and not yet made: the heading it turns to, its speed after, how far it goes along that heading
   * (− backward), and whether it then rests on its stop point.
   */
  turnTo = 0;
  next = 0;
  dist = 0;
  landed = false;

  /**
   * Whether it is to reverse to a point `room` m off whose way is `direct`, facing `heading`: when the point is within
   * muleReverse and within PIVOT of straight back, and it is not driving forward; once reversing, while the point stays
   * within muleReverse and less than a right angle off straight back.
   */
  reverse(heading: number, direct: number, room: number): boolean {
    const off = Math.abs(turn(direct - heading - Math.PI));
    this.back = room <= G.muleReverse && (this.back ? off < Math.PI / 2 : this.speed <= 0 && off < PIVOT);
    return this.back;
  }

  /**
   * Works out this step's move toward the way `want`, facing `heading` (facing away from the way while reversing). More
   * than PIVOT off, it slows to a stop at `a`, turning at `rate` as it slows, and turns on the spot until it faces the
   * way. Within that it turns while driving, at a share of `rate` in proportion to how far off it is (all of it from
   * muleTurnFull off), at `top` less muleCurveSlow of it at the full rate (reversing: muleReverseSpeed of `top`). Its speed
   * changes by at most a × dt and is no more than lets it slow to `exit` within `room` m after this step's move. Coming to
   * a stop (exit 0) it never goes past `room`; within ARRIVE of it and slow enough to stop in a step, it goes the rest of
   * the way and stops (landed).
   */
  plan(heading: number, want: number, dt: number, top: number, a: number, rate: number, room: number, exit: number): void {
    const face = this.back ? want + Math.PI : want, e = turn(face - heading), most = rate * dt, dv = a * dt;
    if (Math.abs(e) > PIVOT) this.spinning = true;
    let step: number, target: number;
    if (this.spinning) {
      step = Math.sign(e) * Math.min(Math.abs(e), most);
      target = 0;
    } else {
      step = Math.sign(e) * Math.min(Math.abs(e), most * Math.max(SETTLE, Math.min(1, Math.abs(e) / FULL)));
      const cap = top * (this.back ? G.muleReverseSpeed : 1 - (G.muleCurveSlow * Math.abs(step)) / most);
      // The fastest it may go and still slow to `exit` within `room` after this step's move: v·dt + (v² − exit²)/2a ≤ room.
      const stop = -dv + Math.sqrt(dv * dv + 2 * a * Math.max(0, room) + exit * exit);
      target = (this.back ? -1 : 1) * Math.min(cap, stop);
    }
    const lands = Math.abs(step) >= Math.abs(e);
    this.turnTo = lands ? face : heading + step;
    if (lands) this.spinning = false;
    let v = Math.max(this.speed - dv, Math.min(this.speed + dv, target)), d = v * dt;
    this.landed = false;
    if (exit === 0) {
      if (!this.spinning && room <= ARRIVE && Math.abs(this.speed) <= dv) {
        d = (this.back ? -1 : 1) * Math.max(0, room);
        v = 0;
        this.landed = true;
      } else if (Math.abs(d) > room) {
        d = Math.sign(d) * Math.max(0, room);
        v = d / dt;
      }
    }
    this.next = v;
    this.dist = d;
  }

  /** Slows to a stop at `a` along `heading`, not turning. */
  brake(heading: number, dt: number, a: number): void {
    const dv = a * dt;
    this.turnTo = heading;
    this.next = this.speed > 0 ? Math.max(0, this.speed - dv) : Math.min(0, this.speed + dv);
    this.dist = this.next * dt;
    this.landed = false;
    this.spinning = false;
  }

  /** Turns on the spot toward `want` at `rate` (lining up for a climb), landing on it exactly. */
  pivot(heading: number, want: number, dt: number, rate: number): void {
    const e = turn(want - heading), most = rate * dt;
    this.turnTo = Math.abs(e) <= most ? want : heading + Math.sign(e) * most;
    this.next = 0;
    this.dist = 0;
    this.landed = false;
  }

  /** The planned move without its turn: straight on along `heading`. */
  straightOn(heading: number): void {
    this.turnTo = heading;
    this.landed = false;
  }

  /** The planned turn without its move: on the spot to `to`, stopping. */
  onTheSpot(to: number): void {
    this.turnTo = to;
    this.next = 0;
    this.dist = 0;
    this.landed = false;
  }

  /** The planned move made, from heading `from`, over dt: its speed kept, each track's speed and run counted. */
  commit(from: number, dt: number): void {
    const half = (turn(this.turnTo - from) / dt) * (G.muleGauge / 2), v = this.dist / dt;
    this.speed = this.next;
    this.left = v - half;
    this.right = v + half;
    this.runL += this.left * dt;
    this.runR += this.right * dt;
  }

  /** A step it did not move in: the tracks stand; its speed is kept. */
  still(): void {
    this.left = 0;
    this.right = 0;
  }

  /** Stopped dead (falling, buried, blocked): no speed, the tracks stand. */
  halt(): void {
    this.speed = 0;
    this.back = false;
    this.spinning = false;
    this.left = 0;
    this.right = 0;
  }

  /** Both tracks run `ds` m over dt (along a climb's path). */
  roll(ds: number, dt: number): void {
    this.left = ds / dt;
    this.right = ds / dt;
    this.runL += ds;
    this.runR += ds;
  }
}
```

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/game/muleDrive.test.ts tests/game/mule.test.ts && npx tsc --noEmit -p .`
Expected: PASS (`mule.ts` still lines up with `G.muleTurnRate`, now 45°/s; the one timing that depended on it was
lengthened above).

- [ ] **Step 5: Commit**

```bash
git add src/data/tuning.ts src/game/muleDrive.ts tests/game/muleDrive.test.ts tests/game/mule.test.ts
git commit -m "feat(game): the mule's tracks: turn rates, smooth speed, stopping in time and reversing, worked out on their own"
```

---

### Task 2: The mule steers through its tracks, looks ahead and stops in time

Spec 2 (steering round things without jumping; turning on the spot and while driving; pulling away and stopping in
time before a waypoint, a drop's edge or a stop near you) and 5 (heading never faster than the rate, speed never
faster than the acceleration, top speed after about 1 s, stops at a waypoint, a drop's edge and the follow distance
without overshooting, the existing tests passing with timings adjusted).

**Files:** modify `src/game/mule.ts`, `tests/game/mule.test.ts`.

**Interfaces**

Consumes: Task 1's `muleDrive` (`ARRIVE`, `Tracks`, `accel`, `cornerSpeed`, `stopReach`, `topSpeed`, `turn`,
`turnRate`).

Produces:
```ts
// src/game/mule.ts
class Mule {
  readonly tracks: Tracks;   // its speed, track speeds and runs (drawing, tests, debugMule)
}
```

- [ ] **Step 1: Write the failing tests, and adjust the timings**

Add to `tests/game/mule.test.ts` the import `import { accel, turnRate } from '../../src/game/muleDrive';` and, at the
end of the `describe` (after the existing tests, where `Stage` is in scope), add:
```ts
  /** Checks each step that its speed changed by no more than its acceleration over the time since it last changed. */
  const smooth = (a: number) => {
    let v = 0, since = 0;
    return (n: Mule) => {
      since += DT;
      const dv = Math.abs(n.tracks.speed - v);
      expect(dv).toBeLessThanOrEqual(a * since + 1e-9);
      if (dv > 0) {
        v = n.tracks.speed;
        since = 0;
      }
    };
  };

  it('never turns faster than its turn rate, on the spot or driving, round a wall, empty and loaded', () => {
    const wall: Solid = (x, y, z) => (y < 0 || (x >= 4 && x < 5 && y < 3 && z < 1) ? 1 : -1);
    for (const kg of [0, G.muleKg]) {
      const m = new Mule(0, 0, 0);
      if (kg) m.cargo.add({ kind: 'ore', slot: 0 }, kg);
      const rate = turnRate(kg / G.muleKg);
      let h = m.heading, since = 0, turned = 0;
      run(m, wall, kg ? 60 : 40, far, (n) => {
        since += DT;
        const d = Math.abs(turn(n.heading - h));
        // Over the time since it last turned: a step cut short by the budget turns nothing, and the next makes it up.
        expect(d).toBeLessThanOrEqual(rate * since + 1e-9);
        if (d > 0) {
          turned += d;
          h = n.heading;
          since = 0;
        }
      });
      expect(turned).toBeGreaterThan(Math.PI / 2);
      expect(m.x).toBeGreaterThan(10);
    }
  });

  it('pulls away to full speed in about a second, eases its speed, and stops at the follow distance without coming closer', () => {
    const m = new Mule(0, 0, 0);
    m.heading = -Math.PI / 2;
    const check = smooth(accel(0));
    let t = 0, full = Infinity, closest = Infinity;
    run(m, floor, 15, far, (n) => {
      t += DT;
      check(n);
      if (full === Infinity && n.tracks.speed >= G.muleSpeed - 1e-9) full = t;
      closest = Math.min(closest, flat(n, far));
    });
    expect(full).toBeGreaterThan(1 - 2 * DT);
    expect(full).toBeLessThan(1 + 2 * DT);
    expect(closest).toBeGreaterThanOrEqual(G.muleFollow - 1e-9);
    expect(flat(m, far)).toBeLessThan(G.muleFollow + 2e-3);
    expect(Math.abs(m.tracks.speed)).toBe(0);
  });

  it("comes to rest on a climb's start without passing it, then lines up", () => {
    // Along z = 0.25 (a row of cell centres) toward a 1 m step at x = 2: the climb starts 1.75 m short of it.
    const step = ledge(1);
    const m = new Mule(-6, 0, 0.25);
    m.heading = -Math.PI / 2;
    const check = smooth(accel(0));
    let most = -Infinity;
    for (let t = 0; (m as unknown as Stage).climbStage === 0 && t < 10; t += DT) {
      m.step(DT, far, step, groundOf(step));
      check(m);
      most = Math.max(most, m.x);
    }
    expect((m as unknown as Stage).climbStage).not.toBe(0);
    expect(Math.abs(m.tracks.speed)).toBe(0);
    expect(most).toBeLessThanOrEqual(0.25 + 1e-9);
    expect(m.x).toBeCloseTo(0.25, 9);
  });

  it("slows in time to wait at a drop's rim, its speed never jumping and never over the edge", () => {
    // A pit 3 m deep from x = 8 on, you 12 m in: there is no way down, so its route ends at the rim.
    const s: Solid = (x, y) => (y < (x >= 8 ? -3 : 0) ? 1 : -1);
    const m = new Mule(0, 0, 0);
    m.heading = -Math.PI / 2;
    const check = smooth(accel(0));
    run(m, s, 15, { x: 20, y: -3, z: 0 }, (n) => {
      check(n);
      expect(n.y).toBeGreaterThan(-0.01);
      expect(n.x).toBeLessThan(8);
    });
    expect(m.waiting).toBe(true);
    expect(Math.abs(m.tracks.speed)).toBe(0);
    expect(m.x).toBeGreaterThan(5);
  });
```

Adjust these existing tests' timings (ruling 14). The mule starts facing north (−z) with you to the east, so it now
turns 90° on the spot (2 s) and then pulls away (1 s to full speed, about 0.5 s behind a mule that started at full
speed), and it creeps up to things its look ahead saw:

1. "stops a step at muleMsBudget of its clock and carries on next step": `run(m, s, 3, far, () => {` →
   `run(m, s, 6, far, () => {` (the bound `G.muleSpeed * 3 * 0.4` stays).
2. "keeps its pace when steps run out of time: ...": `run(m, s, 8, { x: 40, y: 0, z: 0 }, () => (now = 0), groundOf(floor));`
   → `run(m, s, 8.5, { x: 40, y: 0, z: 0 }, () => (now = 0), groundOf(floor));` (the bound `0.85 * G.muleSpeed * 8`
   stays: the half second is the pull-away).
3. "moves at its speed and does not move when the target is within the follow distance": replace
   ```ts
    const m = new Mule(0, 0, 0);
    run(m, floor, 1, far);
    expect(m.x).toBeGreaterThan(G.muleSpeed * 0.95);
    expect(m.x).toBeLessThan(G.muleSpeed * 1.05);
   ```
   with
   ```ts
    const m = new Mule(0, 0, 0);
    // A run-up (2 s turning to face you, 1 s pulling away), then a second at its speed.
    run(m, floor, 3.5, far);
    const x = m.x;
    run(m, floor, 1, far);
    expect(m.x - x).toBeGreaterThan(G.muleSpeed * 0.95);
    expect(m.x - x).toBeLessThan(G.muleSpeed * 1.05);
   ```
4. "stays when told": the last `run(m, floor, 1, far);` → `run(m, floor, 4, far);`.
5. "climbs a 30° slope but not a 40° one": `run(a, slope(30), 10, far);` → `run(a, slope(30), 15, far);` (it also
   creeps onto the foot of the slope until it stands on it).
6. "a loaded mule is slower": replace
   ```ts
    run(empty, floor, 2, far);
    run(full, floor, 2, far);
    expect(full.x).toBeCloseTo(G.muleSpeedLoaded * 2, 1);
    expect(empty.x).toBeCloseTo(G.muleSpeed * 2, 1);
   ```
   with
   ```ts
    // A run-up (turning, 3.6 s loaded; pulling away, 2 s loaded), then 2 s timed.
    run(empty, floor, 6, far);
    run(full, floor, 6, far);
    const e = empty.x, f = full.x;
    run(empty, floor, 2, far);
    run(full, floor, 2, far);
    expect(full.x - f).toBeCloseTo(G.muleSpeedLoaded * 2, 1);
    expect(empty.x - e).toBeCloseTo(G.muleSpeed * 2, 1);
   ```
7. "is slower climbing a 25° slope than on the flat": `run(level, floor, 2, far);` → `run(level, floor, 5, far);` and
   `run(up, slope(25), 2, far);` → `run(up, slope(25), 5, far);`.
8. "is stuck only when it cannot follow its own route for 10 s, ...": it turns (2 s) and creeps up to the wall before
   it stalls, so "stuck" comes later. Measure once when `m.stuck` first turns true (a temporary loop stepping it with
   `flatGround`, printing the time), then set the first run to end 1.5 s before that and keep the second at 3 s
   (lengthen the second if stuck comes later than that). Expected: `run(m, pit, 9, ...)` → about
   `run(m, pit, 14, ...)`. The assertions stay.

Any other existing test that then fails on time alone (likely candidates: "goes around a wall's end on either side"
40 s, "waits on the rim nearest the target ..." 20 s, "comes out of a pocket ..." 40 s, "keeps every step within a
budget ..." the `led` 20 s, "drops a climb it was lining up ..." 3 s) gets its run lengthened by the turns it now makes
(a 90° turn 2 s, a half turn 4 s), never a changed assertion. A failure that is not about time is a bug in Step 3.

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run tests/game/mule.test.ts`
Expected: FAIL (`m.tracks` is undefined; the heading still jumps).

- [ ] **Step 3: Implement in `src/game/mule.ts`**

Imports: add `import { ARRIVE, Tracks, accel, cornerSpeed, stopReach, topSpeed, turn, turnRate } from './muleDrive';`
and delete the local `const turn = ...` (and its doc line) near the top.

Class doc comment: after "...steering round what it cannot climb." add the sentence: "It moves as a tracked vehicle
(mule tracks design): the steering chooses a way, and its tracks turn toward it at their rate and move it along the
heading they face, easing its speed and slowing in time for where it must stop."

After the `waiting` field add:
```ts
  /** Its tracks (mule tracks design, 2): its speed, how it turns, and how far each track has run, for drawing. */
  readonly tracks = new Tracks();
```

Replace `speed()` with:
```ts
  /** m/s on the flat: muleSpeed empty down to muleSpeedLoaded at the cargo limit. */
  speed(): number {
    return topSpeed(this.load());
  }

  /** Its load's share of the cargo limit, 0 to 1. */
  private load(): number {
    return Math.min(1, this.cargo.kg() / this.cargo.limitKg);
  }

  /** m/s it may go along the heading it faces (backward when `back`): speed() slowed uphill, to muleUphillMin at most. */
  private top(back: boolean): number {
    const grade = back ? -this.gA : this.gA;
    return this.speed() * Math.max(G.muleUphillMin, Math.min(1, 1 - grade / MAX_SLOPE));
  }
```

Replace `tryMove` (its doc comment and body) with `lookFrom`, `tryWay`, `place` and `coast`:
```ts
  /** passable() for the footprint `look` m along `h`, facing `face`, as if it stood `rise` m higher (its slope carried on). */
  private lookFrom(s: Solidity, h: number, look: number, face: number, rise: number): boolean {
    const y = this.y, base = this.base;
    this.y = y + rise;
    this.base = base + rise;
    const ok = this.passable(s, this.x - Math.sin(h) * look, this.z - Math.cos(h) * look, face);
    this.y = y;
    this.base = base;
    return ok;
  }

  /**
   * Tries heading `h` as the way to go (mule tracks design, 2). It looks first at the footprint as far along it as it
   * needs to stop from top speed (stopReach, or to the stop point if nearer), facing it (facing back from it while
   * reversing), with the climb and drop it allows carried on along the slope it stands on. When that look fails but the
   * footprint one step along passes (the look it always had), it still goes that way, but no faster than it can stop
   * within that step. Then it makes this step's move (Tracks.plan): turned toward h by at most its turn rate, along the
   * heading it then faces. That move refused, it goes straight on without turning, or else turns on the spot. Moves
   * only once a check passes, so a check cut short by the budget changes nothing. False when no move could be made.
   */
  private tryWay(s: Solidity, h: number, dt: number, room: number, exit: number, tx: number, tz: number, keep: number): boolean {
    const tr = this.tracks, load = this.load(), face = tr.back ? h + Math.PI : h;
    const far = Math.min(stopReach(load, dt), room);
    // The plane's rise along h where it stands, carried on to the look.
    const d = h - this.heading, grade = this.gA * Math.cos(d) - this.gR * Math.sin(d);
    let way = room;
    if (!this.lookFrom(s, h, far, face, grade * far)) {
      if (this.out) return false;
      const near = Math.min(topSpeed(load) * dt, room);
      // A drop at the rim is judged by the near look alone, as before.
      this.dropSeen = false;
      if (!this.passable(s, this.x - Math.sin(h) * near, this.z - Math.cos(h) * near, face)) return false;
      way = near;
    }
    tr.plan(this.heading, h, dt, this.top(tr.back), accel(load), turnRate(load), way, way < room ? 0 : exit);
    const to = tr.turnTo;
    if (this.place(s, dt, tr.landed && keep === 0 && way === room, tx, tz)) return true;
    if (this.out) return false;
    if (to !== this.heading && tr.dist !== 0) {
      tr.straightOn(this.heading);
      if (this.place(s, dt, false, tx, tz)) return true;
      if (this.out) return false;
    }
    if (to === this.heading) return false;
    tr.onTheSpot(to);
    return this.place(s, dt, false, tx, tz);
  }

  /**
   * Makes the move the tracks worked out (onto (tx, tz) itself with `snap`, when it comes to rest there) if the footprint
   * there is passable; it then rests on the ground the check found, and the tracks count what they ran.
   */
  private place(s: Solidity, dt: number, snap: boolean, tx: number, tz: number): boolean {
    const tr = this.tracks, h = tr.turnTo;
    const x = snap ? tx : this.x - Math.sin(h) * tr.dist, z = snap ? tz : this.z - Math.cos(h) * tr.dist;
    if (x === this.x && z === this.z && h === this.heading) {
      tr.commit(h, dt);
      return true;
    }
    if (!this.passable(s, x, z, h)) return false;
    const from = this.heading;
    this.x = x;
    this.z = z;
    this.heading = h;
    tr.commit(from, dt);
    // Rest on what the check found: no second look at the ground.
    const r = this.checkRest;
    if (this.escaping) {
      if (r > this.y) this.y = r;
    } else if (r >= this.y || this.y - r <= G.muleStep + EPS) {
      this.y = r;
      this.base = this.checkCentre;
      this.gA = this.checkA;
      this.gR = this.checkR;
    } else this.dirty = true;
    return true;
  }

  /**
   * No way taken this step: it slows to a stop along the heading it faces at its acceleration (mule tracks design, 2),
   * standing once stopped; a move refused meanwhile stops it dead.
   */
  private coast(s: Solidity, dt: number): void {
    const tr = this.tracks;
    if (tr.speed === 0) return;
    tr.brake(this.heading, dt, accel(this.load()));
    if (!this.place(s, dt, false, 0, 0) && !this.out) tr.halt();
  }
```

Replace `drive` (doc comment and body) with:
```ts
  /**
   * Drives toward (tx, tz) until `keep` from it, steering round what it cannot pass: the steering chooses the way (the
   * direct heading, the kept steering heading, then each turn either side) and the tracks turn toward it and move along
   * the heading they face (tryWay). It comes to rest `keep` from the point, slowing in time, or with `exit` over 0
   * passes it at that speed (a waypoint on its way). With `edge`, a direct way refused for a drop stops it there instead
   * (EDGE). Every way blocked: it waits muleRetry before trying again. Meanwhile, and once there, it slows to a stop
   * (coast). A sweep cut short by the budget goes on next step from the heading it stopped at.
   */
  private drive(s: Solidity, dt: number, tx: number, tz: number, keep: number, edge: boolean, exit = 0): number {
    const room = Math.hypot(tx - this.x, tz - this.z) - keep;
    if (room <= 0 || (room <= ARRIVE && this.tracks.speed === 0)) {
      this.sweep = 0;
      this.coast(s, dt);
      return IDLE;
    }
    if (this.retry > 0) {
      this.retry -= dt;
      this.coast(s, dt);
      return this.waiting && edge ? EDGE : IDLE;
    }
    const direct = Math.atan2(-(tx - this.x), -(tz - this.z));
    // The direct heading, the kept steering heading, then the nearest turns either side: kept while it stays passable
    // (choosing afresh each step dithers between the two sides along a wall).
    for (; this.sweep < CANDIDATES; this.sweep++) {
      const i = this.sweep;
      let h: number;
      if (i === 0) {
        h = direct;
        this.dropSeen = false;
      } else if (i === 1) {
        if (!(Math.abs(turn(this.steer - direct)) <= KEEP)) continue;
        h = this.steer;
      } else h = direct + ((i - 2) % 2 === 0 ? this.side : -this.side) * TURNS[(i - 2) >> 1];
      const ok = this.tryWay(s, h, dt, room, exit, tx, tz, keep);
      if (this.out) return IDLE;
      if (ok) {
        if (i === 0) this.steer = NaN;
        else if (i >= 2) this.steer = h;
        this.sweep = 0;
        return MOVED;
      }
      if (i === 0 && edge && this.dropSeen) {
        this.retry = G.muleRetry;
        this.coast(s, dt);
        return EDGE;
      }
    }
    // Every way blocked: wait before sweeping again, slowing meanwhile.
    this.sweep = 0;
    this.retry = G.muleRetry;
    this.coast(s, dt);
    return IDLE;
  }
```

In `step()`: right after `this.planTook = 0;` add `this.tracks.still();`. Then replace the block from
`let moved = false;` through `if (moved && this.dirty && !this.out) this.settle(s, t, gravity);` with:
```ts
    const x0 = this.x, z0 = this.z, h0 = this.heading;
    if (this.searching && !this.out) {
      this.waiting = false;
      this.searchSome(s);
    }
    if (this.searching || this.out || this.dirty) {
      // Still looking, out of budget, or not yet settled: holds still (its speed kept for the next step).
    } else if (this.escaping) {
      this.waiting = false;
      this.drive(s, t, this.escapeX, this.escapeZ, 0, false);
      if (!this.out) {
        this.escapeLeft -= t;
        this.escapeDriven += Math.hypot(this.x - x0, this.z - z0);
        const there = Math.hypot(this.escapeX - this.x, this.escapeZ - this.z) < 1e-6;
        const firm = this.firm(s, this.x, this.z);
        if (!this.out && (there || firm || this.escapeLeft <= 0 || this.escapeDriven > G.muleEscape + 1)) {
          // There, or on firm ground; or too long or too far: it stops holding on, and settles (or falls).
          this.escaping = false;
          this.giveUp = !there && !firm;
          this.dirty = true;
        }
      }
    } else if (following && !this.buried) {
      const r = this.follow(s, t, target, ground);
      if (!this.out) this.waiting = r === EDGE || r === WAIT;
    } else {
      this.waiting = false;
      // Staying: it slows to a stop where it is.
      if (!this.buried) this.coast(s, t);
    }
    const moved = this.x !== x0 || this.z !== z0 || this.heading !== h0;
    const after = this.aim(target), off = Math.hypot(target.x - this.x, target.z - this.z);
    if (moved) this.used = true;

    if (moved && this.dirty && !this.out) this.settle(s, t, gravity);
    // Falling, buried or looking for firm ground: its tracks stop (mule tracks design, 2).
    if (!this.onGround || this.buried || this.searching) this.tracks.halt();
```

In `follow()`: change the waypoint loop's reach from `<= G.mulePathReach` to `<= G.mulePathReach + ARRIVE` (a waypoint
braked to stops within ARRIVE of the reach circle), and replace its last line
`return this.drive(s, t, r.x[this.wp], r.z[this.wp], 0, false);` with:
```ts
    // A waypoint on its way (mule tracks design, 2): passed at the speed the route's turn there allows, slowing for it
    // from mulePathReach short (where it counts as there), so at a sharp turn it stops there and turns on the spot. A
    // climb's start it drives right to and stops on, the brake going on unbroken into the climb's leg.
    const climb = this.wp + 1 < r.length && r.kind[this.wp + 1] !== WALK;
    return this.drive(s, t, r.x[this.wp], r.z[this.wp], climb ? 0 : G.mulePathReach, false, climb ? 0 : this.exitSpeed(r));
```
and add a new method after `follow()`:
```ts
  /** m/s it may pass waypoint wp at: what the route's turn there allows (none where a climb follows). */
  private exitSpeed(r: Route): number {
    const i = this.wp;
    if (i + 1 >= r.length || r.kind[i + 1] !== WALK) return 0;
    const into = Math.atan2(-(r.x[i] - this.x), -(r.z[i] - this.z));
    const out = Math.atan2(-(r.x[i + 1] - r.x[i]), -(r.z[i + 1] - r.z[i]));
    return cornerSpeed(turn(out - into), this.top(false));
  }
```

In `climbLeg()`, the first stage: change
```ts
      if (Math.hypot(ax - this.x, az - this.z) > G.mulePathAlign) return this.drive(s, t, ax, az, 0, false);
```
to
```ts
      // To the leg's start, coming to rest on it before it lines up (mule tracks design, 2).
      if (Math.hypot(ax - this.x, az - this.z) > G.mulePathAlign || this.tracks.speed !== 0) return this.drive(s, t, ax, az, 0, false);
```

In `rise()`, `toggle()`, `toJSON()` and `fromJSON()` nothing changes (the tracks are not saved: ruling 15).

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/game/mule.test.ts tests/game/muleDrive.test.ts && npx tsc --noEmit -p .`
Expected: PASS. "follows with at most 120 solidity calls a step" must pass unchanged. If it fails on `most`, apply
ruling 16 (`const TABLE = 2048;`, numeric method) and run again.

- [ ] **Step 5: Commit**

```bash
git add src/game/mule.ts tests/game/mule.test.ts
git commit -m "feat(game): the mule turns at its tracks' rate, eases its speed and slows in time for where it stops"
```

---

### Task 3: Reversing, lining up on the spot, and the tracks through climbs and falls

Spec 1 (no more turning round twice after a stopped climb), 2 (reversing up to 3 m at half speed; lining up with the
same turn and rate; tracks running on a climb; not while falling or settling) and 5 (2 m behind in reverse and 5 m
behind by turning; 180° in 4 s / about 7 s; track speeds equal, opposite, outer faster, zero when stopped or falling).

**Files:** modify `src/game/mule.ts`, `tests/game/mule.test.ts`.

**Interfaces**

Consumes: Task 1's `Tracks.reverse`, `Tracks.pivot`, `Tracks.roll`, `Tracks.halt`, `turnRate`; Task 2's `drive`,
`tryWay`.

Produces: no new interface (behaviour inside `Mule`).

- [ ] **Step 1: Write the failing tests**

Add at the end of the `describe` in `tests/game/mule.test.ts`:
```ts
  it('backs up to a point a short way behind it instead of turning round, and turns round for one farther', () => {
    // Facing east with you to the west: 2 m beyond its 4 m keep it reverses; 5 m beyond, it turns round.
    for (const [beyond, backs] of [[2, true], [5, false]] as const) {
      const m = new Mule(0, 0, 0);
      m.heading = -Math.PI / 2;
      const h = m.heading, to = { x: -(G.muleFollow + beyond), y: 0, z: 0 };
      let turned = 0, slowest = 0;
      run(m, floor, 15, to, (n) => {
        turned = Math.max(turned, Math.abs(turn(n.heading - h)));
        slowest = Math.min(slowest, n.tracks.speed);
      });
      expect(flat(m, to)).toBeCloseTo(G.muleFollow, 2);
      if (backs) {
        expect(turned).toBeLessThan(1e-9);
        expect(slowest).toBeLessThan(0);
        expect(slowest).toBeGreaterThanOrEqual(-G.muleSpeed * G.muleReverseSpeed - 1e-9);
      } else {
        expect(turned).toBeCloseTo(Math.PI, 6);
        expect(slowest).toBe(0);
      }
    }
  });

  it("backs up to the climb's start after a stopped climb, never turning round, and climbs again", () => {
    const g = G as { mulePathExpand: number };
    const was = g.mulePathExpand;
    // Plans finish in a step, so the same route is back at once.
    g.mulePathExpand = 1e6;
    try {
      const step = ledge(1);
      const m = new Mule(0, 0, 0);
      for (let t = 0; !m.climbing && t < 10; t += DT) m.step(DT, far, step, groundOf(step));
      const h = m.heading, x0 = m.x;
      // A sixth of the climb's time: about half a metre past its start, its front still short of the step.
      run(m, step, 0.45, far);
      expect(m.x - x0).toBeGreaterThan(0.3);
      m.groundChanged([{ x: 1, z: 0 }]);
      expect(m.climbing).toBe(false);
      let backed = 0, climbs = 0, wasClimbing = false;
      run(m, step, 10, far, (n) => {
        if (climbs === 0) {
          expect(Math.abs(turn(n.heading - h))).toBeLessThan(1e-9);
          backed = Math.min(backed, n.tracks.speed);
        }
        if (n.climbing && !wasClimbing) climbs++;
        wasClimbing = n.climbing;
      });
      expect(backed).toBeLessThan(0);
      expect(climbs).toBe(1);
      expect(m.y).toBeCloseTo(1, 3);
    } finally {
      g.mulePathExpand = was;
    }
  });

  it('turns round on the spot in 4 s empty and about 7 s at its limit, its tracks running opposite ways', () => {
    for (const [kg, secs] of [[0, 4], [G.muleKg, 7.2]] as const) {
      const m = new Mule(0, 0, 0);
      // Facing west, you far to the east.
      m.heading = Math.PI / 2;
      if (kg) m.cargo.add({ kind: 'ore', slot: 0 }, kg);
      const rate = turnRate(kg / G.muleKg);
      let h = m.heading, spun = 0;
      run(m, floor, secs + 1, far, (n) => {
        if (n.heading !== h && n.x === 0 && n.z === 0) {
          spun++;
          expect(n.tracks.left).toBeCloseTo(-n.tracks.right, 9);
          expect(Math.abs(n.tracks.right)).toBeGreaterThan(0);
          expect(Math.abs(n.tracks.right)).toBeLessThanOrEqual((rate * G.muleGauge) / 2 + 1e-9);
        }
        h = n.heading;
      });
      expect(spun * DT).toBeCloseTo(secs, 1);
      expect(Math.abs(turn(m.heading + Math.PI / 2))).toBeLessThan(1e-9);
    }
  });

  it('runs both tracks forward alike driving straight, the outer one faster on a curve, and neither when stopped or falling', () => {
    const m = new Mule(0, 0, 0);
    m.heading = -Math.PI / 2;
    run(m, floor, 3, far);
    expect(m.tracks.left).toBeCloseTo(G.muleSpeed, 9);
    expect(m.tracks.right).toBeCloseTo(G.muleSpeed, 9);
    // Each track has run as far as it went.
    expect(m.tracks.runL).toBeCloseTo(m.x, 6);
    expect(m.tracks.runR).toBeCloseTo(m.x, 6);
    // You step off to its left (north, −z): it curves left, its right track the outer one.
    run(m, floor, 0.3, { x: 40, y: 0, z: -12 });
    expect(m.tracks.right).toBeGreaterThan(m.tracks.left);
    expect(m.tracks.left).toBeGreaterThan(0);
    // You come up to it: it slows to a stop, and its tracks stand.
    run(m, floor, 3, { x: m.x, y: 0, z: m.z });
    for (const v of [m.tracks.speed, m.tracks.left, m.tracks.right]) expect(Math.abs(v)).toBe(0);
    // Dropped from 2 m (about 1.15 s falling at muleFall): it neither drives nor turns in the air, and no track runs.
    const f = new Mule(0, 2, 0);
    run(f, floor, 1, far, (n) => {
      expect(n.y).toBeGreaterThan(1e-3);
      for (const v of [n.tracks.left, n.tracks.right]) expect(Math.abs(v)).toBe(0);
    });
    expect([f.x, f.z, f.heading]).toEqual([0, 0, 0]);
    expect([f.tracks.runL, f.tracks.runR]).toEqual([0, 0]);
  });

  it("runs its tracks along a climb's path as it goes, both alike", () => {
    const step = ledge(1);
    const m = new Mule(0, 0, 0);
    let start = NaN, ran = NaN, was = false;
    run(m, step, 15, far, (n) => {
      if (n.climbing) {
        expect(n.tracks.left).toBe(n.tracks.right);
        expect(n.tracks.left).toBeGreaterThanOrEqual(0);
      }
      if (n.climbing && !was) start = n.tracks.runL;
      if (!n.climbing && was) ran = n.tracks.runL - start;
      was = n.climbing;
    });
    // From the climb's start 1.75 m short of the edge to 1.25 m past it, 1 m up.
    expect(ran).toBeGreaterThan(Math.hypot(3, 1) - 1e-6);
    expect(ran).toBeLessThan(4);
  });
```
- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run tests/game/mule.test.ts`
Expected: FAIL (it turns round for the point 2 m beyond its keep and for the climb's start; lining up still runs at
`G.muleTurnRate` whatever the load, with no track speeds; a climb runs no tracks; a falling mule still steers in the
air).

- [ ] **Step 3: Implement in `src/game/mule.ts`**

In `drive()`, after `const direct = ...;` add:
```ts
    // A point a short way behind it is reversed to (mule tracks design, 2): the ways it tries then face back.
    this.tracks.reverse(this.heading, direct, room);
```

In `climbLeg()`, replace the `ALIGN` block with:
```ts
    if (this.climbStage === ALIGN) {
      // On the spot at its turn rate, its tracks running opposite ways (mule tracks design, 2).
      const tr = this.tracks;
      tr.pivot(this.heading, heading, t, turnRate(this.load()));
      const h = tr.turnTo;
      if (!this.passable(s, this.x, this.z, h)) return this.out ? IDLE : this.refuse(ax, az, bx, bz);
      const from = this.heading;
      this.heading = h;
      tr.commit(from, t);
      if (h !== heading) return MOVED;
      this.climbStage = CHECK;
    }
```
and delete the lines after it
```ts
    // A stopped climb's pose finishes easing to rest before it looks and climbs again, so the arms never snap (lined
    // up meanwhile, it counts as progress).
    if (this.easeLeft > 0) return IDLE;
```
(the step now holds still while easing, below). Update `climbLeg`'s doc comment: "turns on the spot square to the edge
(at its tracks' turn rate)".

In `climbOn()`, add as its first line `const x = this.x, y = this.y, z = this.z;` (where it was before this step's
move), and right after `this.y = this.fromY + this.pose.lift;` add:
```ts
    // Its tracks run as it moves along the climb's path, and the arms' with them (mule tracks design, 2).
    this.tracks.roll(Math.hypot(this.x - x, this.y - y, this.z - z), dt);
```

In `stopClimb()`, after `this.vy = 0;` add `this.tracks.halt();`.

In `step()`, the hold line (Task 2's `if (this.searching || this.out || this.dirty) {`) becomes
```ts
    if (this.searching || this.out || this.dirty || !this.onGround || this.easeLeft > 0) {
      // Still looking, out of budget, not yet settled, in the air, or a stopped climb still easing to rest: holds still
      // (its tracks stand while it falls or settles, mule tracks design, 2).
```
(It used to steer while in the air; escaping is unaffected, as a mule holding on over a hole stays on the ground.)

In the class doc comment add: "A point a short way behind it it reverses to rather than turning round."

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/game/mule.test.ts tests/game/muleDrive.test.ts && npx tsc --noEmit -p .`
Expected: PASS. "finishes easing a stopped climb before it starts the next" still passes: it is held still while
easing, so it cannot climb then. If a climb test now fails on time alone (lining up loaded is slower), lengthen only its
run (ruling 14).

- [ ] **Step 5: Commit**

```bash
git add src/game/mule.ts tests/game/mule.test.ts
git commit -m "feat(game): the mule backs up a short way, lines up on its tracks, and runs them along a climb"
```

---

### Task 4: The drawn tracks run and the wheels turn (last code task: one full run)

Spec 2 (the tracks drawn: tread links round each track at its speed, forward, back, opposite when pivoting; each
side's four road wheels turn with it; still when stopped; the flipper arms' small tracks run on a climb), 3 (what you
see) and 5 (the drawn tread offset and wheel angle follow the distance each track has run).

**Files:** modify `src/game/muleModel.ts`, `src/game/session.ts`, `tests/game/muleModel.test.ts`.

**Interfaces**

Consumes: `TUNING.gear.muleGauge`, `muleArmLength`; `Mule.tracks` (`runL`, `runR`, `speed`, `left`, `right`).

Produces:
```ts
// src/game/muleModel.ts
export interface BeltPoint { y: number; z: number; tilt: number }
export function beltAt(u: number, straight: number, radius: number, out: BeltPoint): BeltPoint;
interface MuleModel { setTracks(left: number, right: number): void }   // m each track has run
// meshes named 'tread' (each main track's links, under the root), 'armTread' (under each arm), 'wheel' (road wheels)

// src/game/session.ts
debugMule(): { ...; speed: number; left: number; right: number }
```

- [ ] **Step 1: Write the failing tests**

Add to `tests/game/muleModel.test.ts` (import `beltAt` too):
```ts
  it('finds points round a belt: along the top forward, round the front, back along the bottom, up round the rear', () => {
    const p = { y: 0, z: 0, tilt: 0 }, straight = 1.6, r = 0.2, round = 2 * (straight + Math.PI * r);
    expect(beltAt(0, straight, r, p)).toEqual({ y: r, z: straight / 2, tilt: 0 });
    beltAt(0.5, straight, r, p);
    expect([p.y, p.z]).toEqual([r, straight / 2 - 0.5]);
    beltAt(straight + (Math.PI * r) / 2, straight, r, p);
    expect(p.y).toBeCloseTo(0, 12);
    expect(p.z).toBeCloseTo(-straight / 2 - r, 12);
    beltAt(straight + Math.PI * r + 0.5, straight, r, p);
    expect(p.y).toBeCloseTo(-r, 12);
    expect(p.z).toBeCloseTo(-straight / 2 + 0.5, 12);
    expect(p.tilt).toBeCloseTo(Math.PI, 12);
    // A whole round, either way, comes back to the same point.
    for (const u of [round, -round, 3 * round]) {
      beltAt(u, straight, r, p);
      expect(p.y).toBeCloseTo(r, 9);
      expect(p.z).toBeCloseTo(straight / 2, 9);
    }
  });

  it("runs the tread links round each track by the distance it ran and turns that side's wheels, opposite ways when it pivots", () => {
    const m = buildMule();
    const treads = m.root.children.filter((c) => c.name === 'tread') as THREE.Mesh[];
    expect(treads).toHaveLength(2);
    const [left, right] = treads[0].position.x < 0 ? treads : [treads[1], treads[0]];
    /** The middle of a track's first link, in the track's frame. */
    const first = (t: THREE.Mesh) => {
      const p = t.geometry.getAttribute('position');
      let y = 0, z = 0;
      for (let i = 0; i < 24; i++) {
        y += p.getY(i) / 24;
        z += p.getZ(i) / 24;
      }
      return { y, z };
    };
    const l0 = first(left), r0 = first(right);
    m.setTracks(0.1, -0.1);
    const l1 = first(left), r1 = first(right);
    // Forward: the first link, on the top at the back, has run 0.1 m forward (−z). Back: it has gone down round the rear.
    expect(l1.z).toBeCloseTo(l0.z - 0.1, 6);
    expect(l1.y).toBeCloseTo(l0.y, 6);
    expect(r1.z).toBeGreaterThan(r0.z);
    expect(r1.y).toBeLessThan(r0.y);
    const wheels = m.root.children.filter((c) => c.name === 'wheel') as THREE.Mesh<THREE.CylinderGeometry>[];
    expect(wheels).toHaveLength(8);
    for (const w of wheels) {
      const run = w.position.x < 0 ? 0.1 : -0.1;
      expect(w.rotation.x).toBeCloseTo(-run / w.geometry.parameters.radiusTop, 9);
    }
    // The arms' links run with their side.
    const arms = m.root.children.filter((c) => c.name === 'arm');
    const armTreads = arms.map((a) => a.children.find((c) => c.name === 'armTread') as THREE.Mesh);
    expect(armTreads.every((t) => t !== undefined)).toBe(true);
    m.setTracks(0, 0);
    expect(first(left).z).toBeCloseTo(l0.z, 9);
  });

  it('draws everything with its own four materials, all in the scene from the start', () => {
    const m = buildMule();
    const mats = new Set<THREE.Material>();
    m.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && o.visible) mats.add(mesh.material as THREE.Material);
    });
    expect(mats.size).toBe(4);
  });
```

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run tests/game/muleModel.test.ts`
Expected: FAIL (`beltAt` is not exported; there are no 'tread' or 'wheel' meshes; `setTracks` is not a function).

- [ ] **Step 3: Implement**

`src/game/muleModel.ts`: after `loadBoxes`, add:
```ts
/** A point round a belt: its height and its place along, from the belt's middle, and the tilt (rad, about x) of a link there. */
export interface BeltPoint {
  y: number;
  z: number;
  tilt: number;
}

/**
 * The point `u` m round a belt (mule tracks design, 2) whose top and bottom runs are `straight` m long, with half circles
 * of `radius` at the ends, centred on the origin: from the top's rear end forward (−z), down round the front, back
 * along the bottom and up round the rear, so a track running forward carries its links along the top toward the front.
 */
export function beltAt(u: number, straight: number, radius: number, out: BeltPoint): BeltPoint {
  const half = straight / 2, arc = Math.PI * radius, round = 2 * (straight + arc);
  let v = u - round * Math.floor(u / round);
  if (v < straight) {
    out.y = radius;
    out.z = half - v;
    out.tilt = 0;
    return out;
  }
  v -= straight;
  if (v < arc) {
    const a = v / radius;
    out.y = radius * Math.cos(a);
    out.z = -half - radius * Math.sin(a);
    out.tilt = -a;
    return out;
  }
  v -= arc;
  if (v < straight) {
    out.y = -radius;
    out.z = -half + v;
    out.tilt = Math.PI;
    return out;
  }
  const a = (v - straight) / radius;
  out.y = -radius * Math.cos(a);
  out.z = half + radius * Math.sin(a);
  out.tilt = Math.PI - a;
  return out;
}

/** Tread links (mule tracks design, 2): how many round each main track and each flipper arm, and a link's size (m). */
const LINKS = 24;
const ARM_LINKS = 10;
const LINK_T = 0.03;
const LINK_L = 0.09;

/** A belt's links as one mesh, and a call that runs them round the belt by a distance. */
interface Tread {
  mesh: THREE.Mesh;
  setRun(run: number): void;
}

/**
 * `links` link boxes `w` wide spaced evenly round a belt (beltAt), as one mesh in `m` (one draw call, BoxGeometry's
 * attributes, so the material's program is the one it already has). setRun moves the links' vertices in place: no
 * allocation, and nothing to upload when the run has not changed.
 */
function tread(links: number, straight: number, radius: number, w: number, m: THREE.Material): Tread {
  const link = new THREE.BoxGeometry(w, LINK_T, LINK_L);
  const lp = link.getAttribute('position').array as Float32Array, ln = link.getAttribute('normal').array as Float32Array;
  const lu = link.getAttribute('uv').array as Float32Array, li = link.getIndex()!.array, n = lp.length / 3;
  const pos = new Float32Array(links * lp.length), nor = new Float32Array(links * ln.length), uv = new Float32Array(links * lu.length);
  const index: number[] = [];
  for (let k = 0; k < links; k++) {
    nor.set(ln, k * ln.length);
    uv.set(lu, k * lu.length);
    for (let j = 0; j < li.length; j++) index.push(li[j] + k * n);
  }
  link.dispose();
  const geo = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(pos, 3);
  at.setUsage(THREE.DynamicDrawUsage);
  geo.setIndex(index);
  geo.setAttribute('position', at);
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  // The links never leave the belt: bound it once.
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), straight / 2 + radius + LINK_L);
  const mesh = new THREE.Mesh(geo, m), p: BeltPoint = { y: 0, z: 0, tilt: 0 };
  const pitch = (2 * (straight + Math.PI * radius)) / links;
  let last = NaN;
  const setRun = (run: number) => {
    if (run === last) return;
    last = run;
    for (let k = 0; k < links; k++) {
      beltAt(k * pitch + run, straight, radius, p);
      const c = Math.cos(p.tilt), s = Math.sin(p.tilt), o = k * lp.length;
      for (let j = 0; j < lp.length; j += 3) {
        const y = lp[j + 1], z = lp[j + 2];
        pos[o + j] = lp[j];
        pos[o + j + 1] = p.y + y * c - z * s;
        pos[o + j + 2] = p.z + y * s + z * c;
      }
    }
    at.needsUpdate = true;
  };
  setRun(0);
  return { mesh, setRun };
}
```

Add to `MuleModel`:
```ts
  /**
   * Runs each track's tread links round its belt by the distance that track has run (m, + forward; left and right as it
   * faces), and turns that side's road wheels, its flipper arm's links and the arm's tip wheel with it.
   */
  setTracks(left: number, right: number): void;
```

In `buildMule`, replace the tracks block (from `// Tracks: a long dark block each side...` through its loop) with:
```ts
  // Tracks (mule tracks design, 2): each a belt round two end rollers, its tread links running round it with the track,
  // and four road wheels on its outer face that turn with it (a hub bar on each shows the turn). All in the tracks' and
  // wheels' own materials, so nothing new compiles in play.
  const trackW = 0.34, trackH = 0.42, side = G.muleGauge / 2, r = trackH / 2, straight = L - trackH, wheelR = 0.15;
  const treads: Tread[] = [], wheels: THREE.Mesh[][] = [[], []];
  for (const s of [-1, 1]) {
    box(trackW, trackH, straight, dark, s * side, r, 0);
    for (const e of [-1, 1]) {
      const roller = new THREE.Mesh(new THREE.CylinderGeometry(r, r, trackW, 12), dark);
      roller.rotation.z = Math.PI / 2;
      roller.position.set(s * side, r, (e * straight) / 2);
      root.add(roller);
    }
    const t = tread(LINKS, straight, r + LINK_T / 2, trackW + 0.02, grey);
    t.mesh.name = 'tread';
    t.mesh.position.set(s * side, r, 0);
    root.add(t.mesh);
    treads.push(t);
    for (let k = 0; k < 4; k++) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, 0.06, 8), grey);
      wheel.name = 'wheel';
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(s * (W / 2 + 0.01), 0.19, -L / 2 + 0.3 + (k * (L - 0.6)) / 3);
      wheel.add(new THREE.Mesh(new THREE.BoxGeometry(wheelR * 1.6, 0.07, 0.05), dark));
      root.add(wheel);
      wheels[s < 0 ? 0 : 1].push(wheel);
    }
  }
```
(`side` was `W / 2 - trackW / 2`, the same 0.53 m.) In the arms block, declare `armTreads: Tread[] = []` and
`tips: THREE.Mesh[] = []` beside `arms`, and in its loop, after `pivot.add(tipWheel);`, add:
```ts
    tipWheel.add(new THREE.Mesh(new THREE.BoxGeometry(armR * 1.6, armW + 0.03, 0.04), dark));
    // The arm's own belt, run with its side's track.
    const at = tread(ARM_LINKS, G.muleArmLength - armH, armH / 2 + LINK_T / 2, armW + 0.02, grey);
    at.mesh.name = 'armTread';
    at.mesh.position.z = -G.muleArmLength / 2;
    pivot.add(at.mesh);
    armTreads.push(at);
    tips.push(tipWheel);
```
In the returned object add:
```ts
    setTracks(left, right) {
      for (let i = 0; i < 2; i++) {
        const run = i === 0 ? left : right, ws = wheels[i];
        treads[i].setRun(run);
        armTreads[i].setRun(run);
        for (let k = 0; k < ws.length; k++) ws[k].rotation.x = -run / wheelR;
        tips[i].rotation.x = -run / armR;
      }
    },
```
(index 0 is the left side, x < 0: the mule faces −z with +x on its right). Update the `buildMule` comment: "two
tracks whose tread runs round them, with road wheels that turn, ...".

`src/game/session.ts`, `drawMule()`: after `md.setArms(m.pose.arm);` add
```ts
    // Each track's tread and wheels by how far it has run (mule tracks design, 2).
    md.setTracks(m.tracks.runL, m.tracks.runR);
```
and add "its tracks running;" to its doc comment. `debugMule()`: add `speed: number; left: number; right: number` to
its return type and `speed: m.tracks.speed, left: m.tracks.left, right: m.tracks.right,` to the object.

- [ ] **Step 4: Run the focused tests, then the whole suite once, and build**

Run: `npx vitest run tests/game/muleModel.test.ts && npx tsc --noEmit -p .`
Expected: PASS (the existing "builds and shows a load" test counts only BoxGeometry meshes directly under the root,
which still include the track boxes).

Run: `npx vitest run`
Expected: PASS (the one full run the user asked for, after all code tasks). A failure here in a test not touched by
Tasks 1–3 that is about time alone is fixed under ruling 14. Anything else is a bug to fix in the task it belongs to.

Run: `npm run build`
Expected: PASS.

- [ ] **Step 5: Look at it**

`npm run dev`, Chrome with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`: walk off with the mule following.
It turns on the spot with the tread running opposite ways, pulls away, curves with the outer tread faster, and stops
4 m from you with the tread stopped. Walk 6 m behind it: it backs up without turning. Build a 1 m step and walk up it:
the arms' links run during the climb. Fix anything that does not match the storyboard before committing.

- [ ] **Step 6: Commit**

```bash
git add src/game/muleModel.ts src/game/session.ts tests/game/muleModel.test.ts
git commit -m "feat(game): the mule's tread runs round its tracks and its wheels turn with them"
```

---

### Task 5: README, real-GPU check on five worlds, screenshots page (done by the controller)

Spec 3 (what you see) and 5 (the real-GPU check), the README, and the screenshots page in `reviews/`.

- README: after the "The mule finds its way" bullet add
  ```md
  - **The mule drives like a tracked vehicle.** It turns on the spot with its tracks running opposite ways (45° a
    second empty, 25° at its 10 t limit), drives curves with the outer track faster and slows into sharp ones, eases
    away and to a stop (a second to full speed, two loaded), and backs up a short way (up to 3 m) rather than turning
    round twice. Its tread runs and its road wheels turn with each track. The design is in
    [docs/design/mule-tracks.md](docs/design/mule-tracks.md).
  ```
  commit `docs: README on the mule driving like a tracked vehicle` (stage `README.md` by name).
- Real-GPU check in Chrome with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`, `npm run dev`, on one planet
  of each of the five types. Each needs pictures of: a pivot (the tread running opposite ways; `debugMule()` `left` =
  −`right`); a curve (the outer side faster); pulling away (the speed rising over a second); a reverse (walk 6 m behind
  it, `speed` < 0, heading unchanged); a stopped climb backing to its start; a climb with the arms' links running.
  Loaded with 10 t (`debugGive`), the half turn takes about 7 s. Frames hold 60 with vsync on, no frame over 50 ms
  while it turns, and nothing compiles on its first move (the tread meshes were in the warm-up).
- A screenshots page (a local HTML file in the project's git-ignored `reviews/` folder, e.g.
  `reviews/mule-tracks-review.html`, never the Desktop) for the user, following the storyboard's frames: pivot (four
  frames), curve, the tread and wheels close up moving and stopped, pull-away (equal-time frames), reverse, on each
  world.

---

## Spec coverage

| Spec | Task |
|---|---|
| 1 Today: heading jumps, on/off speed, still tracks, turning round twice after a stopped climb | 1, 2, 3, 4 |
| 2 Turning on the spot past ~45°, centre pivot, 45°/s empty to 25°/s at 10 t | 1 (law, rates), 2 (steering), 3 (tests in the mule) |
| 2 Turning while driving: outer track faster, same rate limit, slower when sharper, full rate at half speed | 1, 2 |
| 2 Pulling away and stopping: 1 s / 2 s, the same braking, slowing in time before a waypoint, a drop's edge, a stop near you | 1, 2 |
| 2 Reversing up to 3 m at half speed instead of turning round | 1, 3 |
| 2 Steering round things: chosen heading turned toward at the rate, moves only along the faced heading | 2 |
| 2 Lining up for a climb with the same turn and rate (90°/s goes) | 1 (tuning), 3 |
| 2 Tread links at each track's speed, forward / back / opposite; four road wheels per side turn; still when stopped | 1 (runs), 4 |
| 2 During a climb the tracks and the arms' small tracks run | 3, 4 |
| 2 Falling and settling: tracks still | 3 |
| 2 Nothing else changes (speeds, climb, planning, waiting, stuck) | 2, 3 (existing tests pass; rulings 2, 6, 11) |
| 3 What you see | 4, 5 |
| 4 Out of scope (dust, sound, marks, driving it yourself) | none |
| 5 Heading limit; 180° in 4 s / about 7 s | 1, 2, 3 |
| 5 Speed limit; top speed after about 1 s | 1, 2 |
| 5 Stops at a waypoint, a drop's edge, the follow distance without overshooting | 1, 2 |
| 5 2 m behind in reverse, 5 m behind by turning | 1, 3 |
| 5 Track speeds equal / opposite / outer faster / zero stopped or falling; drawn offset and wheel angle follow the runs | 1, 3, 4 |
| 5 Existing route, climb, wait and stuck tests pass, only timings adjusted | 1, 2, 3, 4 (full run) |
| 5 Real-GPU check on every world: pivot, curve, pull-away, reverse; 60 fps | 5 |
