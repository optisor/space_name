import { describe, expect, it } from 'vitest';
import { resource } from '../../src/data/resources';
import { PLANET_TYPES, PLANET_TYPE_IDS } from '../../src/data/planetTypes';
import { generatePlanet, planetId } from '../../src/planetgen/generate';

const grid = { size: 4000, spacing: 8 };
const at = '2026-12-04T12:00:00.000Z';

describe('generatePlanet', () => {
  it('names the planet from its type and seed', () => {
    expect(planetId('storm', 48213)).toBe('storm-48213');
    const p = generatePlanet(48213, 'storm', { grid, generatedAt: at });
    expect(p.meta.id).toBe('storm-48213');
    expect(p.meta.typeId).toBe('storm');
    expect(p.meta.generatedAt).toBe(at);
  });
  it('picks a type from the seed when none is given', () => {
    const seen = new Set<string>();
    for (let s = 1; s < 60; s++) seen.add(generatePlanet(s, undefined, { grid: { size: 400, spacing: 8 }, generatedAt: at }).meta.typeId);
    expect([...seen].sort()).toEqual([...PLANET_TYPE_IDS].sort());
  });
  it('is deterministic apart from the generation time', () => {
    const a = generatePlanet(9, 'giant', { grid, generatedAt: at });
    const b = generatePlanet(9, 'giant', { grid, generatedAt: at });
    expect(b.meta).toEqual(a.meta);
    expect(b.heights.data).toEqual(a.heights.data);
    expect(b.ore).toEqual(a.ore);
  });
  it('flattens the pads into the height grid', () => {
    const p = generatePlanet(4, 'asteroid', { grid: { size: 4000, spacing: 2 }, generatedAt: at });
    for (const a of p.meta.landingAreas) expect(p.heights.height(a.x, a.z)).toBeCloseTo(a.y, 2);
  });
  it('computes stats that match a recount', () => {
    const p = generatePlanet(21, 'moon', { grid, generatedAt: at });
    const s = p.meta.stats;
    const type = PLANET_TYPES.moon;
    expect(s.lumps).toEqual([0, 1, 2].map((t) => p.ore.filter((o) => o.tier === t).length));
    expect(s.totalValue).toBe(p.ore.reduce((v, o) => v + o.units * resource(type.resources[o.resource]).value, 0));
    expect(s.minHeight).toBe(p.heights.minMax().min);
    for (const a of p.meta.landingAreas) {
      const near = [0, 1, 2].map((t) => p.ore.filter((o) => o.tier === t && Math.hypot(o.x - a.x, o.z - a.z) <= 150).length);
      expect(s.nearby[a.id]).toEqual(near);
    }
  });
});
