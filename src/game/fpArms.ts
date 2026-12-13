import * as THREE from 'three';
import { ITEMS } from '../data/items';
import { TUNING as T } from '../data/tuning';
import type { Look } from './equipment';
import { fpSway } from './figurePose';
import { SUIT_LOOKS, buildItem, disposeGeometry, part, type ModelMaterials } from './itemModels';

const F = T.figure;
const Z = new THREE.Vector3(0, 0, 1);

// Drawn in the front sliver of the depth range, so a wall nearer than the held laser never cuts into the arms. three.js
// leaves the depth range alone, so it is set around each arm mesh's draw and put back after.
function nearDepth(r: THREE.WebGLRenderer): void {
  r.getContext().depthRange(0, F.fpDepth);
}
function fullDepth(r: THREE.WebGLRenderer): void {
  r.getContext().depthRange(0, 1);
}

/**
 * First-person arms (equipment design, 6): both forearms from the elbows on, in the suit's colours, gloved hands, and
 * the hand items held in them; hung on the camera, swaying with walking. The right hand's laser muzzle is where the
 * beam starts.
 */
export class FpArms {
  /** Hung on the camera by the owner. */
  readonly root = new THREE.Group();
  private readonly arms = new THREE.Group();
  private key = '';
  private tip: THREE.Object3D | null = null;
  private readonly sway = { x: 0, y: 0 };

  constructor(private readonly mats: ModelMaterials) {
    this.root.add(this.arms);
  }

  setLook(look: Look): void {
    const key = `${look.suit ?? ''}|${look.right ?? ''}|${look.left ?? ''}`;
    if (key === this.key) return;
    this.key = key;
    disposeGeometry(this.arms);
    this.arms.clear();
    this.tip = null;
    const s = SUIT_LOOKS[look.suit ? ITEMS[look.suit].tier : 0], k = s.r;
    const suit = this.mats.get(s.suit), glove = this.mats.get(s.trim, { metal: s.trimMetal });
    for (const side of [1, -1] as const) {
      const elbow = new THREE.Group();
      elbow.position.set(side * F.fpElbow[0], F.fpElbow[1], F.fpElbow[2]);
      const hand = new THREE.Vector3(side * F.fpHand[0], F.fpHand[1], F.fpHand[2]);
      const d = hand.clone().sub(elbow.position), len = d.length();
      elbow.quaternion.setFromUnitVectors(Z, d.normalize());
      part(new THREE.CylinderGeometry(0.05 * k, 0.042 * k, len, 8), suit, elbow, 0, 0, len / 2).rotation.x = Math.PI / 2;
      part(new THREE.SphereGeometry(0.048 * k, 8, 6), glove, elbow, 0, 0, len).scale.set(1, 0.8, 1.3);
      this.arms.add(elbow);
      const held = side === 1 ? look.right : look.left;
      if (!held) continue;
      // Held level along the view, turned in a little.
      const item = buildItem(held, this.mats);
      if (!item) continue;
      item.position.set(hand.x, hand.y + 0.04, hand.z - 0.02);
      item.rotation.y = side * 0.08;
      this.arms.add(item);
      if (side === 1) this.tip = item.getObjectByName('muzzle') ?? null;
    }
    this.arms.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.onBeforeRender = nearDepth;
      o.onAfterRender = fullDepth;
    });
  }

  /** Sways with the stride's phase, as much as the walker is moving (0 to 1). */
  update(phase: number, moving: number): void {
    fpSway(phase, moving, this.sway);
    this.arms.position.set(this.sway.x, this.sway.y, 0);
  }

  /** The right hand's laser muzzle in the world; false with no laser there. */
  muzzle(out: THREE.Vector3): boolean {
    if (!this.tip) return false;
    this.tip.getWorldPosition(out);
    return true;
  }

  dispose(): void {
    disposeGeometry(this.root);
    this.arms.clear();
    this.key = '';
    this.tip = null;
  }
}
