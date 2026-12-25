/**
 * A small synthetic people pack for tests, laid out as people.glb loads: the pack's bone names on a chain of bones,
 * a few parts per body (groups of skinned meshes, one per material, named as the file names them), the women's rest
 * in the armature's extras, and the 11 clips for each body.
 */
import * as THREE from 'three';
import type { Looks } from '../../src/data/people';
import type { KitParts } from '../../src/people/kit';

type Rest = Record<string, [x: number, y: number, z: number]>;
/** Bones, each [name, parent, x, y, z] at the men's rest: feet at 0, the body facing +z, its right (`R`) to −x. */
const BONES: [name: string, parent: string | null, x: number, y: number, z: number][] = [
  ['Root', null, 0, 0, 0], ['Body', 'Root', 0, 0.95, 0], ['Hips', 'Body', 0, 0, 0], ['Abdomen', 'Hips', 0, 0.1, 0], ['Torso', 'Abdomen', 0, 0.15, 0],
  ['Chest', 'Torso', 0, 0.15, 0], ['Neck', 'Chest', 0, 0.15, 0], ['Head', 'Neck', 0, 0.1, 0],
  ...[-1, 1].flatMap((x): typeof BONES => {
    const s = x < 0 ? 'R' : 'L';
    return [
      [`Shoulder${s}`, 'Chest', x * 0.05, 0.18, 0], [`UpperArm${s}`, `Shoulder${s}`, x * 0.148, 0, 0], [`LowerArm${s}`, `UpperArm${s}`, 0, -0.3, 0], [`Wrist${s}`, `LowerArm${s}`, 0, -0.22, 0],
      [`UpperLeg${s}`, 'Body', x * 0.081, -0.02, 0], [`LowerLeg${s}`, `UpperLeg${s}`, 0, -0.42, 0],
    ];
  }),
  ['FootR', 'Root', -0.081, 0.09, 0], ['FootL', 'Root', 0.081, 0.09, 0],
];
/** Not joints: each shin's end, and a "nose" in front of the head. */
const LEAVES: [name: string, parent: string, x: number, y: number, z: number][] = [['LowerLegL_end', 'LowerLegL', 0, -0.42, 0], ['LowerLegR_end', 'LowerLegR', 0, -0.42, 0], ['nose', 'Head', 0, 0.05, 0.1]];
/** The women's rest where it is not the men's, by the file's raw names: hips 8 cm higher, the thighs from as low as the men's. */
const WOMAN: Rest = { Body: [0, 1.03, 0], 'UpperLeg.L': [0.07, -0.1, 0], 'UpperLeg.R': [-0.07, -0.1, 0] };

/** A box on one bone, at that bone's place now plus an offset, `seg` segments a side (more triangles). */
type Box = [bone: string, w: number, h: number, d: number, dx: number, dy: number, dz: number, seg?: number];
/** Parts: name, then per material its colour and boxes. */
const PARTS: [name: string, materials: [material: string, colour: number, boxes: Box[]][]][] = [
  ['m:Worker:Head', [['Skin', 0xba9c79, [['Head', 0.2, 0.22, 0.2, 0, 0.08, 0]]], ['Eye', 0x2c2018, [['Head', 0.02, 0.02, 0.01, -0.04, 0.09, 0.1], ['Head', 0.02, 0.02, 0.01, 0.04, 0.09, 0.1]]], ['Moustache', 0x653a03, [['Head', 0.08, 0.02, 0.02, 0, 0.03, 0.1]]], ['Worker_Yellow', 0xa38610, [['Head', 0.24, 0.06, 0.24, 0, 0.2, 0]]]]],
  ['m:Casual Character:Head', [['Skin', 0xba9c79, [['Head', 0.2, 0.22, 0.2, 0, 0.08, 0]]], ['Eye', 0x2c2018, [['Head', 0.02, 0.02, 0.01, -0.04, 0.09, 0.1], ['Head', 0.02, 0.02, 0.01, 0.04, 0.09, 0.1]]], ['Eyebrows', 0x372e24, [['Head', 0.1, 0.01, 0.01, 0, 0.12, 0.1]]], ['Hair', 0x40301f, [['Head', 0.22, 0.06, 0.22, 0, 0.2, 0]]]]],
  ['m:Worker:Body', [['Skin', 0xba9c79, [['WristL', 0.06, 0.12, 0.04, 0, -0.06, 0], ['WristR', 0.06, 0.12, 0.04, 0, -0.06, 0]]], ['LightBrown', 0x878276, [['Chest', 0.36, 0.3, 0.22, 0, 0, 0, 3], ['Torso', 0.32, 0.2, 0.2, 0, 0, 0, 2]]], ['Worker_Vest', 0xa75a25, [['Chest', 0.37, 0.2, 0.23, 0, 0, 0]]]]],
  ['m:Business Man:Body', [['Skin', 0xba9c79, [['WristL', 0.06, 0.12, 0.04, 0, -0.06, 0], ['WristR', 0.06, 0.12, 0.04, 0, -0.06, 0]]], ['Suit', 0x24262a, [['Chest', 0.38, 0.3, 0.24, 0, 0, 0, 3], ['Torso', 0.34, 0.3, 0.22, 0, -0.05, 0, 2]]], ['White', 0xd8d4c8, [['Chest', 0.1, 0.2, 0.25, 0, 0, 0]]]]],
  ['m:Worker:Legs', [['Brown', 0x6a5a39, [['UpperLegL', 0.14, 0.42, 0.14, 0, -0.21, 0, 2], ['UpperLegR', 0.14, 0.42, 0.14, 0, -0.21, 0, 2], ['LowerLegL', 0.12, 0.42, 0.12, 0, -0.21, 0, 2], ['LowerLegR', 0.12, 0.42, 0.12, 0, -0.21, 0, 2]]], ['Brown2', 0x52462c, [['Body', 0.34, 0.05, 0.22, 0, 0, 0]]]]],
  ['m:Worker:Feet', [['Black', 0x202020, [['FootL', 0.1, 0.1, 0.22, 0, -0.045, 0.05], ['FootR', 0.1, 0.1, 0.22, 0, -0.045, 0.05]]]]],
  ['w:Worker:Head', [['Skin', 0xba9c79, [['Head', 0.18, 0.2, 0.18, 0, 0.08, 0]]], ['Brown', 0x3b2a1a, [['Head', 0.02, 0.02, 0.01, -0.035, 0.09, 0.09], ['Head', 0.02, 0.02, 0.01, 0.035, 0.09, 0.09]]], ['Hair_Brown', 0x5a3a20, [['Head', 0.2, 0.08, 0.2, 0, 0.19, -0.01]]]]],
  ['w:Suit:Body', [['Skin', 0xba9c79, [['WristL', 0.05, 0.11, 0.04, 0, -0.05, 0], ['WristR', 0.05, 0.11, 0.04, 0, -0.05, 0]]], ['Black', 0x1d1d1d, [['Chest', 0.32, 0.3, 0.22, 0, 0, 0, 3], ['Torso', 0.3, 0.2, 0.2, 0, 0, 0, 2]]], ['White', 0xe0e0e0, [['Chest', 0.08, 0.2, 0.23, 0, 0, 0]]]]],
  ['w:Worker:Body', [['Skin', 0xba9c79, [['WristL', 0.05, 0.11, 0.04, 0, -0.05, 0], ['WristR', 0.05, 0.11, 0.04, 0, -0.05, 0]]], ['White', 0xe0e0e0, [['Chest', 0.32, 0.3, 0.22, 0, 0, 0, 3], ['Torso', 0.3, 0.2, 0.2, 0, 0, 0, 2]]], ['Worker_Vest', 0xa75a25, [['Chest', 0.33, 0.2, 0.23, 0, 0, 0]]]]],
  ['w:Worker:Legs', [['Brown_02', 0x6a5a39, [['UpperLegL', 0.13, 0.42, 0.13, 0, -0.21, 0, 2], ['UpperLegR', 0.13, 0.42, 0.13, 0, -0.21, 0, 2], ['LowerLegL', 0.11, 0.42, 0.11, 0, -0.21, 0, 2], ['LowerLegR', 0.11, 0.42, 0.11, 0, -0.21, 0, 2]]]]],
  ['w:Worker:Feet', [['Black', 0x202020, [['FootL', 0.09, 0.1, 0.2, 0, -0.045, 0.05], ['FootR', 0.09, 0.1, 0.2, 0, -0.045, 0.05]]]]],
  // Shorts to the knee, and knee boots: as the pack's women's Punk, Soldier and Adventurer.
  ['w:Punk:Legs', [['Pink', 0xc04080, [['UpperLegL', 0.13, 0.42, 0.13, 0, -0.21, 0, 2], ['UpperLegR', 0.13, 0.42, 0.13, 0, -0.21, 0, 2]]]]],
  ['w:Punk:Feet', [['Brown', 0x4a2f1a, [['LowerLegL', 0.12, 0.44, 0.12, 0, -0.2, 0], ['LowerLegR', 0.12, 0.44, 0.12, 0, -0.2, 0], ['FootL', 0.1, 0.1, 0.22, 0, -0.045, 0.05], ['FootR', 0.1, 0.1, 0.22, 0, -0.045, 0.05]]]]],
  ['a:Astronaut:Head', [['SciFi_Light', 0xa19893, [['Head', 0.3, 0.3, 0.3, 0, 0.08, 0, 2]]], ['Grey', 0x383838, [['Head', 0.2, 0.12, 0.02, 0, 0.1, 0.15]]]]],
  ['a:Astronaut:Body', [['SciFi_Light', 0xa19893, [['Chest', 0.42, 0.32, 0.28, 0, 0, 0, 12]]], ['SciFi_Main', 0x3b4b49, [['Torso', 0.38, 0.2, 0.26, 0, 0, 0, 8]]], ['SciFi_MainDark', 0x2a3538, [['Abdomen', 0.36, 0.1, 0.24, 0, 0, 0, 6], ['Body', 0.36, 0.16, 0.26, 0, 0.02, 0, 8]]], ['SciFi_Light_Accent', 0x93542b, [['WristL', 0.08, 0.14, 0.06, 0, -0.07, 0], ['WristR', 0.08, 0.14, 0.06, 0, -0.07, 0]]]]],
  ['a:Astronaut:Legs', [['SciFi_Light_Accent', 0x93542b, [['UpperLegL', 0.16, 0.42, 0.16, 0, -0.21, 0], ['UpperLegR', 0.16, 0.42, 0.16, 0, -0.21, 0], ['LowerLegL', 0.14, 0.42, 0.14, 0, -0.21, 0], ['LowerLegR', 0.14, 0.42, 0.14, 0, -0.21, 0]]]]],
  ['a:Astronaut:Feet', [['SciFi_Light_Accent', 0x93542b, [['FootL', 0.12, 0.11, 0.24, 0, -0.045, 0.05], ['FootR', 0.12, 0.11, 0.24, 0, -0.045, 0.05]]]]],
];

/** A box on a bone, skinned wholly to it, in body space as the bones stand now. */
function box(bones: THREE.Bone[], [name, w, h, d, dx, dy, dz, seg = 1]: Box): THREE.BufferGeometry {
  const i = bones.findIndex((b) => b.name === name), at = bones[i].getWorldPosition(new THREE.Vector3());
  const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg).translate(at.x + dx, at.y + dy, at.z + dz);
  for (const n of ['normal', 'uv']) g.deleteAttribute(n);
  const n = g.attributes.position.count;
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4).map((_, k) => (k % 4 ? 0 : i)), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4).map((_, k) => (k % 4 ? 0 : 1)), 4));
  return g;
}

/** Several boxes as one indexed geometry. */
function boxes(bones: THREE.Bone[], list: Box[]): THREE.BufferGeometry {
  const parts = list.map((b) => box(bones, b)), out = new THREE.BufferGeometry(), index: number[] = [];
  const P: number[] = [], J: number[] = [], W: number[] = [];
  for (const g of parts) {
    const base = P.length / 3;
    P.push(...g.attributes.position.array);
    J.push(...g.attributes.skinIndex.array);
    W.push(...g.attributes.skinWeight.array);
    for (const k of g.index!.array) index.push(base + k);
  }
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4));
  out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4));
  out.setIndex(index);
  return out;
}

const q = (x: number, y: number, z: number, a: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(x, y, z), a).toArray();
/** The 11 clips of one body: standing still, a walk whose planted feet slide back at `stride` m/s, and a seat. */
function clips(prefix: string, hips: number, stride: number): THREE.AnimationClip[] {
  const still = (name: string) => new THREE.AnimationClip(prefix + name, 1, [new THREE.QuaternionKeyframeTrack('Abdomen.quaternion', [0, 1], [...q(0, 1, 0, 0), ...q(0, 1, 0, 0)]), new THREE.VectorKeyframeTrack('Body.position', [0, 1], [0, hips, 0, 0, hips, 0])]);
  const walk = new THREE.AnimationClip(prefix + 'Walk_Loop', 1, [
    new THREE.QuaternionKeyframeTrack('Abdomen.quaternion', [0, 0.5, 1], [...q(0, 1, 0, 0), ...q(0, 1, 0, 0.3), ...q(0, 1, 0, 0)]),
    ...['L', 'R'].map((s) => new THREE.VectorKeyframeTrack(`Foot${s}.position`, [0, 1], [s === 'L' ? 0.081 : -0.081, 0.09, stride / 2, s === 'L' ? 0.081 : -0.081, 0.09, -stride / 2])),
  ]);
  // Sitting: the hips down to 0.55 and 0.15 back, the thighs level and forward, the shins down again.
  const sit = (name: string) => new THREE.AnimationClip(prefix + name, 1, [
    new THREE.VectorKeyframeTrack('Body.position', [0, 1], [0, 0.55, -0.15, 0, 0.55, -0.15]),
    ...['L', 'R'].flatMap((s) => [
      new THREE.QuaternionKeyframeTrack(`UpperLeg${s}.quaternion`, [0, 1], [...q(1, 0, 0, -Math.PI / 2), ...q(1, 0, 0, -Math.PI / 2)]),
      new THREE.QuaternionKeyframeTrack(`LowerLeg${s}.quaternion`, [0, 1], [...q(1, 0, 0, Math.PI / 2), ...q(1, 0, 0, Math.PI / 2)]),
    ]),
  ]);
  return [still('Idle'), still('Idle_Neutral'), walk, still('Run'), still('Interact'), still('Death'), still('Wave'), sit('Sitting_Idle_Loop'), sit('Sitting_Talking_Loop'), still('Idle_Talking_Loop'), still('PickUp_Table')];
}

export function parts(): KitParts {
  const scene = new THREE.Group(), root = new THREE.Object3D(), arm = new THREE.Object3D(), byName = new Map<string, THREE.Object3D>();
  root.name = 'RootNode';
  arm.name = 'CharacterArmature';
  scene.add(root);
  root.add(arm);
  const bones: THREE.Bone[] = [];
  for (const [name, parent, x, y, z] of BONES) {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    (parent ? byName.get(parent)! : arm).add(b);
    byName.set(name, b);
    bones.push(b);
  }
  for (const [name, parent, x, y, z] of LEAVES) {
    const o = new THREE.Object3D();
    o.name = name;
    o.position.set(x, y, z);
    byName.get(parent)!.add(o);
  }
  const rest = new Map(bones.map((b) => [b, b.position.clone()]));
  arm.userData.rest = {
    woman: Object.fromEntries(bones.map((b) => {
      const raw = b.name.replace(/([LR])$/, '.$1');
      const t = WOMAN[raw] ?? b.position.toArray();
      return [raw, { t, r: [0, 0, 0, 1], s: [1, 1, 1] }];
    })),
  };
  const skinOf = (body: 'm' | 'w'): THREE.Skeleton => {
    for (const b of bones) {
      const raw = b.name.replace(/([LR])$/, '.$1');
      b.position.copy(body === 'w' && WOMAN[raw] ? new THREE.Vector3(...WOMAN[raw]) : rest.get(b)!);
    }
    scene.updateMatrixWorld(true);
    return new THREE.Skeleton(bones, bones.map((b) => b.matrixWorld.clone().invert()));
  };
  for (const body of ['m', 'w'] as const) {
    const skeleton = skinOf(body);
    for (const [name, materials] of PARTS) {
      if (name[0] !== body && !(body === 'm' && name[0] === 'a')) continue;
      const g = new THREE.Group();
      g.name = name.replace(/[:.]/g, '');
      g.userData.name = name;
      root.add(g);
      for (const [material, colour, list] of materials) {
        const m = new THREE.SkinnedMesh(boxes(bones, list), new THREE.MeshStandardMaterial({ name: material, color: colour }));
        g.add(m);
        m.bind(skeleton, new THREE.Matrix4());
      }
    }
  }
  skinOf('m');
  return { scene, clips: [...clips('', 0.95, 0.6), ...clips('w:', 1.03, 0.5)] };
}

export const LOOKS: Looks = { body: 'man', cloth: 0x35597a, trim: 0x2d333c, skin: 0xd9a27e, hair: 0x2b1d14, style: 'short', tall: 1 };
