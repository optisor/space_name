import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { KIND } from '../../src/decor/kinds';
import { lootText, wreckLoot, wreckPiece, wreckSites } from '../../src/decor/wrecks';
import { H, KIND_AT, LIFT, STRIDE, Y } from '../../src/decor/shape';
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
    expect(a[LIFT]).toBe(0);
  });

  it('stands a wreck on a slope from the lowest ground under its box, its top where it was', () => {
    const t = Math.tan((35 * Math.PI) / 180), g = (x: number) => -t * x, a = new Float32Array(STRIDE), s = wreckSites(w)[0];
    wreckPiece({ ...w, height: g }, s, a, 0);
    expect(a[Y]).toBeCloseTo(g(s.x), 3);
    expect(a[Y] + a[LIFT] + a[H]).toBeCloseTo(g(s.x) + 1.1, 3);
    const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
    for (const [lx, lz] of [[-1.2, -0.7], [1.2, -0.7], [-1.2, 0.7], [1.2, 0.7]]) {
      expect(a[Y] + a[LIFT]).toBeLessThanOrEqual(g(s.x + lx * c + lz * sn) + 1e-3);
    }
  });
});

describe('a wreck\'s loot (surface decor design, 7)', () => {
  it('is the same for the same wreck, and always a pack and 2 to 6 charges', () => {
    for (let k = 0; k < 40; k++) {
      const l = wreckLoot(3, k);
      expect(wreckLoot(3, k)).toEqual(l);
      expect(l[0].id).toBe('pack');
      expect(l[0].charge).toBeGreaterThanOrEqual(0.2);
      expect(l[0].charge).toBeLessThanOrEqual(0.8);
      expect(l[1].id).toBe('charge');
      expect(l[1].count).toBeGreaterThanOrEqual(2);
      expect(l[1].count).toBeLessThanOrEqual(6);
    }
  });

  it('now and then holds a better laser or helmet', () => {
    const all = Array.from({ length: 400 }, (_, k) => wreckLoot(3, k)).flat().map((l) => l.id);
    const share = (ids: string[]) => all.filter((id) => ids.includes(id)).length / 400;
    expect(share(['laser2', 'laser3'])).toBeGreaterThan(0.22);
    expect(share(['laser2', 'laser3'])).toBeLessThan(0.38);
    expect(share(['helmet2', 'helmet3'])).toBeGreaterThan(0.18);
    expect(share(['helmet2', 'helmet3'])).toBeLessThan(0.32);
  });

  it('is listed plainly', () => {
    expect(lootText([{ id: 'pack', count: 1, charge: 0.5 }, { id: 'charge', count: 4 }, { id: 'laser2', count: 1 }]))
      .toBe('battery pack, 4 charges, Laser 2');
  });
});
