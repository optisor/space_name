import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { BASALT } from '../../src/geology/materials';
import { buildGeology } from '../../src/geology/model';
import type { Landform } from '../../src/landforms/types';
import { generateHeights } from '../../src/planetgen/terrain';
import { newFaultColumn, prepareFaults } from '../../src/geology/structure';
import { faultCliff } from '../../src/landforms/tectonic';
import { countLabel, landformAt, landformSummary, outline } from '../../src/viewer/landformMap';
import { ctxFor } from '../landforms/helpers';

const rec = (id: string, x: number, z: number, radius: number, data: number[] = []): Landform =>
  ({ id: id as Landform['id'], x, z, radius, size: 10, angle: 0, seed: 1, data });

describe('landform outlines', () => {
  it('draws channels as paths, fault cliffs as lines and craters at their rim', () => {
    const c = outline(rec('canyon', 300, 300, 400, [40, 600, 0, 0, 300, 300, 600, 300]));
    expect(c.shape).toBe('path');
    expect(c.points).toEqual([0, 0, 300, 300, 600, 300]);
    expect(c.width).toBe(40);
    expect(c.name).toBe('Canyon');
    // A straight trace along x through (1500, 900): strike 0, half length 400, first u −400, offsets all 0.
    const f = outline(rec('faultCliff', 1500, 900, 1200, [1500, 900, 0, 400, 0.8, 10, -400, ...new Array(51).fill(0)]));
    expect(f.shape).toBe('line');
    expect(f.points.length).toBe(102);
    expect(f.points[0]).toBeCloseTo(1100, 6);
    expect(f.points[100]).toBeCloseTo(1900, 6);
    for (let i = 1; i < f.points.length; i += 2) expect(f.points[i]).toBeCloseTo(900, 6);
    expect(f.x).toBeCloseTo(1500, 6);
    expect(f.z).toBeCloseTo(900, 6);
    const k = outline(rec('crater', 500, 500, 80, [50, 5]));
    expect(k.shape).toBe('circle');
    expect(k.radius).toBe(50);
  });
});

describe('fault cliff outlines', () => {
  it('follow the trace the cliff stands on, where the segment meets the base surface', () => {
    const ctx = ctxFor('storm', 4);
    const list = faultCliff.place(ctx);
    expect(list.length).toBeGreaterThan(0);
    const fc = newFaultColumn(1);
    for (const l of list) {
      const f = ctx.geology.faults.find((g) => Math.abs(g.x - l.data[0]) < 0.01 && Math.abs(g.z - l.data[1]) < 0.01)!;
      expect(f).toBeDefined();
      const o = outline(l);
      let inside = 0;
      for (let i = 0; i < o.points.length; i += 2) {
        const x = o.points[i], z = o.points[i + 1];
        prepareFaults([f], x, z, fc);
        if (!fc.count) continue;
        inside++;
        expect(Math.abs(fc.s0[0] + ctx.base.height(x, z) * fc.ds[0])).toBeLessThan(0.5);
      }
      expect(inside).toBeGreaterThan(10);
    }
  });
});

describe('landform summary', () => {
  it('counts each kind once, in application order', () => {
    const s = landformSummary([rec('crater', 0, 0, 1, [1, 0]), rec('volcano', 0, 0, 1, [0, 1, 1]), rec('crater', 5, 5, 1, [1, 0])]);
    expect(s).toEqual([
      { id: 'volcano', name: 'Volcano', kind: 'built', count: 1 },
      { id: 'crater', name: 'Crater', kind: 'cut', count: 2 },
    ]);
  });
});

describe('count labels', () => {
  it('use proper plurals', () => {
    expect(countLabel('crater', 32)).toBe('32 craters');
    expect(countLabel('caldera', 1)).toBe('1 caldera');
    expect(countLabel('volcano', 3)).toBe('3 volcanoes');
    expect(countLabel('mesas', 2)).toBe('2 mesas');
  });
});

describe('landformAt', () => {
  it('names the topmost landform under a point', () => {
    const base = generateHeights(1, PLANET_TYPES.moon, { size: 1024, spacing: 8 });
    const g = buildGeology(1, PLANET_TYPES.moon, base, 20);
    g.landforms = [rec('crater', 500, 500, 80, [50, 5]), rec('spires', 500, 500, 20, [BASALT, 10])];
    expect(landformAt(g, 500, 500)?.id).toBe('spires');
    expect(landformAt(g, 540, 500)?.id).toBe('crater');
    expect(landformAt(g, 900, 900)).toBeNull();
  });
});
