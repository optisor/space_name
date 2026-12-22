import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { AtmosphereRig, STARS_RENDER_ORDER } from '../../src/render/atmosphere';
import { WORLD_LOOKS } from '../../src/render/presets';
import { QUALITY } from '../../src/render/quality';
import { makeSystem } from '../../src/sky/system';
import { skyAt, type SkyNow } from '../../src/sky/sky';
import { SkyView, SKY_GROUP_ORDER } from '../../src/render/skyView';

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

describe('AtmosphereRig.apply', () => {
  const sys = { ...makeSystem(5, 'storm'), latitude: 0, sunDec: 0, landHour: 0, dayLength: 7200 };
  sys.suns = [sys.suns[0]];
  sys.bodies = [];
  const at = (h: number) => skyAt(sys, (h / 24) * 7200);

  it('keeps today\'s fixed sun until apply is called', () => {
    const rig = new AtmosphereRig(new THREE.Scene(), WORLD_LOOKS.storm.atmosphere, QUALITY.low);
    expect(rig.suns.length).toBe(1);
    expect(rig.sun.intensity).toBe(WORLD_LOOKS.storm.atmosphere.sunIntensity);
  });
  it('makes one light per sun, the first two casting shadows on High', () => {
    const scene = new THREE.Scene();
    const rig = new AtmosphereRig(scene, WORLD_LOOKS.moon.atmosphere, QUALITY.high, 3);
    expect(rig.suns.length).toBe(3);
    expect(rig.suns.map((s) => s.castShadow)).toEqual([true, true, false]);
    expect(scene.children.filter((c) => c instanceof THREE.DirectionalLight).length).toBe(3);
  });
  it('puts the sun overhead at noon and turns it off at night', () => {
    const rig = new AtmosphereRig(new THREE.Scene(), WORLD_LOOKS.storm.atmosphere, QUALITY.low);
    rig.apply(at(12));
    rig.follow(new THREE.Vector3(0, 0, 0));
    const d = rig.sun.position.clone().sub(rig.sun.target.position).normalize();
    expect(d.y).toBeGreaterThan(0.99);
    expect(rig.sun.intensity).toBeCloseTo(WORLD_LOOKS.storm.atmosphere.sunIntensity);
    rig.apply(at(0));
    expect(rig.sun.intensity).toBe(0);
  });
  it('darkens an air world\'s sky and hemisphere at night and shows its stars', () => {
    const rig = new AtmosphereRig(new THREE.Scene(), WORLD_LOOKS.storm.atmosphere, QUALITY.low);
    rig.apply(at(12));
    const day = rig.skyColour().clone(), dayHemi = rig.surfaceHemi.intensity;
    expect(rig.starOpacity()).toBe(0);
    rig.apply(at(0));
    expect(rig.skyColour().getHSL({ h: 0, s: 0, l: 0 }).l).toBeLessThan(day.getHSL({ h: 0, s: 0, l: 0 }).l / 4);
    expect(rig.surfaceHemi.intensity).toBeLessThan(dayHemi / 4);
    expect(rig.starOpacity()).toBeGreaterThan(0.5);
  });
  it('keeps an airless world\'s sky black with stars always out', () => {
    const rig = new AtmosphereRig(new THREE.Scene(), WORLD_LOOKS.moon.atmosphere, QUALITY.low);
    rig.apply(at(12));
    expect(rig.skyColour().getHex()).toBe(0x000000);
    expect(rig.starOpacity()).toBe(1);
  });
  it('colours only its own fog, not one the owner swapped in', () => {
    const scene = new THREE.Scene();
    const rig = new AtmosphereRig(scene, WORLD_LOOKS.storm.atmosphere, QUALITY.low);
    const own = scene.fog as THREE.FogExp2;
    const other = new THREE.FogExp2(0x123456, 0.01);
    scene.fog = other;
    rig.apply(at(12));
    expect(other.color.getHex()).toBe(0x123456);
    expect(own.color.getHex()).toBe(rig.horizonColour().getHex());
  });

  // The main sun at height h (on a vertical circle), with this share covered, and this much night light.
  const now = (h: number, covered = 0, night = 0.012): SkyNow => {
    const n = skyAt(sys, (12 / 24) * 7200);
    const c = Math.sqrt(1 - h * h);
    n.suns[0].dir = [c, h, 0];
    n.suns[0].height = h;
    n.suns[0].covered = covered;
    n.suns[0].light = h > 0 ? 1 - covered : 0;
    n.night = night;
    return n;
  };
  // Light the hemisphere puts on flat ground: its intensity times its sky colour's luminance.
  const groundLight = (rig: AtmosphereRig) => rig.surfaceHemi.intensity * (0.2126 * rig.surfaceHemi.sky.r + 0.7152 * rig.surfaceHemi.sky.g + 0.0722 * rig.surfaceHemi.sky.b);

  it('draws the stars before the sky\'s suns and bodies, so a planet hides the stars behind it', () => {
    const rig = new AtmosphereRig(new THREE.Scene(), WORLD_LOOKS.moon.atmosphere, QUALITY.low);
    const view = new SkyView(makeSystem(1001, 'moon'), false);
    // Three sorts transparent draws by the nearest group's renderOrder, then the object's own.
    const order = (o: THREE.Object3D) => {
      let g = o.parent;
      while (g && !(g as THREE.Group).isGroup) g = g.parent;
      return (g?.renderOrder ?? 0) * 1000 + o.renderOrder;
    };
    expect(STARS_RENDER_ORDER).toBeLessThan(SKY_GROUP_ORDER);
    for (const c of view.group.children) expect(order(rig.stars)).toBeLessThan(order(c));
  });
  it('lets a full parent planet light an airless night you can see by, and leaves a bare sky pitch black', () => {
    const a = WORLD_LOOKS.moon.atmosphere;
    const rig = new AtmosphereRig(new THREE.Scene(), a, QUALITY.low);
    rig.apply(now(-0.9, 0, 0.25));
    expect(groundLight(rig)).toBeGreaterThan(a.sunIntensity * 0.05);
    rig.apply(now(-0.9, 0, 0.012));
    expect(groundLight(rig)).toBeLessThan(a.sunIntensity * 0.01);
  });
  it('keeps the day\'s sky light as it was while the sun is well up', () => {
    const a = WORLD_LOOKS.moon.atmosphere;
    const rig = new AtmosphereRig(new THREE.Scene(), a, QUALITY.low);
    rig.apply(now(0.8, 0, 0.25));
    expect(rig.surfaceHemi.intensity).toBeCloseTo(a.ambient);
    expect(rig.surfaceHemi.sky.getHex()).toBe(new THREE.Color(a.ambientSky).getHex());
  });
  it('fades an air world\'s sky light through twilight, with no jump at sunset', () => {
    const rig = new AtmosphereRig(new THREE.Scene(), WORLD_LOOKS.storm.atmosphere, QUALITY.low);
    rig.apply(now(0.001));
    const atSet = rig.surfaceHemi.intensity;
    rig.apply(now(-0.001));
    expect(rig.surfaceHemi.intensity).toBeCloseTo(atSet, 2);
    rig.apply(now(-0.1));
    const dusk = groundLight(rig);
    expect(dusk).toBeGreaterThan(0);
    expect(rig.surfaceHemi.intensity).toBeLessThan(atSet);
    rig.apply(now(-0.5));
    expect(groundLight(rig)).toBeLessThan(dusk / 2);
  });
  it('darkens an air world\'s sky and light in a full eclipse and brings out the stars', () => {
    const rig = new AtmosphereRig(new THREE.Scene(), WORLD_LOOKS.storm.atmosphere, QUALITY.low);
    rig.apply(now(0.7));
    const sky = rig.skyColour().getHSL({ h: 0, s: 0, l: 0 }).l, light = rig.surfaceHemi.intensity;
    rig.apply(now(0.7, 1));
    expect(rig.skyColour().getHSL({ h: 0, s: 0, l: 0 }).l).toBeLessThan(sky / 3);
    expect(rig.surfaceHemi.intensity).toBeLessThan(light / 4);
    expect(rig.starOpacity()).toBeGreaterThan(0.5);
  });
});
