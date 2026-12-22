import { describe, expect, it, vi } from 'vitest';
import { BELT_OWNER, BeltNet } from '../../src/game/belts';
import type { Belt } from '../../src/game/base';
import { Cargo } from '../../src/game/cargo';
import { GameSession } from '../../src/game/session';
import { GRANITE } from '../../src/geology/materials';
import { Drops } from '../../src/voxel/drops';

/** A session with only what F on a block drop touches: a belt run at z 0, the mule, a backpack with room. */
function bare(o: { beltAt: number | null; muleNear: boolean }) {
  const drops = new Drops((_x, y) => (y < 0 ? 1 : -1), 1.6), net = new BeltNet();
  drops.setLife(Infinity);
  const belts: Belt[] = o.beltAt === null ? [] : [0, 1, 2].map((i) => ({ id: i + 1, x: o.beltAt! + i, y: 0, z: 0, dir: 1, fromKit: true, floor: 0 }));
  net.load(belts, drops);
  drops.put([{ kind: 'block', material: GRANITE, slot: 0, tonnes: 0 }], [{ x: 1.5, y: 0.2, z: 3 }]);
  const d = drops.items[0], bag = new Cargo(Infinity), mule = new Cargo(10000);
  const g: any = Object.create(GameSession.prototype);
  Object.assign(g, {
    planet: { meta: { geology: { commodities: [] } } }, outside: () => true, aimedThing: () => ({ drop: d, item: null }),
    player: { x: 1.5, y: 0, z: 1.5 }, mule: { cargo: mule, near: () => o.muleNear },
    arms: { net }, scene: { dig: { drops }, takeDrop: (id: number) => drops.take(id) }, onMessage: vi.fn(), selected: 0, dirty: false,
  });
  Object.defineProperty(g, 'kit', { value: { backpack: () => bag } });
  return { g, d, drops, bag, mule };
}

describe('F on a block drop (F to belt): never the backpack, even with room in it', () => {
  it('a belt near: onto the belt', () => {
    const { g, d, drops, bag, mule } = bare({ beltAt: 0, muleNear: true });
    g.pickup();
    expect(drops.owner(d.id)).toBe(BELT_OWNER);
    expect(d.held).toBe(true);
    expect([bag.kg(), mule.kg()]).toEqual([0, 0]);
    expect(g.onMessage).toHaveBeenLastCalledWith('Granite block onto the belt', false);
  });

  it('no belt near, the mule near: into the mule', () => {
    const { g, drops, bag, mule } = bare({ beltAt: 40, muleNear: true });
    g.pickup();
    expect(drops.items).toHaveLength(0);
    expect(bag.kg()).toBe(0);
    expect(mule.kg()).toBeGreaterThan(0);
  });

  it('neither near: it stays, and says so', () => {
    const { g, drops, bag, mule } = bare({ beltAt: null, muleNear: false });
    g.pickup();
    expect(drops.items).toHaveLength(1);
    expect([bag.kg(), mule.kg()]).toEqual([0, 0]);
    expect(g.onMessage).toHaveBeenLastCalledWith('No belt or mule near: the granite block stays', true);
  });
});
