import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import type { Box } from './base';
import { MODULE_KEY } from './baseView';

type Add = (o: THREE.Object3D, key: string) => void;
type Detach = (o: THREE.Object3D) => void;

/** How far the outline stands off the piece's box on every side, m, so its lines are not hidden in the piece's faces. */
const PAD = 0.03;

/**
 * The aimed piece's glow in build mode (edit and big lift, 1): a bright cyan box outline fitted to the piece's bounds.
 * One unit box of lines and its material, made once at the start of the visit and kept in the scene (shown until the
 * shaders are warmed, then hidden until a piece is aimed): fitting it only moves and scales it.
 */
export class AimGlow {
  readonly lines: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>;

  constructor(add: Add, private readonly detach: Detach) {
    const box = new THREE.BoxGeometry(1, 1, 1);
    this.lines = new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({ color: T.base.aimGlow }));
    box.dispose();
    this.lines.frustumCulled = false;
    add(this.lines, MODULE_KEY);
  }

  /** The scene's shaders are compiled: out of sight until a piece is aimed. */
  warmed(): void {
    this.hide();
  }

  /** Around a box, a little outside it. */
  fit(b: Box): void {
    const l = this.lines;
    l.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
    l.scale.set(b.max.x - b.min.x + 2 * PAD, b.max.y - b.min.y + 2 * PAD, b.max.z - b.min.z + 2 * PAD);
    l.visible = true;
  }

  hide(): void {
    this.lines.visible = false;
  }

  dispose(): void {
    this.detach(this.lines);
    this.lines.geometry.dispose();
    this.lines.material.dispose();
  }
}
