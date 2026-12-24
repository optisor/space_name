import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import { MAIN_ID, posAt, velAt } from './system';
import type { Hands, Voyage } from './voyage';

const V = T.voyage;

/** The push she needs against the target: a unit direction in space (world frame) and its size in km/s. */
export interface Need { dir: THREE.Vector3; size: number }

/** km/s: with less than this to push she is on course. */
export const ON_COURSE: number = V.onCourse;

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), G = new THREE.Vector3(), U = new THREE.Vector3(), Q = new THREE.Quaternion();

/** What she lacks of the way she should be going, closing on the target at `cruise` km/s at most and round any world in the way. */
export function need(y: Voyage, cruise: number, out: Need = { dir: new THREE.Vector3(), size: 0 }): Need {
  const to = y.target;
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
  const room = Math.max(0, d - to.cap * 0.75), want = Math.min(cruise, Math.sqrt(2 * y.push * 0.62 * room) + to.capV * 0.5);
  out.dir.copy(U).setLength(want).sub(C.subVectors(y.v, B));
  out.size = out.dir.length();
  out.dir.normalize();
  return out;
}

/** km/s she should be closing on the target at, at most: fast, or saving fuel. */
export function cruiseOf(y: Voyage, mode: 'fast' | 'save'): number {
  const fast = V.cruise[y.target.id === MAIN_ID ? 1 : 0];
  return mode === 'fast' ? fast : fast * V.saveShare;
}

const turn = (v: number) => (Math.abs(v) < 0.03 ? 0 : Math.max(-1, Math.min(1, v * 3)));

/** Flies the mothership with nothing but her keys: turns her nose to where she should push, and pushes. */
export class Autopilot {
  private readonly hands: Hands = { engine: false, pitch: 0, yaw: 0, roll: 0, side: 0, up: 0, back: false };
  private readonly lack: Need = { dir: new THREE.Vector3(), size: 0 };
  constructor(public mode: 'fast' | 'save') {}

  protected cruise(y: Voyage): number {
    return cruiseOf(y, this.mode);
  }

  /** The keys it holds now: the same object every time. */
  look(y: Voyage): Hands {
    const k = this.hands, { dir, size } = need(y, this.cruise(y), this.lack);
    // The push she needs, in her frame.
    const w = dir.applyQuaternion(Q.copy(y.q).invert()).normalize();
    k.engine = size > (k.engine ? 0.015 : ON_COURSE) && w.z < -0.985;
    k.yaw = size < 0.04 ? 0 : w.z > 0.9 ? 1 : turn(-w.x + (w.z > 0 ? -Math.sign(w.x || 1) : 0));
    k.pitch = size < 0.04 ? 0 : turn(w.y);
    return k;
  }
}
