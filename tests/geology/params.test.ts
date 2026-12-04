import { describe, expect, it } from 'vitest';
import { PLANET_TYPES, PLANET_TYPE_IDS } from '../../src/data/planetTypes';
import { geologyParams } from '../../src/geology/params';

describe('geologyParams', () => {
  it('picks every value inside its type range, the same way every time', () => {
    for (const id of PLANET_TYPE_IDS) {
      const g = PLANET_TYPES[id].geology;
      for (let seed = 1; seed < 40; seed++) {
        const p = geologyParams(seed, PLANET_TYPES[id]);
        expect(p).toEqual(geologyParams(seed, PLANET_TYPES[id]));
        expect(p.composition).toBe(g.composition);
        expect(g.water).toContain(p.water);
        for (const k of ['age', 'tectonics', 'volcanism', 'impacts', 'heatGradient', 'surfaceTemp'] as const) {
          expect(p[k]).toBeGreaterThanOrEqual(g[k][0]);
          expect(p[k]).toBeLessThanOrEqual(g[k][1]);
        }
      }
    }
  });
  it('varies between seeds', () => {
    const a = geologyParams(1, PLANET_TYPES.giant), b = geologyParams(2, PLANET_TYPES.giant);
    expect(a.volcanism).not.toBe(b.volcanism);
  });
});
