import * as THREE from 'three';
import { ITEMS, type ItemId } from '../data/items';
import { TUNING as T } from '../data/tuning';
import { BELT, type Look, type SlotId } from './equipment';
import type { ArmJoints, Joints, LegJoints } from './figurePose';
import { COLOURS, ModelMaterials, SUIT_LOOKS, buildBoot, buildItem, buildJet, part } from './itemModels';

/** A joint: the pivot turns, the end is where the next part hangs. */
export interface Limb { pivot: THREE.Group; end: THREE.Group }
interface Pair { up: Limb; low: Limb }

export interface Figure {
  /** Placed by the owner: origin at the feet, facing −z. */
  root: THREE.Group;
  /** Everything under the root; turned onto its back to lie dead. */
  body: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  arms: { right: Pair; left: Pair };
  legs: { right: Pair; left: Pair };
  /** Where each slot shows on the figure: an object and a point in its space (the equipment screen puts slots there). */
  anchors: Record<SlotId, { obj: THREE.Object3D; at: THREE.Vector3 }>;
  /** The muzzle of a laser held in the right hand, or null. */
  muzzle: THREE.Object3D | null;
  flames: THREE.Object3D[];
  look: Look;
}

const tierOf = (id: ItemId | undefined): 0 | 1 | 2 | 3 => (id ? ITEMS[id].tier : 0);

function limb(parent: THREE.Object3D, len: number, r0: number, r1: number, mat: THREE.Material, x: number, y: number, z: number,
  joint: THREE.Material, jr: number): Limb {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  parent.add(pivot);
  part(new THREE.CylinderGeometry(r0, r1, len, 8), mat, pivot, 0, -len / 2, 0);
  part(new THREE.SphereGeometry(jr, 8, 6), joint, pivot);
  const end = new THREE.Group();
  end.position.y = -len;
  pivot.add(end);
  return { pivot, end };
}

/**
 * The astronaut (equipment design, 6): hips, torso, head, upper and lower arms, hands, thighs, shins and feet in the
 * proportions of a 1.8 m person, drawn from what it wears. The suit sets the colours and shape (slim: light grey with
 * orange bands; miner's: ochre with armour on chest, shoulders and shins; hard: bulky white with segmented joints; none:
 * a dark undersuit); every worn and held item is drawn from its own model.
 */
export function buildFigure(look: Look, m: ModelMaterials): Figure {
  const s = SUIT_LOOKS[tierOf(look.suit)], k = s.r;
  const suit = m.get(s.suit), trim = m.get(s.trim, { metal: s.trimMetal }), joint = m.get(s.joint), dark = m.get(COLOURS.dark);
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const hips = new THREE.Group();
  hips.position.y = 0.95;
  body.add(hips);
  part(new THREE.CylinderGeometry(0.15 * k, 0.14 * k, 0.16, 10), suit, hips, 0, 0.02, 0);
  const torso = new THREE.Group();
  torso.position.y = 0.08;
  hips.add(torso);
  part(new THREE.CylinderGeometry(0.19 * k, 0.15 * k, 0.5, 10), suit, torso, 0, 0.26, 0);
  part(new THREE.SphereGeometry(0.19 * k, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), suit, torso, 0, 0.5, 0).scale.y = 0.45;
  part(new THREE.BoxGeometry(0.16 * k, 0.12, 0.06), trim, torso, 0, 0.32, -0.17 * k);
  if (s.bands) for (const y of [0.12, 0.42]) part(new THREE.CylinderGeometry(0.17 * k + 0.004, 0.17 * k + 0.004, 0.03, 12), trim, torso, 0, y, 0);
  if (s.armour) part(new THREE.BoxGeometry(0.34 * k, 0.3, 0.06), trim, torso, 0, 0.3, -0.17 * k);
  part(new THREE.CylinderGeometry(0.11, 0.12, 0.05, 12), trim, torso, 0, 0.56, 0);
  const head = new THREE.Group();
  head.position.y = 0.7;
  torso.add(head);
  part(new THREE.SphereGeometry(0.1, 10, 8), m.get(COLOURS.skin), head);
  part(new THREE.SphereGeometry(0.104, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.4), m.get(COLOURS.hair), head, 0, 0.01, 0.01);
  if (look.helmet) head.add(buildItem(look.helmet, m)!);
  /** Hard suit: rings either side of a joint. */
  const segment = (pivot: THREE.Object3D, r: number) => {
    if (!s.segments) return;
    for (const y of [-0.03, 0.03]) part(new THREE.TorusGeometry(r, 0.012, 5, 12), joint, pivot, 0, y, 0).rotation.x = Math.PI / 2;
  };

  const anchors = {} as Figure['anchors'];
  const at = (slot: SlotId, obj: THREE.Object3D, x: number, y: number, z: number) => {
    anchors[slot] = { obj, at: new THREE.Vector3(x, y, z) };
  };
  at('helmet', head, 0, 0.02, 0);
  at('suit', torso, 0, 0.3, -0.2 * k);

  // Arms: +x is the figure's right. Held items hang from the hands, pointing forward when the arm is raised.
  let muzzle: THREE.Object3D | null = null;
  const arm = (side: 1 | -1, slot: 'right' | 'left'): Pair => {
    const up = limb(torso, 0.3, 0.06 * k, 0.055 * k, suit, side * 0.22 * k, 0.5, 0, joint, 0.07 * k);
    const low = limb(up.end, 0.28, 0.055 * k, 0.045 * k, suit, 0, 0, 0, joint, 0.058 * k);
    segment(low.pivot, 0.06 * k);
    part(new THREE.SphereGeometry(0.05 * k, 8, 6), trim, low.end, 0, -0.02, 0).scale.set(1, 1.3, 0.8);
    if (s.armour) part(new THREE.SphereGeometry(0.085 * k, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), trim, up.pivot, 0, 0.02, 0);
    const held = look[slot];
    if (held) {
      const item = buildItem(held, m)!;
      item.rotation.x = -(T.figure.holdUpper + T.figure.holdFore); // level when the arm holds it forward
      item.position.y = -0.07;
      low.end.add(item);
      if (slot === 'right') muzzle = item.getObjectByName('muzzle') ?? null;
    }
    at(slot, low.end, 0, -0.05, 0);
    return { up, low };
  };
  const arms = { right: arm(1, 'right'), left: arm(-1, 'left') };

  // Legs and feet: boots when worn, else the suit's own feet.
  const leg = (side: 1 | -1): Pair => {
    const up = limb(hips, 0.42, 0.085 * k, 0.07 * k, suit, side * 0.09 * k, -0.02, 0, joint, 0.08 * k);
    const low = limb(up.end, 0.42, 0.068 * k, 0.055 * k, suit, 0, 0, 0, joint, 0.07 * k);
    segment(low.pivot, 0.075 * k);
    if (s.armour) part(new THREE.BoxGeometry(0.1 * k, 0.24, 0.04), trim, low.pivot, 0, -0.2, -0.065 * k);
    if (look.boots) low.end.add(buildBoot(ITEMS[look.boots].tier, m));
    else part(new THREE.BoxGeometry(0.09 * k, 0.06, 0.2), suit, low.end, 0, -0.03, -0.04);
    return { up, low };
  };
  const legs = { right: leg(1), left: leg(-1) };
  at('boots', root, 0, 0.06, -0.05);

  // The belt with a pouch for each belt slot, filled when it holds something.
  const belt = new THREE.Group();
  belt.position.y = 0.06;
  hips.add(belt);
  part(new THREE.TorusGeometry(0.155 * k, 0.018, 6, 16), dark, belt).rotation.x = Math.PI / 2;
  BELT.forEach((slot, i) => {
    const a = [-1.25, -0.45, 0.45, 1.25][i], x = Math.sin(a) * 0.16 * k, z = -Math.cos(a) * 0.16 * k;
    part(new THREE.BoxGeometry(0.06, 0.07, 0.045), m.get(look[slot] ? 0x6a7058 : 0x2f3430), belt, x, -0.03, z).rotation.y = -a;
    at(slot, belt, x, -0.03, z);
  });

  // The back: breathing pack high, jetpack across it, backpack low on the hips.
  const backZ = 0.19 * k;
  const flames: THREE.Object3D[] = [];
  if (look.breath) {
    const b = buildItem(look.breath, m)!;
    b.position.set(0, 0.32, backZ);
    torso.add(b);
  }
  at('breath', torso, 0, 0.36, backZ + 0.15);
  if (look.jet) {
    const j = buildJet(ITEMS[look.jet].tier, m, k);
    j.position.set(0, 0.28, backZ + 0.02);
    torso.add(j);
    j.traverse((c) => c.name === 'flame' && flames.push(c));
  }
  at('jet', torso, 0.25 * k + 0.05, 0.28, backZ + 0.05);
  if (look.backpack) {
    const p = buildItem(look.backpack, m)!;
    p.position.set(0, -0.08, 0.15 * k);
    hips.add(p);
  }
  at('backpack', hips, 0, -0.08, 0.15 * k + 0.12);

  const f: Figure = { root, body, hips, torso, head, arms, legs, anchors, muzzle, flames, look };
  return f;
}

const setArm = (a: Pair, side: 1 | -1, j: ArmJoints) => {
  a.up.pivot.rotation.set(j.up, 0, side * j.out);
  a.low.pivot.rotation.x = j.fore;
};
const setLeg = (l: Pair, j: LegJoints) => {
  l.up.pivot.rotation.x = j.hip;
  l.low.pivot.rotation.x = j.knee;
};

/** Sets the joints for a pose (no allocation). */
export function applyPose(f: Figure, j: Readonly<Joints>): void {
  f.body.rotation.x = j.lie;
  f.body.position.y = j.lie ? T.figure.lieLift : 0;
  f.torso.position.y = 0.08 + j.breathe;
  f.torso.rotation.x = j.torso;
  f.head.rotation.x = j.head;
  setArm(f.arms.right, 1, j.armR);
  setArm(f.arms.left, -1, j.armL);
  setLeg(f.legs.right, j.legR);
  setLeg(f.legs.left, j.legL);
  for (const fl of f.flames) {
    fl.visible = j.flame > 0;
    fl.scale.y = Math.max(0.01, j.flame);
  }
}
