import * as THREE from 'three';
import { posAt, velAt } from '../../src/space/system';
import type { Hands, Voyage } from '../../src/space/voyage';

const A = new THREE.Vector3(), B = new THREE.Vector3(), W = new THREE.Vector3(), G = new THREE.Vector3(), Q = new THREE.Quaternion(), U = new THREE.Vector3(), C = new THREE.Vector3();

/** Flies the mothership with nothing but her keys: turns her nose to where she should push, and pushes. */
export class KeyPilot {
  readonly hands: Hands = { engine: false, pitch: 0, yaw: 0, roll: 0, side: 0, up: 0, back: false };
  constructor(private readonly cruise = 1.6) {}

  look(y: Voyage): Hands {
    const k = this.hands, to = y.target;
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
    const room = Math.max(0, d - to.cap * 0.75), want = Math.min(this.cruise, Math.sqrt(2 * y.push * 0.62 * room) + to.capV * 0.5);
    // What she lacks of the way she should be going.
    W.copy(U).setLength(want).sub(C.subVectors(y.v, B));
    const lack = W.length();
    W.applyQuaternion(Q.copy(y.q).invert()).normalize();
    k.engine = lack > (k.engine ? 0.015 : 0.05) && W.z < -0.985;
    const turn = (v: number) => (Math.abs(v) < 0.03 ? 0 : Math.max(-1, Math.min(1, v * 3)));
    k.yaw = lack < 0.04 ? 0 : W.z > 0.9 ? 1 : turn(-W.x + (W.z > 0 ? -Math.sign(W.x || 1) : 0));
    k.pitch = lack < 0.04 ? 0 : turn(W.y);
    return k;
  }
}
