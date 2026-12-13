import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { FpArms } from '../../src/game/fpArms';
import { ModelMaterials } from '../../src/game/itemModels';

describe('first-person arms', () => {
  it('holds the hand items, with the laser muzzle ahead of the view', () => {
    const a = new FpArms(new ModelMaterials());
    a.setLook({ suit: 'suit2', right: 'laser2', left: 'pack' });
    const m = new THREE.Vector3();
    expect(a.muzzle(m)).toBe(true);
    expect(m.z).toBeLessThan(-0.6);
    expect(m.x).toBeGreaterThan(0);
    a.setLook({ suit: 'suit2', left: 'laser2' });
    expect(a.muzzle(m)).toBe(false); // only the right hand's laser fires
  });

  it('rebuilds only when the suit or the hands change', () => {
    const a = new FpArms(new ModelMaterials());
    a.setLook({ suit: 'suit1', right: 'laser1' });
    const first = a.root.children[0].children[0];
    a.setLook({ suit: 'suit1', right: 'laser1', boots: 'boots3' });
    expect(a.root.children[0].children[0]).toBe(first);
    a.setLook({ suit: 'suit3', right: 'laser1' });
    expect(a.root.children[0].children[0]).not.toBe(first);
  });

  it('sways with walking', () => {
    const a = new FpArms(new ModelMaterials());
    a.setLook({ suit: 'suit1' });
    a.update(0.25, 1);
    expect(a.root.children[0].position.x).toBeGreaterThan(0);
    a.update(0.25, 0);
    expect(a.root.children[0].position.x).toBe(0);
  });

  it('draws its meshes in front of the world, then gives back the full depth range', () => {
    const a = new FpArms(new ModelMaterials());
    a.setLook({ suit: 'suit1', right: 'laser1', left: 'pack' });
    const calls: number[][] = [];
    const r = { getContext: () => ({ depthRange: (n: number, f: number) => calls.push([n, f]) }) } as unknown as THREE.WebGLRenderer;
    let meshes = 0;
    a.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      meshes++;
      o.onBeforeRender(r, new THREE.Scene(), new THREE.PerspectiveCamera(), o.geometry, o.material, new THREE.Group());
      o.onAfterRender(r, new THREE.Scene(), new THREE.PerspectiveCamera(), o.geometry, o.material, new THREE.Group());
    });
    expect(meshes).toBeGreaterThan(4);
    expect(calls.length).toBe(meshes * 2);
    expect(calls[0]).toEqual([0, T.figure.fpDepth]);
    expect(calls[1]).toEqual([0, 1]);
  });
});
