import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Place } from '../game/flying';
import { formatDistance } from '../game/hud';
import { std } from '../ships/kit';
import { AT_NV, AT_UV, canvasOf, clamp, flat, Flat, holo, lightMat, NOISE, TAU, TIME, V, writing, type P3 } from './light';
import { RELIEF } from './relief';
import type { DownSeen, Grade } from './seen';

type R3 = P3 | null;
export const LAYFLAT: P3 = [-Math.PI / 2, 0, 0];
/** Safe, take care, danger: the same on every ship. */
export const GRADE = ['#8dffb8', '#ffb347', '#ff5a48'] as const;
const FACE = 'Bahnschrift,"Segoe UI",sans-serif';

export interface GaugeOpts<S> {
  /** An arc from `from` over `a`, between the two radii; or with `a` 0 straight up, `w` wide and `h` high. */
  r0?: number;
  r1?: number;
  from?: number;
  a?: number;
  w?: number;
  h?: number;
  segs?: number;
  color?: string;
  grade?: (s: S) => Grade;
  /** A white line across it, at this share: what gets her home. */
  mark?: (s: S) => number;
  p?: P3;
  r?: R3;
  k?: number;
}
export interface NumOpts<S> {
  color?: string;
  r?: R3;
  unit?: string | ((s: S) => string);
  grade?: (s: S) => Grade;
}
export type NoteRow<S> = readonly [string, (s: S) => string, ((s: S) => Grade)?];

/**
 * One ship's dashboard while it is built (ship looks design): `cab` is what is solid of it, `light` its instruments, which
 * also float under the view from outside. The eye is at the origin and looks along −z. `S`: what it is told.
 */
export class Deck<S extends { t: number }> {
  readonly cab = new THREE.Group();
  readonly light = new THREE.Group();
  readonly shell: THREE.MeshStandardMaterial;
  readonly dark: THREE.MeshStandardMaterial;
  readonly seam: THREE.MeshBasicMaterial;
  private readonly ups: ((s: S, dt: number) => void)[] = [];

  /** `c1`, `c2`: the two colours of its light; `shell`: of its cabin. */
  constructor(readonly c1: string, readonly c2: string, shell: number) {
    this.shell = std(shell, 0.22, 0.45);
    this.dark = std(0x12161e, 0.4, 0.5);
    this.seam = new THREE.MeshBasicMaterial({ color: new THREE.Color(c1).multiplyScalar(1.2), toneMapped: false });
  }

  on(f: (s: S, dt: number) => void): void {
    this.ups.push(f);
  }
  update(s: S, dt: number): void {
    for (const f of this.ups) f(s, dt);
  }

  add<O extends THREE.Object3D>(o: O, p: P3 = [0, 0, 0], r: R3 = null, to: THREE.Object3D = this.light): O {
    o.position.set(p[0], p[1], p[2]);
    if (r) o.rotation.set(r[0], r[1], r[2]);
    to.add(o);
    return o;
  }
  mesh<M extends THREE.Material>(g: THREE.BufferGeometry, m: M, p?: P3, r?: R3, to?: THREE.Object3D): THREE.Mesh<THREE.BufferGeometry, M> {
    const o = new THREE.Mesh(g, m);
    // What its own shader bends may stand elsewhere than its shape says: that is always drawn.
    o.frustumCulled = !(m instanceof THREE.ShaderMaterial) || m.vertexShader.includes(AT_UV) || m.vertexShader.includes(AT_NV);
    return this.add(o, p, r, to);
  }
  /** A solid piece of the cabin. */
  hard(g: THREE.BufferGeometry, m: THREE.Material, p?: P3, r?: R3): THREE.Mesh {
    return this.mesh(g, m, p, r, this.cab);
  }
  /** The cabin is built: its solid pieces never move, so all of one paint become one, and the cabin is a few things to draw instead of a hundred. */
  settle(): void {
    const by = new Map<THREE.Material, THREE.Mesh[]>();
    for (const o of this.cab.children) {
      if (!(o instanceof THREE.Mesh) || o.children.length || Array.isArray(o.material)) continue;
      const m = o.material as THREE.Material, list = by.get(m);
      if (list) list.push(o);
      else by.set(m, [o]);
    }
    for (const [m, list] of by) {
      if (list.length < 2) continue;
      const bits = list.map((o) => {
        o.updateMatrix();
        const g = new THREE.BufferGeometry(), from = o.geometry as THREE.BufferGeometry;
        for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, from.getAttribute(k).clone());
        g.setIndex(from.index ? from.index.clone() : Array.from({ length: from.getAttribute('position').count }, (_, i) => i));
        return g.applyMatrix4(o.matrix);
      });
      const all = mergeGeometries(bits);
      for (const b of bits) b.dispose();
      if (!all) continue;
      for (const o of list) {
        this.cab.remove(o);
        o.geometry.dispose();
      }
      this.hard(all, m);
    }
  }
  /** A bent bar of the frame, or a seam of light. */
  tube(pts: readonly P3[], w: number, m: THREE.Material = this.shell): THREE.Mesh {
    return this.hard(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => V(...q))), 60, w, 8), m);
  }
  ring(r: number, w: number, color: string, p?: P3, rot?: R3, to?: THREE.Object3D, k = 1, arc = TAU): THREE.Mesh<THREE.BufferGeometry, Flat> {
    return this.mesh(new THREE.TorusGeometry(r, w, 6, 90, arc), flat(color, k), p, rot, to);
  }
  dot(r: number, color: string, p?: P3, to?: THREE.Object3D): THREE.Mesh<THREE.BufferGeometry, Flat> {
    return this.mesh(new THREE.SphereGeometry(r, 12, 8), flat(color), p, null, to);
  }

  /** A band of light that fills. */
  gauge(get: (s: S) => number, o: GaugeOpts<S>, to?: THREE.Object3D): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
    const { r0 = 0.5, r1 = 0.56, from = 0, a = TAU, w = 0.06, h = 0.6, segs = 40, color = this.c1, k = 1 } = o;
    let g: THREE.BufferGeometry;
    if (a) {
      const n = 96, pos: number[] = [], uv: number[] = [], ix: number[] = [];
      for (let i = 0; i <= n; i++) {
        const t = from + (a * i) / n;
        pos.push(Math.cos(t) * r0, Math.sin(t) * r0, 0, Math.cos(t) * r1, Math.sin(t) * r1, 0);
        uv.push(i / n, 0, i / n, 1);
        if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(ix);
    } else {
      g = new THREE.PlaneGeometry(w, h);
      const u = g.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i), u.getX(i));
    }
    const u = { c: { value: new THREE.Color(color) }, fill: { value: 0 }, mark: { value: -1 }, segs: { value: segs }, k: { value: k } };
    const own = new THREE.Color(color), warn = [own, new THREE.Color('#ffb02e'), new THREE.Color('#ff3b2f')];
    this.on((s) => {
      u.fill.value = clamp(get(s), 0, 1);
      if (o.grade) u.c.value.copy(warn[o.grade(s)]);
      if (o.mark) u.mark.value = clamp(o.mark(s), 0, 1);
    });
    const frag = `uniform vec3 c;uniform float fill,segs,k,mark;varying vec2 u;void main(){
      float g=segs>0.?smoothstep(.0,.12,fract(u.x*segs))*smoothstep(1.,.84,fract(u.x*segs)):1.;
      float on=step(u.x,fill),e=smoothstep(.02,0.,abs(u.x-fill)),m=mark<0.?0.:smoothstep(.012,.006,abs(u.x-mark));
      gl_FragColor=vec4((c*(on*.85+.09)*g+vec3(1.)*e*.8)*k+vec3(1.2)*m,1.);`;
    return this.mesh(g, lightMat(u, AT_UV, frag), o.p, o.r, to);
  }

  /** A figure in the air: its small name over it, its unit under it. */
  num(name: string, get: (s: S) => string, p: P3, size = 0.3, o: NumOpts<S> = {}, to?: THREE.Object3D): THREE.Mesh {
    const c = canvasOf(384, 192), tint = `#${new THREE.Color(this.c1).lerp(new THREE.Color('#fff'), 0.35).getHexString()}`;
    let old = '', at = -1;
    if (c) this.on((s) => {
      const unit = typeof o.unit === 'function' ? o.unit(s) : o.unit ?? '', ink = o.grade ? GRADE[o.grade(s)] : o.color ?? '#ffffff', v = get(s), key = v + unit + ink;
      if (key === old || (TIME.value - at < 0.08 && TIME.value >= at)) return;
      old = key;
      at = TIME.value;
      const g = c.g;
      g.clearRect(0, 0, 384, 192);
      g.shadowColor = 'rgba(0,4,10,.85)';
      g.shadowBlur = 18;
      g.textAlign = 'center';
      const say = (text: string, y: number, font: string, fill: string, wide: string) => {
        g.font = `${font} ${FACE}`;
        g.fillStyle = fill;
        g.letterSpacing = wide;
        // Twice: the breath round it is darker, the letters stay as sharp.
        g.fillText(text, 192, y, 376);
        g.fillText(text, 192, y, 376);
      };
      say(name, 44, '600 44px', tint, '3px');
      say(v, 142, '300 104px', ink, '0px');
      say(unit, 184, '500 38px', tint, '0px');
      c.map.needsUpdate = true;
    });
    const w = Math.max(size, 0.27), q = this.mesh(new THREE.PlaneGeometry(w * 1.2, w * 0.6), writing(c?.map ?? null), p, o.r, to);
    q.renderOrder = 5;
    q.visible = !!c;
    return q;
  }

  /** A few small lines, a name and a figure in each. `w`: m wide. */
  note(rows: readonly NoteRow<S>[], p: P3, w = 0.42, r: R3 = null): THREE.Mesh {
    const W = 264, H = 44 * rows.length + 12, c = canvasOf(W, H), tint = `#${new THREE.Color(this.c1).lerp(new THREE.Color('#fff'), 0.5).getHexString()}`;
    let old = '', at = -1;
    if (c) this.on((s) => {
      if (TIME.value - at < 0.1 && TIME.value >= at) return;
      const v = rows.map(([, get, grade]) => [get(s), grade ? GRADE[grade(s)] : '#ffffff'] as const), key = v.join('|');
      if (key === old) return;
      old = key;
      at = TIME.value;
      const g = c.g;
      g.clearRect(0, 0, W, H);
      g.shadowColor = 'rgba(0,4,10,.9)';
      g.shadowBlur = 14;
      v.forEach(([text, ink], i) => {
        const y = 38 + i * 44;
        for (let k = 0; k < 2; k++) {
          g.textAlign = 'left';
          g.font = `600 26px ${FACE}`;
          g.fillStyle = tint;
          g.fillText(rows[i][0], 10, y, 118);
          g.textAlign = 'right';
          g.font = `500 34px ${FACE}`;
          g.fillStyle = ink;
          g.fillText(text, W - 10, y, 130);
        }
      });
      c.map.needsUpdate = true;
    });
    const q = this.mesh(new THREE.PlaneGeometry(w, (w * H) / W), writing(c?.map ?? null), p, r);
    q.renderOrder = 5;
    q.visible = !!c;
    return q;
  }

  /** One line of words. `w`: m wide. */
  say(get: (s: S) => string, p: P3, w = 0.7, color = '#ffffff', r: R3 = null, to?: THREE.Object3D): THREE.Mesh {
    const c = canvasOf(512, 64);
    let old = '';
    if (c) this.on((s) => {
      const text = get(s);
      if (text === old) return;
      old = text;
      const g = c.g;
      g.clearRect(0, 0, 512, 64);
      g.shadowColor = 'rgba(0,4,10,.9)';
      g.shadowBlur = 14;
      g.textAlign = 'center';
      g.font = `600 40px ${FACE}`;
      g.fillStyle = color;
      for (let k = 0; k < 2; k++) g.fillText(text, 256, 46, 500);
      c.map.needsUpdate = true;
    });
    const q = this.mesh(new THREE.PlaneGeometry(w, w / 8), writing(c?.map ?? null), p, r, to);
    q.renderOrder = 5;
    q.visible = !!c;
    return q;
  }

  /** Something living in a glass vessel, as high as it is full. */
  flask(get: (s: S) => number, r: number, h: number, p: P3, color = this.c2, rot: R3 = null, o: { mark?: (s: S) => number; grade?: (s: S) => Grade; to?: THREE.Object3D } = {}): THREE.Group {
    const g = this.add(new THREE.Group(), p, rot, o.to), full = h / 2 + r * 0.86;
    this.mesh(new THREE.CapsuleGeometry(r, h, 10, 28), holo('#dfeaff', 0.4, 0.01), undefined, null, g);
    const u = { c: { value: new THREE.Color(color) }, y: { value: 0 } }, own = new THREE.Color(color), warn = [own, new THREE.Color('#ffb02e'), new THREE.Color('#ff3b2f')];
    const frag = `${NOISE}uniform vec3 c;uniform float y;varying vec3 n,v,p,l;void main(){float s=y+sin(l.x*40.+time*3.)*.006;if(l.y>s)discard;float q=fbm(l*22.-vec3(0.,time*.7,0.));float e=smoothstep(.03,0.,s-l.y);gl_FragColor=vec4((c*(q*q*1.7+.14)+vec3(1.)*e*.4)*mix(.42,1.,bold),1.);`;
    this.mesh(new THREE.CapsuleGeometry(r * 0.86, h, 10, 28), lightMat(u, AT_NV, frag, { side: THREE.FrontSide }), undefined, null, g);
    this.on((s) => {
      u.y.value = (clamp(get(s), 0, 1) * 2 - 1) * full - (get(s) <= 0.001 ? 0.02 : 0);
      if (o.grade) u.c.value.copy(warn[o.grade(s)]);
    });
    if (o.mark) {
      const m = this.ring(r * 1.06, Math.max(0.003, r * 0.05), '#ffffff', [0, 0, 0], [Math.PI / 2, 0, 0], g), mark = o.mark;
      this.on((s) => (m.position.y = (clamp(mark(s), 0, 1) * 2 - 1) * full));
    }
    return g;
  }

  /** A likeness of light; `turned`: a ship that lies along z has her middle at the origin, one that stands her feet. */
  shape(g: THREE.BufferGeometry, size: number, lies: boolean, color = this.c1, k = 1.1): THREE.Group {
    g.computeBoundingBox();
    const b = g.boundingBox!, c = b.getCenter(V(0, 0, 0)), d = b.getSize(V(0, 0, 0)), o = new THREE.Group();
    const m = new THREE.Mesh(g, holo(color, k, 0.09));
    m.frustumCulled = false;
    m.position.set(-c.x, lies ? -c.y : -b.min.y, -c.z);
    const i = new THREE.Group();
    i.scale.setScalar(size / Math.max(d.x, d.y, d.z));
    i.add(m);
    o.add(i);
    return o;
  }

  /** Where the hand pushes: a light that goes along with the keys. */
  touch(p: P3, r: number, get: (s: S) => readonly [number, number, number]): void {
    const o = this.add(new THREE.Group(), p, [-0.9, 0, 0]);
    this.ring(r, r * 0.04, this.c1, undefined, null, o, 0.8);
    this.ring(r * 0.5, r * 0.02, this.c1, undefined, null, o, 0.5);
    const b = this.dot(r * 0.24, '#ffffff', undefined, o), t = V(0, 0, 0), own = new THREE.Color(this.c1), white = new THREE.Color('#fff');
    this.on((s) => {
      const [x, y, push] = get(s);
      t.set(t.x + (x * r * 0.7 - t.x) * 0.2, t.y + (y * r * 0.7 - t.y) * 0.2, 0);
      b.position.set(t.x, t.y, r * 0.15 + push * r * 0.5);
      b.material.color.copy(own).lerp(white, 0.25 + push * 0.6);
      b.scale.setScalar(0.8 + push * 0.7);
    });
  }

  /** A console: a dark glossy slab by its outline (x, z). */
  slab(pts: readonly (readonly [number, number])[], y: number, t = 0.12, m: THREE.Material = this.dark): void {
    const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))), g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 24 });
    g.rotateX(-Math.PI / 2);
    this.hard(g, m, [0, y - t, 0]);
  }
}

/** The light round a vertex shader's ground: worlds of light by height, lines a few m apart. */
const LAND_V = `${RELIEF}uniform vec2 at;uniform float k,zero,R,turn;varying vec2 w,q;varying float y;void main(){
  q=position.xz;float c=cos(turn),s=sin(turn);vec2 m=q*k;w=vec2(m.x*c+m.y*s,-m.x*s+m.y*c)+at;y=relief(w)-zero;
  float up=y/k*1.2,most=R*.42;up=up<0.?most*.3*tanh(up/most):most*tanh(up/most);gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,up,position.z,1.);`;
const LAND_F = `uniform vec3 c,d;uniform float R,sp,lines;uniform vec4 spots[4];uniform float k;varying vec2 w,q;varying float y;void main(){
  float r=length(q)/R;if(r>1.)discard;vec2 f=abs(fract(w/sp)-.5),a=fwidth(w/sp);float l=max(smoothstep(.5-a.x*1.6,.5,f.x),smoothstep(.5-a.y*1.6,.5,f.y))*lines;
  float hs=y*2.5/sp,h=abs(fract(hs)-.5),t=smoothstep(.5-fwidth(hs)*1.6,.5,h)*step(fwidth(hs),.6);
  vec3 g=c*(l*.3+t*.45+.06+clamp(y/sp,-.5,2.)*.05)*smoothstep(1.,.75,r)+c*smoothstep(.02,0.,abs(r-.985))*1.4;
  for(int i=0;i<4;i++){if(spots[i].w<.5)continue;float o=length(w-spots[i].xy),s=spots[i].z,e=k*.012;vec3 b=spots[i].w<1.5?d:vec3(.55,1.,1.);
    g+=b*(smoothstep(e*2.,0.,abs(o-s))+smoothstep(e*1.5,0.,abs(o-s*fract(time*.5)))*.5)*1.2;}
  gl_FragColor=vec4(g,1.);`;

/** How high something stands over the picture of the ground, 0 to 1: more of it near the ground. */
export const tall = (h: number): number => clamp(Math.sqrt(h / 260), 0, 1);

/**
 * The ground under the ship standing as light on a table of radius `R`: the real one, with your places on it as rings, the
 * ship over it as high as she is, and dots where she comes down. `turn`: her likeness, or none.
 */
export function land(d: Deck<DownSeen>, R: number, p: P3, o: { ship?: THREE.Object3D; lines?: number; up?: number; tilt?: number } = {}): THREE.Group {
  const { lines = 1, up = 0.62 } = o, box = d.add(new THREE.Group(), p, [o.tilt ?? 0, 0, 0]);
  const spots = [0, 1, 2, 3].map(() => new THREE.Vector4());
  const u = {
    c: { value: new THREE.Color(d.c1) }, d: { value: new THREE.Color(d.c2) }, at: { value: new THREE.Vector2() }, k: { value: 1 }, R: { value: R }, sp: { value: 4 }, zero: { value: 0 }, turn: { value: 0 }, lines: { value: lines },
    rm: { value: null as THREE.Texture | null }, ra: { value: new THREE.Vector2() }, rc: { value: 1 }, spots: { value: spots },
  };
  const g = new THREE.PlaneGeometry(R * 2, R * 2, 84, 84);
  g.rotateX(-Math.PI / 2);
  d.mesh(g, lightMat(u, LAND_V, LAND_F), undefined, null, box);
  const beam = d.mesh(new THREE.CylinderGeometry(0.003, 0.003, 1, 6), flat(d.c2, 0.8), undefined, null, box), foot = d.mesh(new THREE.RingGeometry(0.03, 0.045, 32), flat(d.c2), undefined, LAYFLAT, box);
  const dots = Array.from({ length: 12 }, () => d.dot(Math.min(0.011, R * 0.016), '#ffffff', undefined, box));
  if (o.ship) box.add(o.ship);
  let zero = NaN;
  d.on((s) => {
    const r = s.relief, now = r.height(s.x, s.z);
    // The table's middle follows the ground under her, not every stone.
    zero = Math.abs(now - zero) < 60 ? zero + (now - zero) * 0.2 : now;
    const long = clamp(s.h * 1.1 + 34, 34, 700), k = long / R, y = 0.01 + tall(s.h) * up;
    u.rm.value = r.map;
    u.ra.value.copy(r.at);
    u.rc.value = r.cell;
    u.zero.value = zero;
    u.k.value = k;
    u.turn.value = s.yaw;
    u.at.value.set(s.x, s.z);
    u.sp.value = 4 * 2 ** Math.floor(Math.log2(long / 34) + 0.001);
    for (let i = 0; i < 4; i++) {
      const q = s.places[i];
      if (q) spots[i].set(q.x, q.z, Math.max(8, long * 0.05), q.kind === 'target' ? 1 : 2);
      else spots[i].w = 0;
    }
    o.ship?.position.set(0, y, 0);
    beam.position.set(0, y / 2, 0);
    beam.scale.y = y;
    foot.position.y = 0.008;
    foot.material.color.set(GRADE[s.grade.slope]);
    // Where she comes down if she goes on as she does.
    const T = Math.min(16, s.h / Math.max(0.6, s.down));
    dots.forEach((q, i) => {
      const e = (i + 1) / 12, x = (s.right * T * e) / k, z = (-s.ahead * T * e) / k;
      q.visible = s.flying && !s.dead && s.h > 1 && s.down > 0.05 && Math.hypot(x, z) < R;
      q.position.set(x, y * (1 - e) + 0.01, z);
    });
  });
  return box;
}

const GLYPH = { target: '◎', base: '⌂', zone: '●' } as const, HUE = { target: '#ffe27a', base: '#7ff3ff', zone: '#ffffff' } as const;
/** An arrow to each of your places, with its name and how far it is. */
export function ways(d: Deck<DownSeen>, spots: readonly P3[], size = 0.34, r: R3 = null): void {
  const shape = new THREE.Shape([[0, 0.05], [0.036, -0.036], [0, -0.016], [-0.036, -0.036]].map(([x, y]) => new THREE.Vector2(x, y)));
  spots.forEach((p, i) => {
    const o = d.add(new THREE.Group(), p, r), arrow = d.mesh(new THREE.ShapeGeometry(shape), flat('#ffffff'), [0, 0.075, 0], null, o), c = canvasOf(320, 44);
    o.scale.setScalar(size / 0.34);
    arrow.renderOrder = 5;
    arrow.material.depthTest = false;
    const words = d.mesh(new THREE.PlaneGeometry(0.5, 0.5 * (44 / 320)), writing(c?.map ?? null), undefined, null, o);
    words.renderOrder = 5;
    let old = '';
    d.on((s) => {
      const q: Place | undefined = s.flying ? s.places[i] : undefined;
      o.visible = !!q;
      if (!q) return;
      arrow.rotation.z = -(q.bearing + s.look);
      arrow.material.color.set(HUE[q.kind]);
      const text = `${GLYPH[q.kind]} ${q.name} · ${formatDistance(q.dist)}`;
      if (!c || text === old) return;
      old = text;
      const g = c.g;
      g.clearRect(0, 0, 320, 44);
      g.shadowColor = 'rgba(0,4,10,.9)';
      g.shadowBlur = 14;
      g.textAlign = 'center';
      g.font = `600 30px ${FACE}`;
      g.fillStyle = HUE[q.kind];
      g.fillText(text, 160, 32, 312);
      g.fillText(text, 160, 32, 312);
      c.map.needsUpdate = true;
    });
  });
}
