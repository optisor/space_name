import * as THREE from 'three';
import { mulberry32 } from '../core/random';
import type { Atmosphere } from './presets';
import type { QualitySettings } from './quality';

const SUN_DISTANCE = 1500;

/** Sky, stars, haze, the sun with a shadow box that follows the camera, and ambient light. */
export class AtmosphereRig {
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly stars: THREE.Points;
  private dir: THREE.Vector3;
  private range = 600;
  private mapSize = 4096;

  constructor(private scene: THREE.Scene, private a: Atmosphere, q: QualitySettings) {
    scene.background = new THREE.Color(a.sky);
    scene.fog = a.haze > 0 ? new THREE.FogExp2(a.sky, a.haze) : null;
    this.dir = new THREE.Vector3(...a.sunDir).normalize();
    this.sun = new THREE.DirectionalLight(a.sun, a.sunIntensity);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0015;
    this.sun.shadow.normalBias = 1.2;
    this.hemi = new THREE.HemisphereLight(a.ambientSky, a.ambientGround, a.ambient);
    const r = mulberry32(5), p = new Float32Array(3000 * 3);
    for (let i = 0; i < 3000; i++) {
      const u = r() * 2 - 1, ang = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      p.set([s * Math.cos(ang) * 6000, Math.abs(u) * 6000, s * Math.sin(ang) * 6000], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false }));
    this.stars.visible = a.stars;
    this.stars.frustumCulled = false;
    scene.add(this.sun, this.sun.target, this.hemi, this.stars);
    this.setQuality(q);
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
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null as unknown as THREE.WebGLRenderTarget;
    }
  }

  /** Centres the shadow box on target; stars stay centred on it too. */
  follow(target: THREE.Vector3): void {
    const texel = this.range / this.mapSize;
    const t = new THREE.Vector3(Math.round(target.x / texel) * texel, Math.round(target.y / texel) * texel, Math.round(target.z / texel) * texel);
    this.sun.target.position.copy(t);
    this.sun.position.copy(t).addScaledVector(this.dir, SUN_DISTANCE);
    this.sun.target.updateMatrixWorld();
    this.stars.position.set(target.x, 0, target.z);
  }

  skyColour(): THREE.Color {
    return new THREE.Color(this.a.sky);
  }

  dispose(): void {
    this.scene.remove(this.sun, this.sun.target, this.hemi, this.stars);
    this.stars.geometry.dispose();
    (this.stars.material as THREE.Material).dispose();
    this.sun.shadow.map?.dispose();
  }
}
