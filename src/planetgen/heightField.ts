import { TUNING as T } from '../data/tuning';

/** Height samples are stored as whole steps of 2 cm, so an Int16 holds about ±655 m. */
export const HEIGHT_STEPS_PER_METRE = 50;

const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * A square height grid, stored in steps of 2 cm. Samples sit `spacing` metres apart and cover x and z from 0 to `size`.
 * Past the edge the surface eases into a flat plain at the grid's lowest height.
 */
export class HeightField {
  readonly n: number;
  readonly data: Int16Array;
  private range: { min: number; max: number } | null = null;

  constructor(readonly size: number, readonly spacing: number, data?: Int16Array) {
    this.n = Math.round(size / spacing) + 1;
    if (data && data.length !== this.n * this.n) throw new Error(`Height grid needs ${this.n * this.n} samples, got ${data.length}`);
    this.data = data ?? new Int16Array(this.n * this.n);
  }

  /** Height in metres of sample (i, k). */
  get(i: number, k: number): number {
    return this.data[k * this.n + i] / HEIGHT_STEPS_PER_METRE;
  }

  setHeight(i: number, k: number, metres: number): void {
    this.data[k * this.n + i] = Math.max(-32768, Math.min(32767, Math.round(metres * HEIGHT_STEPS_PER_METRE)));
    this.range = null;
  }

  minMax(): { min: number; max: number } {
    if (!this.range) {
      let min = Infinity, max = -Infinity;
      for (let j = 0; j < this.data.length; j++) {
        const v = this.data[j];
        if (v < min) min = v;
        if (v > max) max = v;
      }
      this.range = { min: min / HEIGHT_STEPS_PER_METRE, max: max / HEIGHT_STEPS_PER_METRE };
    }
    return this.range;
  }

  /** Bilinear height inside the area; x and z are clamped to it. */
  private inside(x: number, z: number): number {
    const fx = Math.max(0, Math.min(this.n - 1, x / this.spacing));
    const fz = Math.max(0, Math.min(this.n - 1, z / this.spacing));
    const i = Math.min(this.n - 2, Math.floor(fx)), k = Math.min(this.n - 2, Math.floor(fz));
    const tx = fx - i, tz = fz - k;
    const a = this.get(i, k), b = this.get(i + 1, k), c = this.get(i, k + 1), d = this.get(i + 1, k + 1);
    return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
  }

  height(x: number, z: number): number {
    const cx = Math.max(0, Math.min(this.size, x)), cz = Math.max(0, Math.min(this.size, z));
    const edge = this.inside(cx, cz);
    const out = Math.hypot(x - cx, z - cz);
    if (out === 0) return edge;
    const t = smooth(Math.min(1, out / T.planet.plainEase));
    return edge + (this.minMax().min - edge) * t;
  }

  slopeDeg(x: number, z: number): number {
    const h = this.spacing;
    const dx = (this.height(x + h, z) - this.height(x - h, z)) / (2 * h);
    const dz = (this.height(x, z + h) - this.height(x, z - h)) / (2 * h);
    return (Math.atan(Math.hypot(dx, dz)) * 180) / Math.PI;
  }
}
