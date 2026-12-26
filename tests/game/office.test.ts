import { describe, expect, it } from 'vitest';
import { HULLS, SHIPS } from '../../src/data/ships';
import { TUNING as T } from '../../src/data/tuning';
import { Fleet } from '../../src/game/fleet';
import { Market } from '../../src/game/market';
import { Office, PACK_IDS, PACKS, packRent, TANK_KG, type FlightNow } from '../../src/game/office';

const O = T.office;
const money = (cr: number) => {
  const m = new Market(0);
  m.money = cr;
  return m;
};
/** The start as a new journey has it: her and basic lander 1 rented as the start's package, the usual tanks aboard, her tank `fuel` of 700 t. */
const start = (fuel = 700) => {
  const o = new Office(), fleet = Fleet.start();
  o.rentIn(1);
  o.pack = 'start';
  o.landerKg = O.keepTanks * TANK_KG;
  const f: FlightNow = { hull: 'standard', fleet, her: { fuel, tank: 700 } };
  return { o, f, fleet };
};

describe('the flight office’s packages (flight office design, "Renting")', () => {
  it('rents four, each a tenth under its parts', () => {
    expect(PACK_IDS).toEqual(['start', 'hauler', 'freighter', 'carrier']);
    expect(PACKS.start).toEqual({ name: 'The start', her: 'standard', landers: ['basic'] });
    expect(PACKS.carrier).toEqual({ name: 'Carrier, crew ship and two haulers', her: 'carrier', landers: ['crew', 'hauler', 'hauler'] });
    expect(O.packOff).toBe(0.1);
    for (const id of PACK_IDS) {
      const parts = HULLS[PACKS[id].her].rent + PACKS[id].landers.reduce((s, l) => s + SHIPS[l].rent, 0);
      expect(packRent(id), id).toBe(Math.round(parts * (1 - O.packOff)));
    }
  });
});

describe('what a flight costs', () => {
  it('the start: its package, and nothing more with her tank full and the usual tanks aboard', () => {
    const { o, f } = start();
    expect(o.lines(f)).toEqual([{ kind: 'pack', text: 'The start, rented for this trip', cr: packRent('start') }]);
    expect(o.total(f)).toBe(packRent('start'));
  });

  it('a lander rented beside the package is a line of its own', () => {
    const { o, f, fleet } = start();
    o.rentIn(fleet.take('scout', 9)!.n);
    expect(o.lines(f).map((l) => [l.kind, l.cr])).toEqual([['pack', packRent('start')], ['lander', SHIPS.scout.rent]]);
  });

  it('prices each craft on its own once the package is not whole: another hull, its lander yours, or her yours', () => {
    const { o, f } = start();
    expect(o.lines({ ...f, hull: 'freighter' }).map((l) => [l.kind, l.text, l.cr])).toEqual([
      ['her', 'Freighter, rented for this trip', HULLS.freighter.rent], ['lander', 'Basic lander, rented for this trip', SHIPS.basic.rent],
    ]);
    o.goBack(1);
    expect(o.lines(f)).toEqual([{ kind: 'her', text: 'Mothership, rented for this trip', cr: HULLS.standard.rent }]);
    o.own = 'standard';
    expect(o.lines(f)).toEqual([]);
    expect(o.packIn(f.hull, f.fleet)).toBeNull();
  });

  it('leaves a wrecked rental out of the rent', () => {
    const { o, f, fleet } = start();
    const h = fleet.take('hauler', 9)!;
    o.rentIn(h.n);
    h.wrecked = true;
    expect(o.rentedKinds(fleet)).toEqual(['basic']);
    expect(o.total(f)).toBe(packRent('start'));
  });

  it('fills her tank unless asked for less; asked full, a bigger tank is filled too', () => {
    const { o, f } = start(300);
    expect(o.fuelT(f)).toBe(400);
    expect(o.lines(f)).toContainEqual({ kind: 'fuel', text: '400 t of fuel for her tank', cr: Math.round(400 * O.fuel) });
    expect([o.setFuel(100, f), o.setFuel(900, f), o.setFuel(-5, f)]).toEqual([100, 400, 0]);
    expect(o.lines(f).some((l) => l.kind === 'fuel')).toBe(false);
    o.setFuel(400, f);
    expect(o.fuelT({ ...f, her: { fuel: 300, tank: 900 } })).toBe(600);
    o.setFuel(200, f);
    expect(o.fuelT({ ...f, her: { fuel: 300, tank: 900 } })).toBe(200);
    expect(o.fuelT({ ...f, her: { fuel: 300, tank: 450 } })).toBe(150);
  });

  it('tops the lander tanks up to the usual number, or fewer', () => {
    const { o, f } = start();
    o.landerKg = TANK_KG;
    expect(o.mostTanks).toBe(O.keepTanks - 1);
    expect([o.setTanks(9), o.setTanks(-1), o.setTanks(1)]).toEqual([O.keepTanks - 1, 0, 1]);
    expect(o.lines(f)).toContainEqual({ kind: 'tanks', text: '1 lander tank', cr: O.tank });
    o.setTanks(2);
    expect(o.lines(f)).toContainEqual({ kind: 'tanks', text: '2 lander tanks', cr: 2 * O.tank });
  });

  it('is paid all at once from money, or not at all; the tanks go aboard, the fuel is handed over, and what was owed is cleared', () => {
    const { o, f } = start(300);
    o.landerKg = 0;
    o.setTanks(2);
    o.owed.push({ kind: 'damage', text: 'Hauler: a bent leg', cr: 400 });
    const cr = o.total(f);
    expect(cr).toBe(packRent('start') + Math.round(400 * O.fuel) + 2 * O.tank + 400);
    const m = money(cr - 1);
    expect(o.pay(m, f)).toBeNull();
    expect([m.money, o.paid, o.landerKg, o.owed.length]).toEqual([cr - 1, false, 0, 1]);
    m.money = cr + 5;
    expect(o.pay(m, f)).toEqual({ cr, fuel: 400 });
    expect([m.money, o.paid, o.landerKg, o.tanks, o.owed]).toEqual([5, true, 2 * TANK_KG, 0, []]);
    expect(o.pay(m, f)).toEqual({ cr: 0, fuel: 0 });
    expect(m.money).toBe(5);
  });
});
