import { describe, expect, it } from 'vitest';
import { NO_ARMS, NO_KIT, NO_STEPS } from '../../src/data/prices';
import { RESOURCES } from '../../src/data/resources';
import { HULL_IDS, HULLS, SHIP_IDS, SHIPS, type HullId } from '../../src/data/ships';
import { TUNING as T } from '../../src/data/tuning';
import { Cargo } from '../../src/game/cargo';
import { Fleet } from '../../src/game/fleet';
import { Lender, type Craft } from '../../src/game/lender';
import { Market } from '../../src/game/market';
import { STORE_ORES } from '../../src/game/oreNames';
import { handBackOffer, hullOffer, leaseOffer, type Buyer } from '../../src/game/shop';
import { waresIn } from '../../src/game/trade';
import { bodyOf, makeBodies } from '../../src/space/system';
import { trip } from '../space/pilot';

const L = T.lease, P = L.play, B = makeBodies(), S = bodyOf(B, 'station')!;
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const loadKg = (holdKg: number) => P.loads * holdKg;

/** Her round trip to the near worlds, out empty and home with the loads: minutes and t of fuel, the median. */
function flights(): { min: number; fuel: number } {
  const mins: number[] = [], fuel: number[] = [];
  for (const id of ['moon-1001', 'asteroid-1003', 'ice-1005']) for (let i = 0; i < 4; i++) {
    const w = bodyOf(B, id)!, out = trip(B, S, w, 0, i * 2300, T.voyage.cruise[0]);
    const home = trip(B, w, S, loadKg(SHIPS.basic.holdKg) / 1000, i * 2300 + 1500, T.voyage.cruise[0], T.voyage.fuel - out.burnt);
    expect([out.why, home.why]).toEqual(['there', 'there']);
    mins.push(out.min + home.min);
    fuel.push(out.burnt + home.burnt);
  }
  return { min: median(mins), fuel: median(fuel) };
}

/** cr `kg` of ore in the play's mix brings, sold at once, the median over the real months. */
function worth(kg: number): number {
  const slots = [0, 1, 2].map((t) => STORE_ORES.findIndex((id) => RESOURCES[id]?.tier === t && !RESOURCES[id].exotic) + 1), out: number[] = [];
  for (let month = 0; month < 1; month += 0.05) {
    const c = new Cargo(Infinity);
    slots.forEach((slot, t) => {
      for (let k = 0; k < Math.round((kg * P.mix[t]) / 1000); k++) c.add({ kind: 'ore', slot }, 1000);
    });
    out.push(waresIn([c], Market.begin(month), 0).reduce((s, w) => s + w.all, 0));
  }
  return median(out);
}

describe('the lease’s prices against earnings per trip (leasing design, "Prices")', () => {
  const f = flights(), tripMin = f.min + P.loads * P.loadMinutes + P.stationMinutes;
  const earn = worth(loadKg(SHIPS.basic.holdKg)), costs = f.fuel * L.fuel + P.loads * P.tanksPerLoad * L.tank, start = L.start.her + L.start.lander;
  const left = earn - costs - start;
  console.log(`a trip: ${tripMin.toFixed(1)} min (flying ${f.min.toFixed(1)}), ${f.fuel.toFixed(0)} t of fuel; brings ${earn.toFixed(0)} cr, costs ${costs.toFixed(0)} cr, the start's fee ${start} cr, left ${left.toFixed(0)} cr; hauler half ${(worth(loadKg(SHIPS.hauler.holdKg / 2)) - earn).toFixed(0)}, full ${(worth(loadKg(SHIPS.hauler.holdKg)) - earn).toFixed(0)}`);

  it('the start is paid off in about 5 hours of play', () => {
    const hours = (L.start.trips * tripMin) / 60;
    expect(hours).toBeGreaterThan(4.5);
    expect(hours).toBeLessThan(5.5);
  });
  it('the start leaves you money every trip', () => {
    expect(left).toBeGreaterThan(P.keep * earn);
  });
  it('a basic lander bought outright takes several trips’ profit', () => {
    const trips = SHIPS.basic.price / left;
    expect(trips).toBeGreaterThan(3);
    expect(trips).toBeLessThan(8);
  });
  it('the mothership costs many times a lander', () => {
    expect(HULLS.standard.price).toBeGreaterThanOrEqual(10 * SHIPS.basic.price);
    expect(HULLS.freighter.price).toBeGreaterThan(HULLS.standard.price);
    expect(HULLS.carrier.price).toBeGreaterThan(HULLS.freighter.price);
  });
  it('renting a hauler for one trip pays for itself only on a big haul', () => {
    const base = worth(loadKg(SHIPS.basic.holdKg)), half = worth(loadKg(SHIPS.hauler.holdKg / 2)) - base, full = worth(loadKg(SHIPS.hauler.holdKg)) - base;
    expect(SHIPS.hauler.rent).toBeGreaterThan(half);
    expect(SHIPS.hauler.rent).toBeLessThan(full);
  });
  it('a lease to own costs more than buying, for every craft', () => {
    for (const s of [...Object.values(SHIPS), ...Object.values(HULLS)]) expect(s.lease[0] * s.lease[1]).toBeGreaterThan(s.price);
  });
});

/** A journey with money and no contract: all it has is its own. */
function buyer(money: number): Buyer {
  const market = new Market(0), lender = new Lender();
  market.money = money;
  return { market, lender, fleet: Fleet.start(), stock: NO_KIT(), her: NO_STEPS(), hull: 'standard', jets: 0, arms: NO_ARMS(), locker: new Cargo(Infinity), newPack: () => 1, shed: () => true };
}
/** Trips paid until the lease to own on a craft makes it yours. */
function payOff(b: Buyer, c: Craft): void {
  for (let i = 0; i < 100 && b.lender.holding(c) === 'leaseToOwn'; i++) {
    b.lender.undock();
    b.lender.drawUp({ had: 0, room: 0, t: 0 }, 0);
    b.lender.pay(b.market);
  }
  expect(b.lender.holding(c)).toBe('owned');
}

describe('leasing to own and giving it back loses money', () => {
  const MONEY = 1e7;
  it.each(HULL_IDS)('the %s: leased to own, paid off and traded in', (id) => {
    const b = buyer(MONEY), other: HullId = id === 'standard' ? 'freighter' : 'standard';
    // She is in a rented hull, which counts for nothing: only what is leased here is traded.
    b.lender.take({ kind: 'her' }, HULLS[other].name, 'rented', HULLS[other].rent);
    b.hull = other;
    expect(hullOffer(b, id, 'leaseToOwn').buy()).toBe(true);
    payOff(b, { kind: 'her' });
    expect(hullOffer(b, other, 'rented').buy()).toBe(true);
    expect(b.market.money).toBeLessThan(MONEY);
  });
  it.each(SHIP_IDS)('the %s: leased to own, paid off; there is nothing to hand back for money', (id) => {
    const b = buyer(MONEY);
    expect(leaseOffer(b, id).buy()).toBe(true);
    const n = b.fleet.list.at(-1)!.n;
    payOff(b, { kind: 'shuttle', n });
    expect(handBackOffer(b, n).buy()).toBe(false);
    expect(b.market.money).toBeLessThan(MONEY);
  });
  it('a lease to own comes to 1.3 times the price, and a rent is under a lease’s fee a trip, for every craft', () => {
    for (const s of [...Object.values(SHIPS), ...Object.values(HULLS)]) {
      expect(s.lease[0] * s.lease[1], s.name).toBeCloseTo(1.3 * s.price, 6);
      expect(s.rent, s.name).toBeLessThan(s.lease[0]);
    }
  });
});
