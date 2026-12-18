import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { feedUranium, isUranium, refund, takeIce, uraniumCount, waterOf } from '../../src/game/baseCost';
import { URANIUM_ORE } from '../../src/data/modules';
import { Cargo } from '../../src/game/cargo';
import { itemKg, type ItemKind } from '../../src/game/mass';
import { GRANITE, ICE, ICY_ROCK } from '../../src/geology/materials';

const IDS = ['iron', 'copper', 'nickel', 'aluminium', 'water', 'gold', 'titanium'];
const ore = (id: string): ItemKind => ({ kind: 'ore', slot: IDS.indexOf(id) + 1 });
const block = (material: number): ItemKind => ({ kind: 'block', material });
const stackOf = (c: Cargo, item: ItemKind) => c.stacks.find((s) => JSON.stringify(s.item) === JSON.stringify(item));
const hold = () => new Cargo(T.gear.holdKg);

describe('water in an item', () => {
  it('tells the water in an item', () => {
    expect(waterOf(block(ICE), IDS)).toBe(1);
    expect(waterOf(block(ICY_ROCK), IDS)).toBe(0.4);
    expect(waterOf(ore('water'), IDS)).toBe(1);
    expect(waterOf(block(GRANITE), IDS)).toBe(0);
    expect(waterOf(ore('iron'), IDS)).toBe(0);
  });
});

describe('refunds', () => {
  it('gives back everything owed, merging with the hold', () => {
    const h = hold();
    h.add(ore('nickel'), 100);
    const paid = new Cargo(Infinity);
    paid.add(ore('nickel'), 50);
    paid.add(block(GRANITE), itemKg(block(GRANITE)));
    expect(refund(h, paid)).toEqual({ ok: true, kg: 50 + itemKg(block(GRANITE)) });
    expect(stackOf(h, ore('nickel'))).toMatchObject({ count: 2, kg: 150 });
    expect(paid.empty()).toBe(true);
  });

  it('refuses, moving nothing, when the hold cannot take it all', () => {
    const h = new Cargo(1000);
    h.add(ore('iron'), 900);
    const paid = new Cargo(Infinity);
    paid.add(ore('copper'), 200);
    expect(refund(h, paid)).toEqual({ ok: false, why: 'Hold too full for the refund (200 kg)' });
    expect(h.kg()).toBe(900);
    expect(paid.kg()).toBe(200);
  });

  it('takes a refund that fills the hold to the brim despite float drift, and the hold still loads', () => {
    const h = new Cargo(1);
    h.add(ore('iron'), 0.2);
    h.add(ore('iron'), 0.6);
    const paid = new Cargo(Infinity);
    paid.add(ore('copper'), 0.2); // 1 − (0.2 + 0.6) < 0.2 in floats
    expect(paid.kg()).toBeGreaterThan(h.free());
    expect(refund(h, paid).ok).toBe(true);
    expect(() => Cargo.fromJSON(h.toJSON())).not.toThrow();
  });
});

describe("the extractor's feed", () => {
  it('takes one ice-bearing item at a time and tells its water', () => {
    const h = hold(), ice = itemKg(block(ICE)), icy = itemKg(block(ICY_ROCK));
    h.add(block(GRANITE), itemKg(block(GRANITE)));
    h.add(block(ICE), ice);
    h.add(ore('water'), 300);
    h.add(block(ICY_ROCK), icy);
    expect(takeIce(h, IDS)).toBeCloseTo(ice, 9);
    expect(takeIce(h, IDS)).toBeCloseTo(300, 9);
    expect(takeIce(h, IDS)).toBeCloseTo(icy * 0.4, 9);
    expect(takeIce(h, IDS)).toBe(0);
    expect(h.stacks).toHaveLength(1);
  });
});

describe('the enricher feed (reactors design)', () => {
  const COMM = ['iron', URANIUM_ORE];
  it('takes a uranium lump from its arms first, then the hold, and gives fuelPerT kg a tonne', () => {
    const arm = new Cargo(Infinity), hold = new Cargo(Infinity);
    hold.add({ kind: 'ore', slot: 1 }, 2000);              // iron
    hold.add({ kind: 'ore', slot: 2 }, 1500);              // uranium, 1.5 t
    arm.add({ kind: 'ore', slot: 2 }, 500);
    expect(uraniumCount(hold, COMM)).toBe(1);
    expect(feedUranium(arm, hold, COMM)).toBeCloseTo(0.5 * T.enricher.fuelPerT, 9);
    expect(feedUranium(arm, hold, COMM)).toBeCloseTo(1.5 * T.enricher.fuelPerT, 9);
    expect(feedUranium(arm, hold, COMM)).toBe(0);
    expect(hold.stacks).toHaveLength(1);
    expect(isUranium({ kind: 'block', material: 1 }, COMM)).toBe(false);
  });
});
