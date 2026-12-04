import { describe, expect, it } from 'vitest';
import { PLANET_TYPES, PLANET_TYPE_IDS } from '../../src/data/planetTypes';
import { RESOURCES, resource } from '../../src/data/resources';
import { TUNING as T } from '../../src/data/tuning';

describe('planet types', () => {
  it('reference known resources, one per tier', () => {
    for (const id of PLANET_TYPE_IDS) {
      const t = PLANET_TYPES[id];
      t.resources.forEach((r, tier) => {
        expect(RESOURCES[r]).toBeDefined();
        expect(resource(r).tier).toBe(tier);
      });
    }
  });
  it('have valid landing area and pad ranges', () => {
    for (const id of PLANET_TYPE_IDS) {
      const t = PLANET_TYPES[id];
      expect(t.landingAreas[0]).toBeGreaterThanOrEqual(3);
      expect(t.landingAreas[1]).toBeLessThanOrEqual(8);
      expect(t.landingAreas[0]).toBeLessThanOrEqual(t.landingAreas[1]);
      expect(t.padRadius[0]).toBeLessThan(t.padRadius[1]);
      expect(t.orePerKm2).toBeGreaterThan(0);
    }
  });
});

describe('resource', () => {
  it('throws on unknown ids', () => {
    expect(() => resource('gold')).toThrow('Unknown resource: gold');
  });
});

describe('tuning', () => {
  it('uses a grid that divides the planet evenly', () => {
    expect(T.planet.size % T.planet.spacing).toBe(0);
  });
});

describe('planet type geology', () => {
  it('has sensible ranges for every type', () => {
    for (const id of PLANET_TYPE_IDS) {
      const g = PLANET_TYPES[id].geology;
      expect(g.water.length).toBeGreaterThan(0);
      for (const k of ['age', 'tectonics', 'volcanism', 'impacts', 'heatGradient', 'surfaceTemp'] as const) expect(g[k][0]).toBeLessThanOrEqual(g[k][1]);
      for (const k of ['tectonics', 'volcanism', 'impacts'] as const) {
        expect(g[k][0]).toBeGreaterThanOrEqual(0);
        expect(g[k][1]).toBeLessThanOrEqual(1);
      }
    }
  });
});
