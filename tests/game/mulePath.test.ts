import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { PathPlanner, Route, WALK, type PathGround } from '../../src/game/mulePath';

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

  it('takes the gentler way up a hill rather than a straight line steeper than it climbs', () => {
    // A rise of 6 m: straight ahead at 45°, or up a 27° ramp to the side (8 ≤ z < 14).
    const h: H = (x, z) => (z >= 8 && z < 14 ? Math.max(0, Math.min(6, (x - 4) / 2)) : Math.max(0, Math.min(6, x - 10)));
    const { r } = plan(ground(h), O, O, { x: 20 + O, y: 6, z: O });
    expect(r.reached).toBe(true);
    expect(Math.max(...legs(r).map((p) => p.z))).toBeGreaterThan(8);
    expect(r.y[r.length - 1]).toBeCloseTo(6, 6);
  });

  it('never plans down a 2 m drop: it plans to the nearest cell it can reach', () => {
    const { r } = plan(ground((x) => (x < 5 ? 2 : 0)), O, O, { x: 12 + O, y: 0, z: O });
    expect(r.reached).toBe(false);
    expect(r.whole).toBe(true);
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
    // Its share of the step's time runs out: it stops and goes on next call.
    const p = new PathPlanner();
    p.start(O, O, to.x, to.y, to.z);
    let left = 3;
    expect(p.work(ground(pocket), Infinity, () => left-- > 0)).toBe(false);
    expect(p.expanded).toBe(3);
    expect(p.busy).toBe(true);
    p.cancel();
    expect(p.busy).toBe(false);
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
});
