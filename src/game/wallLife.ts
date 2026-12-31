import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 as rng } from '../core/random';
import { RING } from '../data/station';
import type { WallWorld } from '../data/walls';
import { inLight } from './wallShaders';

/**
 * What grows out of the station's walls and what flies along its street (station walls design), as shapes in code: a
 * colour and how much it glows by night on every point.
 */
type Paint = (p: THREE.Vector3) => [THREE.Color, number];
export const col = (h: number) => new THREE.Color().setHex(h, THREE.LinearSRGBColorSpace);
function painted(g0: THREE.BufferGeometry, paint: Paint): THREE.BufferGeometry {
  const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, c = new Float32Array(p.count * 4), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const [k, glow] = paint(v.fromBufferAttribute(p, i)); c.set([k.r, k.g, k.b, glow], i * 4); }
  for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
  g.setAttribute('aC', new THREE.BufferAttribute(c, 4)); return g;
}
const one = (h: number, glow = 0): Paint => { const c = col(h); return () => [c, glow]; };
const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));

function branching(seed: number, depth: number, len: number, thick: number, spread: number, a: number, b: number): THREE.BufferGeometry {
  const r = rng(seed), out: THREE.BufferGeometry[] = [], up = new THREE.Vector3(0, 1, 0), ca = col(a), cb = col(b);
  const grow = (from: THREE.Vector3, dir: THREE.Vector3, l: number, w: number, k: number) => {
    const to = from.clone().addScaledVector(dir, l), g = new THREE.CylinderGeometry(w * 0.72, w, l, 6, 1).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir)).translate(from.x, from.y, from.z), q = 1 - k / depth, c = ca.clone().lerp(cb, q);
    out.push(painted(g, () => [c, q * q]));
    if (k === 0) { out.push(painted(new THREE.IcosahedronGeometry(w * 1.05, 1).translate(to.x, to.y, to.z), () => [cb, 1])); return; }
    const n = k === depth ? 4 : 2 + Math.floor(r() * 1.6);
    for (let i = 0; i < n; i++) { const d = dir.clone().add(new THREE.Vector3(r() - 0.5, r() * 0.5, r() - 0.35).multiplyScalar(spread)).normalize(); grow(to, d, l * (0.72 + r() * 0.2), w * 0.74, k - 1); }
  };
  grow(new THREE.Vector3(), new THREE.Vector3(0, 0.75, 0.65).normalize(), len, thick, depth);
  return mergeGeometries(out)!;
}
function tubes(seed: number, a: number, b: number): THREE.BufferGeometry {
  const r = rng(seed), out: THREE.BufferGeometry[] = [], ca = col(a), cb = col(b);
  for (let i = 0; i < 9; i++) { const h = 0.2 + r() * 0.5, w = 0.045 + r() * 0.035, g = new THREE.LatheGeometry([[w * 0.8, 0], [w, h * 0.8], [w * 1.25, h], [w * 0.9, h + 0.01], [w * 0.7, h * 0.6]].map(([x, y]) => new THREE.Vector2(x, y)), 9); out.push(painted(put(g, (r() - 0.5) * 0.45, 0, 0.05 + r() * 0.18, 0.35 + r() * 0.4, 0, (r() - 0.5) * 0.7), (p) => { const k = Math.min(1, Math.max(0, p.y / 0.6)); return [ca.clone().lerp(cb, k), k * k * 1.2]; })); }
  return mergeGeometries(out)!;
}
function hanging(seed: number, len: number, a: number, b: number, leaf: number, bloom: number): THREE.BufferGeometry {
  const r = rng(seed), out: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 6; s++) {
    const l = len * (0.45 + r() * 0.6), x = (r() - 0.5) * 1.1, z = 0.06 + r() * 0.3, pts = Array.from({ length: 6 }, (_, i) => new THREE.Vector3(x + Math.sin(i * 1.1 + s) * 0.05, -(i * l) / 5, z + Math.cos(i + s) * 0.03));
    out.push(painted(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.008, 4), one(a)));
    for (let y = 0.05; y < l; y += 0.055) { const w = leaf * (0.7 + r() * 0.6), g = new THREE.CircleGeometry(w, 5).scale(0.55, 1, 1).translate(0, -w, 0), c = col(a).lerp(col(b), r()); out.push(painted(put(g, x + Math.sin((y / l) * 5.5 + s) * 0.05, -y, z, 0.4 - r() * 0.8, r() * 6, (r() - 0.5) * 1.8), () => [c, 0.05])); }
    if (bloom) for (let i = 0; i < 2; i++) out.push(painted(new THREE.IcosahedronGeometry(0.035 + r() * 0.02, 1).translate(x, -l * (0.6 + 0.4 * i) - 0.02, z + 0.02), one(bloom, 1.3)));
  }
  return mergeGeometries(out)!;
}
function shelfCaps(seed: number, a: number, b: number): THREE.BufferGeometry {
  const r = rng(seed), out: THREE.BufferGeometry[] = [], ca = col(a), cb = col(b);
  for (let i = 0; i < 7; i++) { const w = 0.09 + r() * 0.15, x = (r() - 0.5) * 0.6, y = i * 0.13 + r() * 0.05; out.push(painted(new THREE.SphereGeometry(w, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.42, 1).translate(x, y, 0.02), (p) => { const k = Math.min(1, Math.hypot(p.x - x, p.z) / w); return [ca.clone().lerp(cb, k), 0.35 + k]; })); out.push(painted(new THREE.CircleGeometry(w, 14).rotateX(Math.PI / 2).translate(x, y, 0.02), one(0xffe9c0, 1.2))); }
  return mergeGeometries(out)!;
}
function puffs(seed: number): THREE.BufferGeometry {
  const r = rng(seed), out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 13; i++) { const w = 0.14 + r() * 0.2; out.push(painted(new THREE.IcosahedronGeometry(w, 2).translate((r() - 0.5) * 1.6, (r() - 0.5) * 0.24, 0.05 + r() * 0.2), (p) => { const k = Math.min(1, Math.max(0, p.y * 1.6 + 0.5)); return [col(0xc9b8dd).lerp(col(0xffffff), k), 0.1 * (1 - k)]; })); }
  return mergeGeometries(out)!;
}
function mobile(seed: number): THREE.BufferGeometry {
  const r = rng(seed), out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.3, l = 0.3 + r() * 0.75, z = 0.25 + r() * 0.2, w = 0.07 + r() * 0.035; out.push(painted(new THREE.CylinderGeometry(0.004, 0.004, l, 3).translate(x, -l / 2, z), one(0xc8a040))); out.push(painted(new THREE.SphereGeometry(w, 12, 9).scale(1, 1.25, 1).translate(x, -l - w, z), (p) => [col([0xff8a4a, 0xffc060, 0xf06a7a, 0x8fd0ff][i]), 1.25])); out.push(painted(new THREE.CylinderGeometry(w * 0.5, w * 0.5, 0.02, 8).translate(x, -l + 0.02, z), one(0xc8a040))); }
  return mergeGeometries(out)!;
}
const wing = (pts: [number, number][], y = 0) => { const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z))); return new THREE.ShapeGeometry(s, 4).rotateX(Math.PI / 2).translate(0, y, 0); };
const both = (pts: [number, number][]) => mergeGeometries([wing(pts), wing(pts.map(([x, z]) => [x, -z] as [number, number]).reverse())])!;
const FISH = (a: number, b: number) => mergeGeometries([painted(new THREE.SphereGeometry(0.5, 14, 9).scale(1, 0.46, 0.2), (p) => [Math.abs(p.x - 0.12) < 0.06 ? col(0xffffff) : col(a).lerp(col(b), Math.max(0, 0.5 - p.y * 2)), 0.25]), painted(new THREE.ShapeGeometry(new THREE.Shape([[-0.42, 0], [-0.82, 0.3], [-0.72, 0], [-0.82, -0.3]].map(([x, y]) => new THREE.Vector2(x, y)))), one(b, 0.5)), painted(new THREE.ShapeGeometry(new THREE.Shape([[0.2, 0.2], [-0.2, 0.4], [-0.3, 0.15]].map(([x, y]) => new THREE.Vector2(x, y)))), one(b, 0.5))])!;
const MANTA = () => mergeGeometries([painted(both([[0.5, 0], [0.28, 0.35], [-0.05, 1.05], [-0.2, 0.5], [-0.42, 0]]), (p) => [col(0x1b4a70).lerp(col(0x7fd8f0), Math.min(1, Math.abs(p.z))), 0.3 + Math.abs(p.z)]), painted(new THREE.SphereGeometry(0.5, 14, 8).scale(1, 0.2, 0.42), (p) => [p.y < 0 ? col(0xe6f6fa) : col(0x1b4a70), 0.25]), painted(new THREE.CylinderGeometry(0.004, 0.03, 0.9, 5).rotateZ(Math.PI / 2).translate(-0.85, 0, 0), one(0x1b4a70, 0.3))])!;
const JELLY = (a: number) => { const out = [painted(new THREE.SphereGeometry(0.5, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.85, 1), (p) => [col(a), 0.5 + 0.7 * (1 - p.y * 2)])]; for (let i = 0; i < 9; i++) { const q = i * 0.7, w = 0.36; out.push(painted(new THREE.PlaneGeometry(0.035, 1.5 + (i % 3) * 0.3, 1, 9).translate(0, -0.75, 0).rotateY(q).translate(Math.cos(q) * w, 0, Math.sin(q) * w), (p) => [col(a), 1 + p.y * 0.4])); } return mergeGeometries(out)!; };
const BUTTER = (a: number, b: number) => mergeGeometries([painted(both([[0.05, 0.02], [0.45, 0.35], [0.4, 0.8], [0.05, 0.62], [-0.3, 0.55], [-0.35, 0.2]]), (p) => [Math.abs(p.z) > 0.6 ? col(0x20140c) : col(a).lerp(col(b), Math.abs(p.z)), 0.9]), painted(new THREE.CapsuleGeometry(0.035, 0.42, 3, 6).rotateZ(Math.PI / 2), one(0x20140c))])!;
const BIRD = (a: number, b: number) => mergeGeometries([painted(both([[0.22, 0.02], [0.18, 0.5], [-0.18, 1.05], [-0.12, 0.45], [-0.2, 0.02]]), (p) => [col(a).lerp(col(b), Math.min(1, Math.abs(p.z))), 0.25]), painted(new THREE.SphereGeometry(0.5, 10, 7).scale(0.85, 0.26, 0.24), (p) => [p.x > 0.25 ? col(b) : col(a), 0.2]), painted(both([[-0.3, 0], [-0.8, 0.2], [-0.66, 0]]), one(b, 0.3)), painted(new THREE.ConeGeometry(0.05, 0.16, 6).rotateZ(-Math.PI / 2).translate(0.48, 0, 0), one(0xf0a030))])!;
const LAMP = () => mergeGeometries([painted(new THREE.CylinderGeometry(0.34, 0.24, 0.8, 12, 1, true), (p) => [col(0xff9a4a).lerp(col(0xffe2a0), 0.5 - p.y), 1.15]), painted(new THREE.CircleGeometry(0.34, 12).rotateX(-Math.PI / 2).translate(0, 0.4, 0), one(0xd86a30, 0.8))])!;
/** A whale of stars: points and lines of light. */
const WHALE = () => {
  const g: THREE.BufferGeometry[] = [], P: [number, number, number][] = [[1, 0, 0], [0.75, 0.22, 0.1], [0.75, 0.22, -0.1], [0.7, -0.16, 0.12], [0.7, -0.16, -0.12], [0.2, 0.3, 0.2], [0.2, 0.3, -0.2], [0.2, -0.26, 0.2], [0.2, -0.26, -0.2], [-0.4, 0.16, 0], [-0.4, -0.08, 0], [-0.85, 0.08, 0], [-1.15, 0.16, 0.34], [-1.15, 0.16, -0.34], [0.1, -0.3, 0.62], [0.1, -0.3, -0.62]];
  for (const p of P) g.push(painted(new THREE.OctahedronGeometry(0.035, 0).translate(...p), one(0xffffff, 1.6)));
  for (const [a, b] of [[0, 1], [0, 2], [0, 3], [0, 4], [1, 5], [2, 6], [3, 7], [4, 8], [1, 3], [2, 4], [5, 7], [6, 8], [5, 6], [7, 8], [5, 9], [6, 9], [7, 10], [8, 10], [9, 11], [10, 11], [9, 10], [11, 12], [11, 13], [7, 14], [8, 15], [3, 14], [4, 15]]) { const u = new THREE.Vector3(...P[a]), v = new THREE.Vector3(...P[b]), d = v.clone().sub(u), l = d.length(); g.push(painted(new THREE.CylinderGeometry(0.006, 0.006, l, 4, 4).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((u.x + v.x) / 2, (u.y + v.y) / 2, (u.z + v.z) / 2), one(0x6fc8ff, 1))); }
  return mergeGeometries(g)!;
};
type Motion = 'fish' | 'wings' | 'jelly' | 'float';
/** Creatures of a kind; `lane`: m from the street's middle, `flock`: how many keep together. */
export interface Sort { geo: THREE.BufferGeometry; n: number; size: [number, number]; y: [number, number]; lane: number; speed: number; when: 'day' | 'night'; move: Motion; beat?: number; flock?: number }
export interface Look { grow: { geo: THREE.BufferGeometry; at: 'foot' | 'top'; every: number; size: [number, number]; sway: number }[]; life: Sort[]; edge: [number, number] }
export const LOOKS: Readonly<Record<WallWorld, () => Look>> = {
  reef: () => ({
    grow: [{ geo: branching(3, 4, 0.17, 0.034, 1.5, 0xc23a4a, 0xff9a7a), at: 'foot', every: 1, size: [0.75, 1.25], sway: 0.01 }, { geo: tubes(8, 0x6a3ac0, 0xe0a0ff), at: 'foot', every: 1.3, size: [0.8, 1.3], sway: 0.01 }, { geo: branching(9, 3, 0.2, 0.03, 1.9, 0xc07a18, 0xffe070), at: 'foot', every: 1.7, size: [0.7, 1.1], sway: 0.02 }, { geo: hanging(5, 0.85, 0x2f7a3a, 0x9ac040, 0.05, 0), at: 'top', every: 1.5, size: [0.9, 1.2], sway: 0.1 }],
    life: [{ geo: FISH(0xff9a1a, 0xffd860), n: 380, size: [0.16, 0.26], y: [1.9, 3.3], lane: 2.7, speed: 0.75, when: 'day', move: 'fish', beat: 9, flock: 10 }, { geo: FISH(0x2a7af0, 0x9ae8ff), n: 340, size: [0.14, 0.22], y: [2, 3.4], lane: 2.8, speed: 0.95, when: 'day', move: 'fish', beat: 11, flock: 12 }, { geo: MANTA(), n: 9, size: [0.8, 1.1], y: [2.85, 3.3], lane: 1.4, speed: 0.8, when: 'day', move: 'wings', beat: 1.6 }, { geo: JELLY(0x40e8ff), n: 110, size: [0.26, 0.5], y: [2.5, 3.5], lane: 2.9, speed: 0.07, when: 'night', move: 'jelly', beat: 1.7 }, { geo: JELLY(0xff5ae0), n: 80, size: [0.22, 0.42], y: [2.4, 3.5], lane: 2.9, speed: 0.06, when: 'night', move: 'jelly', beat: 2 }], edge: [0x9af4ff, 0x18c8e8],
  }),
  forest: () => ({
    grow: [{ geo: hanging(2, 1.15, 0x2c5a1e, 0x9ccc3a, 0.055, 0xffa0d0), at: 'top', every: 0.8, size: [0.8, 1.2], sway: 0.09 }, { geo: shelfCaps(4, 0x1fa8b8, 0x9afff0), at: 'foot', every: 1.5, size: [0.8, 1.3], sway: 0 }, { geo: shelfCaps(11, 0xd0602a, 0xffc890), at: 'foot', every: 1.9, size: [0.7, 1.2], sway: 0 }, { geo: hanging(12, 0.7, 0x3a6a24, 0xb8dc50, 0.07, 0).rotateX(Math.PI * 0.86).translate(0, 0, 0.32), at: 'foot', every: 1, size: [0.55, 0.9], sway: 0.05 }],
    life: [{ geo: BUTTER(0xff8a20, 0xffd040), n: 240, size: [0.13, 0.2], y: [1.5, 3.2], lane: 2.9, speed: 0.4, when: 'day', move: 'wings', beat: 13 }, { geo: BUTTER(0x3a80ff, 0x9ae0ff), n: 180, size: [0.13, 0.2], y: [1.5, 3.2], lane: 2.9, speed: 0.4, when: 'day', move: 'wings', beat: 12 }, { geo: BIRD(0x2aa84a, 0xffd23a), n: 60, size: [0.26, 0.36], y: [2.7, 3.4], lane: 2, speed: 2.2, when: 'day', move: 'wings', beat: 11, flock: 3 }, { geo: BUTTER(0x7affd8, 0xd8fff0), n: 220, size: [0.14, 0.24], y: [1.7, 3.3], lane: 2.8, speed: 0.25, when: 'night', move: 'wings', beat: 6 }, { geo: painted(new THREE.IcosahedronGeometry(0.5, 1), one(0xffe860, 1.5)), n: 900, size: [0.022, 0.04], y: [0.5, 3.6], lane: 3.6, speed: 0.1, when: 'night', move: 'float' }], edge: [0xe8f08a, 0x30d8a0],
  }),
  sky: () => ({
    grow: [{ geo: puffs(3), at: 'foot', every: 1.1, size: [0.55, 0.85], sway: 0.015 }, { geo: puffs(9), at: 'top', every: 1.4, size: [0.55, 0.9], sway: 0.015 }, { geo: mobile(6), at: 'top', every: 1.2, size: [0.8, 1.1], sway: 0.06 }],
    life: [{ geo: BIRD(0xf6f2ea, 0xff7a5a), n: 210, size: [0.24, 0.36], y: [2.3, 3.4], lane: 2.6, speed: 1.6, when: 'day', move: 'wings', beat: 6, flock: 7 }, { geo: MANTA(), n: 8, size: [0.8, 1.15], y: [2.9, 3.3], lane: 1.3, speed: 0.6, when: 'day', move: 'wings', beat: 1.3 }, { geo: LAMP(), n: 200, size: [0.24, 0.4], y: [2.3, 3.5], lane: 2.9, speed: 0.12, when: 'night', move: 'float' }, { geo: WHALE(), n: 9, size: [0.9, 1.25], y: [2.75, 3.2], lane: 1.4, speed: 0.5, when: 'night', move: 'wings', beat: 1.1 }], edge: [0xffe2b0, 0x6a7cff],
  }),
};
const LIFE_V = `attribute vec4 aC; attribute float aPh; uniform float t,sway,beat,mode,share,old; varying vec4 vC; varying vec3 vN,vW;
void main(){ vec3 p=position; vec3 o=instanceMatrix[3].xyz; float ph=o.x*3.1+o.z*5.3;
 if(mode>.5&&mode<1.5){ p.z+=sin(t*beat+ph*.1-p.x*4.)*.09*(.4-p.x); }
 if(mode>1.5&&mode<2.5){ float a=sin(t*beat+aPh*2.4)*.75; p.y+=abs(position.z)*sin(a); p.z*=cos(a); }
 if(mode>2.5&&mode<3.5){ float s=1.+.13*sin(t*beat+aPh-position.y*1.6); p.xz*=s; p.x+=sin(t*1.1+p.y*3.+aPh)*.09*min(0.,p.y); }
 p.xz+=sway*abs(position.y)*vec2(sin(t*.9+ph),cos(t*.7+ph)*.5);
 p*=old>.5?1.-share:share;
 vec4 w=instanceMatrix*vec4(p,1.); vN=normalize(mat3(instanceMatrix)*normal); vW=w.xyz; vC=aC; gl_Position=projectionMatrix*viewMatrix*w; }`;
const LIFE_F = `uniform float night,dusk; varying vec4 vC; varying vec3 vN,vW;
void main(){ vec3 N=normalize(vN)*(gl_FrontFacing?1.:-1.), up=normalize(vec3(0.,${RING.r}.,0.)-vec3(vW.xy,0.)), V=normalize(cameraPosition-vW); float l=.55+.45*dot(N,up),r=pow(1.-abs(dot(N,V)),2.5);
 vec3 d=vC.rgb*(.42+.75*l)+r*.12, n=vC.rgb*(.1+.12*l)*vec3(.6,.8,1.4)+vC.rgb*vC.a*(.75+.6*r); gl_FragColor=vec4(mix(d,n,night)*mix(vec3(1.),vec3(1.15,.88,.72),dusk*.6),1.); }`;
export const lifeMat = (U: Record<string, THREE.IUniform>, mode: number, sway = 0, beat = 1) => new THREE.ShaderMaterial({ uniforms: { ...U, sway: { value: sway }, beat: { value: beat }, mode: { value: mode } }, vertexShader: LIFE_V, fragmentShader: inLight(LIFE_F), side: THREE.DoubleSide });
