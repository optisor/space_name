import { TUNING as T } from '../data/tuning';
import { fbm2 } from '../world/noise';
import { HEIGHT_STEPS_PER_METRE, type HeightField } from './heightField';

export interface TalusOptions {
  /** Slope of the apron, degrees. */
  repose: number;
  /** Ground steeper than this sheds scree, degrees. */
  cliff: number;
  /** Cliff cells lower than this above their toe shed none, metres. */
  minDrop: number;
  /** Share of a cliff's height the apron climbs, 0 to 1. */
  reach: number;
  /** A cliff's toe is the lowest ground within this many metres. */
  toeWindow: number;
  /** The repose varies by up to this many degrees either way with low-frequency noise. */
  reposeNoise: number;
  /** Seed of that noise. */
  seed: number;
}

export const TALUS_DEFAULTS: TalusOptions = {
  repose: T.detail.repose, cliff: T.detail.cliff, minDrop: T.detail.minDrop, reach: T.detail.talusReach, toeWindow: T.detail.toeWindow, reposeNoise: T.detail.reposeNoise, seed: 0,
};

/** Deposits thinner than this are left out, metres. */
const MIN_DEPOSIT = 0.05;

/** Steps (di, dk) for the forward sweep, all behind the current cell in row order; the backward sweep mirrors them. Knight moves keep cone distances within about 2% in every direction. */
const STEPS: readonly [number, number][] = [[-1, 0], [-1, -1], [0, -1], [1, -1], [-2, -1], [-1, -2], [1, -2], [2, -1]];

/** Minimum over a window of ±w samples along each row (alongRows) or each column, with a monotonic queue. */
function slidingMin(src: Float32Array, dst: Float32Array, n: number, w: number, alongRows: boolean): void {
  const q = new Int32Array(n);
  for (let line = 0; line < n; line++) {
    const base = alongRows ? line * n : line, stride = alongRows ? 1 : n;
    let head = 0, tail = 0, next = 0;
    for (let t = 0; t < n; t++) {
      for (const hi = Math.min(n - 1, t + w); next <= hi; next++) {
        const v = src[base + next * stride];
        while (tail > head && src[base + q[tail - 1] * stride] >= v) tail--;
        q[tail++] = next;
      }
      while (q[head] < t - w) head++;
      dst[base + t * stride] = src[base + q[head] * stride];
    }
  }
}

/**
 * Lays talus aprons below cliffs, raising `heights` in place, and returns the metres added at each sample.
 * A cliff cell is steeper than `cliff` and stands at least `minDrop` above its toe, the lowest ground within `toeWindow`.
 * It feeds an apron whose top rests against the face at toe + reach × (its height above the toe). The apron surface is
 * the highest of the cones falling away from those tops at the angle of repose; where it is above the ground, the ground
 * is raised to it.
 */
export function addTalus(heights: HeightField, o: TalusOptions = TALUS_DEFAULTS): Float32Array {
  const n = heights.n, sp = heights.spacing, N = n * n;
  const g = new Float32Array(N);
  for (let j = 0; j < N; j++) g[j] = heights.data[j] / HEIGHT_STEPS_PER_METRE;
  const w = Math.max(1, Math.round(o.toeWindow / sp));
  const rows = new Float32Array(N), toe = new Float32Array(N);
  slidingMin(g, rows, n, w, true);
  slidingMin(rows, toe, n, w, false);

  const steep = Math.tan((o.cliff * Math.PI) / 180), rad = Math.PI / 180;
  // Repose at each cell, 35 +- a little: nothing in nature rests at one perfect angle.
  const fall = new Float32Array(N);
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++)
      fall[k * n + i] = Math.tan((o.repose + o.reposeNoise * 2 * (fbm2((i * sp) / 80, (k * sp) / 80, o.seed + 1301, 2) - 0.5)) * rad);
  const top = new Float32Array(N).fill(-Infinity);
  for (let k = 1; k < n - 1; k++)
    for (let i = 1; i < n - 1; i++) {
      const j = k * n + i;
      const gx = (g[j + 1] - g[j - 1]) / (2 * sp), gz = (g[j + n] - g[j - n]) / (2 * sp);
      if (gx * gx + gz * gz < steep * steep) continue;
      const drop = g[j] - toe[j];
      if (drop >= o.minDrop) top[j] = toe[j] + o.reach * drop;
    }

  // The highest cone surface: two sweeps, each step losing the destination cell's repose slope per metre of its length.
  const len = STEPS.map(([di, dk]) => sp * Math.hypot(di, dk));
  const relax = (i: number, k: number, s: number) => {
    const j = k * n + i;
    let best = top[j];
    for (let m = 0; m < STEPS.length; m++) {
      const ii = i + s * STEPS[m][0], kk = k + s * STEPS[m][1];
      if (ii < 0 || kk < 0 || ii >= n || kk >= n) continue;
      const v = top[kk * n + ii] - fall[j] * len[m];
      if (v > best) best = v;
    }
    top[j] = best;
  };
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) relax(i, k, 1);
  for (let k = n - 1; k >= 0; k--) for (let i = n - 1; i >= 0; i--) relax(i, k, -1);

  const deposit = new Float32Array(N);
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++) {
      const j = k * n + i;
      if (top[j] <= g[j] + MIN_DEPOSIT) continue;
      heights.setHeight(i, k, top[j]);
      deposit[j] = heights.get(i, k) - g[j];
    }
  return deposit;
}

/** Thins talus where flattening the pads lowered the ground. `before` and `after` are the height data around flattenPads. */
export function trimTalus(talus: Float32Array, before: Int16Array, after: Int16Array): void {
  for (let j = 0; j < talus.length; j++) {
    if (talus[j] <= 0) continue;
    const d = (after[j] - before[j]) / HEIGHT_STEPS_PER_METRE;
    if (d < 0) talus[j] = Math.max(0, talus[j] + d);
  }
}
