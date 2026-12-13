import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Lander } from '../../src/game/lander';
import { Cargo } from '../../src/game/cargo';

describe('lander', () => {
  it('can be boarded within boardDistance', () => {
    const l = new Lander({ x: 100, y: 20, z: 100 });
    expect(l.canBoard({ x: 100 + T.onFoot.boardDistance - 0.1, y: 20, z: 100 })).toBe(true);
    expect(l.canBoard({ x: 100 + T.onFoot.boardDistance + 0.1, y: 20, z: 100 })).toBe(false);
    expect(new Lander({ x: 0, y: 0, z: 0 }).locker.limitKg).toBe(Infinity);
  });

  it('boarding unloads the backpack except keep slots into its hold', () => {
    const l = new Lander({ x: 0, y: 0, z: 0 });
    const pack = new Cargo(Infinity);
    for (let i = 0; i < 3; i++) pack.add({ kind: 'block', material: 2 }, 10);
    pack.add({ kind: 'block', material: 9 }, 10);
    pack.setKeep(1, true);
    expect(l.unload(pack)).toEqual({ moved: 3, left: 0 });
    expect(l.hold.count(2)).toBe(3);
    expect(pack.count(9)).toBe(1);
  });

  it('leaves in the pack what does not fit in the 40 t hold', () => {
    const l = new Lander({ x: 0, y: 0, z: 0 });
    const pack = new Cargo(Infinity);
    pack.add({ kind: 'ore', slot: 1 }, T.gear.holdKg);
    pack.add({ kind: 'ore', slot: 2 }, 1000);
    expect(l.unload(pack)).toEqual({ moved: 1, left: 1 });
    expect(pack.kg()).toBe(1000);
  });

  it('puts a new crew member spawnDistance from the lander', () => {
    const l = new Lander({ x: 0, y: 0, z: 0 });
    const s = l.spawnPoint();
    expect(Math.hypot(s.x, s.z)).toBeCloseTo(T.onFoot.spawnDistance, 5);
  });
});
