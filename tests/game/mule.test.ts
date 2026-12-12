import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Mule } from '../../src/game/mule';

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
const run = (m: Mule, s: Solid, seconds: number, target: P, each?: (m: Mule) => void) => {
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    m.step(DT, target, s);
    each?.(m);
  }
};
const far: P = { x: 20, y: 0, z: 0 };
const flat = (m: Mule, p: P) => Math.hypot(p.x - m.x, p.z - m.z);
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
  // A clock that stands still, so the time budget never cuts a step short and runs are deterministic.
  const realClock = Mule.clock;
  beforeEach(() => {
    Mule.clock = () => 0;
  });
  afterEach(() => {
    Mule.clock = realClock;
  });

  it('follows with at most 120 solidity calls a step, on the flat and up a 25° slope', () => {
    for (const s of [floor, slope(25)]) {
      let calls = 0, most = 0, total = 0;
      const counted: Solid = (x, y, z) => (calls++, s(x, y, z));
      // Facing the way already: a turn on the spot looks at all new ground at once (the time budget spreads that).
      const m = new Mule(0, 0, 0);
      m.heading = -Math.PI / 2;
      run(m, counted, 0.5, { x: 0, y: 0, z: 0 });
      calls = 0;
      run(m, counted, 8, { x: 40, y: 0, z: 0 }, () => {
        most = Math.max(most, calls);
        total += calls;
        calls = 0;
      });
      expect(m.x).toBeGreaterThan(6);
      expect(most).toBeLessThanOrEqual(120);
      expect(total / (8 * 60)).toBeLessThan(70);
    }
  });

  it('stops a step at muleMsBudget of its clock and carries on next step', () => {
    // Each solidity call takes 20 µs on this clock.
    let now = 0;
    Mule.clock = () => now;
    const s: Solid = (x, y, z) => ((now += 0.02), floor(x, y, z));
    const m = new Mule(0, 0, 0);
    let most = 0;
    run(m, s, 3, far, () => {
      most = Math.max(most, now);
      now = 0;
    });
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
    run(m, s, 1, { x: 0, y: 0, z: 0 }, () => (now = 0));
    run(m, s, 8, { x: 40, y: 0, z: 0 }, () => (now = 0));
    expect(m.x).toBeGreaterThanOrEqual(0.85 * G.muleSpeed * 8);
  });

  it('falls from 4 m in about the free-fall time, on a slow clock too', () => {
    for (const cost of [0, 0.02]) {
      let now = 0;
      Mule.clock = () => now;
      const s: Solid = (x, y, z) => ((now += cost), floor(x, y, z));
      const m = new Mule(0, 4, 0);
      let t = 0;
      while (m.y > 1e-3 && t < 10) {
        m.step(DT, { x: 0, y: 0, z: 0 }, s);
        now = 0;
        t += DT;
      }
      const free = Math.sqrt((2 * 4) / G.muleFall);
      expect(t).toBeGreaterThan(free * 0.75);
      expect(t).toBeLessThan(free * 1.25);
    }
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
    run(m, floor, 1, far);
    expect(m.x).toBeGreaterThan(G.muleSpeed * 0.95);
    expect(m.x).toBeLessThan(G.muleSpeed * 1.05);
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
    run(m, floor, 1, far);
    expect(m.x).toBeGreaterThan(1);
  });

  it('climbs a 0.5 m step, not a 0.6 m one', () => {
    const a = new Mule(0, 0, 0);
    run(a, ledge(G.muleStep), 10, far);
    expect(a.x).toBeGreaterThan(4);
    expect(a.y).toBeCloseTo(G.muleStep, 3);
    const b = new Mule(0, 0, 0);
    run(b, ledge(0.6), 10, far, (m) => {
      for (const c of footprint(m)) expect(c.x).toBeLessThan(2);
    });
    expect(b.y).toBeCloseTo(0, 3);
  });

  it('climbs a 30° slope but not a 40° one', () => {
    const a = new Mule(0, 0, 0);
    run(a, slope(30), 10, far);
    expect(a.x).toBeGreaterThan(8);
    expect(a.y).toBeGreaterThan(3);
    const b = new Mule(0, 0, 0);
    // It may nose onto the foot of it (y is the footprint's highest point), but gets no further: measured, its centre
    // stays under x = 2.81 and its height under 1.61 m; the bounds allow 0.2 m more.
    run(b, slope(40), 20, far, (m) => {
      expect(m.x).toBeLessThan(3);
      expect(m.y).toBeLessThan(1.81);
    });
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

  it('flags stuck in a closed pit after 10 s, and clears when it closes again', () => {
    let open = false;
    // A 6 m pit 2 m deep; opened, a ramp-free gap to the east.
    const pit: Solid = (x, y, z) => (y < 0 || (y < 2 && (Math.abs(x) >= 3 || Math.abs(z) >= 3) && !(open && x > 0 && Math.abs(z) < 1.5)) ? 1 : -1);
    const m = new Mule(0, 0, 0);
    run(m, pit, 9, far);
    expect(m.stuck).toBe(false);
    run(m, pit, 3, far);
    expect(m.stuck).toBe(true);
    expect(Math.abs(m.x)).toBeLessThan(3);
    open = true;
    m.groundChanged();
    run(m, pit, 30, far);
    expect(m.stuck).toBe(false);
    expect(m.x).toBeGreaterThan(5);
  });

  it('clears stuck when the target comes back within reach', () => {
    const pit: Solid = (x, y, z) => (y < 0 || (y < 2 && (Math.abs(x) >= 3 || Math.abs(z) >= 3)) ? 1 : -1);
    const m = new Mule(0, 0, 0);
    run(m, pit, 12, far);
    expect(m.stuck).toBe(true);
    m.step(DT, { x: m.x + 2, y: 0, z: m.z }, pit);
    expect(m.stuck).toBe(false);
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
    m.step(DT, { x: 0, y: 0, z: 0 }, floor);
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
      const s: Solid = (x, y, z) => {
        calls++;
        if (dug && Math.abs(x) < 3.5 && Math.abs(z) < 3.5 && y >= -4 && y < 0) return -1;
        return y < 0 ? 1 : -1;
      };
      const m = new Mule(0, 0, 0);
      m.heading = -Math.PI / 2;
      if (!o.follow) m.toggle();
      const here = { x: 0, y: 0, z: 0 };
      run(m, s, 0.5, here);
      dug = true;
      m.groundChanged();
      calls = 0;
      let most = 0, still = 0, lowest = m.y;
      run(m, s, o.seconds ?? 8, o.follow ?? here, (n) => {
        most = Math.max(most, calls);
        if (n.x === 0 && n.z === 0) still++;
        lowest = Math.min(lowest, n.y);
        calls = 0;
      });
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
    const led = undermine({ follow: far, seconds: 20, calls: budget });
    expect(led.most).toBeLessThanOrEqual(budget);
    expect(led.lowest).toBeGreaterThan(-0.01);
    expect(led.x).toBeGreaterThan(10);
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
    m.step(DT, here, s);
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

  it('waits at the rim when the target goes down into a pit', () => {
    // A 3 m pit for 6 ≤ x < 20, |z| < 6.
    const s: Solid = (x, y, z) => (y < (x >= 6 && x < 20 && Math.abs(z) < 6 ? -3 : 0) ? 1 : -1);
    const m = new Mule(0, 0, 0);
    const below = { x: 14, y: -3, z: 0 };
    run(m, s, 20, below, (n) => expect(n.y).toBeGreaterThan(-0.01));
    expect(m.x).toBeLessThan(6);
    expect(m.x).toBeGreaterThan(5);
    expect(m.waiting).toBe(true);
    expect(m.stuck).toBe(false);
    // The target comes back up: no longer waiting.
    run(m, s, 0.5, { x: 2, y: 0, z: 0 });
    expect(m.waiting).toBe(false);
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
    run(empty, floor, 2, far);
    run(full, floor, 2, far);
    expect(full.x).toBeCloseTo(G.muleSpeedLoaded * 2, 1);
    expect(empty.x).toBeCloseTo(G.muleSpeed * 2, 1);
  });

  it('is slower climbing a 25° slope than on the flat', () => {
    const level = new Mule(5, 0, 0);
    run(level, floor, 2, far);
    const up = new Mule(5, 5, 0);
    run(up, slope(25), 1, { x: 5, y: 0, z: 0 });
    run(up, slope(25), 2, far);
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
    run(m, counted, 0.5, here);
    calls = 0;
    run(m, counted, 1, here);
    expect(calls).toBe(0);
    m.groundChanged();
    m.step(DT, here, counted);
    expect(calls).toBeGreaterThan(0);
  });

  it('sweeps for a way out only every muleRetry seconds when every heading is blocked', () => {
    let calls = 0;
    // A slot that just fits the footprint facing east, with less room than one move.
    const pit: Solid = (x, y, z) => (calls++, y < 0 || (y < 2 && (Math.abs(x) >= 1.01 || Math.abs(z) >= 0.71)) ? 1 : -1);
    const m = new Mule(0, 0, 0);
    m.heading = -Math.PI / 2;
    run(m, pit, 3, far);
    let busy = 0;
    run(m, pit, 2, far, () => {
      if (calls > 0) busy++;
      calls = 0;
    });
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
});
