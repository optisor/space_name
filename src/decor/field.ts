import { TUNING as T } from '../data/tuning';
import { KIND } from './kinds';
import { BIG, ID_SPAN, SMALL, SMALL_BASE, WRECK_BASE, perSide, scatterSquare, squareOf, type DecorWorld, type Pass } from './scatter';
import { CY, GROUP, H, KIND_AT, LIFT, STRIDE, X, Y, Z, inPiece, pieceQuat, rayPiece, reachOf, standOf, topOf } from './shape';
import { DecorState } from './state';
import { groupHealth } from './yield';
import { wreckPiece, wreckSites } from './wrecks';

const D = T.decor, G = D.game;
/** Emptied index cell lists kept for reuse, at most. */
const SPARE = 256;

/** What the field asks of the ground and the base (design, 9). */
export interface DecorGround {
  /** Whether the ground holds a piece standing at (x, z) on ground height y: dug out from under its middle, it is gone. */
  holds(x: number, y: number, z: number): boolean;
  /** Whether a base piece or a placed block covers the point: decor there is hidden while it does. */
  covered(x: number, y: number, z: number): boolean;
}
export const OPEN_GROUND: DecorGround = { holds: () => true, covered: () => false };

/** The piece a ray meets: its id, the distance along the ray, and the point. */
export interface DecorHit { id: number; dist: number; x: number; y: number; z: number }

interface Square {
  sq: number; si: number; sk: number; big: Float32Array; small: Float32Array; used: number; indexed: boolean;
  /** The ids of its vents (big pass), for the plumes. */
  vents: number[];
}

const cellKey = (cx: number, cz: number): number => cx * 65536 + cz;

/**
 * A planet's decor as the game and the renderer see it (surface decor design, 1): squares built from the scatter round
 * you and the mule, an index of 4 m cells holding the live pieces, the wrecks, and the saved changes. Pieces broken,
 * moved away, hidden under the base or over dug ground are not in the index. Allocates nothing in its lookups.
 */
export class DecorField {
  revision = 0;
  /** Where locate found a piece: its floats and offset. */
  arr: Float32Array = new Float32Array(STRIDE);
  off = 0;
  /** Called with the box of every change of the decor (a break, a move, a ground change). */
  onChange: (x0: number, z0: number, x1: number, z1: number) => void = () => {};
  /** Called on each step of a roll (a quiet move) with the piece and its turn: the renderer moves its instance. */
  onRoll: (id: number, q: readonly number[]) => void = () => {};
  /** The clock at which the next broken vent is due back (0 before the first look, Infinity with none). */
  private nextDue = 0;
  /** Called with the box of a piece that is there again (a regrown vent): the renderer builds its squares again. */
  onReturn: (x0: number, z0: number, x1: number, z1: number) => void = () => {};
  private readonly squares = new Map<number, Square>();
  private readonly index = new Map<number, number[]>();
  private readonly movedData = new Map<number, Float32Array>();
  private readonly wrecks: Float32Array;
  private readonly queue: number[] = [];
  private readonly damage = new Map<number, number>();
  private readonly hp = new Map<number, number>();
  private ground: DecorGround = OPEN_GROUND;
  private stamp = 0;
  private readonly seen: number[] = [];
  private readonly ids: number[] = [];
  /** Pieces rolling now: their floats where the roll began, reported as one change when they stop. */
  private readonly rolling = new Map<number, Float32Array>();
  /** Emptied index cell lists, reused so a long roll through new cells makes no garbage. */
  private readonly spare: number[][] = [];

  constructor(readonly world: DecorWorld, public state: DecorState = new DecorState()) {
    const sites = wreckSites(world);
    this.wrecks = new Float32Array(sites.length * STRIDE);
    sites.forEach((s, k) => wreckPiece(world, s, this.wrecks, k * STRIDE));
    for (let k = 0; k < sites.length; k++) if (this.live(WRECK_BASE + k)) this.insert(WRECK_BASE + k);
    this.loadMoved();
  }

  /** Takes a saved state (a visit begins): every square and wreck is indexed again with its changes. */
  useState(s: DecorState): void {
    // Out of the index under the old state first, so no piece is left where the old state put it.
    const indexed = [...this.squares.values()].filter((q) => q.indexed);
    for (const q of indexed) this.unindexSquare(q);
    for (const id of this.movedData.keys()) this.remove(id);
    for (const id of this.wreckIds()) this.remove(id);
    this.movedData.clear();
    this.rolling.clear();
    this.state = s;
    this.damage.clear();
    this.hp.clear();
    for (const id of this.wreckIds()) if (this.live(id)) this.insert(id);
    this.loadMoved();
    for (const q of indexed) this.indexSquare(q);
    this.revision++;
  }

  /** Builds the 3 × 3 squares round (x, z) now, and queues the others within `radius`. */
  want(x: number, z: number, radius: number): void {
    const S = D.square, n = perSide(this.world), ci = Math.floor(x / S), ck = Math.floor(z / S), reach = Math.max(1, Math.ceil(radius / S));
    this.stamp++;
    for (let i = ci - reach; i <= ci + reach; i++) for (let k = ck - reach; k <= ck + reach; k++) {
      if (i < 0 || k < 0 || i >= n || k >= n) continue;
      const sq = squareOf(this.world, i, k), s = this.squares.get(sq);
      if (s?.indexed) {
        s.used = this.stamp;
        continue;
      }
      if (Math.abs(i - ci) <= 1 && Math.abs(k - ck) <= 1) this.build(i, k, true);
      else if (!this.queue.includes(sq)) this.queue.push(sq);
    }
  }

  /** Builds queued squares for at most `ms` milliseconds, then drops the oldest squares past `keep`. */
  work(ms: number, now: () => number = () => performance.now()): void {
    const end = now() + ms, n = perSide(this.world);
    while (this.queue.length && now() < end) {
      const sq = this.queue.shift()!;
      this.build(Math.floor(sq / n), sq % n, true);
    }
    if (this.squares.size <= G.keep) return;
    const old = [...this.squares.values()].sort((a, b) => a.used - b.used);
    for (let i = 0; i < old.length - G.keep; i++) this.drop(old[i]);
  }

  /** Finds a piece's floats: true with `arr` and `off` set, false when it is not built. */
  locate(id: number): boolean {
    const m = this.movedData.get(id);
    if (m) {
      this.arr = m;
      this.off = 0;
      return true;
    }
    if (id >= WRECK_BASE) {
      const o = (id - WRECK_BASE) * STRIDE;
      if (o >= this.wrecks.length) return false;
      this.arr = this.wrecks;
      this.off = o;
      return true;
    }
    const s = this.squares.get(Math.floor(id / ID_SPAN));
    if (!s) return false;
    const n = id % ID_SPAN, a = n >= SMALL_BASE ? s.small : s.big, o = (n >= SMALL_BASE ? n - SMALL_BASE : n) * STRIDE;
    if (o >= a.length) return false;
    this.arr = a;
    this.off = o;
    return true;
  }

  /** The id of the piece's group's first piece (itself when alone). */
  groupOf(id: number): number {
    if (id >= WRECK_BASE || this.movedData.has(id) || !this.locate(id)) return id;
    const n = id % ID_SPAN;
    return id - n + (n >= SMALL_BASE ? SMALL_BASE : 0) + this.arr[this.off + GROUP];
  }

  /** Whether a piece is there: not broken, not moved away from its square, its group's ground holding it and uncovered. */
  live(id: number): boolean {
    const g = this.groupOf(id);
    if (this.state.gone.has(g) || !this.locate(g)) return false;
    const a = this.arr, o = this.off;
    if (!this.ground.holds(a[o + X], a[o + Y], a[o + Z]) || this.ground.covered(a[o + X], a[o + Y] + 0.05, a[o + Z])) return false;
    return true;
  }

  solidAt(x: number, y: number, z: number): boolean {
    const ids = this.index.get(cellKey(Math.floor(x / G.index), Math.floor(z / G.index)));
    if (!ids) return false;
    for (let i = 0; i < ids.length; i++) if (this.locate(ids[i]) && inPiece(this.arr, this.off, x, y, z)) return true;
    return false;
  }

  /** The nearest piece along the unit ray within reach, into `out`; null for none. Looks at the cells every 0.5 m along it. */
  aim(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, reach: number, out: DecorHit): DecorHit | null {
    const seen = this.seen;
    seen.length = 0;
    out.id = -1;
    out.dist = Infinity;
    for (let t = 0; t <= reach + 1; t += 0.5) {
      const ids = this.index.get(cellKey(Math.floor((ox + dx * t) / G.index), Math.floor((oz + dz * t) / G.index)));
      if (!ids) continue;
      for (const id of ids) {
        if (seen.includes(id) || !this.locate(id)) continue;
        seen.push(id);
        const d = rayPiece(this.arr, this.off, ox, oy, oz, dx, dy, dz, Math.min(reach, out.dist));
        if (d < out.dist) {
          out.id = id;
          out.dist = d;
        }
      }
    }
    if (out.id < 0) return null;
    out.x = ox + dx * out.dist;
    out.y = oy + dy * out.dist;
    out.z = oz + dz * out.dist;
    return out;
  }

  /** The live pieces whose footprints come within r of (x, z), into `out`. */
  near(x: number, z: number, r: number, out: number[]): number[] {
    out.length = 0;
    const c = G.index, i0 = Math.floor((x - r) / c), i1 = Math.floor((x + r) / c), k0 = Math.floor((z - r) / c), k1 = Math.floor((z + r) / c);
    for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) {
      const ids = this.index.get(cellKey(i, k));
      if (!ids) continue;
      for (const id of ids) {
        if (out.includes(id) || !this.locate(id)) continue;
        if (Math.hypot(this.arr[this.off + X] - x, this.arr[this.off + Z] - z) <= r + reachOf(this.arr, this.off)) out.push(id);
      }
    }
    return out;
  }

  /** Whether a live piece other than `skip` has its footprint within r of (x, z). */
  overlaps(x: number, z: number, r: number, skip: number): boolean {
    for (const id of this.near(x, z, r, this.ids)) if (id !== skip) return true;
    return false;
  }

  /**
   * Whether a piece of radius r moved from (x0, z0) to (x, z) runs into a live piece other than `skip`: one whose
   * footprint is within r of (x, z), at least `over` tall, and nearer to it than it was at (x0, z0). Moving away from
   * or along a piece it already touches is free; moving into one is not.
   */
  overlapsCloser(x0: number, z0: number, x: number, z: number, r: number, skip: number, over: number = D.step): boolean {
    return this.closer(x0, z0, x, z, r, skip, over) >= 0;
  }

  /** The piece overlapsCloser runs into, or -1 for none. */
  closer(x0: number, z0: number, x: number, z: number, r: number, skip: number, over: number = D.step): number {
    for (const id of this.near(x, z, r, this.ids)) {
      // Pieces lower than `over` are rolled over (the walker's step, or a rolling piece's own height).
      if (id === skip || !this.locate(id) || standOf(this.arr, this.off) < over) continue;
      const ox = this.arr[this.off + X], oz = this.arr[this.off + Z];
      // With no start (NaN) any piece within reach blocks.
      if (x0 !== x0 || Math.hypot(ox - x, oz - z) < Math.hypot(ox - x0, oz - z0) - 1e-6) return id;
    }
    return -1;
  }

  /**
   * The first big piece (taller than knee, a vent, a wreck) whose footprint touches the box and whose height range meets
   * y0..y1; -1 for none. With allowVent, vents are passed over (the vent tap).
   */
  under(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, allowVent: boolean): number {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2;
    for (const id of this.near(cx, cz, Math.hypot(hx, hz), this.ids)) {
      if (!this.locate(id)) continue;
      const a = this.arr, o = this.off, k = a[o + KIND_AT], r = reachOf(a, o);
      const big = standOf(a, o) > D.knee || k === KIND.vent || k === KIND.wreck;
      if (!big || (allowVent && k === KIND.vent)) continue;
      const nx = Math.max(x0, Math.min(x1, a[o + X])) - a[o + X], nz = Math.max(z0, Math.min(z1, a[o + Z])) - a[o + Z];
      if (nx * nx + nz * nz > r * r) continue;
      if (topOf(a, o) > y0 && a[o + Y] + a[o + LIFT] < y1) return id;
    }
    return -1;
  }

  /**
   * The groups (by their first piece) with a live piece whose solid meets the box, into `out` (procedural decor design,
   * 5): its footprint touches the box's x and z, and its height, from half a metre under its foot to its top, meets
   * y0..y1. Allocates nothing.
   */
  touching(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, out: number[]): number[] {
    out.length = 0;
    for (const id of this.near((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2, this.ids)) {
      if (!this.locate(id)) continue;
      const a = this.arr, o = this.off, r = reachOf(a, o);
      const nx = Math.max(x0, Math.min(x1, a[o + X])) - a[o + X], nz = Math.max(z0, Math.min(z1, a[o + Z])) - a[o + Z];
      if (nx * nx + nz * nz > r * r || topOf(a, o) < y0 || a[o + Y] + a[o + LIFT] - 0.5 > y1) continue;
      const g = this.groupOf(id);
      if (!out.includes(g)) out.push(g);
    }
    return out;
  }

  /** The groups with a live piece whose solid comes within r of (x, y, z), into `out`: a charge's blast. Allocates nothing. */
  blast(x: number, y: number, z: number, r: number, out: number[]): number[] {
    out.length = 0;
    for (const id of this.near(x, z, r, this.ids)) {
      if (!this.locate(id)) continue;
      const a = this.arr, o = this.off, side = Math.max(0, Math.hypot(a[o + X] - x, a[o + Z] - z) - reachOf(a, o));
      const up = Math.max(0, a[o + Y] + a[o + LIFT] - 0.5 - y, y - topOf(a, o));
      if (Math.hypot(side, up) > r) continue;
      const g = this.groupOf(id);
      if (!out.includes(g)) out.push(g);
    }
    return out;
  }

  /** How tall a piece's group stands over its ground: its tallest member's lift and height. Allocates nothing. */
  tallest(id: number): number {
    const g = this.groupOf(id);
    if (!this.locate(g)) return 0;
    if (g >= WRECK_BASE || this.movedData.has(g)) return this.arr[this.off + LIFT] + this.arr[this.off + H];
    const a = this.arr, n = g % ID_SPAN, lead = n - (n >= SMALL_BASE ? SMALL_BASE : 0);
    let top = 0;
    for (let o = 0; o < a.length; o += STRIDE) if (a[o + GROUP] === lead) top = Math.max(top, a[o + LIFT] + a[o + H]);
    return top;
  }

  /** Whether a piece taller than `over` stands within `margin` of (x, z): a wall to the mule's planner (design, 10). */
  tallAt(x: number, z: number, margin: number, over: number): boolean {
    // A piece within reach + margin has its footprint within margin of the point, so it is in a cell the box x ± margin touches.
    const c = G.index, i1 = Math.floor((x + margin) / c), k1 = Math.floor((z + margin) / c), k0 = Math.floor((z - margin) / c);
    for (let i = Math.floor((x - margin) / c); i <= i1; i++) for (let k = k0; k <= k1; k++) {
      const ids = this.index.get(cellKey(i, k));
      if (!ids) continue;
      for (let j = 0; j < ids.length; j++) {
        if (!this.locate(ids[j])) continue;
        const a = this.arr, o = this.off;
        if (a[o + H] + a[o + LIFT] > over && Math.hypot(a[o + X] - x, a[o + Z] - z) <= reachOf(a, o) + margin) return true;
      }
    }
    return false;
  }

  /** The nearest live vent with its middle within r of (x, z); -1 for none. */
  ventNear(x: number, z: number, r: number): number {
    let best = -1, bd = r;
    for (const id of this.near(x, z, r, this.ids)) {
      if (!this.locate(id) || this.arr[this.off + KIND_AT] !== KIND.vent) continue;
      const d = Math.hypot(this.arr[this.off + X] - x, this.arr[this.off + Z] - z);
      if (d <= bd) [best, bd] = [id, d];
    }
    return best;
  }

  /**
   * The live vents of every built square (indexed or only drawn) with their middle within r of (x, z), by id into
   * `out`. It walks the squares' own vent lists, not the index, so a wide radius costs one look per square.
   */
  ventsNear(x: number, z: number, r: number, out: number[]): number[] {
    out.length = 0;
    for (const s of this.squares.values()) for (const id of s.vents) {
      if (!this.live(id) || !this.locate(id)) continue;
      if (Math.hypot(this.arr[this.off + X] - x, this.arr[this.off + Z] - z) <= r) out.push(id);
    }
    return out;
  }

  /** A copy of the floats of every piece in the piece's group. */
  members(id: number): Float32Array {
    const g = this.groupOf(id);
    if (g >= WRECK_BASE || this.movedData.has(g) || !this.locate(g)) return this.locate(g) ? this.arr.slice(this.off, this.off + STRIDE) : new Float32Array(0);
    const a = this.arr, n = g % ID_SPAN, base = n >= SMALL_BASE ? SMALL_BASE : 0, lead = n - base, out: number[] = [];
    for (let o = 0; o < a.length; o += STRIDE) if (a[o + GROUP] === lead) for (let j = 0; j < STRIDE; j++) out.push(a[o + j]);
    return Float32Array.from(out);
  }

  /** Breaks a piece's group: saved as gone by its first piece, out of the index. Returns the members' floats. */
  breakGroup(id: number): Float32Array {
    const g = this.groupOf(id);
    // Already broken: nothing to break again (its lumps were dropped the first time).
    if (this.state.gone.has(g)) return new Float32Array(0);
    const parts = this.members(id), from = this.rolling.get(g);
    // A roll ends with the break; the start of it is reported as a change so the renderer redraws there.
    this.rolling.delete(g);
    if (from) this.changed(from);
    this.forEachMember(g, (m) => this.remove(m));
    this.state.gone.add(g);
    // A broken vent grows back (procedural decor design, 6): when and where it broke is saved.
    if (parts.length && parts[KIND_AT] === KIND.vent) {
      this.state.regrow.set(g, { at: this.state.clock, x: parts[X], z: parts[Z] });
      this.nextDue = Math.min(this.nextDue, this.state.clock + D.vent.regrow);
    }
    this.state.revision++;
    this.damage.delete(g);
    this.hp.delete(g);
    this.changed(parts);
    return parts;
  }

  /**
   * A rolled piece comes to (x, z) turned by q: its own floats from then on, saved. A quiet move (a step of a roll) is
   * solid at once and tells the renderer alone (onRoll); the change is reported once, by settle, when it stops.
   */
  move(id: number, x: number, z: number, q: [number, number, number, number], quiet = false): void {
    // A broken piece (broken while it rolled) does not come back.
    if (!this.locate(id) || !this.live(id)) return;
    const own = this.movedData.get(id);
    // Its floats where the roll began, kept until it settles; a loud move reports from where it is.
    const before = quiet && this.rolling.has(id) ? null : this.arr.slice(this.off, this.off + STRIDE);
    if (quiet && before) this.rolling.set(id, before);
    // Out of the index where it is (its square's floats, or its own once moved), then its own floats from here on.
    this.remove(id);
    const m = own ?? before!.slice();
    this.movedData.set(id, m);
    const y = this.world.height(x, z);
    m[CY] = y + (m[CY] - m[Y]);
    m[X] = x;
    m[Y] = y;
    m[Z] = z;
    this.insert(id);
    const was = this.state.moved.get(id);
    if (was) {
      was.x = x;
      was.z = z;
      for (let i = 0; i < 4; i++) was.q[i] = q[i];
    } else this.state.moved.set(id, { x, z, q: [q[0], q[1], q[2], q[3]] });
    if (quiet) {
      this.onRoll(id, q);
      return;
    }
    this.state.revision++;
    this.changed(before!);
    this.changed(m);
  }

  /**
   * A rolling piece stopped: its roll is saved and reported as one change, from where it began to where it is; a roll
   * longer than a square as two, round each end (mountain decor design, 1), never the box between.
   */
  settle(id: number): void {
    const from = this.rolling.get(id);
    if (!from) return;
    this.rolling.delete(id);
    this.state.revision++;
    const now = this.movedData.get(id);
    if (!now) return this.changed(from);
    if (Math.hypot(now[X] - from[X], now[Z] - from[Z]) > D.square) {
      this.changed(from);
      this.changed(now);
      return;
    }
    const both = new Float32Array(2 * STRIDE);
    both.set(from);
    both.set(now, STRIDE);
    this.changed(both);
  }

  /** The turn a piece is drawn with: its saved one when moved, else from its yaw and tilt. */
  turnOf(id: number): [number, number, number, number] {
    const m = this.state.moved.get(id);
    if (m) return [m.q[0], m.q[1], m.q[2], m.q[3]];
    return this.locate(id) ? pieceQuat(this.arr, this.off, [0, 0, 0, 1]) : [0, 0, 0, 1];
  }

  search(id: number): void {
    this.state.searched.add(id);
    this.state.revision++;
    this.revision++;
  }

  /** New ground and cover rules: every built square is indexed again. */
  setGround(g: DecorGround): void {
    this.ground = g;
    this.reindex(() => true);
    this.reindexLoose(-Infinity, -Infinity, Infinity, Infinity);
    this.revision++;
  }

  /** The ground or the base changed in a box: the squares round it are indexed again. */
  groundChanged(x0: number, z0: number, x1: number, z1: number): void {
    const S = D.square, m = S / 2;
    this.reindex((s) => s.si * S < x1 + m && (s.si + 1) * S > x0 - m && s.sk * S < z1 + m && (s.sk + 1) * S > z0 - m);
    this.reindexLoose(x0 - m, z0 - m, x1 + m, z1 + m);
    this.revision++;
    this.onChange(x0, z0, x1, z1);
  }

  /** Whether square (si, sk) is built: joining one that is not builds it first (about 1.5 ms). */
  ready(si: number, sk: number): boolean {
    return this.squares.has(squareOf(this.world, si, sk));
  }

  /** Whether the square holding (x, z) is built and indexed: its pieces are solid. False off the planet. */
  indexedAt(x: number, z: number): boolean {
    const S = D.square, n = perSide(this.world), i = Math.floor(x / S), k = Math.floor(z / S);
    if (i < 0 || k < 0 || i >= n || k >= n) return false;
    return this.squares.get(squareOf(this.world, i, k))?.indexed === true;
  }

  /**
   * Asks for the square holding (x, z) first in the queue, so the next work() builds and indexes it: a rolling piece's
   * way (mountain decor design, 1). False off the planet; true when it is indexed or asked for.
   */
  request(x: number, z: number): boolean {
    const S = D.square, n = perSide(this.world), i = Math.floor(x / S), k = Math.floor(z / S);
    if (i < 0 || k < 0 || i >= n || k >= n) return false;
    const sq = squareOf(this.world, i, k);
    if (this.squares.get(sq)?.indexed) return true;
    const at = this.queue.indexOf(sq);
    if (at === 0) return true;
    if (at < 0) {
      this.queue.unshift(sq);
      return true;
    }
    // To the front in place: splice would make an array.
    for (let j = at; j > 0; j--) this.queue[j] = this.queue[j - 1];
    this.queue[0] = sq;
    return true;
  }

  /** The live pieces of a square's pass for the renderer, building it (not indexed) if needed, with their ids. */
  liveSquare(si: number, sk: number, pass: Pass): { data: Float32Array; ids: Float64Array } {
    const s = this.squares.get(squareOf(this.world, si, sk)) ?? this.build(si, sk, false);
    const a = pass === BIG ? s.big : s.small, base = s.sq * ID_SPAN + (pass === SMALL ? SMALL_BASE : 0), keep: number[] = [];
    for (let i = 0; i < a.length / STRIDE; i++) if (!this.state.moved.has(base + i) && this.live(base + i)) keep.push(i);
    const data = new Float32Array(keep.length * STRIDE), ids = new Float64Array(keep.length);
    keep.forEach((i, j) => {
      data.set(a.subarray(i * STRIDE, (i + 1) * STRIDE), j * STRIDE);
      ids[j] = base + i;
    });
    return { data, ids };
  }

  movedIds(): IterableIterator<number> {
    return this.movedData.keys();
  }

  /** Whether a piece is rolling now (moved quietly, not yet settled). */
  isRolling(id: number): boolean {
    return this.rolling.has(id);
  }

  wreckIds(): number[] {
    return Array.from({ length: this.wrecks.length / STRIDE }, (_, k) => WRECK_BASE + k);
  }

  /** Adds laser damage to a group; returns its damage now (not saved: design, 5). */
  addDamage(groupId: number, amount: number): number {
    const d = (this.damage.get(groupId) ?? 0) + amount;
    this.damage.set(groupId, d);
    return d;
  }

  /** A group's health (its lumps times one block's health at its hardness), worked out once per group. */
  healthOf(id: number): number {
    const g = this.groupOf(id);
    let h = this.hp.get(g);
    if (h === undefined) {
      h = groupHealth(this.members(g), this.world.typeId);
      this.hp.set(g, h);
    }
    return h;
  }

  /** Adds damage to a piece's group; true once it reaches the group's health (the caller breaks it). */
  wear(id: number, amount: number): boolean {
    const g = this.groupOf(id);
    return this.addDamage(g, amount) >= this.healthOf(g) * (1 - 1e-9);
  }

  /**
   * Time on the planet passes (procedural decor design, 6): a vent broken vent.regrow seconds ago crusts over and is
   * there again (solid, drawn, puffing), and is saved as no longer gone.
   */
  tick(dt: number, blocked?: (x: number, z: number) => boolean): void {
    const s = this.state;
    s.clock += dt;
    // Nothing is looked at before the first vent is due: no per-frame work, no iterator.
    if (s.clock < this.nextDue) return;
    this.nextDue = Infinity;
    for (const [g, v] of s.regrow) {
      if (s.clock - v.at < D.vent.regrow) { this.nextDue = Math.min(this.nextDue, v.at + D.vent.regrow); continue; }
      // Not while someone stands in it: try again in a few seconds.
      if (blocked?.(v.x, v.z)) {
        v.at = s.clock - D.vent.regrow + D.vent.retry;
        this.nextDue = Math.min(this.nextDue, s.clock + D.vent.retry);
        continue;
      }
      s.regrow.delete(g);
      s.gone.delete(g);
      s.revision++;
      this.damage.delete(g);
      this.hp.delete(g);
      if (this.live(g) && this.squares.get(Math.floor(g / ID_SPAN))?.indexed) this.forEachMember(g, (m) => this.insert(m));
      // A vent is under 2 m round: its box with a margin.
      this.revision++;
      this.onChange(v.x - 3, v.z - 3, v.x + 3, v.z + 3);
      this.onReturn(v.x - 3, v.z - 3, v.x + 3, v.z + 3);
    }
  }

  private build(si: number, sk: number, index: boolean): Square {
    const sq = squareOf(this.world, si, sk);
    let s = this.squares.get(sq);
    if (!s) {
      const big = scatterSquare(this.world, si, sk, BIG), vents: number[] = [];
      for (let o = 0; o < big.length; o += STRIDE) if (big[o + KIND_AT] === KIND.vent) vents.push(sq * ID_SPAN + o / STRIDE);
      s = { sq, si, sk, big, small: scatterSquare(this.world, si, sk, SMALL), used: this.stamp, indexed: false, vents };
      this.squares.set(sq, s);
    }
    s.used = this.stamp;
    if (index && !s.indexed) this.indexSquare(s);
    return s;
  }

  private indexSquare(s: Square): void {
    s.indexed = true;
    const base = s.sq * ID_SPAN;
    for (let i = 0; i < s.big.length / STRIDE; i++) if (!this.state.moved.has(base + i) && this.live(base + i)) this.insert(base + i);
    for (let i = 0; i < s.small.length / STRIDE; i++) {
      const id = base + SMALL_BASE + i;
      if (!this.state.moved.has(id) && this.live(id)) this.insert(id);
    }
  }

  private unindexSquare(s: Square): void {
    if (!s.indexed) return;
    const base = s.sq * ID_SPAN;
    for (let i = 0; i < s.big.length / STRIDE; i++) if (!this.state.moved.has(base + i)) this.remove(base + i);
    for (let i = 0; i < s.small.length / STRIDE; i++) if (!this.state.moved.has(base + SMALL_BASE + i)) this.remove(base + SMALL_BASE + i);
    s.indexed = false;
  }

  private drop(s: Square): void {
    this.unindexSquare(s);
    this.squares.delete(s.sq);
  }

  private reindex(which: (s: Square) => boolean): void {
    for (const s of this.squares.values()) if (s.indexed && which(s)) {
      this.unindexSquare(s);
      this.indexSquare(s);
    }
  }

  /**
   * Moved pieces and wrecks with their middle in the box are indexed again by the same rule as square pieces, so what
   * is drawn (live) is what is solid and aimable after the ground or the base changes under them.
   */
  private reindexLoose(x0: number, z0: number, x1: number, z1: number): void {
    const again = (id: number) => {
      if (!this.locate(id)) return;
      const x = this.arr[this.off + X], z = this.arr[this.off + Z];
      if (x < x0 || x > x1 || z < z0 || z > z1) return;
      this.remove(id);
      if (this.live(id)) this.insert(id);
    };
    for (const id of this.movedData.keys()) again(id);
    for (let k = 0; k < this.wrecks.length / STRIDE; k++) again(WRECK_BASE + k);
  }

  private loadMoved(): void {
    const n = perSide(this.world);
    for (const [id, m] of this.state.moved) {
      if (id >= WRECK_BASE) continue;
      const sq = Math.floor(id / ID_SPAN);
      this.build(Math.floor(sq / n), sq % n, false);
      if (!this.locate(id) || this.state.gone.has(this.groupOf(id))) continue;
      const own = this.arr.slice(this.off, this.off + STRIDE), y = this.world.height(m.x, m.z);
      own[CY] = y + (own[CY] - own[Y]);
      own[X] = m.x;
      own[Y] = y;
      own[Z] = m.z;
      this.movedData.set(id, own);
      if (this.live(id)) this.insert(id);
    }
  }

  private forEachMember(g: number, f: (id: number) => void): void {
    if (g >= WRECK_BASE || this.movedData.has(g) || !this.locate(g)) {
      f(g);
      return;
    }
    const a = this.arr, n = g % ID_SPAN, base = g - n + (n >= SMALL_BASE ? SMALL_BASE : 0), lead = n - (n >= SMALL_BASE ? SMALL_BASE : 0);
    for (let i = 0; i < a.length / STRIDE; i++) if (a[i * STRIDE + GROUP] === lead) f(base + i);
  }

  /** Adds a piece to each index cell its footprint touches. Allocates nothing once the spare lists are warm. */
  private insert(id: number): void {
    if (!this.locate(id)) return;
    const a = this.arr, o = this.off, r = reachOf(a, o), c = G.index;
    const i1 = Math.floor((a[o + X] + r) / c), k0 = Math.floor((a[o + Z] - r) / c), k1 = Math.floor((a[o + Z] + r) / c);
    for (let i = Math.floor((a[o + X] - r) / c); i <= i1; i++) for (let k = k0; k <= k1; k++) {
      const key = cellKey(i, k);
      let l = this.index.get(key);
      if (!l) {
        l = this.spare.pop() ?? [];
        this.index.set(key, l);
      }
      if (!l.includes(id)) l.push(id);
    }
  }

  /** Takes a piece out of each index cell its footprint touches; an emptied cell's list is kept for reuse. */
  private remove(id: number): void {
    if (!this.locate(id)) return;
    const a = this.arr, o = this.off, r = reachOf(a, o), c = G.index;
    const i1 = Math.floor((a[o + X] + r) / c), k0 = Math.floor((a[o + Z] - r) / c), k1 = Math.floor((a[o + Z] + r) / c);
    for (let i = Math.floor((a[o + X] - r) / c); i <= i1; i++) for (let k = k0; k <= k1; k++) {
      const key = cellKey(i, k), l = this.index.get(key);
      if (!l) continue;
      const at = l.indexOf(id);
      if (at < 0) continue;
      // The last into its place: no new array, as splice would make.
      l[at] = l[l.length - 1];
      l.length--;
      if (l.length) continue;
      this.index.delete(key);
      if (this.spare.length < SPARE) this.spare.push(l);
    }
  }

  private changed(parts: Float32Array): void {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let o = 0; o < parts.length; o += STRIDE) {
      const r = reachOf(parts, o);
      x0 = Math.min(x0, parts[o + X] - r);
      x1 = Math.max(x1, parts[o + X] + r);
      z0 = Math.min(z0, parts[o + Z] - r);
      z1 = Math.max(z1, parts[o + Z] + r);
    }
    this.revision++;
    if (x0 <= x1) this.onChange(x0, z0, x1, z1);
  }
}
