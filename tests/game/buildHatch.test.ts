import { describe, expect, it } from 'vitest';
import { Base, dirFacing, pickPiece, plan, planHatch, takeBackRefusal, type HatchEnv, type PlaceEnv } from '../../src/game/base';
import { BuilderUnit } from '../../src/game/builderUnit';
import type { Solidity } from '../../src/game/player';
import { EMPTY, HATCH_CELL, cellKey } from '../../src/game/rooms';
import { BASALT } from '../../src/geology/materials';

const henv = (base: Base, o: Partial<HatchEnv> = {}): HatchEnv => ({
  world: (x, y, z) => (base.hatchAt(x, y, z) ? HATCH_CELL : y < 0 ? BASALT : EMPTY),
  lander: { x: 0, y: 0, z: 0 }, bodies: [], short: () => null, ...o,
});
const FLAT: Solidity = (_x, y) => -y;
const penv = (o: Partial<PlaceEnv> = {}): PlaceEnv => ({ world: FLAT, lander: { x: 0, y: 0, z: 0 }, bodies: [], short: () => null, ...o });

describe('placing a hatch', () => {
  it('faces the grid direction nearest the view', () => {
    expect([0, 0.3, Math.PI / 2, Math.PI, -Math.PI / 2, 2 * Math.PI].map(dirFacing)).toEqual([0, 0, 1, 2, 3, 0]);
  });

  it('stands in two empty cells on something, within range, clear of the lander, machines, the builder and anyone', () => {
    const base = new Base();
    expect(planHatch(base, { x: 10, y: 0, z: 10 }, 1, henv(base))).toEqual({ kind: 'hatch', x: 10, y: 0, z: 10, dir: 1, why: null });
    expect(planHatch(base, { x: 10, y: -1, z: 10 }, 0, henv(base)).why).toBe('Blocked');
    expect(planHatch(base, { x: 10, y: 5, z: 10 }, 0, henv(base)).why).toBe('Needs ground under it');
    expect(planHatch(base, { x: 200, y: 0, z: 0 }, 0, henv(base)).why).toBe('Too far from the lander');
    expect(planHatch(base, { x: 1, y: 0, z: 1 }, 0, henv(base)).why).toBe('Blocked');
    expect(planHatch(base, { x: 10, y: 0, z: 10 }, 0, henv(base, { bodies: [{ x: 10.5, y: 0, z: 10.5 }] })).why).toBe('Blocked');
    expect(planHatch(base, { x: 10, y: 0, z: 10 }, 0, henv(base, { short: () => 'None left in the kit' })).why).toBe('None left in the kit');
    base.addHatch({ x: 10, y: 0, z: 10, dir: 0, fromKit: true });
    expect(planHatch(base, { x: 10, y: 1, z: 10 }, 0, henv(base)).why).toBe('Blocked');
    base.setBuilder(new BuilderUnit(20, 0, 20, 0));
    expect(planHatch(base, { x: 20, y: 0, z: 20 }, 0, henv(base)).why).toBe('Blocked');
    base.add({ kind: 'generator', x: 30, y: 0.2, z: 30, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2] });
    expect(planHatch(base, { x: 30, y: 0, z: 30 }, 0, henv(base)).why).toBe('Blocked');
  });

  it('keeps machines off hatches and the builder', () => {
    const base = new Base();
    base.addHatch({ x: 20, y: 0, z: 0, dir: 0, fromKit: true });
    expect(plan(base, 'generator', { x: 20.5, y: 0, z: 0.5 }, 0, penv()).why).toBe('Blocked');
    base.setBuilder(new BuilderUnit(40, 0, 0, 0));
    expect(plan(base, 'generator', { x: 40, y: 0, z: 0 }, 0, penv()).why).toBe('Blocked');
    expect(plan(base, 'generator', { x: 60, y: 0, z: 0 }, 0, penv()).why).toBeNull();
  });
});

describe('taking back', () => {
  it('picks the nearest machine or hatch along the view', () => {
    const base = new Base();
    const h = base.addHatch({ x: 5, y: 0, z: 0, dir: 0, fromKit: true });
    const m = base.add({ kind: 'generator', x: 5.5, y: 0.2, z: 8, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2] });
    expect(pickPiece(base, { x: 5.5, y: 1, z: -5 }, { x: 0, y: 0, z: 1 }, 12)).toEqual({ kind: 'hatch', hatch: h });
    expect(pickPiece(base, { x: 5.5, y: 1, z: 15 }, { x: 0, y: 0, z: -1 }, 12)).toEqual({ kind: 'module', module: m });
    // The generator's near face is 6 m off: out of a 5 m reach.
    expect(pickPiece(base, { x: 5.5, y: 1, z: 15 }, { x: 0, y: 0, z: -1 }, 5)).toBeNull();
    expect(pickPiece(base, { x: 5.5, y: 1, z: -5 }, { x: 0, y: 0, z: -1 }, 12)).toBeNull();
  });

  it('refuses a hatch while you are in its room', () => {
    const base = new Base();
    const h = base.addHatch({ x: 5, y: 0, z: 0, dir: 0, fromKit: true });
    base.rooms = [{ key: `${h.id}:0`, sides: [{ id: h.id, side: 0 }], cells: new Set([cellKey(5, 1, 1)]), volume: 1, fill: 1 }];
    expect(takeBackRefusal(base, { kind: 'hatch', hatch: h }, { x: 5.5, y: 1.2, z: 1.5 })).toBe('You are in its room');
    expect(takeBackRefusal(base, { kind: 'hatch', hatch: h }, { x: 5.5, y: 1.2, z: -2 })).toBeNull();
  });
});
