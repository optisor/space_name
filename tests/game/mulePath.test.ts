import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { DOWN, PULL_LOOKS, PathPlanner, Route, UP, WALK, touchesClimb, type PathGround } from '../../src/game/mulePath';

const G = T.gear;
const C = G.mulePathCell;
type H = (x: number, z: number) => number;
type P = { x: number; y: number; z: number };
const ground = (h: H): PathGround => ({ height: h });
/** Plans from (x, z) to the target, `per` cells a call, until it finishes: the route and how many calls it took. */
const plan = (g: PathGround, x: number, z: number, t: P, per = Infinity, p = new PathPlanner()) => {
  p.start(x, z, t.x, t.y, t.z);
  let calls = 1;
  while (!p.work(g, per, () => true)) if (++calls > 100000) throw new Error('the plan never finished');
  return { r: p.swap(new Route()), calls, p };
};
const legs = (r: Route) => Array.from({ length: r.length }, (_, i) => ({ x: r.x[i], y: r.y[i], z: r.z[i], kind: r.kind[i] }));
/** Points every 0.1 m along the route, from its start. */
const along = (r: Route) => {
  const out: { x: number; z: number }[] = [];
  let px = r.sx, pz = r.sz;
  for (let i = 0; i < r.length; i++) {
    const n = Math.max(1, Math.ceil(Math.hypot(r.x[i] - px, r.z[i] - pz) / 0.1));
    for (let j = 0; j <= n; j++) out.push({ x: px + ((r.x[i] - px) * j) / n, z: pz + ((r.z[i] - pz) * j) / n });
    px = r.x[i];
    pz = r.z[i];
  }
  return out;
};
const O = C / 2;
/** Walls 3 m high on the east, north and south of the start, open to the west. */
const pocketWall = (x: number, z: number) => (x >= 3 && x < 4 && Math.abs(z) < 4) || (x >= -4 && x < 4 && Math.abs(z) >= 3 && Math.abs(z) < 4);
const pocket: H = (x, z) => (pocketWall(x, z) ? 3 : 0);

describe('mule route planner', () => {
  it('plans a straight route on flat ground to within the follow distance', () => {
    const { r } = plan(ground(() => 0), O, O, { x: 20 + O, y: 0, z: O });
    expect(r.reached).toBe(true);
    expect(r.length).toBe(1);
    expect(r.kind[0]).toBe(WALK);
    expect(r.z[0]).toBeCloseTo(O, 9);
    expect(Math.hypot(r.x[0] - (20 + O), r.z[0] - O)).toBeLessThanOrEqual(G.muleFollow);
    expect(r.x[0]).toBeGreaterThan(20 + O - G.muleFollow - C);
  });

  it('plans round a hole, keeping half a metre off its rim', () => {
    const hole = (x: number, z: number) => x >= 4 && x < 10 && z >= -3 && z < 3;
    const { r } = plan(ground((x, z) => (hole(x, z) ? -3 : 0)), O, O, { x: 14 + O, y: 0, z: O });
    expect(r.reached).toBe(true);
    for (const p of along(r)) expect(hole(p.x, p.z) || hole(p.x - 0.5, p.z) || hole(p.x + 0.5, p.z) || hole(p.x, p.z - 0.5) || hole(p.x, p.z + 0.5)).toBe(false);
  });

  it('plans out of a pocket the way it came', () => {
    const { r } = plan(ground(pocket), O, O, { x: 12 + O, y: 0, z: O });
    expect(r.reached).toBe(true);
    expect(Math.min(...legs(r).map((p) => p.x))).toBeLessThan(-4);
    for (const p of along(r)) expect(pocketWall(p.x, p.z)).toBe(false);
  });

  it('keeps a cell further off a wall where there is room, and still takes a gap one cell wider than it must', () => {
    // A wall along z = 1.5..2.5 the route runs beside: with room, its cells keep 1 m off the wall's face, not 0.75 m.
    const wall = (x: number, z: number) => x >= 2 && x < 12 && z >= 1.5 && z < 2.5;
    const { r } = plan(ground((x, z) => (wall(x, z) ? 3 : 0)), O, 3 + O + 0.5, { x: 14 + O, y: 0, z: 3 + O + 0.5 });
    expect(r.reached).toBe(true);
    for (const p of along(r)) if (p.x > 3 && p.x < 11) expect(p.z).toBeGreaterThan(2.5 + 1 - 1e-9);
    // A gap 2.5 m wide (the only way): every cell in it is beside a wall, and it is still taken.
    const gap = (x: number, z: number) => x >= 4 && x < 5 && Math.abs(z) >= 1.25;
    const g = plan(ground((x, z) => (gap(x, z) ? 3 : 0)), O, O, { x: 12 + O, y: 0, z: O }).r;
    expect(g.reached).toBe(true);
    for (const p of along(g)) expect(gap(p.x, p.z)).toBe(false);
  });

  it('takes the gentler way up a hill rather than a straight line steeper than it climbs', () => {
    // A rise of 6 m: straight ahead at 55°, or up a 27° ramp to the side (8 ≤ z < 14).
    const h: H = (x, z) => (z >= 8 && z < 14 ? Math.max(0, Math.min(6, (x - 4) / 2)) : Math.max(0, Math.min(6, (x - 10) * Math.tan((55 * Math.PI) / 180))));
    const { r } = plan(ground(h), O, O, { x: 20 + O, y: 6, z: O });
    expect(r.reached).toBe(true);
    expect(Math.max(...legs(r).map((p) => p.z))).toBeGreaterThan(8);
    expect(r.y[r.length - 1]).toBeCloseTo(6, 6);
  });

  it('never plans down a 2 m drop: it plans to the nearest cell it can reach', () => {
    const { r } = plan(ground((x) => (x < 5 ? 2 : 0)), O, O, { x: 12 + O, y: 0, z: O });
    expect(r.reached).toBe(false);
    expect(r.whole).toBe(true);
    // It does go some way (a planner that never moves must fail).
    expect(r.length).toBeGreaterThan(0);
    expect(Math.max(...legs(r).map((p) => p.x))).toBeGreaterThan(3);
    for (const p of legs(r)) {
      expect(p.x).toBeLessThan(5);
      expect(p.kind).toBe(WALK);
    }
  });

  it('plans to the cell nearest you that it can reach when you stand where it cannot', () => {
    // You stand in a pit 3 m deep, 4 m along x and 6 m along z: the west rim is nearest you.
    const { r } = plan(ground((x, z) => (x >= 8 && x < 12 && z >= -3 && z < 3 ? -3 : 0)), O, O, { x: 10, y: -3, z: 0 });
    expect(r.reached).toBe(false);
    expect(r.whole).toBe(true);
    expect(r.x[r.length - 1]).toBeCloseTo(7.25, 9);
    expect(Math.abs(r.z[r.length - 1])).toBeLessThan(C);
  });

  it('does not call a route cut short by its 40 m window "no way"', () => {
    const { r } = plan(ground(() => 0), O, O, { x: 60, y: 0, z: 0 });
    expect(r.reached).toBe(false);
    expect(r.whole).toBe(false);
    expect(r.x[r.length - 1]).toBeGreaterThan(G.mulePathRange - 1);
  });

  it('carries a plan larger than one step over to the next, and gives the same route as at once', () => {
    const to = { x: 12 + O, y: 0, z: O };
    const once = plan(ground(pocket), O, O, to);
    const spread = plan(ground(pocket), O, O, to, 7);
    expect(spread.calls).toBeGreaterThan(10);
    expect(legs(spread.r)).toEqual(legs(once.r));
    // Its share of the step's time runs out: it stops and goes on next call. (The heights are read already, so time is
    // asked once a cell.)
    const g = ground(pocket), p = plan(g, O, O, to).p;
    p.start(O, O, to.x, to.y, to.z);
    let left = 3;
    expect(p.work(g, Infinity, () => left-- > 0)).toBe(false);
    expect(p.expanded).toBe(3);
    expect(p.busy).toBe(true);
    p.cancel();
    expect(p.busy).toBe(false);
  });

  it('keeps to its time within a few height reads, at a block face too', () => {
    // Each height read takes 50 µs on this clock; a call may use mulePathMs. Flat ground, a pocket, and a block face it
    // looks at climbing (its first cell alone reads some 25 heights, a climb's footing 25 more).
    const step: H = (x) => (x >= 3 ? 1 : 0);
    for (const h of [(() => 0) as H, pocket, step]) {
      let now = 0, worst = 0, calls = 0;
      const g = ground((x, z) => ((now += 0.05), h(x, z)));
      const p = new PathPlanner();
      p.start(O, O, 14 + O, 0, O);
      for (;;) {
        now = 0;
        calls++;
        const done = p.work(g, Infinity, () => now < G.mulePathMs);
        worst = Math.max(worst, now);
        if (done) break;
      }
      expect(calls).toBeGreaterThan(1);
      // At most a few reads (and one cell's own) past its time.
      expect(worst).toBeLessThanOrEqual(G.mulePathMs + 0.05 * 10);
    }
  });

  it('finishes a plan over the whole 40 m in under a second of steps', () => {
    // You stand at the bottom of a deep shaft: every cell it can reach is looked at.
    const { r, calls } = plan(ground((x, z) => (Math.hypot(x - 20, z) < 2 ? -20 : 0)), O, O, { x: 20, y: -20, z: 0 }, G.mulePathExpand);
    expect(r.reached).toBe(false);
    expect(calls).toBeLessThanOrEqual(60);
  });

  it('reads each cell\'s height once until told the ground there changed', () => {
    let reads = 0, dug = false;
    const g = ground((x, z) => (reads++, dug && x >= 6 && x < 8 && Math.abs(z) < 3 ? -3 : 0));
    const p = new PathPlanner();
    const to = { x: 14 + O, y: 0, z: O };
    plan(g, O, O, to, Infinity, p);
    const first = reads;
    expect(first).toBeGreaterThan(0);
    dug = true;
    // Not told: the same heights, the same straight route, nothing read again.
    expect(plan(g, O, O, to, Infinity, p).r.length).toBe(1);
    expect(reads).toBe(first);
    p.forget(6, -3, 8, 3);
    expect(plan(g, O, O, to, Infinity, p).r.length).toBeGreaterThan(1);
    expect(reads).toBeGreaterThan(first);
  });

  it('crosses a one-block step as a climb, up and down, square to the edge', () => {
    for (const up of [true, false]) {
      const h: H = (x) => ((x >= 6) === up ? 1 : 0);
      const { r } = plan(ground(h), O, O, { x: 14 + O, y: up ? 1 : 0, z: O });
      expect(r.reached).toBe(true);
      const ps = legs(r), i = ps.findIndex((q) => q.kind !== WALK);
      expect(ps.filter((q) => q.kind !== WALK)).toHaveLength(1);
      expect(ps[i].kind).toBe(up ? UP : DOWN);
      const a = i > 0 ? ps[i - 1] : { x: r.sx, z: r.sz };
      // From 1.75 m short of the edge (room to turn on the spot) to 1.25 m past it, straight across.
      expect(a.x).toBeCloseTo(4.25, 9);
      expect(ps[i].x).toBeCloseTo(7.25, 9);
      expect(ps[i].z).toBeCloseTo(a.z, 9);
      expect(ps[i].y).toBeCloseTo(up ? 1 : 0, 9);
    }
  });

  it('string-pulls its walking legs: a way off the axes and diagonals is one straight leg, not a 0° / 45° staircase', () => {
    // 20 m east and 7 m north on flat ground: the cells' route bends at every change of grid direction.
    const { r } = plan(ground(() => 0), O, O, { x: 20 + O, y: 0, z: 7 + O });
    expect(r.reached).toBe(true);
    expect(r.length).toBe(1);
    // Round a 4 × 4 m pit to a target past it and off to one side: a few long legs, each kept half a metre off the rim.
    const pit = (x: number, z: number) => x >= 4 && x < 8 && z >= -2 && z < 2;
    const p = plan(ground((x, z) => (pit(x, z) ? -2 : 0)), O, O, { x: 16 + O, y: 0, z: 3 + O }).r;
    expect(p.reached).toBe(true);
    expect(p.length).toBeLessThanOrEqual(3);
    for (const q of along(p)) expect(pit(q.x, q.z) || pit(q.x - 0.5, q.z) || pit(q.x + 0.5, q.z) || pit(q.x, q.z - 0.5) || pit(q.x, q.z + 0.5)).toBe(false);
  });

  it('keeps the whole body, not only its middle, off a wall beside a straight leg', () => {
    // Round the end of a 2 m deep trench (a rim the route hugs) past a 1.5 m cover just beyond it, as in the game. A guard:
    // it held before the stair runs too (the middle strip keeps off cells beside an edge, so a wall stays 1 m off).
    const trench = (x: number, z: number) => x >= -5 && x < -4 && z >= -7 && z < 7;
    const cover = (x: number, z: number) => x >= -9 && x < -8 && z >= 5 && z < 7;
    const { r } = plan(ground((x, z) => (cover(x, z) ? 1.5 : trench(x, z) ? -2 : 0)), 6.25, 0.25, { x: -14, y: 0, z: 0.5 });
    expect(r.reached).toBe(true);
    let px = r.sx, pz = r.sz;
    for (let i = 0; i < r.length; i++) {
      const dx = r.x[i] - px, dz = r.z[i] - pz, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
      for (let q = 0; q <= Math.ceil(len / 0.1); q++) {
        const x = px + (dx * q * 0.1) / len, z = pz + (dz * q * 0.1) / len;
        if (q * 0.1 > len) break;
        for (const [a, b] of [[1, 0.7], [1, -0.7], [0, 0.7], [0, -0.7], [-1, 0.7], [-1, -0.7]])
          expect(cover(x + ux * a - uz * b, z + uz * a + ux * b), `leg ${i} at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(false);
      }
      px = r.x[i];
      pz = r.z[i];
    }
  });

  it('bounds the string-pull: at most PULL_LOOKS cells a plan, and a 40 m route over a field of holes still pulled', () => {
    // Holes 1 m across scattered over 40 m (a fixed pattern): the costliest pull, many bends and long lines.
    const hole = (x: number, z: number) => x >= 2 && (Math.floor(x) * 7 + Math.floor(z) * 13) % 5 === 0;
    const { r, p } = plan(ground((x, z) => (hole(x, z) ? -1 : 0)), O, O, { x: 36 + O, y: 0, z: 11 + O });
    expect(r.reached).toBe(true);
    expect(p.pulled).toBeGreaterThan(0);
    expect(p.pulled).toBeLessThanOrEqual(PULL_LOOKS);
    for (const q of along(r)) expect(hole(q.x, q.z)).toBe(false);
    // On flat ground, the most bends there are, it is one leg well within the bound.
    const f = plan(ground(() => 0), O, O, { x: 30 + O, y: 0, z: 13 + O });
    expect(f.r.length).toBe(1);
    expect(f.p.pulled).toBeLessThanOrEqual(PULL_LOOKS);
  });

  it('never string-pulls across a climb: its start, its edge and its end stay waypoints, the climb square to the edge', () => {
    // A one-block step up at x = 6, the target up there and well off to the side: the walk to the climb's start and on
    // from its end are pulled straight, the climb itself is not.
    for (const up of [true, false]) {
      const h: H = (x) => ((x >= 6) === up ? 1 : 0);
      const { r } = plan(ground(h), O, -6 + O, { x: 16 + O, y: up ? 1 : 0, z: 6 + O });
      expect(r.reached).toBe(true);
      const ps = legs(r), i = ps.findIndex((q) => q.kind !== WALK);
      expect(i).toBeGreaterThanOrEqual(1);
      expect(ps.filter((q) => q.kind !== WALK)).toHaveLength(1);
      expect(ps[i - 1].x).toBeCloseTo(4.25, 9);
      expect(ps[i].x).toBeCloseTo(7.25, 9);
      expect(ps[i].z).toBeCloseTo(ps[i - 1].z, 9);
      // No more than a leg to the start and one on from the end, each on its own side of the step.
      expect(ps.length).toBeLessThanOrEqual(i + 2);
      for (const q of along(r)) if (q.x > 4.25 + 1e-6 && q.x < 7.25 - 1e-6) expect(Math.abs(q.z - ps[i].z)).toBeLessThan(1e-9);
    }
  });

  it('drives a smooth 25° slope, rising 1.05 m over 3 m and more, never climbing it', () => {
    // From x = 2 the ground rises at 25° for 8 m (3.7 m), then is level: up it, and back down.
    const h: H = (x) => Math.max(0, Math.min(8, x - 2)) * Math.tan((25 * Math.PI) / 180);
    const top = h(20, 0);
    for (const [from, to] of [[O, { x: 20 + O, y: top, z: O }], [20 + O, { x: O, y: 0, z: O }]] as const) {
      const { r } = plan(ground(h), from, O, to);
      expect(r.reached).toBe(true);
      expect(legs(r).every((q) => q.kind === WALK)).toBe(true);
    }
  });

  it('drives a 40° slope lying any way across its cells, up and down, but not a 50° one', () => {
    for (const dir of [0, 30, 45]) {
      const ux = Math.cos((dir * Math.PI) / 180), uz = Math.sin((dir * Math.PI) / 180);
      // From 2 m along (ux, uz) the ground rises at `deg` for 8 m, then is level.
      const hill = (deg: number): H => (x, z) => Math.max(0, Math.min(8, x * ux + z * uz - 2)) * Math.tan((deg * Math.PI) / 180);
      const top = { x: 16 * ux + O, y: hill(40)(16 * ux, 16 * uz), z: 16 * uz + O }, foot = { x: O, y: 0, z: O };
      for (const [from, to] of [[foot, top], [top, foot]] as const) {
        const { r } = plan(ground(hill(40)), from.x, from.z, to);
        expect(r.reached).toBe(true);
        expect(legs(r).every((q) => q.kind === WALK)).toBe(true);
      }
      expect(plan(ground(hill(50)), foot.x, foot.z, { ...top, y: hill(50)(16 * ux, 16 * uz) }).r.reached).toBe(false);
    }
  });

  it('leaves out ground its tracks were blocked on until the ground there changes', () => {
    const p = new PathPlanner(), g = ground(() => 0), to = { x: 12 + O, y: 0, z: O };
    // A first plan on this ground (other ground forgets all of it), straight; then it is blocked at x = 6.
    expect(legs(plan(g, O, O, to, Infinity, p).r).every((q) => Math.abs(q.z - O) < 1e-9)).toBe(true);
    p.avoid(6, O);
    const round = plan(g, O, O, to, Infinity, p).r;
    expect(round.reached).toBe(true);
    // Its cells are left out: the route bends off the straight line round them.
    expect(Math.max(...along(round).map((q) => Math.abs(q.z - O)))).toBeGreaterThanOrEqual(G.mulePathAvoid / 2 - C / 2);
    // A block changed there: it may drive it again.
    p.forget(5.5, 0, 6.5, 1);
    const straight = plan(g, O, O, to, Infinity, p).r;
    expect(legs(straight).every((q) => Math.abs(q.z - O) < 1e-9)).toBe(true);
  });

  it('climbs no more than one block, and only onto a footprint\'s length of ground', () => {
    // 2 m up: no climb; it plans to the nearest cell below.
    const two = plan(ground((x) => (x >= 6 ? 2 : 0)), O, O, { x: 14 + O, y: 2, z: O }).r;
    expect(two.reached).toBe(false);
    expect(two.length).toBeGreaterThan(0);
    expect(legs(two).every((q) => q.kind === WALK)).toBe(true);
    // A row of blocks 1 m high, 1 m deep and 12 m long: not climbed; it plans round its end.
    const row = (x: number, z: number) => x >= 6 && x < 7 && Math.abs(z) < 6;
    const round = plan(ground((x, z) => (row(x, z) ? 1 : 0)), O, O, { x: 14 + O, y: 0, z: O }).r;
    expect(round.reached).toBe(true);
    expect(legs(round).every((q) => q.kind === WALK)).toBe(true);
    expect(Math.max(...legs(round).map((q) => Math.abs(q.z)))).toBeGreaterThan(6);
  });

  it('leaves out a climb refused on the spot, until the ground changes there', () => {
    // A platform 1 m high and 12 m across, with you on it.
    const g = ground((x, z) => (x >= 6 && x < 18 && Math.abs(z) < 6 ? 1 : 0));
    const to = { x: 12 + O, y: 1, z: O }, p = new PathPlanner();
    const leg = (r: Route) => {
      const i = legs(r).findIndex((q) => q.kind === UP);
      expect(i).toBeGreaterThanOrEqual(0);
      return { ax: i > 0 ? r.x[i - 1] : r.sx, az: i > 0 ? r.z[i - 1] : r.sz, bx: r.x[i], bz: r.z[i] };
    };
    const firstPlan = plan(g, O, O, to, Infinity, p).r;
    expect(firstPlan.reached).toBe(true);
    const first = leg(firstPlan);
    p.refuse(first.ax, first.az, first.bx, first.bz);
    const refusedPlan = plan(g, O, O, to, Infinity, p).r;
    expect(refusedPlan.reached).toBe(true);
    expect(leg(refusedPlan)).not.toEqual(first);
    // A change far from the climb keeps it left out (you digging elsewhere does not bring it back).
    p.forget(30, 30, 31, 31);
    expect(leg(plan(g, O, O, to, Infinity, p).r)).not.toEqual(first);
    // Nor does a block dug 2 m to the side of it at the edge, or 1.5 m past the footing it lands on: not its ground.
    const z = Math.round(first.az + 1.5);
    p.forget(6, z, 7, z + 1);
    p.forget(Math.ceil(first.bx + 1.5), Math.floor(first.az), Math.ceil(first.bx + 1.5) + 1, Math.floor(first.az) + 1);
    expect(leg(plan(g, O, O, to, Infinity, p).r)).not.toEqual(first);
    // A change at the climb's edge brings it back.
    p.forget(6, Math.floor(first.az), 7, Math.floor(first.az) + 1);
    expect(leg(plan(g, O, O, to, Infinity, p).r)).toEqual(first);
    // So does a block beside its start diagonally, off the corridor but where the footprint sweeps turning on the spot
    // (its turn may have been what was refused): about 1.5 m from the start at its nearest corner.
    p.refuse(first.ax, first.az, first.bx, first.bz);
    expect(leg(plan(g, O, O, to, Infinity, p).r)).not.toEqual(first);
    const dx = Math.floor(first.ax) - 2, dz = Math.floor(first.az) + 1;
    expect(touchesClimb(dx, dz, dx + 1, dz + 1, first.ax, first.az, first.bx, first.bz)).toBe(false);
    p.forget(dx, dz, dx + 1, dz + 1);
    expect(leg(plan(g, O, O, to, Infinity, p).r)).toEqual(first);
    // And so does a change everywhere.
    p.refuse(first.ax, first.az, first.bx, first.bz);
    expect(leg(plan(g, O, O, to, Infinity, p).r)).not.toEqual(first);
    p.forgetAll();
    expect(leg(plan(g, O, O, to, Infinity, p).r)).toEqual(first);
  });

  it('tells a box on a climb\'s corridor (1 m either side, 1 m past each end) from one off it', () => {
    const w = G.muleWidth / 2 + G.muleClimbMargin, e = G.muleLength / 2;
    expect(w).toBeCloseTo(1, 9);
    // A 0.1 m box whose near side lies at d from the corridor's middle line, or d past an end, of a leg from (0, 0)
    // to (3, 0); the same leg turned 45°, run backward, and of no length.
    const side = (d: number, ax: number, az: number, bx: number, bz: number, ux: number, uz: number) => {
      // Beside the leg's middle along its normal (−uz, ux), the box centred 0.05 m farther.
      const cx = (ax + bx) / 2 - uz * (d + 0.05), cz = (az + bz) / 2 + ux * (d + 0.05);
      return touchesClimb(cx - 0.05, cz - 0.05, cx + 0.05, cz + 0.05, ax, az, bx, bz);
    };
    const s = Math.SQRT1_2;
    const cases: [number, number, number, number, number, number][] = [
      [0, 0, 3, 0, 1, 0],
      [3, 0, 0, 0, -1, 0],
      [0, 0, 3 * s, 3 * s, s, s],
    ];
    for (const [ax, az, bx, bz, ux, uz] of cases) {
      // Lateral: a box turned with a 45° leg pokes a corner 0.05·(√2 − 1) m nearer, still past 1.05 − 0.03.
      expect(side(w - 0.05, ax, az, bx, bz, ux, uz)).toBe(true);
      expect(side(w + 0.05, ax, az, bx, bz, ux, uz)).toBe(false);
    }
    // Lengthwise, past the end at (3, 0) and before the start at (0, 0).
    const box = (x: number, z: number) => touchesClimb(x - 0.05, z - 0.05, x + 0.05, z + 0.05, 0, 0, 3, 0);
    // (Boxes 0.1 m wide: centred at 3 + e their near side is 0.05 m inside, at 3 + e + 0.1 it is 0.05 m out.)
    expect(box(3 + e, 0)).toBe(true);
    expect(box(3 + e + 0.1, 0)).toBe(false);
    expect(box(-e, 0)).toBe(true);
    expect(box(-e - 0.1, 0)).toBe(false);
    // Swapped ends: the same corridor.
    expect(touchesClimb(3.95, 0.95, 4.05, 1.05, 3, 0, 0, 0)).toBe(touchesClimb(3.95, 0.95, 4.05, 1.05, 0, 0, 3, 0));
    // A leg of no length: a footprint's half length round it along x, the half width plus margin across.
    expect(touchesClimb(0.9, -0.05, 1.0, 0.05, 2, 0, 2, 0)).toBe(true);
    expect(touchesClimb(0.8, -0.05, 0.9, 0.05, 2, 0, 2, 0)).toBe(false);
    expect(touchesClimb(1.95, 0.95, 2.05, 1.05, 2, 0, 2, 0)).toBe(true);
    expect(touchesClimb(1.95, 1.05, 2.05, 1.15, 2, 0, 2, 0)).toBe(false);
  });
});
