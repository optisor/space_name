import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { KIND } from '../../src/decor/kinds';
import { BIG, scatterSquare, type DecorWorld } from '../../src/decor/scatter';
import { H, KIND_AT, STRIDE, X, Z, rockDome } from '../../src/decor/shape';
import { THEMES, axesOf, pieceSeed, rockAxesFor, shapeCode, sideOf, skew, themeAt, themeOf } from '../../src/decor/themes';
import { BASALT } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';

describe('themes (procedural decor design, 2)', () => {
  it('gives one of four themes per area: the same for near points, all four over a long walk', () => {
    let same = 0;
    const seen = new Set<number>();
    for (let i = 0; i < 400; i++) {
      const x = 37 + i * 9.7, z = 500 + ((i * 37) % 300), t = themeAt(5, x, z);
      expect(themeAt(5, x, z)).toBe(t);
      expect(t >= 0 && t < 4).toBe(true);
      seen.add(t);
      if (themeAt(5, x + 2, z + 2) === t) same++;
    }
    expect(seen.size).toBe(4);
    expect(same / 400).toBeGreaterThan(0.85);
  });

  it('keeps a piece\'s side and theme in its shape number', () => {
    const a = new Float32Array(STRIDE);
    a[10] = shapeCode(1, 3);
    expect([sideOf(a, 0), themeOf(a, 0)]).toEqual([1, 3]);
  });

  it('picks rock axes inside the theme\'s ranges, and reads them back from a piece\'s floats', () => {
    for (let t = 0; t < 4; t++) for (const u of [0, 0.3, 0.99]) {
      const ax = rockAxesFor(KIND.rock, t, u), th = THEMES[KIND.rock][t];
      expect(ax.y).toBeGreaterThanOrEqual(th.ay[0]);
      expect(ax.y).toBeLessThanOrEqual(th.ay[1]);
      expect(ax.z).toBeGreaterThanOrEqual(th.az[0]);
      expect(ax.z).toBeLessThanOrEqual(th.az[1]);
      const d = rockDome(2, 0.3, ax);
      const a = Float32Array.from([0, 5, 0, d.r, d.h, 0, 0, 0.5, 1, KIND.rock, shapeCode(0, t), 0, 2, 5 + d.cy]);
      const back = axesOf(a, 0);
      expect(back.y).toBeCloseTo(ax.y, 4);
      expect(back.z).toBeCloseTo(ax.z, 4);
    }
  });

  it('skews a draw toward tall with a slender theme and toward short with a squat one, within 0 to 1', () => {
    expect(skew(0.5, 0.6)).toBeGreaterThan(0.5);
    expect(skew(0.5, 1.6)).toBeLessThan(0.5);
    expect([skew(0, 0.6), skew(1, 1.6)]).toEqual([0, 1]);
  });

  it('gives every piece its own seed, the same every time', () => {
    expect(pieceSeed(7, 4096 * 3 + 5)).toBe(pieceSeed(7, 4096 * 3 + 5));
    expect(pieceSeed(7, 4096 * 3 + 5)).not.toBe(pieceSeed(7, 4096 * 3 + 6));
    expect(pieceSeed(7, 2 ** 31)).not.toBe(pieceSeed(8, 2 ** 31));
  });
});

describe('the scatter follows the themes (procedural decor design, 2)', () => {
  const basalt: DecorWorld = {
    seed: 3, typeId: 'giant', size: 4000, style: WORLD_LOOKS.giant.rocks, site: () => ({ material: BASALT, slope: 0, height: 0 }),
    height: () => 0, landforms: [], deposits: [], palette: [], pads: [],
  };

  it('raises the scatter version to 4 (mountain decor design, 6)', () => {
    expect(T.decor.gen).toBe(4);
  });

  it('stamps each piece with its area\'s theme', () => {
    const a = scatterSquare(basalt, 60, 60, BIG);
    expect(a.length).toBeGreaterThan(0);
    for (let o = 0; o < a.length; o += STRIDE) expect(themeOf(a, o)).toBe(themeAt(3, a[o + X], a[o + Z]));
  });

  it('makes basalt columns taller in the slender theme than in the squat one', () => {
    const sum = [0, 0, 0, 0], n = [0, 0, 0, 0];
    for (let i = 40; i < 70; i++) for (let k = 40; k < 70; k++) {
      const a = scatterSquare(basalt, i, k, BIG);
      for (let o = 0; o < a.length; o += STRIDE) {
        if (a[o + KIND_AT] !== KIND.basalt) continue;
        sum[themeOf(a, o)] += a[o + H];
        n[themeOf(a, o)]++;
      }
    }
    expect(n[0]).toBeGreaterThan(20);
    expect(n[2]).toBeGreaterThan(20);
    expect(sum[0] / n[0]).toBeGreaterThan(sum[2] / n[2] + 0.4);
  });
});
