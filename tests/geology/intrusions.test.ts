import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { bowlDepth, makeCraters } from '../../src/geology/craters';
import { intrusionAt, makeIntrusions, newIntrusionHit, type Dike, type Pluton, type Sill } from '../../src/geology/intrusions';
import { geologyParams } from '../../src/geology/params';

const pluton: Pluton = { kind: 'pluton', x: 0, y: -200, z: 0, rx: 100, ry: 80, rz: 100, mafic: true, seed: 3 };
const dike: Dike = { kind: 'dike', x: 500, z: 0, angle: 0, half: 3, length: 200, top: 0, bottom: -400, seed: 4 };
const sill: Sill = { kind: 'sill', x: -500, z: 0, radius: 100, layer: 0, half: 5, seed: 5 };
const bounds = new Float64Array([-50]);

describe('intrusionAt', () => {
  it('finds the inside of a pluton and the distance outside it', () => {
    const h = intrusionAt([pluton], 0, -200, 0, -200, bounds, newIntrusionHit());
    expect(h.inside).toBe(0);
    expect(h.dist).toBe(0);
    const far = intrusionAt([pluton], 0, -200, 300, -200, bounds, newIntrusionHit());
    expect(far.inside).toBe(-1);
    expect(far.nearest).toBe(0);
    expect(far.dist).toBeGreaterThan(150);
    expect(far.dist).toBeLessThan(250);
  });
  it('treats a dike as a vertical sheet with limited length and height', () => {
    expect(intrusionAt([dike], 600, -100, 2, -100, bounds, newIntrusionHit()).inside).toBe(0);
    expect(intrusionAt([dike], 600, -100, 10, -100, bounds, newIntrusionHit()).dist).toBeCloseTo(7, 6);
    expect(intrusionAt([dike], 600, 20, 0, 20, bounds, newIntrusionHit()).inside).toBe(-1);
    expect(intrusionAt([dike], 900, -100, 0, -100, bounds, newIntrusionHit()).dist).toBe(Infinity);
  });
  it('places a sill on a layer boundary, in restored height', () => {
    expect(intrusionAt([sill], -500, 999, 0, -52, bounds, newIntrusionHit()).inside).toBe(0);
    expect(intrusionAt([sill], -500, 999, 0, -70, bounds, newIntrusionHit()).dist).toBeCloseTo(15, 6);
    expect(intrusionAt([sill], -800, 999, 0, -50, bounds, newIntrusionHit()).dist).toBe(Infinity);
  });
});

describe('makeIntrusions', () => {
  it('makes none without volcanism and at least one pluton with it', () => {
    expect(makeIntrusions(geologyParams(2, PLANET_TYPES.asteroid), 2, 4000, 3, -50, 50, -600)).toEqual([]);
    const giant = makeIntrusions(geologyParams(2, PLANET_TYPES.giant), 2, 4000, 8, -50, 50, -600);
    expect(giant.some((i) => i.kind === 'pluton')).toBe(true);
    for (const i of giant) if (i.kind === 'sill') expect(i.layer).toBeLessThan(7);
  });
});

describe('craters', () => {
  it('appear with impacts and hold a breccia bowl deepest at the centre', () => {
    const p = geologyParams(5, PLANET_TYPES.moon);
    const cs = makeCraters(p, 5, 4000);
    expect(cs.length).toBeGreaterThan(0);
    const c = cs[0];
    expect(bowlDepth([c], c.x, c.z)).toBeCloseTo(c.radius * 0.35, 6);
    expect(bowlDepth([c], c.x + c.radius * 1.01, c.z)).toBe(0);
    expect(makeCraters({ ...p, impacts: 0 }, 5, 4000)).toEqual([]);
  });
});
