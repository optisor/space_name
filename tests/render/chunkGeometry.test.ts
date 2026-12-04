import { describe, expect, it } from 'vitest';
import { HeightField } from '../../src/planetgen/heightField';
import { BASALT, REGOLITH, SAND, SALT, SANDSTONE, SHALE, LIMESTONE, SILTSTONE, GRANITE, BRECCIA } from '../../src/geology/materials';
import type { SurfaceSampler, SurfaceSample } from '../../src/render/surfaceSampler';
import { buildChunkData, MAX_SLOTS } from '../../src/render/chunkGeometry';

const hf = new HeightField(400, 2);
for (let k = 0; k < hf.n; k++) for (let i = 0; i < hf.n; i++) hf.data[k * hf.n + i] = Math.round((10 + Math.sin(i / 9) * 3) * 50);
const fake = (pick: (x: number, z: number) => number) =>
  ({ sample: (x: number, _y: number, z: number, out: SurfaceSample) => { out.material = pick(x, z); out.under = SANDSTONE; return out; }, clear() {} }) as unknown as SurfaceSampler;

describe('buildChunkData', () => {
  const sampler = fake((x) => (x < 100 ? REGOLITH : SAND));
  const d = buildChunkData(hf, sampler, 'storm', 0, 0, 1, 100);
  const per = 101, verts = per * per + 4 * (per - 1);
  it('has the grid plus a skirt ring', () => {
    expect(d.positions.length).toBe(verts * 3);
    expect(d.weights0.length).toBe(verts * 4);
    expect(d.weights1.length).toBe(verts * 4);
    expect(d.under.length).toBe(verts * 3);
    expect(d.surfaceCount).toBe((per - 1) * (per - 1) * 6);
  });
  it('gives every vertex exactly one slot', () => {
    for (let v = 0; v < verts; v++) {
      let sum = 0;
      for (let c = 0; c < 4; c++) sum += d.weights0[v * 4 + c] + d.weights1[v * 4 + c];
      expect(sum).toBe(1);
    }
    expect(d.slots.sort()).toEqual([REGOLITH, SAND].sort());
  });
  it('keeps edge vertices on the grid so chunks meet', () => {
    for (let a = 0; a < per; a++) {
      expect(d.positions[a * 3]).toBe(a * 2); // top edge x
      expect(d.positions[a * 3 + 2]).toBe(0);
      expect(d.positions[a * 3 + 1]).toBeCloseTo(hf.get(a, 0), 5);
    }
    const right = buildChunkData(hf, sampler, 'storm', 1, 0, 1, 100);
    for (let b = 0; b < per; b++) {
      const lv = b * per + (per - 1), rv = b * per;
      expect(right.positions[rv * 3]).toBeCloseTo(d.positions[lv * 3], 5);
      expect(right.positions[rv * 3 + 1]).toBeCloseTo(d.positions[lv * 3 + 1], 5);
    }
  });
  it('moves interior vertices off the grid, the same way every time', () => {
    const v = 50 * per + 50;
    expect(d.positions[v * 3]).not.toBe(100);
    expect(buildChunkData(hf, sampler, 'storm', 0, 0, 1, 100).positions).toEqual(d.positions);
  });
  it('keeps at most 8 slots and maps the rest to the nearest colour', () => {
    const many = [REGOLITH, SAND, BASALT, SALT, SANDSTONE, SHALE, LIMESTONE, SILTSTONE, GRANITE, BRECCIA];
    const m = buildChunkData(hf, fake((x, z) => many[Math.floor((x + z * 3) / 7) % many.length]), 'moon', 0, 0, 1, 100);
    expect(m.slots.length).toBe(MAX_SLOTS);
    for (let v = 0; v < m.positions.length / 3; v++) {
      let sum = 0;
      for (let c = 0; c < 4; c++) {
        for (const w of [m.weights0[v * 4 + c], m.weights1[v * 4 + c]]) {
          expect(w === 0 || w === 1).toBe(true);
          sum += w;
        }
      }
      expect(sum).toBe(1);
    }
  });
  it('keeps interior jitter within 0.2 of a cell in x and z', () => {
    for (let b = 1; b < per - 1; b++)
      for (let a = 1; a < per - 1; a++) {
        const v = b * per + a;
        expect(Math.abs(d.positions[v * 3] - a * 2)).toBeLessThanOrEqual(0.2 * 2 + 1e-9);
        expect(Math.abs(d.positions[v * 3 + 2] - b * 2)).toBeLessThanOrEqual(0.2 * 2 + 1e-9);
      }
  });
  it('never folds a surface triangle in plan view', () => {
    const area = (p: number[], q: number[], r: number[]) => (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]);
    for (let t = 0; t < d.surfaceCount; t += 3) {
      const ids = [d.index[t], d.index[t + 1], d.index[t + 2]];
      const grid = ids.map((v) => [(v % per) * 2, Math.floor(v / per) * 2]);
      const live = ids.map((v) => [d.positions[v * 3], d.positions[v * 3 + 2]]);
      const a0 = area(grid[0], grid[1], grid[2]);
      const a1 = area(live[0], live[1], live[2]);
      expect(a0).not.toBe(0);
      expect(Math.sign(a1)).toBe(Math.sign(a0));
    }
  });
});
