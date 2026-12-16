import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { GRANITE } from '../../src/geology/materials';
import { BELT_OWNER, BeltNet } from '../../src/game/belts';
import type { Belt, Dir } from '../../src/game/base';
import { NO_OWNER, Drops } from '../../src/voxel/drops';
import type { Vec3 } from '../../src/voxel/solidity';

let nextId = 1;
const belt = (x: number, y: number, z: number, dir: Dir): Belt => ({ id: nextId++, x, y, z, dir, fromKit: true });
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

  it('positions riders on the path, rising on a ramp', () => {
    const { drops, net } = world();
    net.load([belt(0, 0, 0, 1), belt(1, 1, 0, 1)], drops);
    const a = put(drops), half = T.blockDig.dropSize / 2;
    net.accept(a, 0, 7);
    frames(net, drops, 30);
    expect(a.x).toBeCloseTo(1, 6);
    expect(a.y).toBeCloseTo(T.belts.height + 0.5 + half, 6);
    frames(net, drops, 40);
    expect([a.x, a.y]).toEqual([1.5, 1 + T.belts.height + half]);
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
