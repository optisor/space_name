import { TUNING as T } from '../data/tuning';
import { enginePush, type Flight, type FlightInput, type FlightWorld } from './flight';
import type { Mark, ShipState } from './shipState';

const A = T.flight.auto;
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** What the autopilot asks of the game round it: how the ground lies, and where a ship could stand. */
export interface PilotWorld extends FlightWorld {
  size: number;
  clear(x: number, z: number): boolean;
  cargoKg(): number;
}
export type PilotMode = 'fast' | 'save';

/**
 * The lander's autopilot (cargo launcher design): it holds the same keys a player does. Up to the mothership, or down
 * to the place chosen: over it first, well clear of what stands about, then straight down. Falling long and braking
 * late is both quick and cheap; `fast` leans and burns harder for the way across and all the way up, `save` coasts.
 */
export class ShuttlePilot {
  readonly keys: FlightInput = { engine: false, forward: 0, right: 0, left: 0 };
  /** Where it means to land, or null on the way up. */
  goal: { x: number; z: number; yaw?: number } | null = null;
  private looked = false;
  /** Over its place and on the last way down. */
  private last = false;

  constructor(public mode: PilotMode, state: ShipState, w: PilotWorld) {
    if (state.leg.kind === 'descent') this.goal = this.pick(state, w);
  }

  /** A base's mark by the place chosen; else the nearest spot there a ship can stand on. */
  private pick(state: ShipState, w: PilotWorld): Mark | { x: number; z: number } | null {
    const leg = state.leg;
    if (leg.kind !== 'descent') return null;
    const out = state.spec.footOut, mark = state.marks.find((m) => Math.hypot(m.x - leg.x, m.z - leg.z) < 30);
    if (mark && steep(w, mark.x, mark.z, out) <= A.slope * 1.5) return mark;
    let best = { x: leg.x, z: leg.z }, least = Infinity;
    for (let r = 0; r <= A.search; r += 4) for (let i = 0, n = r ? 10 : 1; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r, x = leg.x + Math.cos(a) * r, z = leg.z + Math.sin(a) * r;
      if (x < 15 || z < 15 || x > w.size - 15 || z > w.size - 15 || !w.clear(x, z)) continue;
      const s = steep(w, x, z, out);
      if (s <= A.slope) return { x, z };
      if (s < least) {
        least = s;
        best = { x, z };
      }
    }
    return best;
  }

  /** The keys for now. */
  fly(f: Flight, state: ShipState, w: PilotWorld): FlightInput {
    const k = this.keys;
    k.left = 0;
    if (this.goal) this.down(f, state, w);
    else this.up(f, w);
    return k;
  }

  private up(f: Flight, w: PilotWorld): void {
    const h = f.y - w.ground(f.x, f.z, f.y), g = w.gravity;
    this.lean(f, w, -f.vx * 0.4, -f.vz * 0.4, 0.2);
    // Fast burns all the way; saving coasts up the last of it, still quick enough to get away.
    this.keys.engine = this.mode === 'fast' || f.vy < Math.sqrt((T.escape.minClimb + 2) ** 2 + 2 * g * Math.max(0, T.escape.altitude + 2 - h));
  }

  private down(f: Flight, state: ShipState, w: PilotWorld): void {
    let t = this.goal!, dx = t.x - f.x, dz = t.z - f.z, d = Math.hypot(dx, dz);
    // The ground is known finely only near by: one more look at the place from there.
    if (!this.looked && d < A.look) {
      this.looked = true;
      t = this.goal = this.pick(state, w) ?? t;
      dx = t.x - f.x; dz = t.z - f.z;
      d = Math.hypot(dx, dz);
    }
    const S = f.spec, g = w.gravity, fast = this.mode === 'fast', floorAt = w.ground(t.x, t.z, this.last ? f.y : 1e4), h = f.y - floorAt;
    if (!this.last) this.last = d < A.over && f.side() < 0.4;
    const push = enginePush(f.spec, g, w.cargoKg()), brake = A.brake * (push * 0.93 - g);
    let sink: number;
    if (this.last) {
      // What it falls while its engine wakes is not there to brake in.
      const wakes = S.habit.up > 0.5 ? Math.max(0, -f.vy) * S.habit.up * 0.5 : 0;
      sink = Math.min(A.fall, Math.sqrt(A.touch ** 2 + 2 * brake * Math.max(0, h - 3 - wakes)));
      // Blown off it near the ground: it waits till it is back over it.
      if (d > A.over * 1.6 && h > 4) sink = 0;
    } else {
      // Over everything between here and there.
      let top = floorAt;
      for (let i = 0; i < 12; i++) top = Math.max(top, w.ground(f.x + (dx * i) / 12, f.z + (dz * i) / 12, 1e4));
      const over = f.y - top - A.clear;
      sink = over > 0 ? Math.min(A.fall, Math.sqrt(2 * brake * over)) : Math.max(-8, over * 0.3);
    }
    // An engine that wakes and dies slowly is let go and called early: how fast it will fall by then.
    const vy = falls(f, push, g);
    // Across: no faster than it can stop from by leaning.
    const v = Math.min(fast ? A.across[0] : A.across[1], d * 0.35, Math.sqrt(2 * 0.2 * g * d)), q = d > 1e-6 ? v / d : 0;
    const ex = dx * q - f.vx, ez = dz * q - f.vz, off = Math.hypot(ex, ez), gain = h < 25 ? 0.6 : 0.5;
    const late = vy < -sink * 0.85;
    const most = this.last && h < 15 ? 0.18 : late ? 0.35 : fast ? 0.75 : 0.45;
    const lined = this.lean(f, w, ex * gain, ez * gain, most);
    // Nothing moves it across while the engine is off: it burns for that too, once it leans the right way.
    this.keys.engine = vy < -sink || (lined && (S.habit.most === undefined || vy < 3) && (this.last ? h > 6 && off > 0.5 : off > (fast ? 2 : 3.5) + v * 0.15));
    const yaw = (t as Partial<Mark>).yaw;
    if (yaw !== undefined && !(this.last && h < 15)) {
      const turn = Math.atan2(Math.sin(yaw - f.yaw), Math.cos(yaw - f.yaw));
      this.keys.left = Math.abs(turn) < 0.01 ? 0 : clamp(turn / f.spec.turnRate, -0.5, 0.5);
    }
  }

  /** Leans to be pushed this way along the ground (m/s²), against the wind; true once it nearly does. */
  private lean(f: Flight, w: PilotWorld, ax: number, az: number, most: number): boolean {
    const S = f.spec, g = w.gravity, sy = Math.sin(f.yaw), cy = Math.cos(f.yaw), blow = (T.flight.wind * S.mass) / (S.mass + w.cargoKg());
    ax -= w.wind.x * blow;
    az -= w.wind.z * blow;
    // Against what a swinging load pulls it with.
    ax -= -sy * f.load.pullF + cy * f.load.pullR;
    az -= -cy * f.load.pullF - sy * f.load.pullR;
    const a = Math.hypot(ax, az), k = a > 1e-6 ? Math.min(most, (S.habit.most ?? Infinity) * 0.95, Math.atan(a / g)) / a : 0;
    const df = (-sy * ax - cy * az) * k - f.tiltF, dr = (cy * ax - sy * az) * k - f.tiltR;
    // One that goes on leaning is slowed as hard as it was sped up.
    const K = S.habit.keeps, key = (d: number, spin: number) => K ? clamp(((clamp(d * 1.8, -0.6, 0.6) - spin) * 6 * K) / S.tiltRate, -1, 1) : clamp(((d - spin * S.turnEase) * 3) / S.tiltRate, -1, 1);
    this.keys.forward = key(df, f.spinF);
    this.keys.right = key(dr, f.spinR);
    return Math.hypot(df, dr) < 0.15;
  }
}

/**
 * m/s an engine that is slow to wake and to die still takes it to, whatever the key does now: up while it burns on over
 * what holds the ship, down until it is there. One that is quick: as it rises now.
 */
export function falls(f: Flight, push: number, g: number): number {
  const { up, down } = f.spec.habit, over = f.throttle - g / push;
  if (up + down < 0.9) return f.vy;
  return f.vy + ((over > 0 ? down : -up) * push * over * over) / 2;
}

/** Degrees the ground slopes at most under a ship with its feet this far out. */
function steep(w: PilotWorld, x: number, z: number, out: number): number {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI) / 4, r = i === 8 ? 0 : out, y = w.ground(x + Math.cos(a) * r, z + Math.sin(a) * r, 1e4);
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  return (Math.atan((hi - lo) / (2 * out)) * 180) / Math.PI;
}
