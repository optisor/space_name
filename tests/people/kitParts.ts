/** A small synthetic kit for tests: the real bones' names on a chain of boxes with bare arms and legs, two clips and one hair. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Looks } from '../../src/data/people';
import type { KitParts } from '../../src/people/kit';

/** A chain of bones named as the real ones, feet at 0, the body facing +z, and a "nose" in front of the head. */
const CHAIN: [name: string, y: number, z?: number][] = [['root', 0], ['pelvis', 0.95], ['spine_01', 0.1], ['spine_02', 0.15], ['spine_03', 0.15], ['neck_01', 0.15], ['Head', 0.1], ['nose', 0.05, 0.1]];

/** The forearm, m: 6 cm shorter than the figure's, so the hands are off the drivers' as the real body's are. */
const FOREARM = 0.22;
/**
 * Arms and legs, hanging straight down where the astronaut figure's are (in the slim suit) but for the forearm, after
 * the chain: each is [name, parent, x, y, z]. The body faces +z, so its right (`_r`) is −x.
 */
const LIMBS: [name: string, parent: string, x: number, y: number, z: number][] = [-1, 1].flatMap((x) => {
  const s = x < 0 ? 'r' : 'l';
  return [
    [`clavicle_${s}`, 'spine_03', x * 0.05, 0.18, 0], [`upperarm_${s}`, `clavicle_${s}`, x * 0.148, 0, 0], [`lowerarm_${s}`, `upperarm_${s}`, 0, -0.3, 0], [`hand_${s}`, `lowerarm_${s}`, 0, -FOREARM, 0],
    [`thigh_${s}`, 'pelvis', x * 0.081, -0.02, 0], [`calf_${s}`, `thigh_${s}`, 0, -0.42, 0], [`foot_${s}`, `calf_${s}`, 0, -0.42, 0], [`ball_${s}`, `foot_${s}`, 0, -0.07, 0.1],
  ] as [string, string, number, number, number][];
});

function bones(): THREE.Bone[] {
  const out: THREE.Bone[] = [];
  for (const [name, y, z = 0] of CHAIN) {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(0, y, z);
    out.at(-1)?.add(b);
    out.push(b);
  }
  for (const [name, parent, x, y, z] of LIMBS) {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    out.find((o) => o.name === parent)!.add(b);
    out.push(b);
  }
  return out;
}

/** A box skinned wholly to bone `bone`. */
function onBone(g: THREE.BufferGeometry, bone: number): THREE.BufferGeometry {
  const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let k = 0; k < n; k++) {
    si[k * 4] = bone;
    sw[k * 4] = 1;
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  return g;
}

/** A box on each bone from the pelvis to the head, and a small one on each hand (the wrists at y 1.53 less the arm). */
function bodyGeometry(): THREE.BufferGeometry {
  let y = 0;
  const parts = CHAIN.slice(1, 7).map(([, dy], i) => {
    y += dy;
    return onBone(new THREE.BoxGeometry(0.3, 0.12, 0.2, 2, 2, 2).translate(0, y + 0.05, 0), i + 1);
  });
  for (const x of [-1, 1]) parts.push(onBone(new THREE.BoxGeometry(0.06, 0.14, 0.04).translate(x * 0.198, 1.53 - 0.3 - FOREARM - 0.08, 0), CHAIN.length + LIMBS.findIndex(([n]) => n === `hand_${x < 0 ? 'r' : 'l'}`)));
  return mergeGeometries(parts)!;
}

function skinned(name: string, geo: THREE.BufferGeometry): THREE.Group {
  const scene = new THREE.Group(), arm = new THREE.Object3D(), b = bones(), mesh = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial());
  arm.name = 'Armature';
  mesh.name = name;
  scene.add(arm);
  arm.add(b[0], mesh);
  scene.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(b));
  return scene;
}

/** Two clips: standing still, and a walk that swings the hips, with a translation on a bone that must go. */
function clips(): THREE.AnimationClip[] {
  const turn = (a: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a).toArray();
  return [
    new THREE.AnimationClip('Idle_Loop', 1, [new THREE.QuaternionKeyframeTrack('spine_01.quaternion', [0, 1], [...turn(0), ...turn(0)]), new THREE.VectorKeyframeTrack('pelvis.position', [0, 1], [0, 0.917, 0, 0, 0.917, 0])]),
    new THREE.AnimationClip('Walk_Loop', 1, [new THREE.QuaternionKeyframeTrack('spine_01.quaternion', [0, 0.5, 1], [...turn(0), ...turn(0.3), ...turn(0)]), new THREE.VectorKeyframeTrack('spine_01.position', [0, 1], [0, 0.2, 0, 0, 0.2, 0])]),
  ];
}

export function parts(): KitParts {
  const hair = skinned('SimpleParted', new THREE.BoxGeometry(0.2, 0.05, 0.2).translate(0, 1.65, 0).setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(24 * 4).fill(0).map((_, i) => (i % 4 ? 0 : 6)), 4)).setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(24 * 4).map((_, i) => (i % 4 ? 0 : 1)), 4)));
  return { man: skinned('SuperHero_Male', bodyGeometry()), woman: skinned('Superhero_Female', bodyGeometry()), hair: { SimpleParted: hair }, clips: clips() };
}

export const LOOKS: Looks = { body: 'man', cloth: 0x35597a, trim: 0x2d333c, skin: 0xd9a27e, hair: 0x2b1d14, style: 'short', tall: 1 };
