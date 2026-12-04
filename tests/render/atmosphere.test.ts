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
    expect(Math.abs(rig.sun.target.position.x / texel - Math.round(rig.sun.target.position.x / texel))).toBeLessThan(1e-6);
    expect(rig.sun.position.distanceTo(rig.sun.target.position)).toBeCloseTo(1500, 0);
  });
});
