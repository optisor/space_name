import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { KIND } from '../../src/decor/kinds';
import { wreckPiece, wreckSites } from '../../src/decor/wrecks';
import { KIND_AT, STRIDE } from '../../src/decor/shape';
import type { DecorWorld } from '../../src/decor/scatter';
import { REGOLITH } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';

const pads = [{ x: 1000, z: 1000, radius: 6 }, { x: 3000, z: 2500, radius: 7 }];
const w: DecorWorld = {
  seed: 3, typeId: 'moon', size: 4000, style: WORLD_LOOKS.moon.rocks, site: () => ({ material: REGOLITH, slope: 0, height: 0 }),
  height: () => 2, landforms: [], deposits: [], palette: [], pads,
};

describe('old probe wrecks (surface decor design, 2 and 7)', () => {
  it('puts one 150 to 400 m from each landing area and two more on the planet, the same every time', () => {
    const s = wreckSites(w);
    expect(s).toHaveLength(pads.length + T.decor.wreck.extra);
    expect(wreckSites(w)).toEqual(s);
    pads.forEach((p, i) => {
      const d = Math.hypot(s[i].x - p.x, s[i].z - p.z);
      expect(d).toBeGreaterThanOrEqual(150);
      expect(d).toBeLessThanOrEqual(400);
    });
    for (const x of s) {
      expect(x.x).toBeGreaterThan(T.planet.edgeMargin - 1);
      expect(x.x).toBeLessThan(4000 - T.planet.edgeMargin + 1);
    }
  });

  it('makes a wreck a box piece on its ground', () => {
    const a = new Float32Array(STRIDE);
    wreckPiece(w, wreckSites(w)[0], a, 0);
    expect(a[KIND_AT]).toBe(KIND.wreck);
    expect(a[1]).toBe(2);
    expect(a[3]).toBeCloseTo(1.2, 6);
    expect(a[4]).toBeCloseTo(1.1, 6);
  });
});
