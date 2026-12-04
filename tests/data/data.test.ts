import { describe, expect, it } from 'vitest';
import { PLANET_TYPES, PLANET_TYPE_IDS } from '../../src/data/planetTypes';
import { COMMODITY_IDS, COMMODITY_LIST, RESOURCES, realGrade, resource } from '../../src/data/resources';
import { TUNING as T } from '../../src/data/tuning';

describe('planet types', () => {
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
    expect(() => resource('silicon')).toThrow('Unknown resource: silicon');
  });
});

describe('commodities', () => {
  it('lists 28 commodities, six of them exotic, with the old exotic names', () => {
    expect(COMMODITY_LIST.length).toBe(28);
    expect(COMMODITY_LIST.filter((d) => d.exotic).map((d) => d.id).sort()).toEqual(
      ['corediamond', 'frostopal', 'ionsalt', 'moonglass', 'stormpearl', 'voidcrystal'],
    );
    expect(new Set(COMMODITY_IDS).size).toBe(28);
    for (const d of COMMODITY_LIST) {
      expect(RESOURCES[d.id]).toBe(d);
      expect(d.value).toBe([4, 12, 60][d.tier]);
      expect(d.grade[0]).toBeLessThan(d.grade[1]);
    }
    expect(() => resource('silicon')).toThrow();
  });
  it('shows grades on a log scale between the two ends', () => {
    const cu = resource('copper');
    expect(realGrade(cu, 1)).toBe('0.10% Cu');
    expect(realGrade(cu, 15)).toBe('5.0% Cu');
    expect(realGrade(resource('gold'), 8)).toBe('3.0 g/t Au');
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

describe('planet type surface detail', () => {
  it('gives every type a unit wind direction and a sensible crater population', () => {
    for (const id of PLANET_TYPE_IDS) {
      const t = PLANET_TYPES[id];
      expect(Math.hypot(t.windDir[0], t.windDir[1])).toBeCloseTo(1, 6);
      const c = t.craters;
      expect(c === null).toBe(id === 'asteroid' || id === 'giant');
      if (!c) continue;
      expect(c.f).toBeGreaterThan(0);
      expect(c.f).toBeLessThanOrEqual(0.05);
      expect(c.d[0]).toBeGreaterThanOrEqual(16);
      expect(c.d[0]).toBeLessThan(c.d[1]);
      expect(c.ds[0]).toBeLessThanOrEqual(c.ds[1]);
      expect(c.wear).toBeGreaterThanOrEqual(0);
      expect(c.wear).toBeLessThan(1);
    }
  });
});
