/** One person: their own skinned mesh on their own copy of the skeleton, and a mixer that plays their motions. */
import * as THREE from 'three';
import { BONES, SHIN_END } from './bones';
import { Fades, MOVES, type Move, type MoveChoice, WALK } from './moves';

/** Something worn that comes off while sitting deeper than `hideSat` (an apron's skirt). */
export interface Worn { mesh: THREE.Object3D; hideSat: number }
export interface PersonParts {
  /** The body's copy, feet at y 0, facing +z. */
  scene: THREE.Group;
  clips: readonly THREE.AnimationClip[];
  /** Made for this person: disposed with them (none when the material is shared). */
  materials: THREE.Material[];
  /** Made for this person (their merged mesh, with its colours, and what they wear): disposed with them. */
  geometries: THREE.BufferGeometry[];
  /** Made for this person: disposed with them. */
  skeletons: THREE.Skeleton[];
  seat: number;
  /** m the sitting motion puts the hips behind where the feet stand (times `tall`). */
  back: number;
  /** m the body is raised (before `tall`) so its soles stand on y 0. */
  lift: number;
  tall: number;
  seed: number;
  worn: Worn[];
}

const UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0);
const q = new THREE.Quaternion(), r = new THREE.Quaternion(), qi = new THREE.Quaternion(), v = new THREE.Vector3();

/** 0..1 from a seed and a key. */
const hash = (seed: number, k: number): number => {
  let h = Math.imul((seed | 0) ^ 0x3c6ef372, 0x9e3779b1) ^ Math.imul(k + 7, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};

export class Person3D {
  /** Feet at y 0, facing −z (as the game's figures do). */
  readonly root = new THREE.Group();
  readonly mixer: THREE.AnimationMixer;
  /** Height of the sitting motion's seat above the feet, m (measured once per body, times `tall`). */
  readonly seat: number;
  /** How far the sitting motion puts the hips behind the root, m (times `tall`): whoever places them on a seat moves them forward by it. */
  readonly back: number;
  private readonly body: THREE.Group;
  private readonly actions = new Map<Move, THREE.AnimationAction>();
  private readonly clips: Map<string, THREE.AnimationClip>;
  private readonly standing = new Fades();
  private readonly sitting = new Fades();
  /** The walk's last rate, kept while it fades out. */
  private walkRate = 1;
  private readonly materials: THREE.Material[];
  private readonly geometries: THREE.BufferGeometry[];
  private readonly skeletons: THREE.Skeleton[];
  private readonly worn: Worn[];
  /** What their parts, colours and idle were chosen by. */
  readonly seed: number;
  private readonly head?: THREE.Object3D;
  private readonly neck?: THREE.Object3D;
  private readonly chest?: THREE.Object3D;
  /** The turn last added to each of them after the mixer (head, neck, lean), taken off again before it runs. */
  private readonly turned = new Map<THREE.Object3D, THREE.Quaternion>();
  /** The pack's feet hang from the root, not the shins: each foot and its shin's end, where it is put after the mixer. */
  private readonly feet: { foot: THREE.Object3D; end: THREE.Object3D }[] = [];

  constructor(p: PersonParts) {
    this.body = p.scene;
    this.body.rotation.y = Math.PI;
    this.body.scale.setScalar(p.tall);
    this.body.position.y = p.lift * p.tall;
    this.body.animations = [...p.clips];
    this.root.add(this.body);
    this.mixer = new THREE.AnimationMixer(this.body);
    this.clips = new Map(p.clips.map((c) => [c.name, c]));
    this.seat = p.seat;
    this.back = p.back;
    this.materials = p.materials;
    this.geometries = p.geometries;
    this.skeletons = p.skeletons;
    this.worn = p.worn;
    this.seed = p.seed;
    this.head = this.body.getObjectByName(BONES.head);
    this.neck = this.body.getObjectByName(BONES.neck);
    this.chest = this.body.getObjectByName(BONES.spine2);
    for (const o of [this.head, this.neck, this.chest]) if (o) this.turned.set(o, new THREE.Quaternion());
    for (const [foot, end] of Object.entries(SHIN_END)) {
      const f = this.body.getObjectByName(foot), e = this.body.getObjectByName(end);
      if (f?.parent && e) this.feet.push({ foot: f, end: e });
    }
    this.cullWhole();
  }

  /**
   * Every part is culled by one fixed sphere round the whole person, sitting, standing or lying. Without it three skins each
   * part's every vertex on the CPU to find its sphere the first time it is drawn: a long stall when many come into view.
   */
  private cullWhole(): void {
    const parts: THREE.SkinnedMesh[] = [];
    this.root.traverse((o) => o instanceof THREE.SkinnedMesh && parts.push(o));
    this.root.updateMatrixWorld(true);
    let big: THREE.SkinnedMesh | undefined, r = 0;
    for (const m of parts) {
      const s = m.geometry.boundingSphere ?? (m.geometry.computeBoundingSphere(), m.geometry.boundingSphere!);
      const w = s.radius * m.matrixWorld.getMaxScaleOnAxis();
      if (w > r) [big, r] = [m, w];
    }
    if (!big) return;
    // Round every joint and the skeleton's leaf ends (the top of the head, the fingertips: wherever the skin reaches),
    // a little larger, about their middle. The skin's own sphere is in its bind space, which need not be the mesh's.
    const whole = new THREE.Sphere(), inv = new THREE.Matrix4();
    whole.makeEmpty();
    this.body.traverse((o) => !(o instanceof THREE.Mesh) && o !== this.body && whole.expandByPoint(o.getWorldPosition(new THREE.Vector3())));
    if (whole.isEmpty()) whole.set(big.geometry.boundingSphere!.center.clone().applyMatrix4(big.matrixWorld), r);
    for (const m of parts) {
      inv.copy(m.matrixWorld).invert();
      m.boundingSphere = new THREE.Sphere(whole.center.clone().applyMatrix4(inv), (whole.radius * 1.15) / m.matrixWorld.getMaxScaleOnAxis());
    }
  }

  /** The action for a move, started at this person's own time in it; undefined if there is no such clip. */
  private action(m: Move): THREE.AnimationAction | undefined {
    let a = this.actions.get(m);
    if (!a) {
      const clip = this.clips.get(m);
      if (!clip) return undefined;
      a = this.mixer.clipAction(clip);
      a.play();
      a.time = hash(this.seed, MOVES.indexOf(m)) * clip.duration;
      this.actions.set(m, a);
    }
    return a;
  }

  /** Plays the choice (fades inside), turns head/neck by `head`, bends the chest by `lean`. */
  pose(c: MoveChoice, head: number, dt: number): void {
    // Last frame's turns come off first. The mixer writes a bone only when its value has changed, so the bone must be
    // left as the mixer left it (not put back to rest); and a new action never takes a turned bone for its start.
    this.untwist();
    this.standing.step(dt, new Map([[c.stand, 1]]));
    this.sitting.step(dt, new Map([[c.sit, 1]]));
    if (c.stand === WALK) this.walkRate = c.rate;
    for (const [m, w] of this.standing.weights) this.weigh(m, w * (1 - c.sat));
    for (const [m, w] of this.sitting.weights) this.weigh(m, w * c.sat);
    for (const w of this.worn) w.mesh.visible = c.sat <= w.hideSat;
    this.mixer.update(dt);
    this.footOnShin();
    if (this.chest && c.lean) this.turn(this.chest, SIDE, c.lean);
    if (this.neck && head) this.turn(this.neck, UP, head * 0.25);
    if (this.head && head) this.turn(this.head, UP, head * 0.75);
  }

  /** Stands still in one move at `t` s into it, nothing else playing and no turns (for a picture). False without that clip. */
  hold(m: Move, t: number): boolean {
    const clip = this.clips.get(m);
    if (!clip) return false;
    // The turns come off first: stopping puts a bone no longer played back to its rest, and a turn taken off after
    // that would be left on it the other way.
    this.untwist();
    this.mixer.stopAllAction();
    this.actions.clear();
    const a = this.mixer.clipAction(clip);
    a.reset().setEffectiveWeight(1).play();
    a.time = t % clip.duration;
    this.mixer.update(0);
    this.footOnShin();
    this.root.updateMatrixWorld(true);
    return true;
  }

  /**
   * Puts each foot at its shin's end. Every clip keeps them there, but in a fade the foot's place is mixed in a
   * straight line while the shin's end swings round the knee: from the idle into the walk they came 8 cm apart.
   */
  private footOnShin(): void {
    for (const { foot, end } of this.feet) {
      end.updateWorldMatrix(true, false);
      foot.parent!.updateWorldMatrix(true, false);
      foot.position.copy(foot.parent!.worldToLocal(v.setFromMatrixPosition(end.matrixWorld)));
    }
  }

  /** Lifts the face by `angle` (radians; less than 0 bows it), the neck a third of it and the head the rest. Taken off by the next `pose` or `hold`. */
  nod(angle: number): void {
    this.untwist();
    if (this.neck) this.turn(this.neck, SIDE, -angle / 3);
    if (this.head) this.turn(this.head, SIDE, (-angle * 2) / 3);
    this.root.updateMatrixWorld(true);
  }

  /** Takes off the turns last added after the mixer. */
  private untwist(): void {
    for (const [o, d] of this.turned) {
      o.quaternion.premultiply(qi.copy(d).invert());
      d.identity();
    }
  }

  private weigh(m: Move, w: number): void {
    const a = this.action(m);
    if (!a) return;
    a.setEffectiveWeight(w);
    a.timeScale = m === WALK ? this.walkRate : 1;
  }

  /** Turns a bone by `angle` about an axis of the body (its own frame: up, or the side), and keeps the turn to take off. */
  private turn(bone: THREE.Object3D, axis: THREE.Vector3, angle: number): void {
    q.identity();
    for (let o = bone.parent; o && o !== this.body; o = o.parent) q.premultiply(o.quaternion);
    r.setFromAxisAngle(axis, angle);
    const d = this.turned.get(bone)!;
    d.copy(q).invert().multiply(r).multiply(q);
    bone.quaternion.premultiply(d);
  }

  /** Their own geometry, materials and skeleton (a shared material stays). */
  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.body);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const s of this.skeletons) s.dispose();
  }
}
