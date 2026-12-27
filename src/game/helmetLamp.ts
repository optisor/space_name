import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';

const L = T.equip.lamp;

/**
 * The helmet lamp (equipment design, 2 and 9): one spotlight from the helmet lighting where you look, added once at the
 * start of a visit and kept in the scene. With no helmet, switched off, or aboard, its intensity is 0; it is never
 * removed or added during play, since a change in the scene's lights rebuilds every shader.
 */
export class HelmetLamp {
  readonly light = new THREE.SpotLight(L.color, 0, 0, L.angle, L.penumbra, L.decay);
  private range = 0;

  constructor(add: (o: THREE.Object3D, key: string) => void) {
    this.light.castShadow = false;
    add(this.light, 'helmet-lamp');
    add(this.light.target, 'helmet-lamp-target');
  }

  /** The worn helmet's reach, m; 0 for none. */
  setRange(m: number): void {
    this.range = Math.max(0, m);
  }

  /** At the eye, along the view; lit only when `on` and the helmet has a lamp. */
  place(eye: Vec3, dir: Vec3, on: boolean): void {
    this.light.intensity = on && this.range > 0 ? L.intensity : 0;
    this.light.distance = this.range;
    this.light.position.set(eye.x, eye.y, eye.z);
    this.light.target.position.set(eye.x + dir.x, eye.y + dir.y, eye.z + dir.z);
  }
}
