import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { KIND } from '../../src/decor/kinds';
import {
  BOX_W, STRIDE, inPiece, pieceQuat, rayPiece, reachOf, rockAxes, rockDome, topOf, volumeOf,
} from '../../src/decor/shape';
import { rockGeometries } from '../../src/render/rocks';

/** One piece: x, y, z, r, h, lift, yaw, tilt, shade, kind, shape, group, size, cy. */
const piece = (kind: number, r: number, h: number, o: { x?: number; y?: number; z?: number; lift?: number; yaw?: number } = {}) => {
  const a = new Float32Array(STRIDE);
  a.set([o.x ?? 0, o.y ?? 0, o.z ?? 0, r, h, o.lift ?? 0, o.yaw ?? 0, 0.5, 1, kind, 0, 0, 2 * r, o.y ?? 0]);
  return a;
};

describe('a piece is solid in its shape (surface decor design, 4)', () => {
  it('a dome: in under its curve, out over it, a column below its foot', () => {
    const a = piece(KIND.rock, 1, 0.5);
    expect(inPiece(a, 0, 0, 0.49, 0)).toBe(true);
    expect(inPiece(a, 0, 0.9, 0.3, 0)).toBe(false);
    expect(inPiece(a, 0, 0.9, 0.1, 0)).toBe(true);
    expect(inPiece(a, 0, 0.99, -0.5, 0)).toBe(true);
    expect(inPiece(a, 0, 0, -1.01, 0)).toBe(false);
    expect(inPiece(a, 0, 1.01, 0, 0)).toBe(false);
  });

  it('a column has a flat top; a cone narrows to its tip', () => {
    const col = piece(KIND.basalt, 0.4, 3);
    expect(inPiece(col, 0, 0.39, 2.99, 0)).toBe(true);
    expect(inPiece(col, 0, 0, 3.01, 0)).toBe(false);
    const cone = piece(KIND.iceSpike, 0.5, 2);
    expect(inPiece(cone, 0, 0.2, 1, 0)).toBe(true);
    expect(inPiece(cone, 0, 0.3, 1, 0)).toBe(false);
  });

  it('a box is turned by its yaw', () => {
    const a = piece(KIND.wreck, 1.2, 1.1, { yaw: Math.PI / 2 });
    // Turned a quarter, its length lies along z.
    expect(inPiece(a, 0, 0, 0.5, 1.1)).toBe(true);
    expect(inPiece(a, 0, 1.1, 0.5, 0)).toBe(false);
    expect(reachOf(a, 0)).toBeCloseTo(1.2 * Math.hypot(1, BOX_W), 6);
  });

  it('a lifted piece (a pillar cap) has no root under it', () => {
    const cap = piece(KIND.pillarCap, 1.5, 0.8, { lift: 4 });
    expect(inPiece(cap, 0, 1.2, 3.5, 0)).toBe(false);
    expect(inPiece(cap, 0, 0, 4.2, 0)).toBe(true);
    expect(topOf(cap, 0)).toBeCloseTo(4.8, 6);
  });

  it('a ray finds where it enters, within reach', () => {
    const a = piece(KIND.rock, 1, 1, { x: 5 });
    expect(rayPiece(a, 0, 0, 0.5, 0, 1, 0, 0, 10)).toBeCloseTo(5 - Math.sqrt(0.75), 1);
    expect(rayPiece(a, 0, 0, 0.5, 0, 1, 0, 0, 3)).toBe(Infinity);
    expect(rayPiece(a, 0, 0, 2, 0, 1, 0, 0, 10)).toBe(Infinity);
  });

  it('knows each shape\'s volume', () => {
    expect(volumeOf(piece(KIND.rock, 1, 1), 0)).toBeCloseTo((2 / 3) * Math.PI, 6);
    expect(volumeOf(piece(KIND.basalt, 1, 1), 0)).toBeCloseTo(Math.PI, 6);
    expect(volumeOf(piece(KIND.iceSpike, 1, 3), 0)).toBeCloseTo(Math.PI, 6);
    expect(volumeOf(piece(KIND.wreck, 1.2, 1.1), 0)).toBeCloseTo(2.4 * 1.4 * 1.1, 5);
  });
});

describe('rock shapes', () => {
  it('draws each shape with the axes rockAxes gives', () => {
    const geos = rockGeometries(9, true);
    for (let n = 0; n < 4; n++) {
      const ax = rockAxes(9, n), box = new THREE.Box3().setFromBufferAttribute(geos[n].attributes.position as THREE.BufferAttribute);
      expect(box.max.y).toBeGreaterThan(ax.y * 0.9);
      expect(box.max.y).toBeLessThan(ax.y * 1.1);
      expect(box.max.z).toBeGreaterThan(ax.z * 0.9);
      expect(box.max.z).toBeLessThan(ax.z * 1.1);
    }
  });

  it('sets a rock\'s dome inside its drawn shape', () => {
    const d = rockDome(2, 0.3, { y: 0.5, z: 0.8 });
    expect(d.cy).toBeCloseTo(0.2, 6);
    expect(d.r).toBeCloseTo(1 * 0.9 * 0.9, 6);
    expect(d.h).toBeCloseTo((0.2 + 0.5) * 0.95, 6);
  });

  it('turns a piece as the renderer does (Euler XYZ of its tilt and yaw)', () => {
    const a = piece(KIND.rock, 1, 1, { yaw: 0.7 });
    a[7] = 0.9;
    const q = pieceQuat(a, 0, [0, 0, 0, 1]);
    const t = new THREE.Quaternion().setFromEuler(new THREE.Euler((0.9 - 0.5) * 0.5, 0.7, (0.9 - 0.5) * 0.4));
    expect(q[0]).toBeCloseTo(t.x, 6);
    expect(q[1]).toBeCloseTo(t.y, 6);
    expect(q[2]).toBeCloseTo(t.z, 6);
    expect(q[3]).toBeCloseTo(t.w, 6);
  });
});
