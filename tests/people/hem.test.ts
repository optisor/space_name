import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { hem } from '../../src/people/shape';

const R = 1, ROWS = 8, AROUND = 24;
/** An open tube (a sleeve: axis y, radius 1, ends at ±2, its seam doubled), its top row of squares cut every other one: an end in steps. */
function sleeve(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(R, R, 4, AROUND, ROWS, true), all = g.index!.array, keep: number[] = [];
  for (let t = 0; t < all.length / 3; t++) {
    const square = t >> 1, row = square % ROWS, col = Math.floor(square / ROWS);
    if (row === 0 && col % 2 === 0) continue;
    keep.push(all[t * 3], all[t * 3 + 1], all[t * 3 + 2]);
  }
  g.setIndex(keep);
  return g;
}
const used = (g: THREE.BufferGeometry) => new Set(Array.from(g.index!.array));
const radius = (P: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number) => Math.hypot(P.getX(i), P.getZ(i));

describe('the open end of a coverall', () => {
  const g = sleeve(), before = g.attributes.position.clone(), on = used(g);
  hem(g);
  const P = g.attributes.position;
  /** The stepped end: vertices of its top two lines. */
  const end = [...on].filter((i) => before.getY(i) > 1.4);

  it('is smoothed along itself', () => {
    const spread = (ys: number[]) => {
      const m = ys.reduce((a, b) => a + b, 0) / ys.length;
      return Math.sqrt(ys.reduce((a, y) => a + (y - m) ** 2, 0) / ys.length);
    };
    expect(spread(end.map((i) => P.getY(i)))).toBeLessThan(spread(end.map((i) => before.getY(i))) * 0.3);
  });

  it('keeps its width, and stays outside the skin inside it', () => {
    const mean = end.reduce((a, i) => a + radius(P, i), 0) / end.length;
    expect(Math.abs(mean - R) / R).toBeLessThan(0.03);
    // The skin: a tube 5 % narrower.
    for (const i of end) expect(radius(P, i)).toBeGreaterThan(R * 0.95);
  });

  it('holds the rest still and keeps seams closed', () => {
    for (const i of on) if (before.getY(i) < 1.4 && before.getY(i) > -1.9) {
      expect(P.getX(i)).toBe(before.getX(i));
      expect(P.getY(i)).toBe(before.getY(i));
      expect(P.getZ(i)).toBe(before.getZ(i));
    }
    const at = new Map<string, number>();
    for (const i of on) {
      const k = [before.getX(i), before.getY(i), before.getZ(i)].map((v) => v.toFixed(4)).join(), j = at.get(k);
      if (j === undefined) at.set(k, i);
      else expect([P.getX(i), P.getY(i), P.getZ(i)]).toEqual([P.getX(j), P.getY(j), P.getZ(j)]);
    }
  });
});
