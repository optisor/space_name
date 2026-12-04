import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { ICE_CRUST, SALT, SAND } from '../../src/geology/materials';
import { blades, cracks, dunes, pits } from '../../src/landforms/surface';
import { local } from '../../src/landforms/shape';
import { checkContract, ctxFor } from './helpers';

describe('dunes', () => {
  it('need wind, face the type\'s wind and pile sand in asymmetric crests', () => {
    const [l] = checkContract(dunes, () => ctxFor('storm', 6));
    const [wx, wz] = PLANET_TYPES.storm.windDir;
    expect(l.angle).toBeCloseTo(Math.atan2(wz, wx), 2);
    expect(dunes.unscaled).toBe(true);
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

  it('stand their slip faces at 32 degrees and keep the windward side gentle', () => {
    const [l] = dunes.place(ctxFor('storm', 6));
    const h = (x: number, z: number) => dunes.height(l, x, z, 0);
    const c = Math.cos(l.angle), s = Math.sin(l.angle);
    const lee: number[] = [], stoss: number[] = [];
    for (let v = -0.4 * l.radius; v <= 0.4 * l.radius; v += 37)
      for (let u = -0.5 * l.radius; u <= 0.5 * l.radius; u += 0.5) {
        const x = l.x + c * u - s * v, z = l.z + s * u + c * v;
        const gx = (h(x + 0.25, z) - h(x - 0.25, z)) / 0.5, gz = (h(x, z + 0.25) - h(x, z - 0.25)) / 0.5;
        const slope = (Math.atan(Math.hypot(gx, gz)) * 180) / Math.PI;
        const downwind = gx * c + gz * s;
        if (downwind < 0 && slope > 20) lee.push(slope);
        else if (downwind > 0) stoss.push(slope);
      }
    lee.sort((a, b) => a - b);
    expect(lee.length).toBeGreaterThan(50);
    const median = lee[Math.floor(lee.length / 2)];
    expect(median).toBeGreaterThan(30);
    expect(median).toBeLessThan(34);
    expect(lee[Math.floor(lee.length * 0.95)]).toBeLessThan(37);
    expect(Math.max(...stoss)).toBeLessThan(16);
  });
});

describe('dune crests', () => {
  it('wander and break up instead of running as parallel lines', () => {
    const [l] = dunes.place(ctxFor('storm', 6));
    const h = (x: number, z: number) => dunes.height(l, x, z, 0);
    const c = Math.cos(l.angle), s = Math.sin(l.angle), lam = l.data[0];
    const at = (u: number, v: number) => h(l.x + c * u - s * v, l.z + s * u + c * v);
    // Crest height along v: best height within one wavelength at each station.
    const crestAt = (v: number, u0: number) => {
      let best = 0, bu = u0;
      for (let u = u0 - lam / 2; u <= u0 + lam / 2; u += lam / 60) { const y = at(u, v); if (y > best) { best = y; bu = u; } }
      return [best, bu];
    };
    const hs: number[] = [];
    for (let v = -300; v <= 300; v += 10) hs.push(crestAt(v, 0)[0]);
    expect(Math.max(...hs) / Math.max(Math.min(...hs), 1e-6)).toBeGreaterThan(2);
    // Crest position across the wind drifts over 1 km (fixed window per station, so track the crest).
    let u0 = 0, lo = 0, hi = 0, prevU = crestAt(-500, 0)[1];
    for (let v = -500; v <= 500; v += 10) {
      const [, bu] = crestAt(v, prevU);
      prevU = bu; u0 = bu; lo = Math.min(lo || u0, u0); hi = Math.max(hi || u0, u0);
    }
    expect(hi - lo).toBeGreaterThan(0.3 * lam);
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
