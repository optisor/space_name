import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { WORLD_LOOKS } from '../../src/render/presets';
import { AtmosphereRig, redness } from '../../src/render/atmosphere';
import { QUALITY } from '../../src/render/quality';
import { SkyView } from '../../src/render/skyView';
import { WeatherView, type WeatherLook } from '../../src/render/weatherView';
import { newSkyNow, skyAt } from '../../src/sky/sky';
import { makeSystem } from '../../src/sky/system';
import { Weather, newWeatherNow } from '../../src/weather/weather';

const storm = WORLD_LOOKS.storm.atmosphere;
const noon = (seed: number, type: 'storm' | 'asteroid') => {
  const sys = makeSystem(seed, type), now = newSkyNow(sys);
  let best = 0, at = 0;
  for (let t = 0; t < sys.dayLength; t += 60) if (skyAt(sys, t, now).suns[0].height > best) { best = now.suns[0].height; at = t; }
  return { sys, now: skyAt(sys, at, now), at };
};

describe('how the weather looks (day and night design, 6)', () => {
  it('a dust storm thickens the fog to 40 m, dims the sun by 70% and hides the sky; clear air changes nothing', () => {
    const { sys, now } = noon(1, 'storm'), scene = new THREE.Scene(), rig = new AtmosphereRig(scene, storm, QUALITY.high, sys.suns.length);
    const w = Weather.of(1, 'storm')!, out = newWeatherNow();
    rig.apply(now);
    const sun = rig.sun.intensity, sky = rig.skyColour().clone(), fog = scene.fog as THREE.FogExp2;
    expect(fog.density).toBeCloseTo(storm.haze);
    w.force = 'clear';
    rig.apply(now, w.at(0, out));
    expect(rig.sun.intensity).toBeCloseTo(sun);
    expect(rig.skyColour().equals(sky)).toBe(true);
    w.force = 'duststorm';
    rig.apply(now, w.at(0, out));
    expect(rig.sun.intensity).toBeCloseTo(sun * 0.3);
    expect(fog.density).toBeCloseTo(1.73 / 40, 3);
    expect(rig.skyColour().equals(rig.horizonColour())).toBe(true);
  });
  it('suns redden toward the horizon', () => {
    expect(redness(0.8)).toBe(0);
    expect(redness(0)).toBeGreaterThan(redness(0.15));
  });
  it('a second sun casts shadows on High only, set for the visit', () => {
    const casts = (q: 'high' | 'low', suns: number) => new AtmosphereRig(new THREE.Scene(), storm, QUALITY[q], suns).suns.map((s) => s.castShadow);
    expect(casts('high', 3)).toEqual([true, true, false]);
    expect(casts('high', 1)).toEqual([true]);
    expect(casts('low', 2)).toEqual([true, false]);
  });
  it('the belt is drawn in the asteroid sky only', () => {
    const points = (type: 'storm' | 'asteroid') => {
      const { sys } = noon(1, type);
      return new SkyView(sys, type === 'storm').group.children.filter((c) => c instanceof THREE.Points).length;
    };
    expect(points('asteroid')).toBe(1);
    expect(points('storm')).toBe(0);
  });
  it('dust and rain show with the weather, fade under a roof, and a devil stands on the ground', () => {
    const v = new WeatherView(), cam = new THREE.Vector3(1000, 5, -300), grey = new THREE.Color(0.3, 0.3, 0.3);
    const look: WeatherLook = { dust: 1, rain: 0, wind: { x: 2, z: 0 }, devils: [{ x: 1020, z: -300, strength: 1, dist: 20 }], devilCount: 1, sheltered: false };
    const [dust, rain, grit, devil, spare] = v.group.children as THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>[];
    v.update(0.1, look, cam, grey, () => 7, 720);
    expect([dust.visible, rain.visible, grit.visible, devil.visible, spare.visible]).toEqual([true, false, true, true, false]);
    expect(devil.material.uniforms.uAt.value.y).toBe(7);
    const shift = dust.material.uniforms.uShift.value as THREE.Vector3;
    for (const k of ['x', 'y', 'z'] as const) expect(shift[k]).toBeGreaterThanOrEqual(0);
    look.sheltered = true;
    v.update(0.1, look, cam, grey, () => 7, 720);
    expect(dust.visible).toBe(true);
    v.update(5, look, cam, grey, () => NaN, 720);
    expect(dust.visible).toBe(false);
    expect(devil.visible).toBe(false); // its ground is not known
  });
});
