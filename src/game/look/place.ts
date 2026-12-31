import * as THREE from 'three';
import { RING, ROOMS } from '../../data/station';
import { HALL } from '../bayPlan';
import { FAR, inRoom, NEAR, ringFrame } from '../stationPlan';
import { STRETCH } from '../streetPlan';
import { LAMPS, type Lamp, type Made } from './rooms';
import type { Mat, Part } from './pieces';
import { metalOf, PICTURE, SURFS, type Surf } from './surfaces';

/**
 * The places of the station as they are drawn (station graphics design). Each is lit by its own lamps and mirrors itself:
 * no light goes through a wall, and a room seen through its door is lit as if one stood in it. All of them share their
 * shaders; only the numbers they are given differ.
 */
const CUBE = 128, SHADE = 512;

type Uniforms = Record<string, THREE.IUniform>;
/** The surfaces' pictures; plain ones until they are drawn. */
const plain = (() => {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 200, 208]), 1, 1);
  t.needsUpdate = true;
  return t;
})();
const PICTURES = Object.fromEntries(SURFS.map((s) => [s, { value: plain }])) as unknown as Record<Surf, THREE.IUniform<THREE.Texture>>, PLAIN = { value: plain };
export function hangSurface(s: Surf, picture: Uint8Array<ArrayBuffer>): void {
  const t = new THREE.DataTexture(picture, PICTURE, PICTURE);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  PICTURES[s].value = t;
}

/** What the floor you stand on mirrors: the picture from as far below it. */
export const MIRROR = { ref: { value: null as THREE.Texture | null }, size: { value: new THREE.Vector2(1, 1) } };

/** For a place without shadows: a shader takes no other sort of picture there. */
const NONE = (() => {
  const t = new THREE.DepthTexture(1, 1, THREE.UnsignedShortType);
  t.compareFunction = THREE.LessEqualCompare;
  t.needsUpdate = true;
  return t;
})();

const PARS = `
varying vec3 vAt; varying vec2 vU;
uniform sampler2D pic; uniform vec4 frame; uniform vec3 boxA, boxB, probe; uniform float street, envA, refOn;
uniform vec4 lampAt[${LAMPS}], lampTo[${LAMPS}]; uniform vec3 lampC[${LAMPS}]; uniform int lampN, shadeN;
uniform mat4 shadeM[2]; uniform sampler2DShadow shade0, shade1; uniform sampler2D ref; uniform vec2 refSize;
vec3 spin(vec3 v, float a){ float c=cos(a), s=sin(a); return vec3(v.x*c-v.y*s, v.x*s+v.y*c, v.z); }
float roundAt(){ return atan(vAt.x, ${RING.r}.-vAt.y); }
vec3 flatAt(){ if(street>.5) return vec3(0., ${RING.r}.-length(vec2(vAt.x, ${RING.r}.-vAt.y)), vAt.z); vec2 d=vAt.xy-frame.xy; return vec3(d.x*frame.z+d.y*frame.w, d.y*frame.z-d.x*frame.w, vAt.z); }
vec3 flatWay(vec3 v){ return spin(v, street>.5 ? -roundAt() : -envA); }
/** A way to look, as the place's picture of itself has it: from its middle, not from where the thing is. */
vec3 seen(vec3 r, bool near){ vec3 q=flatWay(r); if(near&&street<.5){ vec3 p=clamp(flatAt(), boxA+.02, boxB-.02), t=max((boxB-p)/q, (boxA-p)/q); q=p+q*min(min(t.x,t.y),t.z)-probe; } return spin(q, envA); }
/** Less light comes from all sides into a corner. */
float nook(vec3 n){ vec3 p=flatAt(), m=abs(flatWay(n)), a=1.-.42*exp(-max(p-boxA,0.)/.42)*(1.-m), b=1.-.42*exp(-max(boxB-p,0.)/.42)*(1.-m); return a.x*a.y*a.z*b.x*b.y*b.z; }
float shaded(sampler2DShadow s, mat4 m, vec3 n){ vec4 c=m*vec4(vAt+n*.03,1.); vec3 q=c.xyz/c.w; if(any(greaterThan(abs(q.xy-.5),vec2(.495)))) return 1.; float v=0.; for(int i=0;i<9;i++) v+=textureLod(s, vec3(q.xy+vec2(float(i%3)-1.,float(i/3)-1.)*${(1.5 / SHADE).toFixed(6)}, q.z-.0006), 0.); return v/9.; }
`;
const LIGHTS = `
{ vec3 wn=inverseTransformDirection(normal, viewMatrix);
for(int i=0;i<${LAMPS};i++){ if(i>=lampN) break; vec3 l=lampAt[i].xyz-vAt; float d2=dot(l,l), r=lampAt[i].w; if(d2>=r*r) continue; l*=inversesqrt(d2); if(dot(l,wn)<=0.) continue;
 float e=1.-(d2*d2)/(r*r*r*r), k=e*e/(d2+.05), w=lampTo[i].w; if(w>-1.) k*=smoothstep(w, mix(w,1.,.55), -dot(l,lampTo[i].xyz)); if(k<=0.) continue;
 if(i<shadeN) k*=i==0?shaded(shade0,shadeM[0],wn):shaded(shade1,shadeM[1],wn);
 directLight.direction=normalize(mat3(viewMatrix)*l); directLight.color=lampC[i]*k; directLight.visible=true;
 RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); } }
`;
const LEAN = `
{ vec3 e=-vViewPosition, q0=dFdx(e), q1=dFdy(e), a=cross(q1,normal), b=cross(normal,q0); vec2 s=dFdx(vU), t=dFdy(vU); vec3 T=a*s.x+b*t.x, B=a*s.y+b*t.y; float d=max(dot(T,T),dot(B,B)), k=d==0.?0.:inversesqrt(d); vec2 n=picture.xy*2.-1.004; normal=normalize(T*(n.x*k*faceDirection)+B*(n.y*k*faceDirection)+normal*sqrt(max(.05,1.-dot(n,n)))); }
`;
const chunk = (sun: boolean): string => (sun ? THREE.ShaderChunk.lights_fragment_begin : THREE.ShaderChunk.lights_fragment_begin.replace(/NUM_\w+_LIGHTS > 0/g, '0 > 1'));

/** three's own material, told where it is, what it is made of and which lamps shine on it. `sun`: the bay's, for the ships' shadows. */
function patched(m: THREE.MeshStandardMaterial, u: Uniforms, sun: boolean, floor: boolean): THREE.MeshStandardMaterial {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec2 vU;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt=(modelMatrix*vec4(transformed,1.)).xyz; vU=uv;');
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <map_fragment>', 'vec4 picture=texture2D(pic, vU); diffuseColor.rgb*=picture.a*picture.a*1.5;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb*=vColor.rgb*vColor.rgb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*picture.b;')
      .replace('#include <normal_fragment_maps>', LEAN)
      .replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('envMapRotation * worldNormal', 'seen(worldNormal, false)').replace('envMapRotation * reflectVec', 'seen(reflectVec, true)'))
      .replace('#include <lights_fragment_begin>', chunk(sun) + LIGHTS)
      .replace('#include <aomap_fragment>', 'float nk=nook(inverseTransformDirection(normal, viewMatrix)); reflectedLight.indirectDiffuse*=nk; reflectedLight.indirectSpecular*=mix(1.,nk,.6);');
    if (floor) f = f.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
if(refOn>.5){ vec2 q=gl_FragCoord.xy/refSize; q.x=1.-q.x; vec3 wn=flatWay(inverseTransformDirection(normal,viewMatrix)); q+=wn.xz*vec2(-.1,.1); float e=material.roughness*6.2; vec3 c=textureLod(ref,q,e).rgb*.4; for(int i=0;i<4;i++){ vec2 o=vec2(float(i%2)-.5,float(i/2)-.5)*exp2(e)/refSize*2.6; c+=textureLod(ref,q+o,e).rgb*.15; } radiance=mix(radiance,c,.92); }`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `place ${sun} ${floor}`;
  return m;
}

/** What shines is the same everywhere; at night the lamps are low and the neon is on. */
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true }), NEON = new THREE.MeshBasicMaterial({ vertexColors: true });
export function shine(night: number): void {
  GLOW.color.setScalar(1 - 0.62 * night);
  NEON.color.setScalar(0.035 + 0.965 * night);
}

export const geometryOf = (p: Part): THREE.BufferGeometry => new THREE.BufferGeometry()
  .setAttribute('position', new THREE.BufferAttribute(p.pos, 3)).setAttribute('normal', new THREE.BufferAttribute(p.nor, 4, true)).setAttribute('uv', new THREE.BufferAttribute(p.uv, 2))
  .setAttribute('color', new THREE.BufferAttribute(p.col, 4, p.col instanceof Uint8Array)).setIndex(new THREE.BufferAttribute(p.idx, 1));

/** A place's box, flat, and where the ring has it. */
function boxOf(id: string): { s: number; street: boolean; lo: [number, number, number]; hi: [number, number, number] } {
  if (id === 'bay') return { s: 0, street: false, lo: [-HALL.x, 0, HALL.z0], hi: [HALL.x, HALL.height, HALL.z1] };
  const r = ROOMS.find((k) => k.id === id);
  if (!r) return { s: (Number(id.slice(6)) + 0.5) * STRETCH, street: true, lo: [-1e4, 0, NEAR], hi: [1e4, RING.high, FAR] };
  const a = inRoom(r, 0, 0).z, b = inRoom(r, 0, r.d).z;
  return { s: r.s, street: false, lo: [-r.w / 2, 0, Math.min(a, b)], hi: [r.w / 2, r.h, Math.max(a, b)] };
}

export class Place {
  readonly group = new THREE.Group();
  /** What comes and goes on its own: doors, a tree. */
  readonly subs = new Map<string, THREE.Group>();
  /** Which way is up here, and the point its picture of itself is taken from. */
  readonly up = new THREE.Vector3();
  readonly probe = new THREE.Vector3();
  readonly angle: number;
  readonly street: boolean;
  readonly level: THREE.Vector3;
  /** How bright it was when its picture was last taken, and how many times the light has gone round. */
  lit = -9;
  bounces = 0;
  env: THREE.WebGLRenderTarget | null = null;
  private readonly u: Uniforms;
  private readonly mats = new Map<string, THREE.MeshStandardMaterial>();
  private readonly day: THREE.Color[];
  private readonly neon: THREE.Color[];
  private readonly shades: THREE.WebGLRenderTarget[] = [];

  constructor(readonly id: string, made: Made, dark: THREE.Texture) {
    const B = boxOf(id), L = made.lamps.slice(0, LAMPS), up = (s: number): [number, number] => [-Math.sin(s / RING.r), Math.cos(s / RING.r)], f = ringFrame(B.s, 0, 0), v4 = () => Array.from({ length: LAMPS }, () => new THREE.Vector4());
    this.angle = f.a;
    this.street = B.street;
    this.level = new THREE.Vector3(f.x, f.y, 0);
    this.up.set(...up(B.s), 0);
    this.day = L.map((l) => new THREE.Color(l.day).multiplyScalar(l.p));
    this.neon = L.map((l) => new THREE.Color(l.neon).multiplyScalar(l.np));
    const probe = new THREE.Vector3(0, Math.min(2.4, B.hi[1] * 0.5), B.street ? (NEAR + FAR) / 2 : (B.lo[2] + B.hi[2]) / 2);
    this.probe.copy(this.level).addScaledVector(this.up, probe.y).setZ(probe.z);
    this.u = {
      frame: { value: new THREE.Vector4(f.x, f.y, Math.cos(f.a), Math.sin(f.a)) }, boxA: { value: new THREE.Vector3(...B.lo) }, boxB: { value: new THREE.Vector3(...B.hi) }, probe: { value: probe }, street: { value: B.street ? 1 : 0 }, envA: { value: f.a }, refOn: { value: 0 }, ref: { value: null }, refSize: MIRROR.size,
      lampAt: { value: v4() }, lampTo: { value: v4() }, lampC: { value: Array.from({ length: LAMPS }, () => new THREE.Color(0)) }, lampN: { value: L.length }, shadeN: { value: 0 }, shadeM: { value: [new THREE.Matrix4(), new THREE.Matrix4()] }, shade0: { value: NONE }, shade1: { value: NONE },
    };
    L.forEach((l, i) => {
      this.moveLamp(i, l);
      const [x, y] = up(B.street ? l.x : B.s);
      this.u.lampTo.value[i].set(-x, -y, 0, l.cone === undefined ? -2 : Math.cos(l.cone));
    });
    this.dark = dark;
    this.group.matrixAutoUpdate = false;
    for (const p of made.parts) this.add(p, this.sub(p.sub));
    this.light(0);
  }
  private dark: THREE.Texture;

  private sub(name: string): THREE.Group {
    if (!name) return this.group;
    let g = this.subs.get(name);
    if (!g) {
      this.subs.set(name, (g = new THREE.Group()));
      this.group.add(g);
    }
    return g;
  }
  add(p: Part, to: THREE.Object3D): THREE.Mesh {
    const m = new THREE.Mesh(geometryOf(p), this.mat(p.mat, p.floor)), shines = p.mat === 'glow' || p.mat === 'neon';
    m.receiveShadow = this.id === 'bay' && !shines;
    m.userData.floor = p.floor;
    if (p.mat === 'glass') m.renderOrder = 3;
    if (to === this.group) m.matrixAutoUpdate = false;
    to.add(m);
    return m;
  }
  mat(s: Mat, floor = false): THREE.Material {
    if (s === 'glow') return GLOW;
    if (s === 'neon') return NEON;
    const key = `${s}${floor}`;
    let m = this.mats.get(key);
    if (!m) {
      const glass = s === 'glass', o: THREE.MeshStandardMaterialParameters = glass ? { transparent: true, opacity: 0.24, roughness: 0.06, metalness: 0, side: THREE.DoubleSide, depthWrite: false } : { roughness: floor ? 0.82 : 1, metalness: metalOf(s) * (floor ? 0.6 : 1), side: s === 'leaf' ? THREE.DoubleSide : THREE.FrontSide };
      m = patched(new THREE.MeshStandardMaterial({ vertexColors: true, envMap: this.env?.texture ?? this.dark, ...o }), { ...this.u, pic: glass ? PLAIN : PICTURES[s] }, this.id === 'bay', floor);
      this.mats.set(key, m);
    }
    return m;
  }
  /** Its picture of itself is the light from all sides. */
  setEnv(t: THREE.Texture, from: Place = this): void {
    this.u.envA.value = from.angle;
    for (const m of this.mats.values()) m.envMap = t;
    this.dark = t;
  }
  set mirrors(on: boolean) {
    this.u.refOn.value = on ? 1 : 0;
    // Only while it is read: the picture is drawn into in the same frame.
    this.u.ref.value = on ? MIRROR.ref.value : null;
  }
  /** A lamp that moves, placed flat. */
  moveLamp(i: number, l: Pick<Lamp, 'x' | 'y' | 'z'> & { range?: number }): void {
    const s = this.street ? l.x : boxOf(this.id).s, f = ringFrame(s, this.street ? 0 : l.x - s, 0), at = this.u.lampAt.value[i] as THREE.Vector4;
    at.set(f.x - Math.sin(f.a) * l.y, f.y + Math.cos(f.a) * l.y, l.z, l.range ?? at.w);
  }
  /** The lamps for a night of 0 to 1. */
  light(night: number): void {
    (this.u.lampC.value as THREE.Color[]).forEach((c, i) => {
      const a = this.day[i], b = this.neon[i];
      if (a) c.setRGB(a.r * (1 - night) + b.r * night, a.g * (1 - night) + b.g * night, a.b * (1 - night) + b.b * night);
    });
  }

  /** The colour of its light now, its strongest part 1. */
  tone(to: THREE.Color): THREE.Color {
    to.setRGB(0, 0, 0);
    for (const c of this.u.lampC.value as THREE.Color[]) to.add(c);
    return to.multiplyScalar(1 / Math.max(1e-3, to.r, to.g, to.b));
  }

  /** The shadows under its two middle lamps, drawn once. */
  shade(r: THREE.WebGLRenderer, made: Made): void {
    const lamps = made.lamps.filter((l) => l.shadow).slice(0, 2), scene = new THREE.Scene();
    if (!lamps.length || this.shades.length) return;
    for (const m of this.group.children) if (m instanceof THREE.Mesh && m.material !== GLOW && m.material !== NEON && !(m.material as THREE.Material).transparent) {
      const c = new THREE.Mesh(m.geometry, DEPTH);
      c.matrixAutoUpdate = false;
      scene.add(c);
    }
    lamps.forEach((_, i) => {
      const at = this.u.lampAt.value[i] as THREE.Vector4, cam = new THREE.PerspectiveCamera(136, 1, 0.12, 14), depth = new THREE.DepthTexture(SHADE, SHADE, THREE.UnsignedShortType);
      depth.compareFunction = THREE.LessEqualCompare;
      depth.magFilter = depth.minFilter = THREE.LinearFilter;
      const rt = new THREE.WebGLRenderTarget(SHADE, SHADE, { format: THREE.RedFormat, depthTexture: depth });
      cam.up.set(0, 0, 1);
      cam.position.set(at.x, at.y, at.z);
      cam.lookAt(at.x - this.up.x, at.y - this.up.y, at.z);
      cam.updateMatrixWorld();
      r.setRenderTarget(rt);
      r.clear();
      r.render(scene, cam);
      (this.u.shadeM.value[i] as THREE.Matrix4).makeTranslation(0.5, 0.5, 0.5).scale(HALF).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      this.u[`shade${i}`].value = depth;
      this.shades.push(rt);
    });
    r.setRenderTarget(null);
    this.u.shadeN.value = lamps.length;
  }
}
const HALF = new THREE.Vector3(0.5, 0.5, 0.5), DEPTH = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 });

/** Takes the places' pictures of themselves. */
export class Portraits {
  private readonly pm: THREE.PMREMGenerator;
  private readonly rt = new THREE.WebGLCubeRenderTarget(CUBE, { type: THREE.HalfFloatType, generateMipmaps: false });
  private readonly cam = new THREE.CubeCamera(0.05, 400, this.rt);
  /** No light at all, as a picture of the same size: until the first is taken. */
  readonly dark: THREE.Texture;
  constructor(private readonly r: THREE.WebGLRenderer) {
    this.pm = new THREE.PMREMGenerator(r);
    r.setRenderTarget(this.rt);
    r.setClearColor(0, 1);
    for (let i = 0; i < 6; i++) {
      r.setRenderTarget(this.rt, i);
      r.clear();
    }
    r.setRenderTarget(null);
    this.dark = this.pm.fromCubemap(this.rt.texture).texture;
  }
  /** `scene` with only the place in it. */
  take(p: Place, scene: THREE.Scene, keep: { env: THREE.WebGLRenderTarget | null } = p): THREE.Texture {
    this.cam.position.copy(p.probe);
    // Its six sides show the same moment.
    scene.updateMatrixWorld();
    scene.matrixWorldAutoUpdate = false;
    this.cam.update(this.r, scene);
    scene.matrixWorldAutoUpdate = true;
    // It reads its old picture while the new one is made: two take turns.
    const next = this.pm.fromCubemap(this.rt.texture, this.spare.pop() ?? null);
    if (keep.env) this.spare.push(keep.env);
    keep.env = next;
    return next.texture;
  }
  private readonly spare: THREE.WebGLRenderTarget[] = [];
}
