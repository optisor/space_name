import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { GRANITE } from '../../src/geology/materials';
import { BELT_OWNER, BeltNet, spillSaved } from '../../src/game/belts';
import type { Belt, Dir } from '../../src/game/base';
import { NO_OWNER, Drops } from '../../src/voxel/drops';
import type { Vec3 } from '../../src/voxel/solidity';

let nextId = 1;
const belt = (x: number, y: number, z: number, dir: Dir, floor = 0): Belt => ({ id: nextId++, x, y, z, dir, fromKit: true, floor });
/** n metres in a row along +x from (x0, y, z), each pointing +x. */
const row = (n: number, x0 = 0, y = 0, z = 0): Belt[] => Array.from({ length: n }, (_, i) => belt(x0 + i, y, z, 1));
const world = () => {
  const drops = new Drops((_x, y) => (y < -5 ? 1 : -1), 1.6), net = new BeltNet();
  return { drops, net };
};
const FRAME = 1 / 60;
const frames = (net: BeltNet, drops: Drops, n: number) => {
  for (let k = 0; k < n; k++) net.step(FRAME, drops);
};
const put = (drops: Drops, at: Vec3 = { x: 0, y: 0, z: 0 }, key = 7) => drops.putHeld('block', GRANITE, 0, 0, at, key);

describe('BeltNet graph', () => {
  it('finds the start and the end of a straight run', () => {
    const net = new BeltNet();
    net.rebuild(row(3));
    expect([0, 1, 2].map((i) => net.next(i))).toEqual([1, 2, -1]);
    expect([0, 1, 2].map((i) => net.isStart(i))).toEqual([true, false, false]);
    expect([0, 1, 2].map((i) => net.isEnd(i))).toEqual([false, false, true]);
  });

  it('finds the next metre a step up a ramp and a step down one', () => {
    const net = new BeltNet();
    net.rebuild([belt(0, 0, 0, 1), belt(1, 1, 0, 1), belt(2, 1, 0, 1), belt(3, 0, 0, 1)]);
    expect([net.next(0), net.next(1), net.next(2), net.next(3)]).toEqual([1, 2, 3, -1]);
  });

  it('prefers the same height, then up, then down', () => {
    const net = new BeltNet();
    net.rebuild([belt(0, 0, 0, 1), belt(1, 1, 0, 1), belt(1, 0, 0, 1)]);
    expect(net.next(0)).toBe(2);
  });

  it('joins two runs into one end', () => {
    const net = new BeltNet();
    net.rebuild([belt(0, 0, 0, 1), belt(1, 0, 0, 1), belt(1, 0, -1, 0), belt(2, 0, 0, 1)]);
    expect([0, 1, 2, 3].map((i) => net.isStart(i))).toEqual([true, false, true, false]);
    expect([net.next(0), net.next(2)]).toEqual([1, 1]);
    expect(net.isEnd(3)).toBe(true);
  });

  it('has no end in a loop', () => {
    const net = new BeltNet();
    net.rebuild([belt(0, 0, 0, 1), belt(1, 0, 0, 0), belt(1, 0, 1, 3), belt(0, 0, 1, 2)]);
    expect([0, 1, 2, 3].map((i) => net.next(i))).toEqual([1, 2, 3, 0]);
    expect([0, 1, 2, 3].some((i) => net.isEnd(i) || net.isStart(i))).toBe(false);
  });

  it('gives no next to a metre pointing back into its neighbour', () => {
    const net = new BeltNet();
    net.rebuild([belt(0, 0, 0, 1), belt(1, 0, 0, 3)]);
    expect([net.next(0), net.next(1)]).toEqual([-1, -1]);
  });

  it('writes a metre top into the vector it is given', () => {
    const net = new BeltNet(), out = { x: 0, y: 0, z: 0 };
    net.rebuild([belt(2, 3, 4, 1)]);
    expect(net.top(0, out)).toBe(out);
    expect(out).toEqual({ x: 2.5, y: 3 + T.belts.height, z: 4.5 });
  });
});

describe('BeltNet joint heights (conveyor belts, 5)', () => {
  const H = T.belts.height;
  /** Each metre's top at its back edge and its front edge, less the belt's height: the joint heights. */
  const edges = (net: BeltNet, n: number) => Array.from({ length: n }, (_, i) => [net.surface(i, 0) - H, net.surface(i, 1) - H]);
  const close = (got: number[][], want: number[][]) => got.forEach((e, i) => e.forEach((v, k) => expect(v, `metre ${i} edge ${k}`).toBeCloseTo(want[i][k], 9)));

  it('meets at the higher of the two floors on a flat run, and ends at its own floor', () => {
    const net = new BeltNet();
    net.rebuild([belt(0, 0, 0, 1, 0), belt(1, 0, 0, 1, 0.5), belt(2, 0, 0, 1, 0.2), belt(3, 0, 0, 1, 0.3)]);
    close(edges(net, 4), [[0, 0.5], [0.5, 0.5], [0.5, 0.3], [0.3, 0.3]]);
  });

  it('ramps a whole-block step up and down on the lower metre, as stage 4 did for floor 0', () => {
    const net = new BeltNet(), out = { x: 0, y: 0, z: 0 };
    net.rebuild([belt(0, 0, 0, 1), belt(1, 1, 0, 1), belt(2, 1, 0, 1), belt(3, 0, 0, 1)]);
    expect([0, 1, 2, 3].map((i) => net.next(i))).toEqual([1, 2, 3, -1]);
    // Progress 0, 0.5 and 1 along each ramp: its back edge, its middle and its front edge.
    expect([0, 0.5, 1].map((u) => net.surface(0, u))).toEqual([H, 0.5 + H, 1 + H]);
    expect([0, 0.5, 1].map((u) => net.surface(3, u))).toEqual([1 + H, 0.5 + H, H]);
    expect([net.surface(1, 0), net.surface(1, 1), net.surface(2, 0), net.surface(2, 1)]).toEqual([1 + H, 1 + H, 1 + H, 1 + H]);
    // The top middle is the ramp's middle.
    expect(net.top(0, out).y).toBeCloseTo(0.5 + H, 9);
    expect(net.top(3, out).y).toBeCloseTo(0.5 + H, 9);
  });

  it('bridges a dip level, and links its second step', () => {
    const net = new BeltNet();
    net.rebuild([belt(0, 1, 0, 1), belt(1, 0, 0, 1), belt(2, 1, 0, 1), belt(3, 1, 0, 1)]);
    expect([0, 1, 2].map((i) => net.next(i))).toEqual([1, 2, 3]);
    close(edges(net, 4), [[1, 1], [1, 1], [1, 1], [1, 1]]);
  });

  it('gives a join one back edge, which each feeder runs to', () => {
    // J at (1, 0, 0) on floor 0, fed along from (0, 0, 0) on 0.6 and from the side by (1, 0, -1) on 0.3.
    const net = new BeltNet();
    net.rebuild([belt(0, 0, 0, 1, 0.6), belt(1, 0, 0, 1), belt(1, 0, -1, 0, 0.3), belt(2, 0, 0, 1)]);
    expect([net.next(0), net.next(2)]).toEqual([1, 1]);
    close(edges(net, 4), [[0.6, 0.6], [0.6, 0], [0.3, 0.6], [0, 0]]);
  });

  it('refuses a link that rises or falls more than maxStep, floors counted, and the run ends there', () => {
    const net = new BeltNet();
    // Up 1 + 0.5 and down 1 + 0.3 are too far; up 1 + 0.1 and down 1 − 0.4 are not.
    net.rebuild([belt(0, 0, 0, 1), belt(1, 1, 0, 1, 0.5), belt(0, 0, 5, 1, 0.3), belt(1, -1, 5, 1)]);
    expect([net.next(0), net.isEnd(0), net.isStart(1), net.next(2)]).toEqual([-1, true, true, -1]);
    expect(1 + 0.5).toBeGreaterThan(T.belts.maxStep);
    const ok = new BeltNet();
    ok.rebuild([belt(0, 0, 0, 1), belt(1, 1, 0, 1, 0.1), belt(0, 0, 5, 1), belt(1, -1, 5, 1, 0.4)]);
    expect([ok.next(0), ok.next(2)]).toEqual([1, 3]);
  });

  it('links a step that turns and steps onto or off a join: no slope kinds limit the links now', () => {
    const net = new BeltNet();
    net.rebuild([belt(0, 0, 0, 1), belt(1, 1, 0, 0), belt(5, 1, 0, 1), belt(6, 0, 0, 0)]);
    expect([net.next(0), net.next(2)]).toEqual([1, 3]);
    // (0, 1, 0) steps down onto J at (1, 0, 0), which is fed flat from (1, 0, -1) too, and J steps up to (2, 1, 0).
    const join = new BeltNet();
    join.rebuild([belt(0, 1, 0, 1), belt(1, 0, 0, 1), belt(1, 0, -1, 0), belt(2, 1, 0, 1)]);
    expect([join.next(0), join.next(2), join.next(1)]).toEqual([1, 1, 3]);
    close(edges(join, 4), [[1, 1], [1, 1], [0, 1], [1, 1]]);
  });
});

describe('BeltNet joins (conveyor belts, 5 and 6)', () => {
  it('keeps riders at least ~0.9 m apart where two runs join, and takes from both feeders in turn', () => {
    const { drops, net } = world();
    // Run A along +x from (0, 0, 0) through the join (3, 0, 0) to the end (8, 0, 0); run B along +z from (3, 0, -3) into the join's side.
    const belts = [...row(9), belt(3, 0, -3, 0), belt(3, 0, -2, 0), belt(3, 0, -1, 0)];
    net.load(belts, drops);
    const startA = 0, startB = 9, end = 8;
    const from = new Map<number, 'A' | 'B'>();
    const delivered: ('A' | 'B')[] = [];
    let closest = Infinity;
    for (let k = 0; k < 60 * 40; k++) {
      for (const [s, tag] of [[startA, 'A'], [startB, 'B']] as const) {
        if (net.taken(s)) continue;
        const d = put(drops);
        if (net.accept(d, s, 7)) from.set(d.id, tag);
        else drops.take(d.id);
      }
      net.step(FRAME, drops);
      const r = drops.items.filter((d) => d.held && drops.owner(d.id) === BELT_OWNER);
      for (let i = 0; i < r.length; i++)
        for (let j = i + 1; j < r.length; j++) closest = Math.min(closest, Math.hypot(r[i].x - r[j].x, r[i].y - r[j].y, r[i].z - r[j].z));
      const e = net.endRider(end);
      if (e) {
        net.release(e, 9);
        drops.take(e.id);
        delivered.push(from.get(e.id)!);
      }
    }
    expect(closest).toBeGreaterThan(0.9);
    const a = delivered.filter((t) => t === 'A').length, b = delivered.length - a;
    expect(a).toBeGreaterThan(5);
    expect(b).toBeGreaterThan(5);
    expect(Math.abs(a - b)).toBeLessThanOrEqual(2);
  });
});

describe('a saved rider on a metre taken back before the belts are loaded (conveyor belts, 1)', () => {
  it('becomes a resting, unclaimed drop at the metre', () => {
    const { drops } = world();
    const b: Belt = { ...belt(4, -5, 6, 1), rider: { item: { kind: 'ore', slot: 3, material: GRANITE, tonnes: 0.4 }, progress: 0.5 } };
    expect(spillSaved(b, drops)).toBe(true);
    expect(drops.items).toHaveLength(1);
    const d = drops.items[0];
    expect(d).toMatchObject({ kind: 'ore', slot: 3, material: GRANITE, tonnes: 0.4, resting: true });
    expect([d.x, d.z, drops.owner(d.id), d.held ?? false]).toEqual([4.5, 6.5, NO_OWNER, false]);
    expect(d.y).toBeGreaterThan(-5);
    expect(b.rider).toBeUndefined();
    expect(spillSaved({ ...belt(0, 0, 0, 1) }, drops)).toBe(false);
    expect(spillSaved({ ...belt(0, 0, 0, 1), rider: { item: { kind: 'tool' }, progress: 0 } }, drops)).toBe(false);
    expect(drops.items).toHaveLength(1);
  });
});

describe('BeltNet riders', () => {
  it('carries a rider along a 5 m run in 4 s and keeps it waiting at the end', () => {
    const { drops, net } = world();
    net.load(row(5), drops);
    const d = put(drops);
    expect(net.accept(d, 0, 7)).toBe(true);
    expect(drops.owner(d.id)).toBe(BELT_OWNER);
    frames(net, drops, 4 * 60 - 3);
    expect(net.endRider(4)).toBeNull();
    frames(net, drops, 5);
    expect(net.endRider(4)).toBe(d);
    frames(net, drops, 240);
    expect(net.endRider(4)).toBe(d);
    expect([d.x, d.z]).toEqual([4.5, 0.5]);
    expect(d.y).toBeCloseTo(T.belts.height + T.blockDig.dropSize / 2, 9);
  });

  it('queues a second rider a metre behind the first', () => {
    const { drops, net } = world();
    net.load(row(5), drops);
    const a = put(drops), b = put(drops);
    net.accept(a, 0, 7);
    frames(net, drops, 61);
    expect(net.accept(b, 0, 7)).toBe(true);
    frames(net, drops, 60 * 6);
    expect(net.endRider(4)).toBe(a);
    expect(b.x).toBeCloseTo(3.5, 6);
    expect(net.endRider(3)).toBeNull();
  });

  it('moves the queue on after the end rider is released', () => {
    const { drops, net } = world();
    net.load(row(3), drops);
    const a = put(drops), b = put(drops);
    net.accept(a, 0, 7);
    frames(net, drops, 61);
    net.accept(b, 0, 7);
    frames(net, drops, 60 * 5);
    expect(net.endRider(2)).toBe(a);
    expect(b.x).toBeCloseTo(1.5, 6);
    expect(net.release(a, 9)).toBe(true);
    expect([drops.owner(a.id), a.held, net.endRider(2)]).toEqual([9, true, null]);
    frames(net, drops, 60 * 2);
    expect(net.endRider(2)).toBe(b);
  });

  it('refuses an occupied start, a metre that is not a start and a drop that is not held', () => {
    const { drops, net } = world();
    net.load(row(3), drops);
    const a = put(drops), b = put(drops), c = put(drops);
    expect(net.accept(a, 0, 7)).toBe(true);
    expect(net.accept(b, 0, 7)).toBe(false);
    expect(net.accept(b, 1, 7)).toBe(false);
    expect(drops.owner(b.id)).toBe(7);
    c.held = false;
    expect(net.accept(c, 2, 7)).toBe(false);
    drops.letGo(c, 7);
    expect(net.accept(c, 0, 7)).toBe(false);
  });

  it('refuses releasing a rider that is not waiting on an end', () => {
    const { drops, net } = world();
    net.load(row(3), drops);
    const a = put(drops);
    net.accept(a, 0, 7);
    expect(net.release(a, 9)).toBe(false);
    expect(drops.owner(a.id)).toBe(BELT_OWNER);
  });

  it('rides a step up on the lower metre\'s slope and a step down on the lower metre\'s, never through the block under them', () => {
    const half = T.blockDig.dropSize / 2, H = T.belts.height;
    // Up: A at y 0, B and C at y 1 on blocks (cells (1, 0, 0) and (2, 0, 0) are solid). Down: A at y 1 on a block, B and C at y 0.
    const cases = [
      { belts: [belt(0, 0, 0, 1), belt(1, 1, 0, 1), belt(2, 1, 0, 1)], solid: [[1, 0, 0], [2, 0, 0]], at: [0.5 + H, 1 + H, 1 + H, 1 + H, 1 + H] },
      { belts: [belt(0, 1, 0, 1), belt(1, 0, 0, 1), belt(2, 0, 0, 1)], solid: [[0, 0, 0]], at: [1 + H, 1 + H, 0.5 + H, H, H] },
    ];
    for (const c of cases) {
      const { drops, net } = world();
      net.load(c.belts, drops);
      const a = put(drops);
      net.accept(a, 0, 7);
      const ys: number[] = [a.y - half];
      for (let k = 1; k <= 120; k++) {
        net.step(FRAME, drops);
        const y = a.y - half;
        // The path's point is never inside a solid cell.
        for (const [sx, sy, sz] of c.solid) {
          const inside = a.x > sx + 1e-6 && a.x < sx + 1 - 1e-6 && y > sy + 1e-6 && y < sy + 1 - 1e-6 && a.z > sz && a.z < sz + 1;
          expect(inside, `(${a.x}, ${y}) in (${sx}, ${sy})`).toBe(false);
        }
        if (k % 30 === 0) ys.push(y);
      }
      // At progress 0, 0.5 and 1 on the first metre, then 0.5 and 1 on the second.
      ys.forEach((y, i) => expect(y).toBeCloseTo(c.at[i], 6));
    }
  });

  it('rides the top over floors and steps, never below the floor of the metre it is over plus half a drop', () => {
    const half = T.blockDig.dropSize / 2, H = T.belts.height;
    // Along +x: floors 0.3 and 0.6, up a block onto floor 0, on 0.5, down a block onto 0.4, an end on 0.
    const belts = [belt(0, 0, 0, 1, 0.3), belt(1, 0, 0, 1, 0.6), belt(2, 1, 0, 1), belt(3, 1, 0, 1, 0.5), belt(4, 0, 0, 1, 0.4), belt(5, 0, 0, 1)];
    const { drops, net } = world();
    net.load(belts, drops);
    expect([0, 1, 2, 3, 4].map((i) => net.next(i))).toEqual([1, 2, 3, 4, 5]);
    const a = put(drops);
    net.accept(a, 0, 7);
    const out = { x: 0, y: 0, z: 0 };
    expect(a.y - half).toBeCloseTo(net.top(0, out).y, 9);
    for (let k = 1; k <= 60 * 6; k++) {
      net.step(FRAME, drops);
      const over = belts.find((b) => b.x === Math.min(5, Math.floor(a.x)))!;
      expect(a.y - half, `at x ${a.x}`).toBeGreaterThanOrEqual(over.y + over.floor + H - 1e-9);
      // On a metre's middle it is on that metre's top middle.
      const i = belts.indexOf(over);
      if (Math.abs(a.x - (over.x + 0.5)) < 1e-6) expect(a.y - half).toBeCloseTo(net.top(i, out).y, 9);
    }
    // The ramp up is on metre 1 (0.6 to 1), the ramp down on metre 4 (1.5 to 0.4).
    [net.surface(1, 0), net.surface(1, 1), net.surface(4, 0), net.surface(4, 1)].forEach((v, k) => expect(v - H).toBeCloseTo([0.6, 1, 1.5, 0.4][k], 9));
    expect(net.endRider(5)).toBe(a);
  });

  it('turns onto a ramp from its side without a jump in height', () => {
    // A along +x feeds B from its side; B turns to +z and steps up to C, so B is a ramp from 0 to 1.
    const { drops, net } = world();
    net.load([belt(0, 0, 0, 1), belt(1, 0, 0, 0), belt(1, 1, 1, 0)], drops);
    expect([net.next(0), net.next(1), net.isRamp(1)]).toEqual([1, 2, true]);
    const a = put(drops);
    net.accept(a, 0, 7);
    let last = a.y, most = 0;
    for (let k = 0; k < 60 * 3; k++) {
      net.step(FRAME, drops);
      most = Math.max(most, Math.abs(a.y - last));
      last = a.y;
    }
    expect(net.endRider(2)).toBe(a);
    expect(most).toBeLessThan(0.05);
  });

  it('lets a loop circulate without an end', () => {
    const { drops, net } = world();
    net.load([belt(0, 0, 0, 1), belt(1, 0, 0, 0), belt(1, 0, 1, 3), belt(0, 0, 1, 2)], drops);
    expect(net.accept(put(drops), 0, 7)).toBe(false);
  });

  it('saves riders and makes them again at their progress', () => {
    const { drops, net } = world();
    const belts = row(5);
    net.load(belts, drops);
    const a = drops.putHeld('ore', GRANITE, 3, 0.4, { x: 0, y: 0, z: 0 }, 7), b = put(drops);
    net.accept(a, 0, 7);
    frames(net, drops, 90);
    net.accept(b, 0, 7);
    frames(net, drops, 15);
    const saved = JSON.parse(JSON.stringify(net.riders()));
    expect(saved).toHaveLength(2);
    for (const r of saved) belts.find((t) => t.id === r.id)!.rider = { item: r.item, progress: r.progress };
    const again = world();
    again.net.load(belts, again.drops);
    expect(again.drops.items).toHaveLength(2);
    expect(again.drops.items.every((d) => d.held && again.drops.owner(d.id) === BELT_OWNER)).toBe(true);
    const ra = again.drops.items.find((d) => d.kind === 'ore')!, rb = again.drops.items.find((d) => d.kind === 'block')!;
    expect(ra).toMatchObject({ kind: 'ore', slot: 3, tonnes: 0.4 });
    expect(rb).toMatchObject({ kind: 'block', material: GRANITE });
    expect(ra.x).toBeCloseTo(a.x, 9);
    expect(rb.x).toBeCloseTo(b.x, 9);
    // Both go on together as before.
    frames(again.net, again.drops, 60 * 4);
    expect(again.net.endRider(4)).toBe(ra);
  });

  it('spills a rider as an unclaimed drop when its metre is taken back', () => {
    const { drops, net } = world();
    net.load(row(3), drops);
    const a = put(drops);
    net.accept(a, 0, 7);
    frames(net, drops, 20);
    net.drop(0, drops);
    expect([a.held, drops.owner(a.id)]).toEqual([false, NO_OWNER]);
    expect(drops.items).toContain(a);
    expect(net.endRider(2)).toBeNull();
    net.drop(1, drops);
    expect(drops.items).toHaveLength(1);
    for (let k = 0; k < 240; k++) drops.step(FRAME, { x: 500, y: 500, z: 500 });
    expect(a.resting).toBe(true);
  });

  it('keeps its riders on their metres when the run is rebuilt', () => {
    const { drops, net } = world();
    const belts = row(4);
    net.load(belts, drops);
    const a = put(drops);
    net.accept(a, 0, 7);
    frames(net, drops, 60);
    net.rebuild([belt(9, 0, 9, 0), ...belts]);
    frames(net, drops, 60 * 3);
    expect(net.endRider(4)).toBe(a);
  });

  it('takes a drop only from the arm handing it out: never one already riding, nor one another arm holds', () => {
    const { drops, net } = world();
    net.load([...row(3), ...row(3, 0, 0, 5)], drops);
    const a = put(drops), b = put(drops, undefined, 8);
    expect(net.accept(a, 0, 7)).toBe(true);
    // Riding already: not taken onto another start, by the belt's owner or anyone.
    expect(net.accept(a, 3, BELT_OWNER)).toBe(false);
    expect(net.accept(a, 3, 7)).toBe(false);
    // Held by arm 8: arm 7 cannot put it on.
    expect(net.accept(b, 3, 7)).toBe(false);
    expect(drops.owner(b.id)).toBe(8);
    expect(net.accept(b, 3, NO_OWNER)).toBe(false);
    expect(net.accept(b, 3, 8)).toBe(true);
  });

  it('spills a rider whose metre is gone when the run is rebuilt', () => {
    const { drops, net } = world();
    const belts = row(4);
    net.load(belts, drops);
    const a = put(drops);
    net.accept(a, 0, 7);
    frames(net, drops, 30);
    net.rebuild(belts.slice(1));
    expect([a.held, drops.owner(a.id)]).toEqual([false, NO_OWNER]);
    frames(net, drops, 60 * 4);
    expect(net.endRider(2)).toBeNull();
  });
});

describe('riders remember their order (capsule ordering, 7)', () => {
  /** A net whose tag events are written down. */
  const told = () => {
    const w = world(), log: string[] = [];
    w.net.tags = { on: (o) => log.push(`on ${o}`), off: (o, k) => log.push(`off ${o} ${k}`), lost: (o) => log.push(`lost ${o}`) };
    return { ...w, log };
  };

  it('carries a tag with its rider to the end, tells it put on and taken off, and none for an untagged rider', () => {
    const { drops, net, log } = told();
    net.load(row(3), drops);
    const a = put(drops), b = put(drops);
    expect(net.accept(a, 0, 7, 12)).toBe(true);
    expect(net.orderAt(0)).toBe(12);
    frames(net, drops, 60 * 3);
    expect([net.orderAt(0), net.orderAt(2), net.endRider(2)]).toEqual([-1, 12, a]);
    expect(net.accept(b, 0, 7)).toBe(true);
    expect(net.orderAt(0)).toBe(-1);
    expect(net.release(a, 9)).toBe(true);
    expect(net.orderAt(2)).toBe(-1);
    frames(net, drops, 60 * 3);
    expect(net.release(b, 9)).toBe(true);
    expect(log).toEqual(['on 12', 'off 12 9']);
  });

  it('tells a tagged rider lost when its metre is taken back, or gone when the run is rebuilt', () => {
    const { drops, net, log } = told();
    const belts = row(4);
    net.load(belts, drops);
    net.accept(put(drops), 0, 7, 3);
    frames(net, drops, 30);
    net.drop(0, drops);
    net.accept(put(drops), 0, 7, 4);
    frames(net, drops, 30);
    net.rebuild(belts.slice(1));
    expect(log).toEqual(['on 3', 'lost 3', 'on 4', 'lost 4']);
  });

  it('keeps a tag with its rider through a rebuild, a save and a load', () => {
    const { drops, net } = told();
    const belts = row(5);
    net.load(belts, drops);
    net.accept(put(drops), 0, 7, 5);
    frames(net, drops, 70);
    net.accept(put(drops), 0, 7);
    net.rebuild([belt(9, 0, 9, 0), ...belts]);
    expect([net.orderAt(2), net.orderAt(1)]).toEqual([5, -1]);
    const saved = JSON.parse(JSON.stringify(net.riders()));
    expect(saved.map((r: { order?: number }) => r.order)).toEqual([undefined, 5]);
    for (const r of saved) belts.find((t) => t.id === r.id)!.rider = { item: r.item, progress: r.progress, ...(r.order !== undefined ? { order: r.order } : {}) };
    const again = told();
    again.net.load(belts, again.drops);
    expect([0, 1, 2, 3, 4].map((i) => again.net.orderAt(i))).toEqual([-1, 5, -1, -1, -1]);
    expect(again.log).toEqual([]);
  });

  it("tells a saved tagged rider spilled before the belts are loaded lost", () => {
    const { drops } = world(), lost: number[] = [];
    const b: Belt = { ...belt(4, -5, 6, 1), rider: { item: { kind: 'block', material: GRANITE }, progress: 0.5, order: 8 } };
    expect(spillSaved(b, drops, (o) => lost.push(o))).toBe(true);
    const c: Belt = { ...belt(5, -5, 6, 1), rider: { item: { kind: 'block', material: GRANITE }, progress: 0.5 } };
    expect(spillSaved(c, drops, (o) => lost.push(o))).toBe(true);
    expect(lost).toEqual([8]);
  });
});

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

  it('carries on a ramp metre along its whole surface, low end to high end', () => {
    const net = new BeltNet();
    net.rebuild([belt(0, 0, 0, 1), belt(1, 1, 0, 1), belt(2, 1, 0, 1)]);
    for (const u of [0.05, 0.5, 0.95]) expect(net.carryAt(u, net.surface(0, u), 0.5, v)).toBe(true);
  });

  it('carries feet on the flat collision slab of a ramp metre over partial ground', () => {
    const net = new BeltNet();
    net.rebuild([belt(0, 0, 0, 1, 0.47), belt(1, 1, 0, 1), belt(2, 1, 0, 1)]);
    expect(net.carryAt(0.5, 0.47 + H, 0.5, v)).toBe(true);
  });
});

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

  it('boards a block dropped 60% up a ramp metre, lying on the cell floor under the slab (final review)', () => {
    const { drops, net } = ground();
    net.rebuild([belt(0, 0, 0, 1), belt(1, 1, 0, 1), belt(2, 1, 0, 1)]);
    expect(net.isRamp(0)).toBe(true);
    net.step(FRAME, drops);
    const d = drop(drops, 0.6, 0.5);
    expect(d.y - T.blockDig.dropSize / 2).toBeLessThan(0.05);
    net.boardResting(drops);
    expect(net.riderAt(0)).toBe(d);
    expect(drops.owner(d.id)).toBe(BELT_OWNER);
  });

  it('boards nothing lying a cell under a metre, nor far over its top', () => {
    const { drops, net } = ground();
    net.rebuild(row(2, 0, 1));
    net.step(FRAME, drops);
    const d = drop(drops, 0.5, 0.5);
    net.boardResting(drops);
    expect(drops.owner(d.id)).toBe(NO_OWNER);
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

describe('F puts a drop onto a nearby belt (F to belt)', () => {
  const ground = () => {
    const drops = new Drops((_x, y) => (y < 0 ? 1 : -1), 1.6), net = new BeltNet();
    drops.setLife(Infinity);
    return { drops, net };
  };
  const lying = (drops: Drops, x: number, z: number) => {
    drops.put([{ kind: 'block', material: GRANITE, slot: 0, tonnes: 0 }], [{ x, y: 0.6, z }]);
    for (let k = 0; k < 120; k++) drops.step(FRAME, { x: 500, y: 500, z: 500 });
    return drops.items[drops.items.length - 1];
  };
  const R = T.belts.fReach;

  it('finds the flat metre nearest a point within reach, and none past it', () => {
    const { drops, net } = ground();
    net.load(row(6), drops);
    expect(net.freeNear(3.4, 0, 2, R)).toBe(3);
    expect(net.freeNear(0.2, 0, 1, R)).toBe(0);
    expect(net.freeNear(3.5, 0, 0.5 + R + 0.5, R)).toBe(-1);
  });

  it('takes the next free metre upstream when the nearest is taken, and none when the run is full', () => {
    const { drops, net } = ground();
    net.load(row(3), drops);
    net.accept(put(drops), 0, 7);
    frames(net, drops, 150);
    // The first rider waits on the end: the nearest metre (2) is taken, so 1.
    expect(net.taken(2)).toBe(true);
    expect(net.freeNear(2.5, 0, 1.5, R)).toBe(1);
    net.accept(put(drops), 0, 7);
    frames(net, drops, 60);
    expect(net.freeNear(2.5, 0, 1.5, R)).toBe(0);
    net.accept(put(drops), 0, 7);
    expect(net.freeNear(2.5, 0, 1.5, R)).toBe(-1);
  });

  const loose = (drops: Drops, x = 0, z = 3) => {
    drops.put([{ kind: 'block', material: GRANITE, slot: 0, tonnes: 0 }], [{ x, y: 0.6, z }]);
    return drops.items[drops.items.length - 1];
  };

  it('takes the free metre nearest you either way along the run when the nearest is taken (ties: upstream)', () => {
    const { drops, net } = ground();
    net.load(row(5), drops);
    // A hopping rider holds metre 2 still.
    expect(net.hop(loose(drops), 2, drops)).toBe(true);
    expect(net.freeNear(2.9, 0, 1.5, R)).toBe(3);
    expect(net.freeNear(2.1, 0, 1.5, R)).toBe(1);
    expect(net.freeNear(2.5, 0, 1.5, R)).toBe(1);
  });

  it('goes no farther along the run than fWithin from you: past it, none', () => {
    const { drops, net } = ground();
    net.load(row(10), drops);
    for (let i = 3; i < 10; i++) expect(net.hop(loose(drops, i), i, drops)).toBe(true);
    // Metres 0 to 2 are free but more than fWithin away.
    expect(net.freeNear(9.5, 0, 1.5, R)).toBe(-1);
    expect(net.freeNear(6.5, 0, 1.5, R)).toBe(2);
  });

  it('skips a free metre a rider behind is about to enter, so the hopper never lands on it', () => {
    const { drops, net } = ground();
    net.load(row(3), drops);
    net.accept(put(drops), 0, 7);
    frames(net, drops, 15);
    // 0.25 m along metre 0: metre 1 is free to take.
    expect(net.freeNear(1.5, 0, 1.5, R)).toBe(1);
    frames(net, drops, 39);
    // 0.9 m along: a block put on metre 1 would sit inside it.
    expect(net.freeNear(1.5, 0, 1.5, R)).toBe(2);
  });

  it('never picks an upright metre: the nearest flat one within reach instead', () => {
    const { drops, net } = ground();
    net.load([{ ...belt(0, 0, 0, 1), up: true }, belt(2, 0, 0, 1), belt(3, 0, 0, 1)], drops);
    expect(net.freeNear(0.5, 0, 1, R)).toBe(1);
    expect(net.freeNear(0.5, 0, 1, 1.5)).toBe(-1);
  });

  it('puts a new block from the builder onto a free metre: it hops from the tray, held by the belt, and rides on', () => {
    const { drops, net } = ground();
    net.load(row(4), drops);
    const n0 = drops.items.length;
    const d = net.hopNew(GRANITE, { x: 1.5, y: 1, z: 3 }, 1, drops);
    expect(d).not.toBeNull();
    expect(drops.items.length).toBe(n0 + 1);
    expect(drops.owner(d!.id)).toBe(BELT_OWNER);
    expect(net.taken(1)).toBe(true);
    expect(net.hopping(1)).toBe(true);
    // The metre is taken now: a second block goes to the next free one, and none onto a taken one.
    expect(net.hopNew(GRANITE, { x: 1.5, y: 1, z: 3 }, 1, drops)).toBeNull();
    expect(net.freeNear(1.5, 0, 2.5, R)).not.toBe(1);
    frames(net, drops, Math.round(T.belts.hopTime / FRAME) + 1);
    expect(net.hopping(1)).toBe(false);
    expect(d!.z).toBeCloseTo(0.5, 1);
  });

  it('hops a lying drop over in an arc in hopTime, then it rides on from that metre', () => {
    const { drops, net } = ground();
    net.load(row(4), drops);
    const d = lying(drops, 1.5, 2.5);
    const i = net.freeNear(1.5, 0, 2.5, R);
    expect(i).toBe(1);
    const y0 = d.y;
    expect(net.hop(d, i, drops)).toBe(true);
    expect(d.held).toBe(true);
    expect(drops.owner(d.id)).toBe(BELT_OWNER);
    expect(net.taken(1)).toBe(true);
    expect(net.hopping(1)).toBe(true);
    // Half way, it is over the straight line between where it lay and the belt's top.
    const n = Math.round(T.belts.hopTime / FRAME);
    frames(net, drops, Math.round(n / 2));
    const top = net.surface(1, 0.5) + T.blockDig.dropSize / 2;
    expect(d.z).toBeGreaterThan(0.5);
    expect(d.z).toBeLessThan(2.5);
    expect(d.y).toBeGreaterThan((y0 + top) / 2 + 0.2);
    // An end's arm is not offered it while it hops.
    frames(net, drops, n - Math.round(n / 2));
    expect(net.hopping(1)).toBe(false);
    expect(d.x).toBeCloseTo(1.5, 6);
    expect(d.z).toBeCloseTo(0.5, 6);
    expect(d.y).toBeCloseTo(top, 6);
    frames(net, drops, 60 * 3);
    expect(net.endRider(3)).toBe(d);
  });

  it('does not move on, nor hand to an end, while it hops', () => {
    const { drops, net } = ground();
    net.load(row(1), drops);
    const d = lying(drops, 0.5, 2);
    expect(net.hop(d, 0, drops)).toBe(true);
    net.step(FRAME, drops);
    expect(net.endRider(0)).toBe(null);
    frames(net, drops, Math.ceil(T.belts.hopTime / FRAME) + 1);
    expect(net.endRider(0)).toBe(d);
  });

  it('refuses a taken metre, a claimed drop and an upright metre', () => {
    const { drops, net } = ground();
    net.load([...row(2), { ...belt(5, 0, 0, 1), up: true }], drops);
    net.accept(put(drops), 0, 7);
    const d = lying(drops, 0.5, 2);
    expect(net.hop(d, 0, drops)).toBe(false);
    expect(net.hop(d, 2, drops)).toBe(false);
    drops.claim(d, 9);
    expect(net.hop(d, 1, drops)).toBe(false);
    expect(d.held).toBeFalsy();
  });

  it('a save mid-hop keeps it once, as a rider at its metre', () => {
    const { drops, net } = ground();
    const belts = row(3);
    net.load(belts, drops);
    const d = lying(drops, 1.5, 2.5);
    net.hop(d, 1, drops);
    frames(net, drops, 10);
    // Not among the lying drops a save keeps; among the riders, at the start of its metre.
    expect(drops.saved()).toHaveLength(0);
    const saved = JSON.parse(JSON.stringify(net.riders()));
    expect(saved).toEqual([{ id: belts[1].id, item: { kind: 'block', material: GRANITE }, progress: 0 }]);
    for (const r of saved) belts.find((t) => t.id === r.id)!.rider = { item: r.item, progress: r.progress };
    const again = ground();
    again.net.load(belts, again.drops);
    expect(again.drops.items).toHaveLength(1);
    expect(again.net.riderAt(1)).toBe(again.drops.items[0]);
    expect(again.net.hopping(1)).toBe(false);
  });

  it('the belts laid again mid-hop: it lands at once as a rider of its metre', () => {
    const { drops, net } = ground();
    const belts = row(3);
    net.load(belts, drops);
    const d = lying(drops, 1.5, 2.5);
    net.hop(d, 1, drops);
    frames(net, drops, 5);
    net.rebuild(belts);
    expect(net.hopping(1)).toBe(false);
    expect(net.riderAt(1)).toBe(d);
    expect(d.z).toBeCloseTo(0.5, 6);
  });
});
