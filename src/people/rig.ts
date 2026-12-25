/**
 * The astronaut's real body (real people, part 2): a person from the kit worn inside the figure. The figure's own
 * groups stay as invisible drivers that the game poses as before; after each pose the body's bones are turned as the
 * drivers turned from their rest, and what is hung on the bones moves with them.
 */
import * as THREE from 'three';
import type { Figure } from '../game/figure';
import type { Person3D } from './person3d';
import { boneShare } from './shape';

/** A driver and the bone it turns, with both their turns at rest (in the figure's own space). */
interface Link {
  driver: THREE.Object3D;
  bone: THREE.Object3D;
  /** How much of the driver's own turn (from its parent) the bone takes: the spine shares the torso's, not the hips'. */
  share: number;
  /** The driver's own turn at rest, and its parent's in the figure's space, both inverted (for a share). */
  ownRestInv: THREE.Quaternion;
  parentRestInv: THREE.Quaternion;
  driverRestInv: THREE.Quaternion;
  boneRest: THREE.Quaternion;
}

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
const ma = new THREE.Matrix4(), mb = new THREE.Matrix4(), va = new THREE.Vector3(), vb = new THREE.Vector3();

/** An object's turn in `top`'s space: its own and its parents' up to `top` (not including it). */
function turnIn(o: THREE.Object3D, top: THREE.Object3D, out: THREE.Quaternion): THREE.Quaternion {
  out.identity();
  for (let x: THREE.Object3D | null = o; x && x !== top; x = x.parent) out.premultiply(x.quaternion);
  return out;
}

/** The arms' bones from the shoulder down to the fingers: they rest as in the idle (the collarbones as the body stands). */
const ARMS = /^(upperarm|lowerarm|hand|index|middle|pinky|ring|thumb)_/;

/** The centre of a skinned head, in the Head bone's space, per body geometry (measured once). */
const heads = new WeakMap<THREE.BufferGeometry, THREE.Vector3>();
/** The torso's box at a height and for some bones, per geometry (measured once). */
const torsos = new WeakMap<THREE.BufferGeometry, Map<string, THREE.Box3 | null>>();
/** The torso's bones: the pelvis and the spine. */
const TORSO = /^(pelvis|spine_0\d)$/;

export class Rig {
  private readonly links: Link[] = [];
  private readonly bones = new Map<string, THREE.Object3D>();

  /**
   * Puts the person inside `top` (under `parent`) at rest, with its pelvis under the figure's hips, and records that rest.
   * The rest is the body's own bind pose (standing straight, legs under the hips, as the figure stands) with the arms
   * down as in the first frame of `Idle_Loop` (the idle's legs stand apart, one foot forward, and its back leans).
   * The figure's drivers must be at rest (a new figure).
   */
  constructor(private readonly top: THREE.Object3D, parent: THREE.Object3D, readonly person: Person3D, hips: THREE.Object3D) {
    parent.add(person.root);
    person.root.traverse((o) => o instanceof THREE.Bone && this.bones.set(o.name, o));
    const bind = new Map([...this.bones.values()].map((b) => [b, [b.position.clone(), b.quaternion.clone()] as const]));
    if (person.hold('Idle_Loop', 0)) {
      const arms = [...this.bones.values()].filter((b) => /^upperarm_/.test(b.name)).map((b) => [b, turnIn(b, person.root, new THREE.Quaternion())] as const);
      for (const [b, [p, q]] of bind) if (!ARMS.test(b.name)) b.position.copy(p), b.quaternion.copy(q);
      // Each arm hangs as in the idle, from the standing body's shoulder.
      for (const [b, turn] of arms) b.quaternion.copy(turnIn(b.parent!, person.root, qa).invert().multiply(turn));
    }
    top.updateMatrixWorld(true);
    const pelvis = this.bones.get('pelvis');
    if (pelvis) {
      const p = this.at(pelvis, va), h = this.at(hips, vb);
      person.root.position.x += h.x - p.x;
      person.root.position.z += h.z - p.z;
      top.updateMatrixWorld(true);
    }
  }

  bone(name: string): THREE.Object3D | undefined {
    return this.bones.get(name);
  }

  /** Has the named bone follow the driver from now on (taking `share` of its turn). Links are followed in the order made: parents first. */
  link(driver: THREE.Object3D, name: string, share = 1): void {
    const bone = this.bones.get(name);
    if (!bone) return;
    this.links.push({
      driver, bone, share, driverRestInv: turnIn(driver, this.top, new THREE.Quaternion()).invert(), boneRest: turnIn(bone, this.top, new THREE.Quaternion()),
      ownRestInv: driver.quaternion.clone().invert(), parentRestInv: turnIn(driver.parent!, this.top, new THREE.Quaternion()).invert(),
    });
  }

  /**
   * Moves an object onto the named bone, keeping its place, its turn and its size. With `to` (a point in the figure's
   * space) it is first carried from `from`'s origin to that point, so what hung at a driver's joint hangs at the bone's.
   * Returns false (leaving it where it was) without that bone.
   */
  hang(o: THREE.Object3D, name: string, from?: THREE.Object3D, to?: THREE.Vector3): boolean {
    const bone = this.bones.get(name);
    if (!bone) return false;
    this.top.updateMatrixWorld(true);
    const shift = from && to ? vb.copy(to).sub(this.at(from, va)) : vb.set(0, 0, 0);
    const inTop = ma.copy(this.top.matrixWorld).invert().multiply(o.matrixWorld).premultiply(mb.makeTranslation(shift.x, shift.y, shift.z));
    const boneInv = mb.copy(this.top.matrixWorld).invert().multiply(bone.matrixWorld).invert();
    bone.add(o);
    boneInv.multiply(inTop).decompose(o.position, o.quaternion, o.scale);
    o.updateMatrixWorld(true);
    return true;
  }

  /** Where an object's origin is, in the figure's space (matrices up to date). */
  at(o: THREE.Object3D, out: THREE.Vector3): THREE.Vector3 {
    return out.setFromMatrixPosition(ma.copy(this.top.matrixWorld).invert().multiply(o.matrixWorld));
  }

  /** The middle of the body's head (the box round its skin on the Head bone) in the figure's space, as it stands now. */
  headCentre(out: THREE.Vector3): THREE.Vector3 | null {
    const head = this.bones.get('Head');
    let body: THREE.SkinnedMesh | undefined;
    this.person.root.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh && o.skeleton.bones.includes(head as THREE.Bone) && (!body || o.geometry.attributes.position.count > body.geometry.attributes.position.count)) body = o;
    });
    if (!head || !body) return null;
    let local = heads.get(body.geometry);
    if (!local) {
      const names = body.skeleton.bones.map((b) => b.name), share = boneShare(body.geometry, names, /^Head$/), box = new THREE.Box3();
      this.top.updateMatrixWorld(true);
      for (let i = 0; i < share.length; i++) if (share[i] > 0.5) box.expandByPoint(body.getVertexPosition(i, va).applyMatrix4(body.matrixWorld));
      if (box.isEmpty()) return null;
      local = head.worldToLocal(box.getCenter(vb));
      heads.set(body.geometry, local.clone());
    }
    return out.copy(local).applyMatrix4(head.matrixWorld).applyMatrix4(ma.copy(this.top.matrixWorld).invert());
  }

  /**
   * The box round a skinned mesh's torso (its skin on the pelvis and spine, or on `bones`) 2 cm either side of height
   * `y`, in the figure's space, as it stands now (measured once per geometry, height and bones: call it at rest).
   */
  torsoAt(mesh: THREE.SkinnedMesh, y: number, bones = TORSO): THREE.Box3 | null {
    let byY = torsos.get(mesh.geometry);
    if (!byY) torsos.set(mesh.geometry, (byY = new Map()));
    const key = `${y}|${bones.source}`;
    let box = byY.get(key);
    if (box === undefined) {
      this.top.updateMatrixWorld(true);
      const share = boneShare(mesh.geometry, mesh.skeleton.bones.map((b) => b.name), bones), toTop = mb.copy(this.top.matrixWorld).invert().multiply(mesh.matrixWorld);
      box = new THREE.Box3();
      for (let i = 0; i < share.length; i++) {
        if (share[i] <= 0.5) continue;
        mesh.getVertexPosition(i, va).applyMatrix4(toTop);
        if (Math.abs(va.y - y) <= 0.02) box.expandByPoint(va);
      }
      if (box.isEmpty()) box = null;
      byY.set(key, box);
    }
    return box;
  }

  /** Turns each linked bone as its driver turned from rest: bone = driver · driverRest⁻¹ · boneRest, then into the bone's parent. */
  follow(): void {
    for (const l of this.links) {
      const turn = qa;
      if (l.share === 1) turnIn(l.driver, this.top, turn).multiply(l.driverRestInv);
      else {
        // A share of the driver's own turn, in its parent's frame, then all of its parent's (the hips', lying down too).
        qc.identity().slerp(qb.copy(l.driver.quaternion).multiply(l.ownRestInv), l.share);
        turnIn(l.driver.parent!, this.top, turn).multiply(qc).multiply(l.parentRestInv);
      }
      turn.multiply(l.boneRest);
      l.bone.quaternion.copy(turnIn(l.bone.parent!, this.top, qb).invert().multiply(turn));
    }
  }

  /** The person's materials and skeletons (geometry is shared by the kit). */
  dispose(): void {
    this.person.root.removeFromParent();
    this.person.dispose();
  }
}

/** Turns the figure's real body after its drivers (nothing without a rig). applyPose calls it. */
export function follow(f: Figure): void {
  f.rig?.follow();
}
