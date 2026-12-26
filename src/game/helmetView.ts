import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import { MAP, type WipeMap } from './visorWipe';

const NOISE = 256;
/** Cloudy noise that repeats: r coarse, g fine. */
function noiseTexture(): THREE.DataTexture {
  const d = new Uint8Array(NOISE * NOISE * 4);
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const layer = (n: number) => {
    const g = Float32Array.from({ length: n * n }, rnd), at = (i: number, j: number) => g[(j % n) * n + (i % n)], ease = (t: number) => t * t * (3 - 2 * t);
    return (x: number, y: number) => {
      const u = (x / NOISE) * n, v = (y / NOISE) * n, i = Math.floor(u), j = Math.floor(v), a = ease(u - i), b = ease(v - j);
      return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    };
  };
  const l = [8, 16, 32, 64, 128].map(layer);
  for (let y = 0; y < NOISE; y++) for (let x = 0; x < NOISE; x++) {
    const i = (y * NOISE + x) * 4;
    d[i] = 255 * (l[0](x, y) * 0.55 + l[1](x, y) * 0.3 + l[2](x, y) * 0.15);
    d[i + 1] = 255 * (l[3](x, y) * 0.6 + l[4](x, y) * 0.4);
    d[i + 2] = 255 * rnd();
    d[i + 3] = 255 * rnd();
  }
  const t = new THREE.DataTexture(d, NOISE, NOISE);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const FRAG = `
uniform sampler2D tScreen, tNoise, tWipe;
uniform vec2 uRes;
uniform vec4 uGlass;      // half width, half height, squareness, middle from the top
uniform float uFog, uFrost, uDust, uOld, uDay, uSunOn, uLod;
uniform vec2 uSun;
uniform vec3 uSunCol, uDustCol;
varying vec2 vUv;

vec4 noiseAt(vec2 p) { return texture2D(tNoise, p); }
float edge(vec2 p, vec2 half_, float n) { vec2 q = abs(p) / half_; return pow(pow(q.x, n) + pow(q.y, n), 1.0 / n); }
// Lays a colour over what is there: premultiplied.
void over(inout vec4 acc, vec3 c, float a) { acc = vec4(c * a, a) + acc * (1.0 - a); }

// At a place in screen heights from the middle of the bottom: how much dust lies there, and how much of it is smeared.
vec2 dustAt(vec2 q) {
  vec2 m = textureLod(tWipe, vec2(q.x / WIDE + 0.5, q.y), 0.0).rg;
  return vec2(min(1.0, uDust + uOld * m.r), uOld * m.g);
}

void main() {
  vec2 uv = vUv;                                  // from the bottom left
  vec2 p = vec2(uv.x - 0.5, uGlass.w - (1.0 - uv.y));
  float aspect = uRes.x / uRes.y, px = uRes.y / 720.0;
  vec2 q = vec2((uv.x - 0.5) * aspect, uv.y);     // even in x and y, in screen heights
  float n = noiseAt(q * vec2(0.62, 0.62) + 0.13).r;
  vec4 acc = vec4(0.0);

  // Breath: low on the glass, before the mouth. What lies behind it is blurred and pale.
  float dist = length(vec2((uv.x - 0.5) * 1.35, uv.y - 0.05));
  float fog = clamp((uFog * 1.05 - dist + (n - 0.5) * 0.34) * 3.2, 0.0, 1.0) * min(1.0, 0.35 + uFog);
  if (fog > 0.002) {
    vec2 o = exp2(uLod) * 0.7 / uRes;
    vec3 c = (textureLod(tScreen, uv + o, uLod).rgb + textureLod(tScreen, uv - o, uLod).rgb
      + textureLod(tScreen, uv + vec2(o.x, -o.y), uLod).rgb + textureLod(tScreen, uv + vec2(-o.x, o.y), uLod).rgb) * 0.25;
    over(acc, c + (1.0 - c) * mix(vec3(0.07, 0.09, 0.12), vec3(0.38, 0.41, 0.44), uDay), fog);
  }

  // Dust: grains, more of them low down and at the sides.
  if (uDust + uOld > 0.003) {
    vec2 lies = dustAt(q);
    float side = abs(uv.x - 0.5) * 2.0, low = pow(1.0 - uv.y, 1.7);
    for (int i = 0; i < 2; i++) {
      float cells = i == 0 ? 46.0 : 100.0;
      vec2 g = q * cells + float(i) * 31.0, id = floor(g);
      vec4 r = noiseAt((id + 0.5) / 256.0), r2 = noiseAt((id.yx + 87.5) / 256.0);
      vec2 at = 0.3 + 0.4 * vec2(r.a, r2.b);
      // A grain lies there whole or not at all.
      float here = step(1.0 - dustAt((id + at - float(i) * 31.0) / cells).r * (0.12 + 0.6 * low + 0.35 * side * side), r.b);
      float size = mix(0.07, 0.24, r2.a * r2.a);
      over(acc, uDustCol * mix(0.25, 1.0, uDay), here * smoothstep(size, size * 0.35, length(fract(g) - at)) * (0.25 + 0.45 * r2.b));
    }
    // And a film of it, seen against the light.
    // Fine dust against the light is far paler than the rock it came from.
    vec3 film = mix(uDustCol, vec3(1.0, 0.95, 0.87), 0.55) * mix(0.16, 1.0, uDay);
    over(acc, film, min(0.62, lies.r * (0.5 + 0.2 * (low + side * side * 0.5)) * (0.65 + n * 0.7)));
    // Smears from the glove, thicker and thinner along their way.
    over(acc, film, lies.g * (0.45 + 0.7 * noiseAt(q * 1.3).g));
  }

  // Frost: from the edge inwards, in clouds and needles.
  if (uFrost > 0.003) {
    vec2 half_ = min(uGlass.xy, vec2(0.497));
    float e = edge(p, half_, uGlass.z), fine = noiseAt(q * 2.7).r * 0.65 + noiseAt(q * 1.7).g * 0.35;
    // Feathers: thin ridges of the noise, as ice grows in branches.
    float feather = smoothstep(0.07, 0.0, abs(noiseAt(q * 1.6 + 0.37).r - 0.5)) + 0.7 * smoothstep(0.06, 0.0, abs(noiseAt(q * 4.3 + 0.11).r - 0.5));
    float ice = clamp((e - (1.0 - 0.09 * uFrost) + (n - 0.5) * 0.24) * 5.0, 0.0, 1.0);
    float thin = clamp((e - (1.0 - 0.2 * uFrost) + (n - 0.5) * 0.24) * 4.0, 0.0, 1.0);
    vec3 white = mix(vec3(0.42, 0.52, 0.64), vec3(0.88, 0.95, 1.0), uDay);
    over(acc, white, min(1.0, uFrost * 1.5) * clamp(ice * (0.15 + fine * 0.75) + thin * (0.1 + feather * fine * fine * 0.5), 0.0, 0.8));
  }

  // The sun on the glass: added, it hides nothing.
  if (uSunOn > 0.003) {
    vec2 s = vec2((uSun.x - 0.5) * aspect, uSun.y), c = vec2(0.0, 0.5);
    float d = distance(q, s);
    vec3 g = uSunCol * (0.42 * exp(-d * 3.6) + 0.5 * exp(-d * 22.0));
    g += vec3(0.47, 0.78, 1.0) * 0.16 * smoothstep(0.055, 0.0, distance(q, c + (s - c) * 0.5));
    g += vec3(1.0, 0.75, 0.47) * 0.13 * smoothstep(0.09, 0.0, distance(q, c - (s - c) * 0.35));
    g += vec3(0.55, 1.0, 0.78) * 0.1 * smoothstep(0.16, 0.0, distance(q, c - (s - c) * 0.8));
    acc.rgb += g * uSunOn * (1.0 + min(1.0, uDust + uOld * 0.5) * 0.8);
  }
  // A cold gleam at the top left, as on any glass.
  acc.rgb += vec3(0.7, 0.85, 1.0) * 0.05 * uDay * smoothstep(0.75, 0.0, uv.x * 0.8 + (1.0 - uv.y));

  // The helmet round it: px from the edge of the glass, out of it above 0.
  float e = edge(p, uGlass.xy, uGlass.z);
  float d = (e - 1.0) / max(length(vec2(dFdx(e), dFdy(e))), 1e-6) / px;
  if (e > 0.6) {
    over(acc, vec3(0.0), 0.72 * smoothstep(-46.0, 4.0, d) * smoothstep(-46.0, 4.0, d));
    float lit = mix(0.35, 1.0, uDay);
    vec3 shell = mix(vec3(0.09, 0.1, 0.115), mix(vec3(0.22, 0.21, 0.2), vec3(0.17, 0.185, 0.21), uv.y), lit);
    shell *= 0.92 + 0.16 * noiseAt(q * 3.0).g;
    vec3 rim = d < 10.5 ? vec3(0.035, 0.042, 0.05) : d < 13.5 ? vec3(0.43, 0.46, 0.49) * lit : d < 20.0 ? vec3(0.1, 0.115, 0.13) : d < 21.5 ? mix(shell, vec3(0.6), 0.3 * lit) : shell;
    over(acc, rim, smoothstep(-0.8, 0.8, d));
  }
  gl_FragColor = acc;
}`;

/** What the glass shows now; `sun` is where it stands on the screen, 0 to 1 from the bottom left. */
export interface GlassState { tier: number; fog: number; frost: number; dust: number; /** Dust from before the last wipe, lying as its map tells. */ old: number; day: number; sun: { x: number; y: number; on: number }; dustColour: number }

/**
 * Draws the inside of the helmet over the finished picture (helmet design): one pass over the screen, and a copy of the
 * picture for the blur behind the breath while there is any.
 */
export class HelmetView {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly noise = noiseTexture();
  /** What the glove left (see WipeMap), and which of its changes is on the card. */
  private readonly wiped = new THREE.DataTexture(null, MAP.w, MAP.h, THREE.RGFormat);
  private wipedRev = -1;
  private copy: THREE.FramebufferTexture | null = null;
  private readonly size = new THREE.Vector2();
  private readonly u = {
    tScreen: { value: null as THREE.Texture | null }, tNoise: { value: this.noise as THREE.Texture }, tWipe: { value: this.wiped as THREE.Texture }, uRes: { value: new THREE.Vector2(1, 1) }, uGlass: { value: new THREE.Vector4() },
    uFog: { value: 0 }, uFrost: { value: 0 }, uDust: { value: 0 }, uOld: { value: 0 }, uDay: { value: 1 }, uSunOn: { value: 0 }, uLod: { value: 3 },
    uSun: { value: new THREE.Vector2() }, uSunCol: { value: new THREE.Color(1, 0.93, 0.8) }, uDustCol: { value: new THREE.Color() },
  };
  private readonly mat = new THREE.ShaderMaterial({
    uniforms: this.u, defines: { WIDE: MAP.wide.toFixed(4) }, fragmentShader: FRAG, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    depthTest: false, depthWrite: false, transparent: true, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
  });

  constructor(private readonly map: WipeMap) {
    this.wiped.image.data = map.data as unknown as Uint8ClampedArray<ArrayBuffer>;
    this.wiped.minFilter = this.wiped.magFilter = THREE.LinearFilter;
    this.wiped.needsUpdate = true;
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    quad.frustumCulled = false;
    this.scene.add(quad);
  }

  /** Compiles the pass in the background, before it is first shown. */
  warm(r: THREE.WebGLRenderer): void {
    if (r.extensions.has('KHR_parallel_shader_compile')) r.compileAsync(this.scene, this.camera).catch(() => undefined);
  }

  draw(r: THREE.WebGLRenderer, s: GlassState): void {
    const u = this.u, g = T.helmet.glass[Math.max(0, Math.min(T.helmet.glass.length, s.tier) - 1)];
    r.getDrawingBufferSize(this.size);
    const { x: w, y: h } = this.size;
    if (w < 2 || h < 2) return;
    u.uRes.value.set(w, h);
    u.uGlass.value.set(g.a, g.b, g.n, g.y);
    // Below this there is none of it on the screen.
    u.uFog.value = s.fog > 0.02 ? s.fog : 0;
    u.uFrost.value = s.frost;
    u.uDust.value = s.dust;
    u.uOld.value = s.old;
    if (this.wipedRev !== this.map.rev) {
      this.wipedRev = this.map.rev;
      this.wiped.needsUpdate = true;
    }
    u.uDay.value = s.day;
    u.uSunOn.value = s.sun.on;
    u.uSun.value.set(s.sun.x, s.sun.y);
    // As it is written on the screen: this pass is not converted.
    u.uDustCol.value.setRGB(((s.dustColour >> 16) & 255) / 255, ((s.dustColour >> 8) & 255) / 255, (s.dustColour & 255) / 255, THREE.LinearSRGBColorSpace);
    if (!this.copy || this.copy.image.width !== w || this.copy.image.height !== h) {
      this.copy?.dispose();
      const t = (this.copy = new THREE.FramebufferTexture(w, h));
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      u.tScreen.value = t;
      u.uLod.value = Math.max(1, Math.log2(h / 110));
    }
    if (u.uFog.value > 0) {
      r.copyFramebufferToTexture(this.copy);
      // Three copies the full picture only: the smaller ones, which the blur reads, are made here.
      const gl = r.getContext(), tex = (r.properties.get(this.copy) as { __webglTexture?: WebGLTexture }).__webglTexture;
      if (tex) {
        r.state.bindTexture(gl.TEXTURE_2D, tex);
        gl.generateMipmap(gl.TEXTURE_2D);
        r.state.unbindTexture();
      }
    }
    const clear = r.autoClear;
    r.autoClear = false;
    r.render(this.scene, this.camera);
    r.autoClear = clear;
  }

  dispose(): void {
    this.copy?.dispose();
    this.copy = null;
  }
}
