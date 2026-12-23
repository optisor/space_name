import { describe, expect, it } from 'vitest';
import { MODULES, STARTER_KIT } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import {
  Base, LampLight, MOUNT_SIDES, liftSocket, NEW_NODE, blockRefusal, litLampCells, polePoint, ON_WIRE, NEEDS_SUPPORT, TOO_MANY_WIRES, mountCell, mountSide, accessPoint, cellBox, extractorPost, networkOf, plan, segmentHits, planBelt, planHatch, planLamp, planPole, userPoint, wireClear, wireHits, wirePoint,
  RAMP_UNDER, digRefusal, isSource, planSolar, ROW_STEP, powerOpenFor, NO_POWER, NOT_ENOUGH_POWER, NO_GAS,
  type PlaceEnv, type Placement, type PowerEnv,
} from '../../src/game/base';
import type { Solidity } from '../../src/game/player';
import { EMPTY, type CellAt } from '../../src/game/rooms';
import { baseScreen } from '../../src/game/screens';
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
    expect(planLamp(base, 'lamp', { x: 10, y: 0, z: 10 }, world())).toEqual({ kind: 'lamp', x: 10, y: 0, z: 10, face: 0, why: null });
    expect(planLamp(base, 'lamp', { x: 10, y: 3, z: 10 }, world([key(11, 3, 10)])).why).toBeNull();
    expect(planLamp(base, 'lamp', { x: 10, y: 5, z: 10 }, world()).why).toBe(NEEDS_SUPPORT);
    expect(planLamp(base, 'polelamp', { x: 10, y: 0, z: 10 }, world())).toEqual({ kind: 'polelamp', x: 10, y: 0, z: 10, face: 0, why: null });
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
  it('keeps the block under a floor pole and a pole lamp, a bracket\'s and a wall lamp\'s wall, and the pieces\' cells', () => {
    const base = new Base();
    base.addPole({ x: 1, y: 0, z: 1, bracket: false, fromKit: true });
    // A bracket fixed to the +x wall, a wall lamp to the +z wall.
    base.addPole({ x: 3, y: 0, z: 1, bracket: true, fromKit: true, face: 3 });
    base.addLamp({ kind: 'polelamp', x: 5, y: 0, z: 1, fromKit: true });
    base.addLamp({ kind: 'lamp', x: 7, y: 0, z: 1, fromKit: true, face: 5 });
    expect(base.protects({ x: 1, y: -1, z: 1 })).toBe(true);
    expect(base.protects({ x: 1, y: 0, z: 1 })).toBe(true);
    expect(base.protects({ x: 1, y: 1, z: 1 })).toBe(true);
    expect(base.protects({ x: 4, y: 0, z: 1 })).toBe(true);
    expect(base.protects({ x: 3, y: -1, z: 1 })).toBe(false);
    expect(base.protects({ x: 2, y: 0, z: 1 })).toBe(false);
    expect(base.protects({ x: 5, y: -1, z: 1 })).toBe(true);
    expect(base.protects({ x: 7, y: 0, z: 2 })).toBe(true);
    expect(base.protects({ x: 7, y: -1, z: 1 })).toBe(false);
    expect(base.protects({ x: 7, y: 0, z: 1 })).toBe(true);
  });

  it('chooses the side a bracket or wall lamp is fixed to: the first closed neighbour, below, above, -x, +x, -z, +z', () => {
    const base = new Base();
    expect(MOUNT_SIDES).toEqual([[0, -1, 0], [0, 1, 0], [-1, 0, 0], [1, 0, 0], [0, 0, -1], [0, 0, 1]]);
    const air = world([], () => true);
    expect(mountSide(air.open, 0, 5, 0)).toBe(-1);
    expect(mountSide(world([key(0, 6, 0), key(1, 5, 0)], () => true).open, 0, 5, 0)).toBe(1);
    expect(mountSide(world([key(0, 5, 1), key(1, 5, 0)], () => true).open, 0, 5, 0)).toBe(3);
    // A floor pole is fixed below; a bracket under a ceiling above; a bracket on a +x wall to +x.
    expect(planPole(base, { x: 10, y: 0, z: 10 }, world())).toMatchObject({ bracket: false, face: 0 });
    expect(planPole(base, { x: 10, y: 2, z: 10 }, world([], (_x, y) => y >= 0 && y < 3))).toMatchObject({ bracket: true, face: 1 });
    expect(planPole(base, { x: 10, y: 5, z: 10 }, world([key(11, 5, 10)]))).toMatchObject({ bracket: true, face: 3, why: null });
    const lamp = planLamp(base, 'lamp', { x: 10, y: 5, z: 10 }, world([key(10, 5, 9)]));
    expect(lamp).toMatchObject({ face: 4, why: null });
    expect(planLamp(base, 'polelamp', { x: 10, y: 0, z: 10 }, world()).face).toBe(0);
    base.build(lamp, false);
    base.build(planPole(base, { x: 10, y: 5, z: 12 }, world([key(11, 5, 12)])), false);
    expect(base.lamps[0].face).toBe(4);
    expect(base.poles[0].face).toBe(3);
    expect(mountCell(base.lamps[0])).toEqual({ x: 10, y: 5, z: 9 });
    expect(base.protects({ x: 11, y: 5, z: 12 })).toBe(true);
  });

  it(`makes no more than ${T.power.maxWires} wires, and refuses a pole that would need more`, () => {
    const base = new Base();
    const chain = Array.from({ length: P.maxWires + 2 }, (_, i) => base.addPole({ x: i, y: 0, z: 100, bracket: false, fromKit: true }).id);
    for (let i = 0; i < P.maxWires; i++) expect(base.addWire(chain[i], chain[i + 1])).toBe(true);
    expect(base.addWire(chain[P.maxWires], chain[P.maxWires + 1])).toBe(false);
    expect(base.wires).toHaveLength(P.maxWires);
    base.addPole({ x: 0, y: 0, z: 0, bracket: false, fromKit: true });
    expect(planPole(base, { x: 3, y: 0, z: 0 }, world()).why).toBe(TOO_MANY_WIRES);
    expect(TOO_MANY_WIRES).toBe('Too many wires');
    // A pole making no wire is still fine.
    expect(planPole(base, { x: 40, y: 0, z: 40 }, world()).why).toBeNull();
  });
});

describe('saving', () => {
  const full = () => {
    const base = new Base();
    const bat = base.add({ kind: 'battery', x: 16, y: 0.2, z: 0.5, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], fromKit: true });
    const a = base.addPole({ x: 20, y: 0, z: 0, bracket: false, fromKit: true });
    const b = base.addPole({ x: 20, y: 4, z: 6, bracket: true, fromKit: false, face: 1 });
    base.addWire(bat.id, a.id);
    base.addWire(a.id, b.id);
    base.addLamp({ kind: 'lamp', x: 22, y: 0, z: 0, fromKit: true, face: 2 });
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
    expect(back.poles.map((p) => p.face)).toEqual([0, 1]);
    expect(back.lamps.map((l) => l.face)).toEqual([2, 0]);
  });

  it('fixes a pole or lamp from a save without faces below, and throws on a bad face', () => {
    const { base } = full();
    const j = JSON.parse(JSON.stringify(base.toJSON()));
    for (const p of [...j.poles, ...j.lamps]) delete p.face;
    const back = Base.fromJSON(j);
    expect([...back.poles, ...back.lamps].every((p) => p.face === 0)).toBe(true);
    for (const bad of [6, -1, 1.5, '1']) {
      const k = JSON.parse(JSON.stringify(base.toJSON()));
      k.poles[1].face = bad;
      expect(() => Base.fromJSON(k)).toThrow('Base is corrupt');
      const l = JSON.parse(JSON.stringify(base.toJSON()));
      l.lamps[0].face = bad;
      expect(() => Base.fromJSON(l)).toThrow('Base is corrupt');
    }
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

describe('fix round 1', () => {
  // A wire 1.9 m up along z = 0.5, from x = 20.5 to x = 28.5.
  const wired = () => {
    const { base, ids } = poles([20, 0, 0], [28, 0, 0]);
    base.addWire(ids[0], ids[1]);
    return base;
  };

  it('refuses a turned machine whose corner reaches the wire', () => {
    const base = wired();
    // At z = 1.7 an unturned generator (half 1) stops at z = 0.7; turned 45 degrees its corner reaches z = 0.29.
    expect(plan(base, 'generator', { x: 24.5, y: 0, z: 1.7 }, 0, penv()).why).toBeNull();
    expect(plan(base, 'generator', { x: 24.5, y: 0, z: 1.7 }, Math.PI / 4, penv()).why).toBe(ON_WIRE);
  });

  it('a wire may not pass between a machine\'s legs or under its floor', () => {
    const base = new Base();
    base.add({ kind: 'generator', x: 24.5, y: 1.7, z: 0.5, yaw: 0, legs: [1.5, 1.5, 1.5, 1.5] });
    expect(wireClear(base, { x: 20.5, y: 1, z: 0.5 }, { x: 28.5, y: 1, z: 0.5 }, world())).toBe(false);
    expect(wireClear(base, { x: 20.5, y: 1, z: 5.5 }, { x: 28.5, y: 1, z: 5.5 }, world())).toBe(true);
    // Under a solar panel, beside its mast.
    const s = new Base();
    s.add({ kind: 'solar', x: 24.5, y: 0.2, z: 0.5, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2] });
    expect(wireClear(s, { x: 20.5, y: 1.5, z: 0.0 }, { x: 28.5, y: 1.5, z: 0.0 }, world())).toBe(false);
  });

  it('refuses a planned extractor whose arm post stands on a wire', () => {
    const probe = plan(new Base(), 'extractor', { x: 0, y: 0, z: 0 }, 0, penv());
    const post = extractorPost(probe);
    // Aim so the post's middle is at x = 40.5, under a low wire along z there.
    const aim = { x: 40.5 - post.x, y: 0, z: 10 };
    const pz = Math.floor(10 + post.z);
    const base = new Base();
    const a = base.addPole({ x: 40, y: 0, z: pz - 4, bracket: true, fromKit: true }), b = base.addPole({ x: 40, y: 0, z: pz + 4, bracket: true, fromKit: true });
    expect(plan(base, 'extractor', aim, 0, penv()).why).toBeNull();
    base.addWire(a.id, b.id);
    expect(plan(base, 'extractor', aim, 0, penv()).why).toBe(ON_WIRE);
  });

  it('a wire is blocked by another pole\'s or lamp\'s cell, not by its own end pieces\'', () => {
    const { base, ids } = poles([0, 0, 0], [8, 0, 0]);
    const from = wirePoint(base, ids[0])!, to = wirePoint(base, ids[1])!;
    expect(wireClear(base, from, to, world())).toBe(true);
    const l = base.addLamp({ kind: 'lamp', x: 4, y: 1, z: 0, fromKit: true });
    expect(wireClear(base, from, to, world())).toBe(false);
    base.removeLamp(l.id);
    base.addPole({ x: 4, y: 1, z: 0, bracket: true, fromKit: true });
    expect(wireClear(base, from, to, world())).toBe(false);
    // Steeply down from a floor pole's top through its own lower cell.
    const steep = { x: 1.1, y: 0.1, z: 0.5 };
    expect(wireClear(base, from, steep, world())).toBe(true);
    // The same pole's cells block a wire that does not end at it.
    expect(wireClear(base, { x: -0.5, y: 1.9, z: 0.5 }, steep, world())).toBe(false);
  });

  it('agrees with wireHits on a block cell whose corner the wire just clips', () => {
    // z reaches 1 at x = 2.98: the wire clips cell (2, 1, 1) for 2 cm.
    const a = { x: 0.5, y: 1.5, z: 0.5 }, slope = 0.5 / 2.48, b = { x: 4.5, y: 1.5, z: 0.5 + 4 * slope };
    expect(segmentHits(a, b, cellBox({ x: 2, y: 1, z: 1 }))).toBe(true);
    expect(wireClear(new Base(), a, b, world([key(2, 1, 1)]))).toBe(false);
    expect(segmentHits(a, b, cellBox({ x: 3, y: 1, z: 0 }))).toBe(false);
    expect(wireClear(new Base(), a, b, world([key(3, 1, 0)]))).toBe(true);
  });

  it('a new pole joining two networks merges them', () => {
    const { base, ids } = poles([0, 0, 0], [3, 0, 0], [0, 0, 6]);
    base.addWire(ids[0], ids[1]);
    let net = networkOf(base);
    expect(net.get(ids[2])).not.toBe(net.get(ids[0]));
    base.build(planPole(base, { x: 5, y: 0, z: 0 }, world()), true);
    net = networkOf(base);
    const id = base.poles[3].id;
    expect(new Set([ids[0], ids[1], ids[2], id].map((n) => net.get(n)))).toEqual(new Set([ids[0]]));
  });

  it('a wall lamp goes back to the kit as a wall lamp', () => {
    const base = new Base();
    base.build(planLamp(base, 'lamp', { x: 3, y: 0, z: 3 }, world()), true);
    expect(base.kit.lamp).toBe(STARTER_KIT.lamp - 1);
    expect(base.takeBack({ kind: 'lamp', lamp: base.lamps[0] })).toEqual({ kind: 'lamp', fromKit: true });
    expect(base.kit.lamp).toBe(STARTER_KIT.lamp);
    expect(base.kit.polelamp).toBe(STARTER_KIT.polelamp);
  });

  it('throws on two poles or lamps in one cell in a save', () => {
    const base = new Base();
    base.addPole({ x: 1, y: 0, z: 1, bracket: false, fromKit: true });
    base.addLamp({ kind: 'lamp', x: 3, y: 0, z: 1, fromKit: true });
    const j = () => JSON.parse(JSON.stringify(base.toJSON()));
    expect(() => Base.fromJSON(j())).not.toThrow();
    const twoPoles = j();
    twoPoles.poles.push({ ...twoPoles.poles[0], id: twoPoles.nextId++, bracket: true });
    expect(() => Base.fromJSON(twoPoles)).toThrow('Base is corrupt');
    // A lamp in the floor pole's upper cell.
    const lampOver = j();
    lampOver.lamps.push({ id: lampOver.nextId++, kind: 'lamp', x: 1, y: 1, z: 1, fromKit: true });
    expect(() => Base.fromJSON(lampOver)).toThrow('Base is corrupt');
  });
});

describe('the base runs its power through networks', () => {
  const H = (T.base.tick * T.base.timeScale) / 3600;
  const LEGS = [0.2, 0.2, 0.2, 0.2];
  const lines = (b: Base, sun: number) => baseScreen(b.screenState(sun)).map((l) => l.text);
  /** One solar array, a pole wired to it 6 m away, three lamps near the pole. */
  function lit(): { base: Base; solar: number; pole: number; lamps: number[] } {
    const base = new Base();
    const solar = base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    const pole = base.addPole({ x: 8, y: 0, z: -1, bracket: false, fromKit: true }).id;
    expect(base.addWire(solar, pole)).toBe(true);
    const lamps = [[10, 1, -1], [12, 1, -1], [8, 1, 2]].map(([x, y, z]) => base.addLamp({ kind: 'lamp', x, y, z, fromKit: true }).id);
    return { base, solar, pole, lamps };
  }

  it('lights the lamps in full sun and lists the network', () => {
    const { base, lamps } = lit();
    base.step(1, 1, () => 0);
    for (const id of lamps) expect(base.lampOn(id)).toBe(true);
    expect(base.power.networks).toHaveLength(1);
    expect(base.power.networks[0]).toMatchObject({ id: 1, off: 0 });
    expect(base.power.networks[0].inKW).toBeCloseTo(2, 9);
    expect(base.power.networks[0].usedKW).toBeCloseTo(0.3, 9);
    expect(base.network.solarKW).toBeCloseTo(2, 9);
    expect(base.network.usedKW).toBeCloseTo(0.3, 9);
    const t = lines(base, 1);
    expect(t).toContain('Solar array 1: 2.0 kW');
    expect(t).toContain('Network 1: 2.0 kW in · 0.3 kW used');
    expect(t.some((s) => s.includes('off') || s.startsWith('Not joined'))).toBe(false);
  });

  it('puts the lamps out with no sun and an empty battery', () => {
    const { base, pole, lamps } = lit();
    const bat = base.add({ kind: 'battery', x: 4, y: 0.2, z: 4, yaw: 0, legs: [...LEGS] }).id;
    base.addWire(bat, pole);
    base.step(1, 0, () => 0);
    for (const id of lamps) expect(base.lampOn(id)).toBe(false);
    const t = lines(base, 0);
    expect(t).toContain('Network 1: 0.0 kW in · 0.0 kW used · battery 0/20 kWh');
    expect(t).toContain('3 lamps off: not enough power');
  });

  it('a charged battery keeps them lit, its charge falling', () => {
    const { base, pole, lamps } = lit();
    const bat = base.add({ kind: 'battery', x: 4, y: 0.2, z: 4, yaw: 0, legs: [...LEGS] }).id;
    base.addWire(bat, pole);
    base.charge.set(bat, 10);
    base.step(1, 0, () => 0);
    for (const id of lamps) expect(base.lampOn(id)).toBe(true);
    expect(base.charge.get(bat)).toBeCloseTo(10 - 0.3 * H, 9);
    base.step(1, 0, () => 0);
    expect(base.charge.get(bat)).toBeCloseTo(10 - 0.6 * H, 9);
    expect(lines(base, 0)).toContain('Network 1: 0.0 kW in · 0.3 kW used · battery 10/20 kWh');
  });

  it('a generator 8 m from the array needs a pole', () => {
    const base = new Base();
    const solar = base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    const gen = base.add({ kind: 'generator', x: 10.25, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    base.water = 10;
    base.step(1, 1, () => 0);
    expect(base.water).toBe(10);
    expect(base.network.machines[1]).toEqual({ name: 'Oxygen generator 1', text: 'No power' });
    expect(base.power.unjoined).toEqual([gen]);
    expect(lines(base, 1)).toContain('Not joined: 1 machine');
    const pole = base.addPole({ x: 7, y: 0, z: -1, bracket: false, fromKit: true }).id;
    base.addWire(solar, pole);
    base.step(1, 1, () => 0);
    expect(base.water).toBeCloseTo(10 - (2 * H) / T.base.splitKWhPerKg, 9);
    expect(base.network.machines[1]).toEqual({ name: 'Oxygen generator 1', text: 'Splitting water · 2.0 kW' });
    expect(base.power.unjoined).toEqual([]);
  });

  it('counts unjoined lamps and machines apart', () => {
    const { base } = lit();
    base.addLamp({ kind: 'lamp', x: 40, y: 0, z: 40, fromKit: true });
    base.addLamp({ kind: 'lamp', x: 44, y: 0, z: 40, fromKit: true });
    base.add({ kind: 'extractor', x: -30, y: 0.2, z: -30, yaw: 0, legs: [...LEGS] });
    base.step(1, 1, () => 0);
    expect(lines(base, 1)).toContain('Not joined: 2 lamps, 1 machine');
  });

  it('a joined generator takes the full want when another is near no pole', () => {
    const base = new Base();
    base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] });
    base.add({ kind: 'generator', x: 5.5, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] });
    const far = base.add({ kind: 'generator', x: 40, y: 0.2, z: 40, yaw: 0, legs: [...LEGS] }).id;
    // A sourceless pole near another far generator does not count either.
    base.add({ kind: 'generator', x: -40, y: 0.2, z: 40, yaw: 0, legs: [...LEGS] });
    base.addPole({ x: -41, y: 0, z: 42, bracket: false, fromKit: true });
    // Water for 1 kW of splitting this step: all of it is split by the one joined generator.
    base.water = H / T.base.splitKWhPerKg;
    base.step(1, 1, () => 0);
    expect(base.water).toBeCloseTo(0, 12);
    expect(base.network.machines[1]).toEqual({ name: 'Oxygen generator 1', text: 'Splitting water · 1.0 kW' });
    expect(base.power.unjoined).toEqual([far]);
  });

  it('runs an extractor through a network', () => {
    const base = new Base();
    const solar = base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    base.add({ kind: 'extractor', x: 10.5, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] });
    const pole = base.addPole({ x: 7, y: 0, z: -2, bracket: false, fromKit: true }).id;
    base.addWire(solar, pole);
    base.step(1, 1, () => 5);
    expect(base.water).toBeCloseTo((2 * H) / T.base.meltKWhPerKg, 9);
    expect(base.hopper).toBeCloseTo(5 - (2 * H) / T.base.meltKWhPerKg, 9);
    expect(base.network.machines[1]).toEqual({ name: 'Water extractor 1', text: 'Melting ice · 2.0 kW' });
  });

  it('runs a vent tap through a network: water with no ice (surface decor design, 8)', () => {
    const base = new Base();
    const solar = base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    base.add({ kind: 'venttap', x: 10.5, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] });
    const pole = base.addPole({ x: 7, y: 0, z: -2, bracket: false, fromKit: true }).id;
    base.addWire(solar, pole);
    base.step(1, 1, () => 0);
    expect(base.water).toBeCloseTo(T.decor.vent.kgPerH * H, 9);
    expect(base.network.machines[1]).toEqual({ name: 'Vent tap 1', text: 'Tapping · 1.0 kW' });
  });

  it('makes ship\'s fuel from water, kilo for kilo, until its tank is full; it is saved (flight design, part 4)', () => {
    const base = new Base(), F = T.fuelMaker;
    const solar = base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    const id = base.add({ kind: 'fuelmaker', x: 10.5, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    base.addWire(solar, base.addPole({ x: 7, y: 0, z: -2, bracket: false, fromKit: true }).id);
    base.step(1, 1, () => 0);
    expect([base.shipFuel, base.machineState(id)]).toEqual([0, 'noWater']);
    base.water = 1000;
    base.step(1, 1, () => 0);
    expect(base.shipFuel).toBeCloseTo((2 * H) / F.kWhPerKg, 9);
    expect(base.water + base.shipFuel).toBeCloseTo(1000, 9);
    expect(base.network.machines[1]).toEqual({ name: 'Fuel maker 1', text: 'Making fuel · 2.0 kW' });
    expect(Base.fromJSON(JSON.parse(JSON.stringify(base.toJSON()))).shipFuel).toBe(base.shipFuel);
    base.step(1, 0, () => 0);
    expect(base.machineState(id)).toBe('noPower');
    base.shipFuel = F.tankKg;
    base.step(1, 1, () => 0);
    expect([base.shipFuel, base.machineState(id)]).toEqual([F.tankKg, 'fuelFull']);
  });

  it('stops a vent tap at its Stop at share of the water store', () => {
    const base = new Base();
    const solar = base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    base.add({ kind: 'venttap', x: 10.5, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] });
    base.addWire(solar, base.addPole({ x: 7, y: 0, z: -2, bracket: false, fromKit: true }).id);
    base.water = T.base.waterMaxKg;
    base.step(1, 1, () => 0);
    expect(base.water).toBe(T.base.waterMaxKg);
    expect(base.network.machines[1].text).toBe('Water store full');
  });

  it('stops a vent tap while its vent is broken, and says so (procedural decor design, 6)', () => {
    const base = new Base();
    const solar = base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    base.add({ kind: 'venttap', x: 10.5, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] });
    base.addWire(solar, base.addPole({ x: 7, y: 0, z: -2, bracket: false, fromKit: true }).id);
    base.ventGas = (x) => x !== 10.5;
    base.step(1, 1, () => 0);
    expect(base.water).toBe(0);
    expect(base.network.machines[1].text).toBe(NO_GAS);
    base.ventGas = () => true;
    base.step(1, 1, () => 0);
    expect(base.water).toBeGreaterThan(0);
  });

  it('taking away a lit lamp bumps powerRevision', () => {
    const { base, lamps } = lit();
    base.step(1, 1, () => 0);
    const r1 = base.powerRevision;
    base.removeLamp(lamps[0]);
    base.step(1, 1, () => 0);
    expect(base.powerRevision).toBeGreaterThan(r1);
  });

  it('keeps network numbers from day to night', () => {
    const base = new Base();
    base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] });
    const bat = base.add({ kind: 'battery', x: 30, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    base.charge.set(bat, 10);
    base.addLamp({ kind: 'lamp', x: 31, y: 1, z: 0, fromKit: true });
    base.step(1, 1, () => 0);
    expect(lines(base, 1)).toContain('Network 2: 0.0 kW in · 0.1 kW used · battery 10/20 kWh');
    base.step(1, 0, () => 0);
    expect(lines(base, 0)).toContain('Network 1: 0.0 kW in · 0.0 kW used');
    expect(lines(base, 0)).toContain('Network 2: 0.0 kW in · 0.1 kW used · battery 10/20 kWh');
  });

  it('powerRevision rises only when the lit lamps change', () => {
    const { base } = lit();
    const r0 = base.powerRevision;
    base.step(1, 1, () => 0);
    const r1 = base.powerRevision;
    expect(r1).toBeGreaterThan(r0);
    base.step(1, 1, () => 0);
    expect(base.powerRevision).toBe(r1);
    base.step(1, 0, () => 0);
    const r2 = base.powerRevision;
    expect(r2).toBeGreaterThan(r1);
    base.step(1, 0, () => 0);
    expect(base.powerRevision).toBe(r2);
  });
});

describe('reactors on the power lines (reactors design)', () => {
  const H = (T.base.tick * T.base.timeScale) / 3600;
  const LEGS = [0.2, 0.2, 0.2, 0.2];
  /** An SMR with fuel, a pole wired to it 6 m off, three lamps near the pole and a generator by it. */
  function smr(fuel = 10): { base: Base; smr: number; pole: number; gen: number } {
    const base = new Base();
    const smr = base.add({ kind: 'smr', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    base.reactors.get(smr)!.fuel = fuel;
    const pole = base.addPole({ x: 8, y: 0, z: -1, bracket: false, fromKit: true }).id;
    expect(base.addWire(smr, pole)).toBe(true);
    for (const [x, y, z] of [[10, 1, -1], [12, 1, -1], [8, 1, 2]]) base.addLamp({ kind: 'lamp', x, y, z, fromKit: true });
    const gen = base.add({ kind: 'generator', x: 11, y: 0.2, z: 1.5, yaw: 0, legs: [...LEGS] }).id;
    return { base, smr, pole, gen };
  }

  it('is a source wired at its access point, with a new reactor state', () => {
    expect(isSource('smr')).toBe(true);
    expect(isSource('bigreactor')).toBe(true);
    expect(isSource('enricher')).toBe(false);
    const { base, smr: id } = smr(0);
    expect(base.isNode(id)).toBe(true);
    expect(base.reactors.get(id)).toEqual({ fuel: 0, heat: T.reactor.coldC, scram: false, open: 1 });
  });

  it('lights the lamps and runs the generator at night, burning fuel for what it gives', () => {
    const { base, smr: id, gen } = smr();
    base.water = 100;
    base.step(1, 0, () => 0);
    expect(base.power.networks[0].inKW).toBeCloseTo(100, 9);
    // Three lamps and the generator's 3 kW.
    expect(base.power.networks[0].usedKW).toBeCloseTo(3.3, 9);
    expect(base.power.solar.get(id)).toBeCloseTo(3.3, 9);
    expect(base.power.granted.get(gen)).toBeCloseTo(3, 9);
    expect(base.reactors.get(id)!.fuel).toBeCloseTo(10 - (3.3 * H) / T.reactor.fuelKWhPerKg, 12);
  });

  it('gives nothing with no fuel, shut down, or SCRAMmed', () => {
    const { base, smr: id } = smr(0);
    base.step(1, 0, () => 0);
    expect(base.power.networks[0].inKW).toBe(0);
    base.reactors.get(id)!.fuel = 5;
    expect(base.setSetting(id, 'run', false)).toBe(true);
    base.step(1, 0, () => 0);
    expect(base.power.networks[0].inKW).toBe(0);
  });

  it('SCRAMs with its radiators covered at full load, turns Run off, says so, and refuses Start while hot', () => {
    const { base, smr: id } = smr(30);
    // Ten empty batteries charging take 50 kW, twice what its covered radiators shed.
    for (let i = 0; i < 10; i++) {
      const b = base.add({ kind: 'battery', x: -6 - 2 * i, y: 0.2, z: 6, yaw: 0, legs: [...LEGS] }).id;
      base.addWire(id, b);
    }
    base.setRadiators(id, 0);
    let t = 0;
    while (!base.reactors.get(id)!.scram && t < 60) {
      base.step(1, 0, () => 0);
      t++;
    }
    expect(base.reactors.get(id)!.scram).toBe(true);
    expect(base.setting(id, 'reactor').run).toBe(false);
    expect(base.news).toEqual([`Small reactor 1 shut down: too hot (SCRAM). Start it again from its screen at ${T.reactor.restartC} °C or under.`]);
    expect(base.startRefusal(id)).toMatch(/^Too hot to start/);
    expect(base.setSetting(id, 'run', true)).toBe(false);
    while (base.reactors.get(id)!.heat > T.reactor.restartC) base.step(1, 0, () => 0);
    // Said once for the SCRAM, however many steps it stood hot after.
    expect(base.news).toHaveLength(1);
    expect(base.setSetting(id, 'run', true)).toBe(true);
    expect(base.reactors.get(id)!.scram).toBe(false);
  });

  it('says a SCRAM once even with its Run turned back on by a save edit while it stands scrammed', () => {
    const { base, smr: id } = smr(30);
    Object.assign(base.reactors.get(id)!, { scram: true, heat: T.reactor.scramC + 50 });
    // Run left at Start (as an older save or a hand edit may leave it): a scrammed core still gives nothing and says nothing.
    for (let i = 0; i < 5; i++) base.step(1, 0, () => 0);
    expect(base.news).toEqual([]);
    expect(base.power.networks[0].inKW).toBe(0);
  });

  it('shares what is used with a sunlit solar array by what each offers', () => {
    const { base, smr: id, pole } = smr();
    const sol = base.add({ kind: 'solar', x: 4, y: 0.2, z: -8, yaw: 0, legs: [...LEGS] }).id;
    base.addWire(sol, pole);
    base.step(1, 1, () => 0);
    expect(base.power.solar.get(id)! / base.power.solar.get(sol)!).toBeCloseTo(50, 6);
  });

  it("lists each reactor in the hatch screen's machines", () => {
    const { base, smr: id } = smr(0);
    base.step(1, 0, () => 0);
    expect(base.network.machines).toContainEqual({ name: 'Small reactor 1', text: 'No fuel' });
    base.reactors.get(id)!.fuel = 5;
    base.step(1, 0, () => 0);
    expect(base.network.machines).toContainEqual({ name: 'Small reactor 1', text: '0.3 kW' });
    base.setSetting(id, 'run', false);
    base.step(1, 0, () => 0);
    expect(base.network.machines).toContainEqual({ name: 'Small reactor 1', text: 'Shut down' });
    expect(base.numbered(base.get(id)!)).toBe('Small reactor 1');
  });
});

describe('the session\'s hooks', () => {
  it('refuses a block in a pole\'s or a lamp\'s cell, or on a wire, with its own message', () => {
    const { base, ids } = poles([20, 0, 0], [28, 0, 0]);
    base.addWire(ids[0], ids[1]);
    base.addLamp({ kind: 'lamp', x: 30, y: 1, z: 5, fromKit: true });
    base.addLamp({ kind: 'polelamp', x: 32, y: 0, z: 5, fromKit: true });
    base.addBelt({ x: 34, y: 0, z: 5, dir: 0, fromKit: true });
    expect(blockRefusal(base, { x: 20, y: 0, z: 0 })).toBe('A power pole is there');
    expect(blockRefusal(base, { x: 20, y: 1, z: 0 })).toBe('A power pole is there');
    expect(blockRefusal(base, { x: 30, y: 1, z: 5 })).toBe('A lamp is there');
    expect(blockRefusal(base, { x: 32, y: 1, z: 5 })).toBe('A lamp is there');
    expect(blockRefusal(base, { x: 24, y: 1, z: 0 })).toBe(ON_WIRE);
    expect(blockRefusal(base, { x: 34, y: 0, z: 5 })).toBe("Can't place a block on a belt");
    expect(blockRefusal(base, { x: 24, y: 0, z: 0 })).toBeNull();
    expect(blockRefusal(base, { x: 24, y: 1, z: 2 })).toBeNull();
  });

  it('refuses a pole or a lamp where someone stands', () => {
    const base = new Base();
    const at = (bodies: { x: number; y: number; z: number }[]): PowerEnv => ({ ...world(), bodies });
    const feet = [{ x: 10.5, y: 0, z: 10.5 }];
    expect(planPole(base, { x: 10, y: 0, z: 10 }, at(feet)).why).toBe('Blocked');
    expect(planLamp(base, 'polelamp', { x: 10, y: 0, z: 10 }, at(feet)).why).toBe('Blocked');
    // Standing right beside the cell, within a body's radius of its edge.
    expect(planPole(base, { x: 10, y: 0, z: 10 }, at([{ x: 11.2, y: 0, z: 10.5 }])).why).toBe('Blocked');
    // A wall lamp's or a bracket's cell stays walkable: someone standing there does not refuse it.
    expect(planLamp(base, 'lamp', { x: 10, y: 1, z: 10 }, { ...world([key(11, 1, 10)]), bodies: feet }).why).toBeNull();
    expect(planLamp(base, 'lamp', { x: 10, y: 0, z: 10 }, at(feet)).why).toBeNull();
    expect(planPole(base, { x: 10, y: 0, z: 10 }, { ...world([key(10, 1, 10)]), bodies: feet })).toMatchObject({ bracket: true, why: null });
    expect(planPole(base, { x: 10, y: 0, z: 10 }, at([{ x: 13, y: 0, z: 10.5 }])).why).toBeNull();
  });

  it('lists each lit lamp\'s light cell (a pole lamp\'s is the cell above), and pushes it only when the lit lamps change', () => {
    const base = new Base();
    const solar = base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2] }).id;
    const pole = base.addPole({ x: 8, y: 0, z: -1, bracket: false, fromKit: true }).id;
    base.addWire(solar, pole);
    base.addLamp({ kind: 'lamp', x: 10, y: 1, z: -1, fromKit: true });
    base.addLamp({ kind: 'polelamp', x: 8, y: 0, z: 2, fromKit: true });
    base.addLamp({ kind: 'lamp', x: 40, y: 1, z: 40, fromKit: true }); // near no pole: dark
    const pushed: { x: number; y: number; z: number }[][] = [];
    const light = new LampLight();
    expect(light.sync(base, (c) => pushed.push(c))).toBe(true);
    expect(pushed).toEqual([[]]);
    expect(light.sync(base, (c) => pushed.push(c))).toBe(false);
    base.step(1, 1, () => 0);
    expect(litLampCells(base)).toEqual([{ x: 10, y: 1, z: -1 }, { x: 8, y: 1, z: 2 }]);
    expect(light.sync(base, (c) => pushed.push(c))).toBe(true);
    expect(pushed[1]).toEqual([{ x: 10, y: 1, z: -1 }, { x: 8, y: 1, z: 2 }]);
    base.step(1, 1, () => 0);
    expect(light.sync(base, (c) => pushed.push(c))).toBe(false);
    light.reset();
    expect(light.sync(base, (c) => pushed.push(c))).toBe(true);
    expect(pushed).toHaveLength(3);
  });

  it('wires a floor pole on a shaft\'s rim down to a bracket in the shaft, through the pole\'s own lower cell', () => {
    // Ground under y = 0, and a shaft at x = 1, z = 0 open down to y = -5.
    const base = new Base();
    const ground = (x: number, y: number, z: number) => y >= 0 || (x === 1 && z === 0 && y >= -5);
    // As the session reads cells: the ground only (the base's pieces are not read).
    const env: PowerEnv = { open: powerOpenFor((x, y, z) => (ground(Math.floor(x), Math.floor(y), Math.floor(z)) ? -1 : 1)), short: () => null };
    const rim = base.addPole({ x: 0, y: 0, z: 0, bracket: false, fromKit: true });
    const p = planPole(base, { x: 1, y: -2, z: 0 }, env);
    expect(p).toMatchObject({ bracket: true, face: 2, why: null });
    expect(p.wires).toEqual([{ a: NEW_NODE, b: rim.id }]);
    base.build(p, true);
    const shaft = base.poles[1];
    expect(wireClear(base, polePoint(rim), polePoint(shaft), env)).toBe(true);
    expect(wireClear(base, polePoint(shaft), polePoint(rim), env)).toBe(true);
    // Another pole's lower cell in the way still refuses it.
    base.addPole({ x: 5, y: 0, z: 0, bracket: false, fromKit: true });
    expect(wireClear(base, { x: 4.5, y: 0.5, z: 0.5 }, { x: 6.5, y: 0.5, z: 0.5 }, env)).toBe(false);
  });

  it('taking back a lit lamp, or the pole that feeds the lamps, takes their light away', () => {
    const base = new Base();
    const solar = base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2] }).id;
    const pole = base.addPole({ x: 8, y: 0, z: -1, bracket: false, fromKit: true });
    base.addWire(solar, pole.id);
    const wall = base.addLamp({ kind: 'lamp', x: 10, y: 1, z: -1, fromKit: true });
    base.addLamp({ kind: 'polelamp', x: 8, y: 0, z: 2, fromKit: true });
    const pushed: { x: number; y: number; z: number }[][] = [];
    const light = new LampLight(), sync = () => light.sync(base, (c) => pushed.push(c));
    base.step(1, 1, () => 0);
    sync();
    expect(pushed.at(-1)).toEqual([{ x: 10, y: 1, z: -1 }, { x: 8, y: 1, z: 2 }]);
    base.takeBack({ kind: 'lamp', lamp: wall });
    base.step(1, 1, () => 0);
    expect(sync()).toBe(true);
    expect(pushed.at(-1)).toEqual([{ x: 8, y: 1, z: 2 }]);
    base.takeBack({ kind: 'pole', pole });
    base.step(1, 1, () => 0);
    expect(sync()).toBe(true);
    expect(pushed.at(-1)).toEqual([]);
  });
});

describe('fix wave', () => {
  const LEGS = [0.2, 0.2, 0.2, 0.2];
  const H = (T.base.tick * T.base.timeScale) / 3600;
  /** The session's open: ground under y = 0 and any cells listed as blocks; the base is not read. */
  const sessionEnv = (blocks: string[] = []): PowerEnv => ({
    open: powerOpenFor((x, y, z) => (blocks.includes(key(Math.floor(x), Math.floor(y), Math.floor(z))) ? 1 : -y)),
    short: () => null,
  });

  it('a pole 5 m from a battery wires to it in every direction: the battery\'s body does not shut its access point in', () => {
    const base = new Base();
    const bat = base.add({ kind: 'battery', x: 10, y: 0.2, z: 0.5, yaw: 0, legs: [...LEGS] });
    const ap = accessPoint(bat), env = sessionEnv();
    for (let k = 0; k < 16; k++) {
      const x = Math.floor(ap.x + 5 * Math.cos((k * Math.PI) / 8)), z = Math.floor(ap.z + 5 * Math.sin((k * Math.PI) / 8));
      const p = planPole(base, { x, y: 0, z }, env);
      expect(p.why).toBeNull();
      expect(p.wires).toEqual([{ a: NEW_NODE, b: bat.id }]);
    }
  });

  it('a floor pole is not stood on another pole\'s post, nor a bracket or wall lamp fixed to a hatch', () => {
    const base = new Base();
    base.addPole({ x: 5, y: 0, z: 5, bracket: false, fromKit: true });
    const env = sessionEnv();
    expect(planPole(base, { x: 5, y: 2, z: 5 }, env).why).toBe(NEEDS_SUPPORT);
    expect(planLamp(base, 'polelamp', { x: 5, y: 2, z: 5 }, env).why).toBe('It needs a floor');
    expect(planLamp(base, 'lamp', { x: 5, y: 2, z: 5 }, env).why).toBe(NEEDS_SUPPORT);
    base.addHatch({ x: 10, y: 0, z: 5, dir: 1, fromKit: true });
    expect(planPole(base, { x: 11, y: 1, z: 5 }, env).why).toBe(NEEDS_SUPPORT);
    expect(planLamp(base, 'lamp', { x: 11, y: 1, z: 5 }, env).why).toBe(NEEDS_SUPPORT);
    // A placed block is a wall.
    expect(planPole(base, { x: 11, y: 1, z: 5 }, sessionEnv([key(12, 1, 5)]))).toMatchObject({ bracket: true, face: 3, why: null });
  });

  it('an access point inside rock wires nowhere', () => {
    const base = new Base();
    const bat = base.add({ kind: 'battery', x: 10, y: 0.3, z: 0.5, yaw: 0, legs: [0.3, 0.3, 0.3, 0.3] });
    const ap = accessPoint(bat), cell = key(Math.floor(ap.x), Math.floor(ap.y), Math.floor(ap.z));
    expect(planPole(base, { x: 15, y: 0, z: 0 }, sessionEnv()).wires).toEqual([{ a: NEW_NODE, b: bat.id }]);
    expect(planPole(base, { x: 15, y: 0, z: 0 }, sessionEnv([cell])).wires).toEqual([]);
  });

  describe('belt ramps', () => {
    const solidAt = (cells: string[]): CellAt => (x, y, z) => (y < 0 || cells.includes(key(x, y, z)) ? BASALT : EMPTY);
    const benv = (world: CellAt) => ({ world, lander: FAR, bodies: [], short: () => null });
    /** A step up: A at (10, 0, 10) along +x, B at (11, 1, 10) on a block: A's ramp rises into (10, 1, 10). */
    const step = () => {
      const base = new Base();
      base.addBelt({ x: 10, y: 0, z: 10, dir: 1, fromKit: true });
      return base;
    };

    it('no pole or lamp goes in a cell a ramp rises into', () => {
      const base = step();
      base.addBelt({ x: 11, y: 1, z: 10, dir: 1, fromKit: true });
      expect(base.rampUnder(10, 1, 10)).toBe(true);
      // A wall at (10, 1, 11) to fix a lamp to.
      const env = sessionEnv([key(11, 0, 10), key(10, 1, 11)]);
      expect(planPole(base, { x: 10, y: 1, z: 10 }, env).why).toBe(RAMP_UNDER);
      expect(planLamp(base, 'lamp', { x: 10, y: 1, z: 10 }, env).why).toBe(RAMP_UNDER);
      expect(RAMP_UNDER).toBe('A belt ramp runs under it');
      // A wire over the ramp, through its headroom, is in the way.
      expect(wireClear(base, { x: 10.5, y: 1.5, z: 6.5 }, { x: 10.5, y: 1.5, z: 14.5 }, env)).toBe(false);
      expect(wireClear(base, { x: 10.5, y: 2.5, z: 6.5 }, { x: 10.5, y: 2.5, z: 14.5 }, env)).toBe(true);
    });

    it('no ramp rises into a pole\'s or lamp\'s cell, or a wire', () => {
      const world = solidAt(['11,0,10']), b = { x: 11, y: 1, z: 10 };
      expect(planBelt(step(), b, 1, benv(world)).why).toBeNull();
      const lamp = step();
      lamp.addLamp({ kind: 'lamp', x: 10, y: 1, z: 10, fromKit: true, face: 4 });
      expect(planBelt(lamp, b, 1, benv(world)).why).toBe('No room for the ramp');
      const pole = step();
      pole.addPole({ x: 10, y: 1, z: 10, bracket: true, fromKit: true, face: 4 });
      expect(planBelt(pole, b, 1, benv(world)).why).toBe('No room for the ramp');
      // A wire along z through (10, 1, 10) only, between two brackets.
      const wired = step();
      const p = wired.addPole({ x: 10, y: 1, z: 5, bracket: true, fromKit: true, face: 4 });
      const q = wired.addPole({ x: 10, y: 1, z: 15, bracket: true, fromKit: true, face: 5 });
      wired.addWire(p.id, q.id);
      expect(planBelt(wired, b, 1, benv(world)).why).toBe(ON_WIRE);
    });
  });

  it('firing at a pole\'s or a lamp\'s block names it', () => {
    const base = new Base();
    base.addPole({ x: 0, y: 0, z: 0, bracket: false, fromKit: true });
    base.addPole({ x: 4, y: 2, z: 0, bracket: true, fromKit: true, face: 3 });
    base.addLamp({ kind: 'lamp', x: 8, y: 1, z: 0, fromKit: true, face: 1 });
    base.addLamp({ kind: 'polelamp', x: 12, y: 0, z: 0, fromKit: true });
    base.addBelt({ x: 16, y: 0, z: 0, dir: 0, fromKit: true });
    const POLE = 'A power pole stands on it: take it back first', LAMP = 'A lamp is fixed to it: take it back first';
    expect(digRefusal(base, { x: 0, y: -1, z: 0 })).toBe(POLE);
    expect(digRefusal(base, { x: 0, y: 1, z: 0 })).toBe(POLE);
    expect(digRefusal(base, { x: 5, y: 2, z: 0 })).toBe(POLE);
    expect(digRefusal(base, { x: 8, y: 2, z: 0 })).toBe(LAMP);
    expect(digRefusal(base, { x: 12, y: -1, z: 0 })).toBe(LAMP);
    expect(digRefusal(base, { x: 16, y: -1, z: 0 })).toBe('A belt stands on it');
    expect(digRefusal(base, { x: 30, y: -1, z: 0 })).toBe('Protected by a module');
  });

  it('a save\'s floor pole or pole lamp must be fixed below', () => {
    const base = new Base();
    base.addPole({ x: 0, y: 0, z: 0, bracket: false, fromKit: true });
    base.addPole({ x: 4, y: 0, z: 0, bracket: true, fromKit: true, face: 0 });
    base.addLamp({ kind: 'polelamp', x: 8, y: 0, z: 0, fromKit: true });
    base.addLamp({ kind: 'lamp', x: 12, y: 0, z: 0, fromKit: true, face: 0 });
    const j = () => JSON.parse(JSON.stringify(base.toJSON()));
    expect(() => Base.fromJSON(j())).not.toThrow();
    const floor = j();
    floor.poles[0].face = 2;
    expect(() => Base.fromJSON(floor)).toThrow('Base is corrupt');
    const tall = j();
    tall.lamps[0].face = 3;
    expect(() => Base.fromJSON(tall)).toThrow('Base is corrupt');
    const ok = j();
    ok.poles[1].face = 5;
    ok.lamps[1].face = 1;
    expect(() => Base.fromJSON(ok)).not.toThrow();
  });

  it('a lamp joins a pole with a source before a nearer pole with none', () => {
    const base = new Base();
    const solar = base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    const pole = base.addPole({ x: 8, y: 0, z: -1, bracket: false, fromKit: true }).id;
    base.addWire(solar, pole);
    base.addPole({ x: 11, y: 0, z: -1, bracket: false, fromKit: true });
    const lamp = base.addLamp({ kind: 'lamp', x: 10, y: 1, z: -1, fromKit: true }).id;
    // A generator nearer the sourceless pole too, and one near the wired pole only: both count as able to run, so
    // they share the want (water for 1 kW of splitting).
    base.add({ kind: 'generator', x: 11.5, y: 0.2, z: 2, yaw: 0, legs: [...LEGS] });
    base.add({ kind: 'generator', x: 6, y: 0.2, z: 2, yaw: 0, legs: [...LEGS] });
    base.water = H / T.base.splitKWhPerKg;
    base.step(1, 1, () => 0);
    expect(base.lampOn(lamp)).toBe(true);
    expect(base.water).toBeCloseTo(0, 12);
    expect(base.network.machines.slice(1)).toEqual([
      { name: 'Oxygen generator 1', text: 'Splitting water · 0.5 kW' },
      { name: 'Oxygen generator 2', text: 'Splitting water · 0.5 kW' },
    ]);
  });

  it('the screen tells a network with no source from one short of power, and counts machines apart from lamps', () => {
    const base = new Base();
    base.addPole({ x: 0, y: 0, z: 0, bracket: false, fromKit: true });
    base.addLamp({ kind: 'lamp', x: 2, y: 1, z: 0, fromKit: true });
    base.addLamp({ kind: 'lamp', x: 0, y: 1, z: 2, fromKit: true });
    base.step(1, 1, () => 0);
    const t = baseScreen(base.screenState(1)).map((l) => l.text);
    expect(t).toContain('2 lamps off: no power source');
    expect(base.screenState(1).networks![0]).toMatchObject({ off: 2, machinesOff: 0, source: false });
    const lines = baseScreen({
      solarKW: 0, usedKW: 0, sun: 0, waterKg: 0, waterMaxKg: 1, oxygenKg: 1, oxygenMaxKg: 1, machines: [],
      networks: [
        { id: 1, inKW: 0, usedKW: 0, batteryKWh: 0, batteryMaxKWh: 20, off: 1, machinesOff: 2, source: true },
        { id: 2, inKW: 0, usedKW: 0, batteryKWh: 0, batteryMaxKWh: 0, off: 0, machinesOff: 1, source: false },
      ],
    }).map((l) => l.text);
    expect(lines).toEqual(expect.arrayContaining(['1 lamp off: not enough power', '2 machines off: not enough power', '1 machine off: no power source']));
  });

  it('userPoint is null for a machine that uses no power, and the tick passes over it', () => {
    const base = new Base();
    const store = base.add({ kind: 'storage', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    expect(userPoint(base, store)).toBeNull();
    expect(userPoint(base, 999)).toBeNull();
    expect(() => base.step(1, 1, () => 0)).not.toThrow();
  });

  describe('an old save\'s power', () => {
    /** A save from before power lines: a solar array and a generator 20 m apart, no pole near either. */
    const oldSave = (): Base => {
      const base = new Base();
      base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS], fromKit: true });
      base.add({ kind: 'generator', x: 20, y: 0.2, z: 0, yaw: 0, legs: [...LEGS], fromKit: true });
      const j = JSON.parse(JSON.stringify(base.toJSON()));
      for (const k of ['poles', 'lamps', 'wires', 'charge', 'legacyPower']) delete j[k];
      return Base.fromJSON(j);
    };

    it('keeps splitting water wherever its machines stand, and saves that', () => {
      const base = oldSave();
      expect(base.legacyPower).toBe(true);
      base.water = 10;
      base.step(1, 1, () => 0);
      expect(base.water).toBeCloseTo(10 - (2 * H) / T.base.splitKWhPerKg, 9);
      expect(base.network.machines[1]).toEqual({ name: 'Oxygen generator 1', text: 'Splitting water · 2.0 kW' });
      expect(base.power.unjoined).toEqual([]);
      const back = Base.fromJSON(JSON.parse(JSON.stringify(base.toJSON())));
      expect(back.legacyPower).toBe(true);
      expect(new Base().legacyPower).toBe(false);
    });

    it('after the first pole, machines need a node within 5 m', () => {
      const base = oldSave();
      base.build(planPole(base, { x: 40, y: 0, z: 40 }, world()), true);
      expect(base.legacyPower).toBe(false);
      base.water = 10;
      base.step(1, 1, () => 0);
      expect(base.water).toBe(10);
      expect(base.network.machines[1].text).toBe('No power');
      expect(base.power.unjoined).toHaveLength(1);
      const j = JSON.parse(JSON.stringify(base.toJSON()));
      expect(j.legacyPower).toBe(false);
      expect(Base.fromJSON(j).legacyPower).toBe(false);
      // A record with poles is never old power, whatever it says.
      j.legacyPower = true;
      expect(Base.fromJSON(j).legacyPower).toBe(false);
      j.legacyPower = 'yes';
      expect(() => Base.fromJSON(j)).toThrow('Base is corrupt');
    });
  });
});

describe('lifts on the power networks', () => {
  const LEGS = [0.2, 0.2, 0.2, 0.2];
  const lines = (b: Base, sun: number) => baseScreen(b.screenState(sun)).map((l) => l.text);
  /**
   * One solar array (2 kW in full sun), a pole wired to it, three lamps near the pole (2.0, 2.6 and 4.0 m away along
   * the ground) and a lift wired to the pole at its tower's socket, 4.4 m from the pole's wire point.
   */
  function rig(): { base: Base; solar: number; pole: number; lamps: number[]; lift: number } {
    const base = new Base();
    const solar = base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    const pole = base.addPole({ x: 8, y: 0, z: -1, bracket: false, fromKit: true }).id;
    base.addWire(solar, pole);
    const lamps = [[10, 1, -1], [12, 1, -1], [8, 1, 2]].map(([x, y, z]) => base.addLamp({ kind: 'lamp', x, y, z, fromKit: true }).id);
    const lift = base.addLift({ x: 8, z: -4, y0: -10, y1: 1, fromKit: true }).id;
    base.addWire(lift, pole);
    return { base, solar, pole, lamps, lift };
  }

  it('a lift is a node and a user at its tower\'s socket: in the footprint\'s +x/+z corner, lift.tower.socket up', () => {
    const { base, lift } = rig();
    // Half a post in from the corner (9, -3), so it lies in the lift's own tower cell.
    const socket = { x: 9 - T.lift.post / 2, y: 1 + T.lift.tower.socket, z: -3 - T.lift.post / 2 };
    expect(liftSocket(base.getLift(lift)!)).toEqual(socket);
    expect(userPoint(base, lift)).toEqual(socket);
    expect(wirePoint(base, lift)).toEqual(socket);
    expect(base.isNode(lift)).toBe(true);
    expect(T.lift.tower).toMatchObject({ height: 5, clear: 2.5, socket: 4.5 });
  });

  it('has power only through a wire to its tower: a sourced pole in reach without one is no help', () => {
    const { base, pole, lift } = rig();
    base.wires.splice(base.wires.findIndex((w) => w.a === lift || w.b === lift), 1);
    base.step(1, 1, () => 0);
    expect(base.liftNoPower(lift)).toBe(NO_POWER);
    base.liftWants.set(lift, true);
    base.step(1, 1, () => 0);
    expect(base.liftPowered(lift)).toBe(false);
    // Wired, and with sun enough (a second array), it has power.
    base.addWire(lift, pole);
    base.addWire(base.add({ kind: 'solar', x: 0, y: 0.2, z: 8, yaw: 0, legs: [...LEGS] }).id, pole);
    base.step(1, 1, () => 0);
    expect(base.liftPowered(lift)).toBe(true);
    base.liftWants.set(lift, false);
    base.step(1, 1, () => 0);
    expect(base.liftNoPower(lift)).toBe(null);
  });

  it('wired far past the pole\'s area, it has power through the wire; its network counts it', () => {
    const base = new Base();
    const bat = base.add({ kind: 'battery', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    base.charge.set(bat, T.power.batteryKWh);
    const lift = base.addLift({ x: 6, z: 0, y0: -10, y1: 0, fromKit: true }).id;
    base.step(1, 0, () => 0);
    expect(base.liftNoPower(lift)).toBe(NO_POWER);
    expect(base.addWire(lift, bat)).toBe(true);
    expect(networkOf(base).get(lift)).toBe(networkOf(base).get(bat));
    base.step(1, 0, () => 0);
    expect(base.liftNoPower(lift)).toBe(null);
    // Taken away, its wires go with it.
    base.removeLift(lift);
    expect(base.wires).toEqual([]);
  });

  it('wanting nothing, it draws nothing, and reads as powered only when its network could run it now', () => {
    const { base, pole, lamps, lift } = rig();
    base.step(1, 1, () => 0);
    expect(base.power.networks[0].usedKW).toBeCloseTo(0.3, 9);
    for (const id of lamps) expect(base.lampOn(id)).toBe(true);
    // 2 kW of sun, and the two lamps nearer the pole than it take 0.2: its 3 kW would not fit. It says so before moving.
    expect(base.liftPowered(lift)).toBe(false);
    expect(base.liftNoPower(lift)).toBe(NOT_ENOUGH_POWER);
    // At night with no battery nothing can give.
    base.step(1, 0, () => 0);
    expect(base.liftNoPower(lift)).toBe(NO_POWER);
    // An empty battery is no help; a charged one is, and it reads as powered while taking nothing from it.
    const bat = base.add({ kind: 'battery', x: 4, y: 0.2, z: 4, yaw: 0, legs: [...LEGS] }).id;
    base.addWire(bat, pole);
    base.step(1, 0, () => 0);
    expect(base.liftNoPower(lift)).toBe(NO_POWER);
    base.charge.set(bat, 5);
    base.step(1, 0, () => 0);
    expect(base.liftPowered(lift)).toBe(true);
    expect(base.liftNoPower(lift)).toBe(null);
    expect(base.power.networks[0].usedKW).toBeCloseTo(0.3, 9);
    // Near no node, or near a pole with no source.
    const far = base.addLift({ x: 40, z: 40, y0: -10, y1: 1, fromKit: false }).id;
    base.addPole({ x: 30, y: 0, z: -30, bracket: false, fromKit: true });
    const lone = base.addLift({ x: 31, z: -31, y0: -10, y1: 1, fromKit: false }).id;
    base.step(1, 1, () => 0);
    expect(base.liftNoPower(far)).toBe(NO_POWER);
    expect(base.liftNoPower(lone)).toBe(NO_POWER);
    expect(base.liftPowered(999)).toBe(false);
  });

  it(`wanting, it draws ${T.power.liftKW} kW; short of that it is off, the furthest users along the wires off first`, () => {
    const { base, pole, lamps, lift } = rig();
    base.liftWants.set(lift, true);
    base.step(1, 1, () => 0);
    // 3.3 kW wanted of 2: the lift (its socket 4.4 m along the wire) goes off first, and then the rest fit; the lamps
    // (2.0, 2.6 and 4.0 m) stay lit.
    for (const id of lamps) expect(base.lampOn(id)).toBe(true);
    expect(base.liftPowered(lift)).toBe(false);
    expect(base.liftNoPower(lift)).toBe(NOT_ENOUGH_POWER);
    expect(base.power.networks[0].offUsers).toEqual([lift]);
    const t = lines(base, 1);
    expect(t).toContain('1 machine off: not enough power');
    // A second array: 4 kW is enough for all.
    const two = base.add({ kind: 'solar', x: 0, y: 0.2, z: 8, yaw: 0, legs: [...LEGS] }).id;
    base.addWire(two, pole);
    base.step(1, 1, () => 0);
    expect(base.liftPowered(lift)).toBe(true);
    for (const id of lamps) expect(base.lampOn(id)).toBe(true);
    expect(base.power.networks[0].usedKW).toBeCloseTo(T.power.liftKW + 0.3, 9);
    // Done wanting: it draws nothing again, and could still run.
    base.liftWants.set(lift, false);
    base.step(1, 1, () => 0);
    expect(base.power.networks[0].usedKW).toBeCloseTo(0.3, 9);
    expect(base.liftPowered(lift)).toBe(true);
    // Wanting again, then the second array taken away mid-ride: the next tick puts it off.
    base.liftWants.set(lift, true);
    base.step(1, 1, () => 0);
    expect(base.liftPowered(lift)).toBe(true);
    base.remove(two);
    base.step(1, 1, () => 0);
    expect(base.liftPowered(lift)).toBe(false);
  });

  it(`a big lift joins at its tower's socket and draws ${T.lift.bigPower} kW while moving`, () => {
    const { base, pole, lift } = rig();
    base.removeLift(lift);
    const big = base.addLift({ x: 7, z: -4, y0: -10, y1: 1, fromKit: true, size: 2 }).id;
    base.addWire(big, pole);
    expect(userPoint(base, big)).toEqual({ x: 9 - T.lift.post / 2, y: 1 + T.lift.tower.socket, z: -2 - T.lift.post / 2 });
    expect(T.lift.bigPower).toBe(5);
    base.liftWants.set(big, true);
    // 2 kW is not enough for it.
    base.step(1, 1, () => 0);
    expect(base.liftPowered(big)).toBe(false);
    // 8 kW is.
    for (const [x, z] of [[0, 8], [0, -8], [14, -6]]) base.addWire(base.add({ kind: 'solar', x, y: 0.2, z, yaw: 0, legs: [...LEGS] }).id, pole);
    base.step(1, 1, () => 0);
    expect(base.liftPowered(big)).toBe(true);
    expect(base.power.networks[0].usedKW).toBeCloseTo(T.lift.bigPower + 0.3, 9);
    base.liftWants.set(big, false);
    base.step(1, 1, () => 0);
    expect(base.power.networks[0].usedKW).toBeCloseTo(0.3, 9);
  });

  it('one charged battery alone runs a big lift, standing and moving', () => {
    const base = new Base();
    const bat = base.add({ kind: 'battery', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    const pole = base.addPole({ x: 4, y: 0, z: 0, bracket: false, fromKit: true }).id;
    base.addWire(bat, pole);
    base.charge.set(bat, T.power.batteryKWh);
    const big = base.addLift({ x: 4, z: 1, y0: -10, y1: 1, fromKit: true, size: 2 }).id;
    base.addWire(big, pole);
    base.step(1, 0, () => 0);
    expect(base.liftNoPower(big)).toBe(null);
    base.liftWants.set(big, true);
    base.step(1, 0, () => 0);
    expect(base.liftPowered(big)).toBe(true);
  });

  it('removing a lift forgets what it wanted', () => {
    const { base, lift } = rig();
    base.liftWants.set(lift, true);
    base.removeLift(lift);
    expect(base.liftWants.has(lift)).toBe(false);
  });
});

describe('the power controls', () => {
  const H = (T.base.tick * T.base.timeScale) / 3600;
  const LEGS = [0.2, 0.2, 0.2, 0.2];
  /** One 2 kW solar array, with the machines given beside it. */
  function near(...kinds: ('generator' | 'extractor')[]): { base: Base; solar: number; ids: number[] } {
    const base = new Base();
    const solar = base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    const at = [{ x: 5.5, z: 0 }, { x: 5.5, z: 2.6 }];
    const ids = kinds.map((kind, i) => base.add({ kind, x: at[i].x, y: 0.2, z: at[i].z, yaw: 0, legs: [...LEGS] }).id);
    return { base, solar, ids };
  }
  const text = (b: Base, i: number) => b.network.machines[i].text;

  it('a high machine gets the solar first, a low one last', () => {
    const { base, ids: [a, b] } = near('generator', 'generator');
    base.water = 1000;
    base.oxygen = 0;
    base.step(1, 1, () => 0);
    expect(base.power.unjoined).toEqual([]);
    expect(base.power.granted.get(a)).toBeCloseTo(2, 9);
    expect(base.power.granted.get(b) ?? 0).toBe(0);
    expect(base.setSetting(b, 'priority', 'high')).toBe(true);
    base.oxygen = 0;
    base.step(1, 1, () => 0);
    expect(base.power.granted.get(a) ?? 0).toBe(0);
    expect(base.power.granted.get(b)).toBeCloseTo(2, 9);
    base.setSetting(b, 'priority', 'normal');
    base.setSetting(a, 'priority', 'low');
    base.oxygen = 0;
    base.step(1, 1, () => 0);
    expect(base.power.granted.get(b)).toBeCloseTo(2, 9);
    expect(base.power.granted.get(a) ?? 0).toBe(0);
  });

  it('an extractor stops at its share of the water store', () => {
    const { base, ids: [e] } = near('extractor');
    base.setSetting(e, 'stopAt', 0.9);
    base.water = 1900;
    base.step(1, 1, () => 5);
    expect(base.power.granted.get(e) ?? 0).toBe(0);
    expect(base.machineState(e)).toBe('waterFull');
    expect(text(base, 1)).toBe('Water store at 90%');
    expect(base.water).toBe(1900);
    base.setSetting(e, 'stopAt', 1);
    base.step(1, 1, () => 5);
    expect(base.machineState(e)).toBe('running');
    expect(base.water).toBeGreaterThan(1900);
    base.water = T.base.waterMaxKg;
    base.step(1, 1, () => 5);
    expect(base.machineState(e)).toBe('waterFull');
    expect(text(base, 1)).toBe('Water store full');
  });

  it('a generator keeps oxygen at its share', () => {
    const { base, ids: [g] } = near('generator');
    base.setSetting(g, 'keepAt', 0.8);
    base.water = 100;
    base.oxygen = 170;
    base.step(1, 1, () => 0);
    expect(base.machineState(g)).toBe('oxygenFull');
    expect(text(base, 1)).toBe('Oxygen store at 80%');
    expect(base.oxygen).toBe(170);
    base.oxygen = 150;
    base.step(1, 1, () => 0);
    expect(base.machineState(g)).toBe('running');
    expect(base.oxygen).toBeGreaterThan(150);
    expect(base.oxygen).toBeLessThanOrEqual(160 + 1e-9);
    base.setSetting(g, 'keepAt', 1);
    base.oxygen = T.base.oxygenMaxKg;
    base.step(1, 1, () => 0);
    expect(text(base, 1)).toBe('Oxygen store full');
  });

  it('a machine switched off takes nothing, and the others get its share', () => {
    const { base, ids: [a, b] } = near('generator', 'generator');
    base.water = H / T.base.splitKWhPerKg; // water for 1 kW of splitting this step
    base.setSetting(a, 'on', false);
    base.step(1, 1, () => 0);
    expect(base.machineState(a)).toBe('off');
    expect(base.power.granted.get(a) ?? 0).toBe(0);
    expect(text(base, 1)).toBe('Switched off');
    expect(base.machineState(b)).toBe('running');
    expect(base.power.granted.get(b)).toBeCloseTo(1, 9);
    expect(base.water).toBeCloseTo(0, 12);
  });

  it('tells no ice, no water and no power apart, and an unknown id has no power', () => {
    const { base, ids: [e, g] } = near('extractor', 'generator');
    base.water = 0;
    base.step(1, 1, () => 0);
    expect(base.machineState(e)).toBe('noIce');
    expect(base.machineState(g)).toBe('noWater');
    base.step(1, 0, () => 5);
    expect(base.machineState(e)).toBe('noPower');
    expect(base.machineState(9999)).toBe('noPower');
  });

  it('a solar array switched off gives nothing, but its network keeps a source', () => {
    const base = new Base();
    const solar = base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    const pole = base.addPole({ x: 8, y: 0, z: -1, bracket: false, fromKit: true }).id;
    base.addWire(solar, pole);
    const lamp = base.addLamp({ kind: 'lamp', x: 10, y: 1, z: -1, fromKit: true }).id;
    base.step(1, 1, () => 0);
    expect(base.lampOn(lamp)).toBe(true);
    expect(base.power.solar.get(solar)).toBeCloseTo(0.1, 9);
    expect(base.power.netOf.get(solar)).toBe(1);
    base.setSetting(solar, 'on', false);
    base.step(1, 1, () => 0);
    expect(base.lampOn(lamp)).toBe(false);
    expect(base.power.solar.get(solar)).toBe(0);
    expect(base.power.networks[0].source).toBe(true);
    expect(base.network.machines[0].text).toBe('Switched off');
  });

  it('a solar array switched off feeds no machine', () => {
    const { base, solar, ids: [g] } = near('generator');
    base.water = 100;
    base.setSetting(solar, 'on', false);
    base.step(1, 1, () => 0);
    expect(base.machineState(g)).toBe('noPower');
    expect(base.water).toBe(100);
  });

  it('an only-charge battery keeps no lamp lit at night; its flow is in the report', () => {
    const base = new Base();
    const solar = base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    const pole = base.addPole({ x: 8, y: 0, z: -1, bracket: false, fromKit: true }).id;
    base.addWire(solar, pole);
    const lamp = base.addLamp({ kind: 'lamp', x: 10, y: 1, z: -1, fromKit: true }).id;
    const bat = base.add({ kind: 'battery', x: 4, y: 0.2, z: 4, yaw: 0, legs: [...LEGS] }).id;
    base.addWire(bat, pole);
    base.charge.set(bat, 20);
    base.step(1, 0, () => 0);
    expect(base.lampOn(lamp)).toBe(true);
    expect(base.power.battery.get(bat)).toBeCloseTo(0.1, 9);
    base.setSetting(bat, 'mode', 'charge');
    base.step(1, 0, () => 0);
    expect(base.lampOn(lamp)).toBe(false);
    expect(base.power.battery.get(bat)).toBe(0);
  });

  it('an idle machine still joins its network: one near no pole counts as not joined, full or switched off', () => {
    const base = new Base();
    base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] });
    const full = base.add({ kind: 'extractor', x: -30, y: 0.2, z: -30, yaw: 0, legs: [...LEGS] }).id;
    const off = base.add({ kind: 'generator', x: 30, y: 0.2, z: 30, yaw: 0, legs: [...LEGS] }).id;
    base.setSetting(off, 'on', false);
    base.water = T.base.waterMaxKg;
    base.step(1, 1, () => 0);
    expect([...base.power.unjoined].sort((p, q) => p - q)).toEqual([full, off]);
    expect(baseScreen(base.screenState(1)).map((l) => l.text)).toContain('Not joined: 2 machines');
    expect(base.machineState(full)).toBe('waterFull');
    expect(base.machineState(off)).toBe('off');
  });

  it('a wired machine that is off is still a user of its network, granted 0, and takes no share', () => {
    const { base, ids: [a, b] } = near('generator', 'generator');
    base.water = H / T.base.splitKWhPerKg;
    base.setSetting(a, 'on', false);
    base.step(1, 1, () => 0);
    expect(base.power.networks[0].users).toBe(2);
    expect(base.power.granted.get(a)).toBe(0);
    expect(base.power.granted.get(b)).toBeCloseTo(1, 9);
  });

  it('starts with empty flow maps', () => {
    const base = new Base();
    expect(base.power.granted.size + base.power.battery.size + base.power.solar.size + base.power.netOf.size).toBe(0);
  });
});

describe('solar rows: one array', () => {
  const LEGS = [0.2, 0.2, 0.2, 0.2];
  const panelAt = (b: Base, x: number) => b.add({ kind: 'solar', x, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
  const pole = (b: Base, x: number) => b.addPole({ x, y: 0, z: -1, bracket: false, fromKit: true }).id;
  const at = (x: number): Placement => ({ kind: 'solar', x, y: 0.2, z: 0, yaw: 0, legs: [...LEGS], why: null });

  it('powers the whole row through one pole wired to any panel, and the cables are not wires', () => {
    const base = new Base();
    const ids = [0, 4, 8].map((x) => panelAt(base, x));
    const p = pole(base, 14);
    expect(base.addWire(ids[2], p)).toBe(true);
    expect(base.wires).toHaveLength(1);
    expect(base.rows().cables).toEqual([{ a: ids[0], b: ids[1] }, { a: ids[1], b: ids[2] }]);
    const net = networkOf(base);
    expect(new Set([...ids, p].map((id) => net.get(id)))).toEqual(new Set([ids[0]]));
    base.step(1, 1, () => 0);
    expect(base.power.networks).toHaveLength(1);
    expect(base.power.networks[0].inKW).toBeCloseTo(6, 9);
  });

  it('splits the row when a middle panel is taken back; each half keeps the wires of its own panels', () => {
    const base = new Base();
    const [a, mid, c] = [0, 4, 8].map((x) => panelAt(base, x));
    const p1 = pole(base, -6), p2 = pole(base, 14);
    base.addWire(a, p1);
    base.addWire(c, p2);
    expect(networkOf(base).get(p2)).toBe(a);
    base.takeBack({ kind: 'module', module: base.get(mid)! });
    const net = networkOf(base);
    expect(net.get(a)).not.toBe(net.get(c));
    expect(net.get(p1)).toBe(net.get(a));
    expect(net.get(p2)).toBe(net.get(c));
    expect(base.rows().cables).toEqual([]);
  });

  it("switches the whole row from any panel, and a joining panel takes its row's switch", () => {
    const base = new Base();
    const [a, b] = [0, 4].map((x) => panelAt(base, x));
    expect(base.setSetting(b, 'on', false)).toBe(true);
    expect(base.setting(a, 'solar').on).toBe(false);
    base.build(at(8), false);
    const c = base.modules[2].id;
    expect(base.setting(c, 'solar').on).toBe(false);
    expect(base.rowHead(c)).toBe(a);
    expect([a, b, c].map((id) => base.screenShown(id))).toEqual([true, false, false]);
    // Two rows joined by the panel between them take the first panel's switch.
    const two = new Base(), p = panelAt(two, 0), q = panelAt(two, 8);
    two.setSetting(q, 'on', false);
    two.build(at(4), false);
    expect(two.setting(q, 'solar').on).toBe(true);
    // The first panel taken back, the next one built shows the screen.
    base.takeBack({ kind: 'module', module: base.get(a)! });
    expect(base.screenShown(b)).toBe(true);
  });

  it('keeps the cable clear: not solid to walk, and nothing is built or dug on it', () => {
    const base = new Base();
    [0, 4].forEach((x) => panelAt(base, x));
    // The cable runs along z = 0 from x = 0 to x = 4, 3 cm over the ground (y = 0).
    for (const x of [0.5, 2, 3.5]) expect(base.shape().solid(x, T.base.solarRow.cableLift, 0)).toBe(false);
    expect(planPole(base, { x: 2, y: 0, z: 0 }, world()).why).toBe('Blocked');
    expect(base.protects({ x: 2, y: -1, z: 0 })).toBe(true);
  });

  it('finds the rows again in a loaded save, which holds nothing new', () => {
    const base = new Base();
    const [a, b] = [0, 4].map((x) => panelAt(base, x));
    base.setSetting(a, 'on', false);
    const j = base.toJSON();
    expect(Object.keys(j).some((k) => /row|cable/i.test(k))).toBe(false);
    const back = Base.fromJSON(JSON.parse(JSON.stringify(j)));
    expect(back.rows().rows.get(a)).toEqual([a, b]);
    expect(back.setting(b, 'solar').on).toBe(false);
  });

  it("loads an old save's mixed row with every panel on its head's switch, so a later split can't flip one", () => {
    const base = new Base();
    const [a, b, c] = [0, 4, 8].map((x) => panelAt(base, x));
    base.setSetting(a, 'on', false);
    const j = JSON.parse(JSON.stringify(base.toJSON()));
    j.settings = j.settings.filter((e: { id: number }) => e.id === a);   // b and c: no record, as an old save may have
    const back = Base.fromJSON(j);
    expect([a, b, c].map((id) => back.setting(id, 'solar').on)).toEqual([false, false, false]);
    back.takeBack({ kind: 'module', module: back.get(b)! });
    expect(back.setting(c, 'solar').on).toBe(false);
  });
});

describe('planSolar (solar rows)', () => {
  const LEGS = [0.2, 0.2, 0.2, 0.2];
  const panelAt = (b: Base, x: number) => b.add({ kind: 'solar', x, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;

  it('snaps a panel aimed within 3 m of a row end into line, turned as the row; further out it stands where aimed', () => {
    const base = new Base(), a = panelAt(base, 0);
    const p = planSolar(base, { x: 5, y: 0, z: 1 }, 1.2, penv());
    expect(p).toMatchObject({ kind: 'solar', x: 4, z: 0, yaw: 0, next: a, why: null });
    expect(p.y).toBeCloseTo(0.2, 3); // groundBelow finds the ground to within a few hundredths of a millimetre
    expect(planSolar(base, { x: -6, y: 0, z: -1 }, 1.2, penv())).toMatchObject({ x: -4, z: 0, yaw: 0, next: a });
    const free = planSolar(base, { x: 9, y: 0, z: 0 }, 1.2, penv());
    expect(free).toMatchObject({ x: 9, z: 0, yaw: 1.2, why: null });
    expect(free.next).toBeUndefined();
  });

  it('refuses a snapped panel more than 1 m up or down from the panel it touches', () => {
    const base = new Base();
    panelAt(base, 0);
    const shelf: Solidity = (x, y) => (x >= 2 ? 1.5 : 0) - y;
    expect(planSolar(base, { x: 4, y: 1.5, z: 0 }, 0, penv({ world: shelf })).why).toBe(ROW_STEP);
    const low: Solidity = (x, y) => (x >= 2 ? 0.5 : 0) - y;
    expect(planSolar(base, { x: 4, y: 0.5, z: 0 }, 0, penv({ world: low })).why).toBeNull();
  });

  it("is not refused by a wire to the row's mast it will stand over, and wires only to other networks", () => {
    const base = new Base(), a = panelAt(base, 0);
    const p = base.addPole({ x: 8, y: 0, z: -1, bracket: false, fromKit: true }).id;
    // The wire runs from the pole to a's mast at x = 2.25, through the slot past a's +x end.
    expect(base.addWire(a, p)).toBe(true);
    expect(plan(base, 'solar', { x: 4, y: 0, z: 0 }, 0, penv()).why).toBe(ON_WIRE);
    const snapped = planSolar(base, { x: 4.5, y: 0, z: 0.3 }, 0, penv());
    expect(snapped.why).toBeNull();
    expect(snapped.wires).toEqual([]);   // the pole is a's network already
    // An unwired pole in reach of the new mast is another network: it is wired.
    const lone = base.addPole({ x: 9, y: 0, z: 3, bracket: false, fromKit: true }).id;
    const p2 = planSolar(base, { x: 4.5, y: 0, z: 0.3 }, 0, penv());
    expect(p2.wires).toEqual([{ a: NEW_NODE, b: lone }]);
    base.build(p2, false);
    const net = networkOf(base);
    expect(net.get(lone)).toBe(net.get(a));
  });

  it("builds through no wire but the one to the mast it stands over: a far panel's wire still refuses it", () => {
    const base = new Base(), a = panelAt(base, 0);
    const p = base.addPole({ x: 11.5, y: 0, z: -2, bracket: false, fromKit: true }).id;
    expect(base.addWire(a, p)).toBe(true);
    const b = planSolar(base, { x: 4.5, y: 0, z: 0.3 }, 0, penv());
    expect(b.why).toBeNull();
    base.build(b, false);
    expect(planSolar(base, { x: 8.5, y: 0, z: 0.3 }, 0, penv()).why).toBe(ON_WIRE);
  });

  it('refuses a panel more than 0.7 m up or down from the one it touches, and takes 0.6 m', () => {
    expect(T.base.solarRow.step).toBe(0.7);
    const base = new Base();
    panelAt(base, 0);
    const lowBy = (d: number): Solidity => (x, y) => (x >= 2 ? -d : 0) - y;
    // A panel 0.8 m lower on the +x side would show the mast through it; 0.6 m is fine.
    expect(planSolar(base, { x: 4, y: -0.6, z: 0 }, 0, penv({ world: lowBy(0.8) })).why).toBe(ROW_STEP);
    expect(planSolar(base, { x: 4, y: -0.4, z: 0 }, 0, penv({ world: lowBy(0.6) })).why).toBeNull();
    // From the -x end, the panel above its neighbour by 0.8 m is refused too.
    const high: Solidity = (x, y) => (x <= -2 ? 0.8 : 0) - y;
    expect(planSolar(base, { x: -4, y: 0.8, z: 0 }, 0, penv({ world: high })).why).toBe(ROW_STEP);
  });
});

describe('the enricher (reactors design)', () => {
  const H = (T.base.tick * T.base.timeScale) / 3600, E = T.enricher;
  const LEGS = [0.2, 0.2, 0.2, 0.2];
  /** An SMR with fuel wired to a pole, an enricher by the pole. */
  function plant(): { base: Base; enr: number } {
    const base = new Base();
    const smr = base.add({ kind: 'smr', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    base.reactors.get(smr)!.fuel = 30;
    const pole = base.addPole({ x: 8, y: 0, z: -1, bracket: false, fromKit: true }).id;
    base.addWire(smr, pole);
    const enr = base.add({ kind: 'enricher', x: 10, y: 0.2, z: 1.5, yaw: 0, legs: [...LEGS] }).id;
    return { base, enr };
  }

  it('makes fuel from the ore it is fed at its kW, into the tray, and says why it waits', () => {
    const { base, enr } = plant();
    base.step(1, 0, () => 0, () => 0);
    expect(base.machineState(enr)).toBe('noOre');
    base.step(1, 0, () => 0, () => 2); // a 1 t lump: 2 kg of fuel to make
    expect(base.power.granted.get(enr)).toBeCloseTo(MODULES.enricher.kw, 9);
    expect(base.fuelReady).toBeCloseTo((5 * H) / E.kWhPerKg, 12);
    expect(base.fuelHopper).toBeCloseTo(2 - (5 * H) / E.kWhPerKg, 12);
    expect(base.machineState(enr)).toBe('running');
    base.fuelReady = E.trayKg;
    base.step(1, 0, () => 0, () => 2);
    expect(base.machineState(enr)).toBe('trayFull');
    expect(base.setSetting(enr, 'on', false)).toBe(true);
    base.step(1, 0, () => 0, () => 2);
    expect(base.machineState(enr)).toBe('off');
  });

  it('puts the big reactor in the kit once arrivesAt kg have been made, once', () => {
    const { base } = plant();
    base.kit.bigreactor = 0;
    base.fuelMade = E.arrivesAt - 1e-6;
    base.step(1, 0, () => 0, () => 2);
    expect(base.kit.bigreactor).toBe(1);
    expect(base.news).toContain('A 1000 kW reactor has arrived: it is on the build bar.');
    base.step(1, 0, () => 0, () => 2);
    expect(base.kit.bigreactor).toBe(1);
  });
});
