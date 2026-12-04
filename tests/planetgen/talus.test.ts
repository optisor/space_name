import { describe, expect, it } from 'vitest';
import { fillColumn, newCellInfo, newColumn } from '../../src/geology/column';
import { TALUS, material } from '../../src/geology/materials';
import { generateParts } from '../../src/planetgen/generate';
import { HeightField } from '../../src/planetgen/heightField';
import { TALUS_DEFAULTS, addTalus, trimTalus } from '../../src/planetgen/talus';

/** The repose noise off, so aprons keep exactly the repose angle. */
const FLAT: typeof TALUS_DEFAULTS = { ...TALUS_DEFAULTS, reposeNoise: 0 };

const deg = (rise: number, run: number) => (Math.atan(rise / run) * 180) / Math.PI;

/** A 400 m square with a vertical cliff `height` tall where x reaches 200 m (or x + z reaches 400 m when diagonal). */
function cliff(height: number, diagonal = false): HeightField {
  const f = new HeightField(400, 2);
  for (let k = 0; k < f.n; k++) for (let i = 0; i < f.n; i++) f.setHeight(i, k, (diagonal ? i + k < 200 : i < 100) ? height : 0);
  return f;
}

describe('talus', () => {
  it('lays an apron at 35 degrees below a tall cliff, reaching 40% of the way up', () => {
    const f = cliff(60), dep = addTalus(f, FLAT), k = 100, n = f.n;
    // The source is the face cell at i = 99; the apron starts one cell out.
    expect(f.get(100, k)).toBeCloseTo(0.4 * 60 - 2 * Math.tan((35 * Math.PI) / 180), 1);
    expect(deg(f.get(102, k) - f.get(112, k), 20)).toBeCloseTo(35, 0);
    expect(dep[k * n + 110]).toBeGreaterThan(0);
    expect(dep[k * n + 120]).toBe(0);
    for (let i = 0; i < 100; i++) expect(dep[k * n + i]).toBe(0);
  });

  it('varies the apron slope along a long cliff when the repose noise is on', () => {
    const f = new HeightField(2000, 2);
    for (let k = 0; k < f.n; k++) for (let i = 0; i < f.n; i++) f.setHeight(i, k, i < 100 ? 60 : 0);
    addTalus(f);
    let lo = Infinity, hi = -Infinity;
    for (let k = 20; k < f.n - 20; k++) {
      const s = deg(f.get(102, k) - f.get(112, k), 20);
      lo = Math.min(lo, s);
      hi = Math.max(hi, s);
    }
    expect(hi - lo).toBeGreaterThan(2);
    expect(lo).toBeGreaterThan(30);
    expect(hi).toBeLessThan(40);
  });

  it('keeps the angle on a diagonal cliff', () => {
    const f = cliff(60, true);
    addTalus(f, FLAT);
    const slope = deg(f.get(104, 104) - f.get(110, 110), 6 * 2 * Math.SQRT2);
    expect(Math.abs(slope - 35)).toBeLessThan(1.5);
  });

  it('leaves low steps and gentle slopes alone', () => {
    expect(addTalus(cliff(5), FLAT).every((v) => v === 0)).toBe(true);
    const ramp = new HeightField(400, 2);
    for (let k = 0; k < ramp.n; k++) for (let i = 0; i < ramp.n; i++) ramp.setHeight(i, k, i * 2 * Math.tan((30 * Math.PI) / 180));
    expect(addTalus(ramp, FLAT).every((v) => v === 0)).toBe(true);
  });

  it('returns exactly what it added, and the same every time', () => {
    const f = cliff(40), before = Int16Array.from(f.data), dep = addTalus(f, FLAT);
    for (let j = 0; j < dep.length; j++) expect(dep[j]).toBeCloseTo((f.data[j] - before[j]) / 50, 4);
    expect(addTalus(cliff(40), FLAT)).toEqual(dep);
  });

  it('thins where a pad lowered the ground', () => {
    const t = Float32Array.from([3, 3, 0]);
    trimTalus(t, Int16Array.from([500, 500, 500]), Int16Array.from([400, 600, 400]));
    expect(Array.from(t)).toEqual([1, 3, 0]);
  });

  it('puts talus at the top of the columns under a real storm world apron', () => {
    const p = generateParts(1002, 'storm', { grid: { size: 2048, spacing: 2 }, depth: 40 });
    const t = p.talus!, n = p.heights.n, g = p.geology;
    expect(t).not.toBeNull();
    let best = { ci: 0, ck: 0, t: 0 };
    for (let ck = 0; ck < g.grid.nz; ck++)
      for (let ci = 0; ci < g.grid.nx; ci++) {
        const v = t[(2 * ck + 1) * n + 2 * ci + 1];
        if (v > best.t) best = { ci, ck, t: v };
      }
    expect(best.t).toBeGreaterThan(6);
    const out = new Uint8Array(g.grid.ny * 3);
    fillColumn(g, p.heights, best.ci, best.ck, newColumn(g), newCellInfo(), out, t);
    let j = 0;
    while (!material(out[j * 3]).solid) j++;
    expect(out[j * 3]).toBe(TALUS);
  }, 60_000);

  it('is absent on the asteroid', () => {
    expect(generateParts(4, 'asteroid', { grid: { size: 512, spacing: 8 }, depth: 20 }).talus).toBeNull();
  });
});
