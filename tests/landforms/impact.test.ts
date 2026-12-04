import { describe, expect, it } from 'vitest';
import { crater, craterProfile, glassCrater, rings } from '../../src/landforms/impact';
import { checkContract, ctxFor, heightAfter } from './helpers';

describe('craters', () => {
  it('keep the module rules and scale their count with the impact rate', () => {
    const many = checkContract(crater, () => ctxFor('moon', 21, { params: { impacts: 1 } }));
    const few = crater.place(ctxFor('moon', 21, { params: { impacts: 0.1 } }));
    expect(many.length).toBeGreaterThan(few.length);
  });

  it('have a bowl below the old ground and a raised rim', () => {
    expect(craterProfile(0, 30, 6)).toBeCloseTo(-30, 6);
    expect(craterProfile(1, 30, 6)).toBeCloseTo(6, 6);
    expect(craterProfile(1.6, 30, 6)).toBeCloseTo(0, 6);
    const ctx = ctxFor('moon', 21, { params: { impacts: 1 } });
    const l = crater.place(ctx).sort((a, b) => b.size - a.size)[0];
    const r = l.data[0];
    expect(crater.height(l, l.x, l.z, 0)).toBeCloseTo(-l.size, 6);
    expect(crater.height(l, l.x + r, l.z, 0)).toBeGreaterThan(0);
    expect(crater.inside(l, l.x, l.z)).toBe(true);
  });

  it('are softer on windy worlds', () => {
    const moon = crater.place(ctxFor('moon', 5, { params: { impacts: 1 } }));
    const storm = crater.place(ctxFor('storm', 5, { params: { impacts: 1 } }));
    const ratio = (list: typeof moon) => Math.max(...list.map((l) => l.size / l.data[0]));
    expect(ratio(storm)).toBeLessThan(ratio(moon));
  });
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
