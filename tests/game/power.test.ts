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
