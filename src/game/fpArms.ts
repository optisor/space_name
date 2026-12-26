import * as THREE from 'three';
import { ITEMS } from '../data/items';
import { TUNING as T } from '../data/tuning';
import type { Look } from './equipment';
import { fpSway } from './figurePose';
import { FOREARM, newWipePose, wipePose } from './visorWipe';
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
    this.tip = this.leftItem = null;
    const s = SUIT_LOOKS[look.suit ? ITEMS[look.suit].tier : 0], k = s.r;
    const suit = this.mats.get(s.suit), glove = this.mats.get(s.trim, { metal: s.trimMetal });
    for (const side of [1, -1] as const) {
      const elbow = new THREE.Group();
      elbow.position.set(side * F.fpElbow[0], F.fpElbow[1], F.fpElbow[2]);
      const hand = new THREE.Vector3(side * F.fpHand[0], F.fpHand[1], F.fpHand[2]);
      const d = hand.clone().sub(elbow.position), len = d.length();
      elbow.quaternion.setFromUnitVectors(Z, d.normalize());
      const arm = side === 1 ? len : len - 0.06;
      part(new THREE.CylinderGeometry(side === 1 ? 0.05 * k : 0.041 * k, side === 1 ? 0.042 * k : 0.05 * k, arm, 8), suit, elbow, 0, 0, arm / 2).rotation.x = Math.PI / 2;
      if (side === 1) part(new THREE.SphereGeometry(0.048 * k, 8, 6), glove, elbow, 0, 0, len).scale.set(1, 0.8, 1.3);
      else {
        // The one that wipes the glass has fingers, curled while it hangs.
        this.left = { elbow, hand: this.buildHand(glove, this.mats.get(s.joint), k) };
        this.left.hand.root.position.copy(hand);
        this.arms.add(this.left.hand.root);
      }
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
      else this.leftItem = item;
    }
    this.poseLeft();
    this.arms.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.onBeforeRender = nearDepth;
      o.onAfterRender = fullDepth;
    });
  }

  private leftItem: THREE.Object3D | null = null;
  private left: { elbow: THREE.Group; hand: { root: THREE.Group; fingers: THREE.Group[]; tips: THREE.Group[] } } | null = null;
  private readonly pose = newWipePose();

  /** A gloved hand, its fingers along +z, its palm to −y, its middle at the origin. */
  private buildHand(glove: THREE.Material, dark: THREE.Material, k: number): { root: THREE.Group; fingers: THREE.Group[]; tips: THREE.Group[] } {
    const root = new THREE.Group(), fingers: THREE.Group[] = [], tips: THREE.Group[] = [], w = 0.0205 * k;
    part(new THREE.CylinderGeometry(0.047 * k, 0.05 * k, 0.03, 10), dark, root, 0, 0, -0.056).rotation.x = Math.PI / 2;
    part(new THREE.BoxGeometry(0.088 * k, 0.034 * k, 0.09), glove, root, 0, 0, -0.004);
    part(new THREE.BoxGeometry(0.062 * k, 0.006, 0.055), dark, root, 0, -0.018 * k, -0.006);
    const put = (x: number, z: number, turn: number, a: number, b: number) => {
      const f = new THREE.Group(), t = new THREE.Group();
      f.position.set(x * k, 0, z);
      f.rotation.y = turn;
      part(new THREE.CapsuleGeometry(w / 2, a, 3, 8), glove, f, 0, 0, a / 2).rotation.x = Math.PI / 2;
      t.position.z = a;
      part(new THREE.CapsuleGeometry(w / 2.15, b, 3, 8), glove, t, 0, 0, b / 2).rotation.x = Math.PI / 2;
      f.add(t);
      root.add(f);
      fingers.push(f);
      tips.push(t);
    };
    [[-0.034, 0.03], [-0.0115, 0.036], [0.0115, 0.034], [0.034, 0.025]].forEach(([x, long], i) => put(x, 0.044, (i - 1.5) * 0.09, long, long * 0.85));
    // A left hand's thumb: seen from its palm it is on the right.
    put(-0.042, -0.018, -0.75, 0.03, 0.026);
    return { root, fingers, tips };
  }

  /** The left arm t s into a wipe of the glass; null: hanging as it does. After update, whose sway the hand on the glass does not follow. */
  wipe(t: number | null): void {
    if (t === null && !this.pose.up) return;
    wipePose(t ?? 0, this.pose);
    this.poseLeft();
  }

  private poseLeft(): void {
    const l = this.left, p = this.pose;
    if (!l) return;
    if (!p.along.lengthSq()) wipePose(0, p);
    l.hand.root.position.copy(p.hand);
    l.hand.root.position.x -= this.sway.x * p.up;
    l.hand.root.position.y -= this.sway.y * p.up;
    l.hand.root.quaternion.copy(p.turn);
    l.elbow.quaternion.setFromUnitVectors(Z, p.along);
    l.elbow.position.copy(l.hand.root.position).addScaledVector(p.along, -FOREARM);
    // What it held is let down out of view meanwhile.
    if (this.leftItem) this.leftItem.position.y = F.fpHand[1] + 0.04 - 0.45 * Math.min(1, p.up * 2);
    const curl = 1 - p.up;
    l.hand.fingers.forEach((f, i) => (f.rotation.x = curl * (i === 4 ? 0.5 : 1.15)));
    l.hand.tips.forEach((f, i) => (f.rotation.x = curl * (i === 4 ? 0.6 : 1.5)));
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
