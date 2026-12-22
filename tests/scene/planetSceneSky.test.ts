import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { AtmosphereRig } from '../../src/render/atmosphere';
import { WORLD_LOOKS } from '../../src/render/presets';
import { QUALITY } from '../../src/render/quality';
import { makeSystem } from '../../src/sky/system';
import { skyAt } from '../../src/sky/sky';
import { paintSurfaceSky, skyStandIns } from '../../src/scene/planetScene';

// A PlanetScene needs a WebGL renderer to open, so the sky's painting is tested through its exported piece.
describe('paintSurfaceSky', () => {
  const sys = { ...makeSystem(3, 'storm'), latitude: 0, sunDec: 0, landHour: 0, dayLength: 7200 };
  const open = () => {
    const scene = new THREE.Scene();
    const rig = new AtmosphereRig(scene, WORLD_LOOKS.storm.atmosphere, QUALITY.low, sys.suns.length);
    return { scene, rig, fog: scene.fog };
  };

  it('opens with one light per sun', () => {
    const { scene } = open();
    expect(scene.children.filter((c) => c instanceof THREE.DirectionalLight).length).toBe(sys.suns.length);
  });

  it('follows the sky: background is the horizon colour and the sky light dims at night', () => {
    const { scene, rig, fog } = open();
    rig.apply(skyAt(sys, 3600));
    paintSurfaceSky(rig, scene, fog);
    expect((scene.background as THREE.Color).getHex()).toBe(rig.horizonColour().getHex());
    const noon = rig.hemi.intensity;
    expect(noon).toBeGreaterThan(0);
    rig.apply(skyAt(sys, 0));
    paintSurfaceSky(rig, scene, fog);
    expect(rig.hemi.intensity).toBeLessThan(noon / 4);
    expect((scene.background as THREE.Color).getHex()).toBe(rig.horizonColour().getHex());
    expect(scene.fog).toBe(fog);
  });

  it('a rig without a system keeps one sun and the preset ambient', () => {
    const scene = new THREE.Scene();
    const rig = new AtmosphereRig(scene, WORLD_LOOKS.storm.atmosphere, QUALITY.low);
    paintSurfaceSky(rig, scene, scene.fog);
    expect(scene.children.filter((c) => c instanceof THREE.DirectionalLight).length).toBe(1);
    expect(rig.hemi.intensity).toBe(WORLD_LOOKS.storm.atmosphere.ambient);
  });
});

describe('skyStandIns', () => {
  it('copies the parts for compiling and leaves the live group in its scene', () => {
    const scene = new THREE.Scene();
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial();
    const geo = new THREE.BufferGeometry();
    group.add(new THREE.Mesh(geo, mat));
    scene.add(group);
    const stand = new THREE.Scene();
    stand.add(...skyStandIns(group));
    expect(group.parent).toBe(scene);
    expect(group.children.length).toBe(1);
    const copy = stand.children[0] as THREE.Mesh;
    expect(copy).not.toBe(group.children[0]);
    expect(copy.material).toBe(mat);
    expect(copy.geometry).toBe(geo);
  });
});
