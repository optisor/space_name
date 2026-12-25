import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Astronaut, BodyMarks, type FigureState } from '../../src/game/astronaut';
import { Stage } from '../../src/game/itemIcons';
import { ModelMaterials } from '../../src/game/itemModels';
import { RackSuits } from '../../src/game/rackSuits';
import { Kit } from '../../src/people/kit';
import { onKit, setKit } from '../../src/people/kitNow';
import { parts } from './kitParts';

// The kit, once set, stays set: the tests here run in order, before it and after.
const KIT = new Kit(parts());
const st: FigureState = { x: 5, y: 1, z: -2, yaw: 0.5, speed: 4, onGround: true, jetting: false, firing: false, aim: 0, time: 0 };

const scene = () => {
  const s = new THREE.Scene();
  return { s, add: (o: THREE.Object3D) => void s.add(o), detach: (o: THREE.Object3D) => void s.remove(o) };
};
/** Counts the geometries of an object's meshes that have been freed since. */
function freed(root: THREE.Object3D): () => number {
  let n = 0;
  root.traverse((o) => o instanceof THREE.Mesh && o.geometry.addEventListener('dispose', () => n++));
  return () => n;
}
const skinned = (o: THREE.Object3D) => {
  let n = 0;
  o.traverse((c) => c instanceof THREE.SkinnedMesh && n++);
  return n;
};
const mats = new ModelMaterials();

const A = scene(), astronaut = new Astronaut(A.add, A.detach, mats);
const gone = new Astronaut(A.add, A.detach, mats);
const B = scene(), bed = new THREE.Group(), marks = new BodyMarks(B.add, (o) => void o.removeFromParent(), mats);
const C = scene(), deadMarks = new BodyMarks(C.add, C.detach, mats);
const rackAt = new THREE.Group(), rack = new RackSuits(mats);
const stage = Object.assign(Object.create(Stage.prototype) as object, { mats, camera: new THREE.PerspectiveCamera(), at: new THREE.Vector3(), fig: null, render: () => {} }) as unknown as Stage;
const shownOnStage = () => (stage as unknown as { fig: { f: { root: THREE.Object3D; rig?: unknown } } }).fig.f;

describe('the real people coming after the astronaut is drawn', () => {
  it('lets a waiter be taken back', () => {
    const fn = vi.fn();
    onKit(fn)();
    astronaut.setLook({ suit: 'suit1', right: 'laser1' });
    astronaut.update(1 / 60, st);
    astronaut.visible = false;
    gone.setLook({ suit: 'suit1' });
    gone.dispose();
    B.s.add(bed);
    marks.set([{ x: 0, y: 0, z: 0, look: { suit: 'suit1' }, onMule: true }, { x: 4, y: 0, z: 0, look: {}, onMule: false }], bed);
    deadMarks.set([{ x: 4, y: 0, z: 0, look: {}, onMule: false }], null);
    deadMarks.dispose();
    rack.hang('suit2', (o) => {
      rackAt.add(o);
      return o;
    });
    stage.figure({ suit: 'suit1' }, 0, false, 100, 200);

    const old = astronaut.figure!, oldFreed = freed(old.root), oldBody = bed.children[0], bodyFreed = freed(oldBody);
    const oldSuit = rackAt.children[0], suitFreed = freed(oldSuit), oldStage = shownOnStage().root, stageFreed = freed(oldStage);
    expect(old.rig).toBeUndefined();
    setKit(KIT);
    expect(fn).not.toHaveBeenCalled();

    // The player: the same look, place, turn and visibility; the old one freed and off the scene.
    const f = astronaut.figure!;
    expect(f).not.toBe(old);
    expect(f.rig).toBeDefined();
    expect(f.look).toEqual({ suit: 'suit1', right: 'laser1' });
    expect(f.root.position.toArray()).toEqual([5, 1, -2]);
    expect(f.root.rotation.y).toBe(0.5);
    expect(f.root.visible).toBe(false);
    expect(f.arms.right.up.pivot.rotation.x).toBe(old.arms.right.up.pivot.rotation.x);
    expect(oldFreed()).toBeGreaterThan(0);
    expect(A.s.children).toEqual([f.root]);
    // A disposed one stays gone.
    expect(gone.figure).toBeNull();
    expect(C.s.children).toHaveLength(0);
    // The fallen crew.
    expect(bed.children).toHaveLength(1);
    expect(bed.children[0]).not.toBe(oldBody);
    expect(skinned(bed.children[0])).toBeGreaterThan(0);
    expect(bodyFreed()).toBeGreaterThan(0);
    expect(B.s.children).toHaveLength(3); // the bed, and the body on the ground with its beacon
    // The rack redraws when its owner says.
    rack.redraw();
    expect(rackAt.children).toHaveLength(1);
    expect(rackAt.children[0]).not.toBe(oldSuit);
    expect(skinned(rackAt.children[0])).toBeGreaterThan(0);
    expect(suitFreed()).toBeGreaterThan(0);
    // The equipment screen's figure, the next time it is drawn.
    stage.figure({ suit: 'suit1' }, 0, false, 100, 200);
    expect(shownOnStage().rig).toBeDefined();
    expect(stageFreed()).toBeGreaterThan(0);
    const real = shownOnStage();
    stage.figure({ suit: 'suit1' }, 1, false, 100, 200);
    expect(shownOnStage()).toBe(real);
  });

  it('moves the bones with the pose each update', () => {
    astronaut.update(1 / 60, { ...st, speed: 0 });
    const thigh = astronaut.figure!.rig!.bone('UpperLegR')!, still = thigh.quaternion.clone();
    for (let i = 0; i < 12; i++) astronaut.update(1 / 60, st);
    expect(thigh.quaternion.angleTo(still)).toBeGreaterThan(0.2);
  });

  it('lays the fallen crew\'s real bodies down', () => {
    const { s, add, detach } = scene(), b = new BodyMarks(add, detach, mats);
    b.set([{ x: 0, y: 0, z: 0, look: { suit: 'suit3' }, onMule: false }], null);
    s.updateMatrixWorld(true);
    expect(s.getObjectByName('Body')!.getWorldPosition(new THREE.Vector3()).y).toBeLessThan(0.4);
    b.dispose();
  });
});
