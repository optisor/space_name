import { TUNING as T } from '../data/tuning';

/** What the light grid asks of the world, in whole-metre cells (cell ix spans ix..ix+1). */
export interface LightWorld {
  /** Whether the cell is open: air, not ground or a placed block. Unloaded ground counts as closed. */
  open(ix: number, iy: number, iz: number): boolean;
  /** The original ground height of the column through (x, z), m. */
  ground(x: number, z: number): number;
}

interface LightTuning {
  dayFall: number;
  window: { x: number; y: number; z: number; below: number };
  recentre: { side: number; up: number };
}

/** Distance marks (a closed cell's texture level is its brightest open neighbour's, see region step 5): 0 is open sky; FAR is underground and unreached (cells beyond the way-in limit, 11 m, may stay FAR even when open); SHUT is underground and closed (tested). */
const FAR = 255, SHUT = 254;

/**
 * Light underground (mines design, 1): two bytes for every 1 m cell in a window around the player, daylight then lamp
 * light, 0 to 255. Every cell whose middle is at or above its column's ground has full daylight. Below the ground,
 * daylight spreads from there through open cells to the six face neighbours, losing `dayFall` a metre, so it reaches
 * 1 / dayFall metres along the way in. Lamp light stays 0 until stage 2.
 */
export class LightGrid {
  readonly sx: number;
  readonly sy: number;
  readonly sz: number;
  /** The window's lowest corner, whole metres. */
  ox = 0;
  oy = 0;
  oz = 0;
  /** Two bytes a cell (daylight, lamp light), x fastest, then y, then z: what the texture shows. */
  readonly data: Uint8Array;
  /** Rises whenever `data` changes. */
  version = 0;
  private readonly dist: Uint8Array;
  private readonly queue: Int32Array;
  private readonly extra: Int32Array;
  /** Ground top cell (the first cell at or above the ground) of each column of a region and its border. */
  private readonly tops: Int32Array;
  private readonly far: number;
  private readonly levels: Uint8Array;
  private readonly below: number;
  private readonly step: { side: number; up: number };

  constructor(private readonly world: LightWorld, cfg: LightTuning = T.light) {
    this.sx = cfg.window.x; this.sy = cfg.window.y; this.sz = cfg.window.z;
    this.below = cfg.window.below;
    this.step = cfg.recentre;
    const n = this.sx * this.sy * this.sz;
    this.dist = new Uint8Array(n);
    this.data = new Uint8Array(n * 2);
    this.queue = new Int32Array(n);
    this.extra = new Int32Array(2 * (this.sx * this.sy + this.sy * this.sz + this.sx * this.sz) + 8);
    this.tops = new Int32Array((this.sx + 2) * (this.sz + 2));
    this.far = Math.min(SHUT, Math.ceil(1 / cfg.dayFall - 1e-9));
    // d / (1 / dayFall), not d * dayFall: the product rounds an exact tie such as 42.5 the other way.
    this.levels = new Uint8Array(256);
    for (let d = 0; d < 256; d++) this.levels[d] = d >= this.far ? 0 : Math.round(255 * Math.max(0, 1 - d / (1 / cfg.dayFall)));
  }

  /** Centres the window on (x, y, z) and works out every cell. */
  reset(x: number, y: number, z: number): void {
    this.ox = Math.floor(x) - (this.sx >> 1);
    this.oy = Math.floor(y) - this.below;
    this.oz = Math.floor(z) - (this.sz >> 1);
    this.region(0, 0, 0, this.sx - 1, this.sy - 1, this.sz - 1, false);
  }

  /** Moves the window one step along one axis when (x, y, z) has gone past the step from its middle. Returns whether it moved. */
  follow(x: number, y: number, z: number): boolean {
    const dx = Math.floor(x) - (this.ox + (this.sx >> 1));
    const dy = Math.floor(y) - (this.oy + this.below);
    const dz = Math.floor(z) - (this.oz + (this.sz >> 1));
    const s = this.step.side, u = this.step.up;
    if (Math.abs(dx) > s) this.shift(0, Math.sign(dx) * s);
    else if (Math.abs(dz) > s) this.shift(2, Math.sign(dz) * s);
    else if (Math.abs(dy) > u) this.shift(1, Math.sign(dy) * u);
    else return false;
    return true;
  }

  /** Works out daylight again near a change in the cells x0..x1, y0..y1, z0..z1 (world cells, inclusive). */
  changed(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    const m = this.far;
    this.region(x0 - m - this.ox, y0 - m - this.oy, z0 - m - this.oz, x1 + m - this.ox, y1 + m - this.oy, z1 + m - this.oz, true);
  }

  /** Daylight at a point, 0..1; 1 outside the window. */
  day(x: number, y: number, z: number): number {
    const i = this.index(x, y, z);
    return i < 0 ? 1 : this.data[i * 2] / 255;
  }

  /** Lamp light at a point, 0..1; 0 outside the window. */
  lamp(x: number, y: number, z: number): number {
    const i = this.index(x, y, z);
    return i < 0 ? 0 : this.data[i * 2 + 1] / 255;
  }

  private index(x: number, y: number, z: number): number {
    const lx = Math.floor(x) - this.ox, ly = Math.floor(y) - this.oy, lz = Math.floor(z) - this.oz;
    if (lx < 0 || ly < 0 || lz < 0 || lx >= this.sx || ly >= this.sy || lz >= this.sz) return -1;
    return lx + this.sx * (ly + this.sy * lz);
  }

  /** Moves the origin d cells along an axis, keeping the cells still covered, then works out the newly covered ones. */
  private shift(axis: 0 | 1 | 2, d: number): void {
    const { sx, sy, sz } = this;
    const a = Math.abs(d), len = axis === 0 ? sx : axis === 1 ? sy : sz;
    if (a >= len) {
      if (axis === 0) this.ox += d; else if (axis === 1) this.oy += d; else this.oz += d;
      this.region(0, 0, 0, sx - 1, sy - 1, sz - 1, false);
      return;
    }
    const { dist, data } = this, sxy = sx * sy;
    if (axis === 2) { this.slide(dist, 0, sxy * sz, d * sxy); this.slide(data, 0, 2 * sxy * sz, 2 * d * sxy); }
    else if (axis === 1) for (let z = 0; z < sz; z++) { this.slide(dist, z * sxy, sxy, d * sx); this.slide(data, 2 * z * sxy, 2 * sxy, 2 * d * sx); }
    else for (let r = 0; r < sy * sz; r++) { this.slide(dist, r * sx, sx, d); this.slide(data, 2 * r * sx, 2 * sx, 2 * d); }
    if (axis === 0) this.ox += d; else if (axis === 1) this.oy += d; else this.oz += d;
    const m = this.far;
    // The newly covered cells and `far` cells back into the kept ones, whose ways in may now pass through them; and
    // `far` cells at the side left behind, whose ways in may have passed through cells no longer covered.
    const lo = d > 0 ? len - a - m : 0, hi = d > 0 ? len - 1 : a - 1 + m;
    const lo2 = d > 0 ? 0 : len - m, hi2 = d > 0 ? m - 1 : len - 1;
    this.shiftBand(axis, lo, hi);
    this.shiftBand(axis, lo2, hi2);
  }

  private shiftBand(axis: 0 | 1 | 2, p: number, q: number): void {
    const { sx, sy, sz } = this;
    if (axis === 0) this.region(p, 0, 0, q, sy - 1, sz - 1, true);
    else if (axis === 1) this.region(0, p, 0, sx - 1, q, sz - 1, true);
    else this.region(0, 0, p, sx - 1, sy - 1, q, true);
  }

  /** Ground top (local y) of the column at local (x, z) within the tops table of a region box. */
  private top(x: number, z: number, x0: number, z0: number, tw: number): number {
    return this.tops[(x - x0 + 1) + tw * (z - z0 + 1)];
  }

  /** Queues the lit cell at local (x, y, z), just outside the box, to join the spread at its own distance. */
  private addExtra(x: number, y: number, z: number, ne: number): number {
    const { sx, sy, sz } = this;
    if (x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz) return ne;
    const i = x + sx * (y + sy * z), d = this.dist[i];
    if (d > 0 && d < this.far - 1) this.extra[ne++] = i;
    return ne;
  }

  /** Within arr[start, start + len), moves values so new[i] = old[i + by]; the uncovered end is left as it was. */
  private slide(arr: Uint8Array, start: number, len: number, by: number): void {
    if (by > 0) arr.copyWithin(start, start + by, start + len);
    else arr.copyWithin(start - by, start, start + len + by);
  }

  /**
   * Works out daylight for the local box (inclusive, clipped to the window). With `keepOutside`, cells just outside
   * the box keep their distances and light into it.
   */
  private region(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, keepOutside: boolean): void {
    const { sx, sy, sz, dist, queue, world, far } = this;
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); z0 = Math.max(0, z0);
    x1 = Math.min(sx - 1, x1); y1 = Math.min(sy - 1, y1); z1 = Math.min(sz - 1, z1);
    if (x0 > x1 || y0 > y1 || z0 > z1) return;
    const sxy = sx * sy, tw = x1 - x0 + 3;
    // 1. Each column's ground top (its border too), and every cell's start: open sky, or unreached.
    for (let z = z0 - 1; z <= z1 + 1; z++) for (let x = x0 - 1; x <= x1 + 1; x++) {
      const g = world.ground(this.ox + x + 0.5, this.oz + z + 0.5);
      this.tops[(x - x0 + 1) + tw * (z - z0 + 1)] = Math.ceil(g - 0.5) - this.oy; // first local y whose middle is >= g
    }
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const t = this.top(x, z, x0, z0, tw);
      for (let y = y0; y <= y1; y++) dist[x + sx * y + sxy * z] = y >= t ? 0 : FAR;
    }
    let tail = 0;
    // 2. Seeds: open underground cells with a face neighbour above the ground are 1 m in.
    if (far > 1) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const t = this.top(x, z, x0, z0, tw);
      const tn = Math.min(this.top(x - 1, z, x0, z0, tw), this.top(x + 1, z, x0, z0, tw), this.top(x, z - 1, x0, z0, tw), this.top(x, z + 1, x0, z0, tw));
      const ya = Math.max(y0, Math.min(t - 1, tn)), yb = Math.min(y1, t - 1);
      for (let y = ya; y <= yb; y++) {
        const i = x + sx * y + sxy * z;
        if (!world.open(this.ox + x, this.oy + y, this.oz + z)) { dist[i] = SHUT; continue; }
        dist[i] = 1; queue[tail++] = i;
      }
    }
    // 3. Lit cells just outside the box light into it, joining the spread at their own distance.
    let ne = 0;
    if (keepOutside) {
      for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) { ne = this.addExtra(x0 - 1, y, z, ne); ne = this.addExtra(x1 + 1, y, z, ne); }
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { ne = this.addExtra(x, y0 - 1, z, ne); ne = this.addExtra(x, y1 + 1, z, ne); }
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { ne = this.addExtra(x, y, z0 - 1, ne); ne = this.addExtra(x, y, z1 + 1, ne); }
    }
    // 4. The spread, one distance at a time, so every cell takes its shortest way in.
    let head = 0;
    for (let level = 1; level < far - 1; level++) {
      for (let e = 0; e < ne; e++) if (dist[this.extra[e]] === level) queue[tail++] = this.extra[e];
      const end = tail;
      while (head < end) {
        const i = queue[head++];
        if (dist[i] !== level) continue;
        const z = (i / sxy) | 0, r = i - z * sxy, y = (r / sx) | 0, x = r - y * sx;
        for (let k = 0; k < 6; k++) {
          const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0), nz = z + (k === 4 ? 1 : k === 5 ? -1 : 0);
          if (nx < x0 || ny < y0 || nz < z0 || nx > x1 || ny > y1 || nz > z1) continue;
          const n = nx + sx * ny + sxy * nz;
          if (dist[n] !== FAR) continue;
          if (!world.open(this.ox + nx, this.oy + ny, this.oz + nz)) { dist[n] = SHUT; continue; }
          dist[n] = level + 1;
          queue[tail++] = n;
        }
      }
    }
    // 5. Levels from distances, one cell wider than the box (a closed cell's level comes from its neighbours).
    // Open cells take their own level. A closed cell takes the brightest level among its open face neighbours, so the
    // texture's linear blend between an open cell and the closed one beside it stays at the open cell's level (no dark
    // smudge on sunlit ground, or on the lowest metre of things standing on it). An untested cell (FAR) next to a lit
    // one is asked: if it is open, it is open and unreached, and stays dark.
    const { data, levels } = this;
    const wx0 = Math.max(0, x0 - 1), wy0 = Math.max(0, y0 - 1), wz0 = Math.max(0, z0 - 1);
    const wx1 = Math.min(sx - 1, x1 + 1), wy1 = Math.min(sy - 1, y1 + 1), wz1 = Math.min(sz - 1, z1 + 1);
    for (let z = wz0; z <= wz1; z++) for (let y = wy0; y <= wy1; y++) for (let x = wx0; x <= wx1; x++) {
      const i = x + sx * y + sxy * z, d = dist[i];
      if (d < SHUT) { data[i * 2] = levels[d]; continue; }
      let m = 0;
      if (x > 0) m = Math.max(m, levels[dist[i - 1]]);
      if (x < sx - 1) m = Math.max(m, levels[dist[i + 1]]);
      if (y > 0) m = Math.max(m, levels[dist[i - sx]]);
      if (y < sy - 1) m = Math.max(m, levels[dist[i + sx]]);
      if (z > 0) m = Math.max(m, levels[dist[i - sxy]]);
      if (z < sz - 1) m = Math.max(m, levels[dist[i + sxy]]);
      if (m > 0 && d === FAR && world.open(this.ox + x, this.oy + y, this.oz + z)) m = 0;
      data[i * 2] = m;
    }
    this.version++;
  }
}
