import { describe, expect, it } from 'vitest';
import { HULLS, SHIPS } from '../../src/data/ships';
import { TUNING as T } from '../../src/data/tuning';
import { Fleet } from '../../src/game/fleet';
import { Market } from '../../src/game/market';
import { cannotFly, cheapestFlight, cheapestLander, flightLine, Office, OUT_OF_MONEY, PACK_IDS, PACKS, packRent, rescue, TANK_KG, type FlightNow } from '../../src/game/office';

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

describe('the office between trips', () => {
  it('owes damage only for rented shuttles, paid with the next flight', () => {
    const { o, f, fleet } = start();
    const mine = fleet.buy('scout', 9, money(9000))!;
    expect(o.damaged(mine.n, 'Scout: a bent leg', 165)).toBe(false);
    expect(o.damaged(1, 'Basic lander: a bent leg', 100)).toBe(true);
    expect(o.owed).toEqual([{ kind: 'damage', text: 'Basic lander: a bent leg', cr: 100 }]);
    expect(o.total(f)).toBe(packRent('start') + 100);
  });

  it('fills a shuttle from the tanks aboard and takes back what is left in it', () => {
    const o = new Office();
    o.landerKg = 500;
    expect(o.fill(0.5, 400)).toBe(1);
    expect(o.landerKg).toBe(300);
    expect(o.fill(0, 1000)).toBeCloseTo(0.3);
    expect(o.landerKg).toBe(0);
    o.drain(0.25, 400);
    expect(o.landerKg).toBe(100);
  });

  it('a trip begins on undocking and, back, the flight is to be paid again with the same choice', () => {
    const { o, f } = start();
    o.paid = true;
    o.setFuel(0, f);
    o.undock();
    expect([o.away, o.near]).toEqual([true, true]);
    o.landerKg = 0.4 * TANK_KG;
    o.backFromTrip();
    expect([o.away, o.near, o.paid, o.full, o.tanks]).toEqual([false, false, false, true, T.office.keepTanks]);
    expect([o.rented, o.pack]).toEqual([[1], 'start']);
  });
});

describe('the office in a save', () => {
  it('keeps all it holds', () => {
    const o = Office.start(1);
    o.own = 'freighter';
    o.herPaid = 12_000;
    o.rentIn(3);
    o.owed.push({ kind: 'damage', text: 'Hauler: wrecked', cr: 2667 });
    o.full = false;
    o.fuel = 120;
    o.tanks = 2;
    o.undock();
    const back = Office.fromJSON(JSON.parse(JSON.stringify(o.toJSON())));
    expect(back).toEqual(o);
  });

  it('refuses what it cannot be', () => {
    const good = Office.start(1).toJSON() as Record<string, unknown>;
    for (const bad of [null, 3, { ...good, own: 'barge' }, { ...good, rented: [1.5] }, { ...good, pack: 'all' }, { ...good, landerKg: -1 }, { ...good, owed: [{ kind: 'fee', text: 'x', cr: 1 }] }, { ...good, paid: 'yes' }]) {
      expect(() => Office.fromJSON(bad), JSON.stringify(bad)).toThrow('Office is corrupt');
    }
  });

  it('a new journey: the start rented and its first flight paid, with tanks aboard', () => {
    const o = Office.start(4);
    expect([o.own, o.rented, o.pack, o.paid, o.landerKg]).toEqual([null, [4], 'start', true, T.office.startTanks * TANK_KG]);
  });

  it('a journey from before leasing: she is yours, so are its shuttles, and its flight is to be paid unless she is away', () => {
    const o = Office.owner('standard', false);
    expect([o.own, o.herPaid, o.rented, o.paid, o.away, o.landerKg]).toEqual(['standard', 0, [], false, false, T.office.startTanks * TANK_KG]);
    expect([Office.owner('standard', true).paid, Office.owner('standard', true).away]).toEqual([true, true]);
  });

  it('a journey from the leasing build: leases to own become yours, rentals end as the next choice, debt and misses go', () => {
    const lender = {
      contracts: [
        { id: 1, how: 'leaseToOwn', left: 4, of: 6, parts: [{ craft: { kind: 'her' }, name: 'The mothership', fee: 392 }, { craft: { kind: 'shuttle', n: 1 }, name: 'Basic lander', fee: 98 }] },
        { id: 2, how: 'rented', left: 0, of: 0, parts: [{ craft: { kind: 'shuttle', n: 2 }, name: 'Hauler', fee: 610 }] },
      ],
      debt: 900, misses: 2, bill: null, away: false, near: false, signed: true, seizeNext: false, charges: [], landerKg: 650, herPaid: 784, herOwed: 0, next: 3,
    };
    const o = Office.fromLender(lender, 'standard', [1, 2], false);
    expect([o.own, o.herPaid, o.rented, o.pack, o.landerKg, o.paid, o.owed]).toEqual(['standard', 784, [2], null, 650, false, []]);
    const rentedHer = { ...lender, contracts: [{ id: 3, how: 'rented', left: 0, of: 0, parts: [{ craft: { kind: 'her' }, name: 'Freighter', fee: 4120 }] }], away: true };
    const away = Office.fromLender(rentedHer, 'freighter', [1, 2], true);
    expect([away.own, away.rented, away.paid, away.away, away.near]).toEqual([null, [], true, true, false]);
    // Unsigned (a journey from before leasing that never docked in the leasing build): yours, as older ones are.
    expect(Office.fromLender({ ...lender, contracts: [], signed: false }, 'standard', [1], false).own).toBe('standard');
    // A shuttle no longer in the fleet is not rented.
    expect(Office.fromLender(lender, 'standard', [1], false).rented).toEqual([]);
  });
});

describe('the end: no flight can be paid for (flight office design, "The end")', () => {
  const cheapRent = () => Math.min(packRent('start'), Math.min(...Object.values(HULLS).map((h) => h.rent)) + Math.min(...Object.values(SHIPS).map((s) => s.rent)));

  it('the cheapest flight: the cheapest way to her and a lander, fuel for the nearest world, one lander tank, what is owed', () => {
    const { o, f } = start(0);
    o.landerKg = 0;
    expect(cheapestFlight(o, f)).toBe(cheapRent() + Math.round(O.leastFuel * O.fuel) + O.tank);
    o.landerKg = TANK_KG;
    expect(cheapestFlight(o, { ...f, her: { fuel: 2000, tank: 2000 } })).toBe(cheapRent());
    o.owed.push({ kind: 'damage', text: 'Basic lander: wrecked', cr: 667 });
    expect(cheapestFlight(o, { ...f, her: { fuel: 2000, tank: 2000 } })).toBe(cheapRent() + 667);
  });

  it('what is yours costs nothing: your mothership, and a whole lander that is not rented', () => {
    const { o, f, fleet } = start(2000);
    o.landerKg = TANK_KG;
    o.own = 'standard';
    expect(cheapestFlight(o, { ...f, her: { fuel: 2000, tank: 2000 } })).toBe(Math.min(...Object.values(SHIPS).map((s) => s.rent)));
    fleet.buy('scout', 9, money(9000));
    expect(cheapestFlight(o, { ...f, her: { fuel: 2000, tank: 2000 } })).toBe(0);
  });

  it('is the end when money and all you may sell fall short of it', () => {
    const { o, f } = start(0);
    o.landerKg = 0;
    const need = cheapestFlight(o, f);
    expect(OUT_OF_MONEY).toBe('Out of money: no flight can be paid for.');
    expect(cannotFly(o, f, need - 10, 9)).toBe(true);
    expect(cannotFly(o, f, need - 10, 10)).toBe(false);
  });
});

describe('a wreck far from home', () => {
  it('rents the cheapest lander for the rest of the trip, when no other flies', () => {
    const { o, fleet } = start();
    fleet.wreck();
    const got = rescue(o, fleet)!;
    expect(fleet.get(got.n)!.id).toBe(cheapestLander());
    expect(got.cr).toBe(SHIPS[cheapestLander()].rent);
    expect([o.isRented(got.n), fleet.flying.n]).toEqual([true, got.n]);
  });
});

describe('the corner line in the bay', () => {
  it('says whether the flight is paid', () => {
    const o = new Office();
    expect(flightLine(o, 400)).toEqual({ text: 'Pay for the flight at the office', paid: false });
    o.paid = true;
    expect(flightLine(o, 0)).toEqual({ text: 'Flight paid', paid: true });
  });
});
