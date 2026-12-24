import { describe, expect, it } from 'vitest';
import { COMMODITY_LIST, type CommodityId } from '../../src/data/resources';
import { PRICE_HISTORY } from '../../src/data/priceHistory';
import { TUNING as T } from '../../src/data/tuning';
import { BRICK, SAND } from '../../src/geology/materials';
import { Cargo } from '../../src/game/cargo';
import { Market, MONTHS, monthOf, realFactor } from '../../src/game/market';
import { sellWare, waresIn } from '../../src/game/mothership';
import type { ItemKind } from '../../src/game/mass';
import { STORE_ORES } from '../../src/game/oreNames';

const M = T.market;
const ore = (id: CommodityId): ItemKind => ({ kind: 'ore', slot: STORE_ORES.indexOf(id) + 1 });
const load = (it: ItemKind, n: number, kg = 1000): Cargo => {
  const c = new Cargo(Infinity);
  for (let i = 0; i < n; i++) c.add(it, kg);
  return c;
};

describe('real prices', () => {
  it('has as many months of every series', () => {
    for (const s of Object.values(PRICE_HISTORY)) expect(s.length).toBe(MONTHS);
  });
  it('is the real price on the day a month begins', () => {
    for (const m of [0, 100, MONTHS - 2]) {
      const want = Math.min(M.swing[1], Math.max(M.swing[0], PRICE_HISTORY.copper[m] / 100));
      expect(realFactor('copper', m * M.monthDays)).toBeCloseTo(want, 9);
    }
    expect(monthOf(0)).toBe('1990-01');
    expect(monthOf(12 * M.monthDays)).toBe('1991-01');
  });
  it('stays within its limits for every ore, on every day and past the last', () => {
    const days = (MONTHS - 1) * M.monthDays;
    for (const { id } of COMMODITY_LIST) for (let d = 0; d < days + 50; d += 7) {
      const f = realFactor(id, d);
      expect(f >= M.swing[0] && f <= M.swing[1]).toBe(true);
    }
    expect(realFactor('gold', days + 3)).toBe(realFactor('gold', 3));
  });
});

describe('selling', () => {
  it('brings the same in one go as in many, and leaves the same price', () => {
    const a = new Market(0), b = new Market(0), all = load(ore('copper'), 200), bit = load(ore('copper'), 200);
    a.sell(all, 0, Infinity, 50, STORE_ORES);
    while (bit.stacks.length) b.sell(bit, 0, 1, 50, STORE_ORES);
    expect(b.money).toBeCloseTo(a.money, 6);
    expect(b.price(ore('copper'), 50, STORE_ORES)).toBeCloseTo(a.price(ore('copper'), 50, STORE_ORES), 9);
    expect(all.empty()).toBe(true);
  });
  it('takes the price down, which then recovers', () => {
    const m = new Market(0), iron = ore('iron');
    m.sell(load(iron, 400), 0, Infinity, 0, STORE_ORES);
    const low = m.standing(iron, 0, STORE_ORES), later = m.standing(iron, M.recover, STORE_ORES);
    expect(low).toBeCloseTo(Math.exp(-400 / M.depth[0]), 9);
    expect(later).toBeGreaterThan(low);
    expect(m.standing(iron, M.recover * 20, STORE_ORES)).toBeCloseTo(1, 6);
    expect(m.standing(ore('gold'), 0, STORE_ORES)).toBe(1);
  });
  it('buys what the builder makes, and no bare rock or tools', () => {
    const m = new Market(0), c = load({ kind: 'block', material: BRICK }, 3), rock = load({ kind: 'block', material: SAND }, 3);
    c.add({ kind: 'item', id: 'boots2' }, 4);
    expect(m.sell(c, 0, 3, 0, STORE_ORES)).toBeGreaterThan(0);
    expect(m.sell(c, 0, 1, 0, STORE_ORES)).toBe(0);
    expect(m.sell(rock, 0, 3, 0, STORE_ORES)).toBe(0);
    expect(c.stacks.length).toBe(1);
    expect(rock.stacks[0].count).toBe(3);
  });
  it('says what all of it would bring, moving nothing', () => {
    const m = new Market(0), a = load(ore('copper'), 90), b = load(ore('copper'), 60);
    m.sell(load(ore('copper'), 100), 0, Infinity, 0, STORE_ORES);
    const had = m.money, worth = m.worthOf([a, b], 1000, STORE_ORES);
    expect(m.money).toBe(had);
    m.sell(a, 0, Infinity, 1000, STORE_ORES);
    m.sell(b, 0, Infinity, 1000, STORE_ORES);
    expect(m.money - had).toBeCloseTo(worth, 6);
  });
  it('pays only what there is', () => {
    const m = new Market(0);
    m.money = 100;
    expect(m.pay(101)).toBe(false);
    expect(m.pay(NaN)).toBe(false);
    expect(m.money).toBe(100);
    expect(m.pay(100)).toBe(true);
    expect(m.money).toBe(0);
  });
});

describe('at the station', () => {
  it('counts a ware over all stores and sells it out of them, losing nothing', () => {
    const m = new Market(0), a = load(ore('copper'), 5), b = load(ore('copper'), 7);
    b.add({ kind: 'block', material: SAND }, 1500);
    const [w, ...rest] = waresIn([a, b], m, 0);
    expect(rest).toEqual([]);
    expect([w.count, w.kg]).toEqual([12, 12000]);
    const first = sellWare([a, b], w.item, 6, m, 0);
    expect(a.empty()).toBe(true);
    expect(b.stacks[0].count).toBe(6);
    expect(first + sellWare([a, b], w.item, Infinity, m, 0)).toBeCloseTo(w.all, 6);
    expect(m.money).toBeCloseTo(w.all, 6);
    expect(b.stacks.map((s) => s.kg)).toEqual([1500]);
  });
});

describe('the saved market', () => {
  it('comes back the same', () => {
    const m = Market.begin(0.5);
    m.sell(load(ore('silver'), 20), 0, Infinity, 700, STORE_ORES);
    const r = Market.fromJSON(JSON.parse(JSON.stringify(m)));
    expect(r.money).toBe(m.money);
    expect(r.price(ore('silver'), 900, STORE_ORES)).toBe(m.price(ore('silver'), 900, STORE_ORES));
  });
  it('refuses a broken one', () => {
    const j = { money: 1, start: 0, at: 0, glut: {} };
    expect(() => Market.fromJSON(j)).not.toThrow();
    for (const b of [null, { ...j, money: -1 }, { ...j, money: null }, { ...j, glut: { cheese: 1 } }, { ...j, glut: { iron: 'x' } }, { ...j, glut: null }]) expect(() => Market.fromJSON(b)).toThrow('Market is corrupt');
  });
});
