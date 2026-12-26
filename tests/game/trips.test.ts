import { describe, expect, it, vi } from 'vitest';
import { herFrame, NO_ARMS, NO_KIT, NO_STEPS } from '../../src/data/prices';
import { HULLS, NO_PARTS, rebuildCost, SHIPS, shipSpec, tankKg } from '../../src/data/ships';
import { TUNING as T } from '../../src/data/tuning';
import { Cargo } from '../../src/game/cargo';
import { buyHullOffer, giveBack, rentLander } from '../../src/game/counter';
import { decodeJourney } from '../../src/game/journey';
import { journeyOf } from './journeyWorld';
import { Fleet } from '../../src/game/fleet';
import { Laws } from '../../src/game/laws';
import { Market } from '../../src/game/market';
import { Memory } from '../../src/game/memory';
import { cheapestLander, Office, OUT_OF_MONEY, packRent, TANK_KG } from '../../src/game/office';
import { GameSession } from '../../src/game/session';
import { shipOffer } from '../../src/game/shop';
import { ShipState } from '../../src/game/shipState';
import { formatMass } from '../../src/game/mass';
import { credits } from '../../src/game/trade';
import { dockFromTrip, legCharge, wreckCharge } from '../../src/game/trips';
import { NO_HANDS, Voyage } from '../../src/space/voyage';

const world = () => {
  const office = Office.start(1), fleet = Fleet.start();
  return { office, fleet };
};

describe('a trip and its end (flight office design)', () => {
  it('only a trip that left the station’s space ends in one', () => {
    const w = world();
    expect(dockFromTrip(w)).toBeNull();
    w.office.undock();
    expect(dockFromTrip(w)).toBeNull();
    expect([w.office.away, w.office.paid]).toEqual([false, true]);
  });

  it('back from a trip: the rentals stand as the next choice, the flight is to be paid again', () => {
    const w = world();
    w.office.undock();
    w.office.near = false;
    const d = dockFromTrip(w)!;
    expect(d.notes).toEqual(['Pay for the next flight at the flight office']);
    expect([w.office.paid, w.office.rented, w.office.pack, w.office.away]).toEqual([false, [1], 'start', false]);
    expect(w.office.total({ hull: 'standard', fleet: w.fleet, her: { fuel: 700, tank: 700 } })).toBe(packRent('start'));
  });

  it('a wrecked rental goes back; what it cost is owed with the next flight', () => {
    const w = world();
    const h = w.fleet.take('hauler', 9)!;
    w.office.rentIn(h.n);
    w.office.undock();
    w.office.near = false;
    w.fleet.active = h.n;
    w.fleet.wreck();
    w.office.damaged(h.n, 'Hauler: wrecked', wreckCharge('hauler', h.parts));
    const d = dockFromTrip(w)!;
    expect(w.fleet.get(h.n)).toBeUndefined();
    expect(w.office.isRented(h.n)).toBe(false);
    expect(d.notes).toEqual(['The wrecked Hauler went back to the flight office', `Owed for damage to rented craft: ${credits(rebuildCost('hauler', NO_PARTS()))}`, 'Pay for the next flight at the flight office']);
  });

  it('a bent leg costs a share of the price; a wreck a third of it, parts and all', () => {
    expect(legCharge('hauler')).toBe(Math.round(SHIPS.hauler.price * T.office.legMend));
    expect(wreckCharge('basic', NO_PARTS())).toBe(rebuildCost('basic', NO_PARTS()));
  });
});

/** A session with only what undocking and docking touch, its mothership at the dock; money enough for the next flight. */
function session() {
  const y = new Voyage([], () => 0, 0), memory = new Memory(), market = new Market(0);
  market.money = 1e4;
  const s: GameSession = Object.create(GameSession.prototype);
  Object.assign(s, {
    voyage: y, time: 0, over: false, memory, market, laws: new Laws(memory, market), ship: Object.assign(new ShipState({ x: 0, y: 0, z: 0 }), { leg: { kind: 'away' } }), office: Office.start(1), hull: 'standard', fleet: Fleet.start(),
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

describe('the session at the dock', () => {
  it('will not undock unpaid; pays a free flight itself', () => {
    const { s } = session();
    s.office.paid = false;
    expect(s.undock()).toBe(false);
    s.office.own = 'standard';
    s.office.goBack(1);
    s.office.landerKg = T.office.keepTanks * TANK_KG;
    s.office.setTanks(0);
    s.mothership.fuel = s.mothership.frame.tank;
    expect(s.undock()).toBe(true);
    expect([s.office.paid, s.office.away]).toEqual([true, true]);
  });

  it('pays from money; asked fuel goes in her tank', () => {
    const { s } = session();
    s.office.paid = false;
    s.mothership.fuel = s.mothership.frame.tank - 100;
    const due = s.office.total(s.flightNow());
    s.market.money = due;
    expect(s.payFlight(false)).toBe(`The flight is paid: ${credits(due)}`);
    expect([s.office.paid, s.mothership.fuel, s.market.money]).toEqual([true, s.mothership.frame.tank, 0]);
  });

  it('pays from money and then from cargo sold, and says so', () => {
    const { s } = session(), ore = { kind: 'ore' as const, slot: 1 };
    s.office.paid = false;
    s.market.money = 100;
    for (let i = 0; i < 1000; i++) s.stores.add(ore, 1000);
    const due = s.flightDue(), kg = s.stores.kg();
    expect(s.flightWorth()).toBeGreaterThan(due);
    expect(s.payFlight(false)).toBe(`The flight costs ${credits(due)}, and you have ${credits(100)}: sell cargo for the rest`);
    expect([s.office.paid, s.stores.kg()]).toEqual([false, kg]);
    const sold = s.payFlight(true);
    expect(sold).toMatch(new RegExp(`^The flight is paid: ${credits(due)}, .+ of it from cargo sold$`));
    expect(s.office.paid).toBe(true);
    expect(s.stores.kg()).toBeLessThan(kg);
    // Paying a paid flight takes nothing more.
    const left = s.market.money;
    expect(s.payFlight(true)).toBe('The flight is paid');
    expect(s.market.money).toBe(left);
  });

  it('ends the journey on docking when no flight can be paid for', () => {
    const { s } = session();
    s.end = vi.fn();
    s.market.money = 0;
    s.office.undock();
    s.office.near = false;
    expect(s.docked()).toBe('');
    expect(s.end).toHaveBeenCalledWith(OUT_OF_MONEY);
  });

  it('selling cargo that cannot cover even the cheapest flight ends the journey, and says so', () => {
    const { s } = session();
    s.end = vi.fn();
    s.office.paid = false;
    s.market.money = 0;
    s.stores.add({ kind: 'ore', slot: 1 }, 10);
    expect(s.flightWorth()).toBeGreaterThan(0);
    expect(s.payFlight(true)).toBe(OUT_OF_MONEY);
    expect(s.end).toHaveBeenCalledWith(OUT_OF_MONEY);
    expect(s.office.paid).toBe(false);
  });

  it('does not end a paid flight however little money there is', () => {
    const { s } = session();
    s.end = vi.fn();
    s.market.money = 0;
    expect(s.stranded()).toBe(false);
    expect(s.end).not.toHaveBeenCalled();
  });
});

describe('the session’s trips', () => {
  it('undocks once the flight is paid, whatever her tank or the lander tanks', () => {
    const { s } = session();
    s.office.landerKg = 0;
    s.mothership.fuel = 0;
    s.office.paid = true;
    expect(s.undock()).toBe(true);
    expect(s.office.away).toBe(true);
  });

  it('asks for no new flight when she goes straight back', () => {
    const { s, y, step, off } = session();
    off();
    expect(y.goBack()).toBe(true);
    y.skip();
    step();
    expect(y.mode).toBe('dock');
    expect(s.docked()).toBe('');
    expect([s.office.away, s.office.near, s.office.paid]).toEqual([false, false, true]);
  });

  it('asks for no new flight when the tug has her before she left the station’s space, saved and read back or not', () => {
    const { s, off, tugHome } = session();
    off();
    s.office = Office.fromJSON(JSON.parse(JSON.stringify(s.office.toJSON())));
    tugHome();
    expect(s.docked()).toBe('');
    expect(s.office.paid).toBe(true);
  });

  it('a trip out of the station’s space ends in a flight to pay', () => {
    const { s, off, farOff, tugHome } = session();
    off();
    farOff();
    tugHome();
    expect(s.docked()).toMatch(/Pay for the next flight at the flight office$/);
    expect(s.office.paid).toBe(false);
    expect(s.docked()).toBe('');
  });

  it('docking puts no fuel in her tank', () => {
    const { s, y, off, farOff, tugHome } = session();
    off();
    farOff();
    y.fuel = 40;
    tugHome();
    const had = s.mothership.fuel;
    s.docked();
    expect(s.mothership.fuel).toBe(had);
  });

  it('sells fuel for cash only once the flight is paid, no more than her tank takes or the money pays', () => {
    const { s, y } = session();
    y.fuel = y.frame.tank - 100;
    s.market.money = 1000;
    s.office.paid = false;
    expect(s.buyFuel(100)).toBe('');
    s.office.paid = true;
    const cr = Math.round(100 * T.office.fuel);
    expect(s.buyFuel(500)).toBe(`100 t of fuel bought for ${credits(cr)}`);
    expect([y.fuel, s.market.money]).toEqual([y.frame.tank, 1000 - cr]);
    expect([s.office.away, s.office.near]).toEqual([false, false]);
    expect(s.saveNow).toHaveBeenCalled();
    expect(s.buyFuel(70)).toBe('');
    y.fuel = 0;
    s.market.money = 20 * T.office.fuel;
    s.buyFuel(70);
    expect([y.fuel, s.market.money]).toEqual([20, 0]);
    s.market.money = 100;
    y.leave();
    expect(s.buyFuel(70)).toBe('');
    expect([y.fuel, s.market.money]).toEqual([20, 100]);
  });

  it('ends no trip on a visit to the station that is no docking, as after a night’s sleep', () => {
    const { s, off, farOff, tugHome } = session();
    off();
    farOff();
    tugHome();
    s.atStation(true);
    s.atStation();
    expect([s.office.away, s.office.paid]).toEqual([true, true]);
  });
});

describe('the session’s lander tanks', () => {
  it('asks for tanks with the flight', () => {
    const { s } = session();
    s.office.paid = false;
    s.office.landerKg = (T.office.keepTanks - 2) * TANK_KG;
    s.officeTanks(2);
    expect(s.office.tanks).toBe(2);
    s.officeTanks(5);
    expect(s.office.tanks).toBe(2);
    expect(s.saveNow).toHaveBeenCalled();
  });

  it('sells tanks for cash, paid or not, as many as the money pays for, and counts no trip', () => {
    const { s } = session();
    s.office.landerKg = 0;
    s.market.money = 2.5 * T.office.tank;
    expect(s.buyTanks(5)).toBe(`2 lander tanks bought for ${credits(2 * T.office.tank)}`);
    expect([s.office.landerKg, s.market.money]).toEqual([2 * TANK_KG, 0.5 * T.office.tank]);
    expect([s.office.away, s.office.near]).toEqual([false, false]);
    expect(s.saveNow).toHaveBeenCalled();
    expect(s.buyTanks(1)).toBe('');
    s.office.paid = false;
    s.market.money = 1000;
    expect(s.buyTanks(1)).toBe(`1 lander tank bought for ${credits(T.office.tank)}`);
    expect(s.office.landerKg).toBe(3 * TANK_KG);
  });

  it('sells none away from the dock', () => {
    const { s, y } = session();
    s.market.money = 1000;
    y.leave();
    expect(s.buyTanks(1)).toBe('');
    expect(s.market.money).toBe(1000);
  });

  it('fills the shuttle from the tanks on undocking, those bought with the flight too', () => {
    const { s } = session();
    s.office.landerKg = 0;
    s.ship.fuel = 0.25;
    s.office.paid = false;
    s.office.setTanks(T.office.keepTanks);
    s.market.money = 1e6;
    expect(s.payFlight(false)).toMatch(/^The flight is paid/);
    expect(s.undock()).toBe(true);
    expect([s.ship.fuel, s.office.landerKg]).toEqual([1, (T.office.keepTanks - 0.75) * TANK_KG]);
  });

  it('keeps the fuel with the tanks when another shuttle flies, and fills that one', () => {
    const { s } = session();
    const fleet = s.fleet;
    s.market.money = 1e6;
    fleet.buy('hauler', 5, s.market);
    Object.assign(s, { ship: Object.assign(new ShipState({ x: 0, y: 0, z: 0 }), { leg: { kind: 'away' } }), lander: { hold: new Cargo(Infinity) } });
    s.office.landerKg = 100;
    s.ship.fuel = 0.5;
    expect(s.useShuttle(fleet.list[1].n)).toBeNull();
    const kg = 100 + 0.5 * TANK_KG;
    expect([s.ship.id, s.office.landerKg]).toEqual(['hauler', 0]);
    expect(s.ship.fuel).toBeCloseTo(kg / tankKg(SHIPS.hauler), 9);
    expect(s.useShuttle(fleet.list[0].n)).toBeNull();
    expect(s.ship.fuel).toBeCloseTo(kg / TANK_KG, 9);
    expect(s.office.landerKg).toBe(0);
  });
});

describe('the session’s lander tanks, unpaid', () => {
  it('asks for no more tanks than tops them up when another shuttle flies and drains its fuel into them', () => {
    const { s } = session();
    const fleet = s.fleet;
    s.market.money = 1e6;
    fleet.buy('hauler', 5, s.market);
    Object.assign(s, { ship: Object.assign(new ShipState({ x: 0, y: 0, z: 0 }), { leg: { kind: 'away' } }), lander: { hold: new Cargo(Infinity) } });
    s.office.paid = false;
    s.office.landerKg = 0;
    s.ship.fuel = 0;
    expect(s.useShuttle(fleet.list[1].n)).toBeNull();
    s.ship.fuel = 1;
    s.office.landerKg = 0.9 * TANK_KG;
    s.office.setTanks(T.office.keepTanks);
    expect(s.office.tanks).toBe(T.office.keepTanks);
    // The full hauler's fuel goes into the tanks; the basic lander takes one tank's worth of it, and a whole tank is left.
    expect(s.useShuttle(fleet.list[0].n)).toBeNull();
    expect(s.office.landerKg).toBeCloseTo(0.9 * TANK_KG + tankKg(SHIPS.hauler) - TANK_KG, 6);
    expect(s.office.mostTanks).toBeLessThan(T.office.keepTanks);
    expect(s.office.tanks).toBe(s.office.mostTanks);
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
    t.s.office.landerKg = landerKg;
    return { ...t, flying, choosing: () => (t.s as unknown as { choosing: boolean }).choosing };
  };

  it('does not send an empty shuttle down with no tanks: it says why and you go on choosing', () => {
    const { s, flying, choosing } = above(0, 0);
    s.comeDown(100, 100);
    expect(flying.descend).not.toHaveBeenCalled();
    expect(choosing()).toBe(true);
    expect(s.onMothership).toHaveBeenCalledWith('The shuttle’s tank is empty: buy lander tanks at the flight office', false);
    expect(s.office.away).toBe(false);
  });

  it('refuses a tank too low to land on, and says that', () => {
    const { s, flying } = above(0, 0.02 * TANK_KG);
    s.comeDown(100, 100);
    expect(flying.descend).not.toHaveBeenCalled();
    expect(s.onMothership).toHaveBeenCalledWith('The shuttle’s tank is too low to land: buy lander tanks at the flight office', false);
  });

  it('fills an empty shuttle from the tanks aboard and lets it down', () => {
    const { s, flying, choosing } = above(0, 2 * TANK_KG);
    s.comeDown(100, 100);
    expect(flying.descend).toHaveBeenCalledWith(100, 100);
    expect(choosing()).toBe(false);
    expect([s.ship.fuel, s.office.landerKg]).toEqual([1, TANK_KG]);
  });

  it('tops the shuttle up from the tanks when it comes back aboard', () => {
    const { s } = session();
    Object.assign(s, {
      groundWork: { docked: () => {} }, scene: { setHeld: () => {} }, breathing: { stop: () => {} }, engineSound: { set: () => {} }, onFlight: () => {}, numberOres: () => {},
      oxygen: { refill: () => {} }, gear: {}, onMothership: vi.fn(),
    });
    s.ship.fuel = 0.25;
    s.office.landerKg = TANK_KG;
    (s as unknown as { leavePlanet(): void }).leavePlanet();
    expect([s.ship.fuel, s.office.landerKg]).toEqual([1, 0.25 * TANK_KG]);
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
    s.office.landerKg = 2 * TANK_KG;
    (s as unknown as { crash(deadly: boolean): void }).crash(false);
    expect(s.end).not.toHaveBeenCalled();
    expect([s.ship.fuel, s.office.landerKg]).toEqual([1, TANK_KG]);
  });
  /** What a crash on a planet touches, with `money`. */
  const crashing = (money: number) => {
    const { s } = session();
    Object.assign(s, {
      flying: { flight: { x: 0, y: 0, z: 0, yaw: 0 }, callNext: () => {} }, flyGround: () => 0, lander: { hold: new Cargo(Infinity), locker: new Cargo(Infinity) },
      groundWork: { thrownOut: () => {} }, base: { setWrecks: () => {}, setLander: () => {}, setPort: () => {} }, crew: { left: 2 },
      showAboard: () => {}, followShape: () => {}, end: vi.fn(),
    });
    s.market.money = money;
    return s;
  };
  const crash = (s: GameSession) => (s as unknown as { crash(deadly: boolean): void }).crash(false);

  it('with no other lander, the office rents the cheapest for the rest of the trip, its rent paid now', () => {
    const s = crashing(1000), rent = SHIPS[cheapestLander()].rent;
    crash(s);
    expect(s.end).not.toHaveBeenCalled();
    const now = s.fleet.flying;
    expect([now.id, now.wrecked, s.office.isRented(now.n), s.market.money]).toEqual([cheapestLander(), false, true, 1000 - rent]);
  });

  it('pays what money does not cover of that rent with ore from her stores', () => {
    const rent = SHIPS[cheapestLander()].rent, s = crashing(rent / 2);
    for (let i = 0; i < 1000; i++) s.stores.add({ kind: 'ore', slot: 1 }, 1000);
    const kg = s.stores.kg();
    crash(s);
    expect(s.end).not.toHaveBeenCalled();
    expect(s.stores.kg()).toBeLessThan(kg);
    expect(s.onMessage).toHaveBeenCalledWith(expect.stringMatching(new RegExp(`rented from the flight office for ${credits(rent)}, .+ of it from ore sold$`)), true);
  });

  it('docked after that, only the lander sent is left to choose: the wrecked rental went back', () => {
    const s = crashing(1000);
    s.office.undock();
    s.office.near = false;
    crash(s);
    const n = s.fleet.flying.n;
    expect(s.fleet.list.map((x) => x.n)).toEqual([1, n]);
    s.market.money = 1e6;
    s.docked();
    expect([s.fleet.list.map((x) => x.n), s.office.rented, s.fleet.flying.n]).toEqual([[n], [n], n]);
  });

  it('flies another lander that is there, for nothing', () => {
    const s = crashing(0);
    s.fleet.buy('scout', 9, Object.assign(new Market(0), { money: 1e6 }));
    crash(s);
    expect([s.fleet.flying.id, s.fleet.list.length]).toEqual(['scout', 2]);
    expect(s.end).not.toHaveBeenCalled();
  });

  it('with no money and nothing to sell for the rent, the journey ends', () => {
    const s = crashing(0);
    crash(s);
    expect(s.end).toHaveBeenCalledWith('No lander is left, and there is not the money to rent one.');
  });
});

/** A session at the station with what choosing, buying and giving back shuttles touch; the flight not yet paid. */
function shopping() {
  const t = session();
  Object.assign(t.s, {
    her: NO_STEPS(), hull: 'standard', stock: NO_KIT(), armSteps: NO_ARMS(), jets: 0, ships: 0, lander: { hold: new Cargo(Infinity), locker: new Cargo(Infinity) },
  });
  t.s.stores.limitKg = 1e6;
  t.s.office.paid = false;
  return t;
}
/** The session with a rented hauler flying, loaded with `lumps` t of ore. */
function hauling(lumps: number) {
  const t = shopping(), s = t.s;
  expect(rentLander(s.buyer(), 'hauler').buy()).toBe(true);
  const n = s.fleet.list.at(-1)!.n;
  s.bought();
  expect(s.useShuttle(n)).toBeNull();
  for (let i = 0; i < lumps; i++) s.lander.hold.add({ kind: 'ore', slot: 1 }, 1000);
  return { ...t, n };
}

describe('giving back the shuttle that flies', () => {
  const small = shipSpec('basic', NO_PARTS()).holdKg;
  const over = Math.ceil(small / 1000) + 5;

  it('keeps the fuel, flies another and puts what it cannot hold into the stores', () => {
    const { s, n } = hauling(over);
    s.office.landerKg = 500;
    s.ship.fuel = 0.5;
    const fuel = () => s.office.landerKg + s.ship.fuel * tankKg(s.ship.spec), was = fuel();
    expect(giveBack(s.buyer(), n).buy()).toBe(true);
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
    const o = giveBack(s.buyer(), n);
    expect(o.buy()).toBe(false);
    expect(o.why).toBe('The next lander’s hold is too small for what is loaded, and her hold is full');
    expect([s.fleet.active, s.office.isRented(n), s.lander.hold.kg()]).toEqual([n, true, over * 1000]);
  });
});

describe('the shuttles you have bought', () => {
  it('counts no rented one, however often it is taken and given back', () => {
    const { s } = shopping();
    for (let i = 0; i < 3; i++) {
      expect(rentLander(s.buyer(), 'scout').buy()).toBe(true);
      s.bought();
      expect(giveBack(s.buyer(), s.fleet.list.at(-1)!.n).buy()).toBe(true);
      s.bought();
    }
    expect(s.memory.get('did.ship')).toBe(0);
    s.market.money = SHIPS.scout.price;
    shipOffer(s.buyer(), 'scout').buy();
    s.bought();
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
  const x = t.s as unknown as { crash(deadly: boolean): void; landed(touch: { verdict: string }, onMark: boolean, bends: boolean): void };
  /** What is owed for damage, as lines. */
  const owed = () => t.s.office.owed.filter((l) => l.kind === 'damage').map((l) => [l.text, l.cr]);
  return { ...t, x, owed };
}

describe('the session’s damage to a rented ship', () => {
  it('owes a bent leg at the landing, though it is mended or the ship given back after', () => {
    const { s, n, x, owed } = renting();
    x.landed({ verdict: 'hard' }, false, true);
    expect(s.onMessage).toHaveBeenCalledWith('The Hauler is rented: mending its leg is paid with the next flight', true);
    s.ship.bent = -1;
    s.ship.renew();
    expect(giveBack(s.buyer(), n).buy()).toBe(true);
    expect(owed()).toEqual([['Hauler: a bent leg', legCharge('hauler')]]);
  });

  it('charges nothing for the leg of your own, nor for a soft landing', () => {
    const { s, x } = renting();
    x.landed({ verdict: 'soft' }, false, false);
    s.fleet.active = 1;
    s.office.goBack(1);
    x.landed({ verdict: 'hard' }, false, true);
    expect(s.office.owed).toEqual([]);
  });

  it('owes a leg once: a hard landing on the leg already bent bills nothing more', () => {
    const { x, owed } = renting();
    x.landed({ verdict: 'hard' }, false, true);
    x.landed({ verdict: 'hard' }, false, false);
    expect(owed()).toEqual([['Hauler: a bent leg', legCharge('hauler')]]);
  });

  it('owes a wrecked rental and gives it back at the dock, with no fuel lost or made by that', () => {
    const { s, n, x, owed } = renting();
    s.market.money = 1e6;
    const price = wreckCharge('hauler', s.fleet.get(n)!.parts);
    x.crash(false);
    expect(s.end).not.toHaveBeenCalled();
    expect([s.fleet.flying.n, s.fleet.get(n)!.wrecked]).toEqual([1, true]);
    expect(owed()).toEqual([['Hauler: wrecked', price]]);
    s.office.landerKg = T.office.keepTanks * TANK_KG;
    const tank = s.ship.fuel;
    s.office.undock();
    s.office.near = false;
    expect(s.docked()).toContain('The wrecked Hauler went back to the flight office');
    expect([s.fleet.get(n), s.office.isRented(n), s.ship.fuel, s.office.landerKg]).toEqual([undefined, false, tank, T.office.keepTanks * TANK_KG]);
    expect(owed()).toEqual([['Hauler: wrecked', price]]);
  });

  it('a wreck that flew goes back at the dock: the next flies, filled from the tanks, and the flight asks for what tops them up', () => {
    const { s, n } = renting();
    s.ship.fuel = 0;
    s.fleet.wreck();
    s.office.landerKg = T.office.keepTanks * TANK_KG;
    s.office.undock();
    s.office.near = false;
    s.docked();
    expect([s.fleet.get(n), s.fleet.flying.n, s.ship.id, s.ship.fuel]).toEqual([undefined, 1, 'basic', 1]);
    expect([s.office.landerKg, s.office.tanks]).toEqual([(T.office.keepTanks - 1) * TANK_KG, 1]);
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
    expect(buyHullOffer(s.buyer(), 'freighter').buy()).toBe(true);
    s.bought();
    expect(y.frame).toEqual(herFrame(s.her, 'freighter'));
    expect([s.stores.limitKg, y.fuel, y.safe.fuel]).toEqual([herFrame(s.her, 'freighter').hold, 300, 300]);
    expect(s.onHull).toHaveBeenLastCalledWith(HULLS.freighter.size);
    expect(s.her).toEqual({ ...NO_STEPS(), tank: 1, hold: 1 });
  });

  it('a smaller one at the dock: her stores fill her hold and the rest goes to the storehouse; the fuel over her tank is bought back', () => {
    const { s, y } = docked(0);
    s.hull = 'freighter';
    s.bought();
    y.fuel = HULLS.freighter.tank;
    for (let i = 0; i < 800; i++) s.stores.add({ kind: 'ore', slot: 1 }, 1000);
    expect(s.stores.kg()).toBe(800_000);
    expect(buyHullOffer(s.buyer(), 'standard').buy()).toBe(true);
    const money = s.market.money, small = herFrame(s.her, 'standard'), over = HULLS.freighter.tank - small.tank;
    const said = s.bought();
    expect([s.stores.kg(), s.station.kg(), s.stores.limitKg]).toEqual([small.hold, 800_000 - small.hold, small.hold]);
    expect([y.fuel, y.safe.fuel]).toEqual([small.tank, small.tank]);
    expect(s.market.money).toBe(money + Math.round(over * T.office.fuel));
    expect(said).toBe(`${formatMass(800_000 - small.hold)} of her cargo went to the station’s storehouse: her hold takes ${formatMass(small.hold)} · The station bought back ${over} t of fuel her tank cannot take, for ${credits(Math.round(over * T.office.fuel))}`);
    // Nothing more to move or sell the next time.
    expect(s.bought()).toBe('');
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
});
