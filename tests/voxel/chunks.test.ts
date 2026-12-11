import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { HeightField } from '../../src/planetgen/heightField';
import { ChunkStreamer, boxDistance, holeMask, seamSkirt } from '../../src/voxel/chunks';
import { columnKey } from '../../src/voxel/digGrid';

const heights = new HeightField(1024, 4);
for (let k = 0; k < heights.n; k++)
  for (let i = 0; i < heights.n; i++) heights.setHeight(i, k, 40 + 30 * Math.exp(-((i * 4 - 512) ** 2 + (k * 4 - 512) ** 2) / 20000));
const st = new ChunkStreamer(heights, -200);

describe('chunk streaming', () => {
  it('measures distance to a chunk box', () => {
    expect(boxDistance({ x: 10, y: 10, z: 10 }, 0, 0, 0)).toBe(0);
    expect(boxDistance({ x: 40, y: 10, z: 10 }, 0, 0, 0)).toBe(8);
    expect(boxDistance({ x: -3, y: 36, z: 10 }, 0, 0, 0)).toBe(5);
  });

  it('knows which chunks of a column hold the surface', () => {
    expect(st.span(2, 2)).toEqual({ lo: 1, hi: 1, bottom: -7 });
    expect(st.span(16, 16)!.hi).toBe(2);
    expect(st.kind(2, 1, 2)).toBe('surface');
    expect(st.kind(2, 0, 2)).toBe('under');
    expect(st.kind(2, 3, 2)).toBe('air');
    expect(st.kind(2, -8, 2)).toBe('air');
    expect(st.span(-1, 0)).toBeNull();
    expect(st.span(32, 0)).toBeNull();
  });

  it('wants surface chunks within about 100 m, nearest first, and underground ones within 64 m', () => {
    const w = st.wanted({ x: 200, y: 50, z: 200 }, new Set());
    expect(w.length).toBeGreaterThan(20);
    for (let i = 1; i < w.length; i++) expect(w[i].dist).toBeGreaterThanOrEqual(w[i - 1].dist);
    for (const c of w) {
      expect(c.kind).not.toBe('air');
      expect(c.dist).toBeLessThanOrEqual(c.kind === 'surface' ? T.voxel.buildRadius : T.voxel.undergroundRadius);
    }
    expect(w[0].key).toBe('6,1,6');
    expect(w.some((c) => c.kind === 'under')).toBe(true);
  });

  it('keeps dug columns carvable from further away, and drops chunks past 130 m', () => {
    const eye = { x: 200, y: 50, z: 200 };
    const far = st.wanted(eye, new Set([columnKey(12, 6)]));
    expect(far.some((c) => c.cx === 12 && c.cz === 6 && c.kind === 'surface')).toBe(true);
    expect(st.keep(6, 1, 6, eye, new Set())).toBe(true);
    expect(st.keep(11, 1, 6, eye, new Set())).toBe(false);
    expect(st.keep(12, 1, 6, eye, new Set([columnKey(12, 6)]))).toBe(true);
  });
});

describe('seam with the height grid', () => {
  it('hangs a skirt only along edges between ready and waiting columns', () => {
    const sk = seamSkirt(heights, (cx, cz) => cx === 5 && cz === 5, [[5, 5]]);
    expect(sk.index.length).toBeGreaterThan(0);
    let low = Infinity;
    for (let v = 0; v < sk.positions.length / 3; v++) {
      const x = sk.positions[v * 3], y = sk.positions[v * 3 + 1], z = sk.positions[v * 3 + 2];
      expect(x === 160 || x === 192 || z === 160 || z === 192).toBe(true);
      const h = heights.height(x, z);
      expect(y === Math.fround(h) || y === Math.fround(h - T.voxel.seamSkirt)).toBe(true);
      low = Math.min(low, y - h);
    }
    expect(low).toBeCloseTo(-T.voxel.seamSkirt, 4);
    const both = seamSkirt(heights, (cx, cz) => (cx === 5 || cx === 6) && cz === 5, [[5, 5], [6, 5]]);
    for (let v = 0; v < both.positions.length / 3; v++)
      if (both.positions[v * 3] === 192) expect([160, 192]).toContain(both.positions[v * 3 + 2]);
  });

  it('masks the height grid under ready columns around the camera', () => {
    const m = holeMask((cx, cz) => cx === 3 && cz === 4, 2, 2, 4);
    expect(m.length).toBe(16);
    expect(m[2 * 4 + 1]).toBe(255);
    expect([...m].filter((v) => v).length).toBe(1);
  });
});
