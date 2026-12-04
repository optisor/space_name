import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { geologyParams, type GeologyParams } from '../../src/geology/params';
import { faultSide, foldAt, makeFaults, nearestFault, restoredY, type Fault } from '../../src/geology/structure';

const flat: GeologyParams = { ...geologyParams(1, PLANET_TYPES.asteroid), tectonics: 0 };

describe('folds', () => {
  it('are flat without tectonics and bounded with it', () => {
    expect(foldAt(flat, 1, 500, 700)).toBe(0);
    const p = { ...flat, tectonics: 1 };
    for (let i = 0; i < 200; i++) expect(Math.abs(foldAt(p, 1, i * 41, i * 17))).toBeLessThanOrEqual(90);
  });
});

describe('faults', () => {
  it('grow in number with tectonics, always at least one', () => {
    expect(makeFaults(flat, 4, 4000, -100).length).toBe(1);
    expect(makeFaults({ ...flat, tectonics: 1 }, 4, 4000, -100).length).toBe(6);
    const f = makeFaults({ ...flat, tectonics: 1 }, 4, 4000, -100)[0];
    expect(Math.hypot(f.nx, f.ny, f.nz)).toBeCloseTo(1, 9);
    expect(f.ny).toBeGreaterThan(0);
  });
  it('drop the hanging wall by the throw', () => {
    const f: Fault = { x: 0, z: 0, refY: 0, strike: 0, dip: Math.PI / 3, throw: 20, nx: Math.sin(Math.PI / 3), ny: Math.cos(Math.PI / 3), nz: 0 };
    expect(faultSide(f, 10, 0, 0)).toBeGreaterThan(0);
    expect(restoredY([f], 0, 10, 0, 0)).toBe(20);
    expect(restoredY([f], 0, -10, 0, 0)).toBe(0);
    expect(restoredY([f], 5, -10, 0, 0)).toBe(-5);
    const hit = nearestFault([f], 10, 0, 0, { dist: 0, index: -1 });
    expect(hit.index).toBe(0);
    expect(hit.dist).toBeCloseTo(Math.abs(faultSide(f, 10, 0, 0)), 9);
    expect(nearestFault([], 1, 2, 3, { dist: 0, index: 7 })).toEqual({ dist: Infinity, index: -1 });
  });
});
