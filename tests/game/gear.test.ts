import { describe, expect, it } from 'vitest';
import { Gear } from '../../src/game/gear';
import { tierDamage } from '../../src/voxel/damage';
import { TUNING as T } from '../../src/data/tuning';

const run = (g: Gear, tier: number, step = 0.5) => {
  let t = 0;
  while (g.drain(step, tier)) t += step;
  return t;
};

describe('gear', () => {
  it('starts with the tuned kit', () => {
    const g = Gear.start();
    expect(g.lasers).toBe(1);
    expect(g.packs).toHaveLength(3);
    expect(g.charges).toBe(10);
    expect(g.slots).toEqual(['laser', 'charge', null, null]);
    expect(g.carriedPacks).toHaveLength(1);
    expect(g.loaded).not.toBeNull();
    expect(g.carriedCharges).toBe(5);
    expect(g.reserveKWh).toBe(T.gear.reserveKWh);
  });

  it('a full pack lasts 300 s at tier 1 and about 72 s at tier 5', () => {
    expect(run(Gear.start(), 1)).toBeCloseTo(300, 0);
    const t5 = run(Gear.start(), 5, 0.1);
    expect(Math.abs(t5 - (300 * tierDamage(1)) / tierDamage(5))).toBeLessThan(0.5);
  });

  it('does not drain with nothing loaded', () => {
    const g = Gear.start();
    g.loaded = null;
    expect(g.drain(1, 1)).toBe(false);
  });

  it('swap picks the fullest spare and keeps the spent pack as a spare', () => {
    const g = Gear.start();
    g.setSpares(2, 5);
    const [a, b] = g.carriedPacks;
    g.packs.find((p) => p.id === a)!.charge = 0.3;
    g.packs.find((p) => p.id === b)!.charge = 0.8;
    const old = g.loaded!;
    g.packs.find((p) => p.id === old)!.charge = 0.1;
    expect(g.swap()).toBe(b);
    expect(g.loaded).toBe(b);
    expect(g.carriedPacks.sort()).toEqual([a, old].sort());
  });

  it('swap with no spare is null', () => {
    const g = Gear.start();
    g.setSpares(0, 0);
    const l = g.loaded;
    expect(g.swap()).toBeNull();
    expect(g.loaded).toBe(l);
  });

  it('charging fills a pack in 60 s and takes 0.5 kWh', () => {
    const g = Gear.start();
    for (const p of g.packs) p.charge = 0;
    g.packs.slice(1).forEach((p) => (p.charge = 1));
    for (let i = 0; i < 60; i++) g.charge(1);
    expect(g.packs[0].charge).toBeCloseTo(1, 6);
    expect(T.gear.reserveKWh - g.reserveKWh).toBeCloseTo(0.5, 6);
    g.charge(10);
    expect(g.reserveKWh).toBeCloseTo(T.gear.reserveKWh - 0.5, 6);
  });

  it('a charge never passes 1, so a saved record always reads back', () => {
    const g = Gear.start();
    g.packs.forEach((p, i) => (p.charge = 0.1 * (i + 1) + 0.07));
    for (let i = 0; i < 400; i++) {
      g.charge(0.1 + (i % 7) * 0.013);
      expect(g.packs.every((p) => p.charge <= 1)).toBe(true);
    }
    expect(() => Gear.fromJSON(JSON.parse(JSON.stringify(g.toJSON())))).not.toThrow();
  });

  it('an empty reserve stops charging', () => {
    const g = Gear.start();
    for (const p of g.packs) p.charge = 0;
    g.reserveKWh = 0;
    g.charge(60);
    expect(g.packs.every((p) => p.charge === 0)).toBe(true);
    g.reserveKWh = 0.25;
    g.charge(120);
    expect(g.reserveKWh).toBeCloseTo(0, 9);
    expect(g.packs.reduce((s, p) => s + p.charge, 0)).toBeCloseTo(0.5, 6);
  });

  it('solar refills the reserve up to its cap', () => {
    const g = Gear.start();
    g.reserveKWh = 10;
    g.solar(3600);
    expect(g.reserveKWh).toBeCloseTo(12, 6);
    g.solar(3600 * 100);
    expect(g.reserveKWh).toBe(T.gear.reserveKWh);
  });

  it('slots and spares clamp to what is owned', () => {
    const g = Gear.start();
    g.setSlot(2, 'laser');
    expect(g.slots[2]).toBeNull();
    g.setSlot(0, null);
    g.setSlot(2, 'laser');
    expect(g.slots[2]).toBe('laser');
    g.setSlot(3, 'charge');
    expect(g.slots[3]).toBe('charge');
    g.setSpares(99, 99);
    expect(g.carriedPacks).toHaveLength(2);
    expect(g.carriedCharges).toBe(10);
    expect(g.carriedPacks).not.toContain(g.loaded);
    g.setSpares(-1, -1);
    expect(g.carriedPacks).toHaveLength(0);
    expect(g.carriedCharges).toBe(0);
  });

  it('useCharge spends one carried charge', () => {
    const g = Gear.start();
    expect(g.useCharge()).toBe(true);
    expect(g.carriedCharges).toBe(4);
    expect(g.charges).toBe(9);
    g.setSpares(0, 0);
    expect(g.useCharge()).toBe(false);
  });

  it('carried mass sums tools, packs and charges', () => {
    const g = Gear.start();
    const t = T.gear;
    expect(g.carriedKg()).toBeCloseTo(t.laserKg + 2 * t.packKg + 5 * t.chargeKg, 9);
    g.setSlot(1, null);
    g.setSlot(0, null);
    expect(g.carriedKg()).toBeCloseTo(2 * t.packKg + 5 * t.chargeKg, 9);
  });

  it('round-trips through JSON', () => {
    const g = Gear.start();
    g.drain(10, 2);
    g.reserveKWh = 31.5;
    g.setSpares(2, 3);
    const h = Gear.fromJSON(JSON.parse(JSON.stringify(g.toJSON())));
    expect(h.toJSON()).toEqual(g.toJSON());
    expect(h.carriedKg()).toBe(g.carriedKg());
  });

  it('round-trips with every charge spent and the charge slot left in place', () => {
    const g = Gear.start();
    g.setSpares(1, g.charges);
    for (let i = 0; i < 10; i++) expect(g.useCharge()).toBe(true);
    expect(g.useCharge()).toBe(false);
    expect(g.charges).toBe(0);
    expect(g.slots).toContain('charge');
    const h = Gear.fromJSON(JSON.parse(JSON.stringify(g.toJSON())));
    expect(h.toJSON()).toEqual(g.toJSON());
  });

  it('canSwap and loadedCharge say what a swap would do', () => {
    const g = Gear.start();
    const spare = g.carriedPacks[0];
    g.packs.find((p) => p.id === g.loaded)!.charge = 0.4;
    expect(g.loadedCharge()).toBeCloseTo(0.4, 9);
    g.packs.find((p) => p.id === spare)!.charge = 0.3;
    expect(g.canSwap()).toBe(false);
    g.packs.find((p) => p.id === spare)!.charge = 0.9;
    expect(g.canSwap()).toBe(true);
    expect(g.swap()).toBe(spare);
    expect(g.loadedCharge()).toBeCloseTo(0.9, 9);
    g.loaded = null;
    expect(g.loadedCharge()).toBe(0);
  });

  it('swap never brings in a pack emptier than the loaded one', () => {
    const g = Gear.start();
    const spare = g.carriedPacks[0];
    g.packs.find((p) => p.id === spare)!.charge = 0.2;
    g.packs.find((p) => p.id === g.loaded)!.charge = 0.5;
    expect(g.swap()).toBeNull();
    g.packs.find((p) => p.id === spare)!.charge = 0.5;
    expect(g.swap()).toBeNull();
  });

  it('charge() fills the loaded pack and the spares alike', () => {
    const g = Gear.start();
    for (const p of g.packs) p.charge = 0.5;
    g.charge(30);
    for (const id of [g.loaded!, ...g.carriedPacks]) expect(g.packs.find((p) => p.id === id)!.charge).toBeCloseTo(1, 6);
  });

  it('useCharge keeps charges at or above carriedCharges', () => {
    const g = Gear.start();
    while (g.useCharge()) expect(g.charges).toBeGreaterThanOrEqual(g.carriedCharges);
    expect(g.charges).toBe(5);
  });

  describe('strict records', () => {
    const good = () => JSON.parse(JSON.stringify(Gear.start().toJSON())) as Record<string, any>;
    const corrupt = (edit: (o: Record<string, any>) => void) => {
      const o = good();
      edit(o);
      expect(() => Gear.fromJSON(o)).toThrow('Gear is corrupt');
    };
    it('rejects bad records', () => {
      expect(() => Gear.fromJSON(null)).toThrow('Gear is corrupt');
      corrupt((o) => (o.lasers = '1'));
      corrupt((o) => (o.charges = -1));
      corrupt((o) => (o.charges = 1.5));
      corrupt((o) => (o.packs[1].id = o.packs[0].id));
      corrupt((o) => (o.loaded = 99));
      corrupt((o) => (o.slots = ['laser', 'laser', null, null]));
      corrupt((o) => (o.slots = ['laser', 'charge', null]));
      corrupt((o) => (o.carriedCharges = 11));
      corrupt((o) => (o.carriedPacks = [99]));
      corrupt((o) => (o.carriedPacks = [o.loaded]));
      corrupt((o) => (o.carriedPacks = [o.packs[1].id, o.packs[1].id]));
      corrupt((o) => (o.packs[0].charge = 1.2));
      corrupt((o) => (o.reserveKWh = -1));
      corrupt((o) => (o.reserveKWh = T.gear.reserveKWh + 1));
    });
  });
});
