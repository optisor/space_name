import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { hem } from '../../src/people/shape';

/** A 20 × 4 sheet, every vertex doubled (as a UV seam does), its top row of squares cut every other one: an edge in steps. */
function stepped(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(20, 4, 20, 4).toNonIndexed(), keep: number[] = [];
  for (let t = 0; t < g.attributes.position.count / 3; t++) {
    const square = t >> 1, row = Math.floor(square / 20), col = square % 20;
    if (row === 0 && col % 2 === 0) continue;
    keep.push(t * 3, t * 3 + 1, t * 3 + 2);
  }
  g.setIndex(keep);
  return g;
}
const used = (g: THREE.BufferGeometry) => new Set(Array.from(g.index!.array));

describe('the open edge of a coverall', () => {
  it('is smoothed along itself, the rest held still, seams closed', () => {
    const g = stepped(), before = g.attributes.position.clone(), on = used(g);
    // The stepped edge: vertices of the top two lines, away from the ends.
    const edge = (P: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => [...on].filter((i) => before.getY(i) >= 0.99 && Math.abs(before.getX(i)) < 8).map((i) => P.getY(i));
    const spread = (ys: number[]) => {
      const m = ys.reduce((a, b) => a + b, 0) / ys.length;
      return Math.sqrt(ys.reduce((a, y) => a + (y - m) ** 2, 0) / ys.length);
    };
    hem(g);
    const P = g.attributes.position;
    expect(spread(edge(P))).toBeLessThan(spread(edge(before)) * 0.3);
    for (const i of on) {
      // Inside, nothing moves.
      if (before.getY(i) < 0.5 && before.getY(i) > -1.5 && Math.abs(before.getX(i)) < 9) {
        expect(P.getX(i)).toBe(before.getX(i));
        expect(P.getY(i)).toBe(before.getY(i));
      }
    }
    // Vertices at one place before are at one place after.
    const at = new Map<string, number>();
    for (const i of on) {
      const k = `${before.getX(i)},${before.getY(i)}`, j = at.get(k);
      if (j === undefined) at.set(k, i);
      else expect([P.getX(i), P.getY(i), P.getZ(i)]).toEqual([P.getX(j), P.getY(j), P.getZ(j)]);
    }
  });
});
