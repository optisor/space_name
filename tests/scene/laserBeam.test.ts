import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { beamEnd, beamPoints } from '../../src/scene/laserBeam';
import type { Vec3 } from '../../src/voxel/solidity';

const N = T.laserBeam.segments;

describe('beamPoints', () => {
  const start: Vec3 = { x: 1.2, y: 3.4, z: -2 };
  const end: Vec3 = { x: 4.5, y: 1.1, z: -6.3 };

  it('starts at the start and ends at the end', () => {
    const out = new Float32Array((N + 1) * 3);
    for (const t of [0, 0.37, 5.2]) {
      beamPoints(start, end, t, T.laserBeam, out);
      expect([out[0], out[1], out[2]]).toEqual([Math.fround(start.x), Math.fround(start.y), Math.fround(start.z)]);
      expect([out[N * 3], out[N * 3 + 1], out[N * 3 + 2]]).toEqual([Math.fround(end.x), Math.fround(end.y), Math.fround(end.z)]);
    }
  });

  it('moves the middle points over time, within the amplitude of the straight line', () => {
    const a = new Float32Array((N + 1) * 3), b = new Float32Array((N + 1) * 3);
    beamPoints(start, end, 0, T.laserBeam, a);
    beamPoints(start, end, 0.1, T.laserBeam, b);
    let moved = 0;
    for (let i = 1; i < N; i++) {
      const d = Math.hypot(a[i * 3] - b[i * 3], a[i * 3 + 1] - b[i * 3 + 1], a[i * 3 + 2] - b[i * 3 + 2]);
      if (d > 1e-4) moved++;
      // Off the straight line by no more than the ripple (both waves at full height).
      const s = i / N;
      const lx = start.x + (end.x - start.x) * s, ly = start.y + (end.y - start.y) * s, lz = start.z + (end.z - start.z) * s;
      const off = Math.hypot(a[i * 3] - lx, a[i * 3 + 1] - ly, a[i * 3 + 2] - lz);
      expect(off).toBeLessThanOrEqual(T.laserBeam.amplitude * Math.hypot(1, T.laserBeam.upShare) + 1e-5);
    }
    expect(moved).toBeGreaterThan(N / 2);
  });

  it('stays finite for a vertical beam and for a beam of no length', () => {
    const out = new Float32Array((N + 1) * 3);
    beamPoints({ x: 0, y: 5, z: 0 }, { x: 0, y: 1, z: 0 }, 1, T.laserBeam, out);
    expect(out.every(Number.isFinite)).toBe(true);
    beamPoints({ x: 2, y: 2, z: 2 }, { x: 2, y: 2, z: 2 }, 1, T.laserBeam, out);
    expect(out.every(Number.isFinite)).toBe(true);
  });
});

describe('beamEnd', () => {
  const block: Vec3 = { x: 10, y: -3, z: 7 };
  const centre = { x: 10.5, y: -2.5, z: 7.5 };
  const onSurface = (p: Vec3) => {
    const inside = (v: number, lo: number) => v >= lo - 1e-9 && v <= lo + 1 + 1e-9;
    const onFace = (v: number, lo: number) => Math.abs(v - lo) < 1e-9 || Math.abs(v - lo - 1) < 1e-9;
    return inside(p.x, block.x) && inside(p.y, block.y) && inside(p.z, block.z) && (onFace(p.x, block.x) || onFace(p.y, block.y) || onFace(p.z, block.z));
  };

  it('ends on the cube surface, on the line toward the centre, from many directions', () => {
    const starts: Vec3[] = [
      { x: 16, y: -2.5, z: 7.5 },  // straight along +x
      { x: 10.5, y: 4, z: 7.5 },   // straight down from above
      { x: 4, y: 1, z: 2 },        // across a corner
      { x: 13, y: -1.7, z: 12.2 },
      { x: 10.2, y: -9, z: 3 },
      { x: 8, y: -2.5, z: 7.9 },
    ];
    for (const s of starts) {
      const e = beamEnd(s, block, { x: 0, y: 0, z: 0 });
      expect(onSurface(e)).toBe(true);
      // On the segment from the start to the centre: the cross product with it is zero, and it lies between them.
      const dx = centre.x - s.x, dy = centre.y - s.y, dz = centre.z - s.z;
      const ex = e.x - s.x, ey = e.y - s.y, ez = e.z - s.z;
      expect(Math.hypot(dy * ez - dz * ey, dz * ex - dx * ez, dx * ey - dy * ex)).toBeLessThan(1e-9);
      const k = (ex * dx + ey * dy + ez * dz) / (dx * dx + dy * dy + dz * dz);
      expect(k).toBeGreaterThan(0);
      expect(k).toBeLessThan(1);
    }
  });

  it('meets the face square in front of the start', () => {
    const e = beamEnd({ x: 16, y: -2.5, z: 7.5 }, block, { x: 0, y: 0, z: 0 });
    expect(e.x).toBeCloseTo(11, 12);
    expect(e.y).toBeCloseTo(-2.5, 12);
    expect(e.z).toBeCloseTo(7.5, 12);
  });

  it('gives finite points for a start very close to, on or inside the cube', () => {
    const starts: Vec3[] = [
      { x: 11 + 1e-9, y: -2.5, z: 7.5 },
      { x: 11, y: -2.2, z: 7.1 },
      { x: 10.5, y: -2.5, z: 7.5 },     // the centre itself
      { x: 10.7, y: -2.9, z: 7.2 },     // inside
      { x: 11 + 1e-12, y: -2 + 1e-12, z: 8 + 1e-12 }, // just off a corner
    ];
    const out = new Float32Array((N + 1) * 3);
    for (const s of starts) {
      const e = beamEnd(s, block, { x: 0, y: 0, z: 0 });
      expect([e.x, e.y, e.z].every(Number.isFinite)).toBe(true);
      expect(Math.hypot(e.x - s.x, e.y - s.y, e.z - s.z)).toBeLessThan(1e-6);
      beamPoints(s, e, 0.5, T.laserBeam, out);
      expect(out.every(Number.isFinite)).toBe(true);
    }
  });
});
