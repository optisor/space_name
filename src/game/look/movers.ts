import * as THREE from 'three';
import { mulberry32 } from '../../core/random';
import { RING, ROOMS, type RoomId } from '../../data/station';
import { HALL } from '../bayPlan';
import { MID, PLACES } from '../stationPlan';
import { BRASS, COPPER, INK, STEEL, WARM } from './furniture';
import { GANTRY } from './hall';
import { Pieces } from './pieces';
import type { Place } from './place';
import { roomFrom, SUN, type Made } from './rooms';

/**
 * The one great thing that moves in every place of the station (station graphics design). Each is put together as the rooms
 * are, in the room's own u and v, and lit by its lamps.
 */
export interface Now { t: number; dt: number; hour: number; night: number }
export type Mover = (n: Now) => void;
type Fn = (b: Pieces) => void;

class Stage {
  constructor(readonly place: Place, readonly root: THREE.Object3D, readonly made: Made) {}
  /** Something that moves as one, built about its own middle. */
  make(fn: Fn, to: THREE.Object3D = this.root, x = 0, y = 0, z = 0): THREE.Group {
    const b = new Pieces(0, 3), g = new THREE.Group();
    fn(b);
    for (const p of b.done()) this.place.add(p, g);
    g.position.set(x, y, z);
    to.add(g);
    return g;
  }
  mesh(g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = this.root, x = 0, y = 0, z = 0): THREE.Mesh {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.renderOrder = 2;
    to.add(o);
    return o;
  }
}

// ---------- what is of light ----------

const T = { value: 0 }, NIGHT = { value: 0 };
const V = 'varying vec3 vN, vW, vP; varying vec2 vU; void main(){ vP=position; vU=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
const HEAD = `uniform float t, night; varying vec3 vN, vW, vP; varying vec2 vU;
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
float fb(vec2 p){ return n2(p)*.5+n2(p*2.1+7.)*.3+n2(p*4.3+3.)*.2; }
`;
const paint = (fragment: string, o: THREE.ShaderMaterialParameters = {}, u: Record<string, THREE.IUniform> = {}): THREE.ShaderMaterial => new THREE.ShaderMaterial({ uniforms: { t: T, night: NIGHT, ...u }, vertexShader: V, fragmentShader: HEAD + fragment, ...o });
const LIGHT: THREE.ShaderMaterialParameters = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
/** A thing drawn in light: brighter at its rim, with lines running down it. */
const hologram = (c: number, k = 1): THREE.ShaderMaterial => paint('uniform vec3 c; uniform float k; void main(){ vec3 e=normalize(cameraPosition-vW); float r=pow(1.-abs(dot(normalize(vN),e)),1.6), l=.75+.25*sin(vW.y*90.-t*5.); gl_FragColor=vec4(c*(.1+r*1.5)*l*k,1.); }', { ...LIGHT, side: THREE.DoubleSide }, { c: { value: new THREE.Color(c) }, k: { value: k } });
/** A world: bands or lands in three colours, lit by itself a little so that it is seen by night too. */
const world = ([a, b, c]: readonly [number, number, number], bands = false): THREE.ShaderMaterial => paint(`uniform vec3 a,b,c; void main(){ vec2 p=vU*vec2(9.,6.); float k=${bands ? 'fb(vec2(vU.x*4.+fb(p)*1.2, vU.y*22.))' : 'fb(p+fb(p*1.7)*1.4)'}; vec3 q=mix(a,b,smoothstep(.35,.5,k)); q=mix(q,c,smoothstep(.55,.72,k)); vec3 e=normalize(cameraPosition-vW), n=normalize(vN); float r=pow(1.-max(0.,dot(n,e)),2.5); gl_FragColor=vec4(q*(.32+.5*max(0.,n.y*.6+n.x*.4+.4))+b*r*.9,1.); }`, {}, { a: { value: new THREE.Color(a) }, b: { value: new THREE.Color(b) }, c: { value: new THREE.Color(c) } });
const ball = (r: number): THREE.SphereGeometry => new THREE.SphereGeometry(r, r > 0.25 ? 48 : 24, r > 0.25 ? 32 : 16);
/** Points that drift: `path` moves p (0 to 1 each way is the box), a says how bright each is. */
function dust(n: number, size: [number, number, number], c: number, path: string, px: number, k: number): THREE.Points {
  const rnd = mulberry32(n), p = new Float32Array(n * 3).map(() => rnd());
  const m = new THREE.ShaderMaterial({ ...LIGHT, uniforms: { t: T, s: { value: new THREE.Vector3(...size) }, c: { value: new THREE.Color(c).multiplyScalar(k) } }, vertexShader: `uniform float t; uniform vec3 s; varying float a; void main(){ vec3 p=position; float h=fract(p.x*17.3+p.z*5.1); a=1.; ${path} vec4 v=modelViewMatrix*vec4((p-vec3(.5,0.,.5))*s,1.); gl_Position=projectionMatrix*v; gl_PointSize=min(${(px * 6).toFixed(1)}, ${px.toFixed(1)}*6./max(.2,-v.z)); }`, fragmentShader: 'uniform vec3 c; varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(c*smoothstep(.5,0.,d)*a,1.); }' }), o = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)), m);
  o.frustumCulled = false;
  o.renderOrder = 4;
  return o;
}
/** The soft beam under a stage lamp: its point at 0, down. */
const beam = (c: number, len: number, wide: number): THREE.Mesh => {
  const m = new THREE.Mesh(new THREE.ConeGeometry(wide, len, 40, 1, true).translate(0, -len / 2, 0), paint(`uniform vec3 c; void main(){ vec3 e=normalize(cameraPosition-vW); float r=pow(abs(dot(normalize(vN),e)),1.8), d=clamp(-vP.y/${len.toFixed(2)},0.,1.); gl_FragColor=vec4(c*r*(1.-d)*(1.-d)*(.8+.4*fb(vP.xz*2.+t*.2)),1.); }`, { ...LIGHT, side: THREE.DoubleSide }, { c: { value: new THREE.Color(c) } }));
  m.renderOrder = 4;
  return m;
};
/** To and fro between 0 and 1, resting at its ends. */
const sway = (t: number, period: number): number => {
  const k = (t / period) % 1, x = Math.min(1, Math.max(0, (k < 0.5 ? k : 1 - k) * 2 * 1.5 - 0.25));
  return x * x * (3 - 2 * x);
};

const RUST = [0xb86038, 0x6a2c1c, 0xe8b080] as const, SEA = [0x1c4a8a, 0x3a8a5a, 0xe8f0f0] as const, ICE = [0x6a9ac0, 0xb8d8ea, 0xffffff] as const, SAND = [0xc89858, 0xe8cc98, 0x8a5a34] as const, PLUM = [0x4a3a7a, 0x8a6ab8, 0xe0b8e8] as const;

/** A sun with worlds on brass arms round it. */
function orrery(k: Stage, u: number, y: number, v: number, R: number, hung: number): Mover {
  const root = new THREE.Group(), arms: { g: THREE.Group; p: THREE.Mesh; w: number }[] = [];
  root.position.set(u, y, v);
  k.root.add(root);
  k.make((b) => {
    b.cyl('steel', 0.02, 0.02, hung, 0, 0, 0, BRASS);
    b.ball('glow', R * 0.13, 0, 0, 0, 0xffc060, { k: 3.2 });
    b.ring('steel', R * 0.17, 0.012, 0, 0, 0, BRASS);
    for (const q of [0.34, 0.52, 0.72, 0.96]) b.ring('steel', R * q, 0.007, 0, 0, 0, BRASS, { n: 72 });
  }, root);
  ([[0.34, 0.05, SAND, 0.42], [0.52, 0.075, SEA, 0.27], [0.72, 0.065, RUST, 0.18], [0.96, 0.12, PLUM, 0.1]] as const).forEach(([q, r, c, w], i) => {
    const g = k.make((b) => {
      b.box('steel', R * q, 0.014, 0.014, (R * q) / 2, -0.03 - i * 0.012, 0, BRASS);
      b.cyl('steel', 0.006, 0.006, 0.06, R * q, -0.04, 0, BRASS);
      if (i === 3) b.ring('steel', R * r * 1.7, 0.012, R * q, 0.04, 0, 0xd8c090, { rx: Math.PI / 2 + 0.4 });
    }, root);
    arms.push({ g, p: k.mesh(ball(R * r), world(c, i === 3), g, R * q, 0.04, 0), w });
    g.rotation.y = i * 1.9;
  });
  return ({ dt }) => {
    for (const a of arms) {
      a.g.rotation.y += a.w * dt;
      a.p.rotation.y += dt * 0.7;
    }
  };
}

const ROOM: Readonly<Record<RoomId, (k: Stage) => Mover>> = {
  trade: (k) => {
    const L = 1.55, root = new THREE.Group();
    root.position.set(0, 4.0, 4.1);
    k.root.add(root);
    k.make((b) => {
      b.cyl('steel', 0.035, 0.035, 0.62, 0, 0, 0, BRASS);
      b.turned('steel', [[0.02, -0.14], [0.09, -0.06], [0.12, 0], [0.08, 0.08], [0.03, 0.14]], 0, 0, 0, BRASS);
    }, root);
    const arm = k.make((b) => {
      b.tube('steel', [[-L, 0, 0], [-L * 0.5, 0.1, 0], [0, 0.03, 0], [L * 0.5, 0.1, 0], [L, 0, 0]], 0.028, BRASS, { bend: 0.4 });
      b.box('steel', 0.02, 0.36, 0.02, 0, 0, 0.05, 0xc03028);
      for (const q of [-1, 1]) b.ball('steel', 0.05, q * L, 0, 0, BRASS);
    }, root), pans = [-1, 1].map((q) => k.make((b) => {
      for (let i = 0; i < 3; i++) {
        const a = i * 2.094;
        b.tube('steel', [[0, 0, 0], [Math.cos(a) * 0.36, -0.72, Math.sin(a) * 0.36]], 0.006, BRASS);
      }
      b.turned('steel', [[0, -0.8], [0.24, -0.78], [0.38, -0.71], [0.39, -0.71], [0.25, -0.8], [0, -0.82]], 0, 0, 0, BRASS, { n: 36 });
      const c = q < 0 ? [0xe08a4a, 0xc0704a, 0xffd24a] : [0x9aa4b0, 0x6a8ac0, 0xe8eef2];
      for (let i = 0; i < 9; i++) b.ball('steel', 0.055 + b.rnd() * 0.045, Math.cos(i * 2.4) * 0.05 * i ** 0.6, -0.72 + (i < 3 ? 0.1 : 0.02), Math.sin(i * 2.4) * 0.05 * i ** 0.6, c[i % 3], { n: 6 });
    }, root));
    return ({ t }) => {
      const a = 0.1 * Math.sin(t * 0.5) + 0.035 * Math.sin(t * 1.3);
      arm.rotation.z = a;
      pans.forEach((p, i) => {
        p.position.set((i ? 1 : -1) * L * Math.cos(a), (i ? 1 : -1) * L * Math.sin(a), 0);
        p.rotation.set(0.03 * Math.sin(t * 0.9 + i), t * 0.03, 0.03 * Math.sin(t * 0.7 + i * 2));
      });
    };
  },
  simulator: (k) => {
    const root = new THREE.Group();
    root.position.set(0, 3.1, 3.6);
    k.root.add(root);
    const planet = k.mesh(ball(0.5), world([0x0a3a6a, 0x2a90c0, 0xc8f4ff]), root), air = k.mesh(ball(0.56), hologram(0x4ad0ff, 0.9), root);
    const ships = [0, 1].map((i) => {
      const g = new THREE.Group(), c = i ? 0xff9a3c : 0x4fd0e8;
      g.rotation.set(0.35 + i * 0.5, 0, i ? 0.5 : -0.3);
      root.add(g);
      k.mesh(new THREE.TorusGeometry(0.95 + i * 0.25, 0.006, 6, 96).rotateX(Math.PI / 2), hologram(c, 1.6), g);
      const s = new THREE.Group();
      g.add(s);
      k.mesh(new THREE.ConeGeometry(0.045, 0.17, 10).rotateX(Math.PI / 2), hologram(c, 5), s, 0.95 + i * 0.25);
      return s;
    });
    k.make((b) => {
      b.cyl('paint', 0.16, 0.3, 0.12, 0, 0.94, 0, INK);
      b.ring('glow', 0.22, 0.012, 0, 0.94, 0, 0x4ad0ff, { k: 4 });
    }, root);
    return ({ t, dt }) => {
      planet.rotation.y = air.rotation.y += dt * 0.12;
      ships.forEach((s, i) => (s.rotation.y = -t * (0.5 - i * 0.2)));
    };
  },
  workshop: (k) => {
    const h = ROOMS.find((r) => r.id === 'workshop')!.h, trolley = k.make((b) => {
      b.box('paint', 0.9, 0.24, 0.62, 0, -0.24, 0, 0xe0a828, { r: 0.04 });
      b.cyl('paint', 0.16, 0.2, 0.22, 0, -0.44, 0, INK);
      for (const q of [-0.3, 0.3]) b.cyl('steel', 0.09, 0.09, 0.62, q, -0.31, 0, STEEL, { rx: Math.PI / 2 });
      b.ball('glow', 0.05, 0.36, -0.02, 0.2, 0xffa020, { k: 4 });
    }, k.root, 0, h - 0.78, 4.8);
    const turn = k.make((b) => b.ball('paint', 0.13, 0, 0, 0, 0xe0a828), trolley, 0, -0.5, 0);
    const upper = k.make((b) => {
      b.box('paint', 0.15, 0.7, 0.13, 0, -0.7, 0, 0xe0a828, { r: 0.04 });
      b.cyl('steel', 0.1, 0.1, 0.19, 0, -0.8, 0, STEEL, { rx: Math.PI / 2 });
    }, turn), fore = k.make((b) => {
      b.box('paint', 0.11, 0.52, 0.1, 0, -0.52, 0, 0xe0a828, { r: 0.03 });
      b.cyl('steel', 0.03, 0.012, 0.2, 0, -0.7, 0, STEEL);
      b.ball('glow', 0.022, 0, -0.71, 0, 0x9ae8ff, { k: 9 });
    }, upper, 0, -0.7, 0);
    const sparks = dust(90, [1, 1, 1], 0xffb050, 'float q=fract(t*1.4+h*3.); a=(1.-q)*step(.35,fract(t*.21))*step(fract(t*.21),.8); float w=p.z*6.283; p=vec3(.5+cos(w)*q*(.15+h*.35), -q*q*1.1+q*.25, .5+sin(w)*q*(.15+h*.35));', 7, 3);
    fore.add(sparks);
    sparks.position.y = -0.72;
    return ({ t }) => {
      trolley.position.x = -3.6 + 7.2 * sway(t, 34);
      turn.rotation.y = 1.4 * Math.sin(t * 0.23);
      upper.rotation.z = 0.7 + 0.35 * Math.sin(t * 0.41);
      fore.rotation.z = -1.25 - 0.4 * Math.sin(t * 0.41 + 0.8);
    };
  },
  bar: (k) => {
    const root = new THREE.Group(), y = 2.86;
    root.position.set(1.2, y, 4.5);
    k.root.add(root);
    k.make((b) => b.cyl('steel', 0.012, 0.012, 3.8 - y, 0, 0, 0, BRASS), root);
    const planet = k.mesh(ball(0.36), world(RUST, true), root), rings = [0.58, 0.72, 0.88].map((r, i) => {
      const g = k.make((b) => {
        b.ring('steel', r, 0.014, 0, 0, 0, BRASS, { n: 72 });
        b.ring('glow', r - 0.016, 0.005, 0, 0, 0, 0xffb060, { k: 3.5, n: 72 });
        b.ball('steel', 0.045, r, 0, 0, [COPPER, STEEL, BRASS][i]);
      }, root);
      g.rotation.set(0.5 - i * 0.35, 0, 0.25 + i * 0.3);
      return g;
    });
    return ({ dt }) => {
      planet.rotation.y += dt * 0.15;
      rings.forEach((g, i) => g.rotateY(dt * (0.3 - i * 0.22)));
    };
  },
  clinic: (k) => {
    const g = k.make((b) => {
      b.ring('paint', 1, 0.09, 0, 0, 0, 0xf4f8fa, { rx: 0, ry: Math.PI / 2, arc: Math.PI, n: 48 });
      b.ring('glow', 0.9, 0.014, 0, 0, 0, 0x6affd8, { rx: 0, ry: Math.PI / 2, arc: Math.PI, k: 4, n: 48 });
      for (const q of [-1, 1]) {
        b.ball('paint', 0.1, 0, 0, q, 0xf4f8fa);
        b.box('steel', 0.24, 0.08, 0.12, 0, 1.15, q, STEEL);
        b.box('steel', 0.04, 1.2, 0.05, 0, 0, q, STEEL);
      }
    }, k.root, 0, 1.55, 5.95), fan = k.mesh(new THREE.PlaneGeometry(1.7, 1.5).rotateY(Math.PI / 2), paint('void main(){ float e=smoothstep(.0,.3,vU.x)*smoothstep(1.,.7,vU.x); gl_FragColor=vec4(vec3(.15,.9,.7)*e*(.16+.2*vU.y+.12*sin(vU.y*70.-t*9.)),1.); }', { ...LIGHT, side: THREE.DoubleSide }), g, 0, -0.35, 0);
    return ({ t }) => {
      g.position.x = 2.4 + 3.6 * sway(t, 26);
      fan.visible = (t / 26) % 0.5 < 0.42;
    };
  },
  room: (k) => {
    const r = ROOMS.find((x) => x.id === 'room')!, root = new THREE.Group();
    root.position.set(0.3, r.h - 0.75, r.d * 0.5);
    k.root.add(root);
    k.make((b) => {
      b.cyl('steel', 0.006, 0.006, 0.75, 0, 0, 0, BRASS);
      b.tube('steel', [[-0.6, 0, 0], [0.6, 0, 0]], 0.008, BRASS);
      b.tube('steel', [[0, 0.06, -0.45], [0, 0.06, 0.45]], 0.008, BRASS);
    }, root);
    const worlds = ([[-0.6, 0, 0.13, SEA], [0.6, 0, 0.1, RUST], [0, -0.45, 0.085, ICE], [0, 0.45, 0.115, PLUM]] as const).map(([x, z, q, c], i) => {
      k.make((b) => b.cyl('steel', 0.003, 0.003, 0.28 + i * 0.05, x, -0.28 - i * 0.05, z, BRASS), root);
      return k.mesh(ball(q), world(c, i === 3), root, x, -0.3 - i * 0.05 - q * 0.6, z);
    });
    // Its small sky: stars that go slowly over the ceiling.
    k.mesh(new THREE.PlaneGeometry(r.w - 0.2, r.d - 0.2).rotateX(Math.PI / 2), paint('void main(){ vec2 p=vP.xz*1.6+vec2(t*.03,0.), i=floor(p), f=fract(p)-.5; float h=h2(i); vec2 o=(vec2(h2(i+3.),h2(i+9.))-.5)*.7; float s=step(.4,h)*smoothstep(.07+.05*h,0.,length(f-o)); gl_FragColor=vec4(vec3(.8,.75,1.)*s*(.5+.5*sin(t*(1.+h*2.)+h*30.))*(.25+1.1*night),1.); }', LIGHT), k.root, 0, r.h - 0.14, r.d / 2);
    return ({ t, dt }) => {
      root.rotation.y = 0.8 * Math.sin(t * 0.13) + t * 0.05;
      for (const w of worlds) w.rotation.y += dt * 0.4;
    };
  },
  homes1: (k) => lanterns(k, 1), homes2: (k) => lanterns(k, 2),
  gardens: (k) => {
    const sun = k.make((b) => {
      b.ball('glow', 0.36, 0, 0, 0, 0xffd48a, { k: 5 });
      b.ring('steel', 0.46, 0.022, 0, 0, 0, 0xc87038);
      b.ring('steel', 0.46, 0.022, 0, 0, 0, 0xc87038, { rx: 0 });
      b.cyl('steel', 0.03, 0.03, 0.36, 0, 0, 0, 0xc87038);
      b.box('paint', 0.4, 0.12, 0.2, 0, 0.3, 0, INK, { r: 0.03 });
    }, k.root, 0, SUN.y, SUN.v), i = k.made.lamps.findIndex((l) => l.moves), from = k.made.lamps[i], pollen = dust(260, [22, 4.6, 15], 0xfff0b0, 'p.x=fract(p.x+t*.004*(1.+h)); p.y=fract(p.y+t*.006+.03*sin(t*.4+h*40.)); p.z+=.02*sin(t*.3+h*50.); a=.4+.6*sin(t*.7+h*60.);', 3, 0.28);
    pollen.position.set(0, 0, 8.3);
    k.root.add(pollen);
    return ({ hour, t }) => {
      // From the left at six to the right at nine in the evening, and back through the night.
      const day = (hour - 6) / 15, x = SUN.u * 0.96 * (day >= 0 && day <= 1 ? -1 + 2 * day : 1 - 2 * ((((hour - 21) % 24) + 24) % 24) / 9);
      sun.position.x = x;
      sun.rotation.y = t * 0.3;
      if (from) k.place.moveLamp(i, { x: from.x + x, y: from.y, z: from.z });
    };
  },
  store: (k) => {
    const h = 3.95, mast = k.make((b) => {
      for (const q of [-0.45, 0.45]) b.box('paint', 0.1, h, 0.14, q, 0.06, 0, 0xe0a828, { r: 0.02 });
      b.box('paint', 1.3, 0.24, 0.4, 0, 0.02, 0, INK, { r: 0.05 });
      b.box('paint', 1.1, 0.12, 0.2, 0, h - 0.02, 0, 0xe0a828);
      b.ball('glow', 0.06, 0.5, 0.3, -0.12, 0xffa020, { k: 5 });
    }, k.root, 0, 0, 12.6), lift = k.make((b) => {
      b.box('paint', 1, 0.1, 0.5, 0, 0, 0, INK, { r: 0.02 });
      b.box('steel', 0.9, 0.5, 0.05, 0, 0.1, 0.22, STEEL);
      for (const q of [-0.2, 0.2]) b.box('steel', 0.08, 0.03, 0.62, q, 0.1, -0.05, STEEL);
      b.box('glow', 0.9, 0.02, 0.02, 0, 0.04, -0.26, 0x4fe08a, { k: 4 });
    }, mast), crate = k.make((b) => {
      b.box('paint', 0.72, 0.52, 0.5, 0, 0, 0, 0xb8642c, { r: 0.03 });
      b.box('steel', 0.74, 0.04, 0.52, 0, 0.24, 0, STEEL);
    }, lift, 0, 0.13, -0.06), STOPS = [-7.6, 2.2, -3.1, 4.1, -5.4, 0.4], HIGH = [0.5, 2.5, 1.3, 2.5, 0.5, 1.3];
    return ({ t }) => {
      const k0 = t / 9, i = Math.floor(k0), f = k0 - i, e = (x: number) => { const y = Math.min(1, Math.max(0, x)); return y * y * (3 - 2 * y); }, at = (a: readonly number[], n: number) => a[((n % 6) + 6) % 6];
      mast.position.x = at(STOPS, i) + (at(STOPS, i + 1) - at(STOPS, i)) * e(f / 0.55);
      lift.position.y = at(HIGH, i) + (at(HIGH, i + 1) - at(HIGH, i)) * e((f - 0.25) / 0.45);
      crate.visible = i % 2 === 0 ? f < 0.9 : f > 0.9;
    };
  },
  school: (k) => orrery(k, 0, 3.62, 5.4, 2.1, 0.98),
  machine: (k) => {
    const Z = 10.4, core = k.mesh(new THREE.CylinderGeometry(1.2, 1.2, 4.7, 48, 1, true), paint('void main(){ vec3 e=normalize(cameraPosition-vW); float r=pow(abs(dot(normalize(vN),e)),1.4), f=fb(vec2(vU.x*14.,vU.y*5.-t*1.6))+.7*fb(vec2(vU.x*22.+3.,vU.y*9.-t*3.)), p=.75+.25*sin(t*1.7)+.8*pow(.5+.5*sin(vP.y*1.6-t*3.4),12.); gl_FragColor=vec4(mix(vec3(.05,.45,1.),vec3(.6,1.,1.),f*r)*f*r*p*2.1,1.); }', { ...LIGHT, side: THREE.DoubleSide }), k.root, 0, 2.88, Z);
    k.make((b) => {
      b.cyl('glow', 0.34, 0.34, 4.7, 0, 0, 0, 0x6ae0ff, { k: 2.2, n: 32 });
      b.cyl('glass', 1.4, 1.4, 4.7, 0, 0, 0, 0xffffff, { n: 48 });
    }, k.root, 0, 0.53, Z);
    const rings = [0, 1, 2].map((i) => k.make((b) => {
      b.ring('steel', 0.95 - i * 0.16, 0.035, 0, 0, 0, i % 2 ? COPPER : STEEL);
      for (let q = 0; q < 6; q++) b.box('glow', 0.05, 0.09, 0.05, Math.cos(q * 1.047) * (0.95 - i * 0.16), -0.045, Math.sin(q * 1.047) * (0.95 - i * 0.16), 0x9af0ff, { k: 3 });
    }, k.root, 0, 2, Z)), fans = [5, 8.8, 12.6].map((v) => k.make((b) => {
      b.cyl('steel', 0.09, 0.09, 0.12, -0.06, -0.06, 0, STEEL, { rz: Math.PI / 2 });
      for (let q = 0; q < 9; q++) {
        const a = q * 0.698;
        b.box('steel', 0.02, 0.35, 0.12, 0, Math.cos(a) * 0.25 - 0.175, Math.sin(a) * 0.25, STEEL, { rx: a, r: 0.005 });
      }
    }, k.root, 7.41, 1.53, v - 0.45));
    return ({ t, dt }) => {
      core.rotation.y += dt * 0.3;
      rings.forEach((g, i) => {
        g.position.y = 2.9 + 1.7 * Math.sin(t * 0.55 + i * 2.1);
        g.rotation.y += dt * (i % 2 ? -1.1 : 0.9);
      });
      fans.forEach((g, i) => (g.rotation.x += dt * (5 + i)));
    };
  },
  council: (k) => {
    const root = new THREE.Group(), blue = hologram(0x6ae8ff, 1.5), gold = hologram(0xffc060, 2.6);
    root.position.set(-1, 1.95, 5.6);
    k.root.add(root);
    const tilt = new THREE.Group();
    tilt.rotation.x = 0.42;
    root.add(tilt);
    k.mesh(new THREE.TorusGeometry(0.85, 0.1, 12, 90), blue, tilt);
    k.mesh(new THREE.TorusGeometry(0.62, 0.012, 6, 90), blue, tilt);
    k.mesh(ball(0.13), blue, tilt);
    for (let i = 0; i < 6; i++) k.mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.75, 6).translate(0, 0.45, 0).rotateZ(i * 1.047), blue, tilt);
    // Every place on it, where it is.
    for (const p of PLACES) {
      const a = p.s / RING.r;
      k.mesh(new THREE.BoxGeometry(0.13, 0.07, 0.12), p.name === 'Council' ? gold : blue, tilt, Math.sin(a) * 0.85, -Math.cos(a) * 0.85, p.side === 'near' ? -0.15 : 0.15).rotation.z = a;
    }
    root.add(new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.05, 48, 1, true).rotateX(Math.PI).translate(0, -0.55, 0), paint('void main(){ gl_FragColor=vec4(vec3(.1,.5,.65)*(1.-vU.y)*vU.y*(.3+.14*sin(vU.y*60.-t*3.)),1.); }', { ...LIGHT, side: THREE.DoubleSide })));
    return ({ dt }) => {
      tilt.rotateZ(dt * 0.12);
    };
  },
  library: (k) => {
    const turn = orrery(k, 0, 3.05, 5.3, 1.5, 1.33), motes = dust(170, [13, 4, 10.5], 0xffd9a0, 'p.y=fract(p.y+t*.004+.02*sin(t*.3+h*40.)); p.x+=.015*sin(t*.2+h*50.); a=.4+.6*sin(t*.5+h*60.);', 2.4, 0.2);
    motes.position.z = 5.5;
    k.root.add(motes);
    return turn;
  },
  theatre: (k) => {
    const big = k.make((b) => {
      b.turned('steel', [[0.02, 0.6], [0.05, 0.5], [0.14, 0.3], [0.05, 0.1], [0.2, -0.1], [0.12, -0.25], [0.02, -0.32]], 0, 0, 0, BRASS, { n: 32 });
      for (const [R, y, n] of [[1.05, 0, 14], [0.62, 0.3, 9]]) {
        b.ring('steel', R, 0.022, 0, y, 0, BRASS);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R;
          b.cyl('steel', 0.045, 0.02, 0.05, x, y, z, BRASS);
          b.cyl('glow', 0.018, 0.026, 0.12, x, y + 0.05, z, WARM, { k: 6 });
          b.turned('glass', [[0, -0.2], [0.028, -0.13], [0, -0.02]], x, y, z, 0xffffff, { n: 6 });
          b.tube('steel', [[x, y, z], [x * 0.5, y - 0.05, z * 0.5], [0, y + 0.1, 0]], 0.009, BRASS);
        }
      }
      b.cyl('steel', 0.02, 0.02, 0.55, 0, 0.55, 0, BRASS);
    }, k.root, 0, 4.3, 5.6), lights = ([[-3.6, 0xffd9a0], [-1.2, 0xff6a9a], [1.2, 0x7ac8ff], [3.6, 0xffd9a0]] as const).map(([x, c]) => {
      const g = k.make((b) => b.cyl('paint', 0.1, 0.16, 0.3, 0, -0.1, 0, INK), k.root, x, 4.62, 11.1);
      g.add(beam(c, 4, 0.85));
      return g;
    });
    return ({ t }) => {
      big.rotation.y = t * 0.07;
      lights.forEach((g, i) => g.rotation.set(-0.12 + 0.12 * Math.sin(t * 0.37 + i), 0, 0.34 * Math.sin(t * 0.29 + i * 1.7)));
    };
  },
  baths: (k) => {
    const net = 'float net(vec2 p){ float a=0.; for(int i=0;i<3;i++){ vec2 q=p*(1.+float(i)*.5)+vec2(n2(p*.9+t*.25+float(i)*9.),n2(p*.9-t*.2+4.))*1.3; a+=pow(1.-abs(2.*n2(q*1.6+float(i)*5.)-1.),7.); } return a*.6; }\n';
    const water = k.mesh(new THREE.PlaneGeometry(7.6, 6.6).rotateX(-Math.PI / 2), paint(`${net}void main(){ vec2 p=vP.xz; vec3 e=normalize(cameraPosition-vW); float a=n2(p*2.2+t*.35)-n2(p*2.2+vec2(.1,0.)+t*.35), b=n2(p*2.2+t*.35)-n2(p*2.2+vec2(0.,.1)+t*.35); vec3 up=normalize(vec3(-vW.x,${RING.r}.-vW.y,0.)), n=normalize(up+vec3(a,0.,b)*.9); float f=.03+.97*pow(1.-max(0.,dot(n,e)),4.); vec3 d=mix(vec3(.02,.32,.4),vec3(.01,.12,.34),night)+vec3(.35,.8,.8)*net(p*.8+e.xz*.5)*mix(.45,.3,night); vec3 s=mix(vec3(.75,.8,.76),vec3(.35,.12,.55),night)*(.6+.8*n2(p*1.5+n.xz*9.)); gl_FragColor=vec4(mix(d,s,f*.75),1.); }`), k.root, 0, 0.37, 7.6);
    water.renderOrder = 0;
    const r = ROOMS.find((x) => x.id === 'baths')!;
    k.mesh(new THREE.PlaneGeometry(9.5, 9).rotateX(Math.PI / 2), paint(`${net}void main(){ vec2 e=abs(vU-.5)*2.; gl_FragColor=vec4(mix(vec3(.3,.55,.5),vec3(.1,.35,.6),night)*net(vP.xz*.7)*(1.-smoothstep(.3,1.,length(e)))*.55,1.); }`, LIGHT), k.root, 0, r.h - 0.14, 7.6);
    const steam = dust(70, [7, 2.4, 6], 0xb8d8d8, 'float q=fract(p.y+t*.05*(.6+h)); p.y=q; p.x+=.05*sin(t*.3+h*40.); a=sin(q*3.14)*(.6+.4*h);', 120, 0.022);
    steam.position.set(0, 0.4, 7.6);
    k.root.add(steam);
    return () => {};
  },
};
function lanterns(k: Stage, seed: number): Mover {
  const rnd = mulberry32(seed), r = ROOMS.find((x) => x.id === `homes${seed}`)!, all = Array.from({ length: 9 }, (_, i) => {
    const c = [0xff9a4a, 0xffc060, 0xf07a6a, 0x8ad0e8][i % 4], long = 0.3 + rnd() * 0.3, g = k.make((b) => {
      b.cyl('paint', 0.004, 0.004, long, 0, 0, 0, INK, { n: 5 });
      b.ball('glow', 0.13, 0, -0.13, 0, c, { k: 1.5, flat: 0.85 });
      for (const y of [-0.25, -0.03]) b.cyl('steel', 0.05, 0.05, 0.02, 0, y, 0, BRASS);
      b.cyl('cloth', 0.012, 0.02, 0.12, 0, -0.38, 0, 0xc04030);
    }, k.root, (i % 2 ? 1 : -1) * (0.55 + rnd() * 0.5), r.h - long, 1.6 + i * 2.15);
    return { g, h: rnd() * 9, y: r.h - long };
  });
  return ({ t }) => {
    for (const { g, h, y } of all) {
      g.position.y = y + 0.03 * Math.sin(t * 0.8 + h);
      g.rotation.set(0.07 * Math.sin(t * 0.6 + h), 0, 0.09 * Math.sin(t * 0.47 + h * 2));
    }
  };
}

function gantry(k: Stage): Mover {
  const X = HALL.x, { y, z, half } = GANTRY, bridge = k.make((b) => {
    for (const q of [-0.5, 0.5]) b.box('paint', X * 2 - 2.3, 0.5, 0.24, 0, 0, q, 0xe8a828, { r: 0.04 });
    for (const q of [-1, 1]) b.box('paint', 0.5, 0.4, 2.2, q * (X - 1.2), -0.02, 0, INK, { r: 0.06 });
    for (let i = 0; i < 8; i++) b.box('neon', 6, 0.03, 0.02, -26.25 + i * 7.5, 0.06, 0.63, 0xff8a2a, { k: 5 });
  }, k.root, 0, y, z), cat = k.make((b) => {
    b.box('paint', 1.5, 0.36, 1.5, 0, 0.5, 0, INK, { r: 0.06 });
    b.cyl('steel', 0.24, 0.24, 1, 0, 0.55, -0.0, STEEL, { rx: Math.PI / 2 });
  }, bridge), hook = k.make((b) => {
    b.box('paint', 0.4, 0.34, 0.22, 0, -0.3, 0, 0xe8a828, { r: 0.05 });
    b.ring('steel', 0.13, 0.035, 0, -0.44, 0, STEEL, { rx: 0, arc: 4.6 });
  }, cat), ropes = k.make((b) => {
    for (const q of [-0.12, 0.12]) b.cyl('steel', 0.012, 0.012, 1, q, -1, 0, STEEL);
  }, cat, 0, 0.5), lamps = [-1, 1].map((q) => {
    const g = k.make((b) => {
      b.cyl('glow', 0.09, 0.09, 0.14, 0, -0.2, 0, 0xffa020, { k: 6 });
      b.cyl('paint', 0.12, 0.12, 0.05, 0, -0.06, 0, INK);
    }, bridge, q * 9, 0, 0);
    for (const s of [0, Math.PI]) {
      const c = beam(0xff8a10, 3.4, 0.5);
      c.rotation.set(0, s, 1.45, 'YXZ');
      c.position.y = -0.14;
      g.add(c);
    }
    return g;
  });
  return ({ t }) => {
    bridge.position.z = z - half + 2 * half * sway(t, 70);
    cat.position.x = -17 + 34 * sway(t + 9, 52);
    const down = 0.5 + 0.9 * sway(t + 20, 31);
    hook.position.y = -down;
    ropes.scale.y = 0.5 + down;
    for (const g of lamps) g.rotation.y = t * 2.4;
  };
}

/** Light that runs along the lines of the street's floor, one way on each side. */
function pulses(): THREE.Object3D {
  const g = new THREE.Group(), n = 240;
  for (const q of [-1, 1]) {
    const p = new Float32Array((n + 1) * 6), uv = new Float32Array((n + 1) * 4), i: number[] = [], z = MID + q * 1.95;
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2, R = RING.r - 0.02;
      for (const s of [0, 1]) {
        p.set([Math.sin(a) * R, RING.r - Math.cos(a) * R, z + (s - 0.5) * 0.09], (k * 2 + s) * 3);
        uv.set([(k / n) * 48, s], (k * 2 + s) * 2);
      }
      if (k < n) i.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
    }
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)).setAttribute('uv', new THREE.BufferAttribute(uv, 2)).setIndex(i);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, paint(`void main(){ float x=fract(vU.x*${q}.-t*.55), k=pow(x,9.)*smoothstep(1.,.97,x); gl_FragColor=vec4(mix(vec3(1.,.75,.4),${q < 0 ? 'vec3(1.,.15,.55)' : 'vec3(.15,.75,1.)'},night)*k*(1.6+4.*night),1.); }`, { ...LIGHT, side: THREE.DoubleSide }));
    m.renderOrder = 2;
    g.add(m);
  }
  return g;
}

/** What moves in a place, or null where nothing does. The street's lights are made with its first stretch, for all of it. */
export function moverOf(place: Place, made: Made, to: THREE.Object3D): Mover | null {
  const r = ROOMS.find((k) => k.id === place.id), g = new THREE.Group();
  if (place.street) {
    if (place.id === 'street0') to.add(pulses());
    return null;
  }
  // Level with the place; in it, x is u and z is v.
  const inner = new THREE.Group(), from = r ? roomFrom(r) : { x: 0, z: 0, way: 1 };
  g.position.copy(place.level);
  g.rotation.z = place.angle;
  inner.position.z = from.z;
  inner.scale.z = from.way;
  g.add(inner);
  to.add(g);
  const k = new Stage(place, inner, made);
  return r ? ROOM[r.id](k) : gantry(k);
}
/** Once a frame, for what is of light. */
export function tick(t: number, night: number): void {
  T.value = t;
  NIGHT.value = night;
}
