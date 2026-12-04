import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { ICE_CRUST, ICY_ROCK, METHANE_ICE, SAND, material } from '../../src/geology/materials';
import { geologyParams } from '../../src/geology/params';
import { basementFor, buildStack } from '../../src/geology/stack';
import { generatePlanet } from '../../src/planetgen/generate';

describe('ice moon', () => {
  let seed = 1;
  while (!buildStack(geologyParams(seed, PLANET_TYPES.ice), seed).some((l) => l.material === METHANE_ICE)) seed++;
  const planet = generatePlanet(seed, 'ice', { grid: { size: 1024, spacing: 8 }, depth: 40, generatedAt: '2026-12-04T12:00:00.000Z' });

  // restored in Task 8: the icy systems give the palette ['water', 'methane', 'frostopal'].
  it.skip('has a palette of real commodities in table order', () => {
    expect(planet.meta.geology.commodities).toEqual(['water', 'methane', 'frostopal']);
  });

  it('has no commodities until the icy systems exist', () => {
    expect(planet.meta.geology.commodities).toEqual([]);
  });

  it('has cuttable ice materials and sand', () => {
    expect(material(ICE_CRUST).hardness).toBe(1);
    expect(material(ICE_CRUST).cap).toBe(true);
    expect(material(METHANE_ICE).porous).toBe(true);
    expect(material(SAND).hardness).toBe(1);
  });

  it('builds a stack of ice crust and methane ice on icy rock', () => {
    const p = geologyParams(3, PLANET_TYPES.ice);
    expect(p.water).toBe('frozen');
    expect(basementFor(p)).toBe(ICY_ROCK);
    const stack = buildStack(p, 3);
    expect(stack.length).toBeGreaterThan(2);
    for (const l of stack) expect([ICE_CRUST, METHANE_ICE]).toContain(l.material);
  });

  // restored in Task 8
  it.skip('holds water and methane ore', () => {
    const { commodities } = planet.meta.geology;
    expect(planet.meta.stats.oreTonnes[commodities.indexOf('water')]).toBeGreaterThan(0);
    expect(planet.meta.stats.oreTonnes[commodities.indexOf('methane')]).toBeGreaterThan(0);
  });
});
