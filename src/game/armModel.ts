import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import { part, type ModelMaterials } from './itemModels';
import { solveArm, type ArmPose, type MachineArm } from './machineArm';

const A = T.base.arm;
/** Colours and finishes the builder unit already uses: its orange body, its trim, its dark tray. */
const C = { arm: 0xd9a441, trim: 0x5a6068, claw: 0x3a3e45, white: 0xeef2f5, light: 0x3fd0ff } as const;
/** M the post reaches under its foot, so it meets ground a little lower than its machine's. */
const SINK = 0.6;
/** M from the wrist's middle to a shut finger (round a drop) and the more an open one stands off. */
const SHUT = T.blockDig.dropSize / 2 + 0.02, OPEN = 0.08;

/** Marks a mesh as an arm's painted steel, or as the light along it: `coatArm` changes them. */
export const armSteel = (m: THREE.Mesh): void => void (m.userData.coat = 'steel');
export function armLight(geo: THREE.BufferGeometry, mats: ModelMaterials, to: THREE.Object3D, x = 0, y = 0, z = 0): void {
  const m = part(geo, mats.get(C.light, { glow: true }), to, x, y, z);
  m.userData.coat = 'light';
  m.visible = false;
}
/** Paints every arm under `root` white with a blue light along it, or orange (arm upgrades design). Does nothing when it is so already. */
export function coatArm(root: THREE.Object3D, mats: ModelMaterials, white: boolean): void {
  if (!!root.userData.whiteArm === white) return;
  root.userData.whiteArm = white;
  const steel = mats.get(white ? C.white : C.arm, { rough: white ? 0.35 : 0.6 });
  root.traverse((o) => {
    if (o.userData.coat === 'steel') (o as THREE.Mesh).material = steel;
    else if (o.userData.coat === 'light') o.visible = white;
  });
}

/** A machine arm's model (machine arms design, 2): the root at the post's foot; the joints are posed by `poseArm`. */
export interface ArmModel {
  root: THREE.Group;
  /** At the shoulder; turns about y. */
  turret: THREE.Group;
  /** The upper arm, the forearm and the claw: each bends about x, its link along its +z. */
  upper: THREE.Group;
  fore: THREE.Group;
  wrist: THREE.Group;
  fingers: [THREE.Mesh, THREE.Mesh];
}

/**
 * A post with a shoulder joint, an upper arm and a forearm (link m each) and a two-fingered claw, from the builder
 * unit's materials, so nothing new compiles.
 */
export function buildArm(mats: ModelMaterials): ArmModel {
  const root = new THREE.Group(), turret = new THREE.Group(), upper = new THREE.Group(), fore = new THREE.Group(), wrist = new THREE.Group();
  const arm = mats.get(C.arm, { rough: 0.6 }), trim = mats.get(C.trim), claw = mats.get(C.claw), L = A.link;
  part(new THREE.CylinderGeometry(0.12, 0.16, A.shoulder + SINK, 8), trim, root, 0, (A.shoulder - SINK) / 2, 0);
  turret.position.y = A.shoulder;
  root.add(turret);
  part(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8), trim, turret).rotation.z = Math.PI / 2;
  turret.add(upper);
  armSteel(part(new THREE.BoxGeometry(0.16, 0.16, L), arm, upper, 0, 0, L / 2));
  // The light: a strip let into the beam, seen from both its sides.
  armLight(new THREE.BoxGeometry(0.18, 0.05, L * 0.84), mats, upper, 0, 0, L / 2);
  fore.position.z = L;
  upper.add(fore);
  part(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 8), trim, fore).rotation.z = Math.PI / 2;
  armSteel(part(new THREE.BoxGeometry(0.12, 0.12, L), arm, fore, 0, 0, L / 2));
  armLight(new THREE.BoxGeometry(0.14, 0.04, L * 0.84), mats, fore, 0, 0, L / 2);
  wrist.position.z = L;
  fore.add(wrist);
  part(new THREE.BoxGeometry(2 * (SHUT + OPEN) + 0.06, 0.06, 0.08), claw, wrist, 0, 0, 0.04);
  const fingers = [-1, 1].map((s) => part(new THREE.BoxGeometry(0.04, 0.06, 0.24), claw, wrist, s * (SHUT + OPEN), 0, 0.2)) as [THREE.Mesh, THREE.Mesh];
  root.traverse((c) => {
    if (c instanceof THREE.Mesh) c.castShadow = c.receiveShadow = true;
  });
  return { root, turret, upper, fore, wrist, fingers };
}

/** Poses the model as the arm stands now: on its post, joints from `solveArm`, fingers by the grip. Allocates nothing. */
export function poseArm(m: ArmModel, arm: MachineArm, p: ArmPose): void {
  solveArm(arm, p);
  const f = arm.site.foot;
  m.root.position.set(f.x, f.y, f.z);
  m.turret.rotation.y = p.yaw;
  // A lift up from level is a negative turn about x for a link along +z.
  m.upper.rotation.x = -p.upper;
  m.fore.rotation.x = -p.fore;
  m.wrist.rotation.x = -p.wrist;
  const x = SHUT + OPEN * (1 - p.grip);
  m.fingers[0].position.x = -x;
  m.fingers[1].position.x = x;
}
