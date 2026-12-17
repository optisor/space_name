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
  lampReach: number;
  window: { x: number; y: number; z: number; below: number };
  recentre: { side: number; up: number };
}

/** Distance marks (a closed cell's texture level is the least of its open neighbours', see region step 5): 0 is open sky; FAR is underground and unreached (cells beyond the way-in limit, 11 m, may stay FAR even when open); SHUT is underground and closed (tested). */
const FAR = 255, SHUT = 254;
/** Lamp light is summed in sixteenths of a byte before rounding, held at this (full light). */
const LAMP_FULL = 255 * 16;

/** A world cell holding a lit lamp's light. */
export interface LampCell { x: number; y: number; z: number }

/**
 * Light underground (mines design, 1): two bytes for every 1 m cell in a window around the player, daylight then lamp
 * light, 0 to 255. Every cell whose middle is at or above its column's ground has full daylight. Below the ground,
 * daylight spreads from there through open cells to the six face neighbours, losing `dayFall` a metre, so it reaches
 * 1 / dayFall metres along the way in. Lamp light (mines design, 2) spreads from each lit lamp's cell through open
 * cells to all 26 neighbours, never slipping through a corner, fading to nothing `lampReach` metres along; lamps add,
 * held at 1. A closed cell takes the least light among its open face neighbours, in both channels.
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
  /** Lamp light: the reach (m), whole cells of it, and the side of one lamp's reach cube. */
  private readonly reach: number;
  private readonly reachCells: number;
  private readonly cubeSide: number;
  /** One lamp's spread, over its reach cube: shortest distances, a binary heap of cells with each cell's place in it (-1 not yet seen, -2 settled), and openness asked so far (0 not asked, 1 open, 2 closed). */
  private readonly lampDist: Float64Array;
  private readonly heap: Int32Array;
  private readonly heapAt: Int32Array;
  private readonly cubeOpen: Uint8Array;
  /** The 26 steps: offsets, cube index deltas, costs, and the cells each cuts the corner of (cube index deltas, `cutStart[k]` to `cutStart[k + 1]`). */
  private readonly stepD: Int32Array;
  private readonly stepI: Int32Array;
  private readonly stepCost: Float64Array;
  private readonly cuts: Int32Array;
  private readonly cutStart: Int32Array;
  /** Lamp light summed over lamps, in sixteenths of a byte (whole numbers, so the order lamps add in does not matter). */
  private readonly lampSum: Uint16Array;
  /** Boxes (local, inclusive: x0, y0, z0, x1, y1, z1) for one lamp pass made of a single box. */
  private readonly oneBox = new Int32Array(6);
  /** The lit lamps' cells. */
  private lampX = new Int32Array(0);
  private lampY = new Int32Array(0);
  private lampZ = new Int32Array(0);

  constructor(private readonly world: LightWorld, cfg: LightTuning = T.light) {
    this.sx = cfg.window.x; this.sy = cfg.window.y; this.sz = cfg.window.z;
    this.below = cfg.window.below;
    this.step = cfg.recentre;
    const n = this.sx * this.sy * this.sz;
    this.dist = new Uint8Array(n);
    this.data = new Uint8Array(n * 2);
    this.lampSum = new Uint16Array(n);
    this.queue = new Int32Array(n);
    this.extra = new Int32Array(2 * (this.sx * this.sy + this.sy * this.sz + this.sx * this.sz) + 8);
    this.tops = new Int32Array((this.sx + 2) * (this.sz + 2));
    this.far = Math.min(SHUT, Math.ceil(1 / cfg.dayFall - 1e-9));
    // d / (1 / dayFall), not d * dayFall: the product rounds an exact tie such as 42.5 the other way.
    this.levels = new Uint8Array(256);
    for (let d = 0; d < 256; d++) this.levels[d] = d >= this.far ? 0 : Math.round(255 * Math.max(0, 1 - d / (1 / cfg.dayFall)));
    this.reach = cfg.lampReach;
    const r = this.reachCells = Math.max(0, Math.ceil(cfg.lampReach)), L = this.cubeSide = 2 * r + 1, cube = L * L * L;
    this.lampDist = new Float64Array(cube);
    this.heap = new Int32Array(cube);
    this.heapAt = new Int32Array(cube);
    this.cubeOpen = new Uint8Array(cube);
    this.stepD = new Int32Array(26 * 3);
    this.stepI = new Int32Array(26);
    this.stepCost = new Float64Array(26);
    this.cutStart = new Int32Array(27);
    const cuts: number[] = [];
    let k = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nz = (dx !== 0 ? 1 : 0) + (dy !== 0 ? 1 : 0) + (dz !== 0 ? 1 : 0);
      if (nz === 0) continue;
      this.stepD[k * 3] = dx; this.stepD[k * 3 + 1] = dy; this.stepD[k * 3 + 2] = dz;
      this.stepI[k] = dx + L * (dy + L * dz);
      this.stepCost[k] = Math.sqrt(nz);
      this.cutStart[k] = cuts.length;
      // Every cell of the step's box but its two ends: the face cells, and for a corner step the edge cells too.
      if (nz > 1) for (let cz = Math.min(0, dz); cz <= Math.max(0, dz); cz++) for (let cy = Math.min(0, dy); cy <= Math.max(0, dy); cy++) for (let cx = Math.min(0, dx); cx <= Math.max(0, dx); cx++) {
        if ((cx === 0 && cy === 0 && cz === 0) || (cx === dx && cy === dy && cz === dz)) continue;
        cuts.push(cx + L * (cy + L * cz));
      }
      k++;
    }
    this.cutStart[26] = cuts.length;
    this.cuts = Int32Array.from(cuts);
  }

  /** Replaces the lit lamps with these cells, and works out lamp light again near each lamp that came or went. */
  setLamps(lamps: readonly LampCell[]): void {
    const count = new Map<string, number>(), key = (x: number, y: number, z: number) => `${x},${y},${z}`;
    for (let i = 0; i < this.lampX.length; i++) { const q = key(this.lampX[i], this.lampY[i], this.lampZ[i]); count.set(q, (count.get(q) ?? 0) + 1); }
    for (const l of lamps) { const q = key(Math.floor(l.x), Math.floor(l.y), Math.floor(l.z)); count.set(q, (count.get(q) ?? 0) - 1); }
    this.lampX = Int32Array.from(lamps, (l) => Math.floor(l.x));
    this.lampY = Int32Array.from(lamps, (l) => Math.floor(l.y));
    this.lampZ = Int32Array.from(lamps, (l) => Math.floor(l.z));
    // The reach boxes of the lamps that came or went, clipped to the window, overlapping ones merged into their
    // bounding box until none overlap; then one pass over them all, so each lamp spreads once.
    const r = this.reachCells, boxes: number[][] = [];
    for (const [q, c] of count) {
      if (c === 0) continue;
      const [x, y, z] = q.split(',').map(Number);
      const b = [Math.max(0, x - r - this.ox), Math.max(0, y - r - this.oy), Math.max(0, z - r - this.oz),
        Math.min(this.sx - 1, x + r - this.ox), Math.min(this.sy - 1, y + r - this.oy), Math.min(this.sz - 1, z + r - this.oz)];
      if (b[0] <= b[3] && b[1] <= b[4] && b[2] <= b[5]) boxes.push(b);
    }
    for (let merged = true; merged;) {
      merged = false;
      for (let i = 0; i < boxes.length && !merged; i++) for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        if (a[0] > b[3] || b[0] > a[3] || a[1] > b[4] || b[1] > a[4] || a[2] > b[5] || b[2] > a[5]) continue;
        for (let e = 0; e < 3; e++) { a[e] = Math.min(a[e], b[e]); a[e + 3] = Math.max(a[e + 3], b[e + 3]); }
        boxes.splice(j, 1);
        merged = true;
        break;
      }
    }
    if (boxes.length > 0) this.lampBoxes(Int32Array.from(boxes.flat()), boxes.length);
  }

  /** Centres the window on (x, y, z) and works out every cell. */
  reset(x: number, y: number, z: number): void {
    this.ox = Math.floor(x) - (this.sx >> 1);
    this.oy = Math.floor(y) - this.below;
    this.oz = Math.floor(z) - (this.sz >> 1);
    this.region(0, 0, 0, this.sx - 1, this.sy - 1, this.sz - 1, false);
    this.lampRegion(0, 0, 0, this.sx - 1, this.sy - 1, this.sz - 1);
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

  /** Works out daylight and lamp light again near a change in the cells x0..x1, y0..y1, z0..z1 (world cells, inclusive). */
  changed(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    const m = this.far, r = this.reachCells;
    this.region(x0 - m - this.ox, y0 - m - this.oy, z0 - m - this.oz, x1 + m - this.ox, y1 + m - this.oy, z1 + m - this.oz, true);
    this.lampRegion(x0 - r - this.ox, y0 - r - this.oy, z0 - r - this.oz, x1 + r - this.ox, y1 + r - this.oy, z1 + r - this.oz);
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
      this.lampRegion(0, 0, 0, sx - 1, sy - 1, sz - 1);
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
    this.shiftBand(axis, lo, hi, 0);
    this.shiftBand(axis, lo2, hi2, 0);
    // Lamp light does not depend on the window, so only the newly covered cells need it (the pass also redoes the
    // closed cells one wider, in the kept cells beside them); and the closed cells on the edge left behind lost a
    // neighbour. After daylight, for the lamp pass reads the distances to tell open cells from closed.
    if (d > 0) { this.shiftBand(axis, len - a, len - 1, 1); this.shiftBand(axis, 0, 0, 2); }
    else { this.shiftBand(axis, 0, a - 1, 1); this.shiftBand(axis, len - 1, len - 1, 2); }
  }

  /** Daylight (0), lamp light (1) or the lamp light of closed cells only (2) for cells p..q along an axis. */
  private shiftBand(axis: 0 | 1 | 2, p: number, q: number, what: 0 | 1 | 2): void {
    const { sx, sy, sz } = this;
    const x0 = axis === 0 ? p : 0, y0 = axis === 1 ? p : 0, z0 = axis === 2 ? p : 0;
    const x1 = axis === 0 ? q : sx - 1, y1 = axis === 1 ? q : sy - 1, z1 = axis === 2 ? q : sz - 1;
    if (what === 0) this.region(x0, y0, z0, x1, y1, z1, true);
    else if (what === 1) this.lampRegion(x0, y0, z0, x1, y1, z1);
    else { this.lampWalls(x0, y0, z0, x1, y1, z1); this.version++; }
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
    // Open cells take their own level. A closed cell with open sky beside it (ground under the sky, a cliff face)
    // takes full daylight, so sunlit ground shows no dark smudge from the texture's linear blend, even over a shallow
    // tunnel. Any other closed cell takes the least level among its open face neighbours, so a 1 m wall between a lit
    // and a dark space is dark and no glow reaches the dark side. An untested cell (FAR) is asked: if it is open, it
    // is open and unreached, with level 0.
    const { data, levels } = this;
    const wx0 = Math.max(0, x0 - 1), wy0 = Math.max(0, y0 - 1), wz0 = Math.max(0, z0 - 1);
    const wx1 = Math.min(sx - 1, x1 + 1), wy1 = Math.min(sy - 1, y1 + 1), wz1 = Math.min(sz - 1, z1 + 1);
    for (let z = wz0; z <= wz1; z++) for (let y = wy0; y <= wy1; y++) for (let x = wx0; x <= wx1; x++) {
      const i = x + sx * y + sxy * z, d = dist[i];
      if (d < SHUT) { data[i * 2] = levels[d]; continue; }
      // Open sky beside it: full daylight.
      if ((x > 0 && dist[i - 1] === 0) || (x < sx - 1 && dist[i + 1] === 0) || (y > 0 && dist[i - sx] === 0)
        || (y < sy - 1 && dist[i + sx] === 0) || (z > 0 && dist[i - sxy] === 0) || (z < sz - 1 && dist[i + sxy] === 0)) { data[i * 2] = 255; continue; }
      // The least level of the known open neighbours (256: none known).
      let m = 256, dn = 0;
      if (x > 0 && (dn = dist[i - 1]) < SHUT) m = Math.min(m, levels[dn]);
      if (x < sx - 1 && (dn = dist[i + 1]) < SHUT) m = Math.min(m, levels[dn]);
      if (y > 0 && (dn = dist[i - sx]) < SHUT) m = Math.min(m, levels[dn]);
      if (y < sy - 1 && (dn = dist[i + sx]) < SHUT) m = Math.min(m, levels[dn]);
      if (z > 0 && (dn = dist[i - sxy]) < SHUT) m = Math.min(m, levels[dn]);
      if (z < sz - 1 && (dn = dist[i + sxy]) < SHUT) m = Math.min(m, levels[dn]);
      // No known open neighbour: any open one is unreached, so 0 either way. Otherwise an open untested neighbour,
      // or the cell itself being open and unreached, makes it 0.
      if (m === 256) m = 0;
      else if (m > 0 && (this.openFar(x - 1, y, z, i - 1) || this.openFar(x + 1, y, z, i + 1) || this.openFar(x, y - 1, z, i - sx)
        || this.openFar(x, y + 1, z, i + sx) || this.openFar(x, y, z - 1, i - sxy) || this.openFar(x, y, z + 1, i + sxy)
        || (d === FAR && world.open(this.ox + x, this.oy + y, this.oz + z)))) m = 0;
      data[i * 2] = m;
    }
    this.version++;
  }

  /** Whether the local cell (index i) is in the window, untested (FAR) and open. */
  private openFar(x: number, y: number, z: number, i: number): boolean {
    if (x < 0 || y < 0 || z < 0 || x >= this.sx || y >= this.sy || z >= this.sz) return false;
    return this.dist[i] === FAR && this.world.open(this.ox + x, this.oy + y, this.oz + z);
  }

  /** Whether the local cell (index i) is open: known from its distance where it can be, asked of the world otherwise (untested, or above the ground, where a placed block may stand). */
  private openAt(x: number, y: number, z: number, i: number): boolean {
    const d = this.dist[i];
    if (d > 0 && d < SHUT) return true;
    if (d === SHUT) return false;
    return this.world.open(this.ox + x, this.oy + y, this.oz + z);
  }

  /** Works out lamp light for the local box (inclusive, clipped to the window), see `lampBoxes`. */
  private lampRegion(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    const { sx, sy, sz, oneBox } = this;
    oneBox[0] = Math.max(0, x0); oneBox[1] = Math.max(0, y0); oneBox[2] = Math.max(0, z0);
    oneBox[3] = Math.min(sx - 1, x1); oneBox[4] = Math.min(sy - 1, y1); oneBox[5] = Math.min(sz - 1, z1);
    if (oneBox[0] > oneBox[3] || oneBox[1] > oneBox[4] || oneBox[2] > oneBox[5]) return;
    this.lampBoxes(oneBox, 1);
  }

  /**
   * Works out lamp light for `count` local boxes (six numbers each, inclusive, within the window, not overlapping):
   * clears them, spreads every lamp whose reach meets any of them once, then gives the closed cells one cell wider
   * the least light of their open face neighbours. Reads `dist` (for openness) but never writes it.
   */
  private lampBoxes(boxes: Int32Array, count: number): void {
    const { sx, sy, data, lampSum } = this;
    const sxy = sx * sy, r = this.reachCells;
    for (let b = 0; b < count * 6; b += 6) {
      for (let z = boxes[b + 2]; z <= boxes[b + 5]; z++) for (let y = boxes[b + 1]; y <= boxes[b + 4]; y++) {
        const row = sx * y + sxy * z;
        lampSum.fill(0, row + boxes[b], row + boxes[b + 3] + 1);
      }
    }
    for (let n = 0; n < this.lampX.length; n++) {
      const lx = this.lampX[n] - this.ox, ly = this.lampY[n] - this.oy, lz = this.lampZ[n] - this.oz;
      let meets = false;
      for (let b = 0; b < count * 6 && !meets; b += 6) {
        meets = !(lx + r < boxes[b] || lx - r > boxes[b + 3] || ly + r < boxes[b + 1] || ly - r > boxes[b + 4] || lz + r < boxes[b + 2] || lz - r > boxes[b + 5]);
      }
      if (meets) this.spread(lx, ly, lz, boxes, count);
    }
    // The sums, rounded to bytes.
    for (let b = 0; b < count * 6; b += 6) {
      for (let z = boxes[b + 2]; z <= boxes[b + 5]; z++) for (let y = boxes[b + 1]; y <= boxes[b + 4]; y++) {
        const row = sx * y + sxy * z;
        for (let i = row + boxes[b], end = row + boxes[b + 3]; i <= end; i++) data[i * 2 + 1] = (lampSum[i] + 8) >> 4;
      }
    }
    for (let b = 0; b < count * 6; b += 6) this.lampWalls(boxes[b], boxes[b + 1], boxes[b + 2], boxes[b + 3], boxes[b + 4], boxes[b + 5]);
    this.version++;
  }

  /**
   * Closed cells of the local box and one cell wider: the least lamp light among their open face neighbours (0 with
   * none). A cell with no light in it or around it reads 0 either way.
   */
  private lampWalls(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    const { sx, sy, sz, data } = this, sxy = sx * sy;
    const wx0 = Math.max(0, x0 - 1), wy0 = Math.max(0, y0 - 1), wz0 = Math.max(0, z0 - 1);
    const wx1 = Math.min(sx - 1, x1 + 1), wy1 = Math.min(sy - 1, y1 + 1), wz1 = Math.min(sz - 1, z1 + 1);
    for (let z = wz0; z <= wz1; z++) for (let y = wy0; y <= wy1; y++) for (let x = wx0; x <= wx1; x++) {
      const i = x + sx * y + sxy * z;
      if (data[i * 2 + 1] === 0
        && (x === 0 || data[i * 2 - 1] === 0) && (x === sx - 1 || data[i * 2 + 3] === 0)
        && (y === 0 || data[(i - sx) * 2 + 1] === 0) && (y === sy - 1 || data[(i + sx) * 2 + 1] === 0)
        && (z === 0 || data[(i - sxy) * 2 + 1] === 0) && (z === sz - 1 || data[(i + sxy) * 2 + 1] === 0)) continue;
      if (this.openAt(x, y, z, i)) continue;
      let m = 256;
      if (x > 0) m = this.lampLeast(x - 1, y, z, i - 1, m);
      if (x < sx - 1) m = this.lampLeast(x + 1, y, z, i + 1, m);
      if (y > 0) m = this.lampLeast(x, y - 1, z, i - sx, m);
      if (y < sy - 1) m = this.lampLeast(x, y + 1, z, i + sx, m);
      if (z > 0) m = this.lampLeast(x, y, z - 1, i - sxy, m);
      if (z < sz - 1) m = this.lampLeast(x, y, z + 1, i + sxy, m);
      data[i * 2 + 1] = m === 256 ? 0 : m;
    }
  }

  /** The least of m and the lamp light of the local cell (index i), if that cell is open. */
  private lampLeast(x: number, y: number, z: number, i: number, m: number): number {
    const v = this.data[i * 2 + 1];
    return v < m && this.openAt(x, y, z, i) ? v : m;
  }

  /** Whether the reach-cube cell c (cube corner at world cx, cy, cz) is open, asking the world once. */
  private cubeCellOpen(c: number, cx: number, cy: number, cz: number): boolean {
    let o = this.cubeOpen[c];
    if (o === 0) {
      const L = this.cubeSide, z = (c / (L * L)) | 0, rem = c - z * L * L, y = (rem / L) | 0, x = rem - y * L;
      o = this.cubeOpen[c] = this.world.open(cx + x, cy + y, cz + z) ? 1 : 2;
    }
    return o === 1;
  }

  /** Spreads one lamp at local (lx, ly, lz) through its reach cube, adding its light to the sums of the cells in the local boxes. */
  private spread(lx: number, ly: number, lz: number, boxes: Int32Array, count: number): void {
    const { lampDist, heap, heapAt, cubeOpen, stepD, stepI, stepCost, cuts, cutStart, reach, lampSum, sx, sy } = this;
    const r = this.reachCells, L = this.cubeSide;
    const cx = this.ox + lx - r, cy = this.oy + ly - r, cz = this.oz + lz - r;
    cubeOpen.fill(0); heapAt.fill(-1); lampDist.fill(Infinity);
    const start = r + L * (r + L * r);
    if (!this.cubeCellOpen(start, cx, cy, cz)) return;
    lampDist[start] = 0;
    let size = 0;
    heap[size] = start; heapAt[start] = size++;
    while (size > 0) {
      // Take the nearest cell off the heap.
      const u = heap[0], du = lampDist[u];
      heapAt[u] = -2;
      size--;
      if (size > 0) this.siftDown(heap[size], 0, size);
      if (du >= reach) break;
      const uz = (u / (L * L)) | 0, ur = u - uz * L * L, uy = (ur / L) | 0, ux = ur - uy * L;
      const wx = lx - r + ux, wy = ly - r + uy, wz = lz - r + uz;
      for (let b = 0; b < count * 6; b += 6) {
        if (wx < boxes[b] || wx > boxes[b + 3] || wy < boxes[b + 1] || wy > boxes[b + 4] || wz < boxes[b + 2] || wz > boxes[b + 5]) continue;
        const j = wx + sx * (wy + sy * wz);
        lampSum[j] = Math.min(LAMP_FULL, lampSum[j] + Math.round(LAMP_FULL * (1 - du / reach)));
        break;
      }
      for (let k = 0; k < 26; k++) {
        const nx = ux + stepD[k * 3], ny = uy + stepD[k * 3 + 1], nz = uz + stepD[k * 3 + 2];
        if (nx < 0 || ny < 0 || nz < 0 || nx >= L || ny >= L || nz >= L) continue;
        const n = u + stepI[k];
        if (heapAt[n] === -2) continue;
        const nd = du + stepCost[k];
        if (nd >= reach || nd >= lampDist[n]) continue;
        if (!this.cubeCellOpen(n, cx, cy, cz)) continue;
        let clear = true;
        for (let c = cutStart[k]; c < cutStart[k + 1]; c++) if (!this.cubeCellOpen(u + cuts[c], cx, cy, cz)) { clear = false; break; }
        if (!clear) continue;
        lampDist[n] = nd;
        if (heapAt[n] === -1) { heapAt[n] = size; this.siftUp(n, size++); }
        else this.siftUp(n, heapAt[n]);
      }
    }
  }

  /** Puts cell c at heap place p or above, by distance. */
  private siftUp(c: number, p: number): void {
    const { heap, heapAt, lampDist } = this, d = lampDist[c];
    while (p > 0) {
      const q = (p - 1) >> 1, e = heap[q];
      if (lampDist[e] <= d) break;
      heap[p] = e; heapAt[e] = p; p = q;
    }
    heap[p] = c; heapAt[c] = p;
  }

  /** Puts cell c at heap place p or below, by distance, in a heap of `size` cells. */
  private siftDown(c: number, p: number, size: number): void {
    const { heap, heapAt, lampDist } = this, d = lampDist[c];
    for (;;) {
      let q = 2 * p + 1;
      if (q >= size) break;
      if (q + 1 < size && lampDist[heap[q + 1]] < lampDist[heap[q]]) q++;
      if (lampDist[heap[q]] >= d) break;
      heap[p] = heap[q]; heapAt[heap[p]] = p; p = q;
    }
    heap[p] = c; heapAt[c] = p;
  }
}
