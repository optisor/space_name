import { describe, expect, it } from 'vitest';
import { PLANET_TYPES, PLANET_TYPE_IDS } from '../../src/data/planetTypes';
import { TUNING as T } from '../../src/data/tuning';
import { chooseLandingAreas, flattenPads } from '../../src/planetgen/landing';
import { generateHeights } from '../../src/planetgen/terrain';

const grid = { size: 4000, spacing: 8 };

describe('chooseLandingAreas', () => {
  for (const id of PLANET_TYPE_IDS) {
    it(`places a valid set on a ${id}`, () => {
      const type = PLANET_TYPES[id];
      const field = generateHeights(31, type, grid);
      const areas = chooseLandingAreas(field, 31, type);
      expect(areas.length).toBeGreaterThanOrEqual(type.landingAreas[0]);
      expect(areas.length).toBeLessThanOrEqual(type.landingAreas[1]);
      expect(areas.some((a) => a.difficulty === 0)).toBe(true);
      for (const a of areas) {
        expect(a.x).toBeGreaterThanOrEqual(T.planet.edgeMargin);
        expect(a.z).toBeLessThanOrEqual(T.planet.size - T.planet.edgeMargin);
        expect(a.radius).toBeGreaterThanOrEqual(type.padRadius[0]);
        expect(a.radius).toBeLessThanOrEqual(type.padRadius[1]);
        for (const b of areas) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(T.planet.padSpacing);
      }
      expect(new Set(areas.map((a) => a.name)).size).toBe(areas.length);
    });
  }
  it('is deterministic', () => {
    const type = PLANET_TYPES.storm;
    const a = chooseLandingAreas(generateHeights(7, type, grid), 7, type);
    const b = chooseLandingAreas(generateHeights(7, type, grid), 7, type);
    expect(a).toEqual(b);
  });
  it('gives easier areas larger pads', () => {
    const type = PLANET_TYPES.giant;
    const areas = chooseLandingAreas(generateHeights(3, type, grid), 3, type);
    const easy = areas.find((a) => a.difficulty === 0)!;
    for (const a of areas) expect(easy.radius).toBeGreaterThanOrEqual(a.radius);
  });
});

describe('flattenPads', () => {
  it('makes every pad flat at its height', () => {
    const type = PLANET_TYPES.asteroid;
    const field = generateHeights(12, type, { size: 4000, spacing: 2 });
    const areas = chooseLandingAreas(field, 12, type);
    flattenPads(field, areas);
    for (const a of areas) {
      for (let k = 0; k < field.n; k++) {
        const z = k * field.spacing;
        if (Math.abs(z - a.z) > a.radius) continue;
        for (let i = 0; i < field.n; i++) {
          const x = i * field.spacing;
          if (Math.hypot(x - a.x, z - a.z) <= a.radius) expect(field.get(i, k)).toBeCloseTo(a.y, 2);
        }
      }
      expect(field.slopeDeg(a.x, a.z)).toBeLessThan(1);
    }
  });
});
