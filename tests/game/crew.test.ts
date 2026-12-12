import { describe, expect, it } from 'vitest';
import { Crew } from '../../src/game/crew';
import { Inventory } from '../../src/voxel/inventory';

const packWith = (n: number) => {
  const p = new Inventory(8, 50);
  for (let i = 0; i < n; i++) p.add({ kind: 'block', material: 3, slot: 0, tonnes: 0 });
  return p;
};

describe('crew', () => {
  it('starts with two, and the last death ends the run', () => {
    const c = new Crew(2);
    expect(c.left).toBe(2);
    expect(c.die({ x: 1, y: 2, z: 3 }, packWith(5))).toBe('next');
    expect(c.left).toBe(1);
    expect(c.bodies).toHaveLength(1);
    expect(c.die({ x: 4, y: 5, z: 6 }, packWith(1))).toBe('over');
    expect(c.left).toBe(0);
  });

  it('a body keeps its backpack until taken, as much as fits', () => {
    const c = new Crew(2);
    c.die({ x: 0, y: 0, z: 0 }, packWith(60));
    const mine = new Inventory(1, 50);
    expect(c.takeFrom(0, mine)).toEqual({ moved: 50, left: 10 });
    expect(c.bodies[0].pack.total()).toBe(10);
  });

  it('finds the nearest body within reach', () => {
    const c = new Crew(3);
    c.die({ x: 0, y: 0, z: 0 }, packWith(1));
    c.die({ x: 10, y: 0, z: 0 }, packWith(1));
    expect(c.nearBody({ x: 9, y: 0.5, z: 0 }, 2)).toBe(1);
    expect(c.nearBody({ x: 5, y: 0, z: 0 }, 2)).toBe(-1);
  });

  it('round-trips through JSON', () => {
    const c = new Crew(2);
    c.die({ x: 1, y: 2, z: 3 }, packWith(4));
    const b = Crew.fromJSON(JSON.parse(JSON.stringify(c.toJSON())));
    expect(b.left).toBe(1);
    expect(b.bodies[0]).toMatchObject({ x: 1, y: 2, z: 3 });
    expect(b.bodies[0].pack.total()).toBe(4);
    expect(() => Crew.fromJSON({ left: 'x', bodies: [] })).toThrow();
  });
});
