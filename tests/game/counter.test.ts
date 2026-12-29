import { describe, expect, it } from 'vitest';
import { NO_STEPS } from '../../src/data/prices';
import { HULLS, NO_PARTS, SHIPS, shipSpec, type HullId, type ShipId } from '../../src/data/ships';
import { TUNING as T } from '../../src/data/tuning';
import { buyHullOffer, buyRentedOffer, chooseHull, giveBack, packsOffered, PAID, rentLander, takePack, tradeIn, type Desk } from '../../src/game/counter';
import { Fleet } from '../../src/game/fleet';
import { Market } from '../../src/game/market';
import { Office, packRent } from '../../src/game/office';
import { shipOffer } from '../../src/game/shop';
import { allLicences } from './allLicences';

/** A desk as a new journey has it after its first trip: the start rented, not yet paid. */
const desk = (cr = 0): Desk & { shedTo: number[] } => {
  const m = new Market(0), office = Office.start(1), shedTo: number[] = [];
  m.money = cr;
  office.backFromTrip();
  return { market: m, licences: allLicences(), fleet: Fleet.start(), office, her: NO_STEPS(), hull: 'standard' as HullId, shed: (kg) => (shedTo.push(kg), true), shedTo };
};
const now = (d: Desk) => ({ hull: d.hull, fleet: d.fleet, her: { fuel: 1, tank: 1 } });

describe('the clerk: packages (flight office design, "Renting")', () => {
  it('offers them while she is not yours and you own none of their landers', () => {
    const d = desk(99_000);
    expect(packsOffered(d)).toEqual(['start', 'hauler', 'freighter', 'carrier']);
    d.fleet.buy('hauler', 9, d.market);
    expect(packsOffered(d)).toEqual(['start']);
    d.office.own = 'standard';
    expect(packsOffered(d)).toEqual([]);
  });

  it('a package puts her hull and its landers in place of the rented ones, priced as one', () => {
    const d = desk();
    const o = takePack(d, 'freighter');
    expect([o.cost, o.why]).toEqual([packRent('freighter'), null]);
    expect(o.buy()).toBe(true);
    expect(d.hull).toBe('freighter');
    expect(d.fleet.list.map((s) => s.id)).toEqual(['hauler', 'hauler']);
    expect(d.office.rented).toEqual(d.fleet.list.map((s) => s.n));
    expect(d.office.packIn(d.hull, d.fleet)).toBe('freighter');
    expect(d.office.lines(now(d))).toEqual([{ kind: 'pack', text: 'Freighter and two haulers, rented for this trip', cr: packRent('freighter') }]);
    // What the flying lander held over the hauler's hold goes to her stores.
    expect(d.shedTo).toEqual([SHIPS.hauler.holdKg]);
  });

  it('keeps your own landers beside a package, if her bay has places', () => {
    const d = desk(99_000);
    d.fleet.buy('scout', 9, d.market);
    expect(takePack(d, 'hauler').buy()).toBe(true);
    expect(d.fleet.list.map((s) => s.id).sort()).toEqual(['hauler', 'scout']);
    d.fleet.buy('crew', 9, d.market);
    expect(takePack(d, 'start').why).toBe('Her bay would be too small for your own landers');
  });
});

describe('the clerk: craft one by one', () => {
  it('rents a lander for the trip, into a free place, and gives a rented one back', () => {
    const d = desk();
    const r = rentLander(d, 'scout');
    expect([r.cost, r.why, r.buy()]).toEqual([SHIPS.scout.rent, null, true]);
    expect(rentLander(d, 'basic').why).toBe('No place left in her bay');
    const scout = d.fleet.list.find((s) => s.id === 'scout')!.n;
    expect(giveBack(d, scout).buy()).toBe(true);
    expect(d.fleet.get(scout)).toBeUndefined();
    expect(d.office.isRented(scout)).toBe(false);
    expect(giveBack(d, 1).why).toBe('You need a lander for the flight: rent another first');
  });

  it('rents another mothership while yours stays at the station, and she is yours again for nothing', () => {
    const d = desk();
    d.office.own = 'standard';
    const c = chooseHull(d, 'carrier');
    expect([c.cost, c.why, c.buy()]).toEqual([HULLS.carrier.rent, null, true]);
    expect([d.hull, d.office.own]).toEqual(['carrier', 'standard']);
    const back = chooseHull(d, 'standard');
    expect([back.cost, back.name, back.buy()]).toEqual([0, 'Your Mothership', true]);
    expect(chooseHull(d, 'standard').why).toBe('She is this one');
  });

  it('refuses every choice once the flight is paid, until she is back', () => {
    const d = desk(1e6);
    d.office.paid = true;
    for (const o of [takePack(d, 'hauler'), rentLander(d, 'scout'), giveBack(d, 1), chooseHull(d, 'freighter'), buyHullOffer(d, 'freighter')]) expect(o.why).toBe(PAID);
  });
});

describe('what is loaded fits the lander that flies next', () => {
  /** Buys a lander of your own with one step of hold, and returns it. */
  const own = (d: Desk, id: ShipId) => {
    const s = d.fleet.buy(id, 9, d.market)!;
    s.parts.hold = 1;
    return s;
  };
  const holdOf = (id: ShipId) => shipSpec(id, { ...NO_PARTS(), hold: 1 }).holdKg;

  it('a package sheds to your own lander when that is the one that flies, its parts and all', () => {
    const d = desk(99_000), s = own(d, 'scout');
    expect(takePack(d, 'hauler').buy()).toBe(true);
    expect(d.shedTo).toEqual([holdOf('scout')]);
    expect(d.fleet.flying.n).toBe(s.n);
  });

  it('giving back the flying lander sheds to the next one, its parts and all', () => {
    const d = desk(99_000), s = own(d, 'scout');
    expect(giveBack(d, 1).buy()).toBe(true);
    expect(d.shedTo).toEqual([holdOf('scout')]);
    expect(d.fleet.flying.n).toBe(s.n);
  });

  it('nothing is shed when the flying lander stays', () => {
    const d = desk(99_000), s = own(d, 'scout');
    d.fleet.active = s.n;
    expect(takePack(d, 'hauler').buy()).toBe(true);
    expect(giveBack(d, d.office.rented[0]).buy()).toBe(true);
    expect(d.shedTo).toEqual([]);
  });

  it('with no room in her stores the choice is refused and nothing changes', () => {
    const d = desk(99_000);
    own(d, 'scout');
    d.shed = () => false;
    const before = JSON.stringify([d.fleet, d.office, d.hull]);
    for (const o of [takePack(d, 'hauler'), giveBack(d, 1)]) {
      expect(o.buy()).toBe(false);
      expect(o.why).toMatch(/hold is too small/);
    }
    expect(JSON.stringify([d.fleet, d.office, d.hull])).toBe(before);
  });
});

describe('buying outright', () => {
  it('buys a mothership at the full price; yours trades in for half of hers, never more than you paid', () => {
    expect(tradeIn('standard', 99_999)).toBe(Math.round(HULLS.standard.price * T.office.tradeIn));
    expect(tradeIn('standard', 3000)).toBe(3000);
    const d = desk(HULLS.freighter.price);
    const b = buyHullOffer(d, 'standard');
    expect([b.cost, b.buy()]).toEqual([HULLS.standard.price, true]);
    expect([d.office.own, d.office.herPaid, d.market.money]).toEqual(['standard', HULLS.standard.price, HULLS.freighter.price - HULLS.standard.price]);
    d.market.money = HULLS.freighter.price;
    const up = buyHullOffer(d, 'freighter'), worth = tradeIn('standard', HULLS.standard.price);
    expect([up.cost, up.buy()]).toEqual([HULLS.freighter.price - worth, true]);
    expect([d.hull, d.office.own, d.office.herPaid, d.market.money]).toEqual(['freighter', 'freighter', HULLS.freighter.price, worth]);
    expect(buyHullOffer(d, 'freighter').why).toBe('She is yours');
  });

  it('a rented lander can be bought at its full price, and is yours from then on', () => {
    const d = desk(SHIPS.basic.price);
    const b = buyRentedOffer(d, 1);
    expect([b.cost, b.buy(), d.market.money, d.office.isRented(1)]).toEqual([SHIPS.basic.price, true, 0, false]);
    expect(buyRentedOffer(d, 1).why).toBe('It is yours');
  });

  it('a lander can be bought with the flight paid: it is cash, and it flies too', () => {
    const d = desk(SHIPS.basic.price + SHIPS.scout.price);
    d.office.paid = true;
    expect(buyRentedOffer(d, 1).buy()).toBe(true);
    expect(shipOffer(d, 'scout').buy()).toBe(true);
    expect([d.fleet.whole.map((s) => s.id), d.office.rented, d.market.money]).toEqual([['basic', 'scout'], [], 0]);
  });
});
