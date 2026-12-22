import { TUNING as T } from '../data/tuning';
import type { Solidity } from '../game/player';
import type { DecorField } from './field';
import { KINDS } from './kinds';
import { H, KIND_AT, LIFT, R, X, Y, Z } from './shape';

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
  if (!field.locate(id)) return false;
  const r = field.arr[field.off + R], h = field.arr[field.off + H], y = field.world.height(x, z);
  if (y - fromY > RL.rise * r) return false;
  if (meets(field, w, x, y - 0.3, z) <= 0) return false;
  for (let j = 0; j < 16; j += 2) {
    // Over the ground at each point of its rim, so a slope it lies on is not a wall.
    const px = x + RIM[j] * r * 0.95, pz = z + RIM[j + 1] * r * 0.95, gy = field.world.height(px, pz);
    if (meets(field, w, px, gy + 0.1, pz) > 0 || meets(field, w, px, gy + h * 0.6, pz) > 0) return false;
  }
  // Coming from (x0, z0): a neighbour it already touches only blocks a step towards it.
  if (field.overlapsCloser(x0, z0, x, z, r, id, Math.max(D.step, h))) return false;
  const b = w.body;
  return !(b && b.y < y + h && b.y + O.height > y && Math.hypot(b.x - x, b.z - z) < r + O.radius);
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
      if (d < 1e-6 || (ox * dx + oz * dz) / d < 0.3 || (py >= a[o + Y] + a[o + H] - 0.1 && d < a[o + R] + O.radius && py > field.world.height(px, pz) + 0.15)) continue;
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
      const got = want > 0 ? this.slide(field, w, l.id, l.vx * dt, l.vz * dt, l.q) : 0;
      l.dist += got;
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

  /** Moves a piece by (mx, mz) in RL.step steps while each has room, tumbling it; returns the distance moved. */
  private slide(field: DecorField, w: RollWorld, id: number, mx: number, mz: number, q: [number, number, number, number]): number {
    if (!field.locate(id)) return 0;
    const len = Math.hypot(mx, mz), n = Math.max(1, Math.ceil(len / RL.step)), r = field.arr[field.off + R];
    let x = field.arr[field.off + X], z = field.arr[field.off + Z], moved = 0;
    for (let k = 0; k < n; k++) {
      const nx = x + mx / n, nz = z + mz / n, fromY = field.world.height(x, z);
      // Into a square not yet indexed its pieces are not solid: ask for it and wait; off the planet it is a wall.
      if (!field.indexedAt(nx, nz)) {
        this.waited = field.request(nx, nz);
        break;
      }
      if (!rollRoom(field, w, id, nx, nz, fromY, x, z)) break;
      x = nx;
      z = nz;
      moved += len / n;
    }
    if (moved <= 0) return 0;
    turn(q, mz / len, -mx / len, moved / r);
    // Quiet: the renderer follows it each step, the rest hear of it once, when it settles.
    field.move(id, x, z, q, true);
    return moved;
  }
}
