import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { NO_COST, available, costParts, partOf, pay, refund, shortText, shortfall, takeIce, waterOf } from '../../src/game/baseCost';
import { Cargo } from '../../src/game/cargo';
import { itemKg, type ItemKind } from '../../src/game/mass';
import { GRANITE, ICE, ICY_ROCK } from '../../src/geology/materials';

const IDS = ['iron', 'copper', 'nickel', 'aluminium', 'water', 'gold', 'titanium'];
const ore = (id: string): ItemKind => ({ kind: 'ore', slot: IDS.indexOf(id) + 1 });
const block = (material: number): ItemKind => ({ kind: 'block', material });
const stackOf = (c: Cargo, item: ItemKind) => c.stacks.find((s) => JSON.stringify(s.item) === JSON.stringify(item));
const hold = () => new Cargo(T.gear.holdKg);

describe('what pays for what', () => {
  it('sorts the hold into metal, copper and rock', () => {
    expect(['iron', 'nickel', 'aluminium', 'titanium'].map((id) => partOf(ore(id), IDS))).toEqual(['metal', 'metal', 'metal', 'metal']);
    expect(partOf(ore('copper'), IDS)).toBe('copper');
    expect(partOf(ore('gold'), IDS)).toBeNull();
    expect(partOf(ore('water'), IDS)).toBeNull();
    expect(partOf(block(GRANITE), IDS)).toBe('rock');
    // Ice-bearing blocks feed the extractor; they are never spent as rock.
    expect(partOf(block(ICE), IDS)).toBeNull();
    expect(partOf(block(ICY_ROCK), IDS)).toBeNull();
    expect(partOf({ kind: 'item', id: 'charge' }, IDS)).toBeNull();
  });

  it('tells the water in an item', () => {
    expect(waterOf(block(ICE), IDS)).toBe(1);
    expect(waterOf(block(ICY_ROCK), IDS)).toBe(0.4);
    expect(waterOf(ore('water'), IDS)).toBe(1);
    expect(waterOf(block(GRANITE), IDS)).toBe(0);
    expect(waterOf(ore('iron'), IDS)).toBe(0);
  });

  it('sums the hold and says what it lacks', () => {
    const h = hold();
    h.add(ore('iron'), 500);
    h.add(ore('copper'), 40);
    h.add(block(GRANITE), itemKg(block(GRANITE)));
    expect(available(h, IDS)).toEqual({ metal: 500, copper: 40, rock: itemKg(block(GRANITE)) });
    expect(shortfall(h, { metal: 620, copper: 40, rock: 100 }, IDS)).toEqual({ metal: 120, copper: 0, rock: 0 });
    expect(shortText({ metal: 120, copper: 0, rock: 0 })).toBe('Needs 120 kg more metal');
    expect(shortText({ metal: 0, copper: 0, rock: 1500 })).toBe('Needs 1.5 t more rock');
    expect(shortText({ metal: 0, copper: 0.3, rock: 0 })).toBe('Needs 1 kg more copper');
    expect(shortText(NO_COST)).toBeNull();
  });

  it('lists a cost by part, marking what is short', () => {
    expect(costParts({ metal: 600, copper: 40, rock: 1500 }, { metal: 0, copper: 10, rock: 0 })).toEqual([
      { text: '600 kg metal', short: false }, { text: '40 kg copper', short: true }, { text: '1.5 t rock', short: false },
    ]);
    expect(costParts({ metal: 250, copper: 20, rock: 0 }, NO_COST).map((p) => p.text)).toEqual(['250 kg metal', '20 kg copper']);
  });
});

describe('paying', () => {
  it('takes metal from iron, then nickel, then aluminium, then titanium, splitting a lump by mass', () => {
    const h = hold();
    h.add(ore('aluminium'), 300);
    h.add(ore('iron'), 100);
    h.add(ore('iron'), 100);
    h.add(ore('nickel'), 200);
    h.add(ore('nickel'), 200);
    const r = pay(h, { metal: 250, copper: 0, rock: 0 }, IDS);
    expect(r.ok).toBe(true);
    expect(stackOf(h, ore('iron'))).toBeUndefined();
    expect(stackOf(h, ore('nickel'))).toMatchObject({ count: 2, kg: 350 });
    expect(stackOf(h, ore('aluminium'))).toMatchObject({ count: 1, kg: 300 });
    if (!r.ok) return;
    expect(stackOf(r.paid, ore('iron'))).toMatchObject({ count: 2, kg: 200 });
    expect(stackOf(r.paid, ore('nickel'))?.kg).toBeCloseTo(50, 9);
    expect(r.paid.kg()).toBeCloseTo(250, 9);
  });

  it('takes whole lumps first and splits the last', () => {
    const h = hold();
    for (let i = 0; i < 4; i++) h.add(ore('nickel'), 100);
    const r = pay(h, { metal: 150, copper: 0, rock: 0 }, IDS);
    expect(stackOf(h, ore('nickel'))).toMatchObject({ count: 3, kg: 250 });
    expect(r.ok && stackOf(r.paid, ore('nickel'))).toMatchObject({ count: 2, kg: 150 });
  });

  it('spends rock as whole blocks and never ice', () => {
    const h = hold(), g = itemKg(block(GRANITE));
    h.add(block(GRANITE), g);
    h.add(block(GRANITE), g);
    h.add(block(ICE), itemKg(block(ICE)));
    const r = pay(h, { metal: 0, copper: 0, rock: 1500 }, IDS);
    expect(stackOf(h, block(GRANITE))?.count).toBe(1);
    expect(stackOf(h, block(ICE))?.count).toBe(1);
    expect(r.ok && r.paid.kg()).toBeCloseTo(g, 9);
    const iceOnly = hold();
    iceOnly.add(block(ICE), itemKg(block(ICE)));
    expect(pay(iceOnly, { metal: 0, copper: 0, rock: 100 }, IDS)).toEqual({ ok: false, why: 'Needs 100 kg more rock' });
  });

  it('refuses without touching the hold when anything is short', () => {
    const h = hold();
    h.add(ore('iron'), 500);
    const before = JSON.stringify(h.toJSON());
    expect(pay(h, { metal: 620, copper: 0, rock: 0 }, IDS)).toEqual({ ok: false, why: 'Needs 120 kg more metal' });
    expect(JSON.stringify(h.toJSON())).toBe(before);
  });

  it('takes nothing when building is free', () => {
    const h = hold();
    h.add(ore('iron'), 500);
    const r = pay(h, { metal: 600, copper: 40, rock: 1500 }, IDS, true);
    expect(r.ok && r.paid.empty()).toBe(true);
    expect(h.kg()).toBe(500);
  });
});

describe('refunds', () => {
  it('gives back exactly what was paid', () => {
    const h = hold();
    for (let i = 0; i < 4; i++) h.add(ore('nickel'), 100);
    h.add(ore('copper'), 50);
    h.add(block(GRANITE), itemKg(block(GRANITE)));
    const before = available(h, IDS);
    const r = pay(h, { metal: 150, copper: 20, rock: 100 }, IDS);
    if (!r.ok) throw new Error(r.why);
    const back = refund(h, r.paid);
    expect(back.ok && back.kg).toBeCloseTo(150 + 20 + itemKg(block(GRANITE)), 6);
    const after = available(h, IDS);
    expect(after.metal).toBeCloseTo(before.metal, 6);
    expect(after.copper).toBeCloseTo(before.copper, 6);
    expect(after.rock).toBeCloseTo(before.rock, 6);
    expect(r.paid.empty()).toBe(true);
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
