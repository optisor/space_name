import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Mule } from '../../src/game/mule';
import { IN_LIFT, JUMPING, MULE_JETS_FITTED, NO_JETS, ON_MULE, coolingText, jetFlight } from '../../src/game/muleJets';
import { ARM_FOLD } from '../../src/game/muleClimb';
import { PathPlanner, Route, UP, WALK, type PathGround } from '../../src/game/mulePath';
import { accel, stopReach, turnRate } from '../../src/game/muleDrive';
import { MovingShapes, withMoving } from '../../src/game/movingShapes';

const G = T.gear;
type Solid = (x: number, y: number, z: number) => number;
type P = { x: number; y: number; z: number };
const DT = 1 / 60;
/** Flat floor: solid below y = 0. */
const floor: Solid = (_x, y) => (y < 0 ? 1 : -1);
/** The floor plus a ledge of height h for x ≥ 2. */
const ledge = (h: number): Solid => (x, y) => (y < 0 || (x >= 2 && y < h) ? 1 : -1);
/** The floor rising at `deg` degrees for x ≥ 2. */
const slope = (deg: number): Solid => (x, y) => (y < 0 || (x >= 2 && y < (x - 2) * Math.tan((deg * Math.PI) / 180)) ? 1 : -1);
/** Bumps on a hillside, m: up to `amp` either way, about 1.2 m apart along and across it. */
const bump = (x: number, z: number, amp: number): number => amp * Math.sin(5.3 * x) * Math.cos(5.1 * z + 0.7);
/** slope(deg), with bumps of 0.1 m on the rising part (a real hillside's fine detail). */
const bumpy = (deg: number, amp = 0.1): Solid => (x, y, z) =>
  (y < 0 || (x >= 2 && y < (x - 2) * Math.tan((deg * Math.PI) / 180) + bump(x, z, amp)) ? 1 : -1);
/** Level at 8 m for x < 2, then falling at `deg` degrees to the floor at 0, with bumps of `amp` on the way down. */
const fall = (deg: number, amp = 0): Solid => (x, y, z) => {
  const top = x < 2 ? 8 : 8 - (x - 2) * Math.tan((deg * Math.PI) / 180);
  return y < Math.max(0, top + (x >= 2 && top > 0 ? bump(x, z, amp) : 0)) ? 1 : -1;
};
/**
 * The ground a solidity fixture makes, as the route planner sees it: the top of each column, scanned down from 8 m in
 * 0.25 m steps and found to 1 mm by halving (+∞ when solid at 8 m, −∞ with no ground above −8 m). One per fixture, so
 * the planner keeps what it read.
 */
const grounds = new WeakMap<Solid, PathGround>();
const groundOf = (s: Solid): PathGround => {
  let g = grounds.get(s);
  if (!g) {
    g = {
      height: (x, z) => {
        const solid = (y: number) => !(s(x, y, z) <= 0);
        if (solid(8)) return Infinity;
        for (let y = 7.75; y >= -8; y -= 0.25) {
          if (!solid(y)) continue;
          let lo = y, hi = y + 0.25;
          for (let k = 0; k < 8; k++) {
            const m = (lo + hi) / 2;
            if (solid(m)) lo = m;
            else hi = m;
          }
          return hi;
        }
        return -Infinity;
      },
    };
    grounds.set(s, g);
  }
  return g;
};
/** Ground the planner is told is flat whatever the solidity says: the steering on its own, or a route it cannot follow. */
const flatGround: PathGround = { height: () => 0 };
const run = (m: Mule, s: Solid, seconds: number, target: P, each?: (m: Mule) => void, ground: PathGround = groundOf(s)) => {
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    m.step(DT, target, s, ground);
    each?.(m);
  }
};
const far: P = { x: 20, y: 0, z: 0 };
const flat = (m: Mule, p: P) => Math.hypot(p.x - m.x, p.z - m.z);
/** An angle wrapped into −π to π. */
const turn = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/**
 * Points round the edge of the 2 m × 1.4 m footprint, a tenth of each side apart, and its centre (forward is
 * (−sin heading, −cos heading)), less `inset` all round:
 * a block's corner can poke in between the ground samples, at most half their spacing (0.7 m across).
 */
const footprint = (m: Mule, inset = 0) => {
  const fx = -Math.sin(m.heading), fz = -Math.cos(m.heading), rx = Math.cos(m.heading), rz = -Math.sin(m.heading);
  const out: { x: number; z: number }[] = [];
  const L = 1 - inset, W = 0.7 - inset;
  for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) {
    const a = -L + (2 * L * i) / 10, b = -W + (2 * W * j) / 10;
    if (i === 0 || i === 10 || j === 0 || j === 10 || (i === 5 && j === 5)) out.push({ x: m.x + fx * a + rx * b, z: m.z + fz * a + rz * b });
  }
  return out;
};

describe('mule', () => {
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

  // A clock that stands still, so the time budget never cuts a step short and runs are deterministic.
  const realClock = Mule.clock;
  beforeEach(() => {
    Mule.clock = () => 0;
  });
  afterEach(() => {
    Mule.clock = realClock;
  });

  it('follows with at most 250 solidity calls a step, on the flat and up a 25° slope', () => {
    for (const s of [floor, slope(25)]) {
      let calls = 0, most = 0, total = 0;
      const counted: Solid = (x, y, z) => (calls++, s(x, y, z));
      // Facing the way already: a turn on the spot looks at all new ground at once (the time budget spreads that).
      const m = new Mule(0, 0, 0);
      m.heading = -Math.PI / 2;
      run(m, counted, 0.5, { x: 0, y: 0, z: 0 }, undefined, groundOf(s));
      calls = 0;
      // The bound holds for driving under way: pulling away from rest, its look ahead reads the ground its stopping
      // reach ahead while its moves still read ground no look has (columns are read once and remembered), so it applies
      // once it has driven that reach from rest.
      run(m, counted, 8, { x: 40, y: 0, z: 0 }, (n) => {
        if (n.x >= stopReach(0, DT)) most = Math.max(most, calls);
        total += calls;
        calls = 0;
      }, groundOf(s));
      expect(m.x).toBeGreaterThan(6);
      // At 4.5 m/s a step covers about twice the new ground it did at 2 m/s (measured 209 at most; 0.5 ms at the 95th
      // percentile in the game).
      expect(most).toBeLessThanOrEqual(250);
      // About twice what it was at 2 m/s (measured 135 on average): checked in the game's frame time.
      expect(total / (8 * 60)).toBeLessThan(150);
    }
  });

  it('stops a step at muleMsBudget of its clock and carries on next step', () => {
    // Each solidity call takes 20 µs on this clock.
    let now = 0;
    Mule.clock = () => now;
    const s: Solid = (x, y, z) => ((now += 0.02), floor(x, y, z));
    const m = new Mule(0, 0, 0);
    let most = 0;
    run(m, s, 6, far, () => {
      most = Math.max(most, now);
      now = 0;
    }, groundOf(floor));
    expect(most).toBeLessThanOrEqual(G.muleMsBudget + 1e-9);
    // Slower than its speed when a step's work does not fit, but on its way.
    expect(m.x).toBeGreaterThan(G.muleSpeed * 3 * 0.4);
  });

  it('keeps its pace when steps run out of time: the time of a cut step carries over', () => {
    // Each solidity call takes 20 µs on this clock, about what it costs in the game.
    let now = 0;
    Mule.clock = () => now;
    const s: Solid = (x, y, z) => ((now += 0.02), floor(x, y, z));
    const m = new Mule(0, 0, 0);
    m.heading = -Math.PI / 2;
    run(m, s, 1, { x: 0, y: 0, z: 0 }, () => (now = 0), groundOf(floor));
    run(m, s, 8.5, { x: 40, y: 0, z: 0 }, () => (now = 0), groundOf(floor));
    expect(m.x).toBeGreaterThanOrEqual(0.85 * G.muleSpeed * 8);
  });

  it('keeps its pace along its old route while a plan takes its own time beside the driving', () => {
    // Each solidity call takes 20 µs, about what it costs in the game. After 2 s you step aside: the new plan is over
    // ground where each height read takes 10 µs (every height read afresh), so it runs over many steps, each using up to
    // mulePathMs on top of the driving's muleMsBudget. A mule whose plan costs nothing sets the pace.
    let now = 0;
    Mule.clock = () => now;
    const s: Solid = (x, y, z) => ((now += 0.02), floor(x, y, z));
    const free = groundOf(floor);
    const slow: PathGround = { height: (x, z) => ((now += 0.01), free.height(x, z)) };
    const drive = (ground: PathGround) => {
      const m = new Mule(0, 0, 0);
      m.heading = -Math.PI / 2;
      const to = { x: 40, y: 0, z: 0 };
      run(m, s, 2, to, () => (now = 0), free);
      to.z = 2.5;
      const x = m.x, plans = m.plans;
      let planning = 0, most = 0;
      run(m, s, 1, to, () => {
        if (now > G.muleMsBudget) planning++;
        most = Math.max(most, now);
        now = 0;
      }, ground);
      return { gone: m.x - x, plans: m.plans - plans, planning, most };
    };
    const quick = drive(free), slowly = drive(slow);
    expect(slowly.plans).toBe(1);
    expect(quick.gone).toBeGreaterThan(0.7 * G.muleSpeed);
    // The slow plan's mule turns onto the new route late in the window and slows for the corner, which costs more at
    // 4.5 m/s: within a tenth of the quick one's way.
    expect(slowly.gone).toBeGreaterThanOrEqual(0.9 * quick.gone);
    // The plan did run over many steps, each over the driving's budget by at most the plan's time.
    expect(slowly.planning).toBeGreaterThan(10);
    expect(slowly.most).toBeLessThanOrEqual(G.muleMsBudget + G.mulePathMs + 0.1);
  });

  it('plans again every mulePathEvery of its own time, however its steps are cut short', () => {
    // Each solidity call takes 20 µs, so many steps are cut short and their time carried over (up to muleCatchUp: past
    // that the time is not its own, as it does not move in it either).
    let now = 0;
    Mule.clock = () => now;
    const s: Solid = (x, y, z) => ((now += 0.02), floor(x, y, z));
    const m = new Mule(0, 0, 0);
    m.heading = -Math.PI / 2;
    run(m, s, G.mulePathEvery - 0.5, { x: 40, y: 0, z: 0 }, () => (now = 0), groundOf(floor));
    expect(m.plans).toBe(1);
    run(m, s, 3, { x: 40, y: 0, z: 0 }, () => (now = 0), groundOf(floor));
    expect(m.plans).toBe(2);
  });

  it('falls from 4 m in about the free-fall time, on a slow clock too', () => {
    for (const cost of [0, 0.02]) {
      let now = 0;
      Mule.clock = () => now;
      const s: Solid = (x, y, z) => ((now += cost), floor(x, y, z));
      const m = new Mule(0, 4, 0);
      let t = 0;
      while (m.y > 1e-3 && t < 10) {
        m.step(DT, { x: 0, y: 0, z: 0 }, s, groundOf(floor));
        now = 0;
        t += DT;
      }
      const free = Math.sqrt((2 * 4) / G.muleFall);
      expect(t).toBeGreaterThan(free * 0.75);
      expect(t).toBeLessThan(free * 1.25);
    }
  });

  it("follows as before while its own shape is in the walker's solidity but not in its own", () => {
    const m = new Mule(0, 0, 0), shapes = new MovingShapes();
    run(m, floor, 15, far, (mm) => shapes.setMule(mm.x, mm.y, mm.z, mm.heading));
    expect(flat(m, far)).toBeLessThan(G.muleFollow + 0.5);
    expect(withMoving(floor, shapes)(m.x, m.y + 0.3, m.z)).toBe(1);
  });

  it('follows on flat ground and stops about 4 m behind', () => {
    const m = new Mule(0, 0, 0);
    run(m, floor, 15, far);
    expect(flat(m, far)).toBeGreaterThan(G.muleFollow - 0.1);
    expect(flat(m, far)).toBeLessThan(G.muleFollow + 0.1);
    expect(m.y).toBeCloseTo(0, 3);
    expect(m.mode).toBe('follow');
    expect(m.stuck).toBe(false);
  });

  it('moves at its speed and does not move when the target is within the follow distance', () => {
    const m = new Mule(0, 0, 0);
    // A run-up (2 s turning to face you, 1 s pulling away), then a second at its speed.
    run(m, floor, 3.5, far);
    const x = m.x;
    run(m, floor, 1, far);
    expect(m.x - x).toBeGreaterThan(G.muleSpeed * 0.95);
    expect(m.x - x).toBeLessThan(G.muleSpeed * 1.05);
    const n = new Mule(0, 0, 0);
    run(n, floor, 2, { x: 3, y: 0, z: 0 });
    expect(n.x).toBe(0);
  });

  it('stays when told', () => {
    const m = new Mule(0, 0, 0);
    expect(m.toggle()).toBe('stay');
    run(m, floor, 5, far);
    expect(m.x).toBe(0);
    expect(m.z).toBe(0);
    expect(m.stuck).toBe(false);
    expect(m.toggle()).toBe('follow');
    run(m, floor, 4, far);
    expect(m.x).toBeGreaterThan(1);
  });

  it('climbs a 0.5 m step driving, and a 0.6 m one only as a climb on its route', () => {
    const a = new Mule(0, 0, 0);
    let climbed = false;
    run(a, ledge(G.muleStep), 10, far, (m) => (climbed ||= m.climbing));
    expect(a.x).toBeGreaterThan(4);
    expect(a.y).toBeCloseTo(G.muleStep, 3);
    expect(climbed).toBe(false);
    const b = new Mule(0, 0, 0);
    run(b, ledge(0.6), 15, far, (m) => {
      // Never over the edge while steering: only a climb takes it up.
      if (!m.climbing && m.y < 0.3) for (const c of footprint(m)) expect(c.x).toBeLessThan(2);
    });
    expect(b.y).toBeCloseTo(0.6, 3);
    expect(b.x).toBeGreaterThan(4);
  });

  it('climbs a 1 m step up and down its route, ending level, with its cargo', () => {
    for (const up of [true, false]) {
      // Up: the ground rises 1 m at x = 2. Down: it falls 1 m there, the mule starting on top.
      const s: Solid = up ? ledge(1) : (x, y) => (y < (x < 2 ? 1 : 0) ? 1 : -1);
      const m = new Mule(0, up ? 0 : 1, 0);
      m.cargo.add({ kind: 'block', material: 2 }, 1500);
      let climbing = 0, steepest = 0;
      run(m, s, 15, far, (n) => {
        if (n.climbing) climbing += DT;
        steepest = Math.max(steepest, Math.abs(n.pose.pitch));
      });
      expect(m.y).toBeCloseTo(up ? 1 : 0, 3);
      expect(m.x).toBeGreaterThan(6);
      expect(climbing).toBeCloseTo(up ? G.muleClimbUp : G.muleClimbDown, 1);
      expect(steepest).toBeCloseTo((G.muleClimbPitch * Math.PI) / 180, 2);
      expect(m.climbing).toBe(false);
      expect(m.pose.pitch).toBe(0);
      expect(m.pose.arm).toBeCloseTo(ARM_FOLD, 9);
      expect(m.cargo.count(2)).toBe(1);
    }
  });

  it('refuses a climb with no room above or no footing on top, and does not climb there', () => {
    // The planner is told of a clean 1 m step; the solidity has a roof 2 m up over it, or a top only 1 m deep.
    const step = ledge(1);
    const roof: Solid = (x, y) => (y < 0 || (x >= 2 && y < 1) || (x >= 1.5 && y >= 2 && y < 3) ? 1 : -1);
    const shallow: Solid = (x, y) => (y < 0 || (x >= 2 && x < 3 && y < 1) ? 1 : -1);
    for (const s of [roof, shallow]) {
      const m = new Mule(0, 0, 0);
      run(m, s, 10, far, (n) => expect(n.climbing).toBe(false), groundOf(step));
      expect(m.y).toBeCloseTo(0, 3);
    }
  });

  it('stops a climb when the ground under it changes, and settles onto the ground', () => {
    let dug = false;
    const step = ledge(1);
    const s: Solid = (x, y) => (y < 0 || (!dug && x >= 2 && y < 1) ? 1 : -1);
    const m = new Mule(0, 0, 0);
    for (let t = 0; !m.climbing && t < 10; t += DT) m.step(DT, far, s, groundOf(step));
    expect(m.climbing).toBe(true);
    // Well tipped up, the step is dug away under its arms.
    run(m, s, 1.9, far, undefined, groundOf(step));
    const pitch = m.pose.pitch, arm = m.pose.arm;
    expect(pitch).toBeGreaterThan(0.3);
    dug = true;
    m.groundChanged([{ x: 2, z: 0 }]);
    expect(m.climbing).toBe(false);
    // No snap: the pose is kept, then eases back to rest over muleClimbEase, a steady share each step, as it settles.
    expect(m.pose.pitch).toBe(pitch);
    expect(m.pose.arm).toBe(arm);
    const most = DT / G.muleClimbEase + 1e-9;
    let p = pitch, a = arm;
    run(m, s, G.muleClimbEase + DT, { x: m.x, y: 0, z: m.z }, (n) => {
      expect(Math.abs(n.pose.pitch - p)).toBeLessThanOrEqual(pitch * most);
      expect(Math.abs(n.pose.arm - a)).toBeLessThanOrEqual(Math.abs(arm - ARM_FOLD) * most);
      p = n.pose.pitch;
      a = n.pose.arm;
    }, groundOf(step));
    expect(m.pose.pitch).toBe(0);
    expect(m.pose.arm).toBeCloseTo(ARM_FOLD, 9);
    expect(m.settling).toBe(0);
    run(m, s, 3, { x: m.x, y: 0, z: m.z }, undefined, groundOf(step));
    expect(m.y).toBeCloseTo(0, 3);
  });

  /**
   * A 1 m step at x = 2 with blocks dug out of it: each dig takes the top block of the column whose low corner is
   * (x, z) and tells the mule. The ground is level with the flat below the step and level with its top past it.
   */
  const diggable = () => {
    const dug = new Set<string>();
    const step = ledge(1);
    const s: Solid = (x, y, z) => (dug.has(`${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`) ? -1 : step(x, y, z));
    const dig = (m: Mule, x: number, z: number) => {
      dug.add(`${x},${x >= 2 ? 0 : -1},${z}`);
      m.groundChanged([{ x, z }]);
    };
    return { s, dig };
  };
  /** The block whose centre is about 2 m to the side of the mule (left of it, driving east): not under its 1.4 m width. */
  const beside = (m: Mule) => ({ x: Math.floor(m.x), z: Math.round(m.z + 1.5) });
  type Stage = { climbStage: number };

  it('climbs on while blocks are dug 2 m to the side of its path: one climb, never stopped, on top', () => {
    const { s, dig } = diggable();
    const m = new Mule(0, 0, 0);
    let starts = 0, was = false, since = 0;
    run(m, s, 12, far, (n) => {
      since += DT;
      if (since >= 0.5) {
        since = 0;
        const b = beside(n);
        dig(n, b.x, b.z);
      }
      if (n.climbing && !was) starts++;
      // A climb that ends ends on top: it is never stopped partway.
      if (!n.climbing && was) expect(n.y).toBeCloseTo(1, 3);
      was = n.climbing;
    });
    expect(starts).toBe(1);
    expect(m.y).toBeCloseTo(1, 3);
    expect(m.x).toBeGreaterThan(5);
  });

  it('lines up and climbs on while blocks are dug 2 m to the side: it lines up once, planning nothing meanwhile', () => {
    const { s, dig } = diggable();
    // At the climb's start, facing back west: it turns 180° to line up, 4 s at muleTurnRate.
    const m = new Mule(0.25, 0, 0.25);
    m.heading = Math.PI / 2;
    let lineUps = 0, stage = 0, since = 0, plans = -1, climbs = 0;
    run(m, s, 12, far, (n) => {
      const now = (n as unknown as Stage).climbStage;
      if (now !== 0 && now !== 3) {
        if (stage === 0) lineUps++;
        if (plans < 0) plans = n.plans;
        expect(n.plans).toBe(plans);
        since += DT;
        if (since >= 0.5) {
          since = 0;
          const b = beside(n);
          dig(n, b.x, b.z);
        }
      }
      if (now === 3 && stage !== 3) climbs++;
      stage = now;
    });
    expect(lineUps).toBe(1);
    expect(climbs).toBe(1);
    expect(m.y).toBeCloseTo(1, 3);
  });

  it('finishes easing a stopped climb before it starts the next, the arms never snapping', () => {
    const g = G as { mulePathExpand: number };
    const was = g.mulePathExpand;
    // Plans finish in a step, so the same route is back at once.
    g.mulePathExpand = 1e6;
    try {
      const step = ledge(1);
      const m = new Mule(0, 0, 0);
      for (let t = 0; !m.climbing && t < 10; t += DT) m.step(DT, far, step, groundOf(step));
      // Just begun, the arms swinging up, still within mulePathAlign of its start: it can line up again on the spot.
      run(m, step, 0.15, far);
      expect(m.climbing).toBe(true);
      const arm = m.pose.arm;
      expect(arm - ARM_FOLD).toBeGreaterThan(0.05);
      // A change on its corridor stops it; the ground is as before, so it plans the same climb straight back.
      m.groundChanged([{ x: 1, z: 0 }]);
      expect(m.climbing).toBe(false);
      const most = (arm - ARM_FOLD) * (DT / G.muleClimbEase) + 1e-9;
      // Until muleClimbEase has gone by (to within half a step) it does not climb, and the arms ease steadily.
      let a = arm, since = 0, climbs = 0, wasClimbing = false;
      run(m, step, 8, far, (n) => {
        since += DT;
        if (since < G.muleClimbEase - DT / 2) {
          expect(n.climbing).toBe(false);
          expect(n.settling).toBeGreaterThan(0);
          expect(Math.abs(n.pose.arm - a)).toBeLessThanOrEqual(most);
        }
        a = n.pose.arm;
        if (n.climbing && !wasClimbing) climbs++;
        wasClimbing = n.climbing;
      });
      expect(climbs).toBe(1);
      expect(m.y).toBeCloseTo(1, 3);
    } finally {
      g.mulePathExpand = was;
    }
  });

  it('stops a climb for a block dug under its side, its near face 0.75 m off its path: that is its ground', () => {
    const { s, dig } = diggable();
    const m = new Mule(0, 0, 0);
    for (let t = 0; !m.climbing && t < 10; t += DT) m.step(DT, far, s, groundOf(s));
    run(m, s, 1, far, undefined, groundOf(s));
    expect(m.climbing).toBe(true);
    // The way runs at z 0.25 (a cell centre), so the block z 1..2 has its near face 0.75 m off: inside 0.7 + 0.3 m.
    dig(m, Math.floor(m.x), Math.floor(m.z + 0.9));
    expect(m.climbing).toBe(false);
  });

  it('keeps a climb it is lining up when a plan finished meanwhile gives the same climb, and drops it for another route', () => {
    type Inside = Stage & { planner: PathPlanner; take(p: PathPlanner): void };
    const step = ledge(1);
    const finish = (m: Mule, to: P) => {
      const p = (m as unknown as Inside).planner;
      p.start(m.x, m.z, to.x, to.y, to.z);
      while (!p.work(groundOf(step), 1e9, () => true));
      (m as unknown as Inside).take(p);
    };
    // At the climb's start facing back west, turning to line up.
    const m = new Mule(0.25, 0, 0.25);
    m.heading = Math.PI / 2;
    for (let t = 0; (m as unknown as Stage).climbStage === 0 && t < 5; t += DT) m.step(DT, far, step, groundOf(step));
    run(m, step, 0.5, far);
    expect((m as unknown as Stage).climbStage).toBe(1);
    const h = m.heading;
    // The same climb: it turns on from where it is and climbs.
    finish(m, far);
    expect((m as unknown as Stage).climbStage).toBe(1);
    expect(m.heading).toBe(h);
    let climbs = 0, was = false;
    run(m, step, 9, far, (n) => {
      if (n.climbing && !was) climbs++;
      was = n.climbing;
    });
    expect(climbs).toBe(1);
    expect(m.y).toBeCloseTo(1, 3);
    // Another route (you went back the other way, below): the climb being lined up is dropped.
    const n = new Mule(0.25, 0, 0.25);
    n.heading = Math.PI / 2;
    for (let t = 0; (n as unknown as Stage).climbStage === 0 && t < 5; t += DT) n.step(DT, far, step, groundOf(step));
    expect((n as unknown as Stage).climbStage).toBe(1);
    finish(n, { x: -20, y: 0, z: 0 });
    expect((n as unknown as Stage).climbStage).toBe(0);
  });

  it('drops a plan begun just before a climb once the climb is over, and never drives back down to it', () => {
    const g = G as { mulePathExpand: number };
    const was = g.mulePathExpand;
    try {
      const step = ledge(1);
      type Inside = { planner: { busy: boolean } | null };
      // The step the climb begins on, planning at full speed.
      // From 10 m short of the step, facing it.
      const a = new Mule(-10, 0, 0);
      a.heading = -Math.PI / 2;
      let n = 0;
      for (; !a.climbing && n < 1000; n++) a.step(DT, far, step, groundOf(step));
      expect(a.climbing).toBe(true);
      // Again, but a few steps before the climb you step aside: that plan runs slowly and is under way as it climbs.
      const m = new Mule(-10, 0, 0);
      m.heading = -Math.PI / 2;
      const to = { ...far };
      let busyAtClimb = false;
      for (let j = 0; !m.climbing && j < 1000; j++) {
        if (j === n - 4) {
          g.mulePathExpand = 4;
          to.z = 3;
        }
        m.step(DT, to, step, groundOf(step));
        if (m.climbing) busyAtClimb = (m as unknown as Inside).planner!.busy;
      }
      expect(busyAtClimb).toBe(true);
      for (let t = 0; m.climbing && t < 10; t += DT) m.step(DT, to, step, groundOf(step));
      expect(m.climbing).toBe(false);
      // On top, it never drives back toward the edge it climbed.
      const top = m.x;
      let least = top;
      run(m, step, 3, to, (k) => (least = Math.min(least, k.x)));
      expect(least).toBeGreaterThan(top - 0.05);
      expect(m.y).toBeCloseTo(1, 3);
    } finally {
      g.mulePathExpand = was;
    }
  });

  it('looks again without stopping a climb or forgetting the ground when nothing changed (unloading, crew lost)', () => {
    let reads = 0;
    const step = ledge(1), counted: PathGround = { height: (x, z) => (reads++, groundOf(step).height(x, z)) };
    const m = new Mule(0, 0, 0);
    for (let t = 0; !m.climbing && t < 10; t += DT) m.step(DT, far, step, counted);
    expect(m.climbing).toBe(true);
    m.lookAgain();
    expect(m.climbing).toBe(true);
    run(m, step, 6, far, undefined, counted);
    expect(m.y).toBeCloseTo(1, 3);
    // Its planner kept every height: a plan from here on reads only cells it never read.
    const before = reads;
    m.lookAgain();
    run(m, step, 0.5, { x: 0, y: 0, z: 0 }, undefined, counted);
    const after = reads - before;
    m.groundChanged();
    reads = 0;
    run(m, step, 0.5, { x: 0, y: 0, z: 0 }, undefined, counted);
    expect(after).toBeLessThan(reads);
  });

  it('drops a climb it was lining up when a plan under way gives it another route, and plans on after', () => {
    const g = G as { mulePathExpand: number };
    const was = g.mulePathExpand;
    try {
      const step = ledge(1);
      const m = new Mule(0, 0, 0);
      const to = { x: 20, y: 0, z: 0 };
      while (m.plans === 0 || m.x === 0) m.step(DT, to, step, groundOf(step));
      // You turn back west just before it lines up at the climb: that plan runs slowly, finishing while it turns.
      g.mulePathExpand = 4;
      to.x = -20;
      const h = m.heading;
      let turned = false;
      run(m, step, 3, to, (n) => (turned ||= Math.abs(turn(n.heading - h)) > 0.3));
      g.mulePathExpand = was;
      expect(turned).toBe(true);
      expect(m.climbing).toBe(false);
      const plans = m.plans;
      to.z = 5;
      run(m, step, 0.5, to);
      expect(m.plans).toBe(plans + 1);
    } finally {
      g.mulePathExpand = was;
    }
  });

  it('lining up, a look carried over many steps and a long climb are progress: never stuck, no plan mid-climb', () => {
    // A 12 s climb (past muleStuck and mulePathBlocked); each solidity call over the step (at 1.25 m and up) takes 2 ms
    // while it is still below, so the look at the step runs one such call a step.
    const g = G as { muleClimbUp: number };
    const was = g.muleClimbUp;
    g.muleClimbUp = 12;
    try {
      let now = 0;
      Mule.clock = () => now;
      const step = ledge(1);
      const m = new Mule(0, 0, 0);
      let slowSteps = 0, slow = false;
      const s: Solid = (x, y, z) => {
        if (y >= 1.25 && m.y < 0.5) {
          now += 2;
          slow = true;
        }
        return step(x, y, z);
      };
      let plans = -1, climbed = 0;
      run(m, s, 25, far, (n) => {
        if (slow) slowSteps++;
        slow = false;
        now = 0;
        expect(n.stuck).toBe(false);
        if (plans < 0 && n.plans > 0) plans = n.plans;
        if (n.climbing) {
          climbed += DT;
          expect(n.plans).toBe(plans);
        }
      }, groundOf(step));
      expect(slowSteps).toBeGreaterThan(10);
      expect(climbed).toBeCloseTo(12, 1);
      expect(m.y).toBeCloseTo(1, 3);
      expect(m.x).toBeGreaterThan(6);
    } finally {
      g.muleClimbUp = was;
    }
  });

  it('climbs a 40° slope, bumps and all, but not a 50° one', () => {
    for (const s of [slope(40), bumpy(40)]) {
      const a = new Mule(0, 0, 0);
      run(a, s, 20, far);
      expect(a.x).toBeGreaterThan(8);
      expect(a.y).toBeGreaterThan(5);
    }
    const b = new Mule(0, 0, 0);
    // It may nose onto the foot of it (y is the footprint's highest point), but gets no further.
    run(b, slope(50), 20, far, (m) => {
      expect(m.x).toBeLessThan(3);
      expect(m.y).toBeLessThan(1.81 * Math.tan((50 * Math.PI) / 180) / Math.tan((40 * Math.PI) / 180));
    });
  });

  it('never drives up a bank much steeper than its limit: 1.5 m at 70°, or a 3 m ridge with 60° sides', () => {
    const k70 = Math.tan((70 * Math.PI) / 180), k60 = Math.tan((60 * Math.PI) / 180);
    const bank: Solid = (x, y) => (y < Math.max(0, Math.min(1.5, (x - 2) * k70)) ? 1 : -1);
    const ridge: Solid = (x, y) => (y < Math.max(0, 3 - Math.abs(x - 7) * k60) ? 1 : -1);
    for (const [s, foot] of [[bank, 2], [ridge, 7 - 3 / k60]] as const) {
      const m = new Mule(0, 0, 0);
      m.heading = -Math.PI / 2;
      // Its tracks refuse it, even with the planner's map reading the ground flat: it may nose onto the foot, its middle
      // never more than a quarter metre onto it (measured: 1.96 against the bank's foot at 2, 5.41 against the ridge's
      // at 5.27).
      let most = 0;
      run(m, s, 20, far, (n) => (most = Math.max(most, n.x)), flatGround);
      expect(most).toBeLessThan(foot + 0.25);
    }
  });

  it('turns and follows you away from a drop of 1.1 to 1.5 m it stands nosed up to', () => {
    for (const d of [1.1, 1.2, 1.3, 1.5]) {
      // The ground drops d m from x = 2; it faces the drop with its front edge at the rim.
      const s: Solid = (x, y) => (y < (x >= 2 ? -d : 0) ? 1 : -1);
      const m = new Mule(2 - G.muleLength / 2 - 0.02, 0, 0);
      m.heading = -Math.PI / 2;
      run(m, s, 20, { x: -14, y: 0, z: 0 });
      expect(m.x).toBeLessThan(-8);
      expect(m.stuck).toBe(false);
    }
  });

  it('drives away from a drop of 1.1 to 1.5 m its nose or one corner already hangs over', () => {
    for (const d of [1.1, 1.2, 1.3, 1.5])
      for (const corner of [false, true]) {
        // Its front row's samples lie over the drop (all of them, or only the front left corner's).
        const s: Solid = (x, y, z) => (y < (x >= 0.6 && (!corner || z <= -0.4) ? -d : 0) ? 1 : -1);
        const m = new Mule(0, 0, 0);
        m.heading = -Math.PI / 2;
        run(m, s, 20, { x: -14, y: 0, z: 0 });
        expect(m.x).toBeLessThan(-8);
        expect(m.stuck).toBe(false);
      }
  });

  it('plans round ground its route says it can drive but its tracks refuse, rather than trying the same way until stuck', () => {
    // A ridge 3 m high with 60° sides from z = −3 to 3 across the way, which the planner's map does not show (as on a
    // hillside the map reads gentler than the rock is): too steep there, it has the planner leave that ground out and
    // goes round (measured: past it in 33 s; without, stuck at 16 s, still facing the ridge).
    const k = Math.tan((60 * Math.PI) / 180);
    const ridge: Solid = (x, y, z) => (y < 0 || (Math.abs(z) < 3 && y < 3 - Math.abs(x - 8) * k) ? 1 : -1);
    const m = new Mule(0, 0, 0);
    m.heading = -Math.PI / 2;
    let stuck = false;
    run(m, ridge, 45, far, (n) => (stuck ||= n.stuck), flatGround);
    expect(m.x).toBeGreaterThan(10);
    expect(stuck).toBe(false);
  });

  it('with you down a hillside it can drive, it rests the follow distance across and says it is following, not waiting', () => {
    // You 6 m along a 40° fall from the top, 3.4 m below where it rests: over 4.5 m off in 3D, but no rim between.
    const s = fall(40);
    const m = new Mule(-4, 8, 0);
    const you = { x: 6, y: 8 - 4 * Math.tan((40 * Math.PI) / 180), z: 0 };
    run(m, s, 10, you);
    expect(Math.hypot(m.x - you.x, m.y - you.y, m.z - you.z)).toBeGreaterThan(G.muleFollow + G.muleRimWait);
    expect(m.waiting).toBe(false);
  });

  it('drives down a 40° slope, bumps and all, but not down a 50° one', () => {
    for (const s of [fall(40), fall(40, 0.1)]) {
      const a = new Mule(0, 8, 0);
      run(a, s, 25, far);
      expect(a.x).toBeGreaterThan(10);
      expect(a.y).toBeLessThan(1);
    }
    const b = new Mule(0, 8, 0);
    // It stops at the rim, at most nosing over it.
    run(b, fall(50), 20, far, (m) => {
      expect(m.x).toBeLessThan(3);
    });
    expect(b.y).toBeGreaterThan(7);
  });

  it('goes around a wall\'s end on either side', () => {
    for (const end of [1, -1]) {
      // A 3 m wall across the way at 4 ≤ x < 5, running off to one side forever and ending 1 m to the other.
      const wall: Solid = (x, y, z) => (y < 0 || (x >= 4 && x < 5 && y < 3 && z * end < 1) ? 1 : -1);
      const m = new Mule(0, 0, 0);
      run(m, wall, 40, far, (n) => {
        for (const c of footprint(n, 0.36)) expect(c.x >= 4 && c.x < 5 && c.z * end < 1).toBe(false);
      });
      expect(m.x).toBeGreaterThan(10);
      expect(m.stuck).toBe(false);
    }
  });

  it('waits at the nearest spot in a closed pit, not stuck, and comes out when a way opens', () => {
    let open = false;
    // A 6 m pit 2 m deep; opened, a gap to the east.
    const pit: Solid = (x, y, z) => (y < 0 || (y < 2 && (Math.abs(x) >= 3 || Math.abs(z) >= 3) && !(open && x > 0 && Math.abs(z) < 1.5)) ? 1 : -1);
    const m = new Mule(0, 0, 0);
    run(m, pit, 12, far);
    expect(m.waiting).toBe(true);
    expect(m.stuck).toBe(false);
    expect(Math.abs(m.x)).toBeLessThan(3);
    open = true;
    m.groundChanged();
    run(m, pit, 30, far);
    expect(m.waiting).toBe(false);
    expect(m.x).toBeGreaterThan(5);
  });

  it('is stuck only when it cannot follow its own route for 10 s, and clears when the target comes back', () => {
    // The planner is told the ground is flat; the solidity has it in a closed 6 m pit 2 m deep, so its route runs
    // into a wall it cannot pass, plan after plan.
    const pit: Solid = (x, y, z) => (y < 0 || (y < 2 && (Math.abs(x) >= 3 || Math.abs(z) >= 3)) ? 1 : -1);
    const m = new Mule(0, 0, 0);
    run(m, pit, 12.5, far, undefined, flatGround);
    expect(m.stuck).toBe(false);
    run(m, pit, 3, far, undefined, flatGround);
    expect(m.stuck).toBe(true);
    expect(m.plans).toBeGreaterThan(1);
    m.step(DT, { x: m.x + 2, y: 0, z: m.z }, pit, flatGround);
    expect(m.stuck).toBe(false);
  });

  it('blocked far off on a route that reaches you, with a step on the straight way to you, it goes stuck, not waiting', () => {
    // As above, but the ground off the planner's cell centres has a 3 m step at x = 10 on its straight way to you: it is
    // blocked 17 m from you, not resting at its follow distance on a rim, so it is stuck (atRim never calls it waiting).
    const pit: Solid = (x, y, z) => (y < 0 || (y < 2 && (Math.abs(x) >= 3 || Math.abs(z) >= 3)) ? 1 : -1);
    const centre = (v: number) => Math.abs(v / G.mulePathCell - Math.floor(v / G.mulePathCell) - 0.5) < 1e-9;
    const stepped: PathGround = { height: (x, z) => (centre(x) && centre(z) ? 0 : x >= 10 ? 3 : 0) };
    const m = new Mule(0, 0, 0);
    let waited = false;
    run(m, pit, 15.5, far, (n) => (waited ||= n.waiting), stepped);
    expect(waited).toBe(false);
    expect(m.stuck).toBe(true);
  });

  it('with you up a ledge 3 m over it, it rests below and says it is waiting, not following', () => {
    // A 3 m wall face at x = 0, you on top 1 m back from its edge: it rests the follow distance across, below you.
    const wall: Solid = (x, y) => (y < (x < 0 ? 3 : 0) ? 1 : -1);
    for (const sx of [6.25, 9.25, 7.1]) {
      const m = new Mule(sx, 0, 0.25);
      const you = { x: -0.5, y: 3, z: 0.5 };
      run(m, wall, 20, you);
      expect(Math.hypot(m.x - you.x, m.z - you.z)).toBeLessThanOrEqual(G.muleFollow + 0.25);
      expect(m.waiting).toBe(true);
      expect(m.stuck).toBe(false);
    }
  });

  it('never moves into unknown ground', () => {
    // Unknown beyond x = 2 at every height.
    const wall: Solid = (x, y) => (x >= 2 ? NaN : y < 0 ? 1 : -1);
    const a = new Mule(0, 0, 0);
    run(a, wall, 20, far, (m) => {
      for (const c of footprint(m)) expect(c.x).toBeLessThan(2);
    });
    // Unknown ground beyond x = 2: it does not fall through.
    const ground: Solid = (x, y) => (y < 0 ? (x >= 2 ? NaN : 1) : -1);
    const b = new Mule(0, 0, 0);
    run(b, ground, 10, far, (m) => expect(m.y).toBeCloseTo(0, 3));
    expect(b.x).toBeGreaterThan(10);
    // Dropped above unknown: it lands on it.
    const c = new Mule(5, 3, 0);
    run(c, ground, 5, { x: 5, y: 0, z: 0 });
    expect(c.y).toBeCloseTo(0, 3);
  });

  it('falls onto the ground under gravity', () => {
    const m = new Mule(0, 2, 0);
    m.step(DT, { x: 0, y: 0, z: 0 }, floor, groundOf(floor));
    expect(m.y).toBeLessThan(2);
    expect(m.y).toBeGreaterThan(1.9);
    run(m, floor, 3, { x: 0, y: 0, z: 0 });
    expect(m.y).toBeCloseTo(0, 3);
  });

  it('drives off undermined ground instead of dropping into the hole', () => {
    let dug = false;
    // The block under its middle is dug out; there is rock again 1 m down.
    const s: Solid = (x, y, z) => {
      if (dug && x >= -0.5 && x < 0.5 && z >= -0.5 && z < 0.5 && y >= -1 && y < 0) return -1;
      return y < 0 ? 1 : -1;
    };
    for (const stay of [false, true]) {
      dug = false;
      const m = new Mule(0, 0, 0);
      m.heading = -Math.PI / 2;
      if (stay) m.toggle();
      const here = { x: 0, y: 0, z: 0 };
      run(m, s, 0.5, here);
      dug = true;
      m.groundChanged();
      let lowest = m.y;
      run(m, s, 5, here, (n) => (lowest = Math.min(lowest, n.y)));
      expect(lowest).toBeGreaterThan(-0.01);
      expect(m.y).toBeCloseTo(0, 3);
      expect(Math.hypot(m.x, m.z)).toBeLessThanOrEqual(G.muleEscape);
      expect(s(m.x, m.y - 0.01, m.z)).toBeGreaterThan(0);
      expect(m.stuck).toBe(false);
    }
  });

  /**
   * Digs a 7 m square hole 4 m deep under a mule standing at the origin, then runs it for `seconds`, counting solidity
   * calls per step, with tuning overridden meanwhile.
   */
  const undermine = (o: { escape?: number; calls?: number; follow?: P; seconds?: number }) => {
    const g = G as { muleEscapeBudget: number; muleCallBudget: number };
    const was = { e: g.muleEscapeBudget, c: g.muleCallBudget };
    if (o.escape !== undefined) g.muleEscapeBudget = o.escape;
    if (o.calls !== undefined) g.muleCallBudget = o.calls;
    try {
      let dug = false, calls = 0;
      const at: Solid = (x, y, z) => (dug && Math.abs(x) < 3.5 && Math.abs(z) < 3.5 && y >= -4 && y < 0 ? -1 : y < 0 ? 1 : -1);
      const s: Solid = (x, y, z) => (calls++, at(x, y, z));
      const m = new Mule(0, 0, 0);
      m.heading = -Math.PI / 2;
      if (!o.follow) m.toggle();
      const here = { x: 0, y: 0, z: 0 };
      run(m, s, 0.5, here, undefined, groundOf(at));
      dug = true;
      m.groundChanged();
      calls = 0;
      let most = 0, still = 0, lowest = m.y;
      run(m, s, o.seconds ?? 8, o.follow ?? here, (n) => {
        most = Math.max(most, calls);
        if (n.x === 0 && n.z === 0) still++;
        lowest = Math.min(lowest, n.y);
        calls = 0;
      }, groundOf(at));
      return { most, still, lowest, x: m.x, y: m.y, z: m.z };
    } finally {
      g.muleEscapeBudget = was.e;
      g.muleCallBudget = was.c;
    }
  };

  it('spreads the escape search over frames and still finds the same spot', () => {
    const all = undermine({ escape: 10000, calls: Infinity }), spread = undermine({ calls: Infinity });
    expect(all.most).toBeGreaterThan(spread.most * 1.5);
    expect(spread.still).toBeGreaterThan(1);
    expect(spread.lowest).toBeGreaterThan(-0.01);
    expect([spread.x, spread.y, spread.z]).toEqual([all.x, all.y, all.z]);
    expect(Math.hypot(spread.x, spread.z)).toBeGreaterThan(3);
  });

  it('keeps every step within a budget of solidity calls, and still ends at the same spot', () => {
    // A budget low enough that the work must carry over.
    const budget = 300;
    const free = undermine({ escape: 10000, calls: Infinity }), kept = undermine({ calls: budget });
    expect(free.most).toBeGreaterThan(budget);
    expect(kept.most).toBeLessThanOrEqual(budget);
    expect(kept.lowest).toBeGreaterThan(-0.01);
    expect([kept.x, kept.y, kept.z]).toEqual([free.x, free.y, free.z]);
    // Following a target beyond the hole: it escapes, then steers round the hole, all within budget.
    const led = undermine({ follow: far, seconds: 25, calls: budget });
    expect(led.most).toBeLessThanOrEqual(budget);
    expect(led.lowest).toBeGreaterThan(-0.01);
    expect(led.x).toBeGreaterThan(10);
  });

  it('plans from the rim it stands on, not from the hole its planner cell reaches into', () => {
    // A 7 m square hole 4 m deep; it stands with its centre on the hole's west rim, x = −3.5, the edge of a planner cell
    // whose middle is over the hole.
    const s: Solid = (x, y, z) => (y < (Math.abs(x) < 3.5 && Math.abs(z) < 3.5 ? -4 : 0) ? 1 : -1);
    const m = new Mule(-3.5, 0, 0);
    m.heading = -Math.PI / 2;
    for (let t = 0; m.plans === 0 || (m as unknown as { planner: PathPlanner }).planner.busy; t += DT) {
      expect(t).toBeLessThan(2);
      m.step(DT, far, s, groundOf(s));
    }
    const r = (m as unknown as { route: { length: number; y: Float64Array; reached: boolean } }).route;
    expect(r.reached).toBe(true);
    for (let i = 0; i < r.length; i++) expect(r.y[i]).toBeGreaterThan(-G.muleStep);
  });

  it('escapes only so far and so long: a blocked route does not carry it on over the void', () => {
    // It stands on a pad north of a 3 m wall 1 m thick; firm ground lies only south of the wall. The pad is dug away.
    let dug = false;
    const s: Solid = (x, y, z) => {
      if (z >= -2.2 && z < -1.2 && y < 3) return 1;
      if (z < -2.2) return y < 0 ? 1 : -1;
      const pad = Math.abs(x) < 2.5 && z < 2.5;
      return y < (pad && !dug ? 0 : -30) ? 1 : -1;
    };
    const m = new Mule(0, 0, 0);
    m.toggle();
    const here = { x: 0, y: 0, z: 0 };
    run(m, s, 0.5, here);
    dug = true;
    m.groundChanged();
    let far2 = 0, held = 0;
    run(m, s, 15, here, (n) => {
      if (n.y > -0.01) {
        far2 = Math.max(far2, Math.hypot(n.x, n.z));
        held += DT;
      }
    });
    expect(far2).toBeLessThanOrEqual(G.muleEscape + 1 + 0.1);
    expect(held).toBeLessThanOrEqual(G.muleEscapeTime + 0.6);
    expect(m.y).toBeLessThan(-1);
  });

  it('looks again when the ground changes during its search, and stays when it is firm again', () => {
    let dug = false;
    const s: Solid = (x, y, z) => (y < (dug && Math.abs(x) < 3.5 && Math.abs(z) < 3.5 ? -4 : 0) ? 1 : -1);
    const m = new Mule(0, 0, 0);
    m.toggle();
    const here = { x: 0, y: 0, z: 0 };
    run(m, s, 0.5, here);
    dug = true;
    m.groundChanged();
    m.step(DT, here, s, groundOf(s));
    // Filled in again before the search ends.
    dug = false;
    m.groundChanged();
    run(m, s, 3, here);
    expect([m.x, m.z]).toEqual([0, 0]);
    expect(m.y).toBeCloseTo(0, 3);
  });

  it('falls when the ground is dug away all round it', () => {
    let dug = false;
    const s: Solid = (x, y, z) => (y < (dug && Math.abs(x) < 8 && Math.abs(z) < 8 ? -3 : 0) ? 1 : -1);
    const m = new Mule(0, 0, 0);
    run(m, s, 0.5, { x: 0, y: 0, z: 0 });
    dug = true;
    m.groundChanged();
    run(m, s, 5, { x: 0, y: -3, z: 0 });
    expect(m.y).toBeCloseTo(-3, 3);
  });

  it('waits at the rim of a deep pit you are in, though its route ends nearer the drop than its body can go', () => {
    // A 4 × 4 m pit 4 m deep with you at the bottom. The nearest drivable cell's centre is 0.75 m from the drop
    // (its neighbours are level), closer than the footprint's centre comes: the route's last waypoint is out of reach.
    const s: Solid = (x, y, z) => (y < (x >= 6 && x < 10 && z >= -2 && z < 2 ? -4 : 0) ? 1 : -1);
    const you = { x: 8, y: -4, z: 0 };
    for (const [sx, sz] of [[0, 0], [0, -8], [16, 7]]) {
      const m = new Mule(sx, 0, sz);
      const plans: number[] = [];
      run(m, s, 30, you, (n) => {
        expect(n.y).toBeGreaterThan(-0.01);
        plans.push(n.plans);
      });
      expect(m.waiting).toBe(true);
      expect(m.stuck).toBe(false);
      // Near the pit, and not planning over and over: at most one plan per mulePathEvery over the last 10 s.
      expect(flat(m, you)).toBeLessThan(6);
      expect(plans[plans.length - 1] - plans[plans.length - 600]).toBeLessThanOrEqual(Math.ceil(10 / G.mulePathEvery));
    }
    // An 8 × 8 m pit, its rim crumbled 2 m back from where the planner sees the drop: the route's last waypoint lies
    // past where the footprint can stand, and more than muleFollow from you, so it waits on its route's last leg
    // (rather than steering along the rim and planning again and again).
    const wide: Solid = (x, y, z) => (y < (x >= 4 && x < 14 && z >= -4 && z < 4 ? -4 : 0) ? 1 : -1);
    const seen: Solid = (x, y, z) => (y < (x >= 6 && x < 14 && z >= -4 && z < 4 ? -4 : 0) ? 1 : -1);
    const m = new Mule(0, 0, 0);
    const there = { x: 10, y: -4, z: 0 };
    const plans: number[] = [];
    run(m, wide, 30, there, (n) => {
      expect(n.y).toBeGreaterThan(-0.01);
      plans.push(n.plans);
    }, groundOf(seen));
    expect(flat(m, there)).toBeGreaterThan(G.muleFollow);
    expect(m.waiting).toBe(true);
    expect(m.stuck).toBe(false);
    expect(plans[plans.length - 1] - plans[plans.length - 600]).toBeLessThanOrEqual(Math.ceil(10 / G.mulePathEvery));
  });

  it('waits on the rim nearest the target when the target goes down into a pit', () => {
    // A 3 m pit for 6 ≤ x < 20, |z| < 6: the rim beside the target is nearer it than the near end.
    const s: Solid = (x, y, z) => (y < (x >= 6 && x < 20 && Math.abs(z) < 6 ? -3 : 0) ? 1 : -1);
    const m = new Mule(0, 0, 0);
    run(m, s, 20, { x: 14, y: -3, z: 0 }, (n) => expect(n.y).toBeGreaterThan(-0.01));
    expect(Math.abs(m.z)).toBeGreaterThan(6);
    expect(Math.abs(m.x - 14)).toBeLessThan(1.5);
    expect(m.waiting).toBe(true);
    expect(m.stuck).toBe(false);
    // The target comes up beside it: no longer waiting.
    run(m, s, 0.5, { x: m.x + 2, y: 0, z: m.z });
    expect(m.waiting).toBe(false);
  });

  it('drives round a dug hole to you along its route, never into it', () => {
    // A 6 m × 6 m hole 3 m deep straight between it and the target.
    const s: Solid = (x, y, z) => (y < (x >= 4 && x < 10 && Math.abs(z) < 3 ? -3 : 0) ? 1 : -1);
    const m = new Mule(0, 0, 0);
    const to = { x: 16, y: 0, z: 0 };
    run(m, s, 30, to, (n) => expect(n.y).toBeGreaterThan(-0.01));
    expect(flat(m, to)).toBeLessThan(G.muleFollow + 0.2);
    expect(m.stuck).toBe(false);
    expect(m.waiting).toBe(false);
  });

  it('comes out of a pocket the way it came, to a target behind its back wall', () => {
    // Walls 3 m high on the east, north and south; open to the west.
    const wall = (x: number, z: number) => (x >= 3 && x < 4 && Math.abs(z) < 4) || (x >= -4 && x < 4 && Math.abs(z) >= 3 && Math.abs(z) < 4);
    const s: Solid = (x, y, z) => (y < 0 || (y < 3 && wall(x, z)) ? 1 : -1);
    const m = new Mule(0, 0, 0);
    const to = { x: 12, y: 0, z: 0 };
    let west = Infinity;
    run(m, s, 40, to, (n) => (west = Math.min(west, n.x)));
    expect(west).toBeLessThan(-4);
    expect(flat(m, to)).toBeLessThan(G.muleFollow + 0.2);
    expect(m.stuck).toBe(false);
  });

  it('plans again when you move 2 m from the goal it planned for, and at least every 5 s', () => {
    const m = new Mule(0, 0, 0);
    const to = { x: 30, y: 0, z: 0 };
    run(m, floor, 1, to);
    expect(m.plans).toBe(1);
    to.z = 1.5;
    run(m, floor, 0.5, to);
    expect(m.plans).toBe(1);
    to.z = 2.5;
    run(m, floor, 0.1, to);
    expect(m.plans).toBe(2);
    run(m, floor, G.mulePathEvery + 0.1, to);
    expect(m.plans).toBeGreaterThanOrEqual(3);
  });

  it('plans again when the ground changes near its route, not when it changes far from it', () => {
    const m = new Mule(0, 0, 0);
    const to = { x: 30, y: 0, z: 0 };
    run(m, floor, 0.5, to);
    const first = m.plans;
    m.groundChanged([{ x: 10, z: 30 }]);
    run(m, floor, 0.1, to);
    expect(m.plans).toBe(first);
    m.groundChanged([{ x: 10, z: 0 }]);
    run(m, floor, 0.1, to);
    expect(m.plans).toBe(first + 1);
  });

  it('holds still until its first plan is done, and drives its old route while the next is under way', () => {
    const g = G as { mulePathExpand: number };
    const was = g.mulePathExpand;
    g.mulePathExpand = 2;
    try {
      const m = new Mule(0, 0, 0);
      const to = { x: 30, y: 0, z: 0 };
      m.step(DT, to, floor, groundOf(floor));
      expect(m.x).toBe(0);
      run(m, floor, 5, to);
      expect(m.x).toBeGreaterThan(1);
      const x = m.x, plans = m.plans;
      to.z = 5;
      run(m, floor, 0.5, to);
      expect(m.plans).toBe(plans + 1);
      expect(m.x).toBeGreaterThan(x + 0.5);
    } finally {
      g.mulePathExpand = was;
    }
  });

  it('plans nothing while staying', () => {
    const m = new Mule(0, 0, 0);
    m.toggle();
    run(m, floor, 6, far);
    expect(m.plans).toBe(0);
  });

  it('still takes a 0.4 m step down', () => {
    const s: Solid = (x, y) => (y < (x >= 2 ? -0.4 : 0) ? 1 : -1);
    const m = new Mule(0, 0, 0);
    run(m, s, 10, far);
    expect(m.x).toBeGreaterThan(10);
    expect(m.y).toBeCloseTo(-0.4, 3);
    expect(m.waiting).toBe(false);
  });

  it('a loaded mule is slower', () => {
    const empty = new Mule(0, 0, 0);
    const full = new Mule(0, 0, 0);
    expect(full.cargo.limitKg).toBe(G.muleKg);
    expect(full.cargo.add({ kind: 'ore', slot: 0 }, G.muleKg)).toBe(true);
    // A run-up (turning, 3.6 s loaded; pulling away, 2 s loaded), then 2 s timed, toward a point far enough that the
    // empty one never nears it.
    const farther = { x: 80, y: 0, z: 0 };
    run(empty, floor, 6, farther);
    run(full, floor, 6, farther);
    const e = empty.x, f = full.x;
    run(empty, floor, 2, farther);
    run(full, floor, 2, farther);
    expect(full.x - f).toBeCloseTo(G.muleSpeedLoaded * 2, 1);
    expect(empty.x - e).toBeCloseTo(G.muleSpeed * 2, 1);
  });

  it('is slower climbing a 25° slope than on the flat', () => {
    const level = new Mule(5, 0, 0);
    run(level, floor, 5, far);
    const up = new Mule(5, 5, 0);
    run(up, slope(25), 1, { x: 5, y: 0, z: 0 });
    run(up, slope(25), 5, far);
    expect(up.x - 5).toBeGreaterThan(0.3);
    expect(up.x - 5).toBeLessThan((level.x - 5) * 0.7);
  });

  it('moves up out of a block placed on it, following or staying', () => {
    for (const stay of [false, true]) {
      let block = false;
      const s: Solid = (x, y, z) => (y < 0 || (block && x >= -2 && x < 2 && z >= -2 && z < 2 && y < 1) ? 1 : -1);
      const m = new Mule(0, 0, 0);
      if (stay) m.toggle();
      run(m, s, 0.5, { x: 0, y: 0, z: 0 });
      block = true;
      m.groundChanged();
      run(m, s, 0.5, { x: 0, y: 0, z: 0 });
      expect(m.y).toBeCloseTo(1, 3);
      expect(m.x).toBe(0);
      expect(m.stuck).toBe(false);
    }
  });

  it('stays put and reports stuck when buried with no room above', () => {
    for (const stay of [false, true]) {
      let block = false;
      const s: Solid = (x, y, z) => (y < 0 || (block && Math.abs(x) < 3 && Math.abs(z) < 3 && y < 10) ? 1 : -1);
      const m = new Mule(0, 0, 0);
      if (stay) m.toggle();
      run(m, s, 0.5, far);
      const x = m.x, y = m.y;
      block = true;
      m.groundChanged();
      run(m, s, 0.5, far);
      expect([m.x, m.y]).toEqual([x, y]);
      expect(m.stuck).toBe(true);
    }
  });

  it('does not sample the ground while idle until it changes', () => {
    let calls = 0;
    const counted: Solid = (x, y, z) => (calls++, floor(x, y, z));
    const m = new Mule(0, 0, 0);
    const here = { x: 0, y: 0, z: 0 };
    run(m, counted, 0.5, here, undefined, groundOf(floor));
    calls = 0;
    run(m, counted, 1, here, undefined, groundOf(floor));
    expect(calls).toBe(0);
    m.groundChanged();
    m.step(DT, here, counted, groundOf(floor));
    expect(calls).toBeGreaterThan(0);
  });

  it('sweeps for a way out only every muleRetry seconds when every heading is blocked', () => {
    let calls = 0;
    // A slot that just fits the footprint facing east, with less room than one move.
    const pit: Solid = (x, y, z) => (calls++, y < 0 || (y < 2 && (Math.abs(x) >= 1.01 || Math.abs(z) >= 0.71)) ? 1 : -1);
    const m = new Mule(0, 0, 0);
    m.heading = -Math.PI / 2;
    run(m, pit, 3, far, undefined, flatGround);
    let busy = 0;
    run(m, pit, 2, far, () => {
      if (calls > 0) busy++;
      calls = 0;
    }, flatGround);
    expect(busy).toBeGreaterThan(0);
    // At most two steps a sweep (a sweep that does not fit in one step carries over).
    expect(busy).toBeLessThanOrEqual(2 * (Math.ceil(2 / G.muleRetry) + 1));
  });

  it('has no vertical jitter standing still, on the flat or a slope', () => {
    for (const s of [floor, slope(20)]) {
      const m = new Mule(4, 3, 0);
      const here = { x: 4, y: 0, z: 0 };
      run(m, s, 3, here);
      const ys = new Set<number>();
      run(m, s, 3, here, (n) => ys.add(n.y));
      expect(ys.size).toBe(1);
      expect(m.x).toBe(4);
    }
  });

  it('reports the rise from its back edge to its front edge for drawing it tilted', () => {
    const a = new Mule(0, 0, 0);
    run(a, slope(30), 10, far);
    expect(a.rise(slope(30))).toBeCloseTo(G.muleLength * Math.tan((30 * Math.PI) / 180), 1);
    const b = new Mule(0, 0, 0);
    run(b, floor, 1, far);
    expect(b.rise(floor)).toBeCloseTo(0, 3);
    // Unknown ground ahead counts as level, not as a cliff.
    expect(b.rise((x, y) => (x > b.x ? NaN : floor(x, y, 0)))).toBeCloseTo(0, 3);
  });

  it('is near a point within reach', () => {
    const m = new Mule(0, 0, 0);
    expect(m.near({ x: 3, y: 0, z: 4 }, 5)).toBe(true);
    expect(m.near({ x: 3, y: 0, z: 4.1 }, 5)).toBe(false);
  });

  it('round-trips through JSON and rejects corrupt saves', () => {
    const m = new Mule(1, 2, 3);
    m.heading = 0.5;
    m.toggle();
    m.cargo.add({ kind: 'block', material: 2 }, 1500);
    const r = Mule.fromJSON(JSON.parse(JSON.stringify(m)));
    expect([r.x, r.y, r.z, r.heading, r.mode]).toEqual([1, 2, 3, 0.5, 'stay']);
    expect(r.cargo.count(2)).toBe(1);
    expect(r.cargo.limitKg).toBe(G.muleKg);
    expect(() => Mule.fromJSON(null)).toThrow();
    expect(() => Mule.fromJSON({ ...JSON.parse(JSON.stringify(m)), mode: 'run' })).toThrow();
    expect(() => Mule.fromJSON({ ...JSON.parse(JSON.stringify(m)), x: 'a' })).toThrow();
    expect(() => Mule.fromJSON({ ...JSON.parse(JSON.stringify(m)), cargo: { v: 1, limitKg: 20000, stacks: [] } })).toThrow();
  });

  it('makes its route planner only once it follows, so a mule decoded for a save allocates none of it', () => {
    type Inside = { planner: unknown; route: { x: Float64Array } };
    const r = Mule.fromJSON(JSON.parse(JSON.stringify(new Mule(1, 0, 3)))) as unknown as Inside;
    expect(r.planner).toBeNull();
    expect(r.route.x.length).toBe(0);
    // Told of changes and toggled, still none.
    const m = r as unknown as Mule;
    m.groundChanged();
    m.groundChanged([{ x: 1, z: 3 }]);
    m.lookAgain();
    m.toggle();
    m.toggle();
    expect(r.planner).toBeNull();
    // Its first follow step makes it, once.
    m.step(DT, far, floor, groundOf(floor));
    const made = r.planner;
    expect(made).not.toBeNull();
    run(m, floor, 1, far);
    expect(r.planner).toBe(made);
    expect(r.route.x.length).toBeGreaterThan(0);
  });

  /** What the step checks read of the mule besides its public state. */
  type Inner = { onGround: boolean; buried: boolean; searching: boolean };
  /**
   * Checks every step that its speed changed by no more than its acceleration × the step's own time, DT (a step that
   * makes up the time of steps cut short by the budget moves on that time but changes its speed by its own step's worth
   * only). Allowed exceptions, where its speed may drop to 0 at once: stopped when falling, buried or looking for firm
   * ground (halt); a climb stopped under it (stopClimb); stopped dead where it stands, not moving on, in a step whose
   * moves were all refused (a refused coast or back-up move, or a turn on the spot after its moves were refused). Its last
   * millimetre onto a stop point it goes at a speed it can stop from within one step, so that needs no exception.
   */
  const smooth = (a: number) => {
    let v = 0, x = NaN, z = NaN, climbing = false;
    return (n: Mule) => {
      const i = n as unknown as Inner, now = n.tracks.speed;
      const dead = now === 0 && n.x === x && n.z === z;
      if (i.onGround && !i.buried && !i.searching && !climbing && !dead) expect(Math.abs(now - v)).toBeLessThanOrEqual(a * DT + 1e-9);
      v = now;
      x = n.x;
      z = n.z;
      climbing = n.climbing;
    };
  };

  /**
   * Checks every step that its heading turned by no more than its turn rate × the step's own time, DT, starting from
   * heading h0 (a step that makes up the time of cut steps turns by its own step's worth only). No exceptions: nothing
   * snaps its heading round.
   */
  const steady = (rate: number, h0: number) => {
    let h = h0;
    return (n: Mule) => {
      expect(Math.abs(turn(n.heading - h))).toBeLessThanOrEqual(rate * DT + 1e-9);
      h = n.heading;
    };
  };

  it("the step checks see a dead stop or a snap round after steady driving", () => {
    // A stand-in for the mule: 1 s pulling away, 2 s at full speed, then its speed cut to 0 in a step it still moved in.
    const fake = { tracks: { speed: 0 }, x: 0, z: 0, heading: 0, climbing: false, onGround: true, buried: false, searching: false };
    const check = smooth(accel(0));
    const drive = (steps: number, v: (i: number) => number) => {
      for (let i = 0; i < steps; i++) {
        fake.x += Math.max(fake.tracks.speed, v(i)) * DT;
        fake.tracks.speed = v(i);
        check(fake as unknown as Mule);
      }
    };
    drive(60, (i) => accel(0) * DT * (i + 1));
    drive(120, () => G.muleSpeed);
    expect(() => drive(1, () => 0)).toThrow();
    // 4 s straight, then a half turn in one step.
    const turnCheck = steady(turnRate(0), 0);
    for (let i = 0; i < 240; i++) turnCheck(fake as unknown as Mule);
    fake.heading = Math.PI;
    expect(() => turnCheck(fake as unknown as Mule)).toThrow();
  });

  it('never turns faster than its turn rate, on the spot or driving, round a wall, empty and loaded', () => {
    const wall: Solid = (x, y, z) => (y < 0 || (x >= 4 && x < 5 && y < 3 && z < 1) ? 1 : -1);
    for (const kg of [0, G.muleKg]) {
      const m = new Mule(0, 0, 0);
      if (kg) m.cargo.add({ kind: 'ore', slot: 0 }, kg);
      const check = steady(turnRate(kg / G.muleKg), m.heading);
      let h = m.heading, turned = 0;
      run(m, wall, kg ? 60 : 40, far, (n) => {
        check(n);
        turned += Math.abs(turn(n.heading - h));
        h = n.heading;
      });
      expect(turned).toBeGreaterThan(Math.PI / 2);
      expect(m.x).toBeGreaterThan(10);
    }
  });

  it('turns and changes speed by no more than a step of its own time when cut steps are made up', () => {
    // Each solidity call takes 20 µs, so steps are cut short and their time made up on the next whole step. Facing away
    // from you 1 m beyond its keep (it turns round), then you step 7 m to its side, then 2 m beyond its keep behind it.
    let now = 0;
    Mule.clock = () => now;
    const s: Solid = (x, y, z) => ((now += 0.02), floor(x, y, z));
    const m = new Mule(0, 0, 0);
    m.heading = -Math.PI / 2;
    const speed = smooth(accel(0)), heading = steady(turnRate(0), m.heading);
    const you = { x: -(G.muleFollow + 1), y: 0, z: 0 };
    let made = 0;
    const each = (n: Mule) => {
      if ((n as unknown as { owed: number }).owed > 0) made++;
      now = 0;
      speed(n);
      heading(n);
    };
    run(m, s, 2, you, each, groundOf(floor));
    you.z = 7;
    run(m, s, 3, you, each, groundOf(floor));
    you.x = m.x + Math.sin(m.heading) * (G.muleFollow + 2);
    you.z = m.z + Math.cos(m.heading) * (G.muleFollow + 2);
    run(m, s, 6, you, each, groundOf(floor));
    expect(made).toBeGreaterThan(10);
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

  /**
   * Gives the mule route `pts` (x, z and kind each) planned for `to`, from where it stands, in place of its own: its first
   * step makes its planner, whose plan is then dropped.
   */
  const giveRoute = (m: Mule, s: Solid, to: P, pts: readonly (readonly [number, number, number])[]) => {
    type Inside = { planner: PathPlanner; route: Route; planned: boolean; replan: boolean; wp: number };
    m.step(DT, to, s, groundOf(s));
    const i = m as unknown as Inside, r = new Route();
    i.planner.cancel();
    pts.forEach(([x, z, kind], j) => {
      r.x[j] = x;
      r.z[j] = z;
      r.y[j] = 0;
      r.kind[j] = kind;
    });
    r.length = pts.length;
    r.sx = m.x;
    r.sz = m.z;
    r.tx = to.x;
    r.tz = to.z;
    r.reached = true;
    r.whole = true;
    i.route = r;
    i.planned = true;
    i.replan = false;
    i.wp = 0;
  };

  it('stops at a sharp corner of its route where the waypoint counts as reached, never inside that, and turns there', () => {
    // East along z = 0.25 to a waypoint at x = 0, where its route turns 90° north.
    const m = new Mule(-8, 0, 0.25);
    m.heading = -Math.PI / 2;
    const to = { x: 0, y: 0, z: -16 };
    const speed = smooth(accel(0)), heading = steady(turnRate(0), m.heading);
    giveRoute(m, floor, to, [[0, 0.25, WALK], [0, -12, WALK]]);
    speed(m);
    heading(m);
    let nearest = Infinity, at = NaN;
    for (let t = 0; t < 12; t += DT) {
      m.step(DT, to, floor, groundOf(floor));
      speed(m);
      heading(m);
      const wp = (m as unknown as { wp: number }).wp;
      if (wp === 0) nearest = Math.min(nearest, Math.hypot(m.x, m.z - 0.25));
      else if (Number.isNaN(at)) {
        // Where it counts as there it has come to rest, facing east but for the first step of its turn on the spot.
        at = m.x;
        expect(Math.abs(m.tracks.speed)).toBeLessThanOrEqual(accel(0) * DT + 1e-9);
        expect(Math.abs(turn(m.heading + Math.PI / 2))).toBeLessThanOrEqual(turnRate(0) * DT + 1e-9);
      }
    }
    expect(nearest).toBeGreaterThanOrEqual(G.mulePathReach - 1e-9);
    expect(at).toBeGreaterThan(-G.mulePathReach - 2e-3);
    // Turned about north (its way from the corner to you leans a little east) and on its way.
    expect(Math.abs(turn(m.heading))).toBeLessThan(0.1);
    expect(m.z).toBeLessThan(-4);
  });

  it("brakes in time for a climb's start a short leg past a waypoint, its speed never cut in a step", () => {
    // Straight east along z = 0.25 to a 1 m step at x = 2: a waypoint 0.3 m short of the climb's start at x = 0.25.
    const step = ledge(1);
    const m = new Mule(-8, 0, 0.25);
    m.heading = -Math.PI / 2;
    const check = smooth(accel(0));
    giveRoute(m, step, far, [[-0.05, 0.25, WALK], [0.25, 0.25, WALK], [3.25, 0.25, UP], [16, 0.25, WALK]]);
    check(m);
    let most = -Infinity;
    for (let t = 0; (m as unknown as Stage).climbStage === 0 && t < 10; t += DT) {
      m.step(DT, far, step, groundOf(step));
      check(m);
      most = Math.max(most, m.x);
    }
    expect((m as unknown as Stage).climbStage).not.toBe(0);
    expect(most).toBeLessThanOrEqual(0.25 + 1e-9);
  });

  it('gets out nose-in at a wall with a three-point turn: backs up, turns and leaves, without dancing', () => {
    // A 3 m wall across x 2..3 for |z| < 1.5, its nose 6 cm off it: there is no room to turn toward you where it stands.
    const wall: Solid = (x, y, z) => (y < 0 || (x >= 2 && x < 3 && y < 3 && Math.abs(z) < 1.5) ? 1 : -1);
    for (const side of [1, -1]) {
      const m = new Mule(0.8, 0, 0);
      m.heading = -Math.PI / 2;
      const you = { x: 6, y: 0, z: 6 * side };
      let back = 0, flips = 0, sign = 0, was = 0;
      run(m, wall, 15, you, (n) => {
        // Backing up, and easing out of it, its speed changes by no more than its acceleration a step.
        const now = n.tracks.speed;
        if (now < 0 || was < 0) expect(Math.abs(now - was)).toBeLessThanOrEqual(accel(0) * DT + 1e-9);
        was = now;
        for (const c of footprint(n, 0.36)) expect(c.x >= 2 && c.x < 3 && Math.abs(c.z) < 1.5).toBe(false);
        const v = n.tracks.speed, s = Math.sign(v);
        back = Math.max(back, -v);
        if (s !== 0 && sign !== 0 && s !== sign) flips++;
        if (s !== 0) sign = s;
      });
      // It backed up, at muleReverseSpeed at most, and changed between forward and back at most three times.
      expect(back).toBeGreaterThan(0);
      expect(back).toBeLessThanOrEqual(G.muleSpeed * G.muleReverseSpeed + 1e-9);
      expect(flips).toBeLessThanOrEqual(3);
      expect(flat(m, you)).toBeLessThan(G.muleFollow + 0.1);
      expect(m.stuck).toBe(false);
    }
  });

  it('starts a new route owing only the way it backed up, keeping its count of back-ups', () => {
    type Inside = { planner: PathPlanner; take(p: PathPlanner): void; gain: number; backUps: number; backed: number };
    const m = new Mule(0, 0, 0);
    run(m, floor, 0.5, far);
    const i = m as unknown as Inside;
    const plan = () => {
      i.planner.start(m.x, m.z, far.x, far.y, far.z);
      while (!i.planner.work(groundOf(floor), 1e9, () => true));
      i.take(i.planner);
    };
    // It had moved 3 m away on its old route, none of it backing up: nothing is owed on the new one.
    i.gain = -3;
    plan();
    expect(i.gain).toBe(0);
    // It had moved 3 m away, 1 m of it backing up twice: that metre is owed, and the back-ups still count.
    i.gain = -3;
    i.backUps = 2;
    i.backed = 1;
    plan();
    expect(i.gain).toBe(-1);
    expect(i.backUps).toBe(2);
  });

  it('backs up at most muleBackUps times where it is truly stuck, and still reports stuck', () => {
    // The stuck test's closed pit, the planner told the ground is flat: its route runs into the wall again and again.
    const pit: Solid = (x, y, z) => (y < 0 || (y < 2 && (Math.abs(x) >= 3 || Math.abs(z) >= 3)) ? 1 : -1);
    const m = new Mule(0, 0, 0);
    let backUps = 0, was = 0;
    run(m, pit, 60, far, (n) => {
      if (n.tracks.speed < 0 && was >= 0) backUps++;
      was = n.tracks.speed;
    }, flatGround);
    expect(backUps).toBeGreaterThan(0);
    expect(backUps).toBeLessThanOrEqual(G.muleBackUps);
    expect(m.stuck).toBe(true);
  });

  it('never drops its speed by more than its acceleration a step when you walk toward it', () => {
    for (const walk of [1, 1.7, 2.3, 3, 4.1, 5]) {
      const m = new Mule(0, 0, 0);
      m.heading = -Math.PI / 2;
      const you = { x: 14, y: 0, z: 0 };
      const check = smooth(accel(0));
      run(m, floor, 2, you, check);
      // You walk toward it: the follow distance closes faster than it can brake.
      run(m, floor, 2, you, (n) => {
        you.x -= walk * DT;
        check(n);
      });
      expect(m.x).toBeGreaterThan(2);
    }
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

  it('turns round on the spot to follow you when you are a short way behind it, never reversing', () => {
    // Facing east with you to the west: half a metre, 2 m and 5 m beyond its 4 m keep.
    for (const beyond of [0.5, 2, 5]) {
      const m = new Mule(0, 0, 0);
      m.heading = -Math.PI / 2;
      const h = m.heading, to = { x: -(G.muleFollow + beyond), y: 0, z: 0 };
      let turned = 0, slowest = 0;
      run(m, floor, 15, to, (n) => {
        turned = Math.max(turned, Math.abs(turn(n.heading - h)));
        slowest = Math.min(slowest, n.tracks.speed);
        // It turns where it stands, then drives.
        if (Math.abs(turn(n.heading - h - Math.PI)) > 1e-6) expect(Math.hypot(n.x, n.z)).toBeLessThan(1e-9);
      });
      expect(flat(m, to)).toBeCloseTo(G.muleFollow, 2);
      expect(turned).toBeCloseTo(Math.PI, 6);
      expect(slowest).toBe(0);
    }
  });

  it('ends a turn on the spot it was making when you come within its follow distance: its tracks stop', () => {
    const m = new Mule(0, 0, 0);
    // Facing −z, you far behind it: it turns on the spot.
    run(m, floor, 0.3, { x: 0, y: 0, z: 20 });
    expect(m.tracks.spinning).toBe(true);
    const h = m.heading;
    run(m, floor, 0.5, { x: 1, y: 0, z: 1 });
    expect(m.tracks.spinning).toBe(false);
    expect(m.heading).toBe(h);
  });

  it('stays put, not turning, while you stand within its follow distance behind or beside it', () => {
    for (const [x, z] of [[3.9, 0], [3, 2], [0, 3.9], [-2, 3]]) {
      const m = new Mule(0, 0, 0);
      // Facing west (−x): you are behind it or to its side.
      m.heading = Math.PI / 2;
      run(m, floor, 3, { x, y: 0, z }, (n) => {
        expect(n.heading).toBe(Math.PI / 2);
        expect([n.x, n.z]).toEqual([0, 0]);
      });
    }
  });

  it("after a stopped climb climbs again, never turning round: from where it stands, square to the edge (stair runs)", () => {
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
      // Square to the edge where it stopped, it climbs on from there (mule path design, 3, stair runs): no backing up.
      expect(backed).toBe(0);
      expect(climbs).toBe(1);
      expect(m.y).toBeCloseTo(1, 3);
    } finally {
      g.mulePathExpand = was;
    }
  });

  it("after a climb stopped with the edge too near ahead to climb from, backs straight to a climb's start, never turning, and climbs", () => {
    const g = G as { mulePathExpand: number };
    const was = g.mulePathExpand;
    g.mulePathExpand = 1e6;
    try {
      const step = ledge(1);
      const m = new Mule(0, 0, 0);
      for (let t = 0; !m.climbing && t < 10; t += DT) m.step(DT, far, step, groundOf(step));
      const h = m.heading, x0 = m.x;
      // Three quarters of a metre past its start, its front over the edge: too near it to climb from where it stands.
      run(m, step, 0.7, far);
      expect(m.x - x0).toBeGreaterThan(0.6);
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
      // Backed straight, square to the edge all the way (mule path design, 3: a climb's start is reversed to).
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
    run(m, floor, 3, { x: 80, y: 0, z: 0 });
    expect(m.tracks.left).toBeCloseTo(G.muleSpeed, 9);
    expect(m.tracks.right).toBeCloseTo(G.muleSpeed, 9);
    // Each track has run as far as it went (its route's cells lie between whole metres, so it drifts a little in z).
    expect(m.tracks.runL).toBeCloseTo(Math.hypot(m.x, m.z), 2);
    expect(m.tracks.runR).toBeCloseTo(Math.hypot(m.x, m.z), 2);
    // You step off to its left (north, −z): its tracks curve it onto the new way.
    // At its speed it is still on the old route's cells (they lie between whole metres) in this window, which can curve
    // it either way: whichever way it turns, the outer track runs faster.
    let curved = 0, h = m.heading;
    run(m, floor, 0.3, { x: 40, y: 0, z: -12 }, (n) => {
      const dh = n.heading - h;
      h = n.heading;
      if (n.tracks.right !== n.tracks.left) {
        curved++;
        expect(Math.sign(n.tracks.right - n.tracks.left)).toBe(Math.sign(dh));
        expect(Math.min(n.tracks.left, n.tracks.right)).toBeGreaterThan(0);
      }
    });
    expect(curved).toBeGreaterThan(0);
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
});

it('is carried along by a belt, and stays where the way is blocked', () => {
  const m = new Mule(0, 0, 0);
  run(m, floor, 0.5, { x: 0, y: 0, z: 0 });
  expect(m.carryAlong(floor, 0.5, 0)).toBe(true);
  expect(m.x).toBeCloseTo(0.5, 6);
  const wall: Solid = (x, y) => (y < 0 || (x > 2 && y < 3) ? 1 : -1);
  expect(m.carryAlong(wall, 1, 0)).toBe(false); // its side would reach x = 2.2
  expect(m.x).toBeCloseTo(0.5, 6);
});

it('is carried by a belt however long ago its last step was: the time budget is the step\'s, not the belt\'s', () => {
  const real = Mule.clock;
  let now = 0;
  Mule.clock = () => now;
  try {
    const m = new Mule(0, 0, 0);
    run(m, floor, 0.5, { x: 0, y: 0, z: 0 });
    now += 100; // a slow frame between the mule's step and the belt's carry
    expect(m.carryAlong(floor, 0.5, 0)).toBe(true);
    expect(m.x).toBeCloseTo(0.5, 6);
  } finally {
    Mule.clock = real;
  }
});

it("waits on a belt short of a still arm's claw over its end, and is carried on once it is gone (final review)", () => {
  const m = new Mule(0, 0, 0), arms = new MovingShapes();
  run(m, floor, 0.5, { x: 0, y: 0, z: 0 });
  // A claw hanging at x = 3 from 1 m down to 0.3 m over the floor.
  arms.caps = new Float64Array([3, 1, m.z, 3, 0.3, m.z, 0.15]);
  arms.capCount = 1;
  m.blockers = (x, y, z, h) => arms.muleArmBlocks(m.x, m.y, m.z, m.heading, x, y, z, h);
  /** A frame as the session runs it: the mule's step (it waits where it is), then the belt's carry. */
  const frame = () => {
    m.step(DT, { x: m.x, y: m.y, z: m.z }, floor, groundOf(floor));
    m.carryAlong(floor, DT, 0);
  };
  for (let k = 0; k < 5 * 60; k++) frame();
  expect(arms.muleHitsArms(m.x, m.y, m.z, m.heading)).toBe(false);
  expect(m.x).toBeGreaterThan(1.5);
  expect(m.x).toBeLessThan(3);
  arms.capCount = 0;
  for (let k = 0; k < 60; k++) frame();
  expect(m.x).toBeGreaterThan(3);
});

describe('mule jets (mule jets design)', () => {
  // The closed pit of the tests above (6 m across, 2 m deep), and one 5 m across and 10 m deep.
  const pit: Solid = (x, y, z) => (y < 0 || (y < 2 && (Math.abs(x) >= 3 || Math.abs(z) >= 3)) ? 1 : -1);
  const deep: Solid = (x, y, z) => (y < 0 || (y < 10 && (Math.abs(x) >= 2.5 || Math.abs(z) >= 2.5)) ? 1 : -1);
  const rim: P = { x: 12, y: 2, z: 0 };
  const top: P = { x: 12, y: 10, z: 0 };
  /** On the rim: about 2 m up, its centre out of the pit. */
  const onRim = (m: Mule) => {
    expect(m.y).toBeCloseTo(2, 2);
    expect(Math.max(Math.abs(m.x), Math.abs(m.z))).toBeGreaterThanOrEqual(3.9);
  };

  it('jumps out of a pit on command onto flat ground on the rim, up, across and down, then cools down', () => {
    const m = new Mule(0, 0, 0);
    m.jets.tier = 1;
    m.toggle();
    run(m, pit, 0.5, rim);
    expect(m.jump(rim)).toBeNull();
    let flew = 0, high = -Infinity;
    const news: string[] = [];
    run(m, pit, 5, rim, (mm) => {
      if (mm.jets.flight) flew++;
      high = Math.max(high, mm.y);
      const n = mm.jets.take();
      if (n) news.push(n);
    });
    expect(flew).toBeGreaterThan(30);
    expect(news).toEqual(['jumped', 'landed']);
    onRim(m);
    // The shortest hop out: onto the rim nearest it, toward you.
    expect(m.x).toBeGreaterThan(3.9);
    expect(m.x).toBeLessThanOrEqual(5 + 1e-9);
    expect(high).toBeCloseTo(3, 1);
    expect(m.jets.wait).toBeGreaterThan(T.gear.muleJets.cooldown - 5);
    expect(m.jump(rim)).toBe(coolingText(m.jets.wait));
  });

  it('never lands where the session rules out: it takes the next best spot', () => {
    const m = new Mule(0, 0, 0);
    m.jets.tier = 1;
    m.toggle();
    m.noLand = (_x, z) => Math.abs(z) < 0.5;
    run(m, pit, 0.5, rim);
    expect(m.jump(rim)).toBeNull();
    run(m, pit, 5, rim);
    onRim(m);
    expect(Math.abs(m.z)).toBeGreaterThanOrEqual(0.5);
  });

  it('jumps by itself once it has waited 10 s where it cannot reach you, then follows on', () => {
    const m = new Mule(0, 0, 0);
    m.jets.tier = 1;
    run(m, pit, 30, rim);
    expect(m.lookStuck).toBe(false); // it waited; it was not stuck (the session words it so)
    expect(m.y).toBeCloseTo(2, 1);
    expect(m.x).toBeGreaterThan(5);
    expect(m.jets.wait).toBeGreaterThan(0);
  });

  describe('the auto-jump does not repeat without progress', () => {
    // You on a 3 m cliff top beyond it; a 3 m deep trench between, too wide to drive round. Shortest first, it hops into the trench.
    const scene: Solid = (x, y, z) => (y < (x >= 3.5 ? 3 : x >= 0.5 ? -3 : 0) ? 1 : -1);
    const upThere: P = { x: 12, y: 3, z: 0 };
    const count = (m: Mule, secs: number, target: P) => {
      let jumps = 0;
      run(m, scene, secs, target, (mm) => {
        if (mm.jets.take() === 'jumped' && mm.jets.auto) jumps++;
      });
      return jumps;
    };

    it('jumps at most once in 200 s, though the jump did not help', () => {
      const m = new Mule(-2, 0, 0);
      m.jets.tier = 1;
      expect(count(m, 200, upThere)).toBeLessThanOrEqual(1);
    });

    it('may jump again once you have moved more than muleJets.latchMove away', () => {
      const m = new Mule(-2, 0, 0);
      m.jets.tier = 1;
      const first = count(m, 100, upThere);
      expect(first).toBe(1);
      expect(count(m, 100, upThere)).toBe(0);
      expect(count(m, 100, { x: 12 + T.gear.muleJets.latchMove + 1, y: 3, z: 0 })).toBe(1);
    });

    it('does not loop slowly: driving about inside the pit toward you does not release it (300 s, one jump)', () => {
      // A wider trench (4 m) before the cliff: in it the mule drives toward the far wall, closing on you, but is no nearer.
      const wide: Solid = (x, y) => (y < (x >= 4.5 ? 3 : x >= 0.5 ? -3 : 0) ? 1 : -1);
      const m = new Mule(-2, 0, 0);
      m.jets.tier = 2;
      let jumps = 0;
      run(m, wide, 300, upThere, (mm) => {
        if (mm.jets.take() === 'jumped' && mm.jets.auto) jumps++;
      });
      expect(jumps).toBeLessThanOrEqual(1);
    });

    it('never stops a jump on command', () => {
      const m = new Mule(-2, 0, 0);
      m.jets.tier = 1;
      count(m, 100, upThere);
      expect(m.jets.latched).toBe(true);
      m.jets.wait = 0;
      m.toggle();
      m.jets.stop();
      expect(m.jump(upThere)).toBeNull();
    });
  });

  it('finds nowhere to land in a pit deeper than it jumps: no jump, nothing spent', () => {
    const m = new Mule(0, 0, 0);
    m.jets.tier = 1;
    m.toggle();
    run(m, deep, 0.5, top);
    expect(m.jump(top)).toBeNull();
    const news: string[] = [];
    run(m, deep, 2, top, (mm) => {
      const n = mm.jets.take();
      if (n) news.push(n);
    });
    expect(news).toEqual(['nowhere']);
    expect(m.jets.wait).toBe(0);
    expect(m.jets.looking).toBe(false);
    expect(Math.hypot(m.x, m.z)).toBeLessThan(0.01);
    expect(m.y).toBeLessThan(0.1);
  });

  it('on open flat ground with nothing in the way it finds nowhere: it can drive anywhere, so nothing is spent', () => {
    const m = new Mule(0, 0, 0);
    m.jets.tier = 3;
    m.toggle();
    run(m, floor, 0.5, far);
    expect(m.jump(far)).toBeNull();
    const news: string[] = [];
    run(m, floor, 1, far, (mm) => {
      const n = mm.jets.take();
      if (n) news.push(n);
    });
    expect(news).toEqual(['nowhere']);
    expect(m.jets.wait).toBe(0);
    expect(m.jets.looking).toBe(false);
    expect(m.jets.flight).toBeNull();
    expect(Math.hypot(m.x, m.z)).toBeLessThan(0.01);
  });

  it('refuses without jets, with you on it, parked in a lift, or with a look under way', () => {
    const m = new Mule(0, 0, 0);
    expect(m.jump(rim)).toBe(NO_JETS);
    m.jets.tier = 2;
    m.jetVeto = ON_MULE;
    expect(m.jump(rim)).toBe(ON_MULE);
    m.jetVeto = null;
    m.park(7, 0, 0, 0, 0);
    expect(m.jump(rim)).toBe(IN_LIFT);
    m.unpark(0, 0, 0, 0);
    expect(m.jump(rim)).toBeNull();
    expect(m.jump(rim)).toBe(JUMPING);
  });

  it('drives round a rock rather than jump past it: a spot it can drive to the long way round is not tried', () => {
    // A tall rock 2 m wide, 1 m deep, right in front: the ground past it is reached round its ends.
    const rock: Solid = (x, y, z) => (y < 0 || (y < 3 && x >= 3 && x < 4 && Math.abs(z) < 1) ? 1 : -1);
    const m = new Mule(0, 0, 0);
    m.jets.tier = 2;
    m.toggle();
    run(m, rock, 0.5, far);
    expect(m.jump(far)).toBeNull();
    const news: string[] = [];
    run(m, rock, 2, far, (mm) => {
      const n = mm.jets.take();
      if (n) news.push(n);
    });
    expect(news).toEqual(['nowhere']);
    expect(m.jets.wait).toBe(0);
  });

  it('stops a look when you step on, and never takes off with you', () => {
    const m = new Mule(0, 0, 0);
    m.jets.tier = 1;
    m.toggle();
    run(m, pit, 0.5, rim);
    expect(m.jump(rim)).toBeNull();
    m.jetVeto = ON_MULE;
    let flew = false;
    run(m, pit, 3, rim, (mm) => (flew ||= mm.jets.flight !== null));
    expect(flew).toBe(false);
    expect(m.jets.looking).toBe(false);
    expect(m.jets.wait).toBe(0);
  });

  it('stuck where its map says the ground is level, it takes the shortest hop it can land', () => {
    // The stuck test's closed pit, the planner told the ground is flat: every spot looks drivable on its map.
    const m = new Mule(0, 0, 0);
    m.jets.tier = 1;
    const news: string[] = [];
    run(m, pit, 20, far, (mm) => {
      const n = mm.jets.take();
      if (n) news.push(n);
    }, flatGround);
    expect(news[0]).toBe('jumped');
    expect(m.jets.wait).toBeGreaterThan(0);
  });

  it('switched to Stay during a look it started by itself, it stops looking; a look you asked for goes on', () => {
    const m = new Mule(0, 0, 0);
    m.jets.tier = 1;
    m.jump(rim, true);
    m.toggle();
    expect(m.jets.looking).toBe(false);
    m.toggle();
    m.jump(rim);
    m.toggle();
    expect(m.jets.looking).toBe(true);
  });

  it('carried by a belt during a look, it jumps from where it was carried to', () => {
    const m = new Mule(0, 0, 0);
    m.jets.tier = 1;
    m.toggle();
    run(m, pit, 0.5, rim);
    expect(m.jump(rim)).toBeNull();
    expect(m.carryAlong(pit, -0.5, 0)).toBe(true);
    const x = m.x;
    let from = NaN;
    run(m, pit, 5, rim, (mm) => {
      if (mm.jets.flight && Number.isNaN(from)) from = mm.jets.flight.x0;
    });
    expect(from).toBeCloseTo(x, 6);
    onRim(m);
  });

  it('a basic mule in the same pit only waits, as before', () => {
    const m = new Mule(0, 0, 0);
    run(m, pit, 30, rim);
    expect(m.waiting).toBe(true);
    expect(Math.abs(m.x)).toBeLessThan(3);
  });

  /** A pit 6 m across with its floor 2 m down, cut into a hillside rising at `deg` toward +z. */
  const hillPit = (deg: number): Solid => {
    const k = Math.tan((deg * Math.PI) / 180);
    return (x, y, z) => (y < (Math.hypot(x, z) < 3 ? -2 : k * z) ? 1 : -1);
  };

  it('lands on a hillside it can drive on: ground that slopes but is not bumpy counts as flat', () => {
    const s = hillPit(20), m = new Mule(0, -2, 0);
    m.jets.tier = 1;
    m.toggle();
    const you: P = { x: 0, y: 4, z: 12 };
    run(m, s, 0.5, you);
    expect(m.jump(you)).toBeNull();
    const news: string[] = [];
    run(m, s, 6, you, (mm) => {
      const n = mm.jets.take();
      if (n) news.push(n);
    });
    expect(news).toEqual(['jumped', 'landed']);
    expect(Math.hypot(m.x, m.z)).toBeGreaterThan(3.5);
    // Down on the hillside, not in the air or in it.
    expect(m.y).toBeGreaterThan(Math.tan((20 * Math.PI) / 180) * m.z - 0.1);
    expect(m.y).toBeLessThan(Math.tan((20 * Math.PI) / 180) * m.z + 1);
  });

  it('never lands on a hillside steeper than landSlope', () => {
    const s = hillPit(T.gear.muleJets.landSlope + 8), m = new Mule(0, -2, 0);
    m.jets.tier = 1;
    m.toggle();
    const you: P = { x: 0, y: 4, z: 12 };
    run(m, s, 0.5, you);
    expect(m.jump(you)).toBeNull();
    const news: string[] = [];
    run(m, s, 3, you, (mm) => {
      const n = mm.jets.take();
      if (n) news.push(n);
    });
    expect(news).toEqual(['nowhere']);
  });

  it('never lands on bumpy ground: a sample more than flat off the footprint\'s plane', () => {
    // The 20° hillside in 0.75 m squares, every other one 0.5 m higher: no footprint rests within 0.3 m of the ground.
    const k = Math.tan((20 * Math.PI) / 180);
    const bump = (x: number, z: number) => ((Math.floor(x / 0.75) + Math.floor(z / 0.75)) % 2 === 0 ? 0.5 : 0);
    const s: Solid = (x, y, z) => (y < (Math.hypot(x, z) < 3 ? -2 : k * z + bump(x, z)) ? 1 : -1);
    const m = new Mule(0, -2, 0);
    m.jets.tier = 1;
    m.toggle();
    const you: P = { x: 0, y: 4, z: 12 };
    run(m, s, 0.5, you);
    expect(m.jump(you)).toBeNull();
    const news: string[] = [];
    run(m, s, 3, you, (mm) => {
      const n = mm.jets.take();
      if (n) news.push(n);
    });
    expect(news).toEqual(['nowhere']);
  });

  it('takes off within a second from a blown crater in rough ground at Jets 3, with no step over its look budget', () => {
    // A crater 6 m across, walls at 45° up to 3 m, then bumpy ground (±0.15 m); its map is exact. A clock that runs
    // 0.8 µs a solidity call and 0.3 µs a map read, about the real game's costs.
    const surf = (x: number, z: number) => {
      const r = Math.hypot(x, z);
      return r < 3 ? 0 : r < 6 ? r - 3 : 3 + 0.15 * Math.sin(1.7 * x) * Math.cos(1.3 * z);
    };
    let us = 0;
    const crater: Solid = (x, y, z) => ((us += 0.8), y < surf(x, z) ? 1 : -1);
    const map: PathGround = { height: (x, z) => ((us += 0.3), surf(x, z)) };
    const real = Mule.clock;
    Mule.clock = () => us / 1000;
    try {
      const m = new Mule(0, 0, 0);
      m.jets.tier = 3;
      m.toggle();
      const you: P = { x: 20, y: 3, z: 0 };
      run(m, crater, 0.5, you, undefined, map);
      expect(m.jump(you)).toBeNull();
      let frames = 0, most = 0;
      while (!m.jets.flight && m.jets.looking && frames < 600) {
        const t0 = us;
        m.step(DT, you, crater, map);
        most = Math.max(most, (us - t0) / 1000);
        frames++;
      }
      expect(m.jets.flight).not.toBeNull();
      expect(frames).toBeLessThanOrEqual(60);
      expect(most).toBeLessThanOrEqual(3);
    } finally {
      Mule.clock = real;
    }
  });

  it('saves its jets and their cooldown; an old record is fitted, a bad tier or wait is corrupt', () => {
    const m = new Mule(1, 2, 3);
    m.jets.tier = 2;
    m.jets.wait = 12.5;
    const j = JSON.parse(JSON.stringify(m));
    expect(j).toMatchObject({ jets: 2, jetWait: 12.5 });
    const r = Mule.fromJSON(j);
    expect([r.jets.tier, r.jets.wait]).toEqual([2, 12.5]);
    const { jets: _j, jetWait: _w, ...old } = j;
    expect(Mule.fromJSON(old).jets.tier).toBe(MULE_JETS_FITTED);
    expect(Mule.fromJSON(old).jets.wait).toBe(0);
    for (const bad of [4, -1, 1.5, '3']) expect(() => Mule.fromJSON({ ...j, jets: bad })).toThrow('Mule is corrupt');
    expect(() => Mule.fromJSON({ ...j, jetWait: -1 })).toThrow('Mule is corrupt');
    expect(Mule.fitted(0, 0, 0).jets.tier).toBe(MULE_JETS_FITTED);
    expect(new Mule(0, 0, 0).jets.tier).toBe(0);
  });

  it('is saved mid-jump where it lands, facing the way it jumped', () => {
    const m = new Mule(0, 0, 0);
    m.jets.plan = jetFlight(0, 0, 0, 0, 5, 2, 0);
    m.jets.fly();
    const j = JSON.parse(JSON.stringify(m));
    expect([j.x, j.y, j.z]).toEqual([5, 2, 0]);
    expect(j.heading).toBeCloseTo(-Math.PI / 2, 9);
  });
});
