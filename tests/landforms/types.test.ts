import { describe, expect, it } from 'vitest';
import { PLANET_TYPES, PLANET_TYPE_IDS } from '../../src/data/planetTypes';
import { ORDER } from '../../src/landforms';
import { generateParts, generatePlanet } from '../../src/planetgen/generate';
import { encodePlanet } from '../../src/blob/codec';

/** Full width, half the sample density: the relief is the same, and it runs twice as fast. */
const grid = { size: 4000, spacing: 4 };
const ids = (p: ReturnType<typeof generateParts>) => new Set(p.geology.landforms.map((l) => l.id));

describe('landforms per planet type', () => {
  it('only name real landforms, with weights from 0 to 1', () => {
    for (const id of PLANET_TYPE_IDS) {
      const t = PLANET_TYPES[id];
      for (const [k, w] of Object.entries(t.landforms)) {
        expect(ORDER).toContain(k);
        expect(w).toBeGreaterThan(0);
        expect(w).toBeLessThanOrEqual(1);
      }
      expect(t.relief === null).toBe(id === 'asteroid');
    }
  });

  for (const id of ['moon', 'storm', 'giant', 'ice'] as const) {
    it(`${id}: final relief lands in the type's range`, () => {
      const [lo, hi] = PLANET_TYPES[id].relief!;
      for (let k = 1; k <= 10; k++) {
        const seed = 7919 * k;
        const p = generateParts(seed, id, { grid: { size: 4000, spacing: 8 }, depth: 40 });
        const { min, max } = p.heights.minMax();
        expect(max - min, `seed ${seed}`).toBeGreaterThanOrEqual(lo - 2);
        expect(max - min, `seed ${seed}`).toBeLessThanOrEqual(hi + 0.5);
      }
    }, 120_000);
  }

  it('keeps storm 15838 at its relief floor on the production grid, where talus used to push it under', () => {
    const p = generateParts(15838, 'storm', { grid: { size: 4000, spacing: 2 }, depth: 40 });
    const { min, max } = p.heights.minMax();
    expect(max - min).toBeGreaterThanOrEqual(PLANET_TYPES.storm.relief![0]);
  }, 120_000);

  it('gives each type its signature landforms', () => {
    expect(ids(generateParts(1, 'moon', { grid, depth: 40 }))).toContain('crater');
    expect(ids(generateParts(1, 'storm', { grid, depth: 40 }))).toContain('canyon');
    expect(ids(generateParts(1, 'giant', { grid, depth: 40 }))).toContain('volcano');
    const ice = ids(generateParts(1, 'ice', { grid, depth: 40 }));
    expect(ice.has('doubleRidge') || ice.has('pits') || ice.has('cracks')).toBe(true);
  }, 120_000);

  for (const id of ['giant', 'ice'] as const) {
    it(`${id}: generates the same bytes every time`, async () => {
      const opts = { grid: { size: 1024, spacing: 8 }, depth: 40, generatedAt: '2026-12-04T12:00:00.000Z' };
      const a = await encodePlanet(generatePlanet(9, id, opts)), b = await encodePlanet(generatePlanet(9, id, opts));
      expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
    }, 120_000);
  }
});
