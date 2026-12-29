import * as THREE from 'three';
import { BOLD, TIME } from './light';

/** What the instruments stand in. */
export interface Lit {
  /** Daylight round the ship, 0 to 1: her cabin is lit by it, and light must stand against it. */
  day: number;
  /** The way to the sun, in the cabin. */
  sun: THREE.Vector3;
  /** The glow round what shines; the low quality goes without. */
  glow: boolean;
}

const QUAD = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const BLUR = /* glsl */ `uniform sampler2D map;uniform vec2 by;varying vec2 u;void main(){vec3 c=texture2D(map,u).rgb*.227;
c+=(texture2D(map,u+by*1.385).rgb+texture2D(map,u-by*1.385).rgb)*.316;c+=(texture2D(map,u+by*3.231).rgb+texture2D(map,u-by*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}`;
const ADD = 'uniform sampler2D a,b;uniform float k;varying vec2 u;void main(){vec3 c=texture2D(a,u).rgb*.55+texture2D(b,u).rgb*.6;gl_FragColor=vec4(c*c*k+c*.22*k,0.);}';
/** The glow is worked out from a picture of the light alone, this many times smaller; then twice and four times smaller again. */
const SMALL = 3;

/**
 * Draws a dashboard over the finished picture (ship looks design): the cabin in its own light, the instruments on it, and
 * a glow round them alone. The picture itself is not touched, so nothing of the game is slower or darker for it.
 */
export class DashView {
  /** What is solid, and what is light. */
  readonly solid = new THREE.Scene();
  readonly light = new THREE.Scene();
  private readonly sky = new THREE.HemisphereLight(0xcfdcf0, 0x50483f, 1);
  private readonly sun = new THREE.DirectionalLight(0xfff0dc, 1);
  /** The instruments' own light on the cabin. */
  readonly own = new THREE.PointLight(0xffffff, 0.8, 6, 1.6);
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly flat = new THREE.Scene();
  private readonly eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly blur = new THREE.ShaderMaterial({ uniforms: { map: { value: null }, by: { value: new THREE.Vector2() } }, vertexShader: QUAD, fragmentShader: BLUR, depthTest: false, depthWrite: false, toneMapped: false });
  private readonly sum = new THREE.ShaderMaterial({
    uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } }, vertexShader: QUAD, fragmentShader: ADD, depthTest: false, depthWrite: false, toneMapped: false,
    transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
  });
  private maps: THREE.WebGLRenderTarget[] = [];
  private readonly size = new THREE.Vector2();
  private readonly was = new THREE.Color();

  constructor() {
    this.own.position.set(0, -0.2, -1.2);
    this.solid.add(this.sky, this.sun, this.sun.target, this.own);
    this.quad.frustumCulled = false;
    this.flat.add(this.quad);
  }

  /** What is drawn from now on; what was there is only taken out. */
  set(solid: readonly THREE.Object3D[], light: readonly THREE.Object3D[], color: string): void {
    this.solid.clear();
    this.light.clear();
    this.solid.add(this.sky, this.sun, this.sun.target, this.own, ...solid);
    this.light.add(...light);
    this.own.color.set(color);
  }

  /** Compiles every shader in the background, before it is first shown. */
  warm(r: THREE.WebGLRenderer, cam: THREE.Camera): void {
    if (!r.extensions.has('KHR_parallel_shader_compile')) return;
    this.as(r, true, () => void r.compileAsync(this.solid, cam).catch(() => undefined));
    this.as(r, false, () => void r.compileAsync(this.light, cam).catch(() => undefined));
  }

  /** The renderer as each half wants it, and then as it was: the light is written as the screen takes it. */
  private as(r: THREE.WebGLRenderer, solid: boolean, f: () => void): void {
    const tone = r.toneMapping, at = r.toneMappingExposure, space = r.outputColorSpace, clear = r.autoClear;
    r.autoClear = false;
    if (solid) {
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.1;
    } else {
      r.toneMapping = THREE.NoToneMapping;
      r.outputColorSpace = THREE.LinearSRGBColorSpace;
    }
    f();
    r.toneMapping = tone;
    r.toneMappingExposure = at;
    r.outputColorSpace = space;
    r.autoClear = clear;
  }

  draw(r: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, s: Readonly<Lit>, dt: number): void {
    TIME.value = (TIME.value + dt) % 3600;
    const day = Math.max(0, Math.min(1, s.day));
    BOLD.value = 0.12 + 0.78 * day;
    this.sky.intensity = 0.35 + 2.2 * day;
    this.sun.intensity = 1.5 * day;
    this.sun.position.copy(s.sun).multiplyScalar(10);
    r.clearDepth();
    this.as(r, true, () => r.render(this.solid, cam));
    this.as(r, false, () => {
      r.render(this.light, cam);
      if (s.glow) this.glow(r, cam, 0.9 - 0.45 * day);
    });
  }

  private glow(r: THREE.WebGLRenderer, cam: THREE.Camera, k: number): void {
    r.getDrawingBufferSize(this.size);
    const w = Math.ceil(this.size.x / SMALL), h = Math.ceil(this.size.y / SMALL);
    if (w < 8 || h < 8) return;
    let m = this.maps;
    if (!m.length || m[0].width !== w || m[0].height !== h) {
      for (const t of m) t.dispose();
      const at = (n: number, samples: number) => new THREE.WebGLRenderTarget(Math.ceil(w / n), Math.ceil(h / n), { samples, depthBuffer: n === 1, generateMipmaps: false });
      m = this.maps = [at(1, 4), at(2, 0), at(2, 0), at(4, 0), at(4, 0)];
    }
    const target = r.getRenderTarget(), a = r.getClearAlpha();
    r.getClearColor(this.was);
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(m[0]);
    r.clear();
    r.render(this.light, cam);
    const u = this.blur.uniforms;
    this.quad.material = this.blur;
    for (const [from, to, x, y] of [[0, 1, 1, 0], [1, 2, 0, 1], [2, 3, 1, 0], [3, 4, 0, 1]] as const) {
      u.map.value = m[from].texture;
      u.by.value.set(x / m[to].width, y / m[to].height);
      r.setRenderTarget(m[to]);
      r.render(this.flat, this.eye);
    }
    r.setRenderTarget(target);
    r.setClearColor(this.was, a);
    this.quad.material = this.sum;
    this.sum.uniforms.a.value = m[2].texture;
    this.sum.uniforms.b.value = m[4].texture;
    this.sum.uniforms.k.value = k;
    r.render(this.flat, this.eye);
  }

  dispose(): void {
    for (const t of this.maps) t.dispose();
    this.maps = [];
    this.blur.dispose();
    this.sum.dispose();
    this.quad.geometry.dispose();
  }
}

/** Frees what a dashboard was drawn with. */
export function dropDeck(...parts: THREE.Object3D[]): void {
  for (const p of parts) p.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    for (const m of (Array.isArray(o.material) ? o.material : [o.material]) as (THREE.Material & { uniforms?: Record<string, THREE.IUniform> })[]) {
      const map: unknown = m.uniforms?.map?.value;
      if (map instanceof THREE.Texture) map.dispose();
      m.dispose();
    }
  });
}
