import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Gear } from '../../src/game/gear';
import { tierDamage } from '../../src/voxel/damage';

const run = (g: Gear, id: number, tier: number, step = 0.5) => {
  let t = 0;
  while (g.drain(id, step, tier)) t += step;
  return t;
};

describe('gear', () => {
  it('makes full packs with new ids', () => {
    const g = new Gear();
    expect([g.newPack(), g.newPack(0.5)]).toEqual([1, 2]);
    expect(g.chargeOf(1)).toBe(1);
    expect(g.chargeOf(2)).toBe(0.5);
    expect(g.chargeOf(9)).toBe(0);
    expect(g.chargeOf(null)).toBe(0);
    expect(g.reserveKWh).toBe(T.gear.reserveKWh);
  });

  it('a full pack lasts 300 s at tier 1 and about 72 s at tier 5', () => {
    const g = new Gear();
    expect(run(g, g.newPack(), 1)).toBeCloseTo(300, 0);
    const t5 = run(g, g.newPack(), 5, 0.1);
    expect(Math.abs(t5 - (300 * tierDamage(1)) / tierDamage(5))).toBeLessThan(0.5);
  });

  it('does not drain a missing pack or none', () => {
    const g = new Gear();
    expect(g.drain(7, 1, 1)).toBe(false);
    expect(g.drain(null, 1, 1)).toBe(false);
  });

  it('charges only the packs aboard: 60 s and 0.5 kWh for a full charge', () => {
    const g = new Gear();
    const a = g.newPack(0), b = g.newPack(0);
    for (let t = 0; t < T.gear.chargeSeconds; t += 0.5) g.charge(0.5, new Set([a]));
    expect(g.chargeOf(a)).toBeCloseTo(1, 9);
    expect(g.chargeOf(b)).toBe(0);
    expect(g.reserveKWh).toBeCloseTo(T.gear.reserveKWh - T.gear.packKWh, 9);
  });

  it('an empty reserve stops charging, and a charge never passes 1', () => {
    const g = new Gear();
    const a = g.newPack(0.999999);
    g.charge(1000, new Set([a]));
    expect(g.chargeOf(a)).toBe(1);
    const b = g.newPack(0);
    g.reserveKWh = 0.1;
    g.charge(1000, new Set([b]));
    expect(g.chargeOf(b)).toBeCloseTo(0.1 / T.gear.packKWh, 9);
    expect(g.reserveKWh).toBeCloseTo(0, 9);
  });

  it('solar refills the reserve up to its cap', () => {
    const g = new Gear();
    g.reserveKWh = 0;
    g.solar(3600);
    expect(g.reserveKWh).toBeCloseTo(T.gear.solarKW, 9);
    g.solar(1e9);
    expect(g.reserveKWh).toBe(T.gear.reserveKWh);
  });

  it('round-trips through JSON and refuses corrupt input', () => {
    const g = new Gear();
    g.newPack(0.3);
    g.newPack();
    g.reserveKWh = 12;
    const b = Gear.fromJSON(JSON.parse(JSON.stringify(g.toJSON())));
    expect(b.toJSON()).toEqual(g.toJSON());
    expect(() => Gear.fromJSON({ packs: [{ id: 1, charge: 1.2 }], reserveKWh: 1 })).toThrow('Gear is corrupt');
    expect(() => Gear.fromJSON({ packs: [{ id: 1, charge: 1 }, { id: 1, charge: 1 }], reserveKWh: 1 })).toThrow('Gear is corrupt');
    expect(() => Gear.fromJSON({ packs: [], reserveKWh: T.gear.reserveKWh + 1 })).toThrow('Gear is corrupt');
  });
});
