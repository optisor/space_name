import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Cargo } from '../../src/game/cargo';
import { Crew, aimedBody } from '../../src/game/crew';
import { Equipment, move, packIdsIn } from '../../src/game/equipment';
import { GRANITE } from '../../src/geology/materials';

const ids = () => {
  let n = 0;
  return () => ++n;
};

describe('crew', () => {
  it('starts each crew member with a kit of their own, and the last death ends the run', () => {
    const c = Crew.start(ids());
    expect(c.left).toBe(T.onFoot.crew);
    const first = c.current()!;
    const second = c.kits[1];
    expect(first.slots.right).toEqual({ id: 'laser1', pack: 1 });
    expect(c.kits[1].slots.right).toEqual({ id: 'laser1', pack: 3 });
    expect(c.die({ x: 1, y: 2, z: 3 })).toBe('next');
    expect(c.bodies[0]).toMatchObject({ x: 1, y: 2, z: 3, onMule: false });
    expect(c.bodies[0].kit).toBe(first);
    expect(c.current()).toBe(second);
    expect(c.die({ x: 4, y: 5, z: 6 })).toBe('over');
    expect(c.left).toBe(0);
    expect(c.current()).toBeNull();
  });

  it('keeps a radiation dose for each, which goes with its owner and is saved; a bad one is none', () => {
    const c = Crew.start(ids()), n = c.left;
    expect(c.toJSON().doses).toBeUndefined();
    c.doses[0].step(60, 1);
    c.doses[1].step(30, 1);
    const own = c.doses[1].share, back = Crew.fromJSON(JSON.parse(JSON.stringify(c.toJSON())));
    expect(back.doses.map((d) => d.share)).toEqual(c.doses.map((d) => d.share));
    expect(Crew.fromJSON({ ...JSON.parse(JSON.stringify(c.toJSON())), doses: ['x'] }).doses).toHaveLength(n);
    c.die({ x: 0, y: 0, z: 0 });
    expect(c.doses).toHaveLength(n - 1);
    expect(c.doses[0].share).toBe(own);
  });

  it('finds the nearest body within reach', () => {
    const c = new Crew([Equipment.dressed(), Equipment.dressed(), Equipment.dressed()]);
    c.die({ x: 0, y: 0, z: 0 });
    c.die({ x: 10, y: 0, z: 0 });
    expect(c.nearBody({ x: 9, y: 0.5, z: 0 }, 2)).toBe(1);
    expect(c.nearBody({ x: 5, y: 0, z: 0 }, 2)).toBe(-1);
  });

  it('round-trips through JSON', () => {
    const c = Crew.start(ids());
    c.current()!.backpack()!.add({ kind: 'block', material: GRANITE }, 2700);
    c.die({ x: 1, y: 2, z: 3 });
    c.bodies[0].onMule = true;
    const b = Crew.fromJSON(JSON.parse(JSON.stringify(c.toJSON())));
    expect(b.left).toBe(1);
    expect(b.bodies[0]).toMatchObject({ x: 1, y: 2, z: 3, onMule: true });
    expect(b.bodies[0].kit.backpack()!.kg()).toBe(2700);
    expect(JSON.stringify(b.toJSON())).toBe(JSON.stringify(c.toJSON()));
    expect(() => Crew.fromJSON({ kits: 'x', bodies: [] })).toThrow('Crew is corrupt');
    expect(() => Crew.fromJSON({ kits: [], bodies: [{ x: 0, y: 0, z: 0, kit: {}, onMule: false }] })).toThrow('Crew is corrupt');
  });

  it('aims at the body nearest along the line of sight, not one behind or off it', () => {
    const c = new Crew([Equipment.dressed(), Equipment.dressed(), Equipment.dressed()]);
    c.die({ x: 0, y: 1, z: -5 });
    c.die({ x: 0, y: 1, z: -3 });
    const eye = { x: 0, y: 1.6, z: 0 }, dir = { x: 0, y: -0.12, z: -1 };
    const n = Math.hypot(dir.y, dir.z);
    const d = { x: 0, y: dir.y / n, z: dir.z / n };
    expect(aimedBody(c.bodies, eye, d, 7, 0.8)).toBe(1);
    expect(aimedBody(c.bodies, eye, { x: 1, y: 0, z: 0 }, 7, 0.8)).toBe(-1);
    expect(aimedBody(c.bodies, eye, d, 2, 0.8)).toBe(-1);
    c.bodies[1].onMule = true;
    expect(aimedBody(c.bodies, eye, d, 7, 0.8)).toBe(0);
  });

  it('weighs a body with its kit, loads it onto the mule and finds it there', () => {
    const c = Crew.start(ids());
    c.die({ x: 0, y: 0, z: 0 });
    const kit = c.bodies[0].kit;
    expect(c.bodyKg(0)).toBeCloseTo(T.equip.bodyKg + kit.kitKg(), 9);
    expect(c.muleKg()).toBe(0);
    c.loadOnMule(0);
    expect(c.muleKg()).toBeCloseTo(c.bodyKg(0), 9);
    expect(c.nearBody({ x: 0, y: 0, z: 0 }, 2)).toBe(-1);
    expect(c.nearBody({ x: 50, y: 0, z: 0 }, 2, { x: 51, y: 0, z: 0 })).toBe(0);
  });

  it('brings bodies on the mule aboard: kit into the locker, blocks into the hold, the body laid to rest', () => {
    const c = Crew.start(ids());
    c.current()!.backpack()!.add({ kind: 'block', material: GRANITE }, 2700);
    c.die({ x: 0, y: 0, z: 0 });
    c.die({ x: 9, y: 0, z: 0 });
    c.loadOnMule(0);
    const locker = new Cargo(Infinity), hold = new Cargo(T.gear.holdKg);
    expect(c.bringAboard(locker, hold)).toEqual({ brought: 1, toLocker: 0 });
    expect(c.bodies).toHaveLength(1);
    expect(c.bodies[0].x).toBe(9);
    expect(hold.kg()).toBe(2700);
    const has = (id: string) => locker.stacks.some((s) => s.item.kind === 'item' && s.item.id === id);
    for (const id of ['suit1', 'helmet1', 'breath1', 'jet1', 'backpack1', 'boots1', 'laser1', 'charge', 'pack']) expect(has(id)).toBe(true);
    expect(packIdsIn(locker).sort()).toEqual([1, 2]);
    expect(c.bringAboard(locker, hold)).toEqual({ brought: 0, toLocker: 0 });
  });

  it('says how many blocks and lumps went into the locker when the hold had no room', () => {
    const c = Crew.start(ids());
    c.current()!.backpack()!.add({ kind: 'block', material: GRANITE }, 2700);
    c.current()!.backpack()!.add({ kind: 'block', material: GRANITE }, 2700);
    c.die({ x: 0, y: 0, z: 0 });
    c.loadOnMule(0);
    const locker = new Cargo(Infinity), hold = new Cargo(3000);
    expect(c.bringAboard(locker, hold)).toEqual({ brought: 1, toLocker: 1 });
    expect(hold.kg()).toBe(2700);
    expect(locker.count(GRANITE)).toBe(1);
  });

  it('weighs the mule afresh after a body in its bed is stripped, and keeps a move into it to the mule limit', () => {
    const c = Crew.start(ids());
    c.die({ x: 0, y: 0, z: 0 });
    c.loadOnMule(0);
    const me = c.current()!, body = c.bodies[0].kit;
    const bed = new Cargo(T.gear.muleKg);
    bed.add({ kind: 'block', material: GRANITE }, 2000);
    bed.extraKg = c.muleKg();
    const before = c.muleLoadKg(bed);
    const at = (kit: Equipment, slot: 'right' | 'left') => ({ kind: 'slot' as const, kit, slot });
    const load = { kg: () => c.muleLoadKg(bed), limitKg: bed.limitKg, full: (kg: number) => `Mule full (${Math.round(kg)} kg)` };
    // Taking the body's laser: the mule is lighter (the bed's stale extraKg still reads the old load).
    expect(move(at(body, 'right'), at(me, 'left'), { me, aboard: false, suitLimitKg: 1000, load }).ok).toBe(true);
    expect(c.muleLoadKg(bed)).toBeLessThan(before);
    expect(bed.kg()).toBeCloseTo(before, 9);
    bed.extraKg = c.muleKg(); // as the session does after every move
    // A mule filled to its limit refuses the laser back onto the body, and nothing changes.
    expect(bed.add({ kind: 'block', material: GRANITE }, bed.limitKg - c.muleLoadKg(bed))).toBe(true);
    const full = c.muleLoadKg(bed);
    const r = move(at(me, 'left'), at(body, 'right'), { me, aboard: false, suitLimitKg: 1000, load });
    expect(r.ok).toBe(false);
    expect(r.ok ? '' : r.why).toMatch(/^Mule full/);
    expect(me.slots.left?.id).toBe('laser1');
    expect(body.slots.right).toBeNull();
    expect(c.muleLoadKg(bed)).toBeCloseTo(full, 9);
  });
});
