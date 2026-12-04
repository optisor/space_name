import { describe, expect, it } from 'vitest';
import { REGOLITH } from '../../src/geology/materials';
import { canyon, dryLake, fan, rille, trough } from '../../src/landforms/water';
import { pathDistance, type PathHit } from '../../src/landforms/shape';
import { checkContract, ctxFor } from './helpers';

const hit: PathHit = { d: 0, along: 0 };
/** A point on the path halfway along, as [x, z]. */
const middle = (data: number[]) => {
  const i = 2 + 2 * Math.floor((data.length - 2) / 4);
  return [data[i], data[i + 1]];
};

describe('canyons', () => {
  it('need a water history and cut a flat-floored channel along their path', () => {
    const list = checkContract(canyon, () => ctxFor('storm', 9));
    expect(list.length).toBeGreaterThan(0);
    const l = list[0], [mx, mz] = middle(l.data);
    expect(canyon.height(l, mx, mz, 0)).toBeLessThan(-l.size * 0.8);
    pathDistance(l.data, 2, mx + l.data[0] * 1.4, mz, hit);
    if (hit.d > l.data[0] * 1.3) expect(canyon.height(l, mx + l.data[0] * 1.4, mz, 0)).toBeCloseTo(0, 6);
    expect(canyon.place(ctxFor('storm', 9, { params: { water: 'none' } }))).toEqual([]);
  });

  it('keep pads off narrow floors only', () => {
    const l = canyon.place(ctxFor('storm', 9))[0], [mx, mz] = middle(l.data);
    expect(canyon.noPads!(l, mx, mz)).toBe(l.data[0] * 0.7 < 60);
  });
});

describe('debris fans', () => {
  it('spread regolith from each canyon mouth', () => {
    const ctx = ctxFor('storm', 9);
    const canyons = canyon.place(ctx);
    const fans = checkContract(fan, () => ctxFor('storm', 9, { placed: canyons }));
    expect(fans.length).toBe(canyons.length);
    const f = fans[0], c = canyons[0];
    expect(f.x).toBeCloseTo(c.data[c.data.length - 2], 1);
    const ahead = [f.x + Math.cos(f.angle) * f.radius * 0.3, f.z + Math.sin(f.angle) * f.radius * 0.3];
    expect(fan.height(f, ahead[0], ahead[1], 0)).toBeGreaterThan(0);
    expect(fan.fill!(f, ahead[0], ahead[1])).toBe(REGOLITH);
    expect(fan.place(ctxFor('storm', 9))).toEqual([]);
  });
});

describe('dry lakes', () => {
  it('level the ground to one floor height', () => {
    const [l] = checkContract(dryLake, () => ctxFor('storm', 12));
    const floor = l.data[0];
    expect(dryLake.height(l, l.x, l.z, floor + 7)).toBeCloseTo(floor, 6);
    expect(dryLake.height(l, l.x, l.z, floor - 3)).toBeCloseTo(floor, 6);
  });
});

describe('glacial troughs', () => {
  it('need frozen water and cut a U-shaped valley', () => {
    const [l] = checkContract(trough, () => ctxFor('ice', 4));
    const [mx, mz] = middle(l.data);
    const floor = trough.height(l, mx, mz, 0);
    expect(floor).toBeLessThan(-l.size * 0.8);
    expect(trough.place(ctxFor('storm', 4))).toEqual([]);
  });
});

describe('lava-tube channels', () => {
  it('need some volcanism and are narrow', () => {
    const list = checkContract(rille, () => ctxFor('moon', 3, { params: { volcanism: 0.15 } }));
    expect(list.length).toBeGreaterThan(0);
    for (const l of list) expect(l.data[0]).toBeLessThan(60);
    expect(rille.place(ctxFor('moon', 3, { params: { volcanism: 0 } }))).toEqual([]);
  });
});
