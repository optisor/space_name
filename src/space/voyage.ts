import * as THREE from 'three';
import { HER_MOST, herFrame, NO_STEPS, type HerFrame } from '../data/prices';
import { TUNING as T } from '../data/tuning';
import { accel, ahead, burnOf, coast, newAhead, reach, type Ahead } from './orbit';
import { bodyOf, makeBodies, orbitR, posAt, STATION_ID, velAt, type Body } from './system';

const V = T.voyage;
export type Mode = 'dock' | 'fly' | 'arrive' | 'orbit';

/** What a frame of flying is asked for: each −1, 0 or 1, and the engine on or off. */
export interface Hands { engine: boolean; pitch: number; yaw: number; roll: number; side: number; up: number; back: boolean }
export const NO_HANDS: Readonly<Hands> = { engine: false, pitch: 0, yaw: 0, roll: 0, side: 0, up: 0, back: false };

/** As it is saved. `at`: the world she circles, or the station; `safe`: where she was last, for a ship that was lost. */
export interface VoyageRecord {
  mode: 'dock' | 'fly' | 'orbit';
  at: string;
  target: string;
  fuel: number;
  p: [number, number, number];
  v: [number, number, number];
  q: [number, number, number, number];
  tug: number | null;
  safe: { at: string; fuel: number };
}

/** Something to be told: she arrived, she hit a world, the tug brought her home, the clock is normal again. */
export type VoyageEvent = { kind: 'arrived'; at: Body } | { kind: 'hit'; at: Body } | { kind: 'tug' } | { kind: 'fast'; at: Body } | { kind: 'slow' };

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
const ZERO = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const ease = (k: number) => k * k * (3 - 2 * k);

/**
 * The mothership under way (space flight design, part 2): docked at the station, flying free under every pull there is,
 * on her way into orbit or to the dock by herself, or in orbit. Distances in km; her nose is −z.
 */
export class Voyage {
  readonly bodies: Body[];
  mode: Mode = 'dock';
  at: Body;
  target: Body;
  /** t in her tank. */
  fuel: number = V.fuel;
  readonly p = new THREE.Vector3();
  readonly v = new THREE.Vector3();
  readonly q = new THREE.Quaternion();
  private readonly rate = new THREE.Vector3();
  /** Times as fast as normal the clock runs. */
  warp = 1;
  /** s until the tug has her, or null. */
  tug: number | null = null;
  safe: { at: string; fuel: number };
  burning = false;
  /** 0 to 1 of the way into orbit or to the dock. */
  played = 0;
  /** The way ahead with the engine off. */
  readonly way: Ahead = newAhead();
  private sinceLook = Infinity;
  private sinceFast = Infinity;
  /** Worlds she just left: they do not catch her again until she was away. */
  private readonly left = new Set<Body>();
  private readonly p0 = new THREE.Vector3();
  private readonly q0 = new THREE.Quaternion();
  /** The side of the world she came in from, and how far round it she is. */
  private readonly side = new THREE.Vector3(1, 0, 0);
  private round = 0;

  /** `cargo`: t in her hold now. */
  constructor(extra: readonly string[], private readonly cargo: () => number, public time = 0, public frame: HerFrame = herFrame(NO_STEPS())) {
    this.bodies = makeBodies(extra);
    this.at = this.station;
    this.target = bodyOf(this.bodies, 'moon-1001')!;
    this.fuel = frame.tank;
    this.safe = { at: STATION_ID, fuel: this.fuel };
    this.rest();
  }

  /** She was made better at the station: a bigger tank is full. */
  fit(frame: HerFrame): void {
    this.frame = frame;
    if (this.mode === 'dock') this.fuel = this.safe.fuel = frame.tank;
  }

  get station(): Body {
    return bodyOf(this.bodies, STATION_ID)!;
  }
  get weight(): number {
    return V.dry + this.cargo() + this.fuel;
  }
  /** km/s² the engine gives now, and km/s the tank is still good for. */
  get push(): number {
    return accel(this.weight, this.frame.push);
  }
  get reach(): number {
    return reach(this.cargo(), this.fuel);
  }

  /** Puts her at the station or round a world, at rest there. */
  place(id: string): void {
    this.at = bodyOf(this.bodies, id) ?? this.station;
    this.mode = this.at.R ? 'orbit' : 'dock';
    this.target = this.at.R ? this.station : this.target === this.at ? bodyOf(this.bodies, 'moon-1001')! : this.target;
    if (!this.at.R) this.fuel = this.frame.tank;
    this.tug = null;
    this.safe = { at: this.at.id, fuel: this.fuel };
    this.rest();
  }

  private rest(): void {
    this.warp = 1;
    this.burning = false;
    this.rate.set(0, 0, 0);
    this.left.clear();
    this.hold();
  }

  /** Where she is on her circle or at the dock, at this moment. */
  private hold(): void {
    const b = this.at;
    posAt(b, this.time, this.p);
    if (b.R) {
      this.circle(A, B);
      this.p.add(A);
      velAt(b, this.time, this.v).addScaledVector(B, Math.sqrt(b.mu / orbitR(b)));
      this.face(B, this.q);
    } else {
      velAt(b, this.time, this.v);
      this.face(this.v, this.q);
    }
  }

  private circle(at: THREE.Vector3, along: THREE.Vector3): void {
    const c = Math.cos(this.round), s = Math.sin(this.round), x = this.side.x, z = this.side.z, r = orbitR(this.at);
    at.set((x * c - z * s) * r, 0, (z * c + x * s) * r);
    along.set(-x * s - z * c, 0, -z * s + x * c);
  }

  private face(way: THREE.Vector3, out: THREE.Quaternion): void {
    out.setFromRotationMatrix(M.lookAt(ZERO, way, UP));
  }

  /** The clock went on while she stood at the dock or circled. */
  wait(time: number): void {
    this.time = time;
    if (this.mode !== 'fly' && this.mode !== 'arrive') this.hold();
  }

  /** Off the dock, or out of orbit: from now on she flies free. */
  leave(): void {
    if (this.mode !== 'dock' && this.mode !== 'orbit') return;
    this.safe = { at: this.at.id, fuel: this.fuel };
    this.hold();
    // Off the dock tail first.
    if (this.mode === 'dock') this.v.addScaledVector(A.set(0, 0, 1).applyQuaternion(this.q), 0.004);
    this.mode = 'fly';
    this.left.clear();
    this.left.add(this.at);
    this.sinceLook = Infinity;
  }

  /** Back to where she was last safe, after she was lost. */
  back(): void {
    const { at, fuel } = this.safe;
    this.place(at);
    if (this.at.R) this.fuel = this.safe.fuel = fuel;
  }

  setTarget(b: Body): void {
    this.target = b;
    this.sinceLook = Infinity;
  }

  /** The next target, or the one before. */
  next(by: number): void {
    const l = this.bodies, i = l.indexOf(this.target);
    this.setTarget(l[(i + by + l.length) % l.length]);
  }

  faster(): void {
    if (this.mode === 'fly') this.warp = V.warps[(V.warps.indexOf(this.warp) + 1) % V.warps.length];
  }

  callTug(): void {
    if (this.mode === 'fly' && this.tug === null) this.tug = V.tug;
  }

  /** km/s towards the target, and s until she must brake for it: under 0 it is late, and Infinity while she goes away from it. */
  closing(): { speed: number; brake: number } {
    const b = this.target, d = posAt(b, this.time, A).sub(this.p).length() - b.cap * 0.8;
    velAt(b, this.time, B);
    const c = C.subVectors(this.v, B).dot(A.normalize());
    return { speed: c, brake: c < 0.03 ? Infinity : (d - (c * c) / (2 * this.push)) / c };
  }

  /** Whether the way ahead comes near enough to the target to be caught there. */
  get onCourse(): boolean {
    return this.way.near < this.target.cap;
  }

  /** Ends the arriving at once. */
  skip(): void {
    if (this.mode === 'arrive') this.played = 1;
  }

  /** `dt` s of the player's time. Moves the journey's clock on; what happened, or null. */
  step(dt: number, k: Readonly<Hands>): VoyageEvent | null {
    if (this.mode === 'arrive') return this.arriving(dt);
    if (this.mode !== 'fly') return null;
    this.turn(dt, k);
    let say: VoyageEvent | null = null;
    this.burning = k.engine && this.fuel > 0;
    if ((this.burning || k.side || k.up || k.back) && this.warp > 1) this.warp = 1;
    const push = D.set(0, 0, 0), m = this.weight;
    if (this.fuel > 0) {
      push.set(k.side * V.side, k.up * V.side, (k.back ? V.side : 0) - (this.burning ? accel(m, this.frame.push) : 0));
      this.fuel = Math.max(0, this.fuel - (push.length() / accel(m, this.frame.push)) * burnOf(this.frame.push) * dt);
      push.applyQuaternion(this.q);
    }
    for (let left = dt * this.warp; left > 1e-6 && this.mode === 'fly';) {
      const h = Math.min(left, V.step);
      coast(this.bodies, this.p, this.v, this.time, h, push);
      this.time += h;
      left -= h;
      say = this.near(h) ?? say;
    }
    if (this.mode !== 'fly') return say;
    if (this.tug !== null && this.tug <= 0) return this.towed();
    this.sinceLook += dt;
    if (this.sinceLook >= V.lookEvery) {
      this.sinceLook = 0;
      ahead(this.bodies, this.p, this.v, this.time, this.target, V.ahead, this.way);
    }
    if (this.warp > 1 && this.mustSlow()) {
      this.warp = 1;
      say ??= { kind: 'slow' };
    }
    return say;
  }

  private mustSlow(): boolean {
    const out = V.warpOut * this.warp;
    if (this.way.hit && this.way.hitIn < out * 2 && this.tug === null) return true;
    if (this.way.near > this.target.cap * 1.5) return false;
    const b = this.closing().brake;
    return b < out && b > -20;
  }

  private turn(dt: number, k: Readonly<Hands>): void {
    const e = 1 - Math.exp(-dt * V.turnEase), r = this.rate;
    r.x += (k.pitch * V.turn[0] - r.x) * e;
    r.y += (k.yaw * V.turn[0] - r.y) * e;
    r.z += (k.roll * V.turn[1] - r.z) * e;
    this.q.multiply(Q.set((r.x * dt) / 2, (r.y * dt) / 2, (r.z * dt) / 2, 1).normalize()).normalize();
  }

  /** The tug, and every world she may have come to. */
  private near(h: number): VoyageEvent | null {
    if (this.tug !== null) this.tug = Math.max(0, this.tug - h);
    this.sinceFast += h;
    let say: VoyageEvent | null = null;
    for (const b of this.bodies) {
      const d = posAt(b, this.time, A).distanceTo(this.p);
      if (b.R && d < b.R) {
        // The tug is there in time.
        if (this.tug !== null) {
          this.time += this.tug;
          this.tug = 0;
          return this.towed();
        }
        this.burning = false;
        return { kind: 'hit', at: b };
      }
      if (this.left.has(b)) {
        if (d > b.cap * 1.25) this.left.delete(b);
        // Slow and still near: she may turn back to it.
        continue;
      }
      if (d >= b.cap) continue;
      if (velAt(b, this.time, B).distanceTo(this.v) < b.capV) {
        this.arrive(b);
        return null;
      }
      if (b === this.target && this.sinceFast > 3) {
        this.sinceFast = 0;
        say = { kind: 'fast', at: b };
      }
    }
    return say;
  }

  private towed(): VoyageEvent {
    this.place(STATION_ID);
    return { kind: 'tug' };
  }

  private arrive(b: Body): void {
    this.mode = 'arrive';
    this.at = b;
    this.played = 0;
    this.warp = 1;
    this.tug = null;
    this.burning = false;
    this.rate.set(0, 0, 0);
    posAt(b, this.time, A);
    this.p0.subVectors(this.p, A);
    this.q0.copy(this.q);
    this.side.copy(this.p0).setY(0);
    if (this.side.lengthSq() < 1e-6) this.side.set(1, 0, 0);
    this.side.normalize();
    this.round = 0;
  }

  private arriving(dt: number): VoyageEvent | null {
    const b = this.at;
    this.time += dt;
    this.played = Math.min(1, this.played + dt / V.arrive[b.R ? 0 : 1]);
    const k = ease(this.played);
    posAt(b, this.time, A);
    if (b.R) {
      this.round = 1.9 * k;
      this.circle(this.p, B);
      this.p.lerpVectors(this.p0, this.p, Math.min(1, k * 1.35)).add(A);
      this.face(B, Q);
      this.q.copy(this.q0).slerp(Q, Math.min(1, k * 2.5));
      this.burning = this.played > 0.3 && this.played < 0.8;
    } else {
      this.p.copy(this.p0).multiplyScalar((1 - k) ** 2).add(A);
      this.face(velAt(b, this.time, B), Q);
      this.q.copy(this.q0).slerp(Q, k);
    }
    if (this.played < 1) return null;
    this.place(b.id);
    return { kind: 'arrived', at: b };
  }

  toRecord(): VoyageRecord {
    const { p, v, q } = this, coming = this.mode === 'arrive';
    return {
      mode: coming ? (this.at.R ? 'orbit' : 'dock') : (this.mode as 'dock'), at: this.at.id, target: this.target.id, fuel: this.fuel, tug: this.tug,
      p: [p.x, p.y, p.z], v: [v.x, v.y, v.z], q: [q.x, q.y, q.z, q.w], safe: { ...this.safe },
    };
  }

  /** Takes up a saved voyage, or for a journey from before there were any: the world it is at, or the station. */
  load(r: VoyageRecord | null, time: number, planet: string | null): void {
    this.time = time;
    if (!r) return this.place(planet ?? STATION_ID);
    this.fuel = Math.min(this.frame.tank, r.fuel);
    this.target = bodyOf(this.bodies, r.target) ?? this.target;
    if (r.mode !== 'fly') {
      const to = this.target;
      this.place(r.at);
      if (to !== this.at) this.target = to;
      return;
    }
    this.at = bodyOf(this.bodies, r.at) ?? this.station;
    this.mode = 'fly';
    this.warp = 1;
    this.p.fromArray(r.p);
    this.v.fromArray(r.v);
    this.q.fromArray(r.q).normalize();
    this.rate.set(0, 0, 0);
    this.tug = r.tug;
    this.safe = { ...r.safe };
    this.sinceLook = Infinity;
    // One left a moment ago still lets her go.
    this.left.clear();
    if (posAt(this.at, time, A).distanceTo(this.p) < this.at.cap * 1.25) this.left.add(this.at);
  }
}

/** Checks a saved voyage; throws on anything wrong. */
export function voyageRecord(j: unknown): VoyageRecord {
  const o = j as Partial<VoyageRecord> | null, bad = () => new Error('voyage');
  const num = (v: unknown, lo: number, hi: number): number => {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) throw bad();
    return v;
  };
  const list = (v: unknown, n: number, most: number): number[] => {
    if (!Array.isArray(v) || v.length !== n) throw bad();
    return v.map((x) => num(x, -most, most));
  };
  if (!o || typeof o !== 'object' || !['dock', 'fly', 'orbit'].includes(o.mode as string) || typeof o.at !== 'string' || typeof o.target !== 'string') throw bad();
  if (!o.safe || typeof o.safe.at !== 'string') throw bad();
  return {
    mode: o.mode!, at: o.at, target: o.target, fuel: num(o.fuel, 0, HER_MOST.tank), tug: o.tug === null ? null : num(o.tug, 0, V.tug),
    p: list(o.p, 3, 1e7) as [number, number, number], v: list(o.v, 3, 1e4) as [number, number, number], q: list(o.q, 4, 2) as [number, number, number, number],
    safe: { at: o.safe.at, fuel: num(o.safe.fuel, 0, HER_MOST.tank) },
  };
}
