import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { RUBBLE_LAYER, evalCell, newCellInfo, newColumn, prepareColumn } from '../../src/geology/column';
import { BRECCIA } from '../../src/geology/materials';
import { mulberry32 } from '../../src/core/random';
import {
  crater, craterDiameter, craterProfile, craterSettings, cumulativeCraters, depthRatio, glassCrater, rimRatio, rings,
} from '../../src/landforms/impact';
import { generateParts } from '../../src/planetgen/generate';
import { checkContract, ctxFor, heightAfter } from './helpers';

describe('crater counts', () => {
  it('match the published equilibrium numbers and slopes', () => {
    // 2% of saturation: about 310 craters of 10 m or more per km² (research notes, section 1.1).
    expect(cumulativeCraters(10, 0.02, 1000)).toBeCloseTo(308, 0);
    expect(cumulativeCraters(25, 0.03, 100) / cumulativeCraters(50, 0.03, 100)).toBeCloseTo(4, 6);
    expect(cumulativeCraters(200, 0.03, 100) / cumulativeCraters(400, 0.03, 100)).toBeCloseTo(8, 6);
  });

  it('invert exactly on both sides of the transition', () => {
    for (const d of [24, 60, 99, 150, 480]) expect(craterDiameter(cumulativeCraters(d, 0.03, 100), 0.03, 100)).toBeCloseTo(d, 6);
  });

  it('draw diameters with slope −2 in equilibrium and −3 above it', () => {
    const r = mulberry32(5), f = 0.03;
    const draw = (ds: number, lo: number, hi: number) => {
      const nLo = cumulativeCraters(lo, f, ds), nHi = cumulativeCraters(hi, f, ds);
      return Array.from({ length: 20000 }, () => craterDiameter(nHi + (nLo - nHi) * r(), f, ds));
    };
    const slope = (list: number[], a: number, b: number) =>
      Math.log(list.filter((d) => d >= b).length / list.filter((d) => d >= a).length) / Math.log(b / a);
    expect(slope(draw(1000, 24, 5000), 30, 120)).toBeCloseTo(-2, 1);
    expect(slope(draw(24, 24, 5000), 30, 120)).toBeCloseTo(-3, 1);
  });
});

describe('crater shapes', () => {
  it('are bowls 0.2 deep with a 0.04 rim when fresh, and shallow when worn', () => {
    expect(depthRatio(0)).toBeCloseTo(0.2, 6);
    expect(depthRatio(1)).toBeCloseTo(0.03, 6);
    expect(rimRatio(0)).toBeCloseTo(0.04, 6);
    expect(rimRatio(1)).toBe(0);
    expect(craterProfile(0, 20, 4)).toBeCloseTo(-20, 6);
    expect(craterProfile(1, 20, 4)).toBeCloseTo(4, 6);
    expect(craterProfile(1.4, 20, 4)).toBeCloseTo(4 / 1.4 ** 3, 6);
    expect(craterProfile(2, 20, 4)).toBe(0);
  });

  it('have flat infilled floors when worn, and no step at the rim at any age', () => {
    expect(craterProfile(0.3, 3, 0, 1)).toBeCloseTo(craterProfile(0, 3, 0, 1), 6);
    for (const age of [0, 0.2, 0.5, 0.8, 1]) {
      const depth = 100 * depthRatio(age), rim = 100 * rimRatio(age);
      expect(craterProfile(0, depth, rim, age)).toBeCloseTo(-depth, 6);
      expect(Math.abs(craterProfile(0.999, depth, rim, age) - craterProfile(1.001, depth, rim, age))).toBeLessThan(0.05 * depth);
    }
  });
});

describe('craters', () => {
  it('place the expected number for the planet, with the right share of large ones', () => {
    const ctx = ctxFor('moon', 21, { params: { impacts: 1, age: 4.5 } });
    const list = crater.place(ctxFor('moon', 21, { params: { impacts: 1, age: 4.5 } }));
    const s = craterSettings(PLANET_TYPES.moon.craters!, ctx.geology.params, PLANET_TYPES.moon.geology.age, ctx.relief);
    const km2 = (ctx.base.size / 1000) ** 2;
    expect(list.length).toBe(Math.round((cumulativeCraters(s.dMin, s.f, s.ds) - cumulativeCraters(s.dMax, s.f, s.ds)) * km2));
    const wide = list.filter((l) => 2 * l.data[0] >= 2 * s.dMin).length / list.length;
    expect(wide).toBeGreaterThan(0.25 * 0.8);
    expect(wide).toBeLessThan(0.25 * 1.2);
  });

  it('are mostly worn on the moon, with a few fresh ones, oldest first', () => {
    const list = crater.place(ctxFor('moon', 21, { params: { impacts: 1 } }));
    const ages = list.map((l) => l.data[2]);
    expect(ages.reduce((a, b) => a + b, 0) / ages.length).toBeGreaterThan(0.45);
    const fresh = ages.filter((a) => a < 0.1).length / ages.length;
    expect(fresh).toBeGreaterThan(0.01);
    expect(fresh).toBeLessThan(0.15);
    for (let i = 1; i < ages.length; i++) expect(ages[i]).toBeLessThanOrEqual(ages[i - 1]);
  });

  it('are never less worn than wind or frost allows', () => {
    const storm = crater.place(ctxFor('storm', 5, { params: { impacts: 1 } }));
    const ice = crater.place(ctxFor('ice', 5, { params: { impacts: 1 } }));
    expect(storm.length).toBeGreaterThan(0);
    expect(ice.length).toBeGreaterThan(0);
    for (const l of storm) expect(l.data[2]).toBeGreaterThanOrEqual(0.5);
    for (const l of ice) expect(l.data[2]).toBeGreaterThanOrEqual(0.3);
    expect(crater.place(ctxFor('giant', 5))).toEqual([]);
  });

  it('keep the module rules, at true size, with depth set by age', () => {
    expect(crater.unscaled).toBe(true);
    const list = checkContract(crater, () => ctxFor('moon', 21, { params: { impacts: 1 } }));
    for (const l of list) {
      expect(l.radius).toBeCloseTo(2 * l.data[0], 1);
      expect(l.size).toBeCloseTo(2 * l.data[0] * depthRatio(l.data[2]), 1);
      expect(crater.height(l, l.x, l.z, 0)).toBeCloseTo(-l.size, 6);
    }
  });

  it('raise breccia rims and leave a breccia lens under the floor', () => {
    const l = crater.place(ctxFor('moon', 21, { params: { impacts: 1 } })).find((c) => c.data[2] < 0.1 && c.data[0] > 20)!;
    const r = l.data[0];
    expect(crater.fill!(l, l.x + r, l.z)).toBe(BRECCIA);
    expect(crater.fill!(l, l.x, l.z)).toBe(0);
    expect(crater.rubble!(l, l.x, l.z)).toBeCloseTo(0.6 * r - l.size, 6);
    expect(crater.rubble!(l, l.x + r * 1.01, l.z)).toBe(0);
  });

  it('put that lens in the volume of a real moon', () => {
    const p = generateParts(3, 'moon', { grid: { size: 2048, spacing: 4 }, depth: 40 });
    const g = p.geology;
    const big = g.landforms.filter((l) => l.id === 'crater').sort((a, b) => b.data[0] - a.data[0])[0];
    const c = newColumn(g), info = newCellInfo();
    prepareColumn(g, p.heights, big.x, big.z, c);
    expect(c.rubbleBottom).toBeLessThan(c.surface - c.regolith - 2);
    evalCell(g, c, c.surface - c.regolith - 1, info);
    expect(info.material).toBe(BRECCIA);
    expect(info.layer).toBe(RUBBLE_LAYER);
    expect(info.ore).toBe(0);
  }, 60_000);
});

describe('glassed craters', () => {
  it('keep the module rules and throw raised rays beyond the rim', () => {
    const list = checkContract(glassCrater, () => ctxFor('moon', 8));
    expect(list.length).toBeGreaterThan(0);
    const l = list[0], r = l.data[0];
    let best = 0;
    for (let a = 0; a < Math.PI * 2; a += 0.02) best = Math.max(best, glassCrater.height(l, l.x + Math.cos(a) * r * 1.8, l.z + Math.sin(a) * r * 1.8, 0));
    expect(best).toBeGreaterThan(0.5);
  });
});

describe('glassed crater continuity', () => {
  it('has no step at the rim, where the rays begin', () => {
    const l = glassCrater.place(ctxFor("moon", 8))[0], r = l.data[0];
    let worst = 0;
    for (let a = 0; a < Math.PI * 2; a += 0.01) {
      const at = (q: number) => glassCrater.height(l, l.x + Math.cos(a) * r * q, l.z + Math.sin(a) * r * q, 0);
      const bowl = craterProfile(0.999, l.size, l.data[1]) - craterProfile(1.001, l.size, l.data[1]);
      worst = Math.max(worst, Math.abs(at(0.999) - at(1.001) - bowl));
    }
    expect(worst).toBeLessThan(0.05);
  });
});

describe('ring structures', () => {
  it('sit on the largest buried crater and lift the layers in rings', () => {
    let seed = 1;
    while (ctxFor('moon', seed).geology.craters.length === 0 && seed < 50) seed++;
    const ctx = ctxFor('moon', seed);
    const big = [...ctx.geology.craters].sort((a, b) => b.radius - a.radius)[0];
    const [l] = checkContract(rings, () => ctxFor('moon', seed));
    expect(l.x).toBeCloseTo(big.x, 1);
    expect(l.z).toBeCloseTo(big.z, 1);
    const at = (d: number) => rings.uplift!(l, l.x + d, l.z);
    expect(at(big.radius)).toBeCloseTo(l.size, 1);
    expect(at(big.radius + l.data[1] / 2)).toBeLessThan(at(big.radius) * 0.2);
    expect(rings.height(l, l.x + big.radius, l.z, 5)).toBeCloseTo(5 + at(big.radius), 6);
    expect(heightAfter(rings, [l], ctx, l.x + l.radius * 2, l.z)).toBe(ctx.base.height(l.x + l.radius * 2, l.z));
  });

  it('are absent without buried craters', () => {
    const ctx = ctxFor('moon', 3);
    ctx.geology.craters = [];
    expect(rings.place(ctx)).toEqual([]);
  });
});
