import * as THREE from 'three';
import type { SkyNow } from '../sky/sky';
import type { StarSystem } from '../sky/system';

/** The sky group's render order; the stars (STARS_RENDER_ORDER in atmosphere.ts) draw below it. */
export const SKY_GROUP_ORDER = -10;

/** How far out the sky discs are drawn, metres: inside the camera's far plane (9000), beyond the stars' fog. */
export const SKY_DISTANCE = 4500;

const QUAD_VS = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// A sun: a bright core and a soft glow, added to the sky.
const SUN_FS = /* glsl */ `
uniform vec3 uColour; uniform float uLight; uniform float uCore;
varying vec2 vUv;
void main() {
  float r = length(vUv);
  float core = 1.0 - smoothstep(uCore * 0.9, uCore, r);
  float glow = pow(max(0.0, 1.0 - r), 3.0) * 0.6;
  float a = (core + glow) * uLight;
  if (a < 0.002) discard;
  gl_FragColor = vec4(uColour * a, 1.0);
  #include <colorspace_fragment>
}`;

// A planet or moon: a lit sphere seen as a disc, bands, an optional ring; the dark side takes the sky's colour on air
// worlds (it hides what is behind it, as the real one does).
const BODY_FS = /* glsl */ `
uniform vec3 uSun; uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform vec3 uDark;
uniform float uRings; uniform float uBands; uniform float uSeed;
varying vec2 vUv;
void main() {
  vec2 p = vUv * (uRings > 0.5 ? 2.4 : 1.0);
  float r2 = dot(p, p);
  // The ring: a thin tilted ellipse round the disc. Its near half (ry < 0) is drawn over the disc, its far half
  // only where the disc does not cover it.
  float ry = p.y + p.x * 0.25;
  float ring = uRings * step(r2, 5.76) * (1.0 - smoothstep(0.0, 0.07, abs(length(vec2(p.x, ry * 4.5)) - 1.9)));
  float ringA = ring * 0.85;
  vec3 ringC = mix(uDark, uC, 0.8);
  if (r2 > 1.0) {
    if (ring < 0.01) discard;
    gl_FragColor = vec4(ringC, ringA);
    #include <colorspace_fragment>
    return;
  }
  // The disc's +z points away from the camera (SkyView.place), so the seen half has negative z.
  vec3 n = vec3(p, -sqrt(1.0 - r2));
  float d = dot(n, uSun);
  float lit = smoothstep(-0.05, 0.12, d);
  float band = 0.5 + 0.5 * sin((p.y + 0.15 * sin(p.x * 3.0 + uSeed)) * uBands);
  vec3 surface = mix(uA, uB, band * step(0.5, uBands * 0.1));
  surface = mix(surface, uC, smoothstep(0.85, 1.0, band) * 0.4);
  vec3 col = mix(uDark, surface * (0.35 + 0.65 * max(d, 0.0)), lit);
  col = mix(col, ringC, ringA * step(ry, 0.0));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

const DOME_VS = /* glsl */ `
varying vec3 vDir;
void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const DOME_FS = /* glsl */ `
uniform vec3 uTop; uniform vec3 uHorizon;
varying vec3 vDir;
void main() {
  gl_FragColor = vec4(mix(uHorizon, uTop, smoothstep(0.0, 0.45, max(vDir.y, 0.0))), 1.0);
  #include <colorspace_fragment>
}`;

const shader = (vs: string, fs: string, uniforms: Record<string, THREE.IUniform>, additive = false) =>
  new THREE.ShaderMaterial({
    vertexShader: vs, fragmentShader: fs, uniforms, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    ...(additive ? { blending: THREE.AdditiveBlending } : {}),
  });

/** The sky's dome (air worlds), its suns, and its planets and moons with their phases (day and night design, 3-4). */
export class SkyView {
  readonly group = new THREE.Group();
  readonly materials: THREE.Material[] = [];
  private readonly dome: THREE.Mesh | null = null;
  private readonly suns: THREE.Mesh[] = [];
  private readonly bodies: THREE.Mesh[] = [];
  private readonly quad = new THREE.PlaneGeometry(1, 1);
  private readonly v = new THREE.Vector3();
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly zero = new THREE.Vector3();
  private readonly upY = new THREE.Vector3(0, 1, 0);
  private readonly sunLocal = new THREE.Vector3();
  private readonly inv = new THREE.Quaternion();

  constructor(private readonly sys: StarSystem, air: boolean) {
    this.group.renderOrder = SKY_GROUP_ORDER;
    if (air) {
      const mat = shader(DOME_VS, DOME_FS, { uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() } });
      mat.side = THREE.BackSide;
      mat.transparent = false;
      this.dome = new THREE.Mesh(new THREE.SphereGeometry(SKY_DISTANCE + 200, 24, 12), mat);
      this.dome.renderOrder = -12;
      this.dome.frustumCulled = false;
      this.materials.push(mat);
      this.group.add(this.dome);
    }
    for (const s of sys.suns) {
      const mat = shader(QUAD_VS, SUN_FS, { uColour: { value: new THREE.Color(s.colour) }, uLight: { value: 1 }, uCore: { value: 0.12 } }, true);
      const mesh = new THREE.Mesh(this.quad, mat);
      mesh.renderOrder = -11;
      mesh.frustumCulled = false;
      this.materials.push(mat);
      this.suns.push(mesh);
      this.group.add(mesh);
    }
    sys.bodies.forEach((b, i) => {
      const mat = shader(QUAD_VS, BODY_FS, {
        uSun: { value: new THREE.Vector3(0, 0, 1) }, uA: { value: new THREE.Color(b.colours[0]) }, uB: { value: new THREE.Color(b.colours[1]) },
        uC: { value: new THREE.Color(b.colours[2]) }, uDark: { value: new THREE.Color(0x05060a) }, uRings: { value: b.rings ? 1 : 0 },
        uBands: { value: b.kind === 'banded' || b.kind === 'ringed' ? 14 : 0 }, uSeed: { value: i * 1.7 },
      });
      const mesh = new THREE.Mesh(this.quad, mat);
      mesh.renderOrder = SKY_GROUP_ORDER;
      mesh.frustumCulled = false;
      this.materials.push(mat);
      this.bodies.push(mesh);
      this.group.add(mesh);
    });
  }

  /** Places everything round the camera for this moment; `sky` and `horizon` are the rig's colours now. */
  update(now: SkyNow, cam: THREE.Vector3, sky: THREE.Color, horizon: THREE.Color): void {
    if (this.dome) {
      this.dome.position.copy(cam);
      const u = (this.dome.material as THREE.ShaderMaterial).uniforms;
      (u.uTop.value as THREE.Color).copy(sky);
      (u.uHorizon.value as THREE.Color).copy(horizon);
    }
    now.suns.forEach((s, i) => {
      const mesh = this.suns[i];
      mesh.visible = s.height > -0.05;
      if (!mesh.visible) return;
      this.place(mesh, cam, s.dir, s.star.radius * 8);
      // An eclipsed sun keeps its core but loses its glow (the body disc drawn after it hides the core).
      (mesh.material as THREE.ShaderMaterial).uniforms.uLight.value = 1 - s.covered * 0.8;
    });
    const main = now.suns[0].dir;
    now.bodies.forEach((b, i) => {
      const mesh = this.bodies[i];
      mesh.visible = b.height > -0.3;
      if (!mesh.visible) return;
      this.place(mesh, cam, b.dir, b.body.radius, b.body.rings ? 2.4 : 1);
      const u = (mesh.material as THREE.ShaderMaterial).uniforms;
      // The main sun's direction in the disc's own frame: x right, y up, z toward the camera.
      this.inv.copy(mesh.quaternion).invert();
      (u.uSun.value as THREE.Vector3).copy(this.sunLocal.set(main[0], main[1], main[2]).applyQuaternion(this.inv));
      (u.uDark.value as THREE.Color).copy(this.dome ? sky : (u.uDark.value as THREE.Color).setHex(0x05060a));
    });
  }

  /** A camera-facing quad whose disc has angular radius `angRadius` (the quad is `widen` times wider, room for rings), SKY_DISTANCE out along `dir`. */
  private place(mesh: THREE.Mesh, cam: THREE.Vector3, dir: readonly number[], angRadius: number, widen = 1): void {
    mesh.position.set(dir[0], dir[1], dir[2]).multiplyScalar(SKY_DISTANCE).add(cam);
    // Matrix4.lookAt(eye, target, up) points +z from target to eye: with eye = dir and target = 0, the disc's +z
    // points along dir (away from the camera); the quads are double-sided, and the sun vector is taken into the disc's
    // frame through the same quaternion, so the lit side is right either way.
    const pole = Math.abs(dir[1]) > 0.999;
    this.upY.set(0, pole ? 0 : 1, pole ? 1 : 0);
    this.v.set(dir[0], dir[1], dir[2]);
    this.m.lookAt(this.v, this.zero, this.upY);
    mesh.quaternion.setFromRotationMatrix(this.m);
    const size = 2 * SKY_DISTANCE * Math.tan(angRadius) * widen;
    mesh.scale.set(size, size, 1);
  }

  dispose(): void {
    this.quad.dispose();
    this.dome?.geometry.dispose();
    for (const m of this.materials) m.dispose();
  }
}
