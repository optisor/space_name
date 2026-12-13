import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Astronaut, BodyMarks, type FigureState } from '../../src/game/astronaut';
import { ModelMaterials } from '../../src/game/itemModels';

const scene = () => {
  const s = new THREE.Scene();
  return { s, add: (o: THREE.Object3D) => void s.add(o), detach: (o: THREE.Object3D) => void s.remove(o) };
};
const st: FigureState = { x: 5, y: 1, z: -2, yaw: 0.5, speed: 4, onGround: true, jetting: false, firing: false, aim: 0, time: 0 };

describe('astronaut', () => {
  it('rebuilds only when the look changes, keeping its visibility', () => {
    const { s, add, detach } = scene();
    const a = new Astronaut(add, detach, new ModelMaterials());
    a.setLook({ suit: 'suit1' });
    const first = a.figure;
    a.visible = false;
    a.setLook({ suit: 'suit1' });
    expect(a.figure).toBe(first);
    a.setLook({ suit: 'suit2', right: 'laser2' });
    expect(a.figure).not.toBe(first);
    expect(a.figure!.root.visible).toBe(false);
    expect(s.children).toHaveLength(1);
  });

  it('stands where it is told and gives the held laser muzzle', () => {
    const { add, detach } = scene();
    const a = new Astronaut(add, detach, new ModelMaterials());
    a.setLook({ suit: 'suit1', right: 'laser1' });
    a.update(1 / 60, st);
    expect(a.figure!.root.position.toArray()).toEqual([5, 1, -2]);
    const m = new THREE.Vector3();
    expect(a.muzzle(m)).toBe(true);
    expect(m.y).toBeGreaterThan(1.5);
    a.setLook({ suit: 'suit1' });
    expect(a.muzzle(m)).toBe(false);
  });

  it('lays out a figure and a beacon per body and clears them', () => {
    const { s, add, detach } = scene();
    const b = new BodyMarks(add, detach, new ModelMaterials());
    b.set([{ x: 0, y: 0, z: 0, look: { suit: 'suit3' }, onMule: false }, { x: 4, y: 0, z: 0, look: {}, onMule: false }], null);
    expect(s.children).toHaveLength(4); // each body's figure and its beacon, which keep their own shader keys
    b.set([], null);
    expect(s.children).toHaveLength(0);
    b.dispose();
  });

  it('lays a body on the mule in its bed, without a beacon', () => {
    const { s, add } = scene();
    const bed = new THREE.Group();
    s.add(bed);
    const b = new BodyMarks(add, (o) => void o.removeFromParent(), new ModelMaterials());
    b.set([{ x: 0, y: 0, z: 0, look: { suit: 'suit1' }, onMule: true }, { x: 4, y: 0, z: 0, look: {}, onMule: false }], bed);
    expect(bed.children).toHaveLength(1);
    expect(s.children).toHaveLength(3); // the bed, and the body on the ground with its beacon
    b.set([], bed);
    expect(bed.children).toHaveLength(0);
    expect(s.children).toHaveLength(1);
  });
});
