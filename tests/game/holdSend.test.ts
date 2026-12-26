import { describe, expect, it } from 'vitest';
import { itemKg } from '../../src/game/mass';
import { NO_ARMS } from '../../src/data/prices';
import { BaseArms, PORT_ARM } from '../../src/game/arms';
import { Base, type Dir } from '../../src/game/base';
import { OPEN_END } from '../../src/game/belts';
import { Cargo } from '../../src/game/cargo';
import { HoldSend } from '../../src/game/holdSend';
import { BASALT, GRANITE } from '../../src/geology/materials';
import { Drops } from '../../src/voxel/drops';

const DT = 1 / 60, far = { x: 500, y: 500, z: 500 }, legs = [0.3, 0.3, 0.3, 0.3];
const basalt = { kind: 'block', material: BASALT } as const, granite = { kind: 'block', material: GRANITE } as const, ore = { kind: 'ore', slot: 2 } as const;
const KG = itemKg(basalt);

function belt(base: Base, x0: number, z0: number, n: number, dir: Dir): void {
  const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][dir];
  for (let i = 0; i < n; i++) base.addBelt({ x: x0 + dx * i, y: 0, z: z0 + dz * i, dir, fromKit: true });
}
/** The port at the origin with a belt from beside it out along −x to a storage unit at (−14, 0). */
function world(unit = true) {
  const base = new Base(), hold = new Cargo(KG * 100), drops = new Drops((_x, y) => (y < 0 ? 1 : -1), 1.6), arms = new BaseArms(['iron', 'water']);
  drops.setLife(Infinity);
  base.setPort({ kind: 'port', x: 0, y: 0, z: 0, yaw: 0 });
  const m = unit ? base.add({ kind: 'storage', x: -14, y: 0.3, z: 0, yaw: 0, legs }) : null;
  belt(base, -2, 0, 11, 3);
  for (let i = 0; i < 3; i++) hold.add(basalt, KG);
  const go = (s: number, each?: () => void) => {
    for (let t = 0; t < s; t += DT) {
      arms.step(DT, base, drops, null, () => 0, hold);
      drops.step(DT, far);
      each?.();
    }
  };
  go(DT);
  return { base, hold, drops, arms, go, store: m ? base.stores.get(m.id)!.put : null, id: m?.id ?? -1 };
}

describe('what the hold sends out', () => {
  it('never asks for more than the hold has, and follows what is taken out by hand', () => {
    const s = new HoldSend(), hold = new Cargo(1e6);
    for (let i = 0; i < 3; i++) hold.add(basalt, KG);
    expect([s.add(basalt, 2, 3), s.add(basalt, 5, 3), s.add(basalt, 1, 3), s.left(basalt)]).toEqual([2, 1, 0, 3]);
    hold.takeAt(0, 2);
    s.trim(hold);
    expect(s.left(basalt)).toBe(1);
    s.trim(new Cargo(1), basalt);
    expect(s.left(basalt)).toBe(1);
    s.trim(new Cargo(1));
    expect(s.lines).toEqual([]);
  });

  it('is saved with the base, and refuses nonsense', () => {
    const base = new Base();
    base.sending.add(ore, 4, 9);
    expect(Base.fromJSON(JSON.parse(JSON.stringify(base.toJSON()))).sending.lines).toEqual([{ item: ore, n: 4 }]);
    expect(new Base().toJSON()).not.toHaveProperty('sending');
    expect(() => HoldSend.fromJSON([{ item: ore, n: 0 }])).toThrow();
    expect(() => HoldSend.fromJSON([{ item: ore, n: 1 }, { item: ore, n: 1 }])).toThrow();
  });
});

describe("the port's arm sending out", () => {
  it('puts just what was asked on the belt to the storage unit, and nothing unasked', () => {
    const { base, hold, drops, go, store, arms, id } = world();
    expect(arms.outWays()).toEqual([id]);
    go(8);
    expect(hold.count(BASALT)).toBe(3);
    base.sending.add(basalt, 2, 3);
    go(45);
    expect([hold.count(BASALT), store!.count(BASALT), drops.items.length, base.sending.lines.length]).toEqual([1, 2, 0, 0]);
  });

  it('sends ore at its own mass, and keeps every kilogram counted once on the way', () => {
    const { base, hold, go, store, arms } = world();
    hold.add(ore, 300);
    base.sending.add(ore, 1, 1);
    let claw = false;
    go(3, () => {
      if (!arms.outClaw()) return;
      claw = true;
      expect(hold.kg() + hold.outsideKg()).toBeCloseTo(3 * KG + 300, 6);
    });
    expect(claw).toBe(true);
    go(30);
    expect(store!.stacks).toMatchObject([{ item: ore, count: 1, kg: 300 }]);
  });

  it('sends more in the same time with its arm upgraded, and loses nothing', () => {
    const sent = (next: number, speed: number) => {
      const { base, hold, go, store, arms } = world(), had = NO_ARMS();
      arms.bought = { ...had, port: { next, speed }, storage: { next, speed } };
      for (let i = 0; i < 60; i++) hold.add(ore, 50);
      base.sending.add(ore, 60, 60);
      go(30);
      const n = store!.stacks.reduce((k, s) => k + s.count, 0);
      base.sending.clear();
      go(20);
      expect(store!.stacks.reduce((k, s) => k + s.count, 0) + hold.stacks.filter((s) => s.item.kind === 'ore').reduce((k, s) => k + s.count, 0)).toBe(60);
      return n;
    };
    const plain = sent(0, 0), next = sent(1, 0), best = sent(1, 3);
    expect(next).toBeGreaterThan(plain);
    expect(best).toBeGreaterThan(plain * 2);
  });

  it('waits while the unit takes nothing, without holding up what can go', () => {
    const { base, hold, go, store, id, arms } = world();
    base.setSetting(id, 'takesIn', 'ore');
    hold.add(ore, 300);
    base.sending.add(basalt, 1, 3);
    base.sending.add(ore, 1, 1);
    go(DT);
    expect([arms.canGoOut(basalt), arms.canGoOut(ore)]).toEqual([false, true]);
    go(30);
    expect([hold.count(BASALT), base.sending.left(basalt), store!.stacks.length]).toEqual([3, 1, 1]);
  });

  it('sends to an open end, and has no way out when the only belt comes in', () => {
    const open = world(false);
    expect(open.arms.outWays()).toEqual([OPEN_END]);
    const base = new Base(), hold = new Cargo(1e6), arms = new BaseArms([]), drops = new Drops(() => -1, 1.6);
    base.setPort({ kind: 'port', x: 0, y: 0, z: 0, yaw: 0 });
    belt(base, -12, 0, 11, 1);
    hold.add(granite, 2700);
    base.sending.add(granite, 1, 1);
    for (let t = 0; t < 5; t += DT) arms.step(DT, base, drops, null, () => 0, hold);
    expect([arms.endOwner(10), arms.outWays(), hold.count(GRANITE)]).toEqual([PORT_ARM, [], 1]);
  });
});
