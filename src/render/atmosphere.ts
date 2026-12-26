import * as THREE from 'three';
import { mulberry32 } from '../core/random';
import type { Atmosphere } from './presets';
import type { QualitySettings } from './quality';
import type { SkyNow } from '../sky/sky';
import { newWeatherNow, type WeatherNow } from '../weather/weather';
import { TUNING } from '../data/tuning';

const SUN_DISTANCE = 1500;
/** The stars' group order. It must stay below SkyView's group order (SKY_GROUP_ORDER), so a planet's disc hides the stars behind it. */
export const STARS_RENDER_ORDER = -13;
/** Calm, clear air: what a world without weather has. */
const CALM: Readonly<WeatherNow> = newWeatherNow();
/** Vertex shader line of what is in the sky: at the farthest depth there is, so that all land hides it, however far off. */
export const BEHIND_ALL = 'gl_Position.z = gl_Position.w;';
/** The same for one of Three's own materials. */
export function behindAll<M extends THREE.Material>(mat: M): M {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n${BEHIND_ALL}`);
  };
  mat.customProgramCacheKey = () => 'behind-all';
  return mat;
}

/** What a low sun turns to through air. */
export const LOW_SUN = 0xff7a3c;
/** How red a sun at this height (sine) is through air, 0 to 1. */
export const redness = (height: number): number => Math.max(0, Math.min(1, 1 - height / TUNING.sky.redBelow)) * TUNING.sky.red;
const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

/** Sky, stars, haze, the sun with a shadow box that follows the camera, and ambient light. */
export class AtmosphereRig {
  /** One light per sun (fixed at construction, so shader programs never rebuild); the first is the main sun and casts the shadow. */
  readonly suns: THREE.DirectionalLight[] = [];
  readonly sun: THREE.DirectionalLight;
  /** The sky and sky light on the surface now (planetScene copies these unless underground or in the x-ray view). */
  readonly surfaceHemi = { intensity: 0, sky: new THREE.Color(), ground: new THREE.Color() };
  private readonly sky = new THREE.Color();
  private readonly horizon = new THREE.Color();
  private readonly daySky: THREE.Color;
  private readonly duskSky: THREE.Color;
  private readonly nightSky: THREE.Color;
  private readonly ambientSky: THREE.Color;
  private readonly ambientGround: THREE.Color;
  private readonly nightLightSky = new THREE.Color(TUNING.sky.nightSky);
  private readonly nightLightGround = new THREE.Color(TUNING.sky.nightGround);
  private stars01 = 1;
  /** Each extra sun's direction toward it (the main sun's is `dir`). */
  private readonly dirs: THREE.Vector3[] = [];
  private readonly tint: THREE.Color;
  private readonly sunColour = new THREE.Color();
  private readonly lowSun = new THREE.Color(LOW_SUN);
  private readonly dustSky = new THREE.Color(TUNING.weather.colours.dust);
  private readonly fogSky = new THREE.Color(TUNING.weather.colours.fog);
  private readonly rainSky = new THREE.Color(TUNING.weather.colours.rain);
  private readonly thick = new THREE.Color();
  readonly hemi: THREE.HemisphereLight;
  readonly stars: THREE.Points;
  private readonly starLayer = new THREE.Group();
  /** The fog this rig made. apply colours it even while the owner has swapped scene.fog for an underground fog. */
  private readonly fog: THREE.FogExp2 | null;
  private dir: THREE.Vector3;
  /** The shadow camera's right and up axes in world space; texel snapping happens along these. */
  private right = new THREE.Vector3();
  private up = new THREE.Vector3();
  /** How many of the suns cast shadows, the main one first. */
  private readonly casters: number;
  private range = 600;
  private mapSize = 4096;

  constructor(private scene: THREE.Scene, private a: Atmosphere, q: QualitySettings, sunCount = 1) {
    // A second sun casts shadows too where the quality asks for it; fixed for the visit, as the light count is.
    this.casters = Math.min(sunCount, q.shadowSuns);
    scene.background = new THREE.Color(a.sky);
    this.fog = a.haze > 0 ? new THREE.FogExp2(a.sky, a.haze) : null;
    scene.fog = this.fog;
    this.dir = new THREE.Vector3(...a.sunDir).normalize();
    this.basis();
    for (let i = 0; i < Math.max(1, sunCount); i++) {
      const l = new THREE.DirectionalLight(a.sun, i === 0 ? a.sunIntensity : 0);
      l.castShadow = i === 0 || i < this.casters;
      if (l.castShadow) {
        l.shadow.bias = -0.0015;
        l.shadow.normalBias = 1.2;
      }
      this.suns.push(l);
      this.dirs.push(this.dir.clone());
    }
    this.sun = this.suns[0];
    this.tint = new THREE.Color(a.sun);
    this.daySky = new THREE.Color(a.sky);
    this.duskSky = new THREE.Color(a.sky).lerp(new THREE.Color(0xc8603a), 0.6);
    this.nightSky = new THREE.Color(a.sky).multiplyScalar(TUNING.sky.nightAir);
    this.ambientSky = new THREE.Color(a.ambientSky);
    this.ambientGround = new THREE.Color(a.ambientGround);
    this.sky.set(a.sky);
    this.horizon.set(a.sky);
    this.surfaceHemi.intensity = a.ambient;
    this.surfaceHemi.sky.set(a.ambientSky);
    this.surfaceHemi.ground.set(a.ambientGround);
    this.hemi = new THREE.HemisphereLight(a.ambientSky, a.ambientGround, a.ambient);
    const r = mulberry32(5), p = new Float32Array(3000 * 3);
    for (let i = 0; i < 3000; i++) {
      const u = r() * 2 - 1, ang = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      p.set([s * Math.cos(ang) * 6000, Math.abs(u) * 6000, s * Math.sin(ang) * 6000], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.stars = new THREE.Points(g, behindAll(new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 1 })));
    this.stars.visible = a.stars;
    this.stars.frustumCulled = false;
    // Three sorts transparent things by their group's renderOrder first: the stars' group draws before the sky's
    // (SkyView, -10), so a planet's disc hides the stars behind it.
    this.starLayer.renderOrder = STARS_RENDER_ORDER;
    this.starLayer.add(this.stars);
    for (const l of this.suns) scene.add(l, l.target);
    scene.add(this.hemi, this.starLayer);
    this.setQuality(q);
  }

  /** The shadow camera's right and up axes for a sun's direction, the main one's by default (same basis as Object3D.lookAt). */
  private basis(dir = this.dir): void {
    const worldUp = Math.abs(dir.y) > 0.999 ? Z : Y;
    this.right.crossVectors(worldUp, dir).normalize();
    this.up.crossVectors(dir, this.right);
  }

  setQuality(q: QualitySettings): void {
    this.range = q.shadowRange;
    this.mapSize = q.shadowMap;
    this.suns.forEach((l, i) => { if (l.castShadow) this.sizeShadow(l, q, i === 0 ? q.shadowMap : q.shadowMap / 2); });
  }

  private sizeShadow(l: THREE.DirectionalLight, q: QualitySettings, map: number): void {
    const c = l.shadow.camera;
    c.left = c.bottom = -q.shadowRange / 2;
    c.right = c.top = q.shadowRange / 2;
    c.near = 10;
    c.far = SUN_DISTANCE * 2;
    c.updateProjectionMatrix();
    if (l.shadow.mapSize.x !== map) {
      l.shadow.mapSize.set(map, map);
      l.shadow.dispose(); // frees map and mapPass; three recreates them at the new size
      l.shadow.map = null;
      l.shadow.needsUpdate = true;
    }
  }

  /**
   * Centres the shadow box on target; stars stay centred on it too. The target is snapped to whole shadow texels
   * along the light's own right and up axes (the along-light part is kept), so shadows do not shimmer as it moves.
   */
  follow(target: THREE.Vector3): void {
    for (let i = this.suns.length - 1; i >= 0; i--) {
      // The main sun last, so the axes kept are its own.
      const l = this.suns[i], dir = i === 0 ? this.dir : this.dirs[i], texel = this.range / (i === 0 ? this.mapSize : this.mapSize / 2);
      this.basis(dir);
      const snap = (v: number) => Math.round(v / texel) * texel;
      const t = l.target.position.set(0, 0, 0)
        .addScaledVector(this.right, snap(target.dot(this.right)))
        .addScaledVector(this.up, snap(target.dot(this.up)))
        .addScaledVector(dir, target.dot(dir));
      l.position.copy(t).addScaledVector(dir, SUN_DISTANCE);
      l.target.updateMatrixWorld();
    }
    this.stars.position.set(target.x, 0, target.z);
  }

  /**
   * Moves the suns and sets the sky, the sky light, the fog and the stars for this moment (day and night design, 3, 5
   * and 6), in this weather.
   */
  apply(now: SkyNow, w: Readonly<WeatherNow> = CALM): void {
    const a = this.a, thin = !!a.stars;
    for (let i = 0; i < this.suns.length; i++) {
      const s = now.suns[i], l = this.suns[i];
      if (!s) { l.intensity = 0; continue; }
      const d = i === 0 ? this.dir : this.dirs[i];
      d.set(s.dir[0], Math.max(s.dir[1], 0.02), s.dir[2]).normalize();
      l.intensity = a.sunIntensity * s.light * (1 - w.loss);
      l.color.copy(this.sunColour.setHex(s.star.colour)).multiply(this.tint);
      if (!thin) l.color.lerp(this.lowSun, redness(s.height));
      // A second sun that is down casts nothing: its shadow pass is skipped (the first one is always drawn).
      if (i > 0 && l.castShadow) l.shadow.autoUpdate = l.intensity > 0;
    }
    this.basis();
    const h = now.suns[0].height, air = !a.stars;
    // An eclipse of the main sun darkens the sky and its light as the night does, and brings out the stars (design 5).
    const ecl = h > 0 ? now.suns[0].covered : 0;
    if (air) {
      if (h > 0) this.sky.copy(this.duskSky).lerp(this.daySky, Math.min(1, h * 3));
      else this.sky.copy(this.duskSky).lerp(this.nightSky, Math.min(1, -h * 4));
      if (ecl > 0) this.sky.lerp(this.nightSky, ecl * TUNING.sky.eclipseDark);
      this.horizon.copy(this.sky).lerp(this.duskSky, Math.max(0, 1 - Math.abs(h) * 4) * 0.7 * (1 - ecl));
    } else {
      this.sky.setHex(0x000000);
      this.horizon.setHex(0x000000);
    }
    // The day's sky light; on air worlds a twilight share lingers after sunset until the sky is night-dark.
    const lit = air ? (h > 0 ? Math.min(1, h * 4 + TUNING.sky.twilight) : TUNING.sky.twilight * Math.max(0, 1 + h * 4)) : Math.max(0, Math.min(1, h * 10));
    const day = lit * (1 - ecl);
    // Night light (starlight, planetshine, moonlight) is a share of full sunlight: what lets a full parent planet
    // light a night you can work in, where the airless worlds' day sky light is far too faint to scale.
    const dayI = a.ambient * day, nightI = now.night * a.sunIntensity * (1 - day), sum = dayI + nightI;
    // Clouds of dust or rain take less from the sky's light than from the sun's: it comes from all round.
    this.surfaceHemi.intensity = sum * (1 - 0.4 * w.loss);
    if (sum > 0) {
      const k = nightI / sum;
      this.surfaceHemi.sky.copy(this.ambientSky).lerp(this.nightLightSky, k);
      this.surfaceHemi.ground.copy(this.ambientGround).lerp(this.nightLightGround, k);
    }
    this.stars01 = air ? Math.max(Math.max(0, Math.min(1, -h * 5)), ecl * ecl) * (a.haze > 0.0025 ? 0.3 : 0.8) : 1;
    this.stars01 *= 1 - w.murk;
    if (air && (w.murk > 0 || w.fog > 0)) {
      // The weather's own colour, as bright as the day is.
      const thick = this.thick.copy(this.fogSky).lerp(this.rainSky, w.rain).lerp(this.dustSky, Math.min(1, w.dust * 4));
      thick.multiplyScalar(TUNING.sky.nightAir + (1 - TUNING.sky.nightAir) * day);
      this.sky.lerp(thick, w.murk);
      this.horizon.lerp(thick, w.murk);
    }
    const m = this.stars.material as THREE.PointsMaterial;
    m.opacity = this.stars01;
    this.stars.visible = this.stars01 > 0;
    if (this.fog) {
      this.fog.color.copy(this.horizon);
      this.fog.density = Math.max(a.haze, w.fog);
    }
  }

  starOpacity(): number { return this.stars01; }
  horizonColour(): THREE.Color { return this.horizon; }

  /** The current sky colour (a shared instance: copy it, don't keep it). */
  skyColour(): THREE.Color {
    return this.sky;
  }

  dispose(): void {
    for (const l of this.suns) { this.scene.remove(l, l.target); l.shadow.dispose(); }
    this.scene.remove(this.hemi, this.starLayer);
    this.stars.geometry.dispose();
    (this.stars.material as THREE.Material).dispose();
  }
}
