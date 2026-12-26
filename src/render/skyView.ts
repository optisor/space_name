import * as THREE from 'three';
import { fromSpace } from '../sky/realSky';
import { sunDecAt, sunHour, type SkyNow, type Vec3 } from '../sky/sky';
import { ballTexture, ballTurn, RING_LEAN, RINGS } from '../space/ballPaint';
import type { StarSystem } from '../sky/system';
import { mulberry32 } from '../core/random';
import { BEHIND_ALL, behindAll, LOW_SUN, redness } from './atmosphere';

/** The sky group's render order; the stars (STARS_RENDER_ORDER in atmosphere.ts) draw below it. */
export const SKY_GROUP_ORDER = -10;

/** How far out the sun and the dome are placed, metres. Land reaches farther: BEHIND_ALL puts them behind it all the same. Planets are as far off as they are in space. */
export const SKY_DISTANCE = 4500;

/** Days the belt's rocks take to go once round the sky, and how many are drawn. */
const BELT_DAYS = 14, BELT_ROCKS = 260;

const QUAD_VS = /* glsl */ `
varying vec2 vUv; varying vec3 vFrom;
void main() { vUv = uv * 2.0 - 1.0; vFrom = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); ${BEHIND_ALL} }`;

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

// A planet or moon: the ball the mothership's window shows, seen as a disc, with its rings and its air; the dark side
// takes the sky's colour on air worlds (it hides what is behind it, as the real one does).
const BODY_FS = /* glsl */ `
uniform vec3 uSun; uniform sampler2D uMap; uniform mat3 uTo; uniform float uTurn; uniform vec3 uDark; uniform float uDay;
uniform vec3 uRing; uniform vec3 uRingA; uniform vec3 uRingB; uniform vec2 uRingOn; uniform vec3 uAir; uniform float uWide;
uniform float uFade; uniform vec3 uRim; uniform float uHaze;
varying vec2 vUv; varying vec3 vFrom;
float band(float r, float a, float b) { float e = fwidth(r); return smoothstep(a - e, a + e, r) * (1.0 - smoothstep(b - e, b + e, r)); }
void main() {
  // In air it sinks into the haze over the horizon, as the land there does.
  float fade = uFade * mix(1.0, smoothstep(0.0, 0.09, normalize(vFrom).y), uHaze);
  vec2 p = vUv * uWide;
  float r = length(p), edge = fwidth(r);
  // Its rings, where the line of sight goes through their plane: before the ball or behind it (+z is away).
  float z = -dot(p, uRing.xy) / (abs(uRing.z) < 0.02 ? 0.02 : uRing.z);
  float far = length(vec3(p, z)), a1 = band(far, 1.35, 1.75) * uRingOn.x, a2 = band(far, 1.82, 2.1) * uRingOn.y;
  vec4 ring = vec4(mix(uRingA, uRingB, step(1.78, far)), a1 + a2);
  vec4 col = vec4(0.0);
  if (r < 1.0) {
    // The disc's +z points away from the camera (SkyView.place), so the seen half has negative z.
    vec3 n = vec3(p, -sqrt(1.0 - r * r)), b = uTo * n;
    float c = cos(uTurn), s = sin(uTurn);
    b = vec3(b.x * c - b.z * s, b.y, b.x * s + b.z * c);
    vec3 land = textureLod(uMap, vec2(atan(b.z, -b.x) / 6.2831853, 1.0 - acos(clamp(b.y, -1.0, 1.0)) / 3.14159265), 0.0).rgb;
    float d = dot(n, uSun), lit = smoothstep(-0.05, 0.12, d);
    // The light of the mothership's window: the sun, and a little blue in the shade.
    vec3 seen = land * (vec3(0.03, 0.04, 0.07) + vec3(0.98, 0.85, 0.68) * max(d, 0.0));
    col = vec4(mix(uDark + seen * (1.0 - uDay), seen, lit), 1.0 - smoothstep(1.0 - edge, 1.0, r));
    // While it covers the sun, light bends round its edge.
    col.rgb += uRim * smoothstep(0.92, 1.0, r);
  } else if (r < 1.045) {
    vec3 n = vec3(p / 1.045, 0.0);
    n.z = sqrt(max(0.0, 1.0 - dot(n.xy, n.xy)));
    float k = min(1.0, n.z * 3.4);
    col = vec4(uAir, k * k * smoothstep(-0.35, 0.6, dot(n, uSun)) * step(0.001, dot(uAir, uAir)));
  }
  col = z < 0.0 || r >= 1.0 ? vec4(mix(col.rgb * col.a, ring.rgb, ring.a), col.a + ring.a * (1.0 - col.a)) : vec4(col.rgb * col.a, col.a);
  if (col.a < 0.003) discard;
  gl_FragColor = vec4(col.rgb / col.a, col.a * fade);
  #include <colorspace_fragment>
}`;

const DOME_VS = /* glsl */ `
varying vec3 vDir;
void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); ${BEHIND_ALL} }`;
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

/** How much wider than its disc a planet's picture is. */
const wide = (rings: boolean) => (rings ? 2.4 : 1.06);
/** One colour for a world that is not in the system. */
function flat(colour: number): THREE.DataTexture {
  const t = new THREE.DataTexture(new Uint8Array([colour >> 16, (colour >> 8) & 255, colour & 255, 255]), 1, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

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
  private readonly low = new THREE.Color(LOW_SUN);
  private readonly belt: THREE.Points | null = null;
  /** From this ground's directions to those of space, its three axes here, and the way the rings' plane faces. */
  private readonly space = new THREE.Matrix3();
  private readonly axes: [Vec3, Vec3, Vec3] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  private readonly ring = new THREE.Vector3(0, 1, 0);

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
    if (sys.belt) {
      // The belt: faint rocks thinning out from a tilted band, slowly drifting past (day and night design, 4).
      const r = mulberry32(17), p = new Float32Array(BELT_ROCKS * 3);
      for (let i = 0; i < BELT_ROCKS; i++) {
        const a = r() * Math.PI * 2, up = (r() + r() + r() - 1.5) * 0.28 + Math.sin(a) * 0.5;
        this.v.set(Math.cos(a), up, Math.sin(a)).normalize().multiplyScalar(SKY_DISTANCE + 100).toArray(p, i * 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      const mat = new THREE.PointsMaterial({ color: 0xb09a80, size: 2.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.75, depthWrite: false });
      this.belt = new THREE.Points(g, behindAll(mat));
      this.belt.renderOrder = -12;
      this.belt.frustumCulled = false;
      this.materials.push(mat);
      this.group.add(this.belt);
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
      const it = sys.place?.others[i], on = b.rings ? 1 : 0;
      const mat = shader(QUAD_VS, BODY_FS, {
        uSun: { value: new THREE.Vector3(0, 0, 1) }, uMap: { value: it && typeof document !== 'undefined' ? ballTexture(it) : flat(b.colours[0]) },
        uTo: { value: new THREE.Matrix3() }, uTurn: { value: 0 }, uDark: { value: new THREE.Color(0) }, uDay: { value: air ? 1 : 0 },
        uRing: { value: new THREE.Vector3(0, 1, 0) }, uRingA: { value: new THREE.Color(RINGS[0][2]) }, uRingB: { value: new THREE.Color(RINGS[1][2]) },
        uRingOn: { value: new THREE.Vector2(RINGS[0][3] * on, RINGS[1][3] * on) }, uAir: { value: new THREE.Color(it?.air ?? 0) }, uWide: { value: wide(b.rings) },
        uFade: { value: 1 }, uHaze: { value: air ? 1 : 0 }, uRim: { value: new THREE.Color(0) },
      });
      const mesh = new THREE.Mesh(this.quad, mat);
      mesh.renderOrder = SKY_GROUP_ORDER;
      mesh.frustumCulled = false;
      this.materials.push(mat);
      this.bodies.push(mesh);
      this.group.add(mesh);
    });
  }

  /**
   * Places everything round the camera for this moment; `sky` and `horizon` are the rig's colours now, `murk` how much
   * of the sky the weather hides, `clock` the sky clock (the belt drifts with it).
   */
  update(now: SkyNow, cam: THREE.Vector3, sky: THREE.Color, horizon: THREE.Color, murk = 0, clock = 0): void {
    const seen = 1 - murk;
    if (this.belt) {
      this.belt.position.copy(cam);
      this.belt.rotation.y = (clock / (this.sys.dayLength * BELT_DAYS)) * Math.PI * 2;
    }
    if (this.dome) {
      this.dome.position.copy(cam);
      const u = (this.dome.material as THREE.ShaderMaterial).uniforms;
      (u.uTop.value as THREE.Color).copy(sky);
      (u.uHorizon.value as THREE.Color).copy(horizon);
    }
    now.suns.forEach((s, i) => {
      const mesh = this.suns[i];
      mesh.visible = s.height > -0.05 && seen > 0.01;
      if (!mesh.visible) return;
      this.place(mesh, cam, s.dir, s.star.radius * 8);
      // An eclipsed sun keeps its core but loses its glow (the body disc drawn after it hides the core).
      (mesh.material as THREE.ShaderMaterial).uniforms.uLight.value = (1 - s.covered * 0.8) * seen;
      const c = (mesh.material as THREE.ShaderMaterial).uniforms.uColour.value as THREE.Color;
      c.setHex(s.star.colour);
      if (this.dome) c.lerp(this.low, redness(s.height));
    });
    const main = now.suns[0].dir;
    if (this.sys.place) {
      // How space, where the worlds fly, lies over this ground now.
      const ha = sunHour(now.hour), dec = sunDecAt(this.sys, clock), [x, y, z] = this.axes;
      fromSpace(this.sys, ha, dec, 1, 0, 0, x);
      fromSpace(this.sys, ha, dec, 0, 1, 0, y);
      fromSpace(this.sys, ha, dec, 0, 0, 1, z);
      this.space.set(x[0], x[1], x[2], y[0], y[1], y[2], z[0], z[1], z[2]);
      const c = -Math.cos(RING_LEAN), s = Math.sin(RING_LEAN);
      this.ring.set(y[0] * c + z[0] * s, y[1] * c + z[1] * s, y[2] * c + z[2] * s);
    }
    now.bodies.forEach((b, i) => {
      const mesh = this.bodies[i];
      mesh.visible = b.height > -0.3 && seen > 0.01;
      if (!mesh.visible) return;
      // The nearer of two is drawn over the other.
      mesh.renderOrder = SKY_GROUP_ORDER - b.far * 1e-5;
      this.place(mesh, cam, b.dir, b.radius, wide(b.body.rings), b.far ? b.far * 1000 : SKY_DISTANCE);
      const u = (mesh.material as THREE.ShaderMaterial).uniforms;
      // The main sun's direction in the disc's own frame.
      this.inv.copy(mesh.quaternion).invert();
      (u.uSun.value as THREE.Vector3).copy(this.sunLocal.set(main[0], main[1], main[2]).applyQuaternion(this.inv));
      const it = this.sys.place?.others[i];
      if (it) {
        this.m.makeRotationFromQuaternion(mesh.quaternion);
        (u.uTo.value as THREE.Matrix3).setFromMatrix4(this.m).premultiply(this.space);
        u.uTurn.value = ballTurn(it, clock - this.sys.place!.offset);
        (u.uRing.value as THREE.Vector3).copy(this.ring).applyQuaternion(this.inv);
      }
      u.uFade.value = seen;
      const dark = u.uDark.value as THREE.Color;
      if (this.dome) dark.copy(sky);
      else dark.setHex(0x000000);
      // Covering the main sun it is a dark disc with a bright edge (an eclipse), the more so the more it covers.
      const d = b.dir, near = d[0] * main[0] + d[1] * main[1] + d[2] * main[2] > Math.cos(b.radius + now.suns[0].star.radius);
      const cover = near ? now.suns[0].covered : 0;
      dark.multiplyScalar(1 - 0.8 * cover);
      (u.uRim.value as THREE.Color).setHex(b.body.kind === 'moon' ? 0xfff4e0 : LOW_SUN).multiplyScalar(cover * cover);
    });
  }

  /** A camera-facing quad whose disc has angular radius `angRadius` (the quad is `widen` times wider, room for rings and air), `out` m off along `dir`. */
  private place(mesh: THREE.Mesh, cam: THREE.Vector3, dir: readonly number[], angRadius: number, widen = 1, out = SKY_DISTANCE): void {
    mesh.position.set(dir[0], dir[1], dir[2]).multiplyScalar(out).add(cam);
    // Matrix4.lookAt(eye, target, up) points +z from target to eye: with eye = dir and target = 0, the disc's +z
    // points along dir (away from the camera); the quads are double-sided, and the sun vector is taken into the disc's
    // frame through the same quaternion, so the lit side is right either way.
    const pole = Math.abs(dir[1]) > 0.999;
    this.upY.set(0, pole ? 0 : 1, pole ? 1 : 0);
    this.v.set(dir[0], dir[1], dir[2]);
    this.m.lookAt(this.v, this.zero, this.upY);
    mesh.quaternion.setFromRotationMatrix(this.m);
    const size = 2 * out * Math.tan(angRadius) * widen;
    mesh.scale.set(size, size, 1);
  }

  dispose(): void {
    this.quad.dispose();
    this.belt?.geometry.dispose();
    this.dome?.geometry.dispose();
    for (const b of this.bodies) ((b.material as THREE.ShaderMaterial).uniforms.uMap.value as THREE.Texture).dispose();
    for (const m of this.materials) m.dispose();
  }
}
