/** The built people file in public/people/ (made by `npm run people`), read from disk with gltf-transform, no loader. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Document, type Node, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { NAMED } from '../../src/data/people';

const DIR = fileURLToPath(new URL('../../public/people/', import.meta.url));
const CLIPS = [
  'Idle', 'Idle_Neutral', 'Run', 'Interact', 'Death', 'Wave', 'Walk_Loop',
  'Sitting_Idle_Loop', 'Sitting_Talking_Loop', 'Idle_Talking_Loop', 'PickUp_Table',
];
const name = THREE.PropertyBinding.sanitizeNodeName;
const PROPERTY: Record<string, string> = { translation: 'position', rotation: 'quaternion', scale: 'scale' };

let doc: Document;
beforeAll(async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  doc = await io.read(join(DIR, 'people.glb'));
});

const meshNodes = (): Node[] => doc.getRoot().listNodes().filter((n) => n.getMesh());
const armature = (): Node => doc.getRoot().listNodes().find((n) => n.getName() === 'CharacterArmature')!;
type Rest = Record<string, { t: number[]; r: number[]; s: number[] }>;

/** The armature as three bones (three's names: `Foot.L` is `FootL`), at the men's rest or the women's. */
function skeleton(body: 'man' | 'woman'): { root: THREE.Object3D; bones: Record<string, THREE.Object3D> } {
  const rest = body === 'woman' ? (armature().getExtras() as { rest: { woman: Rest } }).rest.woman : {};
  const bones: Record<string, THREE.Object3D> = {};
  const make = (node: Node): THREE.Object3D => {
    const o = new THREE.Bone();
    o.name = name(node.getName());
    const r = rest[node.getName()];
    o.position.fromArray(r?.t ?? node.getTranslation());
    o.quaternion.fromArray(r?.r ?? node.getRotation());
    o.scale.fromArray(r?.s ?? node.getScale());
    bones[o.name] = o;
    for (const child of node.listChildren()) o.add(make(child));
    return o;
  };
  const root = new THREE.Object3D();
  root.add(make(armature()));
  root.updateMatrixWorld(true);
  return { root, bones };
}

/** A clip of the file as three's, its tracks named as three's GLTFLoader names them. */
function clip(clipName: string): THREE.AnimationClip {
  const anim = doc.getRoot().listAnimations().find((a) => a.getName() === clipName)!;
  const tracks = anim.listChannels().map((c) => {
    const s = c.getSampler()!;
    const target = `${name(c.getTargetNode()!.getName())}.${PROPERTY[c.getTargetPath()!]}`;
    const Track = c.getTargetPath() === 'rotation' ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack;
    return new Track(target, Array.from(s.getInput()!.getArray()!), Array.from(s.getOutput()!.getArray()!));
  });
  return new THREE.AnimationClip(clipName, -1, tracks);
}

const wp = (o: THREE.Object3D): THREE.Vector3 => o.getWorldPosition(new THREE.Vector3());

describe('people.glb', () => {
  it('has one skeleton of 62 joints, bound by a man skin and a woman skin', () => {
    const skins = doc.getRoot().listSkins();
    expect(skins.map((s) => s.getName()).sort()).toEqual(['man', 'woman']);
    for (const s of skins) expect(s.listJoints()).toHaveLength(62);
    expect(skins[1].listJoints()).toEqual(skins[0].listJoints());
    for (const n of meshNodes()) expect(n.getSkin()!.getName()).toBe(n.getName().startsWith('w:') ? 'woman' : 'man');
  });

  it('holds the parts of 8 men, 8 women and the astronaut, named body:character:part', () => {
    const names = meshNodes().map((n) => n.getName());
    for (const n of names) expect(n).toMatch(/^[mwa]:[^:]+:(Head|Body|Legs|Feet)$/);
    expect(names.filter((n) => /^m:.*:Head$/.test(n)).length).toBeGreaterThanOrEqual(6);
    expect(names.filter((n) => /^w:.*:Head$/.test(n)).length).toBeGreaterThanOrEqual(6);
    expect(names.filter((n) => n.startsWith('a:Astronaut:')).sort()).toEqual(
      ['a:Astronaut:Body', 'a:Astronaut:Feet', 'a:Astronaut:Head', 'a:Astronaut:Legs'],
    );
    expect(names.join()).not.toMatch(/Backpack|Pistol|Sword/);
  });

  it('holds every part the named people are given, of their body and kind', () => {
    // The file's JSON chunk: its length at byte 12, its text from byte 20.
    const glb = readFileSync(join(DIR, 'people.glb'));
    const json: { nodes: { name: string; mesh?: number }[] } = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
    const names = new Set(json.nodes.filter((n) => n.mesh !== undefined).map((n) => n.name));
    const kinds = { head: 'Head', top: 'Body', legs: 'Legs', feet: 'Feet' } as const;
    // The bald heads are made of two of the file's (src/people/parts.ts, baldHeads).
    for (const made of ['m:Bald:Head', 'm:Bald Beard:Head']) if (names.has('m:Business Man:Head') && names.has('m:Worker:Head')) names.add(made);
    for (const { id, looks } of NAMED) {
      for (const [kind, part] of Object.entries(kinds) as [keyof typeof kinds, string][]) {
        const want = looks.parts![kind]!;
        expect(names.has(want), `${id}: ${want}`).toBe(true);
        expect(want.startsWith(looks.body === 'woman' ? 'w:' : 'm:') && want.endsWith(`:${part}`), `${id}: ${want}`).toBe(true);
      }
    }
  });

  it('keeps the pack materials by name and colour, with no textures', () => {
    const materials = doc.getRoot().listMaterials();
    expect(materials.map((m) => m.getName())).toEqual(expect.arrayContaining(['Skin', 'Eye', 'Eyebrows', 'SciFi_Light', 'SciFi_Main']));
    expect(doc.getRoot().listTextures()).toEqual([]);
    expect(materials.find((m) => m.getName() === 'Skin')!.getBaseColorFactor()).not.toEqual([1, 1, 1, 1]);
  });

  it('holds the 11 clips for men and again for women, each with tracks only on bones that exist', () => {
    const joints = new Set(doc.getRoot().listSkins()[0].listJoints());
    const anims = doc.getRoot().listAnimations();
    expect(anims.map((a) => a.getName()).sort()).toEqual([...CLIPS, ...CLIPS.map((c) => `w:${c}`)].sort());
    for (const a of anims) {
      expect(a.listChannels().length).toBeGreaterThan(0);
      for (const c of a.listChannels()) expect(joints.has(c.getTargetNode()!)).toBe(true);
    }
  });

  it.each(['man', 'woman'] as const)("rests the %s at their skin's bind pose", (body) => {
    const { bones } = skeleton(body);
    const skin = doc.getRoot().listSkins().find((s) => s.getName() === body)!;
    const ibm = skin.getInverseBindMatrices()!.getArray()!;
    const frame = meshNodes()[0].getMatrix();
    skin.listJoints().forEach((j, i) => {
      // A joint's world at bind is the mesh's frame times its inverse bind matrix, inverted.
      const bind = new THREE.Matrix4().fromArray(frame).multiply(new THREE.Matrix4().fromArray(ibm, i * 16).invert());
      expect(wp(bones[name(j.getName())]).distanceTo(new THREE.Vector3().setFromMatrixPosition(bind))).toBeLessThan(1e-4);
    });
  });

  it.each(['man', 'woman'] as const)('the retargeted sitting keeps the %s\'s feet on their shins', (body) => {
    const { root, bones } = skeleton(body);
    const c = clip(`${body === 'woman' ? 'w:' : ''}Sitting_Idle_Loop`);
    const mixer = new THREE.AnimationMixer(root);
    mixer.clipAction(c).play();
    for (let i = 0; i < 5; i++) {
      mixer.setTime((c.duration * (i + 0.37)) / 5);
      root.updateMatrixWorld(true);
      for (const side of ['L', 'R']) {
        expect(wp(bones[`Foot${side}`]).distanceTo(wp(bones[`LowerLeg${side}_end`]))).toBeLessThan(0.01);
      }
      // Sitting: hips well below standing height, thighs level with the knees, feet down by the floor.
      expect(wp(bones.Body).y).toBeLessThan(0.65);
      expect(Math.abs(wp(bones.UpperLegL).y - wp(bones.LowerLegL).y)).toBeLessThan(0.08);
      expect(wp(bones.FootL).y).toBeLessThan(0.08);
    }
  });

  it('is at most 3 MB, every file in the folder, and the manifest tells the truth', () => {
    expect(readdirSync(DIR).sort()).toEqual(['LICENSE.txt', 'files.json', 'people.glb']);
    const total = readdirSync(DIR).reduce((sum, f) => sum + statSync(join(DIR, f)).size, 0);
    expect(total).toBeLessThanOrEqual(3 * 1024 * 1024);
    const manifest: { file: string; bytes: number }[] = JSON.parse(readFileSync(join(DIR, 'files.json'), 'utf8'));
    expect(manifest.map((m) => m.file)).toEqual(['people.glb', 'LICENSE.txt']);
    for (const m of manifest) expect(m.bytes).toBe(statSync(join(DIR, m.file)).size);
  });

  it('carries the CC0 licence and both pack pages', () => {
    const text = readFileSync(join(DIR, 'LICENSE.txt'), 'utf8');
    for (const s of [
      'CC0', 'https://quaternius.com/packs/ultimatemodularcharacters.html', 'https://quaternius.com/packs/ultimatemodularwomen.html',
      'poly.pizza/bundle/Ultimate-Modular-Men-Pack', 'poly.pizza/bundle/Ultimate-Modular-Women-Pack', 'UAL1_Standard.glb',
    ]) expect(text).toContain(s);
    // Nothing of the people before these is left to credit.
    expect(text).not.toMatch(/man\.glb|moves\.glb/);
  });
});
