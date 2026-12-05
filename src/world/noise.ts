import { hash3 } from '../core/random';

const smooth = (t: number) => t * t * (3 - 2 * t);

/** 2D value noise in [0, 1]. */
export function valueNoise2(x: number, y: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = smooth(x - xi), yf = smooth(y - yi);
  const a = hash3(xi, yi, seed), b = hash3(xi + 1, yi, seed);
  const c = hash3(xi, yi + 1, seed), d = hash3(xi + 1, yi + 1, seed);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}

/** Fractal value noise in [0, 1]: each octave doubles frequency and halves amplitude. */
export function fbm2(x: number, y: number, seed: number, octaves = 4): number {
  let sum = 0, amp = 0.5, norm = 0, freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2(x * freq, y * freq, seed + i) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

/** 3D value noise in [0, 1]. The z lattice coordinate is folded into the hash seed. */
export function valueNoise3(x: number, y: number, z: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = smooth(x - xi), yf = smooth(y - yi), zf = smooth(z - zi);
  const layer = (zl: number) => {
    const s = (seed + Math.imul(zl, 1013904223)) | 0;
    const a = hash3(xi, yi, s), b = hash3(xi + 1, yi, s), c = hash3(xi, yi + 1, s), d = hash3(xi + 1, yi + 1, s);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
  const lo = layer(zi), hi = layer(zi + 1);
  return lo + (hi - lo) * zf;
}

/** The value-noise plane at lattice height yi, already blended across x and z: valueNoise3 is linear between two of these. */
function noisePlane(x: number, z: number, yi: number, seed: number): number {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = smooth(x - xi), zf = smooth(z - zi);
  const s0 = (seed + Math.imul(zi, 1013904223)) | 0, s1 = (seed + Math.imul(zi + 1, 1013904223)) | 0;
  const lo = hash3(xi, yi, s0), hi = hash3(xi, yi, s1);
  const a = lo + (hash3(xi + 1, yi, s0) - lo) * xf, b = hi + (hash3(xi + 1, yi, s1) - hi) * xf;
  return a + (b - a) * zf;
}

/** Marks a column cache (three numbers at `o`) as empty: call once per column, before columnNoise3. */
export function resetColumnNoise3(cache: Float64Array, o: number): void {
  cache[o] = NaN;
}

/**
 * valueNoise3(x, y, z, seed) for the cells of one column: x and z stay fixed while y steps, so the two lattice
 * planes the cell lies between are kept in `cache[o..o + 2]` and a cell costs one blend instead of eight hashes.
 * Gives the same value as valueNoise3 up to rounding.
 */
export function columnNoise3(cache: Float64Array, o: number, x: number, y: number, z: number, seed: number): number {
  const yi = Math.floor(y), yk = cache[o];
  if (yk !== yi) {
    if (yk === yi + 1) {
      cache[o + 2] = cache[o + 1];
      cache[o + 1] = noisePlane(x, z, yi, seed);
    } else if (yk === yi - 1) {
      cache[o + 1] = cache[o + 2];
      cache[o + 2] = noisePlane(x, z, yi + 1, seed);
    } else {
      cache[o + 1] = noisePlane(x, z, yi, seed);
      cache[o + 2] = noisePlane(x, z, yi + 1, seed);
    }
    cache[o] = yi;
  }
  return cache[o + 1] + (cache[o + 2] - cache[o + 1]) * smooth(y - yi);
}

/** Fractal 3D value noise in [0, 1]. */
export function fbm3(x: number, y: number, z: number, seed: number, octaves = 3): number {
  let sum = 0, amp = 0.5, norm = 0, freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise3(x * freq, y * freq, z * freq, seed + i) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}
