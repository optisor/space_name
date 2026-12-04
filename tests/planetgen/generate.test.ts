import { describe, expect, it } from 'vitest';
import { PLANET_TYPE_IDS } from '../../src/data/planetTypes';
import { generatePlanet, planetId, typeForSeed } from '../../src/planetgen/generate';
import { tileCount } from '../../src/geology/volume';

const grid = { size: 1024, spacing: 8 };
const at = '2026-12-04T12:00:00.000Z';

describe('generatePlanet', () => {
  it('names the planet from its type and seed', () => {
    expect(planetId('storm', 48213)).toBe('storm-48213');
    const p = generatePlanet(48213, 'storm', { grid: { size: 400, spacing: 8 }, depth: 20, generatedAt: at });
    expect(p.meta.id).toBe('storm-48213');
    expect(p.meta.typeId).toBe('storm');
    expect(p.meta.generatedAt).toBe(at);
    expect(p.meta.generatorVersion).toBe(2);
  });

  it('picks a type from the seed when none is given', () => {
    const seen = new Set<string>();
    for (let s = 1; s < 60; s++) seen.add(typeForSeed(s));
    expect([...seen].sort()).toEqual([...PLANET_TYPE_IDS].sort());
    expect(generatePlanet(5, undefined, { grid: { size: 400, spacing: 8 }, depth: 8, generatedAt: at }).meta.typeId).toBe(typeForSeed(5));
  });

  it('is deterministic apart from the generation time', async () => {
    const a = generatePlanet(9, 'giant', { grid, depth: 40, generatedAt: at });
    const b = generatePlanet(9, 'giant', { grid, depth: 40, generatedAt: at });
    expect(b.meta).toEqual(a.meta);
    expect(b.heights.data).toEqual(a.heights.data);
    for (let t = 0; t < a.volume.source.count; t++) expect(await b.volume.source.raw(t)).toEqual(await a.volume.source.raw(t));
  });

  it('builds the volume under the whole surface', async () => {
    let calls = 0;
    const p = generatePlanet(21, 'moon', { grid, depth: 40, generatedAt: at, onProgress: () => calls++ });
    await p.volume.loadAll();
    const g = p.meta.geology.grid;
    expect(calls).toBe(tileCount(g));
    expect(p.volume.grid).toEqual(g);
    expect(g.nx * g.cell).toBeGreaterThanOrEqual(p.meta.size);
    expect(g.yTop).toBeGreaterThanOrEqual(p.meta.stats.maxHeight);
    expect(g.yBottom).toBeLessThanOrEqual(p.meta.stats.minHeight - 40);
    expect(p.meta.stats.minHeight).toBe(p.heights.minMax().min);
    const one = new Uint8Array(3);
    expect(p.volume.cell(10, 10, g.ny - 1, one)).toBe(true);
    expect(one[0]).not.toBe(0);
    expect(Object.keys(p.meta.stats.nearby).sort()).toEqual(p.meta.landingAreas.map((a) => a.id).sort());
  });
});
