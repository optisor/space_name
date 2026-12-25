/**
 * The astronaut's real body (real people, part 2): a person from the kit worn inside the figure. The figure's own
 * groups stay as invisible drivers that the game poses as before; after each pose the body's bones are turned as the
 * drivers turned from their rest, and what is hung on the bones moves with them.
 */
import * as THREE from 'three';
import type { Figure } from '../game/figure';
import { BONES, boneShare, SHIN_END } from './bones';
import type { Person3D } from './person3d';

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

/** The arms' bones from the upper arm down to the fingers: they rest as in the idle (the shoulders as the body stands). */
const ARMS = /^(UpperArm|LowerArm|Wrist|Index|Middle|Ring|Pinky|Thumb)\d?[LR]$/;

/** The centre of a body's skin on a bone, in that bone's space, per body geometry and bone (measured once). */
const centres = new WeakMap<THREE.BufferGeometry, Map<string, THREE.Vector3 | null>>();
/** The torso's box at a height and for some bones, per geometry (measured once). */
const torsos = new WeakMap<THREE.BufferGeometry, Map<string, THREE.Box3 | null>>();
/** The torso's bones: the pelvis and the spine. */
const TORSO = /^(Body|Hips|Abdomen|Torso|Chest)$/;

export class Rig {
  private readonly links: Link[] = [];
  private readonly bones = new Map<string, THREE.Object3D>();
  /** The pack's feet hang from the root: each foot, its shin, the shin's end, and its turn from the shin's at rest. */
  private readonly feet: { foot: THREE.Object3D; shin: THREE.Object3D; end: THREE.Object3D; rel: THREE.Quaternion }[] = [];
  /** The person's own meshes as the kit made them (some of their geometry is shared by the kit: not the figure's to free). */
  private readonly own = new Set<THREE.Object3D>();

  /**
   * Puts the person inside `top` (under `parent`) at rest, with its pelvis under the figure's hips, and records that rest.
   * The rest is the body's own bind pose (standing straight, legs under the hips, as the figure stands) with the arms
   * down as in the first frame of `Idle` (the idle's legs stand apart, one foot forward, and its back leans).
   * The figure's drivers must be at rest (a new figure).
   */
  constructor(private readonly top: THREE.Object3D, parent: THREE.Object3D, readonly person: Person3D, hips: THREE.Object3D) {
    parent.add(person.root);
    person.root.traverse((o) => (o instanceof THREE.Bone ? this.bones.set(o.name, o) : o instanceof THREE.Mesh && this.own.add(o)));
    const bind = new Map([...this.bones.values()].map((b) => [b, [b.position.clone(), b.quaternion.clone()] as const]));
    const chest = this.bones.get(BONES.spine3);
    if (chest && person.hold('Idle', 0)) {
      // Measured from the chest: below it the idle turns the body 27° (and the hips back), which the rest leaves out.
      const arms = [...this.bones.values()].filter((b) => b.name === BONES.upperArmL || b.name === BONES.upperArmR).map((b) => [b, turnIn(b, chest, new THREE.Quaternion())] as const);
      for (const [b, [p, q]] of bind) if (!ARMS.test(b.name)) b.position.copy(p), b.quaternion.copy(q);
      // Each arm hangs as in the idle, from the standing body's shoulder.
      for (const [b, turn] of arms) b.quaternion.copy(turnIn(b.parent!, chest, qa).invert().multiply(turn));
    }
    top.updateMatrixWorld(true);
    const pelvis = this.bones.get(BONES.pelvis);
    if (pelvis) {
      const p = this.at(pelvis, va), h = this.at(hips, vb);
      person.root.position.x += h.x - p.x;
      person.root.position.z += h.z - p.z;
      top.updateMatrixWorld(true);
    }
    for (const [name, endName] of Object.entries(SHIN_END)) {
      const foot = this.bones.get(name), end = person.root.getObjectByName(endName), shin = end?.parent;
      if (foot && end && shin) this.feet.push({ foot, shin, end, rel: turnIn(shin, top, new THREE.Quaternion()).invert().multiply(turnIn(foot, top, new THREE.Quaternion())) });
    }
  }

  bone(name: string): THREE.Object3D | undefined {
    return this.bones.get(name);
  }

  /** Whether a mesh is one of the person's own, made by the kit (freed by `dispose`, or shared and never freed). */
  owns(o: THREE.Object3D): boolean {
    return this.own.has(o);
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

  /**
   * The middle of the body's skin on a bone (the box round the vertices with more than half their weight on it, measured
   * once at rest and carried with the bone) in the figure's space, as it stands now; null without that bone or skin.
   */
  skinCentre(name: string, out: THREE.Vector3): THREE.Vector3 | null {
    const bone = this.bones.get(name);
    let body: THREE.SkinnedMesh | undefined;
    this.person.root.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh && o.skeleton.bones.includes(bone as THREE.Bone) && (!body || o.geometry.attributes.position.count > body.geometry.attributes.position.count)) body = o;
    });
    if (!bone || !body) return null;
    let byBone = centres.get(body.geometry);
    if (!byBone) centres.set(body.geometry, (byBone = new Map()));
    let local = byBone.get(name);
    if (local === undefined) {
      const names = body.skeleton.bones.map((b) => b.name), share = boneShare(body.geometry, names, new RegExp(`^${name}$`)), box = new THREE.Box3();
      this.top.updateMatrixWorld(true);
      for (let i = 0; i < share.length; i++) if (share[i] > 0.5) box.expandByPoint(body.getVertexPosition(i, va).applyMatrix4(body.matrixWorld));
      local = box.isEmpty() ? null : bone.worldToLocal(box.getCenter(vb)).clone();
      byBone.set(name, local);
    }
    return local && out.copy(local).applyMatrix4(bone.matrixWorld).applyMatrix4(ma.copy(this.top.matrixWorld).invert());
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
    // Each foot at its shin's end, turned with the shin.
    for (const f of this.feet) {
      turnIn(f.shin, this.top, qa).multiply(f.rel);
      f.foot.quaternion.copy(turnIn(f.foot.parent!, this.top, qb).invert().multiply(qa));
      f.end.updateWorldMatrix(true, false);
      f.foot.parent!.updateWorldMatrix(true, false);
      f.foot.position.copy(f.foot.parent!.worldToLocal(f.end.getWorldPosition(va)));
    }
  }

  /** The person's own geometry and skeleton (the material is shared by the kit). */
  dispose(): void {
    this.person.root.removeFromParent();
    this.person.dispose();
  }
}

/** Turns the figure's real body after its drivers (nothing without a rig). applyPose calls it. */
export function follow(f: Figure): void {
  f.rig?.follow();
}
