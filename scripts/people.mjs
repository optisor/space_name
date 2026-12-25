/**
 * Makes the game's people file, public/people/people.glb, from Quaternius' public domain packs unpacked in
 * Downloads: Ultimate Modular Men and Women (the parts and their own motions) and the Universal Animation
 * Library (the sit, talk and walk motions, retargeted onto the packs' skeleton here, once). Run with `npm run people`;
 * the built files are committed.
 *
 * The file holds one skeleton (the men's Worker `CharacterArmature`, 62 joints) and two skins on those same
 * joints: `man` (the men's and the astronaut's bind pose) and `woman` (the women's: hips 11 cm higher, shoulders
 * narrower, other bone rolls), since no one bind pose fits both. The nodes stand at the men's rest (their bind
 * pose). The women's rest is in the armature's extras (`rest.woman`, local `{ t, r, s }` by glTF node name; the
 * same as the woman skin's bind pose), and women play the `w:` clips, their own and those retargeted on that rest.
 */
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { prune, quantize, reorder, resample, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three';

const downloads = join(homedir(), 'Downloads');
const MEN = join(downloads, 'Quaternius Ultimate Modular Men', 'extracted');
const WOMEN = join(downloads, 'Quaternius Ultimate Modular Women', 'extracted');
const UAL = join(downloads, 'Quaternius UAL', 'Universal Animation Library[Standard]', 'Unreal-Godot', 'UAL1_Standard.glb');
const OUT = fileURLToPath(new URL('../public/people/', import.meta.url));

/** Each character used: its body (`m`, `w`, or `a` for the astronaut, on the men's skeleton), file and name. */
const CHARACTERS = [
  ...['Worker', 'Casual Character', 'Hoodie Character', 'Business Man', 'Farmer', 'Beach Character', 'Punk', 'Adventurer']
    .map((file) => ({ body: 'm', dir: MEN, file, name: file })),
  { body: 'a', dir: MEN, file: 'Astronaut', name: 'Astronaut' },
  ...['Worker', 'Animated Woman', 'Suit', 'Punk', 'Sci Fi Character', 'Soldier', 'Adventurer']
    .map((file) => ({ body: 'w', dir: WOMEN, file, name: file })),
  // The second Animated Woman (her mesh is called Formal) comes with poly.pizza's id in its file name.
  { body: 'w', dir: WOMEN, file: 'Animated Woman-nIItLV9nxS', name: 'Animated Woman 2' },
];
/** Things some characters hold or carry, left out. */
const DROP = /^(Backpack|Pistol|Sword)$/;
/** A part's node name: `<Name>_Head`, `_Body`, `_Legs` (or `_Pants`) and `_Feet`. */
const PART = /_(Head|Body|Legs|Pants|Feet)$/;
/**
 * The pack's own motions the game plays, named without their `CharacterArmature|` prefix. Not the pack's `Walk`:
 * its knees stay bent and its ankles kink; the game walks in UAL's `Walk_Loop`.
 */
const PACK_CLIPS = ['Idle', 'Idle_Neutral', 'Run', 'Interact', 'Death', 'Wave'];
/** The game's recorded motions (UAL, Unreal bone names) the pack lacks, and its walk. */
const UAL_CLIPS = ['Sitting_Idle_Loop', 'Sitting_Talking_Loop', 'Idle_Talking_Loop', 'PickUp_Table', 'Walk_Loop'];
const FPS = 30;
/**
 * The vertex data kept. The pack is flat-shaded (a normal per face), so the game draws it with `flatShading` and
 * needs no normals; without them the faces' corners weld into shared vertices, a quarter as many.
 */
const SEMANTICS = ['POSITION', 'JOINTS_0', 'WEIGHTS_0'];

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const name = THREE.PropertyBinding.sanitizeNodeName;

/**
 * A glTF scene as a three tree with no meshes, every object named as three names it (`Foot.L` is `FootL`), posed
 * as its nodes are, or as `rest` says (local `{ t, r, s }` by glTF node name) where it has the node.
 */
function tree(doc, rest = {}) {
  const joints = new Set(doc.getRoot().listSkins().flatMap((s) => s.listJoints()));
  const byName = {};
  const make = (node) => {
    const o = joints.has(node) ? new THREE.Bone() : new THREE.Object3D();
    const r = rest[node.getName()];
    o.name = name(node.getName());
    o.position.fromArray(r?.t ?? node.getTranslation());
    o.quaternion.fromArray(r?.r ?? node.getRotation());
    o.scale.fromArray(r?.s ?? node.getScale());
    byName[o.name] = o;
    for (const child of node.listChildren()) if (!child.getMesh()) o.add(make(child));
    return o;
  };
  const root = new THREE.Object3D();
  for (const node of doc.getRoot().listScenes()[0].listChildren()) if (!node.getMesh()) root.add(make(node));
  root.updateMatrixWorld(true);
  return { root, bones: byName };
}

// ---------- the retarget: the game's Unreal-named motions onto the pack's bones ----------

/** Unreal bone to pack bone. */
const MAP = { pelvis: 'Body', spine_01: 'Abdomen', spine_02: 'Torso', spine_03: 'Chest', neck_01: 'Neck', Head: 'Head' };
/** For limbs: a child of the Unreal bone and of the pack bone, to line the two rest poses up by direction. */
const DIR = {};
for (const [s, t] of [['l', 'L'], ['r', 'R']]) {
  Object.assign(MAP, {
    [`clavicle_${s}`]: `Shoulder${t}`, [`upperarm_${s}`]: `UpperArm${t}`, [`lowerarm_${s}`]: `LowerArm${t}`, [`hand_${s}`]: `Wrist${t}`,
    [`thigh_${s}`]: `UpperLeg${t}`, [`calf_${s}`]: `LowerLeg${t}`, [`foot_${s}`]: `Foot${t}`,
  });
  Object.assign(DIR, {
    [`clavicle_${s}`]: [`upperarm_${s}`, `UpperArm${t}`], [`upperarm_${s}`]: [`lowerarm_${s}`, `LowerArm${t}`],
    [`lowerarm_${s}`]: [`hand_${s}`, `Wrist${t}`], [`hand_${s}`]: [`middle_01_${s}`, `Middle1${t}`],
    [`thigh_${s}`]: [`calf_${s}`, `LowerLeg${t}`], [`calf_${s}`]: [`foot_${s}`, `LowerLeg${t}_end`],
  });
  for (const [fs, ft] of [['index', 'Index'], ['middle', 'Middle'], ['ring', 'Ring'], ['pinky', 'Pinky'], ['thumb', 'Thumb']]) {
    for (let i = 1; i <= 3; i++) {
      // The pack's fingers start at the wrist (Index1 is the palm bone), so the game's knuckle bones go one down.
      const o = ft === 'Thumb' ? 0 : 1;
      MAP[`${fs}_0${i}_${s}`] = `${ft}${i + o}${t}`;
      if (i + o < (ft === 'Thumb' ? 3 : 4)) {
        DIR[`${fs}_0${i}_${s}`] = [i < 3 ? `${fs}_0${i + 1}_${s}` : `${fs}_04_leaf_${s}`, `${ft}${i + o + 1}${t}`];
      }
    }
  }
}

const wp = (o) => o.getWorldPosition(new THREE.Vector3());
const wq = (o) => o.getWorldQuaternion(new THREE.Quaternion());

/**
 * Plays an Unreal-named clip on `source` and turns `target`'s bones to match, frame by frame:
 * each bone takes the source bone's turn from its rest (`Sw · Sw0⁻¹`), applied to its own rest lined up by limb
 * direction (`R · Tw0`); the hips move by the pelvis's offset scaled by leg height; each foot (which hangs from
 * the root, not the shin) is put at its shin's end.
 */
function retarget(source, target) {
  const sn = source.bones;
  const tn = target.bones;
  const depth = (o) => { let d = 0; for (; o.parent; o = o.parent) d++; return d; };
  const pairs = Object.entries(MAP).filter(([s, t]) => sn[s] && tn[t]).map(([s, t]) => {
    const S = sn[s];
    const T = tn[t];
    const R = new THREE.Quaternion();
    const d = DIR[s];
    if (d && sn[d[0]] && tn[d[1]]) {
      const a = wp(tn[d[1]]).sub(wp(T));
      const b = wp(sn[d[0]]).sub(wp(S));
      if (a.length() > 1e-4 && b.length() > 1e-4) R.setFromUnitVectors(a.normalize(), b.normalize());
    }
    return { S, T, Sw0inv: wq(S).invert(), RTw0: R.multiply(wq(T)), depth: depth(T) };
  }).sort((a, b) => (/^Foot/.test(a.T.name) - /^Foot/.test(b.T.name)) || a.depth - b.depth);
  const pelvis0 = source.root.worldToLocal(wp(sn.pelvis));
  const body0 = target.root.worldToLocal(wp(tn.Body));
  const k = wp(tn.UpperLegL).y / wp(sn.thigh_l).y;
  const pq = new THREE.Quaternion();
  return {
    pairs,
    apply() {
      source.root.updateMatrixWorld(true);
      for (const { S, T, Sw0inv, RTw0 } of pairs) {
        const turn = wq(S).multiply(Sw0inv).multiply(RTw0);
        T.parent.getWorldQuaternion(pq);
        T.quaternion.copy(pq.invert().multiply(turn));
        if (T.name === 'Body') {
          const d = source.root.worldToLocal(wp(sn.pelvis)).sub(pelvis0).multiplyScalar(k);
          T.position.copy(T.parent.worldToLocal(target.root.localToWorld(body0.clone().add(d))));
        }
        if (/^Foot[LR]$/.test(T.name)) {
          T.updateMatrixWorld(true);
          T.position.copy(T.parent.worldToLocal(wp(tn[`LowerLeg${T.name[4]}_end`])));
        }
        T.updateMatrixWorld(true);
      }
    },
  };
}

/** Sets a three tree to a glTF clip's pose at time `t` (linear keys, as the UAL's are). */
function poser(clip, bones) {
  const tracks = clip.listChannels().map((c) => {
    const s = c.getSampler();
    if (s.getInterpolation() !== 'LINEAR') throw new Error(`${clip.getName()}: ${s.getInterpolation()} keys`);
    const path = c.getTargetPath();
    const size = path === 'rotation' ? 4 : 3;
    const Interp = path === 'rotation' ? THREE.QuaternionLinearInterpolant : THREE.LinearInterpolant;
    const out = new Float32Array(size);
    return {
      bone: bones[name(c.getTargetNode().getName())],
      prop: { translation: 'position', rotation: 'quaternion', scale: 'scale' }[path],
      interp: new Interp(s.getInput().getArray(), s.getOutput().getArray(), size, out),
    };
  });
  const duration = Math.max(...clip.listSamplers().map((s) => s.getInput().getMax([])[0]));
  return { duration, at(t) { for (const k of tracks) if (k.bone) k.bone[k.prop].fromArray(k.interp.evaluate(t)); } };
}

/** The UAL clips retargeted onto `target` (a three tree at its rest): per clip, keyframe arrays by bone. */
function retargetClips(ual, target) {
  const out = [];
  for (const clipName of UAL_CLIPS) {
    const clip = ual.getRoot().listAnimations().find((a) => a.getName() === clipName);
    if (!clip) throw new Error(`UAL has no ${clipName}`);
    const source = tree(ual);
    const t = { root: target.root.clone(), bones: {} };
    t.root.traverse((o) => { t.bones[o.name] = o; });
    t.root.updateMatrixWorld(true);
    const r = retarget(source, t);
    const play = poser(clip, source.bones);
    const frames = Math.max(1, Math.round(play.duration * FPS));
    const times = new Float32Array(frames + 1);
    const tracks = r.pairs.map(({ T }) => ({ bone: T.name, path: 'rotation', values: new Float32Array((frames + 1) * 4) }));
    const moved = ['Body', 'FootL', 'FootR'].map((bone) => ({ bone, path: 'translation', values: new Float32Array((frames + 1) * 3) }));
    for (let f = 0; f <= frames; f++) {
      times[f] = Math.min(f / FPS, play.duration);
      play.at(times[f]);
      r.apply();
      r.pairs.forEach(({ T }, i) => {
        const q = T.quaternion;
        // Keep each key on the same side as the last, so the keys between them turn the short way.
        if (f > 0) {
          const v = tracks[i].values;
          const o = (f - 1) * 4;
          if (q.x * v[o] + q.y * v[o + 1] + q.z * v[o + 2] + q.w * v[o + 3] < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        }
        q.toArray(tracks[i].values, f * 4);
      });
      for (const m of moved) t.bones[m.bone].position.toArray(m.values, f * 3);
    }
    out.push({ name: clipName, times, tracks: [...tracks, ...moved] });
  }
  return out;
}

// ---------- the file ----------

const docs = new Map();
for (const c of CHARACTERS) docs.set(c, await io.read(join(c.dir, `${c.file}.glb`)));
const ual = await io.read(UAL);
const manDoc = docs.get(CHARACTERS.find((c) => c.body === 'm' && c.file === 'Worker'));
const womanDoc = docs.get(CHARACTERS.find((c) => c.body === 'w' && c.file === 'Worker'));

/** The joints of a file's character skins (not those of things it holds). */
const skinsOf = (doc) => doc.getRoot().listNodes().filter((n) => n.getSkin() && !DROP.test(n.getName())).map((n) => n.getSkin());
const jointNames = (skin) => skin.listJoints().map((j) => j.getName()).join();
const binds = (skin) => skin.getInverseBindMatrices().getArray();
const same = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-4);

const JOINTS = jointNames(skinsOf(manDoc)[0]);
const BINDS = { m: binds(skinsOf(manDoc)[0]), w: binds(skinsOf(womanDoc)[0]) };
BINDS.a = BINDS.m;
for (const [c, doc] of docs) {
  for (const skin of skinsOf(doc)) {
    if (jointNames(skin) !== JOINTS) throw new Error(`${c.file}: its skeleton's bones differ from the Worker's`);
    if (!same(binds(skin), BINDS[c.body])) throw new Error(`${c.file}: its bind pose differs from the ${c.body === 'w' ? "women's" : "men's"} Worker's`);
  }
}

/**
 * A body's rest: its skin's bind pose (a T-pose; the files' nodes stand in some other pose), as local `{ t, r, s }`
 * for every node under the armature by glTF name. Bone ends, in no skin, keep their offsets from their bones.
 */
function bindRest(source) {
  const skin = skinsOf(source)[0];
  const ibm = binds(skin);
  const frame = new THREE.Matrix4().fromArray(source.getRoot().listNodes().find((n) => n.getSkin() === skin).getWorldMatrix());
  const world = new Map(skin.listJoints().map((j, i) => [j, frame.clone().multiply(new THREE.Matrix4().fromArray(ibm, i * 16).invert())]));
  const rest = {};
  const visit = (node, parentWorld) => {
    const local = world.has(node) ? parentWorld.clone().invert().multiply(world.get(node)) : new THREE.Matrix4().fromArray(node.getMatrix());
    const t = new THREE.Vector3();
    const r = new THREE.Quaternion();
    const s = new THREE.Vector3();
    local.decompose(t, r, s);
    rest[node.getName()] = { t: t.toArray(), r: r.normalize().toArray(), s: s.toArray().map((v) => (Math.abs(v - 1) < 1e-4 ? 1 : v)) };
    const w = parentWorld.clone().multiply(local);
    for (const child of node.listChildren()) if (!child.getMesh()) visit(child, w);
  };
  const armature = source.getRoot().listScenes()[0].listChildren()[0].listChildren().find((n) => !n.getMesh());
  for (const child of armature.listChildren()) visit(child, new THREE.Matrix4().fromArray(armature.getWorldMatrix()));
  return rest;
}
const REST = { m: bindRest(manDoc), w: bindRest(womanDoc) };

const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene('Scene');
doc.getRoot().setDefaultScene(scene);
const copyTrs = (from, to) => to.setTranslation(from.getTranslation()).setRotation(from.getRotation()).setScale(from.getScale());

// The skeleton: the men's Worker's armature, every node under its own name, at the men's rest.
const manTop = manDoc.getRoot().listScenes()[0].listChildren()[0];
const rootNode = copyTrs(manTop, doc.createNode(manTop.getName()));
scene.addChild(rootNode);
const nodes = new Map();
const copyNode = (from) => {
  const r = REST.m[from.getName()];
  const to = r ? doc.createNode(from.getName()).setTranslation(r.t).setRotation(r.r).setScale(r.s) : copyTrs(from, doc.createNode(from.getName()));
  nodes.set(from.getName(), to);
  for (const child of from.listChildren()) if (!child.getMesh()) to.addChild(copyNode(child));
  return to;
};
const armatureFrom = manTop.listChildren().find((n) => !n.getMesh());
rootNode.addChild(copyNode(armatureFrom));
// The women's rest, for the game (three puts it in the armature's userData).
nodes.get(armatureFrom.getName()).setExtras({ rest: { woman: REST.w } });
const meshFrame = manTop.listChildren().find((n) => n.getMesh());

const accessor = (array, type) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
const skins = {};
for (const body of ['m', 'w']) {
  const skin = doc.createSkin(body === 'm' ? 'man' : 'woman').setInverseBindMatrices(accessor(BINDS[body].slice(), 'MAT4'));
  for (const j of JOINTS.split(',')) skin.addJoint(nodes.get(j));
  skins[body] = skin;
}
skins.a = skins.m;

// The parts, flat colours only: no texture coordinates or vertex colours.
const materials = new Map();
const material = (from) => {
  const key = `${from.getName()} ${from.getBaseColorFactor().join()} ${from.getRoughnessFactor()} ${from.getMetallicFactor()}`;
  if (!materials.has(key)) {
    materials.set(key, doc.createMaterial(from.getName()).setBaseColorFactor(from.getBaseColorFactor())
      .setRoughnessFactor(from.getRoughnessFactor()).setMetallicFactor(from.getMetallicFactor()));
  }
  return materials.get(key);
};
const copyAccessor = (from) => accessor(from.getArray().slice(), from.getType()).setNormalized(from.getNormalized());
for (const [c, source] of docs) {
  const parts = source.getRoot().listNodes().filter((n) => n.getSkin() && !DROP.test(n.getName()));
  const kinds = parts.map((n) => (n.getName().match(PART) ?? [])[1]?.replace('Pants', 'Legs'));
  if (kinds.includes(undefined) || [...kinds].sort().join() !== 'Body,Feet,Head,Legs') {
    throw new Error(`${c.file}: parts ${parts.map((n) => n.getName()).join(', ')}`);
  }
  parts.forEach((part, i) => {
    const label = `${c.body}:${c.name}:${kinds[i]}`;
    const mesh = doc.createMesh(label);
    for (const from of part.getMesh().listPrimitives()) {
      const prim = doc.createPrimitive().setMaterial(material(from.getMaterial())).setIndices(copyAccessor(from.getIndices()));
      for (const semantic of SEMANTICS) prim.setAttribute(semantic, copyAccessor(from.getAttribute(semantic)));
      mesh.addPrimitive(prim);
    }
    rootNode.addChild(copyTrs(meshFrame, doc.createNode(label)).setMesh(mesh).setSkin(skins[c.body]));
  });
}

/** A clip from keyframe arrays: `tracks` of `{ bone, path, values }` on one list of times. */
function writeClip(clipName, times, tracks) {
  const anim = doc.createAnimation(clipName);
  const input = accessor(times, 'SCALAR');
  for (const { bone, path, values } of tracks) {
    const sampler = doc.createAnimationSampler().setInput(input).setInterpolation('LINEAR')
      .setOutput(accessor(values, path === 'rotation' ? 'VEC4' : 'VEC3'));
    anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(bone).setTargetPath(path).setSampler(sampler));
  }
}

/**
 * Some of the pack's clips (Idle, Interact, Wave) leave bones out (the feet, the Body's turn, the torso, the
 * shoulders) and rely on the file's own node pose for them, its standing stance. Our nodes stand at the bind pose
 * (`rest`), which drops the feet under the hips; so each bone a clip leaves out whose file pose is not the rest is
 * held at the file's pose by a constant track.
 */
function holdFilePose(anim, clip, source, rest) {
  const keyed = new Set(clip.listChannels().map((c) => `${c.getTargetNode().getName()}|${c.getTargetPath()}`));
  const duration = Math.max(...clip.listSamplers().map((s) => s.getInput().getMax([])[0]));
  const visit = (n) => {
    const r = rest[n.getName()], to = nodes.get(n.getName());
    if (r && to) {
      for (const [path, value, want] of [['translation', n.getTranslation(), r.t], ['rotation', n.getRotation(), r.r], ['scale', n.getScale(), r.s]]) {
        if (keyed.has(`${n.getName()}|${path}`)) continue;
        const same = path === 'rotation'
          ? 1 - Math.abs(value.reduce((a, v, i) => a + v * want[i], 0)) <= 1e-6
          : value.every((v, i) => Math.abs(v - want[i]) <= 1e-6);
        if (same) continue;
        const sampler = doc.createAnimationSampler().setInterpolation('LINEAR').setInput(accessor(new Float32Array([0, duration]), 'SCALAR'))
          .setOutput(accessor(new Float32Array([...value, ...value]), path === 'rotation' ? 'VEC4' : 'VEC3'));
        anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(to).setTargetPath(path).setSampler(sampler));
      }
    }
    for (const c of n.listChildren()) if (!c.getMesh()) visit(c);
  };
  const armature = source.getRoot().listScenes()[0].listChildren()[0].listChildren().find((n) => !n.getMesh());
  for (const c of armature.listChildren()) visit(c);
}

// The clips: men's on the plain names, women's with `w:` before them.
const raw = new Map([...nodes.keys()].map((n) => [name(n), n]));
for (const [prefix, source, body] of [['', manDoc, 'm'], ['w:', womanDoc, 'w']]) {
  for (const clipName of PACK_CLIPS) {
    const clip = source.getRoot().listAnimations().find((a) => a.getName() === `CharacterArmature|${clipName}`);
    if (!clip) throw new Error(`no clip ${clipName}`);
    const anim = doc.createAnimation(prefix + clipName);
    for (const c of clip.listChannels()) {
      const s = c.getSampler();
      const sampler = doc.createAnimationSampler().setInterpolation(s.getInterpolation())
        .setInput(copyAccessor(s.getInput())).setOutput(copyAccessor(s.getOutput()));
      anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(nodes.get(c.getTargetNode().getName()))
        .setTargetPath(c.getTargetPath()).setSampler(sampler));
    }
    holdFilePose(anim, clip, source, REST[body]);
  }
  const rest = tree(source, REST[body]);
  for (const clip of retargetClips(ual, rest)) {
    writeClip(prefix + clip.name, clip.times, clip.tracks.map((k) => ({ ...k, bone: nodes.get(raw.get(k.bone)) })));
  }
}

// Small: weights in bytes, then meshopt's packing (three's GLTFLoader reads it with MeshoptDecoder). Positions stay
// floats, since quantizing them would fold a scale into the bind poses that a woman's rest comes from. The keys are
// thinned to 1e-6 of the armature's units (0.1 mm; it is scaled 100 to metres): resample's own 1e-4 is a centimetre
// there, and a walk's feet, thinned to it, came off their shins by up to 10 cm.
await doc.transform(
  resample({ tolerance: 1e-6 }),
  weld(),
  reorder({ encoder: MeshoptEncoder, target: 'size' }),
  quantize({ pattern: /^(JOINTS_0|WEIGHTS_0)$/ }),
  prune({ keepLeaves: true }),
);
doc.createExtension(EXTMeshoptCompression).setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
mkdirSync(OUT, { recursive: true });
await io.write(join(OUT, 'people.glb'), doc);

const LICENSE = `The people in this folder are built by scripts/people.mjs from packs by Quaternius
(https://quaternius.com), all released as CC0:

- people.glb, the parts and the pack's own motions: Ultimate Modular Men and Ultimate Modular Women.
  Pack pages: https://quaternius.com/packs/ultimatemodularcharacters.html
              https://quaternius.com/packs/ultimatemodularwomen.html
  glTF bundles (poly.pizza, "Public Domain (CC0)"):
              https://poly.pizza/bundle/Ultimate-Modular-Men-Pack-ZiH8muWqwQ
              https://poly.pizza/bundle/Ultimate-Modular-Women-Pack-aCBDXDdTNN
- people.glb, the sit, talk and walk motions (Sitting_Idle_Loop, Sitting_Talking_Loop, Idle_Talking_Loop,
  PickUp_Table, Walk_Loop), retargeted onto the packs' skeleton: Universal Animation Library[Standard],
  Unreal-Godot/UAL1_Standard.glb.

License:
CC0 1.0 Universal (CC0 1.0)
Public Domain Dedication
https://creativecommons.org/publicdomain/zero/1.0/
`;
writeFileSync(join(OUT, 'LICENSE.txt'), LICENSE);

const manifest = ['people.glb', 'LICENSE.txt'].map((file) => ({ file, bytes: statSync(join(OUT, file)).size }));
writeFileSync(join(OUT, 'files.json'), `${JSON.stringify(manifest, null, 2)}\n`);
manifest.push({ file: 'files.json', bytes: statSync(join(OUT, 'files.json')).size });
for (const m of manifest) console.log(`${m.file.padEnd(12)} ${(m.bytes / 1024).toFixed(0).padStart(5)} KB`);
console.log(`in all       ${(manifest.reduce((s, m) => s + m.bytes, 0) / 1024).toFixed(0).padStart(5)} KB`);
