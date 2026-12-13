import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Crew } from '../../src/game/crew';
import { Equipment } from '../../src/game/equipment';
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
});
