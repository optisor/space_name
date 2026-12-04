import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { resource } from '../../src/data/resources';
import { ICE_CRUST, ICY_ROCK, METHANE_ICE, SAND, material } from '../../src/geology/materials';
import { geologyParams } from '../../src/geology/params';
import { basementFor, buildStack } from '../../src/geology/stack';
import { generatePlanet } from '../../src/planetgen/generate';

describe('ice moon', () => {
  it('has its own resources, one per tier', () => {
    expect(PLANET_TYPES.ice.resources).toEqual(['glacierice', 'methaneice', 'frostopal']);
    expect(resource('glacierice').name).toBe('Glacier ice');
    expect(resource('frostopal').tier).toBe(2);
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

  it('holds common and uncommon ore', () => {
    let seed = 1;
    while (!buildStack(geologyParams(seed, PLANET_TYPES.ice), seed).some((l) => l.material === METHANE_ICE)) seed++;
    const planet = generatePlanet(seed, 'ice', { grid: { size: 1024, spacing: 8 }, depth: 40, generatedAt: '2026-12-04T12:00:00.000Z' });
    expect(planet.meta.geology.oreLayer).toBeGreaterThanOrEqual(0);
    expect(planet.meta.stats.oreTonnes[0]).toBeGreaterThan(0);
    expect(planet.meta.stats.oreTonnes[1]).toBeGreaterThan(0);
  });
});
