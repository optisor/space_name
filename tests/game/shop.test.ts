import { describe, expect, it } from 'vitest';
import { ITEM_IDS } from '../../src/data/items';
import { BUILD_KINDS } from '../../src/data/modules';
import { ARM_IDS, HER_MOST, HER_PART_IDS, HER_PARTS, herFrame, ITEM_PRICES, MACHINE_PRICES, NO_ARMS, NO_KIT, NO_STEPS, SMALL_KIT } from '../../src/data/prices';
import { HULL_IDS, HULLS, SHIP_IDS, SHIPS } from '../../src/data/ships';
import { TUNING as T } from '../../src/data/tuning';
import { Base, type Placement } from '../../src/game/base';
import { Cargo } from '../../src/game/cargo';
import { packIdsIn } from '../../src/game/equipment';
import { Fleet } from '../../src/game/fleet';
import { Gear } from '../../src/game/gear';
import { newJourney } from '../../src/game/joinGames';
import { decodeJourney, encodeJourney } from '../../src/game/journey';
import { Market } from '../../src/game/market';
import { STORE_ORES } from '../../src/game/oreNames';
import { armOffer, herOffer, hullOffer, itemOffer, jetsOffer, machineOffer, buyOutOffer, handBackOffer, leaseOffer, partOffer, places, rebuildOffer, rentOffer, shipOffer, termsOf, type Buyer } from '../../src/game/shop';
import { Lender } from '../../src/game/lender';
import { credits } from '../../src/game/trade';
import { waresIn } from '../../src/game/trade';
import { reach } from '../../src/space/orbit';
import { Voyage } from '../../src/space/voyage';

const buyer = (cr: number): Buyer & { gear: Gear } => {
  const gear = new Gear(), market = new Market(0);
  market.money = cr;
  return { gear, market, fleet: Fleet.start(), lender: Lender.start(1), stock: NO_KIT(), her: NO_STEPS(), hull: 'standard', jets: 0, arms: NO_ARMS(), locker: new Cargo(Infinity), newPack: () => gear.newPack(), shed: () => true };
};

describe('the shop', () => {
  it('numbers the steps of a part, but not a part with only one', () => {
    const b = buyer(1e6);
    expect(herOffer(b, 'autopilot').name).toBe('Her autopilot');
    expect(herOffer(b, 'hold').name).toBe('Her hold 1');
  });
  it('has a price for everything', () => {
    for (const k of BUILD_KINDS) expect(MACHINE_PRICES[k].cr, k).toBeGreaterThan(0);
    for (const k of ITEM_IDS) expect(ITEM_PRICES[k], k).toBeGreaterThan(0);
  });
  it('takes the money and gives the thing, every time, and never one without the other', () => {
    const b = buyer(1e6), offers = () => [
      ...SHIP_IDS.map((id) => shipOffer(b, id)), ...HER_PART_IDS.map((p) => herOffer(b, p)), ...BUILD_KINDS.map((k) => machineOffer(b, k)),
      ...ITEM_IDS.map((id) => itemOffer(b, id)), jetsOffer(b), ...ARM_IDS.flatMap((k) => [armOffer(b, k, 'next'), armOffer(b, k, 'speed')]), partOffer(b, 1, 'engine'), partOffer(b, 1, 'steering'),
    ];
    const state = () => JSON.stringify([b.fleet, b.stock, b.her, b.jets, b.arms, b.locker]);
    for (let round = 0; round < 5; round++) for (let i = 0; i < offers().length; i++) {
      const o = offers()[i], had = b.market.money, was = state(), ok = o.buy();
      expect(ok).toBe(o.why === null);
      expect(had - b.market.money).toBeCloseTo(ok ? o.cost! : 0, 6);
      expect(state() !== was).toBe(ok);
    }
    // All the steps there are, and no more.
    expect(b.her).toEqual({ hold: 3, tank: 3, engine: 3, bay: 3, autopilot: 1 });
    expect(b.jets).toBe(3);
    for (const k of ARM_IDS) expect(b.arms[k]).toEqual({ next: 1, speed: 3 });
    expect(b.fleet.whole).toHaveLength(5);
    expect(b.fleet.get(1)!.parts).toMatchObject({ engine: 3, steering: 1, legs: 0 });
    expect(b.stock.belt).toBe(50);
    // Every pack bought is a real one.
    expect(new Set(packIdsIn(b.locker)).size).toBe(5);
    expect(b.gear.packs).toHaveLength(5);
    // With nothing left there is nothing to have.
    b.market.money = 0;
    for (const o of offers()) expect([o.why !== null, o.buy()]).toEqual([true, false]);
  });
  it('brings a wrecked shuttle back, if there is a place for it', () => {
    const b = buyer(10_000);
    expect(rebuildOffer(b, 1).why).toBe('It is whole');
    b.fleet.wreck();
    expect(partOffer(b, 1, 'legs').why).toBe('It lies wrecked');
    expect(rebuildOffer(b, 1).cost).toBe(Math.round(SHIPS.basic.price / 3));
    shipOffer(b, 'scout').buy();
    shipOffer(b, 'scout').buy();
    expect(rebuildOffer(b, 1).why).toMatch(/place/);
    expect(herOffer(b, 'bay').buy()).toBe(true);
    expect(places(b)).toBe(3);
    expect(rebuildOffer(b, 1).buy()).toBe(true);
    expect(b.fleet.whole).toHaveLength(3);
  });
});

const at = (kind: Placement['kind'], x: number): Placement => ({ kind, x, y: 0, z: 0, yaw: 0, legs: [1, 1, 1, 1], why: null });
describe('machines of the journey', () => {
  it('leave its stock at one base and can be built at another', () => {
    const stock = SMALL_KIT(), a = new Base(), b = new Base();
    for (const s of [a, b]) {
      s.kit = NO_KIT();
      s.stock = stock;
    }
    a.build(at('storage', 0), true);
    expect([a.left('storage'), b.left('storage')]).toEqual([0, 0]);
    a.takeBack({ kind: 'module', module: a.modules[0] });
    b.build(at('storage', 0), true);
    expect([b.modules.length, stock.storage]).toEqual([1, 0]);
  });
  it('a base from before keeps its own and uses them first', () => {
    const stock = SMALL_KIT(), a = Base.fromJSON(JSON.parse(JSON.stringify(new Base().toJSON())));
    a.stock = stock;
    const own = a.kit.storage;
    expect(a.gifts).toBe(true);
    a.build(at('storage', 0), true);
    expect([a.kit.storage, stock.storage]).toEqual([own - 1, 1]);
  });
});

describe('a new journey', () => {
  it('begins with next to nothing, and one from before keeps what it had', () => {
    const j = newJourney(), old = JSON.parse(new TextDecoder().decode(encodeJourney(j))) as Record<string, unknown>;
    expect([j.market.money, j.jets, j.fleet.list.length]).toEqual([1000, 0, 1]);
    expect(j.locker.stacks.every((s) => s.item.kind === 'item' && ['pack', 'charge'].includes(s.item.id))).toBe(true);
    for (const k of ['fleet', 'stock', 'her', 'jets', 'ended']) delete old[k];
    const b = decodeJourney(new TextEncoder().encode(JSON.stringify(old)));
    expect([b.jets, b.fleet.flying.id, b.ended]).toEqual([3, 'basic', null]);
    expect(b.stock).toEqual(SMALL_KIT());
  });
  it('sells the arms of one type at a time, each step of speed dearer, and saves them', () => {
    const j = newJourney(), b = { ...buyer(1e5), arms: j.arms };
    expect(armOffer(b, 'storage', 'next').buy()).toBe(true);
    const a = armOffer(b, 'storage', 'speed'), had = a.cost!;
    expect([a.name, a.buy()]).toEqual(['Storage unit: 1.5 times as fast', true]);
    expect(armOffer(b, 'storage', 'speed').cost).toBeGreaterThan(had);
    expect(j.arms).toEqual({ ...NO_ARMS(), storage: { next: 1, speed: 1 } });
    expect(decodeJourney(encodeJourney(j)).arms).toEqual(j.arms);
    const o = JSON.parse(new TextDecoder().decode(encodeJourney(j))), read = (arms: unknown) => decodeJourney(new TextEncoder().encode(JSON.stringify({ ...o, arms }))).arms;
    expect(read(undefined)).toEqual(NO_ARMS());
    for (const bad of [7, null, { storage: { next: 2 } }, { port: { speed: 4 } }, { port: 1 }]) expect(() => read(bad)).toThrow('corrupt');
  });
  it('is saved with its machines, steps and end', () => {
    const j = newJourney();
    j.stock.lift = 2;
    j.her.hold = 2;
    j.jets = 1;
    j.ended = 'why';
    const b = decodeJourney(encodeJourney(j));
    expect([b.stock, b.her, b.jets, b.ended]).toEqual([j.stock, j.her, 1, 'why']);
    const o = JSON.parse(new TextDecoder().decode(encodeJourney(j)));
    for (const bad of [{ her: { hold: 4 } }, { stock: { lift: -1 } }, { stock: 7 }]) expect(() => decodeJourney(new TextEncoder().encode(JSON.stringify({ ...o, ...bad })))).toThrow('corrupt');
  });
  it('can always earn its first purchase: one hold of the cheapest ore pays for a machine, on any day', () => {
    const least = Math.min(...Object.values(MACHINE_PRICES).map((m) => m.cr));
    let worst = Infinity;
    for (let month = 0; month < 1; month += 0.02) for (let slot = 1; slot <= STORE_ORES.length; slot++) {
      const c = new Cargo(SHIPS.basic.holdKg);
      while (c.add({ kind: 'ore', slot }, 2000));
      worst = Math.min(worst, waresIn([c], Market.begin(month), 0)[0].all);
    }
    expect(worst).toBeGreaterThan(least * 2);
  });
});

describe('the mothership made better', () => {
  it('each step does what it says', () => {
    const V = T.voyage, f = herFrame({ ...NO_STEPS(), hold: 1, tank: 2, engine: 1, bay: 3 });
    expect(f).toEqual({ hold: V.hold + 200_000, tank: V.fuel * 1.5, push: V.push * 1.2, places: 5, autopilot: false, dry: V.dry });
    for (const p of HER_PART_IDS) expect(HER_PARTS[p].cost).toHaveLength(p === 'autopilot' ? 1 : 3);
    expect(herFrame({ ...NO_STEPS(), autopilot: 1 }).autopilot).toBe(true);
  });
  it('flies as it was made: more push, burning more for it, and keeps what is in her tank when she is made another', () => {
    const top = herFrame({ hold: 3, tank: 3, engine: 3, bay: 3, autopilot: 1 });
    const y = new Voyage([], () => 100), z = new Voyage([], () => 100, 0, top), go = { engine: true, pitch: 0, yaw: 0, roll: 0, side: 0, up: 0, back: false };
    expect(z.fuel).toBe(top.tank);
    expect(z.reach).toBeGreaterThan(y.reach);
    z.fuel = y.fuel;
    expect(z.push / y.push).toBeCloseTo(1.6, 6);
    y.leave();
    z.leave();
    const [a, b] = [y.fuel, z.fuel];
    for (let i = 0; i < 60; i++) {
      y.step(1 / 60, go);
      z.step(1 / 60, go);
    }
    expect((b - z.fuel) / (a - y.fuel)).toBeCloseTo(1.6, 2);
    const back = new Voyage([], () => 0, 0, top);
    back.fit(herFrame(NO_STEPS()));
    expect(back.fuel).toBe(T.voyage.fuel);
    back.fuel = 100;
    back.fit(top);
    expect(back.fuel).toBe(100);
  });
  it('her hulls: the present one as she was, a freighter with a bigger hold and tank and more places, a carrier with more places still', () => {
    const s = HULLS.standard, f = HULLS.freighter, c = HULLS.carrier, V = T.voyage;
    expect([s.hold, s.tank, s.push, s.dry, s.places, s.size]).toEqual([V.hold, V.fuel, V.push, V.dry, 2, 1]);
    expect(f.hold).toBeGreaterThan(s.hold);
    expect(f.tank).toBeGreaterThan(s.tank);
    expect(f.places).toBeGreaterThan(s.places);
    expect(c.places).toBeGreaterThan(f.places);
    expect(f.size).toBeGreaterThan(1);
    expect(c.size).toBeGreaterThan(f.size);
    const steps = { ...NO_STEPS(), tank: 2, bay: 1 };
    expect(herFrame(steps, 'freighter')).toMatchObject({ tank: f.tank * 1.5, places: f.places + 1, dry: f.dry });
    for (const id of HULL_IDS) {
      const most = herFrame({ hold: 3, tank: 3, engine: 3, bay: 3, autopilot: 1 }, id);
      expect(HER_MOST.tank).toBeGreaterThanOrEqual(most.tank);
      expect(HER_MOST.hold).toBeGreaterThanOrEqual(most.hold);
    }
  });
  it('a heavier hull goes less far on a tank', () => {
    expect(reach(100, 500, HULLS.carrier.dry)).toBeLessThan(reach(100, 500));
  });
});

describe('rent, lease to own or buy (leasing design)', () => {
  const buyerOf = (money: number): Buyer => {
    const market = new Market(0), fleet = Fleet.start();
    market.money = money;
    return { market, fleet, lender: Lender.start(1), stock: NO_KIT(), her: NO_STEPS(), hull: 'standard', jets: 0, arms: NO_ARMS(), locker: new Cargo(Infinity), newPack: () => 1, shed: () => true };
  };
  it('every shuttle has a rent and a lease to own a trip; the lease costs more than buying', () => {
    for (const id of SHIP_IDS) {
      const s = SHIPS[id];
      expect(s.rent).toBeGreaterThan(0);
      expect(s.lease[0] * s.lease[1]).toBeGreaterThan(s.price);
      expect(s.rent).toBeLessThan(s.lease[0]);
    }
  });
  it('rents with nothing paid now: the fee is on the next bill, and it goes back for nothing', () => {
    const b = buyerOf(0), o = rentOffer(b, 'hauler');
    expect([o.why, o.cost]).toEqual([null, SHIPS.hauler.rent]);
    expect(o.buy()).toBe(true);
    const n = b.fleet.list.at(-1)!.n;
    expect([b.market.money, b.lender.holding({ kind: 'shuttle', n }), o.done]).toEqual([0, 'rented', `Hauler rented: ${credits(SHIPS.hauler.rent)} a trip, on the bill`]);
    expect(handBackOffer(b, n).buy()).toBe(true);
    expect([b.fleet.get(n), b.lender.holding({ kind: 'shuttle', n })]).toEqual([undefined, 'owned']);
  });
  it('handing a rented one back leaves the fee of the trip it flew on the bill', () => {
    const b = buyerOf(0);
    rentOffer(b, 'hauler').buy();
    const n = b.fleet.list.at(-1)!.n;
    b.lender.drawUp({ had: 0, room: 0, t: 0 }, 0);
    const due = b.lender.due;
    handBackOffer(b, n).buy();
    expect(b.lender.due).toBe(due);
    expect(b.lender.bill!.lines.map((l) => l.text)).toContain('Hauler, rented');
  });
  it('leases to own over its trips, and can be bought out at the full price', () => {
    const b = buyerOf(SHIPS.scout.price), o = leaseOffer(b, 'scout');
    o.buy();
    const n = b.fleet.list.at(-1)!.n;
    expect(b.lender.contractOf({ kind: 'shuttle', n })).toMatchObject({ how: 'leaseToOwn', left: SHIPS.scout.lease[1] });
    const out = buyOutOffer(b, n);
    expect(out.cost).toBe(SHIPS.scout.price);
    expect(out.buy()).toBe(true);
    expect([b.market.money, b.lender.holding({ kind: 'shuttle', n })]).toEqual([0, 'owned']);
  });
  it('stops a lease: it goes back, nothing paid counts, and the start’s contract stays', () => {
    const b = buyerOf(500);
    leaseOffer(b, 'scout').buy();
    const n = b.fleet.list.at(-1)!.n;
    b.lender.drawUp({ had: 0, room: 0, t: 0 }, 0);
    const o = handBackOffer(b, n);
    expect([o.name, o.why]).toEqual(['Scout: stop the lease', null]);
    expect(o.buy()).toBe(true);
    expect([b.fleet.get(n), b.lender.contractOf({ kind: 'shuttle', n }), b.market.money]).toEqual([undefined, undefined, 500]);
    expect(b.lender.contracts).toHaveLength(1);
  });
  it('makes a leased one yours after its trips', () => {
    const b = buyerOf(0);
    leaseOffer(b, 'scout').buy();
    const n = b.fleet.list.at(-1)!.n, craft = { kind: 'shuttle', n } as const, owned: string[] = [];
    for (let i = 0; i < SHIPS.scout.lease[1]; i++) {
      expect(b.lender.holding(craft)).toBe('leaseToOwn');
      owned.push(...b.lender.drawUp({ had: 0, room: 0, t: 0 }, 0));
    }
    // The start’s lease runs out on the way too.
    expect([owned.filter((x) => x === 'Scout'), b.lender.holding(craft), b.fleet.get(n)?.id]).toEqual([['Scout'], 'owned', 'scout']);
  });
  it('buys the start’s lander out and keeps her part of the contract', () => {
    const b = buyerOf(SHIPS.basic.price);
    expect(buyOutOffer(b, 1).buy()).toBe(true);
    expect([b.market.money, b.lender.holding({ kind: 'shuttle', n: 1 }), b.lender.holding({ kind: 'her' })]).toEqual([0, 'owned', 'leaseToOwn']);
    expect(b.lender.contracts.map((k) => k.parts.map((p) => p.craft.kind))).toEqual([['her']]);
  });
  it('will not buy one out without the money, nor rent or lease without a place in her bay', () => {
    const b = buyerOf(SHIPS.basic.price - 1), out = buyOutOffer(b, 1);
    expect([out.why, out.buy(), b.lender.holding({ kind: 'shuttle', n: 1 })]).toEqual(['Not enough money', false, 'leaseToOwn']);
    expect(rentOffer(b, 'scout').buy()).toBe(true);
    for (const o of [rentOffer(b, 'crew'), leaseOffer(b, 'crew')]) expect([o.why, o.buy()]).toEqual(['No place left in her bay', false]);
    expect([b.fleet.list.length, b.lender.contracts.length]).toEqual([2, 2]);
  });
  it('will not hand back the only shuttle that flies, nor one that is yours, nor better a rented one', () => {
    const b = buyerOf(1e6);
    // A third place in her bay, for the one bought and the one rented.
    b.her.bay = 1;
    const mine = b.fleet.buy('scout', 9, b.market)!.n;
    expect(handBackOffer(b, mine).why).toBe('It is yours: nothing to hand back');
    expect(rentOffer(b, 'hauler').buy()).toBe(true);
    const n = b.fleet.list.at(-1)!.n;
    expect(partOffer(b, n, 'engine').why).toBe('Not on a rented ship');
    for (const s of b.fleet.list) if (s.n !== n) s.wrecked = true;
    expect(handBackOffer(b, n).why).toBe('You need a shuttle that flies');
  });
  it('neither brings back nor hands back a rented wreck: it goes back on the next bill, its fee and all', () => {
    const b = buyerOf(1e6);
    expect(rentOffer(b, 'hauler').buy()).toBe(true);
    const n = b.fleet.list.at(-1)!.n;
    b.fleet.get(n)!.wrecked = true;
    for (const o of [rebuildOffer(b, n), handBackOffer(b, n)]) expect([o.why, o.buy()]).toEqual(['It goes back to the lender on the next bill', false]);
    expect([b.market.money, b.fleet.get(n)?.wrecked, b.lender.holding({ kind: 'shuttle', n })]).toEqual([1e6, true, 'rented']);
  });
  it('the bay shows three terms for a shuttle for sale, and for one of yours what its holding allows', () => {
    const b = buyerOf(1e6);
    expect(termsOf(b, { kind: 'sale', id: 'crew' }).map((o) => o?.name)).toEqual(['Crew ship, rented', 'Crew ship, leased to own', 'Crew ship']);
    expect(termsOf(b, { kind: 'mine', n: 1, part: null }).map((o) => o?.name ?? null)).toEqual(['Basic lander: stop the lease', null, 'Basic lander: buy it outright']);
    // One just handed back may still be looked at for a moment.
    expect(termsOf(b, { kind: 'mine', n: 99, part: null })).toEqual([null, null, null]);
  });
  it('a bigger mothership: rented or leased, yours goes back; bought, an owned one trades in at half', () => {
    const b = buyerOf(1e8);
    // Leased, she is not yet yours: E on her plinth says how to make her so.
    expect(hullOffer(b, 'standard', 'owned').why).toBe('She is this one: 3 buys her outright');
    expect(hullOffer(b, 'standard', 'rented').why).toBe('She is this one: 3 buys her outright');
    expect(hullOffer(b, 'freighter', 'rented').buy()).toBe(true);
    expect([b.hull, b.lender.holding({ kind: 'her' }), b.lender.contractOf({ kind: 'her' })!.parts[0].fee]).toEqual(['freighter', 'rented', HULLS.freighter.rent]);
    // The start's lease on the present one ended with nothing counted; the lander's part goes on.
    expect(b.lender.holding({ kind: 'shuttle', n: 1 })).toBe('leaseToOwn');
    const o = hullOffer(b, 'carrier', 'owned');
    expect(o.cost).toBe(HULLS.carrier.price);
    o.buy();
    expect([b.hull, b.lender.holding({ kind: 'her' }), b.market.money]).toEqual(['carrier', 'owned', 1e8 - HULLS.carrier.price]);
    const half = HULLS.carrier.price / 2, lease = hullOffer(b, 'freighter', 'leaseToOwn'), before = b.market.money;
    lease.buy();
    expect(b.market.money).toBe(before + half);
    expect(lease.done).toBe(`Freighter, leased to own: ${credits(HULLS.freighter.lease[0])} a trip; yours counted for ${credits(half)}, paid to you`);
    expect(b.lender.contractOf({ kind: 'her' })).toMatchObject({ how: 'leaseToOwn', left: HULLS.freighter.lease[1] });
  });
  it('buying, takes half an owned one off the price, and pays back what is over it', () => {
    const b = buyerOf(1e6);
    b.lender.release({ kind: 'her' });
    b.lender.herPaid = HULLS.standard.price;
    const up = hullOffer(b, 'freighter', 'owned');
    expect(up.cost).toBe(HULLS.freighter.price - HULLS.standard.price / 2);
    expect(up.buy()).toBe(true);
    expect([b.market.money, up.done]).toEqual([1e6 - up.cost!, `Freighter bought, yours counted for ${credits(HULLS.standard.price / 2)}`]);
    b.hull = 'carrier';
    b.lender.herPaid = HULLS.carrier.price;
    b.market.money = 0;
    const down = hullOffer(b, 'standard', 'owned'), back = HULLS.carrier.price / 2 - HULLS.standard.price;
    expect([down.cost, down.why, down.buy(), b.hull, b.market.money]).toEqual([0, null, true, 'standard', back]);
    expect(down.done).toBe(`Mothership bought, yours counted for ${credits(HULLS.carrier.price / 2)}, ${credits(back)} of it paid back to you`);
  });
  it('will not take one too small for your shuttles', () => {
    const b = buyerOf(1e6);
    b.hull = 'carrier';
    for (let i = 0; i < 3; i++) b.fleet.buy('scout', 9, b.market);
    const o = hullOffer(b, 'standard', 'owned');
    expect([o.why, o.buy(), b.hull]).toEqual(['Her bay would be too small for your shuttles', false, 'carrier']);
  });
  it('buys one with the money, or not at all', () => {
    const b = buyerOf(HULLS.freighter.price - 1), o = hullOffer(b, 'freighter', 'owned');
    expect([o.why, o.buy(), b.hull, b.lender.holding({ kind: 'her' })]).toEqual(['Not enough money', false, 'standard', 'leaseToOwn']);
  });
  it('buys her outright while she is leased or rented, at her hull’s price; the lander’s part goes on', () => {
    const b = buyerOf(HULLS.standard.price), own = { kind: 'hull', id: 'standard' } as const;
    b.lender.drawUp({ had: 0, room: 0, t: 0 }, 0);
    const due = b.lender.due, [rent, lease, o] = termsOf(b, own);
    expect([rent, lease, o!.name, o!.cost, o!.why]).toEqual([null, null, 'Mothership: buy her outright', HULLS.standard.price, null]);
    expect(o!.buy()).toBe(true);
    expect([b.market.money, b.hull, b.lender.holding({ kind: 'her' }), b.lender.holding({ kind: 'shuttle', n: 1 }), b.lender.due]).toEqual([0, 'standard', 'owned', 'leaseToOwn', due]);
    expect(b.lender.contracts.map((k) => k.parts.map((p) => p.craft.kind))).toEqual([['shuttle']]);
    expect(termsOf(b, own).map((x) => x!.why)).toEqual(['She is this one', 'She is this one', 'She is this one']);
    b.market.money = HULLS.freighter.price;
    hullOffer(b, 'freighter', 'rented').buy();
    const rented = termsOf(b, { kind: 'hull', id: 'freighter' })[2]!;
    expect([rented.cost, rented.buy(), b.lender.holding({ kind: 'her' })]).toEqual([HULLS.freighter.price, true, 'owned']);
  });
  it('will not buy her out without the money, nor before you have signed for her', () => {
    const poor = buyerOf(HULLS.standard.price - 1), o = termsOf(poor, { kind: 'hull', id: 'standard' })[2]!;
    expect([o.why, o.buy(), poor.lender.holding({ kind: 'her' })]).toEqual(['Not enough money', false, 'leaseToOwn']);
    const b = buyerOf(1e8);
    b.lender = Lender.present(false);
    const u = termsOf(b, { kind: 'hull', id: 'standard' })[2]!;
    expect([u.why, u.buy(), b.market.money]).toEqual(['Sign for her first: at your next docking', false, 1e8]);
  });
  it('swaps none before you have signed for her: she is not yours to trade', () => {
    const b = buyerOf(1e8);
    b.lender = Lender.present(false);
    for (const how of ['rented', 'leaseToOwn', 'owned'] as const) {
      const o = hullOffer(b, 'freighter', how);
      expect([o.why, o.buy()]).toEqual(['Sign for her first: at your next docking', false]);
    }
    expect([b.hull, b.market.money, b.lender.contracts.length]).toEqual(['standard', 1e8, 0]);
  });
  it('leaves the bill already drawn up as it is: her old fee once, the new one from the next', () => {
    const b = buyerOf(1e8);
    b.lender.drawUp({ had: 0, room: 0, t: 0 }, 0);
    const due = b.lender.due;
    hullOffer(b, 'freighter', 'rented').buy();
    expect(b.lender.due).toBe(due);
    expect(b.lender.fees).toBe(HULLS.freighter.rent + T.lease.start.lander);
  });
  describe('a hull trades in for no more than was paid into it', () => {
    /** One trip: billed, `money` to pay it with, and off again. */
    const trip = (b: Buyer, money = 1e6) => {
      b.lender.drawUp({ had: 0, room: 0, t: 0 }, 0);
      const had = b.market.money;
      b.market.money = money;
      b.lender.pay(b.market);
      b.market.money = had;
      b.lender.undock();
    };
    /** cr paid to you on giving her up for a rented hull. */
    const traded = (b: Buyer) => {
      const had = b.market.money;
      expect(hullOffer(b, b.hull === 'freighter' ? 'standard' : 'freighter', 'rented').buy()).toBe(true);
      return b.market.money - had;
    };
    const half = (id: 'standard' | 'freighter' | 'carrier') => HULLS[id].price * T.lease.tradeIn;
    const herShare = T.lease.start.her * T.lease.start.trips;

    it('after the start’s lease, the mothership counts for what was paid on her, not for half her price', () => {
      const b = buyerOf(0);
      for (let i = 0; i < T.lease.start.trips; i++) trip(b);
      expect([b.lender.holding({ kind: 'her' }), b.lender.herPaid]).toEqual(['owned', herShare]);
      expect(herShare).toBeLessThan(half('standard'));
      const o = hullOffer(b, 'freighter', 'owned');
      expect(o.cost).toBe(HULLS.freighter.price - herShare);
      const lease = hullOffer(b, 'freighter', 'leaseToOwn');
      expect(lease.buy()).toBe(true);
      expect([b.market.money, lease.done!.includes(`yours counted for ${credits(herShare)}`), b.lender.herPaid]).toEqual([herShare, true, 0]);
    });
    it('counts nothing for one rented, or leased and not yet paid off', () => {
      const b = buyerOf(0);
      trip(b);
      expect(traded(b)).toBe(0);
      trip(b);
      expect([traded(b), b.lender.herPaid]).toEqual([0, 0]);
    });
    it('one bought outright counts half its price', () => {
      const b = buyerOf(HULLS.freighter.price);
      b.lender.take({ kind: 'shuttle', n: 9 }, 'Scout', 'rented', 1);
      expect(hullOffer(b, 'freighter', 'owned').buy()).toBe(true);
      expect([b.lender.herPaid, traded(b)]).toEqual([HULLS.freighter.price, half('freighter')]);
    });
    it('one bought with a trade-in counts the credit used as paid, and still no more than half its price', () => {
      const b = buyerOf(1e6);
      for (let i = 0; i < T.lease.start.trips; i++) trip(b);
      expect(hullOffer(b, 'freighter', 'owned').buy()).toBe(true);
      expect(b.lender.herPaid).toBe(HULLS.freighter.price);
      expect(traded(b)).toBe(half('freighter'));
    });
    it('one the trade-in covers whole counts its price as paid; the round trip still loses money', () => {
      const money = 1e6, b = buyerOf(money);
      b.lender.take({ kind: 'shuttle', n: 9 }, 'Scout', 'rented', 1);
      expect(hullOffer(b, 'carrier', 'owned').buy()).toBe(true);
      expect(hullOffer(b, 'standard', 'owned').buy()).toBe(true);
      expect(b.lender.herPaid).toBe(HULLS.standard.price);
      expect(traded(b)).toBe(Math.min(half('standard'), HULLS.standard.price));
      expect(b.market.money).toBeLessThan(money);
    });
    it('a lease to own paid off counts the fees paid, up to half the price', () => {
      const b = buyerOf(0);
      expect(hullOffer(b, 'freighter', 'leaseToOwn').buy()).toBe(true);
      for (let i = 0; i < HULLS.freighter.lease[1]; i++) trip(b);
      expect(b.lender.herPaid).toBe(HULLS.freighter.lease[0] * HULLS.freighter.lease[1]);
      expect(traded(b)).toBe(half('freighter'));
    });
    it('a fee not paid counts for nothing until the debt it became is cleared', () => {
      const b = buyerOf(0), fee = T.lease.start.her;
      trip(b, 0);
      for (let i = 1; i < T.lease.start.trips; i++) trip(b, b.lender.fees);
      expect([b.lender.holding({ kind: 'her' }), b.lender.herPaid < herShare, b.lender.debt > 0]).toEqual(['owned', true, true]);
      const before = b.lender.herPaid;
      for (let i = 0; i < 50 && b.lender.debt > 0; i++) trip(b);
      expect([b.lender.debt, b.lender.herPaid]).toEqual([0, before + fee]);
    });
    it('a missed fee paid by the cargo the lender takes counts too', () => {
      const b = buyerOf(0), hold = new Cargo(Infinity);
      trip(b, 0);
      for (let i = 0; i < 400; i++) hold.add({ kind: 'ore', slot: 1 }, 1000);
      b.lender.seize([hold], b.market, 0);
      expect([b.lender.debt, b.lender.herPaid]).toEqual([0, T.lease.start.her]);
    });
    it('bought out, counts what the lease had paid and the price, and an open bill’s fee once it is paid', () => {
      const b = buyerOf(HULLS.standard.price);
      trip(b);
      b.lender.drawUp({ had: 0, room: 0, t: 0 }, 0);
      expect(termsOf(b, { kind: 'hull', id: 'standard' })[2]!.buy()).toBe(true);
      b.market.money = 1e6;
      b.lender.pay(b.market);
      expect(b.lender.herPaid).toBe(2 * T.lease.start.her + HULLS.standard.price);
      expect(traded(b)).toBe(half('standard'));
    });
    it('an old bill paid after she was swapped counts nothing for the new one', () => {
      const b = buyerOf(0);
      b.lender.drawUp({ had: 0, room: 0, t: 0 }, 0);
      hullOffer(b, 'freighter', 'leaseToOwn').buy();
      b.market.money = 1e6;
      b.lender.pay(b.market);
      expect(b.lender.herPaid).toBe(0);
    });
    it('is kept by a save; a journey saved without it reads as nothing paid', () => {
      const j = newJourney();
      j.lender.herPaid = 1234;
      j.lender.drawUp({ had: 0, room: 0, t: 0 }, 0);
      const back = decodeJourney(encodeJourney(j)).lender;
      expect(back).toEqual(j.lender);
      const o = JSON.parse(new TextDecoder().decode(encodeJourney(j)));
      delete o.lender.herPaid;
      delete o.lender.herOwed;
      delete o.lender.bill.her;
      const old = decodeJourney(new TextEncoder().encode(JSON.stringify(o))).lender;
      expect([old.herPaid, old.herOwed, old.bill!.her]).toEqual([0, 0, 0]);
      expect(() => decodeJourney(new TextEncoder().encode(JSON.stringify({ ...o, lender: { ...o.lender, herPaid: -1 } })))).toThrow('corrupt');
    });
  });
  it('the bay shows three terms for a hull', () => {
    expect(termsOf(buyerOf(1e6), { kind: 'hull', id: 'carrier' }).map((o) => o?.name)).toEqual(['Carrier, rented', 'Carrier, leased to own', 'Carrier']);
  });
});
