import * as THREE from 'three';
import { mulberry32 } from '../core/random';
import type { Atmosphere } from './presets';
import type { QualitySettings } from './quality';
import type { SkyNow } from '../sky/sky';
import { TUNING } from '../data/tuning';

const SUN_DISTANCE = 1500;
/** The stars' group order. It must stay below SkyView's group order (SKY_GROUP_ORDER), so a planet's disc hides the stars behind it. */
export const STARS_RENDER_ORDER = -13;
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
  readonly hemi: THREE.HemisphereLight;
  readonly stars: THREE.Points;
  private readonly starLayer = new THREE.Group();
  /** The fog this rig made. apply colours it even while the owner has swapped scene.fog for an underground fog. */
  private readonly fog: THREE.FogExp2 | null;
  private dir: THREE.Vector3;
  /** The shadow camera's right and up axes in world space; texel snapping happens along these. */
  private right = new THREE.Vector3();
  private up = new THREE.Vector3();
  private range = 600;
  private mapSize = 4096;

  constructor(private scene: THREE.Scene, private a: Atmosphere, q: QualitySettings, sunCount = 1) {
    scene.background = new THREE.Color(a.sky);
    this.fog = a.haze > 0 ? new THREE.FogExp2(a.sky, a.haze) : null;
    scene.fog = this.fog;
    this.dir = new THREE.Vector3(...a.sunDir).normalize();
    this.basis();
    for (let i = 0; i < Math.max(1, sunCount); i++) {
      const l = new THREE.DirectionalLight(a.sun, i === 0 ? a.sunIntensity : 0);
      l.castShadow = i === 0;
      if (i === 0) {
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
    this.nightSky = new THREE.Color(a.sky).multiplyScalar(0.06);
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
    this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 1 }));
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

  /** The shadow camera's right and up axes for the main sun's direction (same basis as Object3D.lookAt). */
  private basis(): void {
    const worldUp = Math.abs(this.dir.y) > 0.999 ? Z : Y;
    this.right.crossVectors(worldUp, this.dir).normalize();
    this.up.crossVectors(this.dir, this.right);
  }

  setQuality(q: QualitySettings): void {
    this.range = q.shadowRange;
    this.mapSize = q.shadowMap;
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -q.shadowRange / 2;
    c.right = c.top = q.shadowRange / 2;
    c.near = 10;
    c.far = SUN_DISTANCE * 2;
    c.updateProjectionMatrix();
    if (this.sun.shadow.mapSize.x !== q.shadowMap) {
      this.sun.shadow.mapSize.set(q.shadowMap, q.shadowMap);
      this.sun.shadow.dispose(); // frees map and mapPass; three recreates them at the new size
      this.sun.shadow.map = null;
    }
  }

  /**
   * Centres the shadow box on target; stars stay centred on it too. The target is snapped to whole shadow texels
   * along the light's own right and up axes (the along-light part is kept), so shadows do not shimmer as it moves.
   */
  follow(target: THREE.Vector3): void {
    const texel = this.range / this.mapSize;
    const snap = (v: number) => Math.round(v / texel) * texel;
    const along = target.dot(this.dir);
    const t = new THREE.Vector3()
      .addScaledVector(this.right, snap(target.dot(this.right)))
      .addScaledVector(this.up, snap(target.dot(this.up)))
      .addScaledVector(this.dir, along);
    this.sun.target.position.copy(t);
    this.sun.position.copy(t).addScaledVector(this.dir, SUN_DISTANCE);
    this.sun.target.updateMatrixWorld();
    for (let i = 1; i < this.suns.length; i++) {
      const l = this.suns[i];
      l.target.position.copy(t);
      l.position.copy(t).addScaledVector(this.dirs[i], SUN_DISTANCE);
      l.target.updateMatrixWorld();
    }
    this.stars.position.set(target.x, 0, target.z);
  }

  /** Moves the suns and sets the sky, the sky light and the stars for this moment (day and night design, 3 and 5). */
  apply(now: SkyNow): void {
    const a = this.a;
    for (let i = 0; i < this.suns.length; i++) {
      const s = now.suns[i], l = this.suns[i];
      if (!s) { l.intensity = 0; continue; }
      const d = i === 0 ? this.dir : this.dirs[i];
      d.set(s.dir[0], Math.max(s.dir[1], 0.02), s.dir[2]).normalize();
      l.intensity = a.sunIntensity * s.light;
      l.color.copy(this.sunColour.setHex(s.star.colour)).multiply(this.tint);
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
    this.surfaceHemi.intensity = sum;
    if (sum > 0) {
      const k = nightI / sum;
      this.surfaceHemi.sky.copy(this.ambientSky).lerp(this.nightLightSky, k);
      this.surfaceHemi.ground.copy(this.ambientGround).lerp(this.nightLightGround, k);
    }
    this.stars01 = air ? Math.max(Math.max(0, Math.min(1, -h * 5)), ecl * ecl) * (a.haze > 0.0025 ? 0.3 : 0.8) : 1;
    const m = this.stars.material as THREE.PointsMaterial;
    m.opacity = this.stars01;
    this.stars.visible = this.stars01 > 0;
    if (this.fog) this.fog.color.copy(this.horizon);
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
