import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { TUNING as T } from '../../src/data/tuning';
import { chooseLandingAreas, flattenPads } from '../../src/planetgen/landing';
import { pebblesFor, placeOre } from '../../src/planetgen/ore';
import { generateHeights } from '../../src/planetgen/terrain';

const type = PLANET_TYPES.moon;
function setup(seed: number) {
  const field = generateHeights(seed, type, { size: 4000, spacing: 8 });
  const areas = chooseLandingAreas(field, seed, type);
  flattenPads(field, areas);
  return { field, areas, ore: placeOre(field, areas, seed, type) };
}
const { field, areas, ore } = setup(77);

describe('placeOre', () => {
  it('places about orePerKm2 lumps per square kilometre', () => {
    expect(ore.length).toBe(Math.round(type.orePerKm2 * 16));
  });
  it('splits tiers by the configured shares', () => {
    const rare = ore.filter((o) => o.tier === 2).length, unc = ore.filter((o) => o.tier === 1).length;
    expect(rare).toBe(Math.round(ore.length * T.ore.rareShare));
    expect(unc).toBe(Math.round(ore.length * T.ore.uncommonShare));
  });
  it('buries each tier at its depth with its units', () => {
    for (const o of ore) {
      const depth = field.height(o.x, o.z) - o.y;
      const [d0, d1] = T.ore.depth[o.tier];
      const [u0, u1] = T.ore.units[o.tier];
      expect(depth).toBeGreaterThanOrEqual(d0 - 0.01);
      expect(depth).toBeLessThanOrEqual(d1 + 0.01);
      expect(o.units).toBeGreaterThanOrEqual(u0);
      expect(o.units).toBeLessThanOrEqual(u1);
      expect(o.resource).toBe(o.tier);
      expect(o.x).toBeGreaterThanOrEqual(0);
      expect(o.x).toBeLessThanOrEqual(T.planet.size);
    }
  });
  it('keeps pads clear', () => {
    for (const o of ore)
      for (const a of areas) expect(Math.hypot(o.x - a.x, o.z - a.z)).toBeGreaterThanOrEqual(a.radius + T.planet.padOreClearance);
  });
  it('puts rare ore farther from the easy pad on average', () => {
    const easy = areas.find((a) => a.difficulty === 0)!;
    const mean = (tier: number) => {
      const l = ore.filter((o) => o.tier === tier);
      return l.reduce((s, o) => s + Math.hypot(o.x - easy.x, o.z - easy.z), 0) / l.length;
    };
    expect(mean(2)).toBeGreaterThan(mean(0));
  });
  it('is deterministic', () => {
    expect(setup(77).ore).toEqual(ore);
  });
});

describe('pebblesFor', () => {
  it('recreates the same pebbles on the surface above the lump', () => {
    const o = ore.find((r) => r.tier === 2)!;
    const a = pebblesFor(5, o, field, 77), b = pebblesFor(5, o, field, 77);
    expect(a).toEqual(b);
    expect(a.length).toBe(T.ore.pebbles[2]);
    for (const p of a) {
      expect(Math.hypot(p.x - o.x, p.z - o.z)).toBeLessThan(3);
      expect(p.y).toBeCloseTo(field.height(p.x, p.z), 6);
    }
  });
});
