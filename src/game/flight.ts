import { TUNING as T } from '../data/tuning';
import type { ShipSpec } from '../data/ships';
import type { Vec3 } from '../voxel/solidity';

const F = T.flight, L = T.landing;
const DEG = Math.PI / 180;

/** The keys held: the engine, and -1, 0 or 1 of tilting forward and right and of turning left. */
export interface FlightInput { engine: boolean; forward: number; right: number; left: number }
export const NO_FLIGHT_INPUT: Readonly<FlightInput> = { engine: false, forward: 0, right: 0, left: 0 };

/**
 * The world as a flying ship meets it. `solid` is over 0 in ground, buildings and rocks (NaN where not loaded);
 * `ground` is the height of what stands under a point; `wind` is m/s² on a person, as on foot.
 */
export interface FlightWorld {
  gravity: number;
  /** Whether the air slows a ship. */
  air: boolean;
  wind: { x: number; z: number };
  solid(x: number, y: number, z: number): number;
  ground(x: number, z: number, y: number): number;
}

export type Verdict = 'safe' | 'hard' | 'wreck';
/** A touchdown: m/s down and sideways, degrees of tilt and of ground slope, and what came of it. */
export interface Touch { down: number; side: number; tilt: number; slope: number; verdict: Verdict }

/** What a touchdown does (flight design, "Touching down"); `legs`: how much harder a one its legs take. */
export function judge(down: number, side: number, tilt: number, slope: number, legs = 1): Verdict {
  if (slope > L.maxSlope * legs || down > L.hardDown * legs || side > L.hardSide * legs || tilt > L.hardTilt * legs) return 'wreck';
  return down > L.maxDown * legs || side > L.maxSide * legs || tilt > L.maxTilt * legs ? 'hard' : 'safe';
}

/** m/s² the engine gives with `cargoKg` in the hold. */
export const enginePush = (s: ShipSpec, gravity: number, cargoKg: number): number =>
  (Math.max(s.engine.min, s.engine.perG * gravity) * s.mass) / (s.mass + Math.max(0, cargoKg));

/** Seconds of engine a trip up takes: burn, then coast to the escape height still climbing fast enough. */
function upSeconds(s: ShipSpec, g: number, cargoKg: number): number {
  const net = enginePush(s, g, cargoKg) - g;
  const v = Math.sqrt((T.escape.minClimb ** 2 + 2 * g * T.escape.altitude) / (1 + g / net));
  return v / net;
}
/** Seconds of engine a careful way down takes: carrying the ship's weight for most of it. */
const downSeconds = (s: ShipSpec, g: number, cargoKg: number): number => (F.descentSeconds * g) / enginePush(s, g, cargoKg);

/** Seconds of engine in a full tank: a careful trip down and up with a half-full hold takes `tripShare` of it. */
export function tankSeconds(s: ShipSpec, gravity: number): number {
  const half = s.holdKg / 2;
  return (s.tank * (upSeconds(s, gravity, half) * F.upCare + downSeconds(s, gravity, half))) / F.tripShare;
}

/** Share of the tank it takes to get away, with some to spare. */
export const fuelToLeave = (s: ShipSpec, gravity: number, cargoKg: number): number =>
  Math.min(1, ((upSeconds(s, gravity, cargoKg) + Math.max(0, s.habit.up + s.habit.down - 2 * F.spool) / 2) * F.leaveSpare) / tankSeconds(s, gravity));

/** Share of the tank a way down must start with: a careful one's, with some to spare. */
export const fuelToLand = (s: ShipSpec, gravity: number, cargoKg: number): number =>
  Math.min(1, (downSeconds(s, gravity, cargoKg) * F.landSpare) / tankSeconds(s, gravity));

/** The feet, then points round the hull that hit things: x, height and z in the ship's frame. */
function probesOf(s: ShipSpec): Float64Array {
  const out: number[] = [], d = s.footOut * Math.SQRT1_2;
  for (const [x, z] of [[d, d], [-d, d], [-d, -d], [d, -d]]) out.push(x, 0, z);
  const S = s.shape;
  out.push(0, S.flame[0], 0, 0, s.height, 0);
  // Round the widest of each section but the engine's bell and the tip.
  for (const [y0, y1, r0, r1] of S.body.slice(1, -1)) for (let i = 0; i < 4; i++) out.push(Math.cos((i * Math.PI) / 2) * Math.max(r0, r1) * 0.97, (y0 + y1) / 2, Math.sin((i * Math.PI) / 2) * Math.max(r0, r1) * 0.97);
  for (const [x, z, y0, y1, r] of S.pods) {
    const k = 1 + r / Math.hypot(x, z);
    out.push(x * k, y0, z * k, x * k, y1, z * k);
  }
  return new Float64Array(out);
}
const FEET = 4;

/**
 * A ship in the air (flight design, "Flying"). Its point is on the ground between its feet; straight ahead is
 * (−sin yaw, −cos yaw), as for the player. `tiltF` and `tiltR` are how far it leans forward and right, rad. Nothing
 * steadies it: a key turns it only while held, and it stays as it was left.
 */
export class Flight {
  x = 0; y = 0; z = 0;
  vx = 0; vy = 0; vz = 0;
  yaw = 0; tiltF = 0; tiltR = 0;
  /** rad/s it leans ahead, to the right, and turns at. */
  spinF = 0; spinR = 0; private spinY = 0;
  /** How much each spin is still changing, -1 to 1 of its rate: what the small jets show. */
  readonly steer = { f: 0, r: 0, y: 0 };
  /** The engine, 0 to 1: it takes a moment to come up. */
  throttle = 0;
  /** Share of the tank left. */
  fuel = 1;
  /** On its feet: it rests until the engine lifts it. */
  landed = true;
  /** The last touchdown. */
  readonly touch: Touch = { down: 0, side: 0, tilt: 0, slope: 0, verdict: 'safe' };
  private readonly probes: Float64Array;
  private readonly p = { x: 0, y: 0, z: 0 };

  /** Where a swinging load hangs off its middle, ahead and right, m, and what it pulls the ship with now, m/s² (Habit.sway). */
  readonly load = { f: 0, r: 0, pullF: 0, pullR: 0 };
  private loadF = 0; private loadR = 0;

  /** 1/s it rights itself at by the pilot's hand. */
  help = 0;

  constructor(readonly spec: ShipSpec) {
    this.probes = probesOf(spec);
  }

  /** Puts it down at rest. */
  rest(at: Vec3, yaw: number): void {
    this.x = at.x; this.y = at.y; this.z = at.z;
    this.yaw = yaw;
    this.stop();
    this.tiltF = this.tiltR = 0;
    this.landed = true;
  }

  private stop(): void {
    this.vx = this.vy = this.vz = this.spinF = this.spinR = this.spinY = this.throttle = 0;
    this.steer.f = this.steer.r = this.steer.y = 0;
    this.load.f = this.load.r = this.load.pullF = this.load.pullR = this.loadF = this.loadR = 0;
  }

  /** Radians off upright. */
  tilt(): number {
    return Math.hypot(this.tiltF, this.tiltR);
  }
  /** m/s along the ground. */
  side(): number {
    return Math.hypot(this.vx, this.vz);
  }

  /** A point of the ship's frame (x right, z back at yaw 0) in the world. */
  toWorld(lx: number, ly: number, lz: number, out: Vec3): Vec3 {
    const a = this.tilt();
    let x = lx, y = ly, z = lz;
    if (a > 1e-9) {
      // Turned by `a` about the level axis square to the lean (its direction: right by tiltR, ahead by tiltF).
      const dx = this.tiltR / a, dz = -this.tiltF / a, c = Math.cos(a), s = Math.sin(a), along = lx * dx + lz * dz;
      const to = along * c + ly * s;
      y = ly * c - along * s;
      x = lx + (to - along) * dx;
      z = lz + (to - along) * dz;
    }
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    out.x = this.x + x * c + z * s;
    out.y = this.y + y;
    out.z = this.z - x * s + z * c;
    return out;
  }

  /** Slope of the ground under its feet, degrees; its middle's height goes into `out.y` and the lean to lie on it into x (right) and z (ahead), rad. */
  slope(w: FlightWorld, out: Vec3): number {
    const d = this.spec.footOut * Math.SQRT1_2, c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    let a = 0, b = 0, sum = 0;
    for (const sx of SIGNS) for (const sz of SIGNS) {
      const lx = sx * d, lz = sz * d, h = w.ground(this.x + lx * c + lz * s, this.z - lx * s + lz * c, this.y);
      sum += h;
      a += sx * h;
      b += sz * h;
    }
    a /= 4 * d;
    b /= 4 * d;
    out.x = -Math.atan(a);
    out.y = sum / 4;
    out.z = Math.atan(b);
    return Math.atan(Math.hypot(a, b)) / DEG;
  }

  /**
   * Flies on by dt. Returns the touchdown when it came down (it then rests, wrecked or not), else null. On its feet it
   * stays until the engine carries its weight.
   */
  step(dt: number, input: Readonly<FlightInput>, w: FlightWorld, cargoKg: number): Touch | null {
    const steps = Math.max(1, Math.ceil(Math.max(dt / F.step, (Math.hypot(this.vx, this.vy, this.vz) * dt) / F.reach)));
    for (let i = 0; i < steps; i++) {
      const t = this.sub(dt / steps, input, w, cargoKg);
      if (t) return t;
    }
    return null;
  }

  private sub(dt: number, input: Readonly<FlightInput>, w: FlightWorld, cargoKg: number): Touch | null {
    const S = this.spec, H = S.habit, want = input.engine && this.fuel > 0 ? 1 : 0;
    this.throttle += Math.max(-dt / H.down, Math.min(dt / H.up, want - this.throttle));
    if (this.fuel <= 0) this.throttle = 0;
    this.fuel = Math.max(0, this.fuel - (this.throttle * dt) / tankSeconds(S, w.gravity));
    const push = enginePush(S, w.gravity, cargoKg) * this.throttle;
    if (this.landed) {
      // Leaning on a slope it lifts with less: off too soon, it would sink back and lose its engine again.
      if (push * Math.cos(this.tilt()) <= w.gravity) return null;
      this.landed = false;
    }
    const ease = Math.min(1, dt / S.turnEase);
    // Bought steering help, or a pilot's hand, which is lighter.
    const steady = Math.max(S.steady ? F.steady : 0, this.help, H.rights ?? 0);
    const right = (key: number, lean: number) => (key || !steady ? key * S.tiltRate : Math.max(-S.tiltRate, Math.min(S.tiltRate, -lean * steady)));
    const toF = right(input.forward, this.tiltF), toR = right(input.right, this.tiltR), toY = input.left * S.turnRate;
    if (H.keeps) {
      this.spinF = this.keep(this.spinF, input.forward, toF, H.keeps, dt, steady > 0);
      this.spinR = this.keep(this.spinR, input.right, toR, H.keeps, dt, steady > 0);
    } else {
      this.spinF += (toF - this.spinF) * ease;
      this.spinR += (toR - this.spinR) * ease;
    }
    this.spinY += (toY - this.spinY) * ease;
    const share = (d: number, rate: number) => (this.fuel > 0 ? Math.max(-1, Math.min(1, d / rate)) : 0);
    this.steer.f = H.keeps ? share(input.forward, 1) : share(toF - this.spinF, S.tiltRate);
    this.steer.r = H.keeps ? share(input.right, 1) : share(toR - this.spinR, S.tiltRate);
    this.steer.y = share(toY - this.spinY, S.turnRate);
    this.tiltF += this.spinF * dt;
    this.tiltR += this.spinR * dt;
    this.yaw += this.spinY * dt;
    let a = this.tilt();
    const most = H.most ?? F.maxTilt;
    if (a > most) {
      this.tiltF *= most / a;
      this.tiltR *= most / a;
      a = most;
      // Against the stop there is nothing left to go on.
      if (H.keeps) this.spinF = this.spinR = 0;
    }
    const s = a > 1e-9 ? Math.sin(a) / a : 1, f = this.tiltF * s, r = this.tiltR * s;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), drag = w.air ? F.drag : 0;
    // A loaded ship is pushed about less.
    const k = (F.wind * S.mass) / (S.mass + cargoKg);
    if (H.sway) {
      this.swing(dt, push * f, push * r, (H.sway * cargoKg) / S.holdKg);
      const { pullF, pullR } = this.load;
      this.vx += (-sy * pullF + cy * pullR) * dt;
      this.vz += (-cy * pullF - sy * pullR) * dt;
    }
    this.vx += (push * (-sy * f + cy * r) + w.wind.x * k - this.vx * drag) * dt;
    this.vy += (push * Math.cos(a) - w.gravity - this.vy * drag) * dt;
    this.vz += (push * (-cy * f - sy * r) + w.wind.z * k - this.vz * drag) * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
    return this.meet(w);
  }

  /** A lean that goes on when the key is let go: the key only speeds it up or slows it. With steering help it comes to rest, later than others. */
  private keep(spin: number, key: number, to: number, s: number, dt: number, helped: boolean): number {
    const R = this.spec.tiltRate;
    if (key) return Math.max(-R, Math.min(R, spin + (key * R * dt) / s));
    return helped ? spin + (to - spin) * Math.min(1, dt / (s * 1.6)) : spin;
  }

  /** The load hangs back when the ship is pushed (m/s² ahead and right), swings on when it is not, and pulls it along. */
  private swing(dt: number, aF: number, aR: number, k: number): void {
    const L = this.load, W = F.sway;
    if (k <= 0) return;
    this.loadF += (-aF * W.lag - L.f * W.back - this.loadF * W.still) * dt;
    this.loadR += (-aR * W.lag - L.r * W.back - this.loadR * W.still) * dt;
    L.f += this.loadF * dt;
    L.r += this.loadR * dt;
    L.pullF = L.f * k;
    L.pullR = L.r * k;
  }

  /** What it runs into: its feet come down on the ground, its hull breaks on anything. */
  private meet(w: FlightWorld): Touch | null {
    const P = this.probes;
    let feet = false, hull = false;
    for (let i = 0; i < P.length && !hull; i += 3) {
      const p = this.toWorld(P[i], P[i + 1], P[i + 2], this.p);
      if (!(w.solid(p.x, p.y, p.z) > 0)) continue;
      // A foot against something well over it has run into a wall.
      if (i < FEET * 3 && !(w.solid(p.x, p.y + F.wall, p.z) > 0)) feet = true;
      else hull = true;
    }
    // Rising clear of what it stood on is no touchdown.
    if (!hull && (!feet || this.vy > 0)) return null;
    const t = this.touch, speed = Math.hypot(this.vx, this.vy, this.vz);
    t.down = Math.max(0, -this.vy);
    t.side = this.side();
    t.tilt = this.tilt() / DEG;
    t.slope = this.slope(w, this.p);
    t.verdict = hull && !feet ? (speed > L.maxDown ? 'wreck' : 'hard') : judge(t.down, t.side, t.tilt, t.slope, this.spec.legs);
    // The hull against a wall in the air: a slow bump throws it back, anything more breaks it.
    if (hull && !feet && t.verdict === 'hard') {
      this.x -= this.vx * F.step * 2;
      this.y -= this.vy * F.step * 2;
      this.z -= this.vz * F.step * 2;
      this.vx *= -0.3;
      this.vy *= -0.3;
      this.vz *= -0.3;
      return null;
    }
    this.stop();
    this.landed = true;
    return t;
  }
}
const SIGNS = [-1, 1] as const;

/** Away: high enough over the ground, and climbing fast enough (flight design, "Up"). */
export const escaped = (height: number, climb: number): boolean => height >= T.escape.altitude && climb >= T.escape.minClimb;
