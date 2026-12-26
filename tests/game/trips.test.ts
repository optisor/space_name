import { describe, expect, it, vi } from 'vitest';
import { herFrame, NO_ARMS, NO_KIT, NO_STEPS } from '../../src/data/prices';
import { HULLS, NO_PARTS, rebuildCost, SHIPS, shipSpec, tankKg } from '../../src/data/ships';
import { TUNING as T } from '../../src/data/tuning';
import { Cargo } from '../../src/game/cargo';
import { decodeJourney } from '../../src/game/journey';
import { journeyOf } from './journeyWorld';
import { Fleet } from '../../src/game/fleet';
import { Lender, TANK_KG } from '../../src/game/lender';
import { Laws } from '../../src/game/laws';
import { Market } from '../../src/game/market';
import { Memory } from '../../src/game/memory';
import { STORE_ORES } from '../../src/game/oreNames';
import { GameSession } from '../../src/game/session';
import { handBackOffer, hullOffer, leaseOffer, rentOffer, shipOffer } from '../../src/game/shop';
import { ShipState } from '../../src/game/shipState';
import { dockFromTrip, firstLander, legCharge, LENDER_TOOK, wreckCharge, type TripWorld } from '../../src/game/trips';
import { NO_HANDS, Voyage } from '../../src/space/voyage';
import { credits } from '../../src/game/trade';

/** A trip's end with her tank full and the usual lander tanks aboard, so that no fuel line is added unless a test asks for one. */
const world = (lender: Lender, money = 0): TripWorld & { hold: Cargo } => {
  const market = new Market(0), hold = new Cargo(Infinity);
  market.money = money;
  lender.landerKg = T.lease.keepTanks * TANK_KG;
  return { lender, market, fleet: Fleet.start(), cargo: [hold], hold, clock: 0, her: { fuel: 700, tank: 700 } };
};

describe('a trip ends at the dock', () => {
  it('draws the bill up once per trip, however often the station is shown', () => {
    const w = world(Lender.start(1));
    expect(dockFromTrip(w)).toBeNull();
    w.lender.undock();
    const d = dockFromTrip(w)!;
    expect(d.lost).toBe(false);
    expect(d.warn).toBe(false);
    expect(d.notes.at(-1)).toBe(`The bill: ${(T.lease.start.her + T.lease.start.lander).toLocaleString('en-US')} cr, due before you undock`);
    expect(dockFromTrip(w)).toBeNull();
  });

  it('the present journey signs at its next dock for her and its first basic lander; bought shuttles stay its own', () => {
    const w = world(Lender.present(true), 1e6);
    w.fleet.buy('basic', 5, w.market);
    w.fleet.buy('hauler', 5, w.market);
    const d = dockFromTrip(w)!;
    expect(d.notes).toContain('You signed the lease to own for her and the basic lander');
    expect(w.lender.holding({ kind: 'shuttle', n: firstLander(w.fleet)! })).toBe('leaseToOwn');
    expect(firstLander(w.fleet)).toBe(1);
    expect(w.fleet.list.slice(1).map((s) => w.lender.holding({ kind: 'shuttle', n: s.n }))).toEqual(['owned', 'owned']);
    // Its first bill has no fees: the trip just made was its own.
    expect(w.lender.bill!.lines.some((l) => l.kind === 'fee')).toBe(false);
    w.lender.undock();
    expect(dockFromTrip(w)!.notes).not.toContain('You signed the lease to own for her and the basic lander');
  });

  it('the present journey signs for no shuttle it already rents: the first basic lander of its own, else the first of its own', () => {
    const w = world(Lender.present(true), 1e6), l = w.lender;
    const rented = w.fleet.take('basic', 5)!;
    l.take({ kind: 'shuttle', n: rented.n }, 'Basic lander', 'rented', 150);
    w.fleet.remove(1);
    w.fleet.buy('hauler', 5, w.market);
    const own = w.fleet.list.find((s) => s.id === 'hauler')!;
    const free = (n: number) => l.holding({ kind: 'shuttle', n }) === 'owned';
    expect(firstLander(w.fleet, free)).toBe(own.n);
    dockFromTrip(w);
    expect([l.holding({ kind: 'shuttle', n: rented.n }), l.holding({ kind: 'shuttle', n: own.n }), l.holding({ kind: 'her' })]).toEqual(['rented', 'leaseToOwn', 'leaseToOwn']);
    // With every shuttle under contract there is none to sign for.
    expect(firstLander(w.fleet, () => false)).toBeNull();
  });

  it('after a miss the lender takes cargo before the bill; three misses with the debt standing end the journey', () => {
    const l = new Lender(), w = world(l);
    l.debt = 50;
    l.misses = 2;
    l.seizeNext = true;
    l.away = true;
    w.hold.add({ kind: 'ore', slot: 1 }, 1000);
    const worth = w.market.quoteFlat({ kind: 'ore', slot: 1 }, 1000, 0, STORE_ORES) * 0.6;
    const d = dockFromTrip(w)!;
    expect(d.lost).toBe(false);
    // Cargo taken is bad news, shown as a warning.
    expect(d.warn).toBe(true);
    expect(l.debt).toBeCloseTo(Math.max(0, 50 - worth), 6);
    l.debt = 5000;
    l.misses = 3;
    l.away = true;
    expect(dockFromTrip(w)).toMatchObject({ lost: true });
    expect(LENDER_TOOK).toBe('The lender took the mothership.');
  });

  it('at the third miss, money pays the debt before the lender looks: you keep her when your money clears it', () => {
    const l = new Lender(), w = world(l, 6000);
    l.debt = 5000;
    l.misses = 3;
    l.seizeNext = true;
    l.away = true;
    const d = dockFromTrip(w)!;
    expect(d.lost).toBe(false);
    expect([l.debt, l.misses, w.market.money]).toEqual([0, 0, 1000]);
    expect(d.notes).toContain('Your money paid 5,000 cr of the debt');
    // Not enough money: she is still lost.
    const k = new Lender(), v = world(k, 100);
    k.debt = 5000;
    k.misses = 3;
    k.away = true;
    expect(dockFromTrip(v)).toMatchObject({ lost: true });
  });

  it('before the third miss, money stays yours at the dock: the bill asks its part of the debt', () => {
    const l = new Lender(), w = world(l, 6000);
    l.debt = 5000;
    l.misses = 1;
    l.away = true;
    dockFromTrip(w);
    expect([l.debt, w.market.money]).toEqual([5000, 6000]);
  });

  it('says what a lease to own made yours', () => {
    const l = Lender.start(1), w = world(l, 1e9);
    l.contracts[0].left = 1;
    l.undock();
    expect(dockFromTrip(w)!.notes).toContain('The mothership and Basic lander are yours now');
  });
});

describe('wrecked rentals', () => {
  it('a wrecked rental is billed at the rebuild price and handed back on the bill: you do not keep the wreck', () => {
    const l = new Lender(), w = world(l, 1e6);
    const s = w.fleet.take('hauler', 5)!;
    l.take({ kind: 'shuttle', n: s.n }, 'Hauler', 'rented', 300);
    w.fleet.active = s.n;
    w.fleet.wreck();
    l.damaged({ kind: 'shuttle', n: s.n }, 'Hauler: wrecked', wreckCharge('hauler', s.parts));
    l.away = true;
    const d = dockFromTrip(w)!;
    expect(d.notes).toContain('The wrecked Hauler went back to the lender');
    expect(l.bill!.lines.filter((x) => x.kind !== 'fuel' && x.kind !== 'tanks').map((x) => x.cr)).toEqual([300, rebuildCost('hauler', s.parts)]);
    expect([w.fleet.get(s.n), l.contracts]).toEqual([undefined, []]);
  });
});

describe('her tank on the bill', () => {
  it('fills her tank on docking and puts it on the bill; you can ask for less, down to what she came with', () => {
    const w = world(new Lender());
    w.her.fuel = 500;
    w.lender.away = true;
    const d = dockFromTrip(w)!;
    expect(d.fuel).toBe(200);
    expect(w.lender.bill!.lines.find((l) => l.kind === 'fuel')).toEqual({ kind: 'fuel', text: '200 t of fuel for her tank', cr: Math.round(200 * T.lease.fuel) });
    expect(w.lender.setFuel(50)).toBe(50);
  });
  it('fills an empty tank, and says on arrival how much went in', () => {
    const w = world(new Lender());
    w.her.fuel = 0;
    w.lender.away = true;
    const d = dockFromTrip(w)!;
    expect(d.fuel).toBe(700);
    expect(d.notes).toContain('700 t of fuel put in');
  });
  it('says nothing of fuel when none went in', () => {
    const w = world(new Lender());
    w.lender.away = true;
    expect(dockFromTrip(w)!.notes.join()).not.toContain('put in');
  });
});

describe('lander tanks on the bill', () => {
  it('tops the lander tanks up to the usual number on the bill; you can ask for fewer', () => {
    const l = new Lender(), w = world(l);
    l.landerKg = TANK_KG;
    l.away = true;
    dockFromTrip(w);
    expect(l.bill!.tanks).toBe(T.lease.keepTanks - 1);
    expect(l.landerKg).toBe(T.lease.keepTanks * TANK_KG);
    expect(l.setTanks(0)).toBe(0);
    expect(l.landerKg).toBe(TANK_KG);
  });
});

describe('rounding in the tanks aboard', () => {
  it('buys none for a tank short only by rounding', () => {
    const l = new Lender(), w = world(l);
    l.landerKg = T.lease.keepTanks * TANK_KG - 1e-7;
    l.away = true;
    dockFromTrip(w);
    expect(l.bill!.tanks).toBe(0);
  });
});

describe('going straight back is no trip', () => {
  it('ends it with no bill, no signing and no seizure, and the next trip is billed as usual', () => {
    const l = Lender.present(false), w = world(l);
    l.undock();
    l.near = true;
    l.seizeNext = true;
    l.debt = 50;
    w.hold.add({ kind: 'ore', slot: 1 }, 1000);
    expect(dockFromTrip(w)).toBeNull();
    expect([l.away, l.near, l.bill, l.signed, l.seizeNext, l.debt, w.hold.kg()]).toEqual([false, false, null, false, true, 50, 1000]);
    l.undock();
    expect(dockFromTrip(w)).not.toBeNull();
  });

  it('takes cargo before the bill, so the bill asks nothing of a debt the cargo paid', () => {
    const l = new Lender(), w = world(l);
    l.debt = 2;
    l.seizeNext = true;
    l.away = true;
    w.hold.add({ kind: 'ore', slot: 1 }, 1000);
    dockFromTrip(w);
    expect([l.debt, l.bill!.lines]).toEqual([0, []]);
  });
});

/** A session with only what undocking and docking touch, its mothership at the dock. */
function session() {
  const y = new Voyage([], () => 0, 0), memory = new Memory(), market = new Market(0);
  const s: GameSession = Object.create(GameSession.prototype);
  Object.assign(s, {
    voyage: y, time: 0, over: false, memory, market, laws: new Laws(memory, market), ship: Object.assign(new ShipState({ x: 0, y: 0, z: 0 }), { leg: { kind: 'away' } }), lender: Lender.start(1), fleet: Fleet.start(),
    stores: new Cargo(Infinity), lander: { hold: new Cargo(Infinity) }, station: new Cargo(Infinity), life: () => ({ rent: () => 0 }), tend: () => {}, saveNow: vi.fn(), onMessage: vi.fn(), onHull: () => {},
  });
  /** What the flying screen does each frame: it asks for her, then steps her. */
  const step = (dt = 0.1) => s.mothership.step(dt, NO_HANDS);
  const off = () => {
    s.undock();
    s.mothership.leave();
    step();
  };
  const farOff = () => {
    y.p.x += y.station.cap * 3;
    step();
    step();
  };
  /** `wait`: s until the tug has her; the real wait is long enough to drift out of the station's space. */
  const tugHome = (wait = 5) => {
    y.callTug();
    y.tug = wait;
    for (let i = 0; i < 10_000 && y.mode === 'fly'; i++) step(1);
    expect(y.mode).toBe('dock');
  };
  return { s, y, step, off, farOff, tugHome };
}

describe('the session’s trips', () => {
  it('does not undock while money and cargo cover the bill; it does when they cannot, as a miss', () => {
    const { s, y } = session();
    s.lender.away = true;
    s.docked();
    const due = s.lender.due;
    expect(due).toBeGreaterThan(0);
    s.market.money = due;
    expect(s.undock()).toBe(false);
    expect([y.mode, s.lender.bill !== null, s.lender.misses]).toEqual(['dock', true, 0]);
    s.market.money = 0;
    s.station.add({ kind: 'ore', slot: 1 }, 1e6);
    expect(s.billWorth()).toBeGreaterThan(due);
    expect(s.undock()).toBe(false);
    s.station.takeAt(0, s.station.stacks[0].count);
    s.market.money = due - 10;
    expect(s.undock()).toBe(true);
    expect([s.lender.bill, s.lender.misses]).toEqual([null, 1]);
  });

  it('undocks with nothing due, whatever her tank or the lander tanks', () => {
    const { s } = session();
    s.lender.landerKg = 0;
    expect(s.undock()).toBe(true);
    expect(s.lender.away).toBe(true);
  });

  it('bills nothing when she goes straight back to the dock', () => {
    const { s, y, step, off } = session();
    off();
    expect(y.goBack()).toBe(true);
    y.skip();
    step();
    expect(y.mode).toBe('dock');
    expect(s.docked().text).toBe('');
    expect([s.lender.away, s.lender.near, s.lender.bill]).toEqual([false, false, null]);
    expect(s.lender.contracts[0].left).toBe(T.lease.start.trips);
  });

  it('bills nothing when the tug has her before she left the station’s space, saved and read back or not', () => {
    const { s, off, tugHome } = session();
    off();
    s.lender = Lender.fromJSON(JSON.parse(JSON.stringify(s.lender.toJSON())));
    tugHome();
    expect(s.docked().text).toBe('');
    expect(s.lender.bill).toBeNull();
  });

  it('bills the trip once she was out of the station’s space, however she comes back', () => {
    const { s, off, farOff, tugHome } = session();
    off();
    farOff();
    tugHome();
    expect(s.docked().text).toContain('The bill: ');
    expect(s.docked().text).toBe('');
  });

  /** A trip home by the tug with `had` t left in her tank. */
  const home = (had: number) => {
    const t = session();
    t.off();
    t.farOff();
    t.y.fuel = had;
    t.tugHome();
    return t;
  };

  it('bills from the fuel she really arrived with, and fills her to her tank', () => {
    const { s, y } = home(100);
    expect(y.fuel).toBe(100);
    s.docked();
    expect(s.lender.bill!.fuel).toEqual({ had: 100, room: 600, t: 600 });
    expect(y.fuel).toBe(700);
  });

  it('never fills her above her tank, and never takes back what she came with', () => {
    const { s, y } = home(100);
    s.docked();
    s.billFuel(50);
    expect(y.fuel).toBe(150);
    s.billFuel(-5);
    expect(y.fuel).toBe(100);
    // Even a bill that thinks there is more room than there is.
    s.lender.bill!.fuel.room = 900;
    s.billFuel(900);
    expect(y.fuel).toBe(700);
    s.lender.pay({ money: 1e9, pay: () => true } as unknown as Market);
    s.billFuel(0);
    expect(y.fuel).toBe(700);
  });

  it('fills a bigger tank bought while the bill is open; another purchase leaves what you asked for', () => {
    const { s, y } = home(100);
    s.docked();
    Object.assign(s, { her: NO_STEPS(), hull: 'standard', ships: 1, refit: () => {} });
    s.billFuel(50);
    s.bought();
    expect([y.fuel, s.lender.bill!.fuel.t]).toEqual([150, 50]);
    s.her.tank = 1;
    s.bought();
    const tank = herFrame(s.her).tank;
    expect([y.fuel, s.lender.bill!.fuel.room, s.lender.bill!.fuel.t]).toEqual([tank, tank - 100, tank - 100]);
  });

  it('puts no charge for the tug on the bill, only the fees and the fuel', () => {
    const { s } = home(0);
    s.docked();
    expect(s.lender.bill!.lines.map((l) => l.kind)).toEqual(['fee', 'fee', 'fuel']);
  });

  it('leaves her tank as it is when she goes straight back, and draws no bill', () => {
    const { s, y, step, off } = session();
    off();
    y.fuel = 40;
    y.goBack();
    y.skip();
    step();
    expect([y.mode, s.docked().text, y.fuel, s.lender.bill]).toEqual(['dock', '', 40, null]);
  });

  it('sells fuel for cash with no bill, as much as the tank takes, and counts no trip', () => {
    const { s, y } = session();
    y.fuel = 600;
    s.market.money = 1000;
    const left = s.lender.contracts[0].left;
    const cr = Math.round(100 * T.lease.fuel);
    expect(s.buyFuel(500)).toBe(`100 t of fuel bought for ${cr} cr`);
    expect([y.fuel, s.market.money]).toEqual([700, 1000 - cr]);
    expect([s.lender.bill, s.lender.away, s.lender.near, s.lender.contracts[0].left]).toEqual([null, false, false, left]);
    expect(s.saveNow).toHaveBeenCalled();
    expect(s.buyFuel(70)).toBe('');
    expect(s.market.money).toBe(1000 - cr);
  });

  it('sells no more than your money pays for, and nothing away from the dock', () => {
    const { s, y } = session();
    y.fuel = 0;
    s.market.money = 20 * T.lease.fuel;
    s.buyFuel(70);
    expect([y.fuel, s.market.money]).toEqual([20, 0]);
    expect(s.buyFuel(70)).toBe('');
    s.market.money = 100;
    y.leave();
    expect(s.buyFuel(70)).toBe('');
    expect([y.fuel, s.market.money]).toEqual([20, 100]);
  });

  it('sells for cash once anything is paid on the bill, and not before: until then the bill asks for it', () => {
    const { s, y } = home(100);
    s.docked();
    s.billFuel(50);
    s.market.money = 1000;
    expect(s.buyFuel(70)).toBe('');
    s.payBill(false);
    s.market.money = 1000;
    const bill = JSON.stringify(s.lender.bill);
    s.buyFuel(70);
    expect([y.fuel, s.market.money]).toEqual([220, 1000 - Math.round(70 * T.lease.fuel)]);
    expect(JSON.stringify(s.lender.bill)).toBe(bill);
  });

  it('draws no bill on a visit to the station that is no docking, as after a night’s sleep', () => {
    const { s, off, farOff, tugHome } = session();
    off();
    farOff();
    tugHome();
    s.atStation(true);
    s.atStation();
    expect([s.lender.away, s.lender.bill]).toEqual([true, null]);
  });
});

describe('paying the bill at the session', () => {
  it('takes money first, then sells only what the rest needs, and never charges twice', () => {
    const { s } = session(), l = s.lender, ore = { kind: 'ore' as const, slot: 1 };
    l.away = true;
    s.docked();
    const total = l.total;
    expect(total).toBeGreaterThan(300);
    s.market.money = 300;
    for (let i = 0; i < 200; i++) s.station.add(ore, 1000);
    const worth = s.billWorth(), kg = s.station.kg();
    expect(worth).toBeGreaterThan(total);
    expect(s.payBill(false)).toBe(`${credits(total - 300)} still to pay`);
    expect([s.market.money, l.bill!.paid]).toEqual([0, 300]);
    // Again with no money: nothing more paid, nothing sold.
    s.payBill(false);
    expect([s.market.money, l.bill!.paid, s.station.kg()]).toEqual([0, 300, kg]);
    expect(s.payBill(true)).toMatch(/^The bill is paid: cargo sold for /);
    const sold = kg - s.station.kg();
    expect(sold).toBeGreaterThan(0);
    expect([l.due, l.bill!.paid]).toEqual([0, total]);
    // What the sale brought over the rest is yours, and no more than one lump over.
    const left = s.market.money;
    expect(left).toBeGreaterThanOrEqual(0);
    expect(left).toBeLessThan(worth - (total - 300));
    // Paying a paid bill takes nothing more.
    s.payBill(true);
    s.payBill(false);
    expect([s.market.money, l.bill!.paid, kg - s.station.kg()]).toEqual([left, total, sold]);
    expect(s.undock()).toBe(true);
    expect([l.debt, l.misses]).toEqual([0, 0]);
  });
});

describe('the session’s lander tanks', () => {
  it('asks the open bill for tanks, and sells none for cash while it can', () => {
    const { s } = session();
    s.lender.landerKg = 0;
    s.lender.away = true;
    s.docked();
    expect(s.lender.bill!.tanks).toBe(T.lease.keepTanks);
    s.billTanks(1);
    expect([s.lender.bill!.tanks, s.lender.landerKg]).toEqual([1, TANK_KG]);
    expect(s.saveNow).toHaveBeenCalled();
    s.market.money = 1000;
    expect(s.buyTanks(1)).toBe('');
    expect(s.market.money).toBe(1000);
  });

  it('sells tanks for cash with no bill or a paid one, as many as the money pays for, and counts no trip', () => {
    const { s } = session();
    s.lender.landerKg = 0;
    s.market.money = 2.5 * T.lease.tank;
    const left = s.lender.contracts[0].left;
    expect(s.buyTanks(5)).toBe(`2 lander tanks bought for ${2 * T.lease.tank} cr`);
    expect([s.lender.landerKg, s.market.money]).toEqual([2 * TANK_KG, 0.5 * T.lease.tank]);
    expect([s.lender.bill, s.lender.away, s.lender.near, s.lender.contracts[0].left]).toEqual([null, false, false, left]);
    expect(s.saveNow).toHaveBeenCalled();
    expect(s.buyTanks(1)).toBe('');
    s.lender.away = true;
    s.docked();
    s.market.money = 1000;
    s.payBill(false);
    s.market.money = 1000;
    const bill = JSON.stringify(s.lender.bill), had = s.lender.landerKg;
    expect(s.buyTanks(1)).toBe(`1 lander tank bought for ${T.lease.tank} cr`);
    expect([s.lender.landerKg - had, JSON.stringify(s.lender.bill)]).toEqual([TANK_KG, bill]);
  });

  it('sells none away from the dock', () => {
    const { s, y } = session();
    s.market.money = 1000;
    y.leave();
    expect(s.buyTanks(1)).toBe('');
    expect(s.market.money).toBe(1000);
  });

  it('fills the shuttle from the tanks on undocking, those bought on the bill too', () => {
    const { s } = session();
    s.lender.landerKg = 0;
    s.ship.fuel = 0.25;
    s.lender.away = true;
    s.docked();
    s.undock();
    expect([s.ship.fuel, s.lender.landerKg]).toEqual([1, (T.lease.keepTanks - 0.75) * TANK_KG]);
  });

  it('keeps the fuel with the tanks when another shuttle flies, and fills that one', () => {
    const { s } = session();
    const fleet = s.fleet;
    s.market.money = 1e6;
    fleet.buy('hauler', 5, s.market);
    Object.assign(s, { ship: Object.assign(new ShipState({ x: 0, y: 0, z: 0 }), { leg: { kind: 'away' } }), lander: { hold: new Cargo(Infinity) } });
    s.lender.landerKg = 100;
    s.ship.fuel = 0.5;
    expect(s.useShuttle(fleet.list[1].n)).toBeNull();
    const kg = 100 + 0.5 * TANK_KG;
    expect([s.ship.id, s.lender.landerKg]).toEqual(['hauler', 0]);
    expect(s.ship.fuel).toBeCloseTo(kg / tankKg(SHIPS.hauler), 9);
    expect(s.useShuttle(fleet.list[0].n)).toBeNull();
    expect(s.ship.fuel).toBeCloseTo(kg / TANK_KG, 9);
    expect(s.lender.landerKg).toBe(0);
  });
});

describe('the shuttle’s fuel on a planet', () => {
  /** A session aloft with the place being chosen, and only what coming down touches. */
  const above = (fuel: number, landerKg: number) => {
    const t = session(), flying = { descend: vi.fn() };
    Object.assign(t.s, {
      choosing: true, planet: {}, flyHost: { gravity: 1.6 }, flying, lander: { hold: new Cargo(Infinity) }, scene: { setHeld: vi.fn() }, chase: {}, input: null,
      numberOres: () => {}, kitChanged: () => {}, nearestSite: () => {}, followShip: () => {}, showAboard: () => {}, onMothership: vi.fn(),
    });
    t.s.ship.fuel = fuel;
    t.s.lender.landerKg = landerKg;
    return { ...t, flying, choosing: () => (t.s as unknown as { choosing: boolean }).choosing };
  };

  it('does not send an empty shuttle down with no tanks: it says why and you go on choosing', () => {
    const { s, flying, choosing } = above(0, 0);
    s.comeDown(100, 100);
    expect(flying.descend).not.toHaveBeenCalled();
    expect(choosing()).toBe(true);
    expect(s.onMothership).toHaveBeenCalledWith('The shuttle’s tank is empty: buy lander tanks at the station', false);
    expect([s.lender.bill, s.lender.away]).toEqual([null, false]);
  });

  it('refuses a tank too low to land on, and says that', () => {
    const { s, flying } = above(0, 0.02 * TANK_KG);
    s.comeDown(100, 100);
    expect(flying.descend).not.toHaveBeenCalled();
    expect(s.onMothership).toHaveBeenCalledWith('The shuttle’s tank is too low to land: buy lander tanks at the station', false);
  });

  it('fills an empty shuttle from the tanks aboard and lets it down', () => {
    const { s, flying, choosing } = above(0, 2 * TANK_KG);
    s.comeDown(100, 100);
    expect(flying.descend).toHaveBeenCalledWith(100, 100);
    expect(choosing()).toBe(false);
    expect([s.ship.fuel, s.lender.landerKg]).toEqual([1, TANK_KG]);
  });

  it('tops the shuttle up from the tanks when it comes back aboard', () => {
    const { s } = session();
    Object.assign(s, {
      groundWork: { docked: () => {} }, scene: { setHeld: () => {} }, breathing: { stop: () => {} }, engineSound: { set: () => {} }, onFlight: () => {}, numberOres: () => {},
      oxygen: { refill: () => {} }, gear: {}, onMothership: vi.fn(),
    });
    s.ship.fuel = 0.25;
    s.lender.landerKg = TANK_KG;
    (s as unknown as { leavePlanet(): void }).leavePlanet();
    expect([s.ship.fuel, s.lender.landerKg]).toEqual([1, 0.25 * TANK_KG]);
    expect(s.onMothership).toHaveBeenCalledWith('The air is full; the tank is 100%', true);
  });

  it('loses the fuel of a wrecked shuttle: the next one is filled from the tanks, and none is drained back', () => {
    const { s } = session();
    Object.assign(s, {
      flying: { flight: { x: 0, y: 0, z: 0, yaw: 0 }, callNext: () => {} }, flyGround: () => 0, lander: { hold: new Cargo(Infinity), locker: new Cargo(Infinity) },
      groundWork: { thrownOut: () => {} }, base: { setWrecks: () => {}, setLander: () => {}, setPort: () => {} }, crew: { left: 2 },
      showAboard: () => {}, followShape: () => {}, end: vi.fn(),
    });
    s.market.money = 1e6;
    s.ship.fuel = 0.8;
    s.lender.landerKg = 2 * TANK_KG;
    (s as unknown as { crash(deadly: boolean): void }).crash(false);
    expect(s.end).not.toHaveBeenCalled();
    expect([s.ship.fuel, s.lender.landerKg]).toEqual([1, TANK_KG]);
  });
});

/** A session at the station with what buying and handing back shuttles touch. */
function shopping() {
  const t = session();
  Object.assign(t.s, {
    her: NO_STEPS(), hull: 'standard', stock: NO_KIT(), armSteps: NO_ARMS(), jets: 0, ships: 0, lander: { hold: new Cargo(Infinity), locker: new Cargo(Infinity) },
  });
  t.s.stores.limitKg = 1e6;
  return t;
}
/** The session with a rented hauler flying, loaded with `lumps` t of ore. */
function hauling(lumps: number) {
  const t = shopping(), s = t.s;
  expect(rentOffer(s.buyer(), 'hauler').buy()).toBe(true);
  const n = s.fleet.list.at(-1)!.n;
  s.bought();
  expect(s.useShuttle(n)).toBeNull();
  for (let i = 0; i < lumps; i++) s.lander.hold.add({ kind: 'ore', slot: 1 }, 1000);
  return { ...t, n };
}

describe('handing back the shuttle that flies', () => {
  const small = shipSpec('basic', NO_PARTS()).holdKg;
  const over = Math.ceil(small / 1000) + 5;

  it('keeps the fuel, flies another and puts what it cannot hold into the stores', () => {
    const { s, n } = hauling(over);
    s.lender.landerKg = 500;
    s.ship.fuel = 0.5;
    const fuel = () => s.lender.landerKg + s.ship.fuel * tankKg(s.ship.spec), was = fuel();
    expect(handBackOffer(s.buyer(), n).buy()).toBe(true);
    s.bought();
    expect([s.fleet.get(n), s.fleet.flying.id, s.ship.id]).toEqual([undefined, 'basic', 'basic']);
    expect(fuel()).toBeCloseTo(was, 6);
    expect(s.lander.hold.kg()).toBeLessThanOrEqual(small);
    expect(s.lander.hold.limitKg).toBe(small);
    expect(s.lander.hold.kg() + s.stores.kg()).toBeCloseTo(over * 1000, 6);
  });

  it('is refused when her stores have no room for the rest', () => {
    const { s, n } = hauling(over);
    s.stores.limitKg = 0;
    const o = handBackOffer(s.buyer(), n);
    expect(o.buy()).toBe(false);
    expect(o.why).toBe('The next shuttle’s hold is too small for what is loaded, and her hold is full');
    expect([s.fleet.active, s.lender.holding({ kind: 'shuttle', n }), s.lander.hold.kg()]).toEqual([n, 'rented', over * 1000]);
  });
});

describe('the shuttles you have bought', () => {
  it('counts no rented or leased one, however often it is taken and handed back', () => {
    const { s } = shopping();
    for (let i = 0; i < 3; i++) {
      rentOffer(s.buyer(), 'scout').buy();
      s.bought();
      handBackOffer(s.buyer(), s.fleet.list.at(-1)!.n).buy();
      s.bought();
    }
    expect(s.memory.get('did.ship')).toBe(0);
    s.market.money = SHIPS.scout.price;
    shipOffer(s.buyer(), 'scout').buy();
    s.bought();
    expect(s.memory.get('did.ship')).toBe(1);
  });

  it('counts a leased one once its last trip is billed', () => {
    const { s } = shopping();
    // The start’s own lease is kept running: its lander becoming yours counts too.
    s.lender.contracts[0].left = 100;
    leaseOffer(s.buyer(), 'scout').buy();
    s.bought();
    for (let i = 0; i < SHIPS.scout.lease[1]; i++) {
      expect(s.memory.get('did.ship')).toBe(0);
      s.lender.away = true;
      s.docked();
    }
    expect(s.memory.get('did.ship')).toBe(1);
  });
});

/** A rented hauler flying, as a crash or a hard landing finds the session. */
function renting() {
  const t = hauling(0);
  Object.assign(t.s, {
    flying: { flight: { x: 0, y: 0, z: 0, yaw: 0 }, outside: false, callNext: () => {} }, flyGround: () => 0, groundWork: { thrownOut: () => {} },
    base: { setWrecks: () => {}, setLander: () => {}, setPort: () => {} }, crew: { left: 2 }, showAboard: () => {}, standShip: () => {}, followShape: () => {}, end: vi.fn(),
  });
  const x = t.s as unknown as { crash(deadly: boolean): void; landed(touch: { verdict: string }, onMark: boolean): void };
  /** The lines of damage on the bill of the next dock. */
  const dock = () => {
    t.s.lender.away = true;
    t.s.docked();
    return t.s.lender.bill!.lines.filter((l) => l.kind === 'damage').map((l) => [l.text, l.cr]);
  };
  return { ...t, x, dock };
}

describe('the session’s damage to a rented ship', () => {
  it('bills a bent leg at the landing, though it is mended or the ship renewed after', () => {
    const { s, n, x, dock } = renting();
    x.landed({ verdict: 'hard' }, false);
    expect(s.onMessage).toHaveBeenCalledWith('The Hauler is rented: the mending of its leg is on the next bill', true);
    s.ship.bent = -1;
    s.ship.renew();
    expect(handBackOffer(s.buyer(), n).buy()).toBe(true);
    expect(dock()).toEqual([['Hauler: a bent leg', legCharge('hauler')]]);
  });

  it('charges nothing for the leg of your own, nor for a soft landing', () => {
    const { s, x } = renting();
    x.landed({ verdict: 'soft' }, false);
    s.fleet.active = 1;
    s.lender.release({ kind: 'shuttle', n: 1 });
    x.landed({ verdict: 'hard' }, false);
    expect(s.lender.charges).toEqual([]);
  });

  it('bills a wrecked rental with its fee and hands it back at the dock, with no fuel lost or made by that', () => {
    const { s, n, x, dock } = renting();
    s.market.money = 1e6;
    const price = wreckCharge('hauler', s.fleet.get(n)!.parts);
    x.crash(false);
    expect(s.end).not.toHaveBeenCalled();
    expect([s.fleet.flying.n, s.fleet.get(n)!.wrecked]).toEqual([1, true]);
    s.lender.landerKg = T.lease.keepTanks * TANK_KG;
    const tank = s.ship.fuel;
    expect(dock()).toEqual([['Hauler: wrecked', price]]);
    expect(s.lender.bill!.lines).toContainEqual({ kind: 'fee', text: 'Hauler, rented', cr: SHIPS.hauler.rent });
    expect([s.fleet.get(n), s.lender.contractOf({ kind: 'shuttle', n }), s.ship.fuel, s.lender.landerKg]).toEqual([undefined, undefined, tank, T.lease.keepTanks * TANK_KG]);
  });

  it('ends the journey when only a rented wreck is left to bring back and there is no money for a new one', () => {
    const { s, x } = renting();
    s.market.money = SHIPS.basic.price - 1;
    s.fleet.list.splice(0, 1);
    s.lender.release({ kind: 'shuttle', n: 1 });
    // A basic one, whose wreck would be the cheaper thing to bring back.
    s.fleet.list[0].id = 'basic';
    x.crash(false);
    expect(s.end).toHaveBeenCalled();
    expect(s.market.money).toBe(SHIPS.basic.price - 1);
  });
});

describe('another mothership', () => {
  /** At the station, rich, with her own tank `had` t full. */
  const docked = (had: number) => {
    const t = shopping();
    t.s.market.money = 1e8;
    t.s.mothership.fuel = had;
    t.s.stores.limitKg = herFrame(NO_STEPS()).hold;
    t.s.onHull = vi.fn();
    return t;
  };

  it('is taken up: her frame with your steps, the hold’s limit, the fuel kept, and the models drawn at her size', () => {
    const { s, y } = docked(300);
    s.her.tank = s.her.hold = 1;
    expect(hullOffer(s.buyer(), 'freighter', 'owned').buy()).toBe(true);
    s.bought();
    expect(y.frame).toEqual(herFrame(s.her, 'freighter'));
    expect([s.stores.limitKg, y.fuel, y.safe.fuel]).toEqual([herFrame(s.her, 'freighter').hold, 300, 300]);
    expect(s.onHull).toHaveBeenLastCalledWith(HULLS.freighter.size);
    expect(s.her).toEqual({ ...NO_STEPS(), tank: 1, hold: 1 });
  });

  it('a smaller one keeps no more fuel than its tank takes, and all that is in her hold', () => {
    const { s, y } = docked(0);
    s.hull = 'freighter';
    s.bought();
    y.fuel = HULLS.freighter.tank;
    s.stores.add({ kind: 'ore', slot: 1 }, HULLS.standard.hold + 1000);
    expect(hullOffer(s.buyer(), 'standard', 'owned').buy()).toBe(true);
    s.bought();
    expect([y.fuel, y.safe.fuel, s.stores.kg(), s.stores.limitKg]).toEqual([HULLS.standard.tank, HULLS.standard.tank, HULLS.standard.hold + 1000, HULLS.standard.hold]);
    // What is over stays, and nothing more goes in until it is under the new limit.
    expect([s.stores.canAdd({ kind: 'ore', slot: 1 }, 1), s.stores.add({ kind: 'ore', slot: 1 }, 1)]).toEqual([false, false]);
    s.stores.takeAt(0, 2);
    s.bought();
    expect(s.stores.limitKg).toBe(HULLS.standard.hold);
  });

  it('with the bill open: a bigger tank is filled on it, and a smaller one bills no more than you asked nor than it takes', () => {
    const { s, y } = docked(100);
    s.lender.away = true;
    s.docked();
    const fees = () => s.lender.bill!.lines.filter((l) => l.kind === 'fee');
    const was = fees();
    hullOffer(s.buyer(), 'freighter', 'rented').buy();
    s.bought();
    expect([y.fuel, s.lender.bill!.fuel]).toEqual([1100, { had: 100, room: 1000, t: 1000 }]);
    s.billFuel(50);
    hullOffer(s.buyer(), 'standard', 'rented').buy();
    s.bought();
    expect([y.fuel, s.lender.bill!.fuel]).toEqual([150, { had: 100, room: 600, t: 50 }]);
    expect(fees()).toEqual(was);
    s.billFuel(600);
    hullOffer(s.buyer(), 'freighter', 'rented').buy();
    s.bought();
    s.billFuel(900);
    hullOffer(s.buyer(), 'standard', 'rented').buy();
    s.bought();
    expect([y.fuel, s.lender.bill!.fuel.t]).toEqual([700, 600]);
    expect(s.lender.bill!.lines.find((l) => l.kind === 'fuel')!.cr).toBe(Math.round(600 * T.lease.fuel));
  });

  it('is saved and read back: the hull, her tank and what she safely had', () => {
    const j = journeyOf();
    j.hull = 'freighter';
    const load = (record: typeof j) => {
      const { s } = session();
      Object.assign(s, { kitChanged: () => {}, refit: () => {} });
      s.takeJourney(record);
      return s;
    };
    const s = load(j);
    expect(s.hull).toBe('freighter');
    expect(s.mothership.frame).toEqual(herFrame(j.her, 'freighter'));
    s.mothership.fuel = 1000;
    s.mothership.safe.fuel = 1000;
    Object.assign(s, { flying: { up: false }, planet: null });
    const bytes = (s as unknown as { journey(): Uint8Array }).journey(), back = load(decodeJourney(bytes));
    expect([back.hull, back.mothership.fuel]).toEqual(['freighter', 1000]);
  });

  it('is saved and read back with all the lender holds at once: a part-paid bill, a rental, a charge to come and what was paid on her', () => {
    const j = journeyOf();
    j.hull = 'carrier';
    const load = (record: typeof j) => {
      const { s } = session();
      Object.assign(s, { kitChanged: () => {}, refit: () => {} });
      s.takeJourney(record);
      return s;
    };
    const s = load(j), l = s.lender, hauler = s.fleet.take('hauler', 9)!, craft = { kind: 'shuttle', n: hauler.n } as const;
    l.take(craft, 'Hauler', 'rented', SHIPS.hauler.rent);
    l.away = true;
    s.mothership.fuel = 100;
    s.docked();
    s.market.money = 200;
    l.pay(s.market);
    expect(l.bill!.paid).toBe(200);
    expect(l.due).toBeGreaterThan(0);
    // A charge for the next bill, after this one was drawn up.
    expect(l.damaged(craft, 'Hauler: a bent leg', legCharge('hauler'))).toBe(true);
    Object.assign(l, { herPaid: 1234, herOwed: 567, near: true, landerKg: 123.25, debt: 89, misses: 1 });
    Object.assign(s, { flying: { up: false }, planet: null });
    const want = JSON.parse(JSON.stringify(l.toJSON())), fleet = JSON.stringify(s.fleet.toJSON()), fuel = s.mothership.fuel;
    expect(want.bill.paid).toBe(200);
    expect(want.charges).toHaveLength(1);
    const back = load(decodeJourney((s as unknown as { journey(): Uint8Array }).journey()));
    expect(JSON.parse(JSON.stringify(back.lender.toJSON()))).toEqual(want);
    expect([back.hull, JSON.stringify(back.fleet.toJSON()), back.mothership.fuel, back.lender.due]).toEqual(['carrier', fleet, fuel, l.due]);
    expect(back.lender.holding(craft)).toBe('rented');
    expect([back.lender.near, back.lender.landerKg, back.lender.herPaid, back.lender.herOwed]).toEqual([true, 123.25, 1234, 567]);
  });
});
