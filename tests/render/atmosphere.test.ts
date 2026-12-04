import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { AtmosphereRig } from '../../src/render/atmosphere';
import { WORLD_LOOKS } from '../../src/render/presets';
import { QUALITY } from '../../src/render/quality';

describe('AtmosphereRig', () => {
  it('gives airless worlds stars, a black sky and no haze', () => {
    const scene = new THREE.Scene();
    const rig = new AtmosphereRig(scene, WORLD_LOOKS.moon.atmosphere, QUALITY.high);
    expect(scene.fog).toBeNull();
    expect(rig.stars.visible).toBe(true);
    expect(rig.sun.castShadow).toBe(true);
    expect(rig.sun.shadow.camera.right - rig.sun.shadow.camera.left).toBe(600);
  });
  it('gives the storm world dust haze and no stars', () => {
    const scene = new THREE.Scene();
    const rig = new AtmosphereRig(scene, WORLD_LOOKS.storm.atmosphere, QUALITY.low);
    expect(scene.fog).toBeInstanceOf(THREE.FogExp2);
    expect((scene.fog as THREE.FogExp2).density).toBeCloseTo(0.0022);
    expect(rig.stars.visible).toBe(false);
    expect(rig.sun.shadow.camera.right - rig.sun.shadow.camera.left).toBe(300);
  });
  it('keeps the sun over the target, snapped to shadow texels', () => {
    const scene = new THREE.Scene();
    const rig = new AtmosphereRig(scene, WORLD_LOOKS.moon.atmosphere, QUALITY.high);
    rig.follow(new THREE.Vector3(1000.07, 0, 2000.03));
    const texel = 600 / 4096;
    // Snapped in the shadow camera's own frame: its x and y coordinates of the target are whole texels.
    rig.sun.shadow.camera.position.copy(rig.sun.position);
    rig.sun.shadow.camera.lookAt(rig.sun.target.position);
    rig.sun.shadow.camera.updateMatrixWorld();
    const local = rig.sun.target.position.clone().applyMatrix4(rig.sun.shadow.camera.matrixWorldInverse);
    // The camera sits on the snapped point, so local x and y are 0; check the world-space snap via the camera basis.
    const e = rig.sun.shadow.camera.matrixWorld.elements;
    const rx = new THREE.Vector3(e[0], e[1], e[2]), uy = new THREE.Vector3(e[4], e[5], e[6]);
    for (const v of [rig.sun.target.position.dot(rx), rig.sun.target.position.dot(uy)]) {
      expect(Math.abs(v / texel - Math.round(v / texel))).toBeLessThan(1e-4);
    }
    expect(Math.hypot(local.x, local.y)).toBeLessThan(1e-6);
    expect(rig.sun.target.position.distanceTo(new THREE.Vector3(1000.07, 0, 2000.03))).toBeLessThan(texel);
    expect(rig.sun.position.distanceTo(rig.sun.target.position)).toBeCloseTo(1500, 0);
  });
});
