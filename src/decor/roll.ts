import { TUNING as T } from '../data/tuning';
import type { Solidity } from '../game/player';
import type { DecorField } from './field';
import { KINDS } from './kinds';
import { H, KIND_AT, LIFT, R, X, Y, Z, standOf } from './shape';

const D = T.decor, RL = D.roll, O = T.onFoot;
/** Eight points round a rim, (cos, sin) pairs: read by index so a step makes no iterator. */
const RIM = Float64Array.from({ length: 16 }, (_, i) => (i % 2 ? Math.sin : Math.cos)((Math.floor(i / 2) * Math.PI) / 4));

/** What a rolling piece meets (surface decor design, 4). */
export interface RollWorld {
  /** Everything solid but decor: the ground, placed blocks, base pieces, the mule and the arms. NaN where it is not loaded: the planet's height stands in. */
  solid: Solidity;
  gravity: number;
  /** The walker's feet; null aboard. */
  body: { x: number; y: number; z: number } | null;
}

export interface Rolling { id: number; vx: number; vz: number; dist: number; time: number; q: [number, number, number, number] }

/** Whether a walker rolls a piece aside: a rolling kind on the ground, from step to knee height. */
export function rolls(field: DecorField, id: number): boolean {
  if (!field.locate(id)) return false;
  const a = field.arr, o = field.off;
  return KINDS[a[o + KIND_AT]].rolls && a[o + LIFT] === 0 && a[o + H] >= D.step && a[o + H] <= D.knee;
}

/**
 * What a rolling piece meets at a point: the world's solidity, or where the ground is not loaded (NaN) the planet's own
 * height (mountain decor design, 1). Unloaded ground was never dug; placed blocks and base pieces still answer first.
 */
function meets(field: DecorField, w: RollWorld, x: number, y: number, z: number): number {
  const s = w.solid(x, y, z);
  return s === s ? s : y < field.world.height(x, z) ? 1 : -1;
}

/**
 * Whether a piece fits with its middle at (x, z), coming from ground height fromY: the ground there rises no more than
 * rise × its radius, has ground under it, and nothing solid, no decor as tall as it or taller (lower decor it rolls
 * over: mountain decor design, 1) and not the walker touch its footprint.
 */
export function rollRoom(field: DecorField, w: RollWorld, id: number, x: number, z: number, fromY: number, x0 = NaN, z0 = NaN): boolean {
  return roomAt(field, w, id, x, z, fromY, x0, z0) === FREE;
}

const FREE = 0, WALL = 1, PIECE = 2;
/** The height of the piece the last roomAt that answered PIECE met. */
let metH = 0;

/** rollRoom's answer: FREE, WALL (the ground, anything solid, the walker) or PIECE (a decor piece, its height in metH). */
function roomAt(field: DecorField, w: RollWorld, id: number, x: number, z: number, fromY: number, x0: number, z0: number): number {
  if (!field.locate(id)) return WALL;
  const r = field.arr[field.off + R], h = field.arr[field.off + H], y = field.world.height(x, z);
  if (y - fromY > RL.rise * r) return WALL;
  if (meets(field, w, x, y - 0.3, z) <= 0) return WALL;
  for (let j = 0; j < 16; j += 2) {
    // Over the ground at each point of its rim, so a slope it lies on is not a wall; at least lip over it, as the
    // loaded ground stands a little over the planet's height where a slope bends (mountain decor design, 1).
    const px = x + RIM[j] * r * 0.95, pz = z + RIM[j + 1] * r * 0.95, gy = field.world.height(px, pz);
    if (meets(field, w, px, gy + Math.max(RL.lip, h * 0.6), pz) > 0) return WALL;
  }
  const b = w.body;
  if (b && b.y < y + h && b.y + O.height > y && Math.hypot(b.x - x, b.z - z) < r + O.radius) return WALL;
  // Coming from (x0, z0): a neighbour it already touches only blocks a step towards it.
  const n = field.closer(x0, z0, x, z, r, id, Math.max(D.step, h));
  if (n < 0) return FREE;
  field.locate(n);
  metH = field.arr[field.off + H];
  return PIECE;
}

/** q turned about the unit axis (ax, 0, az) by `angle`, in the world's frame, kept a unit quaternion. */
function turn(q: [number, number, number, number], ax: number, az: number, angle: number): void {
  const s = Math.sin(angle / 2), rw = Math.cos(angle / 2), rx = ax * s, rz = az * s;
  const [x, y, z, w] = q;
  q[0] = rw * x + rx * w - rz * y;
  q[1] = rw * y - rx * z + rz * x;
  q[2] = rw * z + rx * y + rz * w;
  q[3] = rw * w - rx * x - rz * z;
  const n = Math.hypot(q[0], q[1], q[2], q[3]);
  for (let i = 0; i < 4; i++) q[i] /= n;
}

export class Roller {
  readonly list: Rolling[] = [];
  private readonly ids: number[] = [];
  private readonly noBody: RollWorld = { solid: () => -1, gravity: 0, body: null };
  /** The last slide stopped at a square not yet indexed (it waits for it), not at a wall. */
  private waited = false;
  /** The way the last slide ended going (a unit vector): it turns when it glances off a piece. */
  private dirX = 0;
  private dirZ = 0;
  /** The last slide turned round a piece under glance[0] × its height. */
  private small = false;

  /**
   * A walker with feet at (px, py, pz) going along the unit (dx, dz) at `speed` pushes each rolling piece ahead of it
   * that it would touch this step: clear of its body by the skin, then rolling on at its speed. A piece with no room
   * stays (it is then solid as any rock). At most RL.max roll at once: past that the roll farthest from the walker settles
   * where it is, so the rock being pushed always rolls.
   */
  nudge(field: DecorField, w: RollWorld, px: number, py: number, pz: number, dx: number, dz: number, speed: number, dt: number): void {
    const reach = O.radius + D.knee + speed * dt + RL.skin;
    for (const id of field.near(px, pz, reach, this.ids)) {
      if (this.list.some((l) => l.id === id) || !rolls(field, id)) continue;
      const a = field.arr, o = field.off, ox = a[o + X] - px, oz = a[o + Z] - pz, d = Math.hypot(ox, oz);
      if (d < 1e-6 || (ox * dx + oz * dz) / d < 0.3 || (py >= a[o + Y] + standOf(a, o) - 0.1 && d < a[o + R] + O.radius && py > field.world.height(px, pz) + 0.15)) continue;
      const want = speed * dt + RL.skin - (d - a[o + R] - O.radius);
      if (want <= 0) continue;
      // The push moves it away from the walker, so the walker is left out of its room check.
      this.noBody.solid = w.solid;
      this.noBody.gravity = w.gravity;
      const q = field.turnOf(id);
      if (this.slide(field, this.noBody, id, dx * want, dz * want, q) <= 0) continue;
      if (this.list.length >= RL.max) this.settleFarthest(field, px, pz);
      this.list.push({ id, vx: dx * speed, vz: dz * speed, dist: 0, time: 0, q });
    }
  }

  /** Settles the roll farthest from (px, pz) where it lies and drops it from the list (no allocation). */
  private settleFarthest(field: DecorField, px: number, pz: number): void {
    let at = -1, far = -1;
    for (let i = 0; i < this.list.length; i++) {
      const id = this.list[i].id;
      const d = field.locate(id) ? Math.hypot(field.arr[field.off + X] - px, field.arr[field.off + Z] - pz) : Infinity;
      if (d > far) { far = d; at = i; }
    }
    if (at < 0) return;
    field.settle(this.list[at].id);
    this.list.splice(at, 1);
  }

  /**
   * Rolls each rolling piece on by dt (mountain decor design, 1): down the fall line it gains downhill × g sin θ,
   * against its way it loses resist × g cos θ, and it goes no faster than top. It asks for the square it will be in
   * `ahead` seconds on, and waits (keeping its speed) at one not yet indexed. It stops slower than stop on ground that
   * holds it (downhill × tan θ no more than resist), with no room for its next step, or past far or time; those that
   * stop settle (one change each, two for a long roll), are listed in `stopped` and leave.
   */
  step(field: DecorField, w: RollWorld, dt: number, stopped: number[]): void {
    stopped.length = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const l = this.list[i];
      if (!field.locate(l.id) || !field.live(l.id)) {
        field.settle(l.id);
        this.list.splice(i, 1);
        continue;
      }
      const x = field.arr[field.off + X], z = field.arr[field.off + Z], hw = field.world, g = w.gravity;
      // The ground's rise over a metre each way (tan θ along x and z), and the cosine of its slope.
      const gx = hw.height(x + 0.5, z) - hw.height(x - 0.5, z), gz = hw.height(x, z + 0.5) - hw.height(x, z - 0.5);
      const tan = Math.hypot(gx, gz), cos = 1 / Math.sqrt(1 + tan * tan);
      // Down the fall line: (gx, gz) / tan θ × sin θ is (gx, gz) × cos θ.
      l.vx -= g * RL.downhill * gx * cos * dt;
      l.vz -= g * RL.downhill * gz * cos * dt;
      const v = Math.hypot(l.vx, l.vz), slowed = Math.min(RL.top, Math.max(0, v - g * RL.resist * cos * dt));
      if (v > 0) {
        l.vx *= slowed / v;
        l.vz *= slowed / v;
      }
      l.time += dt;
      const want = slowed * dt;
      this.waited = false;
      const got = want > 0 ? this.slide(field, w, l.id, l.vx * dt, l.vz * dt, l.q, true) : 0;
      l.dist += got;
      if (got > 0) {
        // Glanced off a piece: on along its new way with the share of its speed that way (cos of the turn); round a
        // lower piece at least glance[2] of it, so it is never left balanced on its uphill side.
        const keep = Math.max(this.small ? RL.glance[2] : 0, (l.vx * this.dirX + l.vz * this.dirZ) / slowed);
        l.vx = this.dirX * slowed * keep;
        l.vz = this.dirZ * slowed * keep;
      }
      // The square it will be in, asked for ahead so work() builds it before it gets there.
      if (field.locate(l.id)) field.request(field.arr[field.off + X] + l.vx * RL.ahead, field.arr[field.off + Z] + l.vz * RL.ahead);
      const holds = RL.downhill * tan <= RL.resist, blocked = got < want * 0.999 && !this.waited;
      if ((slowed < RL.stop && holds) || blocked || l.dist >= RL.far || l.time >= RL.time) {
        stopped.push(l.id);
        this.list.splice(i, 1);
        field.settle(l.id);
      }
    }
  }

  /**
   * Moves a piece by (mx, mz) in RL.step steps while each has room, tumbling it; returns the distance moved and leaves
   * the way it ended going in dirX, dirZ. With glance, a step into a decor piece turns instead (mountain decor design,
   * 1): the least turn, in steps of 15°, that has room, to the downhill side first; up to 90° round a piece under
   * glance[0] × its height, up to glance[1]° round a taller one. Nothing it meets moves.
   */
  private slide(field: DecorField, w: RollWorld, id: number, mx: number, mz: number, q: [number, number, number, number], glance = false): number {
    if (!field.locate(id)) return 0;
    const len = Math.hypot(mx, mz), n = Math.max(1, Math.ceil(len / RL.step)), r = field.arr[field.off + R], h = field.arr[field.off + H];
    let x = field.arr[field.off + X], z = field.arr[field.off + Z], moved = 0, ux = mx / len, uz = mz / len;
    const hw = field.world, sub = len / n;
    this.small = false;
    for (let k = 0; k < n; k++) {
      let nx = x + ux * sub, nz = z + uz * sub;
      const fromY = hw.height(x, z);
      // Into a square not yet indexed its pieces are not solid: ask for it and wait; off the planet it is a wall.
      if (!field.indexedAt(nx, nz)) {
        this.waited = field.request(nx, nz);
        break;
      }
      const room = roomAt(field, w, id, nx, nz, fromY, x, z);
      if (room === WALL || (room === PIECE && !glance)) break;
      if (room === PIECE) {
        const small = metH < RL.glance[0] * h, most = small ? 90 : RL.glance[1];
        // Downhill here: the side whose turn goes more down the fall line is tried first.
        const gx = hw.height(x + 0.5, z) - hw.height(x - 0.5, z), gz = hw.height(x, z + 0.5) - hw.height(x, z - 0.5);
        const side = uz * gx - ux * gz >= 0 ? 1 : -1;
        let found = false;
        for (let deg = 15; deg <= most && !found; deg += 15) for (let t = 0; t < 2 && !found; t++) {
          const a = ((t ? -side : side) * deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
          const tx = ux * c - uz * s, tz = ux * s + uz * c, ax = x + tx * sub, az = z + tz * sub;
          if (!field.indexedAt(ax, az) || roomAt(field, w, id, ax, az, fromY, x, z) !== FREE) continue;
          ux = tx;
          uz = tz;
          nx = ax;
          nz = az;
          found = true;
        }
        if (!found) break;
        this.small ||= small;
      }
      x = nx;
      z = nz;
      moved += sub;
    }
    this.dirX = ux;
    this.dirZ = uz;
    if (moved <= 0) return 0;
    turn(q, uz, -ux, moved / r);
    // Quiet: the renderer follows it each step, the rest hear of it once, when it settles.
    field.move(id, x, z, q, true);
    return moved;
  }
}
