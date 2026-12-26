import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Lender, TANK_KG, type Craft } from '../../src/game/lender';
import { Market } from '../../src/game/market';

const L = T.lease, NONE = { had: 700, room: 0, t: 0 };
const HER: Craft = { kind: 'her' }, ONE: Craft = { kind: 'shuttle', n: 1 }, HAUL: Craft = { kind: 'shuttle', n: 2 }, SCOUT: Craft = { kind: 'shuttle', n: 3 };
const rich = () => {
  const m = new Market(0);
  m.money = 1e9;
  return m;
};
/** One trip, paid in full. */
const paidTrip = (l: Lender, m = rich()) => {
  l.undock();
  const owned = l.drawUp(NONE, 0);
  l.pay(m);
  return owned;
};

describe('the lender’s contracts', () => {
  it('a new journey leases her and the basic lander to own in one contract, with lander tanks for the first trip', () => {
    const l = Lender.start(1);
    expect(l.contracts).toHaveLength(1);
    expect([l.holding(HER), l.holding(ONE), l.holding(HAUL)]).toEqual(['leaseToOwn', 'leaseToOwn', 'owned']);
    expect(l.fees).toBe(L.start.her + L.start.lander);
    expect(l.landerKg).toBe(L.startTanks * TANK_KG);
    expect([l.due, l.away, l.signed]).toEqual([0, false, true]);
  });

  it('bills each trip’s fees on docking; after its last trip the lease to own makes them yours', () => {
    const l = Lender.start(1);
    for (let i = 1; i < L.start.trips; i++) {
      expect(paidTrip(l)).toEqual([]);
      expect(l.bill!.lines.filter((x) => x.kind === 'fee').map((x) => x.cr)).toEqual([L.start.her, L.start.lander]);
    }
    expect(paidTrip(l)).toEqual(['The mothership', 'Basic lander']);
    expect(l.bill!.lines.map((x) => x.text)).toEqual([`The mothership, trip ${L.start.trips} of ${L.start.trips}`, `Basic lander, trip ${L.start.trips} of ${L.start.trips}`]);
    expect([l.holding(HER), l.holding(ONE), l.contracts.length]).toEqual(['owned', 'owned', 0]);
    paidTrip(l);
    expect(l.total).toBe(0);
  });

  it('rents per trip until handed back; a lease stopped or bought out ends, and nothing paid on it counts', () => {
    const l = new Lender();
    l.take(HAUL, 'Hauler', 'rented', 300);
    l.take(SCOUT, 'Scout', 'leaseToOwn', 200, 10);
    paidTrip(l);
    expect(l.total).toBe(500);
    expect(l.contractOf(SCOUT)).toMatchObject({ left: 9, of: 10 });
    l.release(SCOUT);
    l.release(HAUL);
    expect(l.contracts).toEqual([]);
    paidTrip(l);
    expect(l.total).toBe(0);
  });

  it('a part of a contract can go back alone: her part of the start, and the lander stays leased', () => {
    const l = Lender.start(1);
    l.release(HER);
    expect([l.holding(HER), l.holding(ONE), l.fees]).toEqual(['owned', 'leaseToOwn', L.start.lander]);
  });

  it('puts her fuel and the lander tanks on the bill, and asks less when you do, until you pay', () => {
    const l = new Lender();
    l.undock();
    l.drawUp({ had: 300, room: 400, t: 400 }, 2);
    expect(l.total).toBe(Math.round(400 * L.fuel) + 2 * L.tank);
    expect(l.landerKg).toBe(2 * TANK_KG);
    expect([l.setFuel(100), l.setFuel(900), l.setFuel(-5)]).toEqual([100, 400, 0]);
    expect(l.setTanks(0)).toBe(0);
    expect([l.landerKg, l.total]).toEqual([0, 0]);
    l.setFuel(400);
    l.pay(rich());
    expect(l.setFuel(0)).toBe(400);
  });

  it('charges damage to rented craft only, on the next bill and once', () => {
    const l = new Lender();
    l.take(HAUL, 'Hauler', 'rented', 300);
    l.take(SCOUT, 'Scout', 'leaseToOwn', 200, 10);
    expect(l.damaged(HAUL, 'Hauler: a bent leg', 120)).toBe(true);
    expect(l.damaged(SCOUT, 'Scout: a bent leg', 90)).toBe(false);
    paidTrip(l);
    expect(l.bill!.lines.filter((x) => x.kind === 'damage')).toEqual([{ kind: 'damage', text: 'Hauler: a bent leg', cr: 120 }]);
    paidTrip(l);
    expect(l.bill!.lines.some((x) => x.kind === 'damage')).toBe(false);
  });

  it('pays from money, no more than is due and no more than there is', () => {
    const l = new Lender(), m = new Market(0);
    l.take(HAUL, 'Hauler', 'rented', 300);
    l.undock();
    l.drawUp(NONE, 0);
    m.money = 100;
    expect([l.pay(m), l.due, m.money]).toEqual([100, 200, 0]);
    m.money = 1000;
    expect([l.pay(m), l.due, m.money]).toEqual([200, 0, 800]);
  });

  it('closes the bill on undocking; a paid one is no miss', () => {
    const l = new Lender();
    l.take(HAUL, 'Hauler', 'rented', 300);
    paidTrip(l);
    expect(l.undock()).toBe(false);
    expect([l.bill, l.away, l.debt, l.misses]).toEqual([null, true, 0, 0]);
  });
});
