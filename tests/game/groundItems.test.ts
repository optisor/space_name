import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Cargo } from '../../src/game/cargo';
import { Equipment, startLocker, type Item } from '../../src/game/equipment';
import { GroundItems, groundItemAt, loadPickups, itemSpot, pileSpots, stowItem, stowText, takeOff } from '../../src/game/groundItems';
import { BeltNet } from '../../src/game/belts';
import { BRICK } from '../../src/geology/materials';

const ids = () => {
  let n = 0;
  return () => ++n;
};
/** Flat ground: solid below y = 10, a wall at x 15–16 and a hole at x 20–21 when asked. */
function world() {
  const w = { open: false, wall: false };
  const solidity = (x: number, y: number, _z: number) => (w.wall && x >= 15 && x < 16 ? 1 : w.open && x >= 20 && x < 21 ? -1 : y < 10 ? 1 : -1);
  return { w, solidity };
}
const run = (g: GroundItems, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) g.step(1 / 60);
};
const laser: Item = { id: 'laser2', pack: null };

describe('item drops', () => {
  it('keeps at most maxDrops items lying, the oldest going first', () => {
    const { solidity } = world(), g = new GroundItems(solidity, 1.6), max = T.blockDig.maxDrops;
    for (let n = 0; n < max + 3; n++) g.put({ id: 'charge', count: 1 }, { x: n, y: 12, z: 0 });
    expect(g.items).toHaveLength(max);
    expect(g.items[0].x).toBe(3);
    expect(g.items[max - 1].x).toBe(max + 2);
  });

  it('fall and rest with their lowest point on the ground, and fall again when it goes', () => {
    const { w, solidity } = world(), g = new GroundItems(solidity, 1.6);
    const it = g.put(laser, { x: 20.5, y: 12, z: 5 });
    expect(it.item).toEqual(laser);
    expect(it.item).not.toBe(laser);
    run(g, 5);
    expect(it.resting).toBe(true);
    expect(it.y).toBeGreaterThanOrEqual(10);
    expect(it.y).toBeLessThan(10.03);
    w.open = true;
    g.groundChanged();
    run(g, 1);
    expect(it.y).toBeLessThan(9.5);
  });

  it('are buried by dust in the open, up to the top and no further, and picked up as before', () => {
    const { solidity } = world(), g = new GroundItems(solidity, 1.6);
    const a = g.put(laser, { x: 1, y: 10.1, z: 0 }), b = g.put(laser, { x: 5, y: 10.1, z: 0 });
    run(g, 1);
    g.bury(0.7, (i) => i.x < 3);
    g.bury(0.7, (i) => i.x < 3);
    expect([a.buried, b.buried]).toEqual([1, 0]);
    expect(g.saved().map((s) => s.buried)).toEqual([1, undefined]);
    expect(g.take(a.id)).toEqual(laser);
  });

  it('come out of the dust when their ground goes or a belt carries them', () => {
    const { w, solidity } = world(), g = new GroundItems(solidity, 1.6);
    const a = g.put(laser, { x: 20.5, y: 10.1, z: 0 }), b = g.put(laser, { x: 5, y: 10.1, z: 0 });
    run(g, 1);
    g.bury(1, () => true);
    w.open = true;
    g.groundChanged();
    g.step(1 / 60);
    g.slide(1 / 60, (x, y, _z, out) => { out.x = 1; out.y = y; out.z = 0; return x < 10; });
    expect([a.buried, b.buried]).toEqual([0, 0]);
  });

  it('are aimed at in front within reach, not through the ground, and taken once', () => {
    const { w, solidity } = world(), g = new GroundItems(solidity, 1.6);
    const it = g.put({ id: 'charge', count: 30 }, { x: 20.5, y: 10, z: 5 });
    run(g, 1);
    const eye = { x: 10.5, y: 10 + T.gear.setDown.aimUp, z: 5 }, ahead = { x: 1, y: 0, z: 0 };
    expect(g.aimed(eye, ahead, 12)).toEqual({ item: it, dist: expect.closeTo(10, 6) });
    expect(g.aimed(eye, ahead, 7)).toBeNull();
    expect(g.aimed(eye, { x: -1, y: 0, z: 0 }, 12)).toBeNull();
    w.wall = true;
    expect(g.aimed(eye, ahead, 12)).toBeNull();
    expect(g.take(it.id)).toEqual({ id: 'charge', count: 30 });
    expect(g.items).toHaveLength(0);
    expect(g.take(it.id)).toBeNull();
  });

  it('are saved where they lie and come back waiting for their ground to load', () => {
    let known = false;
    const g = new GroundItems((_x, y) => (known ? (y < 10 ? 1 : -1) : NaN), 1.6);
    g.restore([{ item: laser, x: 3, y: 10.5, z: 0 }]);
    run(g, 1);
    expect(g.items[0].y).toBe(10.5);
    known = true;
    run(g, 2);
    expect(g.items[0].resting).toBe(true);
    expect(g.items[0].y).toBeLessThan(10.03);
    expect(g.saved()).toEqual([{ item: laser, x: 3, y: g.items[0].y, z: 0 }]);
    expect(g.put(laser, { x: 0, y: 11, z: 0 }).id).not.toBe(g.items[0].id);
  });
});

describe('setting down', () => {
  it('lays a pile on a square grid round the point', () => {
    const at = { x: 10, y: 5, z: 20 };
    expect(pileSpots(1, at, 0.6)).toEqual([at]);
    const four = pileSpots(4, at, 0.6);
    expect(four.map((p) => [p.x - 10, p.z - 20].map((v) => Math.round(v * 10) / 10))).toEqual([[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]);
    expect(pileSpots(3, at, 0.6).map((p) => p.y)).toEqual([5, 5, 5]);
    expect(pileSpots(10, at, 0.6)).toHaveLength(10);
  });

  it('lays the pile round what it must keep clear of, nearest the point first', () => {
    const at = { x: 10, y: 5, z: 20 }, wall = (x: number) => x < 10.5; // free only east of x = 10.5
    const free = (x: number, _z: number) => !wall(x);
    const spots = pileSpots(6, at, 0.6, free)!;
    expect(spots).toHaveLength(6);
    for (const p of spots) expect(free(p.x, p.z)).toBe(true);
    for (const p of spots) expect(p.y).toBe(5);
    // Each spot a whole number of gaps from the point, and none twice.
    for (const p of spots) for (const v of [(p.x - 10) / 0.6, (p.z - 20) / 0.6]) expect(Math.abs(v - Math.round(v))).toBeLessThan(1e-9);
    expect(new Set(spots.map((p) => `${p.x.toFixed(3)},${p.z.toFixed(3)}`)).size).toBe(6);
    expect(Math.max(...spots.map((p) => Math.hypot(p.x - 10, p.z - 20)))).toBeLessThan(2);
    // Nothing in the way: the same square grid as ever.
    expect(pileSpots(4, at, 0.6, () => true)).toEqual(pileSpots(4, at, 0.6));
    // No room anywhere near: null.
    expect(pileSpots(3, at, 0.6, () => false)).toBeNull();
  });

  it('makes one drop per block and one per lump at the stack’s average mass, changing nothing', () => {
    const c = new Cargo(40000);
    for (let i = 0; i < 3; i++) c.add({ kind: 'block', material: BRICK }, 1800);
    c.add({ kind: 'ore', slot: 4 }, 12);
    c.add({ kind: 'ore', slot: 4 }, 18);
    c.add({ kind: 'item', id: 'pack', pack: 2 }, 4);
    expect(loadPickups(c, 0, 2)).toEqual([0, 1].map(() => ({ kind: 'block', material: BRICK, slot: 0, tonnes: 0 })));
    expect(loadPickups(c, 1, 9)).toEqual([0, 1].map(() => ({ kind: 'ore', material: 0, slot: 4, tonnes: 0.015 })));
    expect(loadPickups(c, 2, 1)).toEqual([]);
    expect(loadPickups(c, 0, 0)).toEqual([]);
    expect(c.stacks.map((s) => s.count)).toEqual([3, 2, 1]);
  });

  it('sets down hand items whole, never worn kit, and outside nothing locked', () => {
    const kit = Equipment.start(ids());
    const right = groundItemAt({ kind: 'slot', kit, slot: 'right' }, false);
    expect(right).toEqual({ ok: true, item: kit.slots.right });
    expect(right.ok && right.item).not.toBe(kit.slots.right);
    expect(groundItemAt({ kind: 'slot', kit, slot: 'suit' }, false)).toEqual({ ok: false, why: 'That changes only aboard' });
    expect(groundItemAt({ kind: 'slot', kit, slot: 'suit' }, true)).toEqual({ ok: false, why: 'Only tools, packs and charges can be set down' });
    expect(groundItemAt({ kind: 'slot', kit, slot: 'backpack' }, false)).toEqual({ ok: false, why: 'Only tools, packs and charges can be set down' });
    expect(groundItemAt({ kind: 'slot', kit, slot: 'left' }, false)).toEqual({ ok: false, why: 'Nothing to set down' });
    const locker = startLocker(ids()), i = locker.stacks.findIndex((s) => s.item.kind === 'item' && s.item.id === 'charge');
    expect(groundItemAt({ kind: 'store', cargo: locker, stack: i, handsOnly: false }, true)).toEqual({ ok: true, item: { id: 'charge', count: T.equip.start.lockerCharges } });
    takeOff({ kind: 'store', cargo: locker, stack: i, handsOnly: false });
    expect(locker.stacks.some((s) => s.item.kind === 'item' && s.item.id === 'charge')).toBe(false);
    takeOff({ kind: 'slot', kit, slot: 'right' });
    expect(kit.slots.right).toBeNull();
  });
});

describe('picking up an item drop', () => {
  it('goes to a free hand, then the belt, then the backpack', () => {
    const kit = Equipment.start(ids()); // right: laser, belt 1: charges, belt 2: a pack
    expect(stowItem(kit, laser, 500)).toEqual({ ok: true, where: 'left' });
    expect(stowItem(kit, laser, 500)).toEqual({ ok: true, where: 'belt3' });
    expect(stowItem(kit, laser, 500)).toEqual({ ok: true, where: 'belt4' });
    expect(stowItem(kit, laser, 500)).toEqual({ ok: true, where: 'backpack' });
    expect(kit.backpack()!.stacks[0]).toMatchObject({ item: { kind: 'item', id: 'laser2', pack: null }, count: 1 });
    expect(kit.slots.left).toEqual(laser);
    expect(kit.slots.left).not.toBe(laser);
  });

  it('says why when nothing has room, changing nothing', () => {
    const kit = Equipment.start(ids()); // carries 29.5 kg
    expect(stowItem(kit, { id: 'charge', count: 30 }, 40)).toEqual({ ok: false, why: 'Suit at its limit (30 of 40 kg)' });
    expect(kit.slots.left).toBeNull();
    kit.slots.left = { id: 'laser1', pack: null };
    kit.slots.belt3 = { id: 'laser1', pack: null };
    kit.slots.belt4 = { id: 'laser1', pack: null };
    kit.backpack()!.add({ kind: 'ore', slot: 1 }, 58);
    expect(stowItem(kit, laser, 1000)).toEqual({ ok: false, why: 'Backpack full (58 of 60 kg)' });
    kit.slots.backpack = null;
    expect(stowItem(kit, laser, 1000)).toEqual({ ok: false, why: 'Hands and belt are full, and there is no backpack' });
  });
});

describe('item drops lie in a pile', () => {
  const at = { x: 5, y: 11, z: 5 }, gap = 0.6;
  const pos = (g: GroundItems) => g.items.map((i) => ({ x: i.x, z: i.z }));
  it('puts the first at the point and each next one clear of the ones already there', () => {
    const g = new GroundItems(() => -1, 1.6);
    const first = itemSpot(g.items, at, gap);
    expect(first).toEqual(at);
    g.put(laser, first);
    for (let k = 1; k < 6; k++) {
      const s = itemSpot(g.items, at, gap);
      for (const p of pos(g)) expect(Math.hypot(p.x - s.x, p.z - s.z)).toBeGreaterThan(gap * 0.45);
      g.put(laser, s);
    }
    expect(g.items).toHaveLength(6);
  });
  it('keeps an item clear of what it must, even the first one', () => {
    const g = new GroundItems(() => -1, 1.6), free = (x: number) => x > at.x + 1;
    const first = itemSpot(g.items, at, gap, free)!;
    expect(free(first.x)).toBe(true);
    g.put(laser, first);
    const second = itemSpot(g.items, at, gap, free)!;
    expect(free(second.x)).toBe(true);
    expect(Math.hypot(second.x - first.x, second.z - first.z)).toBeGreaterThan(gap * 0.45);
    expect(itemSpot(g.items, at, gap, () => false)).toBeNull();
  });

  it('ignores item drops lying far away', () => {
    const g = new GroundItems(() => -1, 1.6);
    g.put(laser, { x: 50, y: 11, z: 50 });
    expect(itemSpot(g.items, at, gap)).toEqual(at);
  });
});

describe('what picking an item up says', () => {
  it('names the item and where it went', () => {
    expect(stowText({ id: 'laser1', pack: null }, 'left')).toBe('Laser 1 into the left hand');
    expect(stowText({ id: 'laser1', pack: null }, 'right')).toBe('Laser 1 into the right hand');
    expect(stowText({ id: 'charge', count: 30 }, 'belt3')).toBe('Charges ×30 onto belt 3');
    expect(stowText({ id: 'pack', pack: 4 }, 'backpack')).toBe('Battery pack into the backpack');
  });
});

describe('belts under item drops', () => {
  it('slides along a belt and drops off its end (solid things)', () => {
    const g = new GroundItems((_x, y) => (y < 0 ? 1 : -1), 1.6), net = new BeltNet();
    net.rebuild([1, 2, 3].map((i) => ({ id: i, x: i - 1, y: 0, z: 0, dir: 1 as const, fromKit: true, floor: 0 })));
    const item = g.put(laser, { x: 0.5, y: 0.5, z: 0.5 });
    run(g, 1);
    const carry = (x: number, y: number, z: number, o: { x: number; y: number; z: number }) => net.carryItem(x, y, z, o);
    for (let t = 0; t < 5; t += 1 / 60) {
      g.slide(1 / 60, carry);
      g.step(1 / 60);
      // Carried, it lies on the belt's top, not sunk in its slab (final review).
      if (item.x > 0.6 && item.x < 2.9) expect(item.y).toBeCloseTo(T.belts.height, 6);
    }
    expect(item.x).toBeGreaterThanOrEqual(3);
    expect(item.x).toBeLessThan(3.1);
    expect(item.resting).toBe(true);
  });

  it("slides up a ramp metre on its surface to the belt's end (final review)", () => {
    // A ramp at x 0..1 up onto two flat metres a level up; ground at 0, and at 1 from x = 1 on.
    const g = new GroundItems((x, y) => (y < 0 || (x >= 1 && y < 1) ? 1 : -1), 1.6), net = new BeltNet();
    net.rebuild([
      { id: 1, x: 0, y: 0, z: 0, dir: 1 as const, fromKit: true, floor: 0 },
      { id: 2, x: 1, y: 1, z: 0, dir: 1 as const, fromKit: true, floor: 0 },
      { id: 3, x: 2, y: 1, z: 0, dir: 1 as const, fromKit: true, floor: 0 },
    ]);
    const item = g.put(laser, { x: 0.3, y: 0.5, z: 0.5 });
    run(g, 1);
    const carry = (x: number, y: number, z: number, o: { x: number; y: number; z: number }) => net.carryItem(x, y, z, o);
    for (let t = 0; t < 5; t += 1 / 60) {
      g.slide(1 / 60, carry);
      g.step(1 / 60);
      if (item.x > 0.4 && item.x < 0.95) expect(item.y).toBeCloseTo(net.surface(0, item.x), 6);
    }
    expect(item.x).toBeGreaterThanOrEqual(3);
    expect(item.x).toBeLessThan(3.1);
    expect(item.y).toBeCloseTo(1, 1);
    expect(item.resting).toBe(true);
  });
});
