import { describe, expect, it } from 'vitest';
import { ITEM_IDS } from '../../src/data/items';
import { MULES, NO_MULES, SOLD_MULES } from '../../src/data/mules';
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
import { armOffer, herOffer, itemOffer, jetsOffer, machineOffer, muleOffer, partOffer, places, rebuildOffer, shipOffer, type Buyer } from '../../src/game/shop';
import { Office } from '../../src/game/office';
import { waresIn } from '../../src/game/trade';
import { reach } from '../../src/space/orbit';
import { Voyage } from '../../src/space/voyage';
import { allLicences } from './allLicences';

const buyer = (cr: number): Buyer & { gear: Gear } => {
  const gear = new Gear(), market = new Market(0);
  market.money = cr;
  return { gear, licences: allLicences(), market, fleet: Fleet.start(), office: Office.owner('standard', false), stock: NO_KIT(), her: NO_STEPS(), hull: 'standard', jets: 0, mules: NO_MULES(), arms: NO_ARMS(), locker: new Cargo(Infinity), newPack: () => gear.newPack(), shed: () => true };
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
      ...ITEM_IDS.map((id) => itemOffer(b, id)), jetsOffer(b), ...SOLD_MULES.map((id) => muleOffer(b, id)), ...ARM_IDS.flatMap((k) => [armOffer(b, k, 'next'), armOffer(b, k, 'speed')]), partOffer(b, 1, 'engine'), partOffer(b, 1, 'steering'),
    ];
    const state = () => JSON.stringify([b.fleet, b.stock, b.her, b.jets, b.mules, b.arms, b.locker]);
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

describe('mules', () => {
  it('are sold one at a time, for as many bases as you like, and kept in the journey', () => {
    const j = newJourney(), b = { ...buyer(20_000), mules: j.mules };
    expect([muleOffer(b, 'expedition').cost, muleOffer(b, 'pearl').cost]).toEqual([5000, 9000]);
    expect([muleOffer(b, 'expedition').buy(), muleOffer(b, 'expedition').buy(), muleOffer(b, 'pearl').buy(), muleOffer(b, 'pearl').buy()]).toEqual([true, true, true, false]);
    expect(j.mules).toEqual({ expedition: 2, pearl: 1 });
    expect(decodeJourney(encodeJourney(j)).mules).toEqual(j.mules);
    const o = JSON.parse(new TextDecoder().decode(encodeJourney(j))), read = (mules: unknown) => decodeJourney(new TextEncoder().encode(JSON.stringify({ ...o, mules }))).mules;
    expect(read(undefined)).toEqual(NO_MULES());
    for (const bad of [null, { pearl: -1 }, { pearl: 0.5 }]) expect(() => read(bad)).toThrow('corrupt');
  });
  it('the starter carries the least and the dearest 25 t', () => {
    expect([MULES.machine.kg, MULES.expedition.kg, MULES.pearl.kg]).toEqual([10_000, 16_000, 25_000]);
    expect(MULES.machine.price).toBe(0);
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
    expect(f).toEqual({ hold: V.hold + 200_000, tank: V.fuel * 1.5, push: V.push * 1.2, places: 5, autopilot: false, dry: V.dry, habit: HULLS.standard.habit });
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

describe('rented craft at the shop (flight office design)', () => {
  it('fits no parts on a rented shuttle, and a rented wreck goes back rather than being brought back', () => {
    const b = buyer(1e6);
    b.office.rentIn(b.fleet.flying.n);
    expect(partOffer(b, b.fleet.flying.n, 'engine').why).toBe('Not on a rented ship');
    b.fleet.wreck();
    expect(rebuildOffer(b, b.fleet.flying.n).why).toBe('It goes back to the flight office at the dock');
  });

  it('fits no steps on a rented mothership; on yours, on any hull', () => {
    const b = buyer(1e6);
    expect(herOffer(b, 'hold').why).toBeNull();
    b.office.own = null;
    expect(herOffer(b, 'hold').why).toBe('Not on a rented mothership');
    b.office.own = b.hull = 'carrier';
    expect(herOffer(b, 'hold').why).toBeNull();
  });
});
