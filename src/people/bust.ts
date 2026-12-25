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
/** More light all round for dark skin, so its face still reads: all of it for black, none from this lightness up. */
const DARK_LIFT = 1.5, LIGHT = 0.3;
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
  /** The person and the lamps of the bust. */
  readonly group: THREE.Group;
  /** Square, on the face, a little from one side. */
  readonly camera: THREE.PerspectiveCamera;
  readonly person: Person3D;
  /** Poses them for a mood. */
  show(mood: Mood): void;
  /** Frees the person. */
  dispose(): void;
}

/** The eyes' vertices of a person's mesh (`merge` marks them). */
function eyeVertices(mesh: THREE.SkinnedMesh): number[] {
  const eye = mesh.geometry.getAttribute('part');
  return Array.from({ length: eye.count }, (_, i) => i).filter((i) => eye.getX(i));
}

/** The middle of some vertices of a skinned mesh, as it stands now (world). */
function middle(mesh: THREE.SkinnedMesh, vertices: readonly number[]): THREE.Vector3 {
  const box = new THREE.Box3(), v = new THREE.Vector3();
  mesh.skeleton.update();
  for (const i of vertices) box.expandByPoint(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld));
  return box.getCenter(new THREE.Vector3());
}

/** How light a colour is, 0..1 (linear). */
function lightness(hex: number): number {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

/** Somebody's head and shoulders, ready to be pictured; `side` which side the camera stands a little to. */
export function personBust(kit: Kit, L: Looks, seed: number, side: 1 | -1 = 1): Bust {
  const person = kit.person(L, seed), group = new THREE.Group();
  group.add(person.root);
  person.root.updateMatrixWorld(true);
  const head = person.root.getObjectByName('Head'), mesh = person.root.getObjectByName('person') as THREE.SkinnedMesh;
  // At rest, in the Head bone's frame: the body's front (+z in the mesh's frame, which is its own) and the eyes.
  const front = new THREE.Vector3(), eyesAt = new THREE.Vector3(), eyes = eyeVertices(mesh);
  if (head) {
    front.set(0, 0, 1).transformDirection(mesh.matrixWorld).transformDirection(head.matrixWorld.clone().invert());
    if (eyes.length) head.worldToLocal(eyesAt.copy(middle(mesh, eyes)));
  }
  // The side the lamp leaves dark, as the drawn faces have it, but softer: the skin's own picture is lit already.
  const fill = new THREE.DirectionalLight(0xffe6cc, FILL), soft = new THREE.AmbientLight(0xffffff, SOFT + DARK_LIFT * Math.max(0, 1 - lightness(L.skin) / LIGHT));
  fill.position.set(-1.6, 0.6, -2);
  group.add(fill, fill.target, soft);
  person.hold(AT.rest[0], AT.rest[1]);
  // The face is lifted to look ahead, by as much at every mood: saying something, the head still moves.
  let lift = 0;
  if (head) {
    const f = front.clone().transformDirection(head.matrixWorld);
    lift = THREE.MathUtils.clamp(LOOK - Math.atan2(f.y, Math.hypot(f.x, f.z)), 0, MOST_LIFT);
    person.nod(lift);
  }
  // To blink, the eyes take the skin's colour (flat colours: no lids to draw).
  const colour = mesh.geometry.getAttribute('color') as THREE.BufferAttribute;
  const open = eyes.map((i) => [colour.getX(i), colour.getY(i), colour.getZ(i)] as const), skin = new THREE.Color(L.skin);
  const shut = (blink: boolean) => {
    eyes.forEach((i, k) => (blink ? colour.setXYZ(i, skin.r, skin.g, skin.b) : colour.setXYZ(i, ...open[k])));
    colour.needsUpdate = true;
  };

  // The camera is set once, on the face at rest: saying something, they move in the picture.
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.01, 50), tall = L.tall, at = new THREE.Vector3();
  if (head) {
    head.localToWorld(at.copy(eyesAt));
    if (!eyes.length) at.y += HEAD_TO_EYES * tall;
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
      shut(mood === 'blink');
    },
    dispose() {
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
