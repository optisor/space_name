import { describe, expect, it } from 'vitest';
import { ICE_CRUST, SALT, SAND } from '../../src/geology/materials';
import { blades, cracks, dunes, pits } from '../../src/landforms/surface';
import { local } from '../../src/landforms/shape';
import { checkContract, ctxFor } from './helpers';

describe('dunes', () => {
  it('need wind and pile sand in asymmetric crests', () => {
    const [l] = checkContract(dunes, () => ctxFor('storm', 6));
    let up = 0, down = 0, prev = dunes.height(l, l.x, l.z, 0);
    for (let s = 1; s < 200; s++) {
      const h = dunes.height(l, l.x + Math.cos(l.angle) * s, l.z + Math.sin(l.angle) * s, 0);
      if (h > prev) up++;
      else if (h < prev) down++;
      prev = h;
    }
    expect(up).toBeGreaterThan(down);
    const sandy = [...Array(100)].some((_, i) => dunes.fill!(l, l.x + i * 3, l.z) === SAND);
    expect(sandy).toBe(true);
    expect(dunes.place(ctxFor('moon', 6))).toEqual([]);
  });
});

describe('blade fields', () => {
  it('are ice on the ice moon, at least 8 m apart', () => {
    const [l] = checkContract(blades, () => ctxFor('ice', 6));
    expect(l.data[0]).toBe(ICE_CRUST);
    expect(l.data[1]).toBeGreaterThanOrEqual(8);
    let crests = 0;
    for (let v = 0; v < 100; v++) {
      const x = l.x - Math.sin(l.angle) * v, z = l.z + Math.cos(l.angle) * v;
      expect(Math.abs(local(l, x, z)[1] - v)).toBeLessThan(1e-6);
      if (blades.height(l, x, z, 0) > l.size * 0.5) crests++;
    }
    expect(crests).toBeGreaterThan(3);
  });

  it('are salt on a salty storm world, and absent without salt', () => {
    const salty = ctxFor('storm', 6);
    salty.anchors.salt = [{ x: 1000, z: 1000, depth: 10, material: SALT }];
    expect(blades.place(salty)[0].data[0]).toBe(SALT);
    const dry = ctxFor('storm', 6);
    dry.anchors.salt = [];
    dry.geology.stack = dry.geology.stack.filter((s) => s.material !== SALT);
    expect(blades.place(dry)).toEqual([]);
  });
});

describe('cracked plates', () => {
  it('cut narrow cracks between broad plates and keep pads away', () => {
    const [l] = checkContract(cracks, () => ctxFor('ice', 6));
    let cracked = 0;
    for (let i = 0; i < 200; i++) if (cracks.height(l, l.x + i * 1.5 - 150, l.z, 0) < -l.size * 0.5) cracked++;
    expect(cracked).toBeGreaterThan(0);
    expect(cracked).toBeLessThan(60);
    expect(cracks.noPads!(l, l.x, l.z)).toBe(true);
  });
});

describe('pitted plains', () => {
  it('need frozen ground and scatter pits', () => {
    const [l] = checkContract(pits, () => ctxFor('ice', 6));
    let pitted = 0;
    for (let i = 0; i < 400; i++) if (pits.height(l, l.x + (i % 20) * 15 - 150, l.z + Math.floor(i / 20) * 15 - 150, 0) < -1) pitted++;
    expect(pitted).toBeGreaterThan(10);
    expect(pits.place(ctxFor('storm', 6))).toEqual([]);
  });
});
