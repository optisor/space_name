import { describe, expect, it } from 'vitest';
import { stepPower, type PowerInput, type PowerNode, type PowerUser } from '../../src/game/power';
import { TUNING } from '../../src/data/tuning';

const cfg = TUNING.power;
const node = (id: number, x: number, y = 0, z = 0, extra: Partial<PowerNode> = {}): PowerNode => ({ id, x, y, z, ...extra });
const lamp = (id: number, x: number, y = 0, z = 0, kw = 0.1, flexible = false): PowerUser => ({ id, x, y, z, kw, flexible });
const input = (p: Partial<PowerInput>): PowerInput => ({ nodes: [], wires: [], users: [], charge: new Map(), ...p });

describe('power networks', () => {
  it('joins wired nodes into one network and leaves an unwired pole alone', () => {
    const r = stepPower(input({
      nodes: [node(1, 0, 0, 0, { kw: 1 }), node(2, 4), node(3, 50)],
      wires: [{ a: 1, b: 2 }],
      users: [lamp(10, 0), lamp(11, 50)],
    }), 1);
    // The unwired pole has no source: its lamp is joined but off, in its own network.
    expect(r.networks).toHaveLength(2);
    expect(r.networks[0].off).toBe(0);
    expect(r.networks[1].off).toBe(1);
    expect(r.on.has(10)).toBe(true);
    expect(r.on.has(11)).toBe(false);
  });

  it('numbers networks by their lowest node id', () => {
    const r = stepPower(input({
      nodes: [node(7, 0, 0, 0, { kw: 1 }), node(2, 100, 0, 0, { kw: 2 })],
    }), 1);
    expect(r.networks.map((n) => n.id)).toEqual([1, 2]);
    expect(r.networks[0].inKW).toBe(2);
    expect(r.networks[1].inKW).toBe(1);
  });

  it('joins a user 4.9 m from a pole and leaves one 5.1 m away unjoined', () => {
    const r = stepPower(input({
      nodes: [node(1, 0, 0, 0, { kw: 1 })],
      users: [lamp(10, 4.9), lamp(11, 0, 5.1)],
    }), 1);
    expect(r.on.has(10)).toBe(true);
    expect(r.unjoined).toEqual([11]);
  });

  it('gives a tie between two nodes to the lower id', () => {
    const r = stepPower(input({
      nodes: [node(2, 2, 0, 0, { kw: 0 }), node(1, -2, 0, 0, { kw: 0.05 })],
      users: [lamp(10, 0)],
    }), 1);
    // Joined to node 1 (own network, 0.05 kW): 0.1 kW does not fit, so off.
    expect(r.networks.find((n) => n.inKW === 0.05)!.off).toBe(1);
  });

  it('joins a lamp to a network without a source but does not power it', () => {
    const r = stepPower(input({ nodes: [node(1, 0), node(2, 3)], wires: [{ a: 1, b: 2 }], users: [lamp(10, 1)] }), 1);
    expect(r.on.size).toBe(0);
    expect(r.unjoined).toEqual([]);
    expect(r.networks).toHaveLength(1);
    expect(r.networks[0].off).toBe(1);
    expect(r.networks[0].usedKW).toBe(0);
  });

  it('keeps a solar network listed at night, so the numbers stay the same', () => {
    const at = (kw: number) => stepPower(input({
      nodes: [node(1, 0, 0, 0, { kw }), node(5, 100, 0, 0, { battery: true })],
      users: [lamp(10, 100)],
      charge: new Map([[5, 10]]),
    }), 1);
    const day = at(2), night = at(0);
    expect(day.networks.map((n) => n.id)).toEqual([1, 2]);
    expect(night.networks.map((n) => n.id)).toEqual([1, 2]);
    expect(night.networks[0]).toMatchObject({ inKW: 0, usedKW: 0, off: 0 });
    expect(night.networks[1].usedKW).toBeCloseTo(0.1, 9);
    expect(night.on.has(10)).toBe(true);
  });

  it('a solar network at night still has its lamps off and counted', () => {
    const r = stepPower(input({ nodes: [node(1, 0, 0, 0, { kw: 0 })], users: [lamp(10, 1)] }), 1);
    expect(r.on.size).toBe(0);
    expect(r.networks).toHaveLength(1);
    expect(r.networks[0].off).toBe(1);
  });

  it('reports nothing for no sources and no users', () => {
    const r = stepPower(input({ nodes: [node(1, 0), node(2, 3)], wires: [{ a: 1, b: 2 }] }), 1);
    expect(r.networks).toEqual([]);
    expect(r.on.size).toBe(0);
  });
});

describe('power shortage', () => {
  // S solar at 0, pole P at 4 (wire 4). Lamps at wire distance 2 (S), 6 (P) and 9 (P).
  const base = (solar: number, extra: Partial<PowerInput> = {}): PowerInput => input({
    nodes: [node(1, 0, 0, 0, { kw: solar }), node(2, 4)],
    wires: [{ a: 1, b: 2 }],
    users: [lamp(10, -2), lamp(11, 4, 2), lamp(12, 4, 5)],
    ...extra,
  });

  it('drops the furthest lamp first', () => {
    const r = stepPower(base(0.25), 1);
    expect([...r.on].sort()).toEqual([10, 11]);
    expect(r.networks[0].off).toBe(1);
    expect(r.networks[0].usedKW).toBeCloseTo(0.2);
    expect(r.granted.get(10)).toBe(0.1);
  });

  it('uses a battery after the solar, and its charge goes down', () => {
    const charge = new Map([[3, 1]]);
    const r = stepPower(base(0.25, {
      nodes: [node(1, 0, 0, 0, { kw: 0.25 }), node(2, 4), node(3, 0, 0, -30, { battery: true })],
      wires: [{ a: 1, b: 2 }, { a: 1, b: 3 }],
      charge,
    }), 1, { ...cfg, batteryKW: 0.1 });
    expect([...r.on].sort()).toEqual([10, 11, 12]);
    expect(charge.get(3)).toBeCloseTo(0.95);
    expect(r.networks[0].inKW).toBe(0.25);
    expect(r.networks[0].batteryKWh).toBeCloseTo(0.95);
    expect(r.networks[0].batteryMaxKWh).toBe(cfg.batteryKWh);
  });

  it('drops the higher id on an equal distance', () => {
    const r = stepPower(input({
      nodes: [node(1, 0, 0, 0, { kw: 0.15 })],
      users: [lamp(6, -1), lamp(5, 1)],
    }), 1);
    expect(r.on.has(5)).toBe(true);
    expect(r.on.has(6)).toBe(false);
  });

  it('an empty battery supplies nothing', () => {
    const r = stepPower(input({ nodes: [node(1, 0, 0, 0, { battery: true })], users: [lamp(10, 1)] }), 1);
    expect(r.on.size).toBe(0);
    expect(r.networks[0].off).toBe(1);
  });
});

describe('flexible users and batteries', () => {
  it('gives a flexible user only the solar left, never the battery', () => {
    const charge = new Map([[2, 10]]);
    const r = stepPower(input({
      nodes: [node(1, 0, 0, 0, { kw: 1 }), node(2, 0, 0, 2, { battery: true })],
      wires: [{ a: 1, b: 2 }],
      users: [lamp(10, 1), lamp(20, 1, 0, 0, 3, true)],
      charge,
    }), 1);
    expect(r.granted.get(10)).toBe(0.1);
    expect(r.granted.get(20)).toBeCloseTo(0.9);
    expect(r.on.has(20)).toBe(true);
    // The battery did not give anything and had no spare solar to charge from.
    expect(charge.get(2)).toBe(10);
  });

  it('gives a flexible user nothing when no solar is left', () => {
    const r = stepPower(input({
      nodes: [node(1, 0, 0, 0, { kw: 0.1 }), node(2, 0, 0, 2, { battery: true })],
      wires: [{ a: 1, b: 2 }],
      users: [lamp(10, 1), lamp(20, 1, 0, 0, 3, true)],
      charge: new Map([[2, 10]]),
    }), 1);
    expect(r.on.has(20)).toBe(false);
  });

  it('charges a battery from spare power, limited by its rate', () => {
    const charge = new Map<number, number>();
    stepPower(input({ nodes: [node(1, 0, 0, 0, { kw: 10 }), node(2, 0, 0, 2, { battery: true })], wires: [{ a: 1, b: 2 }], charge }), 1);
    expect(charge.get(2)).toBeCloseTo(cfg.batteryKW);
  });

  it('charges from only the spare solar', () => {
    const charge = new Map<number, number>();
    stepPower(input({ nodes: [node(1, 0, 0, 0, { kw: 2 }), node(2, 0, 0, 2, { battery: true })], wires: [{ a: 1, b: 2 }], charge }), 0.5);
    expect(charge.get(2)).toBeCloseTo(1);
  });

  it('charges a battery up to its capacity and a full one takes nothing', () => {
    const charge = new Map([[2, cfg.batteryKWh - 0.5], [3, cfg.batteryKWh]]);
    stepPower(input({
      nodes: [node(1, 0, 0, 0, { kw: 10 }), node(2, 0, 0, 2, { battery: true }), node(3, 0, 0, 4, { battery: true })],
      wires: [{ a: 1, b: 2 }, { a: 2, b: 3 }],
      charge,
    }), 1);
    expect(charge.get(2)).toBeCloseTo(cfg.batteryKWh);
    expect(charge.get(3)).toBe(cfg.batteryKWh);
  });
});

describe('power review cases', () => {
  it('uses the shorter wire path for distance, not the straight line or one pass', () => {
    // An L: S(1) at the origin, B(2) 8 m along z, A(3) 6 m along x from B: A is 14 m along the wires, 10 m straight.
    // D(4) 12 m along x on its own wire from S.
    const L = stepPower(input({
      nodes: [node(1, 0, 0, 0, { kw: 0.1 }), node(2, 0, 0, 8), node(3, 6, 0, 8), node(4, 12, 0, 0)],
      wires: [{ a: 1, b: 2 }, { a: 2, b: 3 }, { a: 1, b: 4 }],
      users: [lamp(20, 6, 3, 8), lamp(21, 12, 3, 0)],
    }), 1);
    // Lamp 20 at A: 14 + 3 = 17; lamp 21 at D: 12 + 3 = 15. Measured straight, 20 would be 13: the nearer one wins.
    expect([...L.on]).toEqual([21]);
    // A second way to A through D(4) at (14, 0, 0): 14 + 11.3. Wires listed so one pass finds only that longer way.
    const order = stepPower(input({
      nodes: [node(1, 0, 0, 0, { kw: 0.1 }), node(2, 0, 0, 8), node(3, 6, 0, 8), node(4, 14, 0, 0)],
      wires: [{ a: 3, b: 2 }, { a: 2, b: 1 }, { a: 1, b: 4 }, { a: 4, b: 3 }],
      users: [lamp(20, 6, 3, 8), lamp(21, 14, 4.5, 0)],
    }), 1);
    // Lamp 20: 14 + 3 = 17 (one pass: 25.3 + 3); lamp 21 at D: 14 + 4.5 = 18.5. Lamp 20 is nearer.
    expect([...order.on]).toEqual([20]);
  });

  it('joins a node of a network with a source before a nearer node of one with none', () => {
    const r = stepPower(input({
      // Pole 2 (sourceless, 1 m from the lamp) and pole 3 (wired to the array, 3 m from it).
      nodes: [node(1, 0, 0, 0, { kw: 1 }), node(2, 21, 0, 0), node(3, 17, 0, 0)],
      wires: [{ a: 1, b: 3 }],
      users: [lamp(10, 20, 0, 0)],
    }), 1);
    expect(r.on.has(10)).toBe(true);
    expect(r.networks.find((n) => n.inKW === 1)!.usedKW).toBeCloseTo(0.1, 9);
    // A solar network at night still has a source: the lamp joins it rather than the sourceless pole.
    const night = stepPower(input({
      nodes: [node(1, 0, 0, 0, { kw: 0 }), node(2, 21, 0, 0), node(3, 17, 0, 0)],
      wires: [{ a: 1, b: 3 }],
      users: [lamp(10, 20, 0, 0)],
    }), 1);
    expect(night.networks[0]).toMatchObject({ off: 1, offUsers: [10], source: true });
    // With no network with a source in reach, the nearest node of any: counted off there, its network with no source.
    const none = stepPower(input({
      nodes: [node(1, 0, 0, 0, { kw: 1 }), node(2, 21, 0, 0), node(3, 40, 0, 0)],
      wires: [{ a: 1, b: 3 }],
      users: [lamp(10, 20, 0, 0)],
    }), 1);
    expect(none.unjoined).toEqual([]);
    expect(none.networks.find((n) => n.off === 1)).toMatchObject({ offUsers: [10], source: false });
  });

  it('measures from the nearest of two sources', () => {
    const r = stepPower(input({
      nodes: [node(1, 0, 0, 0, { kw: 0.1 }), node(2, 20, 0, 0), node(3, 40, 0, 0, { kw: 0.1 })],
      wires: [{ a: 1, b: 2 }, { a: 2, b: 3 }],
      users: [lamp(10, 20, 3, 0), lamp(11, 0, 4, 0), lamp(12, 40, 1, 0)],
    }), 1);
    // distances: lamp 10 = 20+3 = 23, lamp 11 = 4, lamp 12 = 1; supply 0.2 keeps the two nearest.
    expect([...r.on].sort()).toEqual([11, 12]);
  });

  it('splits a battery draw across two batteries and charges each', () => {
    const charge = new Map([[2, 3], [3, 1]]);
    const r = stepPower(input({
      nodes: [node(1, 0, 0, 0, { battery: true }), node(2, 2, 0, 0, { battery: true }), node(3, 4, 0, 0, { battery: true })],
      wires: [{ a: 1, b: 2 }, { a: 2, b: 3 }],
      users: [lamp(10, 0, 1, 0, 6)],
      charge,
    }), 1, { ...cfg, batteryKW: 5 });
    // gives: n1 0 (empty), n2 min(5,3)=3, n3 min(5,1)=1: 4 kW, want 6: dropped.
    expect(r.on.size).toBe(0);
    const ok = stepPower(input({
      nodes: [node(1, 0, 0, 0, { battery: true }), node(2, 2, 0, 0, { battery: true }), node(3, 4, 0, 0, { battery: true })],
      wires: [{ a: 1, b: 2 }, { a: 2, b: 3 }],
      users: [lamp(10, 0, 1, 0, 2)],
      charge,
    }), 1, { ...cfg, batteryKW: 5 });
    expect(ok.on.has(10)).toBe(true);
    // Drawn 2 kW in proportion to gives 3:1 -> 1.5 and 0.5.
    expect(charge.get(2)).toBeCloseTo(1.5);
    expect(charge.get(3)).toBeCloseTo(0.5);
  });

  it('limits a battery give by kWh over hours', () => {
    const charge = new Map([[2, 1]]);
    const mk = () => input({
      nodes: [node(1, 0, 0, 0, { battery: true }), node(2, 0, 0, 2, { battery: true })],
      wires: [{ a: 1, b: 2 }], users: [lamp(10, 0, 1, 0, 1.5)], charge,
    });
    // hours 0.5: give = min(5, 1/0.5) = 2 kW covers 1.5.
    const a = stepPower(mk(), 0.5);
    expect(a.on.has(10)).toBe(true);
    expect(charge.get(2)).toBeCloseTo(1 - 1.5 * 0.5);
    // hours 2 on a fresh 1 kWh: give = 0.5 kW does not cover 1.5.
    const b = stepPower(Object.assign(mk(), { charge: new Map([[2, 1]]) }), 2);
    expect(b.on.has(10)).toBe(false);
  });

  it('takes solar first and the battery only for the rest', () => {
    const charge = new Map([[2, 10]]);
    const r = stepPower(input({
      nodes: [node(1, 0, 0, 0, { kw: 0.3 }), node(2, 0, 0, 2, { battery: true })],
      wires: [{ a: 1, b: 2 }],
      users: [lamp(10, 1, 0, 0, 0.2), lamp(11, 1, 1, 0, 0.2)],
      charge,
    }), 1);
    expect(r.on.size).toBe(2);
    expect(charge.get(2)).toBeCloseTo(10 - 0.1);
    expect(r.networks[0].usedKW).toBeCloseTo(0.4);
  });

  it('never counts flexible users in off', () => {
    const r = stepPower(input({
      nodes: [node(1, 0, 0, 0, { kw: 0.1 })],
      users: [lamp(10, 1), lamp(20, 1, 0, 0, 3, true)],
    }), 1);
    expect(r.networks[0].off).toBe(0);
    expect(r.on.has(10)).toBe(true);
    expect(r.on.has(20)).toBe(false);
    expect(r.granted.get(20)).toBe(0);
    const dead = stepPower(input({ nodes: [node(1, 0)], users: [lamp(10, 1), lamp(20, 1, 0, 0, 3, true)] }), 1);
    expect(dead.networks[0].off).toBe(1);
    expect(dead.granted.get(20)).toBe(0);
  });
});

describe('probe users (a standing lift asking whether it could run)', () => {
  const probe = (id: number, x: number, kw: number): PowerUser => ({ id, x, y: 0, z: 0, kw, probe: true });

  it('is ready only when the network can give its kW now, and takes nothing', () => {
    const charge = new Map([[1, 20]]);
    const r = stepPower(input({ nodes: [node(1, 0, 0, 0, { battery: true })], users: [probe(10, 1, 6), probe(11, 1, 5)], charge }), 1 / 3600);
    expect(r.ready.has(10)).toBe(false); // 6 kW of a battery's 5 (a made-up user)
    expect(r.ready.has(11)).toBe(true);
    expect(r.on.size).toBe(0);
    expect(r.networks[0].usedKW).toBe(0);
    expect(charge.get(1)).toBe(20);
  });

  it('counts the fixed users nearer the sources first, as the solver would keep them', () => {
    // 2 kW of solar: a 1.5 kW lamp at 1 m, a 1 kW probe at 2 m (1.5 + 1 > 2: not ready) and one at 0.5 m (ready: the
    // lamp would go off for it).
    const r = stepPower(input({
      nodes: [node(1, 0, 0, 0, { kw: 2 })],
      users: [lamp(5, 1, 0, 0, 1.5), probe(10, 2, 1), probe(11, 0.5, 1)],
    }), 1);
    expect(r.ready.has(10)).toBe(false);
    expect(r.ready.has(11)).toBe(true);
    expect(r.on.has(5)).toBe(true); // the probe takes nothing from the lamp
  });

  it('is never ready without a source, at night, or with an empty battery', () => {
    const r = stepPower(input({ nodes: [node(1, 0, 0, 0, { kw: 0 }), node(2, 100, 0, 0, { battery: true })], users: [probe(10, 1, 1), probe(11, 101, 1)] }), 1);
    expect(r.ready.size).toBe(0);
  });
});

describe('users with their own node (a lift wired at its tower)', () => {
  it('joins exactly its node, with no reach search, and is unjoined when the node is missing', () => {
    // A sourced node 1 m away and a lone node 20 m away: the user names the lone one, so it is off there.
    const r = stepPower(input({
      nodes: [node(1, 0, 0, 0, { kw: 5 }), node(2, 20)],
      users: [{ id: 10, x: 1, y: 0, z: 0, kw: 1, node: 2 }, { id: 11, x: 1, y: 0, z: 0, kw: 1, node: 99 }],
    }), 1);
    expect(r.on.has(10)).toBe(false);
    expect(r.unjoined).toEqual([11]);
    expect(r.networks.find((n) => n.offUsers.includes(10))).toBeDefined();
  });

  it('far past the area, wired to a source, it is served there', () => {
    const r = stepPower(input({
      nodes: [node(1, 0, 0, 0, { kw: 5 }), node(2, 9)],
      wires: [{ a: 1, b: 2 }],
      users: [{ id: 10, x: 9, y: 0, z: 0, kw: 3, node: 2 }, { id: 11, x: 9, y: 0, z: 0, kw: 3, node: 2, probe: true }],
    }), 1);
    expect(r.on.has(10)).toBe(true);
    // The probe after the 3 kW user would need 6 of 5: short.
    expect(r.short.has(11)).toBe(true);
  });
});

describe('battery mode and priority', () => {
  /** Two batteries wired together, optionally a 3 kW fixed user at the first, and the charge they start with. */
  const two = (a: Partial<PowerNode>, b: Partial<PowerNode>, charge: Map<number, number>, userKW = 3, solar = 0) => stepPower(input({
    nodes: [node(1, 0, 0, 0, { battery: true, ...a }), node(2, 2, 0, 0, { battery: true, ...b }), ...(solar ? [node(3, 4, 0, 0, { kw: solar })] : [])],
    wires: [{ a: 1, b: 2 }, ...(solar ? [{ a: 2, b: 3 }] : [])],
    users: userKW ? [lamp(10, 0, 1, 0, userKW)] : [],
    charge,
  }), 1, cfg);

  it('a high battery gives before a normal one; equal ranks share by give limit', () => {
    const charge = new Map([[1, 10], [2, 10]]);
    const r = two({ rank: 0 }, { rank: 1 }, charge);
    expect(r.on.has(10)).toBe(true);
    expect(charge.get(1)).toBeCloseTo(7);
    expect(charge.get(2)).toBeCloseTo(10);
    expect(r.battery.get(1)).toBeCloseTo(3);
    expect(r.battery.get(2)).toBe(0);
    const same = new Map([[1, 10], [2, 10]]);
    two({ rank: 1 }, {}, same);
    expect(same.get(1)).toBeCloseTo(8.5);
    expect(same.get(2)).toBeCloseTo(8.5);
  });

  it('a low battery gives after a normal one', () => {
    const charge = new Map([[1, 10], [2, 10]]);
    const r = two({ rank: 2 }, { rank: 1 }, charge);
    expect(r.battery.get(1)).toBe(0);
    expect(r.battery.get(2)).toBeCloseTo(3);
    expect(charge.get(1)).toBeCloseTo(10);
    expect(charge.get(2)).toBeCloseTo(7);
  });

  it('a tier gives all it can before the next gives anything', () => {
    const charge = new Map([[1, 1], [2, 10]]);
    const r = two({ rank: 0 }, { rank: 1 }, charge);
    expect(r.battery.get(1)).toBeCloseTo(1);
    expect(r.battery.get(2)).toBeCloseTo(2);
    expect(charge.get(1)).toBeCloseTo(0);
    expect(charge.get(2)).toBeCloseTo(8);
  });

  it('charges a high battery first, else in id order', () => {
    const charge = new Map([[1, 0], [2, 0]]);
    const r = two({ rank: 1 }, { rank: 0 }, charge, 0, 6);
    expect(charge.get(1)).toBeCloseTo(1);
    expect(charge.get(2)).toBeCloseTo(5);
    expect(r.battery.get(1)).toBeCloseTo(-1);
    expect(r.battery.get(2)).toBeCloseTo(-5);
    const same = new Map([[1, 0], [2, 0]]);
    two({ rank: 1 }, { rank: 1 }, same, 0, 6);
    expect(same.get(1)).toBeCloseTo(5);
    expect(same.get(2)).toBeCloseTo(1);
  });

  it('an only-charge battery never gives', () => {
    const charge = new Map([[1, 10]]);
    const r = stepPower(input({ nodes: [node(1, 0, 0, 0, { battery: true, give: false })], users: [lamp(10, 0, 1, 0, 3)], charge }), 1, cfg);
    expect(r.on.has(10)).toBe(false);
    expect(r.networks[0].off).toBe(1);
    expect(charge.get(1)).toBe(10);
    expect(r.battery.get(1)).toBe(0);
  });

  it('an only-give battery never charges', () => {
    const charge = new Map([[1, 0]]);
    const r = stepPower(input({ nodes: [node(1, 0, 0, 0, { battery: true, take: false }), node(2, 2, 0, 0, { kw: 2 })], wires: [{ a: 1, b: 2 }], charge }), 1, cfg);
    expect(charge.get(1)).toBe(0);
    expect(r.battery.get(1)).toBe(0);
  });
});

describe('flows and networks', () => {
  it("shares the solar used among the panels by their kW", () => {
    const r = stepPower(input({
      nodes: [node(1, 0, 0, 0, { kw: 1.5 }), node(2, 2, 0, 0, { kw: 1.5 })],
      wires: [{ a: 1, b: 2 }],
      users: [lamp(10, 1, 0, 0, 2)],
    }), 1, cfg);
    expect(r.solar.get(1)).toBeCloseTo(1);
    expect(r.solar.get(2)).toBeCloseTo(1);
  });

  it('counts battery charging as solar used', () => {
    const r = stepPower(input({ nodes: [node(1, 0, 0, 0, { kw: 2 }), node(2, 2, 0, 0, { battery: true })], wires: [{ a: 1, b: 2 }] }), 1, cfg);
    expect(r.solar.get(1)).toBeCloseTo(2);
    expect(r.battery.get(2)).toBeCloseTo(-2);
  });

  it('lists a panel at night at 0, with its network', () => {
    const r = stepPower(input({ nodes: [node(1, 0, 0, 0, { kw: 0 })] }), 1, cfg);
    expect(r.solar.get(1)).toBe(0);
    expect(r.netOf.get(1)).toBe(1);
  });

  it('maps each node to its network and counts the users joined', () => {
    const r = stepPower(input({
      nodes: [node(1, 0, 0, 0, { kw: 1 }), node(2, 4), node(3, 50)],
      wires: [{ a: 1, b: 2 }],
      users: [lamp(10, 0), lamp(11, 50)],
    }), 1);
    expect(r.netOf.get(1)).toBe(1);
    expect(r.netOf.get(2)).toBe(1);
    expect(r.netOf.get(3)).toBe(2);
    expect(r.networks[0].users).toBe(1);
    expect(r.networks[1].users).toBe(1);
  });
});
