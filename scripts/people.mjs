/**
 * Makes the game's people files in public/people/ from Quaternius' public domain packs
 * (Universal Base Characters and Universal Animation Library, free versions) unpacked in
 * Downloads. Run with `npm run people`; the built files are committed.
 */
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { prune, resample } from '@gltf-transform/functions';
import sharp from 'sharp';

const downloads = join(homedir(), 'Downloads');
const UBC = join(downloads, 'Quaternius UBC', 'Universal Base Characters[Standard]');
const UAL = join(downloads, 'Quaternius UAL', 'Universal Animation Library[Standard]');
const BODIES = join(UBC, 'Base Characters', 'Godot - UE');
const HAIRS = join(UBC, 'Hairstyles', 'Rigged to Head Bone', 'glTF (Godot -Unreal)');
const OUT = fileURLToPath(new URL('../public/people/', import.meta.url));

const STYLES = ['SimpleParted', 'Long', 'Buns', 'Buzzed', 'BuzzedFemale', 'Beard'];
const CLIPS = [
  'Idle_Loop', 'Idle_Talking_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sitting_Idle_Loop',
  'Sitting_Talking_Loop', 'Interact', 'PickUp_Table', 'Death01',
];

const io = new NodeIO();
const tidy = () => prune({ keepLeaves: true, keepAttributes: true, keepSolidTextures: true });

/** A .gltf with its files. Some image names in the pack end in `_png` for no file: drop that. */
async function readGltf(path) {
  const json = JSON.parse(readFileSync(path, 'utf8'));
  const resources = {};
  for (const image of json.images ?? []) image.uri = image.uri.replace(/_png\.png$/, '.png');
  for (const { uri } of [...(json.buffers ?? []), ...(json.images ?? [])]) {
    resources[uri] = new Uint8Array(readFileSync(join(dirname(path), decodeURI(uri))));
  }
  return io.readJSON({ json, resources });
}

/** A texture cut to at most `max` px: PNG for normals (no blocks in the light), JPEG for the rest. */
async function shrink(texture, max, png) {
  const image = sharp(texture.getImage()).resize(max, max, { fit: 'inside', withoutEnlargement: true }).removeAlpha();
  const out = png ? image.png({ compressionLevel: 9, effort: 10 }) : image.jpeg({ quality: 85, mozjpeg: true });
  texture.setImage(new Uint8Array(await out.toBuffer())).setMimeType(png ? 'image/png' : 'image/jpeg');
  texture.setURI('');
}

/** A body with its eyes and brows: the game needs no second UV set or vertex colours (all white). */
async function body(source, out) {
  const doc = await readGltf(join(BODIES, source));
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      for (const name of prim.listSemantics()) {
        if (/^(COLOR_\d+|TEXCOORD_[1-9])$/.test(name)) prim.setAttribute(name, null);
      }
    }
  }
  for (const material of doc.getRoot().listMaterials()) {
    const small = /Hair|Eye/.test(material.getName());
    const normal = material.getNormalTexture();
    const colour = material.getBaseColorTexture();
    const rough = material.getMetallicRoughnessTexture();
    if (normal) await shrink(normal, 512, true);
    if (colour) await shrink(colour, small ? 512 : 1024, false);
    if (rough) await shrink(rough, 512, false);
  }
  await doc.transform(tidy());
  await io.write(join(OUT, out), doc);
}

/**
 * All the hairs in one file: one armature (the whole skeleton, every bone under its own name, as the
 * man's hair has it) and for each style a mesh with its own skin, so each keeps its own bind pose
 * (the men's and women's heads sit differently) and follows whichever Head bone it is bound to.
 */
async function hair() {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene('Scene');
  doc.getRoot().setDefaultScene(scene);
  const textures = new Map();
  const materials = new Map();
  let armature;
  let bones;

  const accessor = (from) => doc.createAccessor().setType(from.getType()).setArray(from.getArray().slice())
    .setNormalized(from.getNormalized()).setBuffer(buffer);
  const copyNode = (from) => {
    const to = doc.createNode(from.getName()).setTranslation(from.getTranslation())
      .setRotation(from.getRotation()).setScale(from.getScale());
    for (const child of from.listChildren()) if (!child.getMesh()) to.addChild(copyNode(child));
    return to;
  };
  const texture = async (from, png) => {
    const name = from.getURI().replace(/\.png$/, '');
    if (!textures.has(name)) {
      const to = doc.createTexture(name).setImage(from.getImage()).setMimeType(from.getMimeType());
      await shrink(to, 512, png);
      textures.set(name, to);
    }
    return textures.get(name);
  };

  for (const style of STYLES) {
    const source = await readGltf(join(HAIRS, `Hair_${style}.gltf`));
    const sourceNode = source.getRoot().listNodes().find((n) => n.getMesh());
    const sourceSkin = sourceNode.getSkin();
    const names = sourceSkin.listJoints().map((j) => j.getName());
    if (!armature) {
      armature = copyNode(source.getRoot().listScenes()[0].listChildren()[0]);
      scene.addChild(armature);
      const all = new Map();
      armature.traverse((n) => all.set(n.getName(), n));
      bones = names.map((n) => all.get(n));
    } else if (names.join() !== bones.map((b) => b.getName()).join()) {
      throw new Error(`Hair_${style}: a different skeleton`);
    }

    const sourcePrim = sourceNode.getMesh().listPrimitives()[0];
    const from = sourcePrim.getMaterial();
    const key = `${from.getName()} ${from.getRoughnessFactor()}`;
    if (!materials.has(key)) {
      materials.set(key, doc.createMaterial(from.getName()).setDoubleSided(true).setMetallicFactor(0)
        .setRoughnessFactor(from.getRoughnessFactor())
        .setBaseColorTexture(await texture(from.getBaseColorTexture(), false))
        .setNormalTexture(await texture(from.getNormalTexture(), true)));
    }

    const prim = doc.createPrimitive().setMaterial(materials.get(key)).setIndices(accessor(sourcePrim.getIndices()));
    for (const name of ['POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0']) {
      prim.setAttribute(name, accessor(sourcePrim.getAttribute(name)));
    }
    const skin = doc.createSkin(style).setInverseBindMatrices(accessor(sourceSkin.getInverseBindMatrices()));
    for (const bone of bones) skin.addJoint(bone);
    armature.addChild(doc.createNode(style).setMesh(doc.createMesh(style).addPrimitive(prim)).setSkin(skin));
  }
  await io.write(join(OUT, 'hair.glb'), doc);
}

/** The motions alone: the skeleton's nodes and the clips the game plays. */
async function moves() {
  const doc = await io.read(join(UAL, 'Unreal-Godot', 'UAL1_Standard.glb'));
  const root = doc.getRoot();
  const animations = new Map(root.listAnimations().map((a) => [a.getName(), a]));
  const missing = CLIPS.filter((c) => !animations.has(c));
  if (missing.length) throw new Error(`no such clips: ${missing.join(', ')}`);
  for (const [name, a] of animations) {
    const drop = CLIPS.includes(name) ? [] : a.listChannels();
    // Scale channels that only ever say "1" are weight without meaning.
    for (const c of CLIPS.includes(name) ? a.listChannels() : []) {
      if (c.getTargetPath() === 'scale' && c.getSampler().getOutput().getArray().every((v) => Math.abs(v - 1) < 1e-3)) drop.push(c);
    }
    for (const channel of drop) {
      channel.getSampler().dispose();
      channel.dispose();
    }
    if (!CLIPS.includes(name)) a.dispose();
  }
  for (const node of root.listNodes()) if (node.getMesh()) node.dispose();
  for (const list of [root.listMeshes(), root.listSkins(), root.listMaterials(), root.listTextures()]) {
    for (const thing of list) thing.dispose();
  }
  await doc.transform(resample(), tidy());
  await io.write(join(OUT, 'moves.glb'), doc);
}

/** The widest image in a glb, 0 if it has none. */
async function widest(file) {
  const doc = await io.read(join(OUT, file));
  let max = 0;
  for (const t of doc.getRoot().listTextures()) max = Math.max(max, (await sharp(t.getImage()).metadata()).width);
  return max;
}

const LICENSE = `The people in this folder are built by scripts/people.mjs from two packs by Quaternius
(https://quaternius.com), free versions, both released as CC0:

- man.glb, woman.glb: Universal Base Characters[Standard], Base Characters/Godot - UE/
  Superhero_Male_FullBody.gltf and Superhero_Female_FullBody.gltf, with their textures.
- hair.glb: Universal Base Characters[Standard], Hairstyles/Rigged to Head Bone/
  glTF (Godot -Unreal)/Hair_*.gltf, with their textures.
- moves.glb: Universal Animation Library[Standard], Unreal-Godot/UAL1_Standard.glb.

License:
CC0 1.0 Universal (CC0 1.0)
Public Domain Dedication
https://creativecommons.org/publicdomain/zero/1.0/
`;

mkdirSync(OUT, { recursive: true });
await body('Superhero_Male_FullBody.gltf', 'man.glb');
await body('Superhero_Female_FullBody.gltf', 'woman.glb');
await hair();
await moves();
writeFileSync(join(OUT, 'LICENSE.txt'), LICENSE);

const manifest = [];
for (const file of ['man.glb', 'woman.glb', 'hair.glb', 'moves.glb']) {
  manifest.push({ file, bytes: statSync(join(OUT, file)).size, maxImage: await widest(file) });
}
writeFileSync(join(OUT, 'files.json'), `${JSON.stringify(manifest, null, 2)}\n`);
for (const m of manifest) console.log(`${m.file.padEnd(10)} ${(m.bytes / 1024).toFixed(0).padStart(5)} KB  widest image ${m.maxImage}`);
console.log(`in all     ${(manifest.reduce((s, m) => s + m.bytes, 0) / 1024).toFixed(0).padStart(5)} KB`);
