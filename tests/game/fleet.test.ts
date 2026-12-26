import { describe, expect, it } from 'vitest';
import { NO_PARTS, partCost, rebuildCost, SHIPS } from '../../src/data/ships';
import { IRON_ORE_SLOT, oreCargo } from './fleetGoods';
import { Fleet } from '../../src/game/fleet';
import { Market } from '../../src/game/market';
import { raise } from '../../src/game/trade';

const rich = (cr: number) => {
  const m = new Market(0);
  m.money = cr;
  return m;
};

describe('your shuttles', () => {
  it('begin as one basic lander, and more are bought while her bay has places and there is the money', () => {
    const f = Fleet.start(), had = SHIPS.hauler.price + 3000, m = rich(had);
    expect(f.flying.id).toBe('basic');
    expect(f.buy('hauler', 1, m)).toBeNull();
    expect(m.money).toBe(had);
    const h = f.buy('hauler', 2, m)!;
    expect(m.money).toBe(3000);
    // Buying one does not change who flies.
    expect(f.flying.id).toBe('basic');
    expect(f.buyRefusal('crew', 3, m)).toMatch(/money/);
    expect(f.buyRefusal('scout', 2, m)).toMatch(/place/);
    expect(f.improve(h.n, 'hold', m)).toBe(true);
    expect(m.money).toBe(3000 - partCost('hauler', 'hold', 0)!);
    f.active = h.n;
    expect(f.spec.holdKg).toBe(144_000);
  });
  it('takes a shuttle without paying while there is a place, and lets one go; never the last', () => {
    const f = Fleet.start();
    const s = f.take('hauler', 2)!;
    expect([s.id, f.list.length, f.take('scout', 2)]).toEqual(['hauler', 2, null]);
    f.active = s.n;
    expect(f.remove(s.n)).toBe(true);
    expect([f.list.length, f.flying.id]).toEqual([1, 'basic']);
    expect(f.remove(f.list[0].n)).toBe(false);
  });
  it('a lost one is followed by another of yours for nothing', () => {
    const f = Fleet.start(), m = rich(SHIPS.scout.price), s = f.buy('scout', 2, m)!;
    f.wreck();
    expect(f.replace(2, m)).toEqual({ ship: s, cost: 0 });
    expect(f.flying.id).toBe('scout');
    expect(f.whole).toHaveLength(1);
    // The wrecked one takes no place, and comes back for a third.
    m.money = rebuildCost('basic', NO_PARTS());
    expect(f.rebuild(1, 2, m)).toBe(true);
    expect([m.money, f.whole.length]).toEqual([0, 2]);
  });
  it('with none whole the cheapest way back is paid for, and with too little there is none', () => {
    const f = Fleet.start(), back = rebuildCost('basic', NO_PARTS()), m = rich(back - 1);
    f.wreck();
    expect(f.cheapest()).toBe(back);
    expect(f.replace(1, m)).toBeNull();
    m.money = back + 200;
    expect(f.replace(1, m)).toMatchObject({ cost: back, ship: { id: 'basic', wrecked: false } });
    expect(m.money).toBe(200);
  });
  it('a new basic one when that is cheaper than bringing a dear one back', () => {
    const f = Fleet.start(), m = rich(20_000), h = f.buy('hauler', 2, m)!;
    f.active = h.n;
    f.flying.parts.engine = 3;
    f.wreck();
    f.active = 1;
    f.list.splice(0, 1);
    f.active = h.n;
    expect(f.cheapest()).toBe(SHIPS.basic.price);
    expect(f.replace(2, m)!.ship.id).toBe('basic');
  });
  it('never brings a rented wreck back: the cheapest way is a new basic lander', () => {
    const f = Fleet.start(), m = new Market(0), rented = new Set<number>();
    m.money = 1e6;
    const h = f.take('hauler', 5)!;
    rented.add(h.n);
    f.list[0].wrecked = true;
    f.active = h.n;
    f.wreck();
    const own = (s: { n: number }) => !rented.has(s.n);
    expect(f.cheapest(own)).toBe(Math.min(SHIPS.basic.price, rebuildCost('basic', f.list[0].parts)));
    expect(f.replace(5, m, own)!.ship.n).not.toBe(h.n);
  });
  it('buys a new one rather than bring back a rented wreck that would be cheaper', () => {
    const f = Fleet.start(), m = rich(1e6);
    f.wreck();
    const own = () => false;
    expect(f.cheapest(own)).toBe(SHIPS.basic.price);
    expect(f.replace(1, m, own)).toMatchObject({ cost: SHIPS.basic.price, ship: { n: 2, wrecked: false } });
    expect(f.list[0].wrecked).toBe(true);
  });
  it('are saved with their parts, and nonsense is refused', () => {
    const f = Fleet.start(), m = rich(9000);
    f.buy('crew', 2, m);
    f.improve(2, 'legs', m);
    f.wreck();
    const j = JSON.parse(JSON.stringify(f)), b = Fleet.fromJSON(j);
    expect(JSON.parse(JSON.stringify(b))).toEqual(j);
    for (const bad of [null, {}, { ...j, list: [] }, { ...j, active: 77 }, { ...j, list: [{ ...j.list[0], id: 'ufo' }] }, { ...j, list: [{ ...j.list[0], parts: { engine: 9 } }] }]) expect(() => Fleet.fromJSON(bad)).toThrow('corrupt');
  });
});

describe('selling to pay for the next one', () => {
  it('sells no more than it takes, and nothing when all would not do', () => {
    const m = rich(100), c = oreCargo(IRON_ORE_SLOT, 200), had = c.kg();
    expect(raise(1e9, [c], m, 0)).toBeNull();
    expect([c.kg(), m.money]).toEqual([had, 100]);
    const got = raise(500, [c], m, 0)!;
    expect(m.money).toBeGreaterThanOrEqual(500 - 1e-6);
    expect(m.money).toBeLessThan(530);
    expect(got).toBeCloseTo(m.money - 100, 6);
    expect(c.kg()).toBeGreaterThan(0);
    expect(raise(500, [c], m, 0)).toBe(0);
  });
});
