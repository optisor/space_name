import { describe, expect, it } from 'vitest';
import { BASALT, LIMESTONE } from '../../src/geology/materials';
import { faultSide } from '../../src/geology/structure';
import { columns, doubleRidge, faultCliff, mesas, plateau, ridges } from '../../src/landforms/tectonic';
import { checkContract, ctxFor } from './helpers';

describe('fault cliffs', () => {
  it('follow a real fault and raise the side that did not drop', () => {
    const list = checkContract(faultCliff, () => ctxFor('storm', 4), { bounded: false });
    expect(list.length).toBeGreaterThan(0);
    const ctx = ctxFor('storm', 4);
    for (const l of list) {
      const f = ctx.geology.faults.find((g) => Math.abs(g.x - l.data[3]) < 0.01 && Math.abs(g.z - l.data[5]) < 0.01)!;
      expect(f).toBeDefined();
      expect(l.size).toBeLessThanOrEqual(f.throw);
      // Find where the plane meets the base surface, then step 40 m either side along the fault's horizontal normal.
      const hx = f.nx / Math.hypot(f.nx, f.nz), hz = f.nz / Math.hypot(f.nx, f.nz);
      const side = (x: number, z: number) => faultSide(f, x, ctx.base.height(x, z), z);
      let x = f.x, z = f.z;
      for (let i = 0; i < 40 && Math.abs(side(x, z)) > 0.5; i++) {
        const s = side(x, z);
        x -= hx * s;
        z -= hz * s;
      }
      expect(Math.abs(side(x, z))).toBeLessThan(0.5);
      // The cliff is about half up right on that trace (the stored trace is sampled every 32 m), whatever the running height.
      expect(faultCliff.height(l, x, z, 0)).toBeGreaterThan(l.size * 0.3);
      expect(faultCliff.height(l, x, z, 0)).toBeLessThan(l.size * 0.7);
      expect(faultCliff.height(l, x, z, 250) - 250).toBeCloseTo(faultCliff.height(l, x, z, 0), 6);
      const up = faultCliff.height(l, x - hx * 40, z - hz * 40, 0), down = faultCliff.height(l, x + hx * 40, z + hz * 40, 0);
      expect(side(x + hx * 40, z + hz * 40)).toBeGreaterThan(0);
      expect(up - down).toBeGreaterThan(l.size * 0.8);
    }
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
