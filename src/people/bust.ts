/**
 * Faces for talking, from the real people (station design, "Faces in the talk panel"): the person's head and shoulders,
 * at rest, saying something, and blinking.
 */
import * as THREE from 'three';
import { NAMED, type Looks } from '../data/people';
import { faceSide, MOODS, type FacePictures, type Mood } from '../game/faces';
import type { Stage } from '../game/itemIcons';
import type { Kit } from './kit';
import type { Person3D } from './person3d';

/** Which moment of which motion each picture is. */
const AT: Record<Mood, ['Idle' | 'Idle_Talking_Loop', number]> = { rest: ['Idle', 0.6], say: ['Idle_Talking_Loop', 1.1], blink: ['Idle', 0.6] };
/** The bust's own lamps on top of the stage's: on the side the stage's lamp leaves dark, and all round. */
const FILL = 0.6, SOFT = 0.2;
/** How much of their height the eyes keep when shut. */
const SHUT = 0.1;
/** The lids' colour, of the skin's: a little in shadow under the brow. */
const LID = 0.8;
/** The camera: its angle, and where it stands from the point it looks at (m, before `tall`; the face looks to −z). */
const FOV = 22.6;
const BACK = new THREE.Vector3(0.32, 0.08, -0.94);
/** How far below the eyes the camera looks, m (before `tall`). */
const BELOW_EYES = 0.035;
/** How far down the face looks at rest (radians): the motions look at the floor some metres ahead, the face at you. */
const LOOK = -0.04;
/** Most the face is lifted by, radians. */
const MOST_LIFT = 0.35;
/** The Head bone to the eyes, m, where there are no eyes to measure. */
const HEAD_TO_EYES = 0.08;

/**
 * The seed somebody is built from: the named ones their place in the crowd (they are its first), anybody else a
 * number from their id, so the crowd and their face show the same build.
 */
export function faceSeed(id: string): number {
  const n = NAMED.findIndex((w) => w.id === id);
  if (n >= 0) return n;
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return 1000 + ((h >>> 0) % 1_000_000);
}

export interface Bust {
  /** The person, their lids and the lamps of the bust. */
  readonly group: THREE.Group;
  /** Square, on the face, a little from one side. */
  readonly camera: THREE.PerspectiveCamera;
  readonly person: Person3D;
  /** Poses them for a mood. */
  show(mood: Mood): void;
  /** The person and what was made for the bust (the eyes' shut copy, the lids). */
  dispose(): void;
}

/** The eye mesh, if the body has one. */
function eyesOf(o: THREE.Object3D): THREE.SkinnedMesh | undefined {
  const e = o.getObjectByName('Eyes');
  if (e instanceof THREE.SkinnedMesh) return e;
  let found: THREE.SkinnedMesh | undefined;
  e?.traverse((m) => !found && m instanceof THREE.SkinnedMesh && (found = m));
  return found;
}

/** Each eye (left of the middle, right of it) of a geometry: its box. */
function eyeBoxes(geo: THREE.BufferGeometry): THREE.Box3[] {
  const p = geo.attributes.position, boxes = [new THREE.Box3(), new THREE.Box3()], v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) boxes[p.getX(i) < 0 ? 0 : 1].expandByPoint(v.fromBufferAttribute(p, i));
  return boxes.filter((b) => !b.isEmpty());
}

/** Somebody's head and shoulders, ready to be pictured; `side` which side the camera stands a little to. */
export function personBust(kit: Kit, L: Looks, seed: number, side: 1 | -1 = 1): Bust {
  const person = kit.person(L, seed), group = new THREE.Group(), made: { dispose(): void }[] = [];
  group.add(person.root);
  // The body's front (+z of its own scene) in the Head bone's frame at rest, where there is no eye mesh to measure.
  const head0 = person.root.getObjectByName('Head'), body0 = person.root.children[0];
  person.root.updateMatrixWorld(true);
  const restFront = head0 && body0 ? new THREE.Vector3(0, 0, 1).transformDirection(body0.matrixWorld).transformDirection(head0.matrixWorld.clone().invert()) : null;
  // The side the lamp leaves dark, as the drawn faces have it, but softer: the skin's own picture is lit already.
  const fill = new THREE.DirectionalLight(0xffe6cc, FILL), soft = new THREE.AmbientLight(0xffffff, SOFT);
  fill.position.set(-1.6, 0.6, -2);
  group.add(fill, fill.target, soft);
  person.hold(AT.rest[0], AT.rest[1]);

  const head = person.root.getObjectByName('Head'), eyes = eyesOf(person.root), lids: THREE.Mesh[] = [];
  let open: THREE.BufferGeometry | undefined, shut: THREE.BufferGeometry | undefined;
  const eyesAt = new THREE.Vector3(), front = new THREE.Vector3();
  if (head && eyes) {
    const k = eyes.skeleton.bones.findIndex((b) => b.name === 'Head'), boxes = eyeBoxes(eyes.geometry);
    // Geometry space to the Head bone's own (the eyes hang wholly on it).
    const toHead = k >= 0 ? eyes.skeleton.boneInverses[k].clone().multiply(eyes.bindMatrix) : null;
    if (toHead && boxes.length) {
      open = eyes.geometry;
      shut = open.clone();
      made.push(shut);
      const p = shut.attributes.position, c = new THREE.Vector3(), s = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        const b = boxes.length > 1 ? boxes[p.getX(i) < 0 ? 0 : 1] : boxes[0];
        b.getCenter(c);
        p.setY(i, c.y + (p.getY(i) - c.y) * SHUT);
      }
      p.needsUpdate = true;
      const skin = new THREE.MeshStandardMaterial({ color: new THREE.Color(L.skin).multiplyScalar(LID), roughness: 0.75 });
      made.push(skin);
      for (const b of boxes) {
        b.getCenter(c);
        b.getSize(s);
        const r = Math.max(s.x, s.y) / 2;
        // The front of a ball a little bigger than the eye, a little flattened from above.
        const geo = new THREE.SphereGeometry(r * 1.12, 24, 12, 0, Math.PI * 2, 0, 1.35).rotateX(Math.PI / 2).scale(1.04, 0.92, 1).translate(c.x, c.y, c.z).applyMatrix4(toHead);
        made.push(geo);
        const lid = new THREE.Mesh(geo, skin);
        lid.name = 'lid';
        lid.visible = false;
        head.add(lid);
        lids.push(lid);
        eyesAt.add(c.clone().applyMatrix4(toHead));
      }
      eyesAt.divideScalar(boxes.length);
      // The body's front (+z in its geometry) in the Head bone's frame.
      front.set(0, 0, 1).transformDirection(toHead);
    }
  }
  if (!front.lengthSq() && restFront) front.copy(restFront);
  // The face is lifted to look ahead, by as much at every mood: saying something, the head still moves.
  let lift = 0;
  if (head && front.lengthSq()) {
    const f = front.clone().transformDirection(head.matrixWorld);
    lift = THREE.MathUtils.clamp(LOOK - Math.atan2(f.y, Math.hypot(f.x, f.z)), 0, MOST_LIFT);
    person.nod(lift);
  }

  // The camera is set once, on the face at rest: saying something, they move in the picture.
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.01, 50), tall = L.tall, at = new THREE.Vector3();
  if (head) {
    head.localToWorld(at.copy(eyesAt));
    if (!lids.length) at.y += HEAD_TO_EYES * tall;
  } else at.set(0, 1.6 * tall, 0);
  at.y -= BELOW_EYES * tall;
  camera.position.copy(BACK).setX(BACK.x * side).multiplyScalar(tall).add(at);
  camera.lookAt(at);
  camera.updateMatrixWorld(true);

  return {
    group,
    camera,
    person,
    show(mood) {
      // Without the talking motion, as at rest.
      if (!person.hold(AT[mood][0], AT[mood][1])) person.hold(AT.rest[0], AT.rest[1]);
      if (lift) person.nod(lift);
      const blink = mood === 'blink';
      for (const l of lids) l.visible = blink;
      if (eyes && open && shut) eyes.geometry = blink ? shut : open;
    },
    dispose() {
      if (eyes && open) eyes.geometry = open;
      for (const l of lids) l.removeFromParent();
      for (const m of made) m.dispose();
      person.dispose();
    },
  };
}

/** Somebody's real face in each mood, `px` CSS pixels square. */
export function bustPictures(stage: Stage, kit: Kit, id: string, L: Looks, px: number): FacePictures {
  const out = { rest: '', say: '', blink: '' }, b = personBust(kit, L, faceSeed(id), faceSide(id)), cam = stage.camera;
  try {
    for (const mood of MOODS) {
      b.show(mood);
      cam.fov = b.camera.fov;
      cam.aspect = 1;
      cam.position.copy(b.camera.position);
      cam.quaternion.copy(b.camera.quaternion);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
      stage.render(b.group, px, px);
      out[mood] = stage.canvas().toDataURL();
    }
  } finally {
    b.dispose();
  }
  return out;
}
