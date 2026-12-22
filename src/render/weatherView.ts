import * as THREE from 'three';
import { mulberry32 } from '../core/random';
import { TUNING as T } from '../data/tuning';
import type { Devil } from '../weather/weather';

const V = T.weather.view;

/** What the weather looks like this frame (day and night design, 6). */
export interface WeatherLook {
  /** How thick the air is with dust and rain, 0 to 1. */
  dust: number;
  rain: number;
  /** The wind, m/s² (WeatherView turns it into how fast things blow by). */
  wind: { x: number; z: number };
  devils: readonly Devil[];
  devilCount: number;
  /** Under a roof, in a room or aboard: nothing blows by. */
  sheltered: boolean;
}

// Dust and rain fill a box round the camera: each speck keeps its place in the world and comes round again on the far
// side, so a handful of them is weather everywhere. `uShift` is the drift less the camera, already wrapped.
const WRAP = /* glsl */ `
uniform vec3 uBox; uniform vec3 uShift; uniform float uAmount;
vec3 around(vec3 at) { return mod(at + uShift, uBox) - uBox * 0.5; }
float edge(vec3 p) { vec3 k = abs(p) / uBox; return 1.0 - smoothstep(0.36, 0.5, max(k.x, max(k.y, k.z))); }
const vec4 AWAY = vec4(0.0, 0.0, 2.0, 1.0);`;

const DUST_VS = /* glsl */ `
attribute float aSeed; uniform float uHeight; varying float vA;
${WRAP}
void main() {
  if (aSeed >= uAmount) { gl_Position = AWAY; gl_PointSize = 0.0; vA = 0.0; return; }
  vec3 p = around(position);
  vec4 mv = viewMatrix * vec4(cameraPosition + p, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = max(0.3, -mv.z), size = mix(0.03, 0.12, fract(aSeed * 57.0));
  gl_PointSize = clamp(size * projectionMatrix[1][1] * uHeight * 0.5 / d, 1.0, 40.0);
  vA = edge(p) * smoothstep(0.4, 2.0, d) * 0.8;
}`;
const SPECK_FS = /* glsl */ `
uniform vec3 uColour; varying float vA;
void main() {
  float a = vA * (1.0 - smoothstep(0.3, 1.0, length(gl_PointCoord * 2.0 - 1.0)));
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColour, a);
  #include <colorspace_fragment>
}`;
const RAIN_VS = /* glsl */ `
attribute float aSeed; attribute float aEnd; uniform vec3 uFall; varying float vA;
${WRAP}
void main() {
  if (aSeed >= uAmount) { gl_Position = AWAY; vA = 0.0; return; }
  vec3 p = around(position);
  vA = edge(p) * (0.55 - 0.45 * aEnd);
  gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + p - uFall * aEnd, 1.0);
}`;
const RAIN_FS = /* glsl */ `
uniform vec3 uColour; varying float vA;
void main() {
  gl_FragColor = vec4(uColour, vA);
  #include <colorspace_fragment>
}`;
// A dust devil: specks climbing round a funnel that widens upward and leans as it goes.
const DEVIL_VS = /* glsl */ `
attribute float aSeed; uniform vec3 uAt; uniform float uTime; uniform float uStrength; uniform float uHeight; varying float vA;
void main() {
  float k = fract(position.x + uTime * mix(0.05, 0.12, aSeed)), h = k * ${V.devilHeight.toFixed(1)};
  float r = (0.5 + h * 0.13) * mix(0.55, 1.0, position.y) * (0.4 + 0.6 * uStrength);
  float a = position.z * 6.2832 + uTime * mix(4.0, 1.6, k);
  vec3 p = uAt + vec3(cos(a) * r + sin(uTime * 0.7 + h * 0.15) * h * 0.06, h, sin(a) * r + cos(uTime * 0.5 + h * 0.12) * h * 0.06);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = max(0.5, -mv.z);
  gl_PointSize = clamp(mix(0.5, 1.6, k) * projectionMatrix[1][1] * uHeight * 0.5 / d, 1.0, 64.0);
  vA = uStrength * (1.0 - k * k) * 0.6 * (1.0 - smoothstep(${(T.weather.devils.range * 0.7).toFixed(1)}, ${T.weather.devils.range.toFixed(1)}, d));
}`;

const material = (vs: string, fs: string, uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms, transparent: true, depthWrite: false, fog: false });
const colour = () => ({ value: new THREE.Color() });
const wrap = (v: number, box: number) => ((v % box) + box) % box;

/** Blowing dust, rain and dust devils: one draw each, made at open so no program is built when they first show. */
export class WeatherView {
  readonly group = new THREE.Group();
  private readonly dust: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly rain: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** Grit streaking by in a dust storm: the rain's geometry and program, along the wind. */
  private readonly grit: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly devils: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private readonly drift = new THREE.Vector3();
  private readonly fallen = new THREE.Vector3();
  private readonly blown = new THREE.Vector3();
  private readonly pale = new THREE.Color(1, 1, 1);
  private readonly sand = new THREE.Color(V.sand);
  private readonly tint = new THREE.Color();
  private time = 0;
  /** 1 in the open, 0 sheltered; eased, so stepping under a roof does not switch it off. */
  private open = 1;

  constructor() {
    const r = mulberry32(91);
    const specks = (n: number, box: readonly number[], ends: number) => {
      const p = new Float32Array(n * ends * 3), seed = new Float32Array(n * ends), end = new Float32Array(n * ends);
      for (let i = 0; i < n; i++) {
        const x = r() * box[0], y = r() * box[1], z = r() * box[2], s = r();
        for (let e = 0; e < ends; e++) {
          p.set([x, y, z], (i * ends + e) * 3);
          seed[i * ends + e] = s;
          end[i * ends + e] = e;
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
      if (ends > 1) g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
      return g;
    };
    const box = (b: readonly number[]) => ({ uBox: { value: new THREE.Vector3(...b) }, uShift: { value: new THREE.Vector3() }, uAmount: { value: 0 }, uColour: colour() });
    this.dust = new THREE.Points(specks(V.dust, V.dustBox, 1), material(DUST_VS, SPECK_FS, { ...box(V.dustBox), uHeight: { value: 1 } }));
    this.rain = new THREE.LineSegments(specks(V.rain, V.rainBox, 2), material(RAIN_VS, RAIN_FS, { ...box(V.rainBox), uFall: { value: new THREE.Vector3() } }));
    this.grit = new THREE.LineSegments(this.rain.geometry, material(RAIN_VS, RAIN_FS, { ...box(V.rainBox), uFall: { value: new THREE.Vector3() } }));
    const funnel = specks(V.devil, [1, 1, 1], 1);
    for (let i = 0; i < T.weather.devils.max; i++) {
      this.devils.push(new THREE.Points(funnel, material(DEVIL_VS, SPECK_FS, {
        uAt: { value: new THREE.Vector3() }, uTime: { value: 0 }, uStrength: { value: 0 }, uHeight: { value: 1 }, uColour: colour(),
      })));
    }
    for (const o of [this.dust, this.rain, this.grit, ...this.devils]) {
      o.frustumCulled = false;
      o.visible = false;
      this.group.add(o);
    }
  }

  /**
   * Moves it all on: `horizon` is the sky's colour low down now (what dust and rain are seen against), `ground` the
   * height under a devil, `px` the picture's height in pixels.
   */
  update(dt: number, look: WeatherLook, cam: THREE.Vector3, horizon: THREE.Color, ground: (x: number, z: number) => number, px: number): void {
    this.time += dt;
    this.open += Math.max(-dt / V.shelter, Math.min(dt / V.shelter, (look.sheltered ? 0 : 1) - this.open));
    const wx = look.wind.x * V.speed, wz = look.wind.z * V.speed;
    this.step(this.drift, V.dustBox, wx * dt, -V.settle * dt, wz * dt);
    this.step(this.fallen, V.rainBox, wx * dt, -V.fall * dt, wz * dt);
    // How bright the air is: what is lit by the sky is no brighter.
    const light = Math.max(horizon.r, horizon.g, horizon.b);
    const dust = this.show(this.dust, look.dust * this.open, V.dustBox, this.drift, cam);
    if (dust) {
      dust.uHeight.value = px;
      (dust.uColour.value as THREE.Color).copy(horizon).lerp(this.tint.copy(this.sand).multiplyScalar(Math.min(1, light * 1.9)), 0.8);
    }
    // Only thick dust carries grit.
    this.step(this.blown, V.rainBox, wx * dt, -V.settle * dt, wz * dt);
    const grit = this.show(this.grit, look.dust * look.dust * this.open, V.rainBox, this.blown, cam);
    if (grit) {
      (grit.uFall.value as THREE.Vector3).set(wx, -V.settle, wz).multiplyScalar(V.streak);
      (grit.uColour.value as THREE.Color).copy(this.sand).multiplyScalar(Math.min(1, light * 1.9));
    }
    const rain = this.show(this.rain, look.rain * this.open, V.rainBox, this.fallen, cam);
    if (rain) {
      (rain.uFall.value as THREE.Vector3).set(wx, -V.fall, wz).multiplyScalar(V.streak);
      (rain.uColour.value as THREE.Color).copy(horizon).lerp(this.tint.copy(this.pale).multiplyScalar(Math.min(1, light * 2.5 + 0.05)), 0.45);
    }
    for (let i = 0; i < this.devils.length; i++) {
      const o = this.devils[i], d = i < look.devilCount ? look.devils[i] : null, y = d ? ground(d.x, d.z) : NaN;
      o.visible = !!d && d.strength > 0.01 && Number.isFinite(y);
      if (!d || !o.visible) continue;
      const u = o.material.uniforms;
      (u.uAt.value as THREE.Vector3).set(d.x, y, d.z);
      u.uTime.value = this.time + i * 7;
      u.uStrength.value = d.strength;
      u.uHeight.value = px;
      (u.uColour.value as THREE.Color).copy(this.sand).multiplyScalar(Math.min(1, light * 2.2));
    }
  }

  private step(at: THREE.Vector3, box: readonly number[], x: number, y: number, z: number): void {
    at.set(wrap(at.x + x, box[0]), wrap(at.y + y, box[1]), wrap(at.z + z, box[2]));
  }

  /** Shows a box of specks when there are any; its uniforms then, else null. */
  private show(o: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> | THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>, amount: number, box: readonly number[], drift: THREE.Vector3, cam: THREE.Vector3): Record<string, THREE.IUniform> | null {
    o.visible = amount > 0.005;
    if (!o.visible) return null;
    const u = o.material.uniforms;
    u.uAmount.value = amount;
    // Half a box on, so the box is centred on the camera.
    (u.uShift.value as THREE.Vector3).set(
      wrap(drift.x - cam.x + box[0] / 2, box[0]), wrap(drift.y - cam.y + box[1] / 2, box[1]), wrap(drift.z - cam.z + box[2] / 2, box[2]));
    return u;
  }

  dispose(): void {
    for (const o of [this.dust, this.rain, this.grit, ...this.devils]) {
      o.geometry.dispose();
      o.material.dispose();
    }
  }
}
