import { describe, expect, it } from 'vitest';
import { STARTER_KIT } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import {
  Base, NEW_NODE, ON_WIRE, NEEDS_SUPPORT, accessPoint, cellBox, plan, planBelt, planHatch, planLamp, planPole, userPoint, wireClear, wireHits, wirePoint,
  type PlaceEnv, type PowerEnv,
} from '../../src/game/base';
import type { Solidity } from '../../src/game/player';
import { EMPTY, type CellAt } from '../../src/game/rooms';
import { BASALT } from '../../src/geology/materials';

const P = T.power;
const key = (x: number, y: number, z: number) => `${x},${y},${z}`;
/** Ground under y = 0, and any cells listed closed. */
const world = (closed: string[] = [], open = (_x: number, y: number, _z: number) => y >= 0): PowerEnv => {
  const shut = new Set(closed);
  return { open: (x, y, z) => open(x, y, z) && !shut.has(key(x, y, z)), short: () => null };
};
const FAR = { x: -60, y: 0, z: -60 };
const FLAT: Solidity = (_x, y) => -y;
const penv = (o: Partial<PlaceEnv> = {}): PlaceEnv => ({ world: FLAT, lander: FAR, bodies: [], short: () => null, ...o });
const ground: CellAt = (_x, y) => (y < 0 ? BASALT : EMPTY);
const henv = { world: ground, lander: FAR, bodies: [], short: () => null };

/** A base with floor poles at the cells given, each with no wires. */
function poles(...cells: [number, number, number][]): { base: Base; ids: number[] } {
  const base = new Base();
  const ids = cells.map(([x, y, z]) => base.addPole({ x, y, z, bracket: false, fromKit: true }).id);
  return { base, ids };
}

describe('planPole', () => {
  it('stands on a floor, hangs from a wall or ceiling as a bracket, and is refused in open air', () => {
    const base = new Base();
    const floor = planPole(base, { x: 10, y: 0, z: 10 }, world());
    expect(floor).toMatchObject({ kind: 'pole', x: 10, y: 0, z: 10, bracket: false, wires: [], why: null });
    // A tunnel with its ceiling at y = 3: a cell under the ceiling is a bracket.
    const tunnel = world([], (_x, y) => y >= 0 && y < 3);
    expect(planPole(base, { x: 10, y: 2, z: 10 }, tunnel)).toMatchObject({ bracket: true, why: null });
    // A floor with no headroom is a bracket too.
    expect(planPole(base, { x: 10, y: 0, z: 10 }, world([key(10, 1, 10)]))).toMatchObject({ bracket: true, why: null });
    expect(planPole(base, { x: 10, y: 5, z: 10 }, world()).why).toBe(NEEDS_SUPPORT);
    expect(NEEDS_SUPPORT).toBe('It needs a floor, a wall or a ceiling');
    expect(planPole(base, { x: 10, y: -1, z: 10 }, world()).why).toBe('Blocked');
  });

  it('is refused on another pole, a lamp or a belt, and when the kit is out', () => {
    const { base } = poles([10, 0, 10]);
    base.addLamp({ kind: 'lamp', x: 12, y: 0, z: 10, fromKit: true });
    base.addBelt({ x: 14, y: 0, z: 10, dir: 0, fromKit: true });
    expect(planPole(base, { x: 10, y: 0, z: 10 }, world()).why).toBe('Blocked');
    // A floor pole takes the cell above too.
    expect(planPole(base, { x: 10, y: 1, z: 10 }, world([key(10, 2, 10)])).why).toBe('Blocked');
    expect(planPole(base, { x: 12, y: 0, z: 10 }, world()).why).toBe('Blocked');
    expect(planPole(base, { x: 14, y: 0, z: 10 }, world()).why).toBe('Blocked');
    expect(planPole(base, { x: 20, y: 0, z: 10 }, { ...world(), short: (k) => (k === 'pole' ? 'None left in the kit' : null) }).why).toBe('None left in the kit');
  });

  it('wires to the nearest node of each network in reach, and not behind a block', () => {
    const { base, ids } = poles([0, 0, 0], [3, 0, 0], [0, 0, 6], [30, 0, 0]);
    const [a, b, c] = ids;
    base.addWire(a, b);
    const p = planPole(base, { x: 5, y: 0, z: 0 }, world());
    expect(p.why).toBeNull();
    // b (2 m) rather than a (5 m) for the first network; c (7.8 m) for the second; the far pole is out of reach.
    expect(p.wires).toEqual([{ a: NEW_NODE, b }, { a: NEW_NODE, b: c }]);
    // A block half way to c, at the wires' height.
    const hid = planPole(base, { x: 5, y: 0, z: 0 }, world([key(3, 1, 3)]));
    expect(hid.wires).toEqual([{ a: NEW_NODE, b }]);
    base.build(p, true);
    expect(base.wires).toHaveLength(3);
    expect(base.kit.pole).toBe(STARTER_KIT.pole - 1);
  });

  it('sees through no machine', () => {
    const { base, ids } = poles([20, 0, 0]);
    base.add({ kind: 'generator', x: 25.5, y: 0.2, z: 0.5, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2] });
    const from = wirePoint(base, ids[0])!;
    expect(wireClear(base, from, { x: 30.5, y: from.y, z: 0.5 }, world())).toBe(false);
    expect(wireClear(base, from, { x: 20.5, y: from.y, z: 8.5 }, world())).toBe(true);
  });
});

describe('wire points', () => {
  it('puts a floor pole at its top, a bracket at its middle, a source at its mast', () => {
    const base = new Base();
    const f = base.addPole({ x: 1, y: 2, z: 3, bracket: false, fromKit: true });
    const br = base.addPole({ x: 1, y: 2, z: 5, bracket: true, fromKit: true });
    expect(wirePoint(base, f.id)).toEqual({ x: 1.5, y: 2 + P.poleHeight, z: 3.5 });
    expect(wirePoint(base, br.id)).toEqual({ x: 1.5, y: 2.5, z: 5.5 });
    const s = base.add({ kind: 'battery', x: 10, y: 1, z: 0, yaw: Math.PI / 2, legs: [0.2, 0.2, 0.2, 0.2] });
    const ap = accessPoint(s);
    expect(ap.x).toBeCloseTo(10, 9);
    expect(ap.z).toBeCloseTo(-(0.6 + P.mastOut), 9);
    expect(ap.y).toBeCloseTo(1 + P.mastHeight, 9);
    expect(wirePoint(base, s.id)).toEqual(ap);
    const g = base.add({ kind: 'generator', x: 20, y: 1, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2] });
    expect(wirePoint(base, g.id)).toBeNull();
    expect(userPoint(base, g.id)).toEqual({ x: 20, y: 2, z: 0 });
    const l = base.addLamp({ kind: 'lamp', x: 4, y: 0, z: 4, fromKit: true });
    const pl = base.addLamp({ kind: 'polelamp', x: 6, y: 0, z: 4, fromKit: true });
    expect(userPoint(base, l.id)).toEqual({ x: 4.5, y: 0.5, z: 4.5 });
    expect(userPoint(base, pl.id)).toEqual({ x: 6.5, y: P.poleLampLight, z: 4.5 });
  });
});

describe('a power wire runs there', () => {
  // A wire 1.9 m up along z = 0.5, from x = 20.5 to x = 28.5.
  const wired = () => {
    const { base, ids } = poles([20, 0, 0], [28, 0, 0]);
    base.addWire(ids[0], ids[1]);
    return base;
  };

  it('refuses a block cell, a machine, a hatch, a pole and a lamp on the wire', () => {
    const base = wired();
    expect(wireHits(base, cellBox({ x: 24, y: 1, z: 0 }))).toBe(true);
    expect(wireHits(base, cellBox({ x: 24, y: 0, z: 0 }))).toBe(false);
    expect(wireHits(base, cellBox({ x: 24, y: 1, z: 1 }))).toBe(false);
    expect(plan(base, 'generator', { x: 24.5, y: 0, z: 0.5 }, 0, penv()).why).toBe(ON_WIRE);
    expect(ON_WIRE).toBe('A power wire runs there');
    expect(plan(base, 'generator', { x: 24.5, y: 0, z: 6 }, 0, penv()).why).toBeNull();
    expect(planHatch(base, { x: 24, y: 0, z: 0 }, 0, henv).why).toBe(ON_WIRE);
    expect(planHatch(base, { x: 24, y: 0, z: 3 }, 0, henv).why).toBeNull();
    // A floor pole rises into the wire's cells; a lamp in a wire's cell.
    expect(planPole(base, { x: 24, y: 0, z: 0 }, world()).why).toBe(ON_WIRE);
    expect(planLamp(base, 'lamp', { x: 24, y: 1, z: 0 }, world([key(24, 2, 0)])).why).toBe(ON_WIRE);
    expect(planLamp(base, 'polelamp', { x: 24, y: 0, z: 0 }, world()).why).toBe(ON_WIRE);
  });

  it('refuses a belt in a low wire', () => {
    const { base, ids } = poles([20, 0, 0], [28, 0, 0]);
    base.removePole(ids[0]);
    base.removePole(ids[1]);
    const a = base.addPole({ x: 20, y: 0, z: 0, bracket: true, fromKit: true }), b = base.addPole({ x: 28, y: 0, z: 0, bracket: true, fromKit: true });
    base.addWire(a.id, b.id);
    expect(planBelt(base, { x: 24, y: 0, z: 0 }, 0, henv).why).toBe(ON_WIRE);
    expect(planBelt(base, { x: 24, y: 0, z: 2 }, 0, henv).why).toBeNull();
  });
});

describe('sources', () => {
  it('a solar array or a battery is wired from its access point when planned', () => {
    const { base, ids } = poles([20, 0, 0]);
    const p = plan(base, 'battery', { x: 16, y: 0, z: 0.5 }, 0, penv());
    expect(p.why).toBeNull();
    expect(p.wires).toEqual([{ a: NEW_NODE, b: ids[0] }]);
    base.build(p, true);
    const bat = base.modules[0];
    expect(base.wires).toEqual([{ a: bat.id, b: ids[0] }]);
    expect(base.charge.get(bat.id)).toBe(0);
    expect(base.kit.battery).toBe(STARTER_KIT.battery - 1);
    // A generator is not a node.
    expect(plan(base, 'generator', { x: 20.5, y: 0, z: 6 }, 0, penv()).wires ?? []).toEqual([]);
  });

  it('taking back a source drops its wires and charge', () => {
    const { base, ids } = poles([20, 0, 0]);
    base.build(plan(base, 'battery', { x: 16, y: 0, z: 0.5 }, 0, penv()), true);
    const bat = base.modules[0];
    base.charge.set(bat.id, 5);
    base.takeBack({ kind: 'module', module: bat });
    expect(base.wires).toEqual([]);
    expect(base.charge.has(bat.id)).toBe(false);
    expect(base.poles.map((p) => p.id)).toEqual(ids);
  });
});

describe('planLamp', () => {
  it('a wall lamp needs a closed face; a pole lamp needs a floor and headroom', () => {
    const base = new Base();
    expect(planLamp(base, 'lamp', { x: 10, y: 0, z: 10 }, world())).toEqual({ kind: 'lamp', x: 10, y: 0, z: 10, why: null });
    expect(planLamp(base, 'lamp', { x: 10, y: 3, z: 10 }, world([key(11, 3, 10)])).why).toBeNull();
    expect(planLamp(base, 'lamp', { x: 10, y: 5, z: 10 }, world()).why).toBe(NEEDS_SUPPORT);
    expect(planLamp(base, 'polelamp', { x: 10, y: 0, z: 10 }, world())).toEqual({ kind: 'polelamp', x: 10, y: 0, z: 10, why: null });
    expect(planLamp(base, 'polelamp', { x: 10, y: 5, z: 10 }, world([key(11, 5, 10)])).why).toBe('It needs a floor');
    expect(planLamp(base, 'polelamp', { x: 10, y: 0, z: 10 }, world([key(10, 1, 10)])).why).toBe('No room above it');
  });

  it('is refused on another piece and when the kit is out; building takes it from the kit', () => {
    const { base } = poles([10, 0, 10]);
    expect(planLamp(base, 'lamp', { x: 10, y: 0, z: 10 }, world()).why).toBe('Blocked');
    expect(planLamp(base, 'lamp', { x: 10, y: 1, z: 10 }, world()).why).toBe('Blocked');
    const short = { ...world(), short: (k: string) => (k === 'polelamp' ? 'None left in the kit' : null) };
    expect(planLamp(base, 'polelamp', { x: 12, y: 0, z: 10 }, short).why).toBe('None left in the kit');
    base.build(planLamp(base, 'polelamp', { x: 12, y: 0, z: 10 }, world()), true);
    expect(base.kit.polelamp).toBe(STARTER_KIT.polelamp - 1);
    // A pole lamp takes the cell above.
    expect(planLamp(base, 'lamp', { x: 12, y: 1, z: 10 }, world()).why).toBe('Blocked');
    const r = base.takeBack({ kind: 'lamp', lamp: base.lamps[0] });
    expect(r).toEqual({ kind: 'polelamp', fromKit: true });
    expect(base.kit.polelamp).toBe(STARTER_KIT.polelamp);
  });
});

describe('protects', () => {
  it('keeps the block under a floor pole and a pole lamp, and the pieces\' cells; not a bracket\'s wall', () => {
    const base = new Base();
    base.addPole({ x: 1, y: 0, z: 1, bracket: false, fromKit: true });
    base.addPole({ x: 3, y: 0, z: 1, bracket: true, fromKit: true });
    base.addLamp({ kind: 'polelamp', x: 5, y: 0, z: 1, fromKit: true });
    base.addLamp({ kind: 'lamp', x: 7, y: 0, z: 1, fromKit: true });
    expect(base.protects({ x: 1, y: -1, z: 1 })).toBe(true);
    expect(base.protects({ x: 1, y: 0, z: 1 })).toBe(true);
    expect(base.protects({ x: 1, y: 1, z: 1 })).toBe(true);
    expect(base.protects({ x: 3, y: -1, z: 1 })).toBe(false);
    expect(base.protects({ x: 4, y: 0, z: 1 })).toBe(false);
    expect(base.protects({ x: 5, y: -1, z: 1 })).toBe(true);
    expect(base.protects({ x: 7, y: -1, z: 1 })).toBe(false);
    expect(base.protects({ x: 7, y: 0, z: 1 })).toBe(true);
  });
});

describe('saving', () => {
  const full = () => {
    const base = new Base();
    const bat = base.add({ kind: 'battery', x: 16, y: 0.2, z: 0.5, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], fromKit: true });
    const a = base.addPole({ x: 20, y: 0, z: 0, bracket: false, fromKit: true });
    const b = base.addPole({ x: 20, y: 4, z: 6, bracket: true, fromKit: false });
    base.addWire(bat.id, a.id);
    base.addWire(a.id, b.id);
    base.addLamp({ kind: 'lamp', x: 22, y: 0, z: 0, fromKit: true });
    base.addLamp({ kind: 'polelamp', x: 22, y: 0, z: 2, fromKit: false });
    base.charge.set(bat.id, 7.5);
    return { base, bat, a, b };
  };

  it('round-trips poles, lamps, wires and charge', () => {
    const { base } = full();
    const j = JSON.parse(JSON.stringify(base.toJSON()));
    const back = Base.fromJSON(j);
    expect(back.toJSON()).toEqual(base.toJSON());
    expect(back.poles).toEqual(base.poles);
    expect(back.lamps).toEqual(base.lamps);
    expect(back.wires).toEqual(base.wires);
    expect([...back.charge]).toEqual([...base.charge]);
  });

  it('clamps a battery\'s charge', () => {
    const { base, bat } = full();
    const j = JSON.parse(JSON.stringify(base.toJSON()));
    j.charge = [{ id: bat.id, kwh: 99 }];
    expect(Base.fromJSON(j).charge.get(bat.id)).toBe(P.batteryKWh);
    j.charge = [{ id: bat.id, kwh: -3 }];
    expect(Base.fromJSON(j).charge.get(bat.id)).toBe(0);
  });

  it('loads an old save without the fields, with the starter kit counts less those placed', () => {
    const old = JSON.parse(JSON.stringify(new Base().toJSON()));
    for (const k of ['poles', 'lamps', 'wires', 'charge']) delete old[k];
    for (const k of ['pole', 'battery', 'lamp', 'polelamp']) delete old.kit[k];
    const b = Base.fromJSON(old);
    expect(b.poles).toEqual([]);
    expect(b.lamps).toEqual([]);
    expect(b.wires).toEqual([]);
    expect(b.charge.size).toBe(0);
    expect(b.kit).toEqual(STARTER_KIT);
    const { base } = full();
    const j = JSON.parse(JSON.stringify(base.toJSON()));
    for (const k of ['pole', 'battery', 'lamp', 'polelamp']) delete j.kit[k];
    const k = Base.fromJSON(j).kit;
    expect(k.pole).toBe(STARTER_KIT.pole - 2);
    expect(k.battery).toBe(STARTER_KIT.battery - 1);
    expect(k.lamp).toBe(STARTER_KIT.lamp - 1);
    expect(k.polelamp).toBe(STARTER_KIT.polelamp - 1);
  });

  it('throws on a wire to nothing, to a machine that is not a source, or listed twice', () => {
    const { base, a, b } = full();
    const j = () => JSON.parse(JSON.stringify(base.toJSON()));
    const bad = (f: (o: ReturnType<typeof j>) => void) => {
      const o = j();
      f(o);
      expect(() => Base.fromJSON(o)).toThrow('Base is corrupt');
    };
    bad((o) => o.wires.push({ a: a.id, b: 999 }));
    bad((o) => o.wires.push({ a: b.id, b: a.id }));
    bad((o) => o.wires.push({ a: a.id, b: a.id }));
    bad((o) => {
      o.modules.push({ id: o.nextId, kind: 'generator', x: 30, y: 0.2, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], fromKit: true });
      o.nextId++;
      o.wires.push({ a: a.id, b: o.nextId - 1 });
    });
    bad((o) => (o.poles[0].bracket = 'yes'));
    bad((o) => (o.lamps[0].kind = 'torch'));
    bad((o) => (o.lamps[0].x = 1.5));
    bad((o) => (o.charge = [{ id: a.id, kwh: 1 }]));
    bad((o) => (o.poles[1].id = o.poles[0].id));
  });
});

describe('taking back', () => {
  it('a pole goes back to the kit with its wires', () => {
    const { base, ids } = poles([0, 0, 0], [3, 0, 0], [6, 0, 0]);
    base.addWire(ids[0], ids[1]);
    base.addWire(ids[1], ids[2]);
    const rev = base.revision;
    const r = base.takeBack({ kind: 'pole', pole: base.getPole(ids[1])! });
    expect(r).toEqual({ kind: 'pole', fromKit: true });
    expect(base.wires).toEqual([]);
    expect(base.kit.pole).toBe(STARTER_KIT.pole + 1);
    expect(base.revision).toBeGreaterThan(rev);
  });
});
