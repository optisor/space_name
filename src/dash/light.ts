import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** What the instruments are made of (ship looks design): light standing in the air, and glass with something living in it. */

export type P3 = readonly [number, number, number];
export const TAU = Math.PI * 2;
export const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
export const clamp = (v: number, a: number, b: number): number => (v > a ? (v < b ? v : b) : a);
const C = (c: THREE.ColorRepresentation): THREE.Color => new THREE.Color(c);

/** s the instruments have run, and how much light hides of what is behind it: nothing by night, most of it by day, or it could not be seen. */
export const TIME = { value: 0 };
export const BOLD = { value: 0 };

export const NOISE = /* glsl */ `
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return n3(p)*.55+n3(p*2.1)*.28+n3(p*4.3)*.17;}
`;
/** Only where the piece is, as `u`; and with its normal `n`, the way to the eye `v`, its place in the cabin `p` and on itself `l`. */
export const AT_UV = 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);';
export const AT_NV = 'varying vec3 n,v,p,l;void main(){vec4 q=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-q.xyz);p=(modelMatrix*vec4(position,1.)).xyz;l=position;gl_Position=projectionMatrix*q;';

/**
 * A shader's end: the light as the screen takes it, never what is no number (one such point would spread to a black
 * picture through the glow). Both parts leave out the last `}`.
 */
const END = /* glsl */ `
  vec3 out3 = gl_FragColor.rgb;
  if (any(isnan(out3)) || any(isinf(out3))) out3 = vec3(0.);
  out3 = pow(1. - exp(-1.35 * max(out3, 0.)), vec3(1. / 2.2));
  gl_FragColor = vec4(out3, clamp(max(out3.r, max(out3.g, out3.b)) * bold, 0., 1.));
}`;
const LOG = { v0: '#include <common>\n#include <logdepthbuf_pars_vertex>\n', v1: '\n#include <logdepthbuf_vertex>\n}', f0: '#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform float time, bold;\n' };

export type Uniforms = Record<string, THREE.IUniform>;
const made = (u: Uniforms, vert: string, frag: string, more: THREE.ShaderMaterialParameters, end = END): THREE.ShaderMaterialParameters => ({
  uniforms: { time: TIME, bold: BOLD, ...u }, vertexShader: LOG.v0 + vert + LOG.v1, fragmentShader: LOG.f0 + frag.replace('void main(){', 'void main(){\n#include <logdepthbuf_fragment>\n') + end,
  transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, ...more,
});
/** Light by its own shader: `vert` and `frag` end before their last `}`. */
export const lightMat = (u: Uniforms, vert: string, frag: string, more: THREE.ShaderMaterialParameters = {}): THREE.ShaderMaterial => new THREE.ShaderMaterial(made(u, vert, frag, more));

const HOLO = 'uniform vec3 c;uniform float k,f;varying vec3 n,v,p,l;void main(){float e=pow(max(0.,1.-abs(dot(normalize(n),normalize(v)))),2.2);float s=.82+.18*sin(p.y*260.-time*5.);gl_FragColor=vec4(c*(e*.9+f)*s*k,1.);';
/** A thing of light: bright at its edges, faint lines through it. */
export const holo = (color: THREE.ColorRepresentation, k = 1, fill = 0.07): THREE.ShaderMaterial => lightMat({ c: { value: C(color) }, k: { value: k }, f: { value: fill } }, AT_NV, HOLO);

/** Plain light of one colour. */
export class Flat extends THREE.ShaderMaterial {
  readonly color: THREE.Color;
  constructor(color: THREE.ColorRepresentation, k = 1, more: THREE.ShaderMaterialParameters = {}) {
    const c = C(color);
    super(made({ c: { value: c }, k: { value: k } }, AT_UV, 'uniform vec3 c;uniform float k;varying vec2 u;void main(){gl_FragColor=vec4(c*k,1.);', more));
    this.color = c;
  }
  /** How bright it is. */
  set lit(k: number) {
    this.uniforms.k.value = k;
  }
}
export const flat = (color: THREE.ColorRepresentation, k = 1): Flat => new Flat(color, k);

/** Writing as its canvas has it, with a dark breath round it that keeps it readable against bright ground. */
export const writing = (map: THREE.Texture | null): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial(made({ map: { value: map }, k: { value: 1 } }, AT_UV, 'uniform sampler2D map;uniform float k;varying vec2 u;void main(){vec4 q=texture2D(map,u);q.a=mix(q.a,min(1.,q.a*2.6),bold);gl_FragColor=q*k;', { depthTest: false }, '\n}'));

/** A canvas and its picture; null where there is no page (tests). */
export function canvasOf(w: number, h: number): { g: CanvasRenderingContext2D; map: THREE.CanvasTexture } | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return null;
  const map = new THREE.CanvasTexture(c);
  map.premultiplyAlpha = true;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  return { g, map };
}

/** A model as one piece without its paint, for a likeness of light. What it was made of is freed. */
export function likeness(o: THREE.Object3D): THREE.BufferGeometry {
  o.updateMatrixWorld(true);
  const bits: THREE.BufferGeometry[] = [];
  o.traverse((m) => {
    if (!(m instanceof THREE.Mesh) || m instanceof THREE.InstancedMesh || !m.visible) return;
    const from = m.geometry as THREE.BufferGeometry, g = new THREE.BufferGeometry();
    g.setAttribute('position', from.getAttribute('position').clone());
    if (from.getAttribute('normal')) g.setAttribute('normal', from.getAttribute('normal').clone());
    if (from.index) g.setIndex(from.index.clone());
    const flatOne = g.index ? g.toNonIndexed() : g;
    if (!flatOne.getAttribute('normal')) flatOne.computeVertexNormals();
    flatOne.applyMatrix4(m.matrixWorld);
    bits.push(flatOne);
  });
  const all = mergeGeometries(bits)!;
  o.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return;
    m.geometry.dispose();
    for (const q of Array.isArray(m.material) ? m.material : [m.material]) q.dispose();
  });
  for (const b of bits) b.dispose();
  return all;
}
