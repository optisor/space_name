import type { HeightField } from '../planetgen/heightField';

export interface Raster {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

// Light from the north-west (−x, −z), 35° above the horizon-ish.
const L = (() => {
  const v = [-1, 1.4, -1];
  const len = Math.hypot(v[0], v[1], v[2]);
  return v.map((c) => c / len);
})();

function samples(field: HeightField, step: number) {
  const w = Math.floor((field.n - 1) / step) + 1;
  const at = (i: number, k: number) => field.get(Math.max(0, Math.min(field.n - 1, i)), Math.max(0, Math.min(field.n - 1, k)));
  return { w, at };
}

/** Hill-shaded colour map: palette by height, shaded by a north-west light. One pixel per `step` samples. */
export function shadeHeights(field: HeightField, colors: readonly number[], step = 1): Raster {
  const { w, at } = samples(field, step);
  const { min, max } = field.minMax();
  const span = Math.max(1e-6, max - min);
  const data = new Uint8ClampedArray(w * w * 4);
  const pal = colors.map((c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255]);
  const d = 2 * field.spacing * step;
  for (let pz = 0; pz < w; pz++) {
    for (let pxi = 0; pxi < w; pxi++) {
      const i = pxi * step, k = pz * step;
      const h = at(i, k);
      const dx = (at(i + step, k) - at(i - step, k)) / d;
      const dz = (at(i, k + step) - at(i, k - step)) / d;
      const nl = Math.hypot(dx, 1, dz);
      const lit = Math.max(0, (-dx * L[0] + L[1] - dz * L[2]) / nl);
      const shade = 0.3 + 0.75 * lit;
      const t = ((h - min) / span) * (pal.length - 1);
      const a = Math.min(pal.length - 2, Math.floor(t)), f = t - a;
      const o = (pz * w + pxi) * 4;
      for (let c = 0; c < 3; c++) data[o + c] = (pal[a][c] + (pal[a + 1][c] - pal[a][c]) * f) * shade;
      data[o + 3] = 255;
    }
  }
  return { width: w, height: w, data };
}

/** Translucent red where the ground is steeper than `maxDeg` (too steep to land). */
export function slopeMask(field: HeightField, maxDeg: number, step = 1): Raster {
  const { w, at } = samples(field, step);
  const limit = Math.tan((maxDeg * Math.PI) / 180);
  const d = 2 * field.spacing * step;
  const data = new Uint8ClampedArray(w * w * 4);
  for (let pz = 0; pz < w; pz++)
    for (let pxi = 0; pxi < w; pxi++) {
      const i = pxi * step, k = pz * step;
      const g = Math.hypot((at(i + step, k) - at(i - step, k)) / d, (at(i, k + step) - at(i, k - step)) / d);
      if (g <= limit) continue;
      const o = (pz * w + pxi) * 4;
      data[o] = 255;
      data[o + 1] = 70;
      data[o + 2] = 70;
      data[o + 3] = 140;
    }
  return { width: w, height: w, data };
}
