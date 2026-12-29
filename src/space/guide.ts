import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import { MAIN_ID, posAt, velAt, type Body } from './system';
import type { Hands, Voyage } from './voyage';

const V = T.voyage;

/**
 * The push she needs against the target: a unit direction in space (world frame) and its size in km/s. `off`: the world she
 * is being pushed off until she can easily stop again; kept from one look to the next.
 */
export interface Need { dir: THREE.Vector3; size: number; off?: Body | null }

export const NO_FUEL = 'Not enough fuel for the autopilot to get there: fly her yourself, or call the tug (G)';
/** When the tank runs dry under it: it calls the tug, unless one is coming. */
export const OUT_OF_FUEL = 'The tank is empty. The autopilot called the station’s tug: 20 minutes';
export const OUT_OF_FUEL_TUG_COMING = 'The tank is empty, and the autopilot is off. The tug is on its way';

/** km/s: with less than this to push she is on course. */
export const ON_COURSE: number = V.onCourse;

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), G = new THREE.Vector3(), H = new THREE.Vector3(), U = new THREE.Vector3(), Q = new THREE.Quaternion();

/** What she lacks of the way she should be going, closing on the target at `cruise` km/s at most and round any world in the way. */
export function need(y: Voyage, cruise: number, out: Need = { dir: new THREE.Vector3(), size: 0 }): Need {
  const to = y.target, push = pushOf(y);
  posAt(to, y.time, A).sub(y.p);
  const d = A.length();
  velAt(to, y.time, B);
  U.copy(A);
  for (const b of y.bodies) {
    if (b === to || !b.R) continue;
    posAt(b, y.time, G).sub(y.p);
    const along = G.dot(A) / d;
    if (along < 0 || along > d) continue;
    C.copy(A).multiplyScalar(along / d).sub(G);
    const miss = C.length() || 1, clear = b.R * 1.8 + 8;
    if (miss < clear) U.copy(G).addScaledVector(C, clear / miss);
  }
  // Fast while far away, slower near it, so that she can be caught there.
  const room = Math.max(0, d - to.cap * 0.75), want = Math.min(cruise, Math.sqrt(2 * push * 0.62 * room) + to.capV * 0.5);
  // The way she should be going, less what of it would take her into a world.
  out.dir.copy(U).setLength(want).add(B);
  // Twice: what one world's turn takes out may head her at another.
  for (let i = 0; i < 2; i++) for (const b of y.bodies) if (b.R) spare(y, b, push, out.dir);
  out.dir.sub(y.v);
  // Already at the target there is nothing to push; with her on top of it there is no way to point either.
  if (y.isAt(to) || d < 1e-6) out.dir.set(0, 0, 0);
  out.size = out.dir.length();
  out.dir.normalize();
  if (out.off && !keepOff(y, out.off, out, false)) out.off = null;
  const hit = y.way.hit;
  // Another world's danger takes the place of the one held.
  if (hit && hit !== out.off && y.way.hitIn < V.danger && keepOff(y, hit, out, true)) out.off = hit;
  return out;
}

/** km/s² her engine gives her now: none with an empty tank. */
const pushOf = (y: Voyage): number => (y.fuel > 0 ? y.steadyPush : 0);

/**
 * Her way with the engine off ends on `b`, and soon. When she could hardly still stop: out from it, and on round it the way
 * she goes, and true: that holds until she falls at half the speed it began at, though the way no longer `ends` there.
 * While she easily can, the push worked out above stands, as taking it over only holds her back over the world (to fly into
 * it, or be caught by it); but for a world she is not bound for whose end her way is, it is never left too small to be seen.
 */
function keepOff(y: Voyage, b: Body, out: Need, ends: boolean): boolean {
  posAt(b, y.time, G).sub(y.p).negate();
  const r = G.length();
  G.divideScalar(r);
  C.subVectors(y.v, velAt(b, y.time, H));
  const push = pushOf(y), full = Math.max(0.2 * push, push - b.mu / (r * r));
  // Once pushed off, twice the fall counts.
  const fall = Math.max(0, -C.dot(G)) * (out.off === b ? 2 : 1);
  const hardly = fall > 0 && fall * V.guard.turning + (fall * fall) / (2 * full) >= r - b.R;
  if (!hardly && (!ends || b === y.target || out.size > ON_COURSE)) return false;
  C.normalize();
  out.dir.copy(G).add(C.addScaledVector(G, -C.dot(G))).normalize();
  out.size = Math.max(out.size, 2 * ON_COURSE);
  return hardly;
}

/**
 * Takes out of the velocity `go` what would bring her down on `b` faster than she can still stop above it. The target and the
 * world she just left count too: the aim alone does not keep her off them, as they move and pull while she turns round.
 */
function spare(y: Voyage, b: Body, push: number, go: THREE.Vector3): void {
  posAt(b, y.time, G).sub(y.p).negate();
  const r = G.length();
  G.divideScalar(r);
  const down = -C.subVectors(go, velAt(b, y.time, H)).dot(G);
  // What her engine has over its pull, the lag of turning round, and the room left.
  const brake = Math.max(0.2 * push, 0.6 * push - b.mu / (r * r)), lag = brake * V.guard.turning;
  const room = r - b.R * V.guard.floor, most = Math.sign(room) * (Math.sqrt(lag * lag + 2 * brake * Math.abs(room)) - lag);
  if (down > most) go.addScaledVector(G, down - most);
}

/** km/s she should be closing on the target at, at most: fast, or saving fuel. */
export function cruiseOf(y: Voyage, mode: 'fast' | 'save'): number {
  const fast = V.cruise[y.target.id === MAIN_ID ? 1 : 0];
  return mode === 'fast' ? fast : fast * V.saveShare;
}

// Nothing, too, for what is no number: one in her keys would be in her place for good.
const turn = (v: number) => (!(Math.abs(v) >= 0.03) ? 0 : Math.max(-1, Math.min(1, v * 3)));

/** Flies the mothership with nothing but her keys: turns her nose to where she should push, and pushes. */
export class Autopilot {
  private readonly hands: Hands = { engine: false, pitch: 0, yaw: 0, roll: 0, side: 0, up: 0, back: false };
  private readonly lack: Need = { dir: new THREE.Vector3(), size: 0 };
  constructor(public mode: 'fast' | 'save') {}

  /** Why it will not take her to the target, or null: she is there, or the tank is not good for the way. */
  refuse(y: Voyage): string | null {
    if (y.isAt(y.target)) return 'She is already there';
    // What it takes: to stop going the way she goes, a few times its cruise to get going, round and stopped again, and more
    // the further it is.
    const m = this.mode === 'fast' ? 0 : 1, km = posAt(y.target, y.time, A).distanceTo(y.p);
    const takes = Math.min(V.reserveMost[m], velAt(y.target, y.time, B).distanceTo(y.v) + V.reserve[m] * this.cruise(y) + V.reservePerKm * km);
    return y.reach < takes ? NO_FUEL : null;
  }

  protected cruise(y: Voyage): number {
    return cruiseOf(y, this.mode);
  }

  /** The keys it holds now: the same object every time. */
  look(y: Voyage): Hands {
    const k = this.hands, { dir, size } = need(y, this.cruise(y), this.lack);
    // The push she needs, in her frame.
    const w = dir.applyQuaternion(Q.copy(y.q).invert()).normalize();
    const go = size > (k.engine || k.back ? 0.015 : ON_COURSE), back = !!y.frame.habit.back && w.z > 0;
    k.engine = go && w.z < -0.985;
    // One who brakes with a whole engine need not turn round for it.
    k.back = go && back && w.z > 0.985;
    if (back) w.negate();
    k.yaw = size < 0.04 ? 0 : w.z > 0.9 ? 1 : turn(-w.x + (w.z > 0 ? -Math.sign(w.x || 1) : 0));
    k.pitch = size < 0.04 ? 0 : turn(w.y);
    return k;
  }
}
