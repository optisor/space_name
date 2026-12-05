import { describe, expect, it } from 'vitest';
import { BASALT, LIMESTONE } from '../../src/geology/materials';
import { newFaultColumn, prepareFaults } from '../../src/geology/structure';
import { columns, doubleRidge, faultCliff, faultTrace, mesas, plateau, ridges } from '../../src/landforms/tectonic';
import { checkContract, ctxFor } from './helpers';

describe('fault cliffs', () => {
  it("stand on their segment's own trace, taper to its tips, and raise the side that did not drop", () => {
    const ctx = ctxFor('storm', 4);
    const list = checkContract(faultCliff, () => ctxFor('storm', 4));
    expect(list.length).toBeGreaterThan(0);
    const fc = newFaultColumn(ctx.geology.faults.length);
    for (const l of list) {
      const f = ctx.geology.faults.find((g) => Math.abs(g.x - l.data[0]) < 0.01 && Math.abs(g.z - l.data[1]) < 0.01)!;
      expect(f).toBeDefined();
      expect(l.size).toBeLessThanOrEqual(f.throw);
      const pts = faultTrace(l);
      let checked = 0;
      for (let i = 0; i < pts.length; i += 6) {
        const x = pts[i], z = pts[i + 1];
        prepareFaults([f], x, z, fc);
        if (!fc.count) continue;
        checked++;
        // The trace is where the segment's surface meets the base terrain.
        expect(Math.abs(fc.s0[0] + ctx.base.height(x, z) * fc.ds[0])).toBeLessThan(0.5);
      }
      expect(checked).toBeGreaterThan(5);
      const mid = 2 * Math.floor(pts.length / 4), x = pts[mid], z = pts[mid + 1];
      const c = Math.cos(f.strike), s = Math.sin(f.strike);
      const up = faultCliff.height(l, x + s * 40, z - c * 40, 0), down = faultCliff.height(l, x - s * 40, z + c * 40, 0);
      expect(up - down).toBeGreaterThan(l.size * 0.5);
      expect(faultCliff.height(l, x, z, 250) - 250).toBeCloseTo(faultCliff.height(l, x, z, 0), 6);
      // Towards the tips the cliff shrinks; past them, nothing.
      const [x0, z0] = pts, near = faultCliff.height(l, x0 + s * 40, z0 - c * 40, 0) - faultCliff.height(l, x0 - s * 40, z0 + c * 40, 0);
      expect(near).toBeLessThan(l.size * 0.2);
      // Where the volume's own drop at the trace is gone (u² / half² past e0, the tip line's reach at the surface), so is the cliff.
      const e0 = l.data[4];
      expect(e0).toBeGreaterThan(0.05);
      expect(e0).toBeLessThanOrEqual(1);
      for (let i = 0; i < pts.length; i += 2) {
        const u = (pts[i] - f.x) * c + (pts[i + 1] - f.z) * s;
        if ((u / f.half) ** 2 < e0 + 1e-6) continue;
        expect(faultCliff.height(l, pts[i] + s * 40, pts[i + 1] - c * 40, 7)).toBe(7);
      }
      expect(faultCliff.height(l, f.x + c * (f.half + 20), f.z + s * (f.half + 20), 7)).toBe(7);
      expect(faultCliff.height(l, f.x - c * (f.half + 20), f.z - s * (f.half + 20), 7)).toBe(7);
    }
  });

  it("come one per segment that reaches the surface, so a fault's cliffs overlap and step", () => {
    let cliffs = 0, faults = 0;
    for (let seed = 4; seed < 8; seed++) {
      const ctx = ctxFor('storm', seed);
      const list = faultCliff.place(ctx);
      cliffs += list.length;
      faults += new Set(list.map((l) => ctx.geology.faults.find((g) => g.x === l.data[0] && g.z === l.data[1])!.fault)).size;
    }
    expect(cliffs).toBeGreaterThan(faults);
  });
});

describe('ridges', () => {
  it('keep the module rules and lift the layers as much as the ground', () => {
    const list = checkContract(ridges, () => ctxFor('giant', 6, { params: { tectonics: 0.9 } }));
    expect(list.length).toBeGreaterThanOrEqual(2);
    const l = list[0];
    let top = 0;
    for (let i = -10; i <= 10; i++) top = Math.max(top, ridges.uplift!(l, l.x + i * 20, l.z));
    expect(top).toBeGreaterThan(l.size * 0.2);
    expect(ridges.height(l, l.x, l.z, 3)).toBeCloseTo(3 + ridges.uplift!(l, l.x, l.z), 6);
  });
});

describe('doubled ridges', () => {
  it('are two parallel crests with a trough between', () => {
    const [l] = checkContract(doubleRidge, () => ctxFor('ice', 2));
    const gap = l.data[1];
    const across = (v: number) => doubleRidge.uplift!(l, l.x - Math.sin(l.angle) * v, l.z + Math.cos(l.angle) * v);
    expect(across(gap)).toBeGreaterThan(across(0));
    expect(across(-gap)).toBeGreaterThan(across(0));
    expect(across(gap)).toBeCloseTo(across(-gap), 6);
  });
});

describe('mesas', () => {
  it('need hard layers, and keep flat-topped blocks standing above cut valleys', () => {
    let seed = 1;
    while (!ctxFor('storm', seed).geology.stack.some((s) => s.material === LIMESTONE || s.material === BASALT) && seed < 60) seed++;
    const [l] = checkContract(mesas, () => ctxFor('storm', seed));
    let tops = 0, cut = 0;
    for (let i = 0; i < 400; i++) {
      const a = i * 2.39996, r = Math.sqrt(i / 400) * l.radius * 0.6;
      const dh = mesas.height(l, l.x + Math.cos(a) * r, l.z + Math.sin(a) * r, 0);
      if (dh > -0.5) tops++;
      if (dh < -l.size * 0.8) cut++;
    }
    expect(tops).toBeGreaterThan(20);
    expect(cut).toBeGreaterThan(20);
    const soft = ctxFor('storm', seed);
    soft.geology.stack = soft.geology.stack.filter((s) => s.material !== LIMESTONE && s.material !== BASALT);
    expect(mesas.place(soft)).toEqual([]);
  });
});

describe('plateaus and columns', () => {
  const withBasalt = () => {
    let seed = 1;
    while (!ctxFor('giant', seed).geology.stack.some((s) => s.material === BASALT) && seed < 60) seed++;
    return seed;
  };

  it('plateaus rise in steps', () => {
    const seed = withBasalt();
    const [l] = checkContract(plateau, () => ctxFor('giant', seed));
    const heights = new Set<number>();
    for (let i = 0; i < 60; i++) heights.add(Math.round(plateau.uplift!(l, l.x + (i / 60) * l.radius, l.z) / (l.size / 20)));
    expect(heights.size).toBeGreaterThan(2);
    expect(plateau.uplift!(l, l.x, l.z)).toBeGreaterThan(plateau.uplift!(l, l.x + l.radius * 0.9, l.z));
  });

  it('columns break the ground into blocks of different heights', () => {
    const seed = withBasalt();
    const [l] = checkContract(columns, () => ctxFor('giant', seed));
    const tops = new Set<number>();
    for (let i = 0; i < 40; i++) tops.add(Math.round(columns.height(l, l.x + i * 3, l.z, 0) * 10));
    expect(tops.size).toBeGreaterThan(3);
  });
});
