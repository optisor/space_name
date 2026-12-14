import { describe, expect, it } from 'vitest';
import type { ModuleKind } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import { BREATH_SECONDS_PER_KG, Base, NO_AIR, snapTo, sunHeight, type Module, type NewModule } from '../../src/game/base';
import { Cargo } from '../../src/game/cargo';
import { Oxygen } from '../../src/game/oxygen';
import { ShipAir } from '../../src/game/shipAir';
import { WORLD_LOOKS } from '../../src/render/presets';
import { GRANITE } from '../../src/geology/materials';

const H = 48 / 3600; // real hours in one game second
const LEGS = [0.2, 0.2, 0.2, 0.2];
const mod = (kind: ModuleKind, x: number, z: number, yaw = 0, y = 0.2): NewModule => ({ kind, x, y, z, yaw, legs: [...LEGS], paid: new Cargo(Infinity) });
const net = (kinds: ModuleKind[]): Base => {
  const b = new Base();
  kinds.forEach((k, i) => b.add(mod(k, 20 + 10 * i, 30)));
  return b;
};
function outpost(): { base: Base; h: Module; c: Module; a: Module } {
  const base = new Base();
  const h = base.add(mod('habitat', 20, 0));
  const s1 = snapTo(base, 'corridor', 20, 5.5)!;
  const c = base.add(mod('corridor', s1.x, s1.z, s1.yaw, s1.y));
  const s2 = snapTo(base, 'airlock', 20, 8.8)!;
  const a = base.add(mod('airlock', s2.x, s2.z, s2.yaw, s2.y));
  return { base, h, c, a };
}

describe('the network', () => {
  it('splits water into oxygen with the sun', () => {
    const b = net(['solar', 'generator']);
    b.water = 10;
    b.step(1, 1, () => 0);
    const split = (2 * H) / 5.5;
    expect(b.network.solarKW).toBeCloseTo(2, 9);
    expect(b.network.usedKW).toBeCloseTo(2, 9);
    expect(b.water).toBeCloseTo(10 - split, 9);
    expect(b.oxygen).toBeCloseTo(split * 0.889, 9);
    expect(b.network.machines).toEqual([
      { name: 'Solar array 1', text: '2.0 kW' }, { name: 'Oxygen generator 1', text: 'Splitting water · 2.0 kW' },
    ]);
  });

  it('makes nothing without sun', () => {
    const b = net(['solar', 'generator']);
    b.water = 10;
    b.step(1, 0, () => 0);
    expect(b.water).toBe(10);
    expect(b.oxygen).toBe(0);
    expect(b.network.machines.map((m) => m.text)).toEqual(['No sun', 'No power']);
  });

  it('runs the generator first, up to 3 kW, and the extractor with what is left', () => {
    const b = net(['solar', 'solar', 'generator', 'extractor']);
    b.water = 10;
    let calls = 0;
    const feed = () => {
      calls++;
      return 5;
    };
    b.step(1, 1, feed);
    const split = (3 * H) / 5.5, melt = H / 0.25;
    expect(b.water).toBeCloseTo(10 - split + melt, 9);
    expect(b.hopper).toBeCloseTo(5 - melt, 9);
    expect(calls).toBe(1);
    expect(b.network.usedKW).toBeCloseTo(4, 9);
    expect(b.network.machines.map((m) => `${m.name}: ${m.text}`)).toEqual([
      'Solar array 1: 2.0 kW', 'Solar array 2: 2.0 kW', 'Oxygen generator 1: Splitting water · 3.0 kW', 'Water extractor 1: Melting ice · 1.0 kW',
    ]);
    b.step(1, 1, feed);
    expect(calls).toBe(1); // the hopper still holds water
  });

  it('stops when the stores are full', () => {
    const b = net(['solar', 'generator', 'extractor']);
    b.water = 2000;
    b.oxygen = 200;
    let calls = 0;
    b.step(1, 1, () => ++calls);
    expect(calls).toBe(0);
    expect(b.network.usedKW).toBe(0);
    expect(b.network.machines.map((m) => m.text)).toEqual(['2.0 kW', 'Oxygen store full', 'Water store full']);
  });

  it('says when there is no ice or no water', () => {
    const e = net(['solar', 'extractor']);
    e.step(1, 1, () => 0);
    expect(e.network.machines[1].text).toBe('No ice in the hold');
    const g = net(['solar', 'generator']);
    g.step(1, 1, () => 0);
    expect(g.network.machines[1].text).toBe('No water');
  });

  it('steps once per whole second', () => {
    const b = net(['solar', 'generator']);
    b.water = 10;
    const split = (2 * H) / 5.5;
    b.step(0.5, 1, () => 0);
    expect(b.water).toBe(10);
    b.step(0.6, 1, () => 0);
    expect(b.water).toBeCloseTo(10 - split, 9);
    b.step(2, 1, () => 0);
    expect(b.water).toBeCloseTo(10 - 3 * split, 9);
  });

  it("takes the sun's height from a world's sun direction", () => {
    expect(sunHeight([-0.9, 0.4, 0.25])).toBeCloseTo(0.4 / Math.hypot(-0.9, 0.4, 0.25), 9);
    expect(sunHeight([0, -1, 0])).toBe(0);
    expect(sunHeight([0, 0, 0])).toBe(0);
    for (const look of Object.values(WORLD_LOOKS)) {
      expect(sunHeight(look.atmosphere.sunDir)).toBeGreaterThan(0);
      expect(sunHeight(look.atmosphere.sunDir)).toBeLessThan(1);
    }
  });
});

describe('air', () => {
  it('breathes 1 kg of oxygen in about 2,143 seconds', () => {
    expect(BREATH_SECONDS_PER_KG).toBeCloseTo(2143, 0);
    const b = new Base();
    b.oxygen = 1;
    expect(b.breathe(1000)).toBe(true);
    expect(b.oxygen).toBeCloseTo(1 - 1000 / BREATH_SECONDS_PER_KG, 9);
    b.oxygen = 0;
    expect(b.breathe(1)).toBe(false);
  });

  it('refills the suit tank and tops up the lander from its oxygen', () => {
    const b = new Base();
    b.oxygen = 1;
    const tank = new Oxygen();
    tank.step(300, false);
    expect(b.refill(tank)).toBeCloseTo(300, 9);
    expect(tank.left).toBe(tank.capacity);
    expect(b.oxygen).toBeCloseTo(1 - 300 / BREATH_SECONDS_PER_KG, 9);
    const ship = ShipAir.full();
    const full = ship.seconds;
    ship.seconds = full - 100;
    b.oxygen = 1;
    expect(b.topUp(ship)).toBeCloseTo(100, 9);
    expect(ship.seconds).toBe(full);
    expect(b.oxygen).toBeCloseTo(1 - 100 / BREATH_SECONDS_PER_KG, 9);
    ship.seconds = 0;
    b.oxygen = 1;
    b.topUp(ship);
    expect(ship.seconds).toBeCloseTo(BREATH_SECONDS_PER_KG, 6);
    expect(b.oxygen).toBeCloseTo(0, 9);
  });

  it('is breathable in a group with an airlock, and in an airlock once cycled in', () => {
    const { base, h, a } = outpost();
    const inHab = { x: 20, y: 1.2, z: 0 }, inLock = { x: 20, y: 1.2, z: 8.8 };
    expect(base.air(inHab)).toEqual({ module: h, breathable: true, refill: false });
    expect(base.air(inLock)).toEqual({ module: a, breathable: false, refill: false });
    expect(base.air({ x: 40, y: 1.2, z: 0 })).toBe(NO_AIR);
    const alone = new Base();
    alone.add(mod('habitat', 20, 0));
    expect(alone.air(inHab).breathable).toBe(false);
  });

  it('cycles an airlock in 2 s with both doors shut meanwhile', () => {
    const { base, a } = outpost();
    const rev = base.revision;
    expect(base.cycle(a.id)).toBe(true);
    expect(base.revision).toBeGreaterThan(rev);
    expect(base.lock(a.id)).toBe('toIn');
    expect(base.cycle(a.id)).toBe(false);
    expect(base.shapeModules()[2].open).toEqual([false, false]);
    base.step(1.9, 0, () => 0);
    expect(base.lock(a.id)).toBe('toIn');
    base.step(0.2, 0, () => 0);
    expect(base.lock(a.id)).toBe('in');
    expect(base.shapeModules()[2].open).toEqual([true, false]);
    expect(base.air({ x: 20, y: 1.2, z: 8.8 })).toEqual({ module: a, breathable: true, refill: true });
    expect(base.cycle(a.id)).toBe(true);
    expect(base.lock(a.id)).toBe('toOut');
    base.step(2, 0, () => 0);
    expect(base.lock(a.id)).toBe('out');
    expect(base.cycle(999)).toBe(false);
  });

  it('finds the airlock E works on and keeps its doors clear', () => {
    const { base, a } = outpost();
    expect(base.lockNear({ x: 20, y: 1.2, z: 8.8 })?.id).toBe(a.id);   // inside it
    expect(base.lockNear({ x: 20, y: 1.2, z: 11 })?.id).toBe(a.id);    // at its outer door
    expect(base.lockNear({ x: 20, y: 1.2, z: 6.5 })?.id).toBe(a.id);   // in the corridor at its inner door
    expect(base.lockNear({ x: 40, y: 1.2, z: 0 })).toBeNull();
    expect(base.doorClear(a, { x: 20, y: 0.2, z: 8.8 })).toBe(true);
    expect(base.doorClear(a, { x: 20, y: 0.2, z: 10 })).toBe(false);
    expect(base.doorClear(a, { x: 20, y: 0.2, z: 7.6 })).toBe(false);
    expect(base.doorClear(a, { x: 20, y: 0.2, z: 11 })).toBe(true);
    // The mule too: nosed into the outer doorway it blocks the doors; just outside, or alongside, it does not.
    const you = { x: 20, y: 0.2, z: 8.8 };
    expect(base.doorClear(a, you, { x: 20, y: 0.2, z: 10.8, heading: 0 })).toBe(false);
    expect(base.doorClear(a, you, { x: 20.9, y: 0.2, z: 10.6, heading: Math.PI / 2 })).toBe(false);
    expect(base.doorClear(a, you, { x: 20, y: 0.2, z: 11.2, heading: 0 })).toBe(true);
    expect(base.doorClear(a, you, { x: 22, y: 0.2, z: 10, heading: 0 })).toBe(true);
  });
});

describe('the base as JSON', () => {
  it('keeps modules, what they cost, the airlocks and the stores', () => {
    const { base, h, a } = outpost();
    h.paid.add({ kind: 'block', material: GRANITE }, 2700);
    base.cycle(a.id); // cycling in: saved as in
    base.water = 12.5;
    base.oxygen = 3.25;
    base.hopper = 0.7;
    const back = Base.fromJSON(JSON.parse(JSON.stringify(base.toJSON())));
    expect(back.toJSON()).toEqual(base.toJSON());
    expect(back.lock(a.id)).toBe('in');
    expect(back.get(h.id)?.paid.kg()).toBe(2700);
    expect(back.groups()).toEqual(base.groups());
    expect(back.add(mod('solar', 60, 60)).id).toBe(4);
  });

  it('loads a save made under looser tuning: stores cut to their maxima, long legs kept', () => {
    const good = outpost().base.toJSON();
    const legs = [0.2, 0.2, 0.2, T.base.legMax + 1];
    const back = Base.fromJSON(JSON.parse(JSON.stringify({
      ...good, water: T.base.waterMaxKg + 500, oxygen: T.base.oxygenMaxKg + 5, modules: [{ ...good.modules[0], legs }, ...good.modules.slice(1)],
    })));
    expect(back.water).toBe(T.base.waterMaxKg);
    expect(back.oxygen).toBe(T.base.oxygenMaxKg);
    expect(back.modules[0].legs).toEqual(legs);
  });

  it('rejects anything wrong', () => {
    const good = outpost().base.toJSON();
    const bad = (o: unknown) => () => Base.fromJSON(JSON.parse(JSON.stringify(o)));
    expect(bad({ ...good, v: 2 })).toThrow('Base is corrupt');
    expect(bad({ ...good, water: NaN })).toThrow('Base is corrupt');
    expect(bad({ ...good, water: -1 })).toThrow('Base is corrupt');
    expect(bad({ ...good, oxygen: -1 })).toThrow('Base is corrupt');
    expect(bad({ ...good, modules: [{ ...good.modules[0], kind: 'greenhouse' }] })).toThrow('Base is corrupt');
    expect(bad({ ...good, modules: [good.modules[0], good.modules[0]] })).toThrow('Base is corrupt');
    expect(bad({ ...good, modules: [{ ...good.modules[2], lock: undefined }] })).toThrow('Base is corrupt');
    expect(bad({ ...good, modules: [{ ...good.modules[0], legs: [0.2, 0.2, 0.2] }] })).toThrow('Base is corrupt');
    expect(bad({ ...good, modules: [{ ...good.modules[0], legs: [0.2, 0.2, 0.2, 11] }] })).toThrow('Base is corrupt');
    expect(bad({ ...good, modules: [{ ...good.modules[0], legs: [0.2, 0.2, 0.2, -0.1] }] })).toThrow('Base is corrupt');
    expect(bad({ ...good, nextId: 2 })).toThrow('Base is corrupt');
    expect(bad({ ...good, modules: [{ ...good.modules[0], paid: { v: 9 } }] })).toThrow('Base is corrupt');
  });
});
