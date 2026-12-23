import { describe, expect, it } from 'vitest';
import { dotAt } from '../../src/game/flightHud';
import { placeAt, steepest } from '../../src/game/descentMap';
import { MAP_PX } from '../../src/game/zoneMap';
import { HeightField } from '../../src/planetgen/heightField';
import { Lander } from '../../src/game/lander';
import { Base } from '../../src/game/base';
import { TUNING as T } from '../../src/data/tuning';
import { buildFarLand, farHeight } from '../../src/render/farLand';
import type { SurfaceSampler } from '../../src/render/surfaceSampler';

const hills = (): HeightField => {
  const h = new HeightField(400, 10);
  for (let k = 0; k < h.n; k++) for (let i = 0; i < h.n; i++) h.setHeight(i, k, 20 + 15 * Math.sin(i / 4) * Math.cos(k / 5));
  return h;
};

describe('the flight screens', () => {
  it('keep the dot inside its dial, in its own direction', () => {
    expect(dotAt(0, 0, 5)).toEqual({ x: 0, y: 0 });
    const p = dotAt(30, 40, 5);
    expect(Math.hypot(p.x, p.y)).toBeCloseTo(44, 6);
    expect(p.x / p.y).toBeCloseTo(0.75, 6);
  });
  it('turn a click into a place inside the surveyed land', () => {
    expect(placeAt(MAP_PX / 2, MAP_PX / 4, 4000)).toEqual({ x: 2000, z: 1000 });
    expect(placeAt(-5, MAP_PX + 9, 4000)).toEqual({ x: 40, z: 3960 });
  });
  it('tell the steepest ground close by', () => {
    const h = new HeightField(100, 2);
    for (let k = 0; k < h.n; k++) for (let i = 0; i < h.n; i++) h.setHeight(i, k, i > 25 ? (i - 25) * 2 : 0);
    expect(steepest({ heights: h }, 20, 50)).toBe(0);
    expect(steepest({ heights: h }, 47, 50)).toBeGreaterThan(20);
  });
});

describe('a lander set down turned', () => {
  it('has its hatch and port where it faces, and is nobody\'s while away', () => {
    const l = new Lander({ x: 0, y: 0, z: 0 }), out = l.spawnPoint(), port = { ...l.port() };
    l.moveTo(100, 5, 50, Math.PI / 2);
    // A quarter turn left takes the back, +z, to +x and the left side, +x, to −z.
    const o2 = l.spawnPoint();
    expect(o2.x - 100).toBeCloseTo(out.z, 6);
    expect(o2.z - 50).toBeCloseTo(-out.x, 6);
    expect(l.port().x - 100).toBeCloseTo(port.z, 6);
    expect(l.port().z - 50).toBeCloseTo(-port.x, 6);
  });
  it('leaves its base in range of its mark', () => {
    const b = new Base();
    expect(b.inRange(T.base.range - 1, 0, { x: 0, z: 0 })).toBe(true);
    expect(b.inRange(0, 0, { x: 1000, z: 0 })).toBe(false);
    b.marks = [{ x: 10, z: 0 }];
    expect(b.inRange(0, 0, { x: 1000, z: 0 })).toBe(true);
  });
});

describe('the land past the edge', () => {
  const h = hills();
  it('runs on from the edge as you would walk on it, then mirrors the surveyed land', () => {
    expect(farHeight(h, 0, 200)).toBe(h.height(0, 200));
    expect(farHeight(h, -60, 200)).toBe(h.height(-60, 200));
    const big = new HeightField(4000, 50);
    for (let k = 0; k < big.n; k++) for (let i = 0; i < big.n; i++) big.setHeight(i, k, (i * 7 + k * 3) % 40);
    expect(farHeight(big, -1000, 1500)).toBe(big.height(1000, 1500));
    expect(farHeight(big, 5200, 4900)).toBe(big.height(2800, 3100));
  });
  it('is one sheet with a hole where the real land is, and wears its materials', () => {
    const sampler = { sample: (x: number, _y: number, _z: number, o: { material: number; under: number }) => Object.assign(o, { material: x < 200 ? 1 : 3, under: 3 }) } as unknown as SurfaceSampler;
    const d = buildFarLand(h, sampler, 'moon');
    expect([...d.slots].sort()).toEqual([1, 3]);
    let inside = 0;
    for (let t = 0; t < d.index.length; t += 3) {
      const x = (d.positions[d.index[t] * 3] + d.positions[d.index[t + 1] * 3] + d.positions[d.index[t + 2] * 3]) / 3, z = (d.positions[d.index[t] * 3 + 2] + d.positions[d.index[t + 1] * 3 + 2] + d.positions[d.index[t + 2] * 3 + 2]) / 3;
      if (x > 0 && x < 400 && z > 0 && z < 400) inside++;
    }
    expect(inside).toBe(0);
    expect(d.index.length).toBe(8 * 8 * 8 * 6);
    for (let v = 0; v < d.normals.length; v += 3) expect(d.normals[v + 1]).toBeGreaterThan(0);
    for (let v = 0; v < d.weights0.length; v += 4) expect(d.weights0[v] + d.weights0[v + 1]).toBe(1);
  });
});
