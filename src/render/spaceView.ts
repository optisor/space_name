import * as THREE from 'three';
import { hash3, mulberry32 } from '../core/random';
import { TUNING as T } from '../data/tuning';

const G = T.space.geyser, STREAKS = 8, PLUMES = 5, FROSTS = 4;
/** Rings and spokes of a frost patch. */
const RINGS = 5, SPOKES = 20;

/** A geyser blowing now: its vent and how hard, 0 to 1. */
export interface Plume { x: number; y: number; z: number; strength: number }
/** Frost round a vent: how white, 0 to 1. `id` changes when the patch is laid afresh. */
export interface Frost { id: string; x: number; y: number; z: number; white: number }

// Ice blown up out of the vent and falling round it: each speck flies its own arc.
const PLUME_VS = /* glsl */ `
attribute float aSeed; uniform vec3 uAt; uniform float uTime; uniform float uStrength; uniform float uHeight; varying float vA;
void main() {
  float k = fract(position.x + uTime * mix(0.10, 0.16, aSeed));
  float top = ${G.high.toFixed(1)} * mix(0.45, 1.0, position.y) * uStrength;
  float out1 = ${G.frost.toFixed(1)} * mix(0.1, 1.0, aSeed * position.y) * k, a = position.z * 6.2832;
  vec3 p = uAt + vec3(cos(a) * out1, 4.0 * top * k * (1.0 - k), sin(a) * out1);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = max(0.5, -mv.z);
  gl_PointSize = clamp(mix(0.35, 1.5, k) * projectionMatrix[1][1] * uHeight * 0.5 / d, 1.0, 64.0);
  vA = uStrength * mix(0.55, 0.12, k);
}`;
const PLUME_FS = /* glsl */ `
uniform vec3 uColour; varying float vA;
void main() {
  float a = vA * (1.0 - smoothstep(0.2, 1.0, length(gl_PointCoord * 2.0 - 1.0)));
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColour, a);
  #include <colorspace_fragment>
}`;

interface Streak { from: THREE.Vector3; to: THREE.Vector3; age: number; life: number; bright: number }

/** Shooting stars and falling meteors, and (on the ice moon) geysers and their frost (day and night design, 9). All made at open. */
export class SpaceView {
  readonly group = new THREE.Group();
  private readonly lines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private readonly streaks: Streak[] = [];
  private readonly plumes: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private readonly frosts: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>; id: string }[] = [];
  private time = 0;
  private count = 0;

  constructor(geysers: boolean) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STREAKS * 6), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(STREAKS * 6), 3));
    this.lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
    this.lines.frustumCulled = false;
    this.lines.visible = false;
    this.group.add(this.lines);
    for (let i = 0; i < STREAKS; i++) this.streaks.push({ from: new THREE.Vector3(), to: new THREE.Vector3(), age: 1, life: 0, bright: 0 });
    if (!geysers) return;
    const r = mulberry32(77), n = 700, p = new Float32Array(n * 3).map(() => r()), seed = new Float32Array(n).map(() => r());
    const cloud = new THREE.BufferGeometry();
    cloud.setAttribute('position', new THREE.BufferAttribute(p, 3));
    cloud.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    for (let i = 0; i < PLUMES; i++) {
      const o = new THREE.Points(cloud, new THREE.ShaderMaterial({
        vertexShader: PLUME_VS, fragmentShader: PLUME_FS, transparent: true, depthWrite: false, fog: false,
        uniforms: { uAt: { value: new THREE.Vector3() }, uTime: { value: 0 }, uStrength: { value: 0 }, uHeight: { value: 720 }, uColour: { value: new THREE.Color() } },
      }));
      o.frustumCulled = false;
      o.visible = false;
      this.plumes.push(o);
      this.group.add(o);
    }
    for (let i = 0; i < FROSTS; i++) {
      const mesh = new THREE.Mesh(patch(), new THREE.MeshStandardMaterial({
        // The faint warm sun alone turns white to the ground's tan: a cool glow, by how lit the ice is, keeps it frost.
        color: 0xf4faff, emissive: 0x5a7a94, roughness: 0.9, transparent: true, opacity: 0, vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      }));
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.frosts.push({ mesh, id: '' });
      this.group.add(mesh);
    }
  }

  /** A shooting star somewhere in the sky round the camera, `bright` 0 to 1. */
  shoot(cam: THREE.Vector3, bright: number): void {
    const n = ++this.count, a = hash3(n, 1, 71) * Math.PI * 2, up = 0.35 + hash3(n, 2, 71) * 0.9, turn = hash3(n, 3, 71) * Math.PI * 2, R = 3000;
    const s = this.streaks[n % STREAKS];
    s.from.set(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)).multiplyScalar(R).add(cam);
    s.to.set(Math.cos(turn) * 700, -350 - 500 * hash3(n, 4, 71), Math.sin(turn) * 700).add(s.from);
    s.age = 0;
    s.life = 0.5 + hash3(n, 5, 71) * 0.6;
    s.bright = bright;
  }

  /** A meteor coming down on a point, there in `seconds`. */
  fall(at: { x: number; y: number; z: number }, seconds: number): void {
    const n = ++this.count, a = hash3(n, 1, 73) * Math.PI * 2, s = this.streaks[n % STREAKS];
    s.to.set(at.x, at.y, at.z);
    s.from.set(at.x + Math.cos(a) * 500, at.y + 900, at.z + Math.sin(a) * 500);
    s.age = 0;
    s.life = seconds;
    s.bright = 1.5;
  }

  /** Moves it on: the plumes (nearest first) and the frost to draw; `light` is how lit the ice is, 0 to 1; `ground` a patch's ground. */
  update(dt: number, plumes: readonly Plume[], plumeCount: number, frost: readonly Frost[], light: number, ground: (x: number, z: number, y: number) => number, px: number): void {
    this.time += dt;
    const p = this.lines.geometry.getAttribute('position') as THREE.BufferAttribute, c = this.lines.geometry.getAttribute('color') as THREE.BufferAttribute;
    let any = false;
    for (let i = 0; i < STREAKS; i++) {
      const s = this.streaks[i];
      s.age += dt;
      const on = s.age < s.life, k = on ? s.age / s.life : 1, tail = Math.max(0, k - 0.45), v = on ? s.bright * Math.min(1, (1 - k) * 5) : 0;
      if (on) any = true;
      p.setXYZ(i * 2, s.from.x + (s.to.x - s.from.x) * tail, s.from.y + (s.to.y - s.from.y) * tail, s.from.z + (s.to.z - s.from.z) * tail);
      p.setXYZ(i * 2 + 1, s.from.x + (s.to.x - s.from.x) * k, s.from.y + (s.to.y - s.from.y) * k, s.from.z + (s.to.z - s.from.z) * k);
      c.setXYZ(i * 2, 0, 0, 0);
      c.setXYZ(i * 2 + 1, v, v * 0.9, v * 0.7);
    }
    if (any || this.lines.visible) p.needsUpdate = c.needsUpdate = true;
    this.lines.visible = any;
    for (let i = 0; i < this.plumes.length; i++) {
      const o = this.plumes[i], at = i < plumeCount ? plumes[i] : null;
      o.visible = !!at && at.strength > 0.01;
      if (!at || !o.visible) continue;
      const u = o.material.uniforms;
      (u.uAt.value as THREE.Vector3).set(at.x, at.y, at.z);
      // Its phase is its own, so it does not jump when a nearer one starts.
      u.uTime.value = this.time + (Math.abs(at.x + at.z) % 60);
      u.uStrength.value = at.strength;
      u.uHeight.value = px;
      (u.uColour.value as THREE.Color).setRGB(0.85, 0.94, 1).multiplyScalar(0.08 + 0.92 * light);
    }
    // Each patch keeps its vent whatever the order of the list; a new one takes a free patch, one laid a frame.
    for (const at of frost) {
      if (this.frosts.some((f) => f.id === at.id)) continue;
      const f = this.frosts.find((o) => !frostWith(frost, o.id));
      if (!f) break;
      f.id = at.id;
      drape(f.mesh, at, ground);
      break;
    }
    for (let i = 0; i < this.frosts.length; i++) {
      const f = this.frosts[i], at = frostWith(frost, f.id);
      f.mesh.visible = !!at && at.white > 0.01;
      if (!at || !f.mesh.visible) continue;
      f.mesh.material.opacity = at.white * 0.9;
      f.mesh.material.emissiveIntensity = light;
    }
  }

  dispose(): void {
    for (const o of [this.lines, ...this.plumes, ...this.frosts.map((f) => f.mesh)]) {
      o.geometry.dispose();
      o.material.dispose();
    }
  }
}

/** The frost of an id in the list, or null. */
function frostWith(list: readonly Frost[], id: string): Frost | null {
  for (const f of list) if (f.id === id) return f;
  return null;
}

/** A flat round patch, white in the middle and clear at its edge. */
function patch(): THREE.BufferGeometry {
  const n = 1 + RINGS * SPOKES, colour = new Float32Array(n * 4).fill(1), index: number[] = [];
  for (let r = 0; r < RINGS; r++) {
    for (let s = 0; s < SPOKES; s++) {
      const a = 1 + r * SPOKES + s, b = 1 + r * SPOKES + ((s + 1) % SPOKES);
      colour[a * 4 + 3] = 1 - ((r + 1) / RINGS) ** 3;
      if (r === 0) index.push(0, b, a);
      else index.push(a - SPOKES, b - SPOKES, a, b - SPOKES, b, a);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0), 3));
  g.setAttribute('color', new THREE.BufferAttribute(colour, 4));
  g.setIndex(index);
  return g;
}

/** Lays a patch on the ground round a vent. */
function drape(m: THREE.Mesh<THREE.BufferGeometry>, at: Frost, ground: (x: number, z: number, y: number) => number): void {
  const p = m.geometry.getAttribute('position') as THREE.BufferAttribute;
  m.position.set(at.x, at.y, at.z);
  for (let i = 0; i < p.count; i++) {
    const r = i === 0 ? 0 : (Math.floor((i - 1) / SPOKES) + 1) / RINGS, a = (((i - 1) % SPOKES) / SPOKES) * Math.PI * 2;
    const x = Math.cos(a) * r * G.frost, z = Math.sin(a) * r * G.frost, y = ground(at.x + x, at.z + z, at.y);
    p.setXYZ(i, x, (Number.isFinite(y) ? y - at.y : 0) + 0.04, z);
  }
  p.needsUpdate = true;
  m.geometry.computeVertexNormals();
}
