import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { describe, expect, it } from 'vitest';
import type { Looks } from '../../src/data/people';
import { buildOf, Kit, type KitParts } from '../../src/people/kit';
import { kitNow, onKit, setKit } from '../../src/people/kitNow';
import type { MoveChoice } from '../../src/people/moves';
import type { Person3D } from '../../src/people/person3d';

/** A chain of bones named as the real ones, feet at 0, the body facing +z, and a "nose" in front of the head. */
const CHAIN: [name: string, y: number, z?: number][] = [['root', 0], ['pelvis', 0.95], ['spine_01', 0.1], ['spine_02', 0.15], ['spine_03', 0.15], ['neck_01', 0.15], ['Head', 0.1], ['nose', 0.05, 0.1]];

function bones(): THREE.Bone[] {
  const out: THREE.Bone[] = [];
  for (const [name, y, z = 0] of CHAIN) {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(0, y, z);
    out.at(-1)?.add(b);
    out.push(b);
  }
  return out;
}

/** A box on each bone from the pelvis to the head, skinned wholly to it. */
function bodyGeometry(): THREE.BufferGeometry {
  let y = 0;
  const parts = CHAIN.slice(1, 7).map(([, dy], i) => {
    y += dy;
    const g = new THREE.BoxGeometry(0.3, 0.12, 0.2, 2, 2, 2).translate(0, y + 0.05, 0);
    const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let k = 0; k < n; k++) {
      si[k * 4] = i + 1;
      sw[k * 4] = 1;
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    return g;
  });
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

function parts(): KitParts {
  const hair = skinned('SimpleParted', new THREE.BoxGeometry(0.2, 0.05, 0.2).translate(0, 1.65, 0).setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(24 * 4).fill(0).map((_, i) => (i % 4 ? 0 : 6)), 4)).setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(24 * 4).map((_, i) => (i % 4 ? 0 : 1)), 4)));
  return { man: skinned('SuperHero_Male', bodyGeometry()), woman: skinned('Superhero_Female', bodyGeometry()), hair: { SimpleParted: hair }, clips: clips() };
}

const LOOKS: Looks = { body: 'man', cloth: 0x35597a, trim: 0x2d333c, skin: 0xd9a27e, hair: 0x2b1d14, style: 'short', tall: 1 };
const choice = (stand: MoveChoice['stand']): MoveChoice => ({ stand, sit: 'Sitting_Idle_Loop', sat: 0, rate: 1, lean: 0 });
const meshes = (p: Person3D): THREE.SkinnedMesh[] => {
  const out: THREE.SkinnedMesh[] = [];
  p.root.traverse((o) => o instanceof THREE.SkinnedMesh && out.push(o));
  return out;
};
const materials = (p: Person3D): Set<THREE.Material> => new Set(meshes(p).map((m) => m.material as THREE.Material));
const bodyOf = (p: Person3D): THREE.SkinnedMesh => meshes(p).find((m) => /SuperHero|Superhero/.test(m.name))!;
/** A person's action for a clip, by its name. */
const act = (p: Person3D, name: string): THREE.AnimationAction | null => p.mixer.existingAction((p.mixer.getRoot() as THREE.Object3D).animations.find((c) => c.name === name)!);
const seedOf = (build: number, not = -1): number => {
  for (let s = 1; ; s++) if (buildOf(s) === build && s !== not) return s;
};

describe('the kit and a person', () => {
  const P = parts(), kit = new Kit(P);

  it('gives a person their own skeleton, not the template body\'s', () => {
    const p = kit.person(LOOKS, 1), template = new Set<THREE.Object3D>();
    P.man.traverse((o) => template.add(o));
    const all = meshes(p);
    expect(all.length).toBeGreaterThanOrEqual(3);
    for (const m of all) {
      for (const b of m.skeleton.bones) {
        expect(template.has(b)).toBe(false);
        let o: THREE.Object3D | null = b;
        while (o && o !== p.root) o = o.parent;
        expect(o).toBe(p.root);
      }
    }
    const hair = all.find((m) => m.name === 'SimpleParted')!;
    expect(hair.skeleton.bones[6].name).toBe('Head');
  });

  it('does not share materials between people in different colours', () => {
    const a = kit.person(LOOKS, 1), b = kit.person({ ...LOOKS, cloth: 0x8a4b32 }, 1);
    for (const m of materials(a)) expect(materials(b).has(m)).toBe(false);
  });

  it('shares the shaped geometry between people of the same body and build', () => {
    const s = seedOf(2), t = seedOf(2, s);
    const a = kit.person(LOOKS, s), b = kit.person({ ...LOOKS, cloth: 0x8a4b32 }, t), c = kit.person(LOOKS, seedOf(0)), w = kit.person({ ...LOOKS, body: 'woman' }, s);
    expect(bodyOf(a).geometry).toBe(bodyOf(b).geometry);
    expect(bodyOf(a).geometry).not.toBe(bodyOf(c).geometry);
    expect(bodyOf(a).geometry).not.toBe(bodyOf(w).geometry);
    expect(bodyOf(a).geometry).not.toBe((P.man.getObjectByName('SuperHero_Male') as THREE.SkinnedMesh).geometry);
  });

  it('picks builds 40 % average, 30 % lean, 30 % heavy', () => {
    const n = [0, 0, 0];
    for (let s = 0; s < 3000; s++) n[buildOf(s)]++;
    expect(n[0] / 3000).toBeCloseTo(0.3, 1);
    expect(n[1] / 3000).toBeCloseTo(0.4, 1);
    expect(n[2] / 3000).toBeCloseTo(0.3, 1);
  });

  it('crossfades into the walk in 0.3 s', () => {
    const p = kit.person(LOOKS, 3);
    p.pose(choice('Idle_Loop'), 0, 0.016);
    const walk = () => act(p, 'Walk_Loop')?.getEffectiveWeight() ?? 0;
    for (let t = 0; t < 0.15 - 1e-9; t += 0.05) p.pose({ ...choice('Walk_Loop'), rate: 0.8 }, 0, 0.05);
    expect(walk()).toBeCloseTo(0.5, 5);
    for (let t = 0; t < 0.15 - 1e-9; t += 0.05) p.pose({ ...choice('Walk_Loop'), rate: 0.8 }, 0, 0.05);
    expect(walk()).toBeCloseTo(1, 5);
    expect(act(p, 'Idle_Loop')!.getEffectiveWeight()).toBeCloseTo(0, 5);
    expect(act(p, 'Walk_Loop')!.timeScale).toBeCloseTo(0.8);
    // Fading out, the walk keeps its last rate.
    p.pose(choice('Idle_Loop'), 0, 0.05);
    expect(act(p, 'Walk_Loop')!.timeScale).toBeCloseTo(0.8);
  });

  it('keeps only turns from the clips, and the pelvis moved to this body\'s size', () => {
    const p = kit.person(LOOKS, 1), all = p.mixer.getRoot() as THREE.Object3D;
    const tracks = all.animations.flatMap((c) => c.tracks.map((t) => t.name));
    expect(tracks).not.toContain('spine_01.position');
    const pelvis = all.animations.find((c) => c.name === 'Idle_Loop')!.tracks.find((t) => t.name === 'pelvis.position')!;
    expect(pelvis.values[1]).toBeCloseTo(0.95, 5);
  });

  it('disposes its own materials but not the shared geometry', () => {
    const p = kit.person({ ...LOOKS, apron: 0x474e5a, coat: true, glasses: true }, 1), gone = new Set<unknown>();
    const geos = new Set(meshes(p).map((m) => m.geometry));
    for (const g of geos) g.addEventListener('dispose', () => gone.add(g));
    const mats = materials(p), skeletons = new Set(meshes(p).map((m) => m.skeleton));
    for (const m of mats) m.addEventListener('dispose', () => gone.add(m));
    // A skeleton that has been drawn holds a bone texture, freed only by its dispose.
    for (const k of skeletons) k.boneTexture = new THREE.DataTexture(new Float32Array(4), 1, 1);
    const textures = [...skeletons].map((k) => k.boneTexture!);
    for (const t of textures) t.addEventListener('dispose', () => gone.add(t));
    p.dispose();
    for (const m of mats) expect(gone.has(m)).toBe(true);
    for (const g of geos) expect(gone.has(g)).toBe(false);
    expect(skeletons.size).toBeGreaterThanOrEqual(2);
    for (const t of textures) expect(gone.has(t)).toBe(true);
  });

  it('faces −z, as the game\'s figures do', () => {
    const p = kit.person(LOOKS, 1);
    p.root.updateMatrixWorld(true);
    const nose = p.root.getObjectByName('nose')!.getWorldPosition(new THREE.Vector3()), head = p.root.getObjectByName('Head')!.getWorldPosition(new THREE.Vector3());
    expect(nose.z).toBeLessThan(head.z - 0.05);
  });

  it('turns the head by the same angle frame after frame, not more and more', () => {
    const p = kit.person(LOOKS, 1), angle = () => {
      p.root.updateMatrixWorld(true);
      const nose = p.root.getObjectByName('nose')!.getWorldPosition(new THREE.Vector3()), head = p.root.getObjectByName('Head')!.getWorldPosition(new THREE.Vector3());
      return Math.atan2(-(nose.x - head.x), -(nose.z - head.z));
    };
    p.pose(choice('Idle_Loop'), 0.5, 0.016);
    const first = angle();
    p.pose(choice('Idle_Loop'), 0.5, 0.016);
    p.pose(choice('Idle_Loop'), 0.5, 0.016);
    expect(first).toBeCloseTo(0.5, 2);
    expect(angle()).toBeCloseTo(first, 5);
  });

  it('turns the head toward who they talk to', () => {
    const p = kit.person(LOOKS, 1);
    p.pose(choice('Idle_Loop'), 0.8, 0.016);
    p.root.updateMatrixWorld(true);
    const nose = p.root.getObjectByName('nose')!.getWorldPosition(new THREE.Vector3()), head = p.root.getObjectByName('Head')!.getWorldPosition(new THREE.Vector3());
    // Turned by 0.8 about up from facing −z: the nose goes toward −x.
    expect(Math.atan2(-(nose.x - head.x), -(nose.z - head.z))).toBeCloseTo(0.8, 2);
  });
});

describe('the kit, once loaded', () => {
  it('is null until set, then given to whoever waits for it', () => {
    expect(kitNow()).toBeNull();
    const got: Kit[] = [];
    onKit((k) => got.push(k));
    const kit = new Kit(parts());
    setKit(kit);
    expect(kitNow()).toBe(kit);
    onKit((k) => got.push(k));
    expect(got).toEqual([kit, kit]);
  });
});
