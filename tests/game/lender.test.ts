import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Cargo } from '../../src/game/cargo';
import { NO_PARTS, SHIPS, tankKg } from '../../src/data/ships';
import { billLine, cover, Lender, TANK_KG, type Craft } from '../../src/game/lender';
import { Market } from '../../src/game/market';
import { ShipState } from '../../src/game/shipState';
import { legCharge } from '../../src/game/trips';
import { STORE_ORES } from '../../src/game/oreNames';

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
    // No more than the usual number aboard, counting those there were before.
    expect(l.setTanks(99)).toBe(L.keepTanks);
    l.landerKg += 0.5 * TANK_KG;
    expect(l.setTanks(99)).toBe(L.keepTanks);
    expect(l.landerKg).toBe((L.keepTanks + 0.5) * TANK_KG);
    l.landerKg -= 0.5 * TANK_KG;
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

describe('debt', () => {
  it('turns what is unpaid into debt when you go, and counts a miss: with no money and no cargo you can still go', () => {
    const l = new Lender();
    l.take(HAUL, 'Hauler', 'rented', 400);
    l.undock();
    l.drawUp(NONE, 0);
    expect(l.undock()).toBe(true);
    expect([l.away, l.debt, l.misses, l.seizeNext]).toEqual([true, 400, 1, true]);
  });

  it('adds 5% interest each trip and asks a part of the debt back; a part payment pays the new charges first', () => {
    const l = new Lender();
    l.debt = 1000;
    l.undock();
    l.drawUp(NONE, 0);
    expect(L.interest).toBe(0.05);
    const part = Math.max(L.debtLeast, Math.ceil(1000 * L.debtPart));
    expect(l.bill!.lines).toEqual([
      { kind: 'interest', text: 'Interest on 1,000 cr', cr: 50 },
      { kind: 'debt', text: 'Toward the debt of 1,000 cr', cr: part },
    ]);
    const m = new Market(0);
    m.money = 100;
    l.pay(m);
    expect(l.undock()).toBe(true);
    expect(l.debt).toBe(950);
  });

  it('a paid bill takes its part off the debt; a small debt is asked back whole', () => {
    const l = new Lender();
    l.debt = 1000;
    paidTrip(l);
    expect(l.undock()).toBe(false);
    expect(l.debt).toBe(1000 - Math.max(L.debtLeast, Math.ceil(1000 * L.debtPart)));
    l.debt = 60;
    paidTrip(l);
    l.undock();
    expect([l.debt, l.misses]).toEqual([0, 0]);
  });

  it('three misses in a row with the debt standing lose her; a payment that clears what is due ends the run', () => {
    const l = new Lender(), broke = new Market(0);
    l.take(HAUL, 'Hauler', 'rented', 400);
    const trip = (m: Market) => {
      l.drawUp(NONE, 0);
      l.pay(m);
      return l.undock();
    };
    l.undock();
    expect([trip(broke), trip(broke), l.misses]).toEqual([true, true, 2]);
    expect(trip(rich())).toBe(false);
    expect([l.misses, l.debt > 0]).toEqual([0, true]);
    trip(broke);
    trip(broke);
    expect(l.lost).toBe(false);
    trip(broke);
    expect([l.misses, l.lost]).toEqual([3, true]);
    l.debt = 0;
    expect(l.lost).toBe(false);
  });

  it('asks you to pay before you go only while money and the cargo you may sell cover what is due', () => {
    const l = new Lender();
    l.take(HAUL, 'Hauler', 'rented', 400);
    l.undock();
    l.drawUp(NONE, 0);
    expect([l.mustPay(400, 0), l.mustPay(100, 300), l.mustPay(0, 400)]).toEqual([true, true, true]);
    expect([l.mustPay(399, 0), l.mustPay(100, 299), l.mustPay(0, 0)]).toEqual([false, false, false]);
    l.bill!.paid = 400;
    expect(l.mustPay(1e9, 1e9)).toBe(false);
    l.bill = null;
    expect(l.mustPay(1e9, 1e9)).toBe(false);
  });

  it('pays money toward the debt, no more than it is or there is; a cleared debt ends the misses', () => {
    const l = new Lender(), m = new Market(0);
    l.debt = 500;
    l.misses = 3;
    l.herOwed = 100;
    m.money = 200;
    expect(l.payDebt(m)).toBe(200);
    expect([l.debt, m.money, l.misses, l.lost]).toEqual([300, 0, 3, true]);
    m.money = 1000;
    expect(l.payDebt(m)).toBe(300);
    expect([l.debt, m.money, l.misses, l.lost, l.herPaid, l.herOwed]).toEqual([0, 700, 0, false, 100, 0]);
    expect(l.payDebt(m)).toBe(0);
  });

  it('after a miss takes cargo at 60% of the day’s price, only as much as covers the debt, and gives back what is over', () => {
    const l = new Lender(), m = new Market(0), hold = new Cargo(Infinity), lander = new Cargo(Infinity), store = new Cargo(Infinity);
    const ore = { kind: 'ore' as const, slot: 1 }, tonne = m.quoteFlat(ore, 1000, 0, STORE_ORES);
    for (let i = 0; i < 3; i++) hold.add(ore, 1000);
    for (let i = 0; i < 3; i++) store.add(ore, 1000);
    lander.add({ kind: 'item', id: 'charge' }, 10);
    l.debt = tonne * L.seize * 4.5;
    l.seizeNext = true;
    const cr = l.seize([hold, lander, store], m, 0);
    expect(L.seize).toBe(0.6);
    expect([hold.kg(), store.kg(), lander.kg()]).toEqual([0, 1000, 10]);
    expect(cr).toBeCloseTo(tonne * 0.6 * 5, 6);
    expect(l.debt).toBe(0);
    expect(m.money).toBeCloseTo(tonne * 0.6 * 0.5, 6);
    expect([l.seizeNext, l.misses]).toEqual([false, 0]);
  });

  it('pays with money first, then sells cargo at the day’s price; all of it when that is not enough', () => {
    const m = new Market(0), c = new Cargo(Infinity), ore = { kind: 'ore' as const, slot: 1 };
    for (let i = 0; i < 10; i++) c.add(ore, 1000);
    m.money = 10;
    const some = cover(m.money + 5, [c], m, 0);
    expect(some).toBeGreaterThan(0);
    expect(c.kg()).toBeLessThan(10_000);
    expect(c.kg()).toBeGreaterThan(0);
    cover(1e9, [c], m, 0);
    expect(c.kg()).toBe(0);
  });

  it('says in the corner of a journey from before leasing that it signs at its next dock', () => {
    expect(billLine(Lender.present(true), false)).toEqual({ text: 'You sign the lease at your next dock', warn: false });
    expect(billLine(Lender.present(false), true)).toEqual({ text: 'You sign the lease at your next dock', warn: false });
    expect(billLine(new Lender(), false)).toBeNull();
  });

  it('says in the corner what the next bill is and where it is due, and turns red after a miss', () => {
    const l = Lender.start(1);
    expect(billLine(l, false)).toEqual({ text: `Next bill ${(L.start.her + L.start.lander).toLocaleString('en-US')} cr and fuel, due at the station`, warn: false });
    l.undock();
    l.drawUp(NONE, 0);
    expect(billLine(l, true)!.text).toBe(`Bill due now: ${(L.start.her + L.start.lander).toLocaleString('en-US')} cr`);
    l.undock();
    expect(billLine(l, false)).toMatchObject({ warn: true });
    expect(billLine(l, false)!.text).toContain(`missed 1: ${L.misses - 1} more and the lender takes her`);
  });
});

describe('the lender’s small change', () => {
  const owing = () => {
    const l = new Lender();
    l.take(HAUL, 'Hauler', 'rented', 300);
    l.undock();
    l.drawUp(NONE, 0);
    return l;
  };

  it('writes off a shortfall under 1 cr: nothing due, no miss, no debt', () => {
    const l = owing(), m = new Market(0);
    m.money = 299.5;
    l.pay(m);
    expect(l.due).toBe(0);
    expect(billLine(l, true)).toEqual({ text: 'Bill paid', warn: false });
    expect(l.undock()).toBe(false);
    expect([l.debt, l.misses, l.seizeNext]).toEqual([0, 0, false]);
  });

  it('counts a shortfall of 1 cr as a miss', () => {
    const l = owing(), m = new Market(0);
    m.money = 299;
    l.pay(m);
    expect([l.due, l.undock(), l.debt]).toEqual([1, true, 1]);
  });

  it('writes off a debt under 1 cr left after taking cargo, and takes no lump for it', () => {
    const l = new Lender(), m = new Market(0), hold = new Cargo(Infinity), ore = { kind: 'ore' as const, slot: 1 };
    hold.add(ore, 1000);
    hold.add(ore, 1000);
    l.debt = m.quoteFlat(ore, 1000, 0, STORE_ORES) * L.seize + 0.5;
    l.misses = 1;
    l.seize([hold], m, 0);
    expect([hold.kg(), l.debt, l.misses]).toEqual([1000, 0, 0]);
  });

  it('leaves out an interest line that rounds to nothing', () => {
    const l = new Lender();
    l.debt = 6;
    l.undock();
    l.drawUp(NONE, 0);
    expect(l.bill!.lines.map((x) => [x.kind, x.cr])).toEqual([['debt', 6]]);
  });

  it('signs the start for no craft already under contract: one rented stays rented, and with none left nothing is signed', () => {
    const l = new Lender();
    l.signed = false;
    l.take(ONE, 'Basic lander', 'rented', 150);
    l.sign(1);
    expect(l.signed).toBe(true);
    expect(l.contracts.map((k) => [k.how, k.parts.map((p) => p.craft.kind)])).toEqual([['rented', ['shuttle']], ['leaseToOwn', ['her']]]);
    const m = new Lender();
    m.take(HER, 'Freighter', 'rented', 4000);
    m.take(ONE, 'Basic lander', 'rented', 150);
    m.sign(1);
    expect(m.contracts.map((k) => k.how)).toEqual(['rented', 'rented']);
    // No lander to sign for at all.
    const n = new Lender();
    n.sign(null);
    expect(n.contracts.map((k) => k.parts.map((p) => p.craft.kind))).toEqual([['her']]);
  });

  it('refuses a second contract on a craft, and a lease to own without its trips', () => {
    const l = Lender.start(1);
    expect(() => l.take(HER, 'The mothership', 'rented', 300)).toThrow('already');
    expect(() => l.take(ONE, 'Basic lander', 'leaseToOwn', 60, 10)).toThrow('already');
    for (const trips of [undefined, 0, -1, 2.5]) expect(() => l.take(SCOUT, 'Scout', 'leaseToOwn', 200, trips)).toThrow('trips');
    expect(l.contracts).toHaveLength(1);
  });
});

describe('the lender saved', () => {
  it('comes back the same, open bill, debt, misses and all', () => {
    const l = Lender.start(1);
    l.take(HAUL, 'Hauler', 'rented', 300);
    l.damaged(HAUL, 'Hauler: a bent leg', 75);
    l.debt = 420;
    l.misses = 2;
    l.seizeNext = true;
    l.undock();
    l.drawUp({ had: 100, room: 600, t: 600 }, 2);
    const back = Lender.fromJSON(JSON.parse(JSON.stringify(l.toJSON())));
    expect(back).toEqual(l);
    back.take(SCOUT, 'Scout', 'rented', 10);
    expect(back.contracts.at(-1)!.id).toBeGreaterThan(Math.max(...l.contracts.map((k) => k.id)));
  });

  it('refuses one that makes no sense', () => {
    const j = Lender.start(1).toJSON() as Record<string, unknown>;
    for (const bad of [{ debt: -1 }, { misses: 1.5 }, { contracts: [{ id: 1, how: 'stolen', parts: [], left: 0, of: 0 }] }, { landerKg: 'lots' }, { bill: { lines: [{ kind: 'gift', text: '', cr: 1 }], paid: 0, fuel: { had: 0, room: 0, t: 0 }, tanks: 0 } }])
      expect(() => Lender.fromJSON({ ...j, ...bad })).toThrow('Lender is corrupt');
  });
});

describe('lander fuel', () => {
  it('fills a shuttle from the tanks aboard, as far as they go; with none it is not filled', () => {
    const l = new Lender(), big = tankKg(SHIPS.hauler);
    l.landerKg = TANK_KG;
    expect(tankKg(SHIPS.basic)).toBe(TANK_KG);
    expect(l.fill(0.5, TANK_KG)).toBe(1);
    expect(l.landerKg).toBe(TANK_KG / 2);
    expect(l.fill(0, big)).toBeCloseTo(TANK_KG / 2 / big, 9);
    expect([l.landerKg, l.fill(0.2, TANK_KG)]).toEqual([0, 0.2]);
    l.drain(0.25, big);
    expect(l.landerKg).toBeCloseTo(0.25 * big, 9);
  });
});

describe('a tank that is a whole one but for rounding', () => {
  it('can be taken off the bill, and counts as aboard', () => {
    const l = new Lender();
    l.drawUp({ had: 700, room: 0, t: 0 }, 2);
    l.landerKg = 2 * TANK_KG - 1e-7;
    expect(l.setTanks(0)).toBe(0);
  });
});

describe('damage to a rented ship', () => {
  it('a rented ship’s damage reaches the bill even after its state is renewed', () => {
    const l = new Lender(), s = new ShipState({ x: 0, y: 0, z: 0 });
    l.take(HAUL, 'Hauler', 'rented', 300);
    s.become('hauler', NO_PARTS());
    s.bent = 1;
    l.damaged(HAUL, 'Hauler: a bent leg', legCharge('hauler'));
    s.renew();
    expect(s.bent).toBe(-1);
    l.undock();
    l.drawUp(NONE, 0);
    expect(l.bill!.lines).toContainEqual({ kind: 'damage', text: 'Hauler: a bent leg', cr: legCharge('hauler') });
    expect(legCharge('hauler')).toBe(Math.round(SHIPS.hauler.price * T.lease.legMend));
  });
});
