import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../../src/people/kit';
import { kitNow, onKit, setKit } from '../../src/people/kitNow';
import { idleOf, type MoveChoice } from '../../src/people/moves';
import type { Person3D } from '../../src/people/person3d';
import { LOOKS, parts } from './kitParts';

const choice = (stand: MoveChoice['stand']): MoveChoice => ({ stand, sit: 'Sitting_Idle_Loop', sat: 0, rate: 1, lean: 0 });
const meshes = (p: Person3D): THREE.SkinnedMesh[] => {
  const out: THREE.SkinnedMesh[] = [];
  p.root.traverse((o) => o instanceof THREE.SkinnedMesh && out.push(o));
  return out;
};
/** A person's action for a clip, by its name. */
const act = (p: Person3D, name: string): THREE.AnimationAction | null => p.mixer.existingAction((p.mixer.getRoot() as THREE.Object3D).animations.find((c) => c.name === name)!);
const IDLE = idleOf(0);

describe('a person and their motions', () => {
  const P = parts(), kit = new Kit(P);

  it('gives a person their own skeleton, not the file\'s', () => {
    const p = kit.person(LOOKS, 1), file = new Set<THREE.Object3D>();
    P.scene.traverse((o) => file.add(o));
    const all = meshes(p);
    expect(all).toHaveLength(1);
    for (const b of all[0].skeleton.bones) {
      expect(file.has(b)).toBe(false);
      let o: THREE.Object3D | null = b;
      while (o && o !== p.root) o = o.parent;
      expect(o).toBe(p.root);
    }
  });

  it('crossfades into the walk in 0.3 s', () => {
    const p = kit.person(LOOKS, 3);
    p.pose(choice(IDLE), 0, 0.016);
    const walk = () => act(p, 'Walk_Loop')?.getEffectiveWeight() ?? 0;
    for (let t = 0; t < 0.15 - 1e-9; t += 0.05) p.pose({ ...choice('Walk_Loop'), rate: 0.8 }, 0, 0.05);
    expect(walk()).toBeCloseTo(0.5, 5);
    for (let t = 0; t < 0.15 - 1e-9; t += 0.05) p.pose({ ...choice('Walk_Loop'), rate: 0.8 }, 0, 0.05);
    expect(walk()).toBeCloseTo(1, 5);
    expect(act(p, IDLE)!.getEffectiveWeight()).toBeCloseTo(0, 5);
    expect(act(p, 'Walk_Loop')!.timeScale).toBeCloseTo(0.8);
    // Fading out, the walk keeps its last rate.
    p.pose(choice(IDLE), 0, 0.05);
    expect(act(p, 'Walk_Loop')!.timeScale).toBeCloseTo(0.8);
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
    p.pose(choice(IDLE), 0.5, 0.016);
    const first = angle();
    p.pose(choice(IDLE), 0.5, 0.016);
    p.pose(choice(IDLE), 0.5, 0.016);
    expect(first).toBeCloseTo(0.5, 2);
    expect(angle()).toBeCloseTo(first, 5);
  });

  it('keeps the motion\'s own head and adds the turn, even when the motion does not change (dt 0)', () => {
    // An idle whose head is bowed and never moves: the mixer writes it once, then leaves the bone alone.
    const bow = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.4);
    const idle = new THREE.AnimationClip(IDLE, 1, [new THREE.QuaternionKeyframeTrack('Head.quaternion', [0, 1], [...bow.toArray(), ...bow.toArray()])]);
    const k = new Kit({ ...parts(), clips: [idle] }), p = k.person(LOOKS, 1), head = p.root.getObjectByName('Head')!;
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.5 * 0.75), want = turn.clone().multiply(bow);
    p.pose(choice(IDLE), 0.5, 0);
    const first = head.quaternion.clone();
    p.pose(choice(IDLE), 0.5, 0);
    for (const got of [first, head.quaternion]) expect(Math.abs(got.dot(want))).toBeCloseTo(1, 6);
    // And with no turn, the bow alone.
    p.pose(choice(IDLE), 0, 0);
    expect(Math.abs(head.quaternion.dot(bow))).toBeCloseTo(1, 6);
  });

  it('takes a nod off when holding a motion that does not move the neck', () => {
    // The idle bows the neck; the talking motion leaves it be.
    const P = parts(), bow = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.2).toArray();
    P.clips.find((c) => c.name === IDLE)!.tracks.push(new THREE.QuaternionKeyframeTrack('Neck.quaternion', [0, 1], [...bow, ...bow]));
    const p = new Kit(P).person(LOOKS, 1), neck = p.root.getObjectByName('Neck')!, rest = neck.quaternion.clone();
    p.hold(IDLE, 0);
    p.nod(-0.6);
    expect(neck.quaternion.angleTo(rest)).toBeCloseTo(0.4, 5);
    p.hold('Idle_Talking_Loop', 0);
    expect(neck.quaternion.angleTo(rest)).toBeLessThan(1e-6);
  });

  it('culls every part by one sphere round the whole person, set at once (not skinned on the CPU when first drawn)', () => {
    const p = kit.person(LOOKS, 1);
    p.root.updateMatrixWorld(true);
    const head = p.root.getObjectByName('Head')!.getWorldPosition(new THREE.Vector3()), hips = p.root.getObjectByName('Body')!.getWorldPosition(new THREE.Vector3());
    for (const m of meshes(p)) {
      expect(m.frustumCulled).toBe(true);
      expect(m.boundingSphere).not.toBeNull();
      const s = m.boundingSphere!.clone().applyMatrix4(m.matrixWorld);
      for (const at of [head, hips]) expect(s.containsPoint(at)).toBe(true);
    }
  });

  it('turns the head toward who they talk to', () => {
    const p = kit.person(LOOKS, 1);
    p.pose(choice(IDLE), 0.8, 0.016);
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
