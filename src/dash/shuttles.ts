import * as THREE from 'three';
import { SHIPS, type ShipId, type ShipShape } from '../data/ships';
import { buildLander } from '../game/landerModel';
import { std } from '../ships/kit';
import { Deck, GRADE, land, LAYFLAT, tall, ways, type NoteRow } from './deck';
import { AT_NV, AT_UV, clamp, flat, holo, lightMat, likeness, NOISE, TAU, V, type P3 } from './light';
import type { DownSeen, Grade } from './seen';

type S = DownSeen;
type D = Deck<S>;

const high = (s: S): string => (s.h < 20 ? s.h.toFixed(1) : String(Math.round(s.h)));
const down = (s: S): string => (s.dead ? '--' : s.down < -0.05 ? `↑ ${(-s.down).toFixed(1)}` : Math.max(0, s.down).toFixed(1));
const drift = (s: S): string => (s.dead ? '--' : s.side.toFixed(1));
const pct = (v: number): string => String(Math.round(v * 100));
const fast = (s: S): number => (s.dead ? 0 : s.down / (8 * s.legs));
const by = (k: keyof S['grade']) => (s: S): Grade => (s.dead && k !== 'fuel' && k !== 'slope' ? 0 : s.grade[k]);
const fuel = (s: S): number => s.fuel;
const home = (s: S): number => s.leave;
/** What the big figures of a ship leave out: her lean, the slope of the ground, and which way she drifts. */
const LEAN: NoteRow<S> = ['Lean', (s) => (s.dead ? '--' : `${s.tilt.toFixed(0)}°`), by('tilt')];
const SLOPE: NoteRow<S> = ['Slope', (s) => `${s.slope.toFixed(0)}°`, by('slope')];
const DRIFT: NoteRow<S> = ['Drift', (s) => (s.dead ? '--' : `${s.side.toFixed(1)} m/s`), by('side')];
const hand = (s: S): readonly [number, number, number] => [clamp(s.spinR * 2, -1, 1), clamp(s.spinF * 2, -1, 1), s.push];

/** The ship herself in light: she leans, and her flames burn, as the real one. */
function mini(d: D, id: ShipId, size: number, k = 1.1): THREE.Group {
  const o = d.shape(likeness(buildLander(id)), size, false, d.c1, k), shape: ShipShape = SHIPS[id].shape, per = size / Math.max(SHIPS[id].height, SHIPS[id].footOut * 2), fires = new THREE.Group();
  for (const [x, z] of shape.bells ?? [[0, 0]]) d.mesh(new THREE.ConeGeometry(size * 0.11 * shape.flame[1], size * 0.36, 14, 1, true).rotateX(Math.PI).translate(0, -size * 0.18, 0), flat(d.c2, 0.9), [x * per, shape.flame[0] * per, z * per], null, fires);
  o.add(fires);
  d.on((s) => {
    fires.visible = s.push > 0.04;
    const f = 0.35 + s.push * 0.75 + 0.05 * Math.sin(s.t * 47);
    for (const c of fires.children) c.scale.set(1, f, 1);
    // With the dials of speed and lean dead she stands straight here too.
    o.rotation.set(s.dead ? 0 : -s.tiltF, 0, s.dead ? 0 : -s.tiltR);
  });
  return o;
}

/** One table of light with everything on it. */
function pioneer(): D {
  const d: D = new Deck('#5fd8ff', '#ffb347', 0xd8dde4);
  // Matt: the sun on a shiny one would hide the ground that lies on it.
  d.hard(new THREE.CylinderGeometry(0.98, 1.2, 0.5, 64), std(0x0c1017, 0.1, 0.95), [0, -1.0, -1.75]);
  d.hard(new THREE.TorusGeometry(0.98, 0.03, 12, 90), d.shell, [0, -0.75, -1.75], LAYFLAT);
  d.hard(new THREE.TorusGeometry(0.93, 0.008, 8, 90), d.seam, [0, -0.735, -1.75], LAYFLAT);
  for (const x of [-1, 1]) {
    d.tube([[x * 0.7, 1.2, -2], [x * 1.35, 0.5, -2], [x * 1.62, -0.4, -1.9], [x * 1.4, -1.2, -1.6]], 0.07);
    d.tube([[x * 0.66, 1.2, -1.95], [x * 1.29, 0.5, -1.93], [x * 1.55, -0.4, -1.84]], 0.006, d.seam);
    d.hard(new THREE.BoxGeometry(0.9, 0.08, 0.8), d.shell, [x * 1.5, -0.82, -1.35], [0, 0, x * 0.25]);
  }
  land(d, 0.82, [0, -0.68, -1.75], { ship: mini(d, 'basic', 0.2) });
  d.gauge(fast, { r0: 0.86, r1: 0.92, from: Math.PI * 0.75, a: -Math.PI * 1.5, segs: 60, p: [0, -0.7, -1.75], r: LAYFLAT, grade: by('down') });
  d.gauge((s) => tall(s.h), { a: 0, w: 0.05, h: 0.85, segs: 22, p: [-1.02, -0.25, -1.6], r: [0, 0.35, 0.05] });
  d.num('HEIGHT', high, [-0.82, -0.02, -1.55], 0.36, { unit: 'metres', r: [0, 0.3, 0] });
  d.num('DOWN', down, [-0.82, -0.3, -1.5], 0.3, { unit: 'm/s', r: [0, 0.3, 0], grade: by('down') });
  d.flask(fuel, 0.085, 0.5, [1.04, -0.32, -1.6], d.c2, null, { mark: home, grade: by('fuel') });
  d.num('FUEL', (s) => pct(s.fuel), [0.82, -0.02, -1.55], 0.32, { unit: '%', r: [0, -0.3, 0], grade: by('fuel') });
  d.num('DRIFT', drift, [0.8, -0.3, -1.5], 0.3, { unit: 'm/s', r: [0, -0.3, 0], grade: by('side') });
  d.note([LEAN, SLOPE], [0.82, 0.2, -1.55], 0.32, [0, -0.3, 0]);
  ways(d, [[0, 0.44, -1.8], [-0.56, 0.42, -1.8], [0.56, 0.42, -1.8]]);
  d.touch([0, -0.52, -0.98], 0.1, hand);
  return d;
}

/** Two wings of flowing light at the pilot's sides. */
function needle(): D {
  const d: D = new Deck('#c08cff', '#4cf0e0', 0xf4f6fa);
  d.tube([[-2.4, -0.3, -1.9], [-1.2, -0.82, -1.6], [0, -0.97, -1.45], [1.2, -0.82, -1.6], [2.4, -0.3, -1.9]], 0.1);
  d.tube([[-2.4, -0.21, -1.88], [-1.2, -0.73, -1.56], [0, -0.88, -1.4], [1.2, -0.73, -1.56], [2.4, -0.21, -1.88]], 0.007, d.seam);
  const frag = `${NOISE}uniform vec3 c,d;uniform float f;varying vec2 u;void main(){float w=fbm(vec3(u.x*3.-time*.5,u.y*3.,time*.15));float y=u.y+(w-.5)*.22;
    float t=pow(abs(sin(y*58.)),14.)+.5*pow(abs(sin(y*23.+1.)),20.);float on=smoothstep(f+.03,f-.03,u.x),e=smoothstep(.02,0.,abs(u.x-f));
    float s=smoothstep(0.,.08,u.y)*smoothstep(1.,.92,u.y)*smoothstep(0.,.05,u.x)*smoothstep(1.,.9,u.x);vec3 q=mix(c,d,u.x);gl_FragColor=vec4(q*s*(on*(t*1.1+w*.45)+(1.-on)*t*.1)+vec3(1.)*e*s*.8,1.);`;
  const wing = (x: number, get: (s: S) => number, c: string, c2: string) => {
    const g = new THREE.PlaneGeometry(1.15, 0.95, 60, 30), p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i) / 1.15 + 0.5, b = p.getY(i) / 0.95 + 0.5;
      p.setXYZ(i, x * (0.36 + a * 1.1), -0.62 + b * (0.16 + a * a * 0.85) + a * 0.1, -1.75 + a * a * 0.35 + Math.sin(b * 3) * 0.06);
    }
    const u = { c: { value: new THREE.Color(c) }, d: { value: new THREE.Color(c2) }, f: { value: 0 } };
    d.on((s) => (u.f.value = clamp(get(s), 0, 1)));
    d.mesh(g, lightMat(u, AT_UV, frag));
  };
  wing(-1, (s) => s.push, '#ff6ad5', '#8c7bff');
  wing(1, (s) => tall(s.h), '#4cf0e0', '#5a8cff');
  land(d, 0.44, [0, -0.6, -1.6], { ship: mini(d, 'needle', 0.17), up: 0.5 });
  d.num('PUSH', (s) => pct(s.push), [-0.98, 0.32, -1.6], 0.38, { unit: '%', r: [0, 0.25, 0] });
  d.num('STILL BURNS', (s) => s.after.toFixed(1), [-0.52, 0.12, -1.65], 0.3, { unit: 'seconds' });
  d.num('HEIGHT', high, [0.98, 0.32, -1.6], 0.42, { unit: 'metres', r: [0, -0.25, 0] });
  d.num('DOWN', down, [0.52, 0.12, -1.65], 0.34, { unit: 'm/s', grade: by('down') });
  d.gauge(fuel, { r0: 0.5, r1: 0.53, from: Math.PI * 0.95, a: -Math.PI * 1.9, segs: 0, color: '#ffffff', k: 0.7, p: [0, -0.61, -1.6], r: LAYFLAT, grade: by('fuel'), mark: home });
  d.num('FUEL', (s) => pct(s.fuel), [0.62, -0.56, -1.4], 0.27, { unit: '%', grade: by('fuel') });
  d.note([DRIFT, LEAN, SLOPE], [-0.66, -0.54, -1.4], 0.3);
  ways(d, [[0, 0.46, -1.7], [-0.52, 0.52, -1.7], [0.52, 0.52, -1.7]], 0.32);
  return d;
}

/** Living metal: a field of pillars takes the shape of the ground below. */
function bulldog(): D {
  const d: D = new Deck('#ff9a3c', '#ffe08a', 0x3c3f3d), n = 25, m = 15, R = 0.045;
  d.hard(new THREE.BoxGeometry(2.5, 0.5, 1.4), std(0x141618, 0.6, 0.5), [0, -1.12, -1.65]);
  for (const x of [-1, 1]) {
    d.hard(new THREE.BoxGeometry(0.34, 2.6, 0.34), d.shell, [x * 1.72, 0, -1.95], [0, 0, x * -0.22]);
    d.hard(new THREE.BoxGeometry(0.02, 2, 0.02), d.seam, [x * 1.54, 0, -1.79], [0, 0, x * -0.22]);
  }
  d.hard(new THREE.BoxGeometry(4, 0.3, 0.3), d.shell, [0, 1.02, -1.9]);
  // The pillars are light too: their sides glow by the height of the ground, and they stand under the view from outside.
  const u = { tint: { value: 0.5 } };
  const vert = 'attribute vec3 hue;varying vec3 h,n,v;varying float y;void main(){vec4 q=modelViewMatrix*instanceMatrix*vec4(position,1.);h=hue;y=uv.y;n=normalize(mat3(modelViewMatrix)*normal);v=normalize(-q.xyz);gl_Position=projectionMatrix*q;';
  const frag = 'uniform float tint;varying vec3 h,n,v;varying float y;void main(){float top=step(.9,abs(n.y))*step(.5,n.y+.5),e=pow(max(0.,1.-abs(dot(normalize(n),normalize(v)))),1.6);gl_FragColor=vec4(h*(top*1.2+tint*y*y*.35+e*.25)+vec3(.05,.055,.06)*(.4+e),1.);';
  const pins = new THREE.InstancedMesh(new THREE.CylinderGeometry(R, R, 0.5, 6), lightMat(u, vert, frag, { depthWrite: true, transparent: false, blending: THREE.NormalBlending, side: THREE.FrontSide }), n * m);
  const hue = new THREE.InstancedBufferAttribute(new Float32Array(n * m * 3), 3), f = d.add(new THREE.Group(), [0, -0.98, -1.72], [0.12, 0, 0]), o = new THREE.Object3D();
  pins.geometry.setAttribute('hue', hue);
  pins.frustumCulled = false;
  f.add(pins);
  const hot = new THREE.Color('#ff7a1a'), cool = new THREE.Color('#2a1206'), aim = new THREE.Color('#fff0b0'), base = new THREE.Color('#7ff3ff'), white = new THREE.Color('#ffffff'), col = new THREE.Color();
  let zero = NaN;
  d.on((s) => {
    const long = clamp(s.h * 0.8 + 30, 30, 500), c = Math.cos(s.yaw), q = Math.sin(s.yaw), now = s.relief.height(s.x, s.z);
    zero = Math.abs(now - zero) < 60 ? zero + (now - zero) * 0.2 : now;
    let i = 0;
    for (let b = 0; b < m; b++) for (let a = 0; a < n; a++, i++) {
      const x = (a - (n - 1) / 2 + (b % 2) / 2) * R * 1.78, z = (b - (m - 1) / 2) * R * 1.55, lx = x * long, lz = (z - 0.1) * long, wx = s.x + lx * c + lz * q, wz = s.z - lx * q + lz * c;
      const g = 0.24 * Math.tanh(((s.relief.height(wx, wz) - zero) / long) * 5), under = Math.hypot(x, z - 0.1) < 0.05;
      let ring: THREE.Color | null = null;
      for (let k = 0; k < s.places.length && k < 4; k++) if (Math.abs(Math.hypot(s.places[k].x - wx, s.places[k].z - wz) - Math.max(5, long * 0.12)) < long * 0.05) ring = s.places[k].kind === 'target' ? aim : base;
      o.position.set(x, g + (ring ? 0.03 : 0), z);
      o.updateMatrix();
      pins.setMatrixAt(i, o.matrix);
      col.copy(ring ?? (under ? white : col.copy(cool).lerp(hot, clamp(g * 3 + 0.3, 0, 1)))).toArray(hue.array, i * 3);
    }
    pins.instanceMatrix.needsUpdate = hue.needsUpdate = true;
  });
  const ship = mini(d, 'bulldog', 0.26, 1.5), beam = d.mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 6), flat(d.c2, 0.8), [0, 0, -1.62]);
  d.add(ship);
  d.on((s) => {
    const y = -0.68 + tall(s.h) * 0.75;
    ship.position.set(0, y, -1.62);
    beam.position.y = (y - 0.7) / 2;
    beam.scale.y = y + 0.701;
    beam.material.color.set(GRADE[s.grade.slope]);
  });
  const block = (g: THREE.BufferGeometry, p: P3, on: (s: S) => number, color: (s: S) => string) => {
    const c = d.mesh(g, flat('#ffffff'), p);
    d.on((s) => {
      c.material.color.set(color(s));
      c.material.lit = 0.07 + clamp(on(s), 0, 1) * 1.1;
    });
  };
  for (let i = 0; i < 8; i++) {
    block(new THREE.CylinderGeometry(0.075, 0.075, 0.09, 6), [1.2, -0.55 + i * 0.105, -1.6], (s) => s.fuel * 8 - i, (s) => (s.grade.fuel === 2 ? '#ff2a1a' : '#ff6a12'));
    block(new THREE.BoxGeometry(0.2 + i * 0.012, 0.07, 0.03), [-1.2, -0.55 + i * 0.105, -1.6], (s) => (s.dead ? 0 : s.down / s.legs - i), (s) => (s.grade.down === 2 ? '#ff2a1a' : s.grade.down ? '#ff9a3c' : '#8dffb8'));
  }
  const need = d.mesh(new THREE.BoxGeometry(0.22, 0.012, 0.012), flat('#ffffff'), [1.2, 0, -1.5]);
  d.on((s) => (need.position.y = -0.6 + s.leave * 0.84));
  d.num('FUEL', (s) => pct(s.fuel), [0.92, 0.24, -1.6], 0.34, { unit: '%', grade: by('fuel') });
  d.num('DOWN', down, [-0.9, 0.24, -1.6], 0.34, { unit: 'm/s', grade: by('down') });
  d.num('HEIGHT', high, [0.42, -0.06, -1.6], 0.42, { unit: 'metres' });
  d.note([DRIFT, LEAN, SLOPE], [-0.78, -0.1, -1.55], 0.36);
  ways(d, [[0, 0.52, -1.8], [-0.56, 0.52, -1.8], [0.56, 0.52, -1.8]]);
  return d;
}

/** Rings of light all round the pilot. */
function scout(): D {
  const d: D = new Deck('#ff4a5a', '#ffd0a0', 0x8e1d1d), low = std(0x18090b, 0.5, 0.3);
  for (const x of [-1, 1]) {
    d.tube([[x * 0.1, 1.3, -2.4], [x * 1.0, 0.75, -2], [x * 1.9, -0.6, -1.4]], 0.045);
    d.tube([[x * 2.4, -0.55, -1.6], [x * 1.2, -0.9, -1.55], [x * 0.35, -1.0, -1.5]], 0.13, low);
    d.tube([[x * 2.4, -0.42, -1.6], [x * 1.2, -0.77, -1.53], [x * 0.35, -0.87, -1.45]], 0.008, d.seam);
  }
  const o = d.add(new THREE.Group(), [0, -0.05, -1.7]);
  d.gauge(fast, { r0: 0.74, r1: 0.8, from: Math.PI * 0.96, a: -Math.PI * 0.42, segs: 48, grade: by('down') }, o);
  d.gauge((s) => s.push, { r0: 0.74, r1: 0.8, from: Math.PI * 1.04, a: Math.PI * 0.42, segs: 48 }, o);
  d.gauge((s) => tall(s.h), { r0: 0.74, r1: 0.8, from: Math.PI * 0.04, a: Math.PI * 0.42, segs: 48, color: d.c2 }, o);
  d.gauge(fuel, { r0: 0.74, r1: 0.8, from: -Math.PI * 0.04, a: -Math.PI * 0.42, segs: 48, color: '#ffffff', k: 0.8, grade: by('fuel'), mark: home }, o);
  // The lean as a turning hoop with a gate: she goes on leaning until the gate is brought back.
  const hoop = d.add(new THREE.Group(), [0, 0, 0], null, o);
  for (const x of [-1, 1]) d.ring(0.64, 0.008, d.c1, undefined, [0, 0, x > 0 ? -Math.PI * 0.36 : Math.PI * 0.64], hoop, 1, Math.PI * 0.72);
  const spin = d.gauge((s) => (s.dead ? 0 : Math.abs(s.spinR)), { r0: 0.55, r1: 0.6, from: Math.PI / 2, a: -Math.PI / 2, segs: 24, color: '#ffffff' }, o);
  // Leaning ahead or back it tips the same way.
  const nod = d.mesh(new THREE.PlaneGeometry(1.1, 0.004), flat(d.c1, 0.8), undefined, null, hoop);
  d.on((s) => {
    hoop.rotation.z = s.dead ? 0 : -s.tiltR;
    nod.position.y = s.dead ? 0 : clamp(s.tiltF, -0.6, 0.6) * 0.8;
    spin.scale.x = s.spinR < 0 ? -1 : 1;
  });
  // Where she drifts, with its trail.
  const past: [number, number][] = [], trail = Array.from({ length: 24 }, (_, i) => d.mesh(new THREE.CircleGeometry(0.018 * (1 - i / 28), 14), flat(d.c2, 1 - i / 25), undefined, null, o));
  let wait = 0;
  d.on((s, dt) => {
    if ((wait += dt) < 0.05) return;
    wait = 0;
    past.unshift([clamp((s.dead ? 0 : s.right) * 0.09, -0.45, 0.45), clamp((s.dead ? 0 : s.ahead) * 0.09, -0.45, 0.45)]);
    past.length = Math.min(past.length, 24);
    trail.forEach((q, i) => {
      q.visible = !!past[i];
      if (past[i]) q.position.set(past[i][0], past[i][1], 0);
    });
    for (const q of trail) q.material.color.set(s.grade.side ? GRADE[s.grade.side] : d.c2);
  });
  d.ring(0.12, 0.003, d.c1, undefined, null, o, 0.7);
  land(d, 0.34, [0, -0.72, -1.45], { ship: mini(d, 'scout', 0.13), up: 0.3 });
  d.num('DOWN', down, [-1.08, 0.2, -1.7], 0.36, { unit: 'm/s', r: [0, 0.3, 0], grade: by('down') });
  d.num('PUSH', (s) => pct(s.push), [-1.08, -0.3, -1.7], 0.3, { unit: '%', r: [0, 0.3, 0] });
  d.num('HEIGHT', high, [1.1, 0.2, -1.7], 0.38, { unit: 'metres', r: [0, -0.3, 0] });
  d.num('FUEL', (s) => pct(s.fuel), [1.08, -0.3, -1.7], 0.3, { unit: '%', r: [0, -0.3, 0], grade: by('fuel') });
  const way = (s: S): string => {
    if (s.dead || Math.hypot(s.spinR, s.spinF) < 0.03) return '•';
    return Math.abs(s.spinR) > Math.abs(s.spinF) ? (s.spinR > 0 ? '›' : '‹') : s.spinF > 0 ? '⌃' : '⌄';
  };
  d.num('LEANING', way, [0, 0.36, -1.7], 0.24);
  d.note([DRIFT, LEAN, SLOPE], [-0.66, -0.62, -1.4], 0.3);
  ways(d, [[0, 0.16, -1.8], [-0.36, -0.26, -1.8], [0.36, -0.26, -1.8]], 0.26);
  return d;
}

/** White, calm and round: water, glass and a heartbeat for each aboard. */
function crew(): D {
  const d: D = new Deck('#2fe0b4', '#6fb8ff', 0x9fb0ae);
  d.hard(new THREE.TorusGeometry(1.55, 0.16, 20, 90), d.shell, [0, 0.12, -1.95]).scale.y = 0.66;
  d.hard(new THREE.TorusGeometry(1.42, 0.008, 8, 120), d.seam, [0, 0.12, -1.86]).scale.y = 0.66;
  d.slab([[-2.2, -1.2], [-1.4, -1.75], [0, -1.95], [1.4, -1.75], [2.2, -1.2], [2.2, 0], [-2.2, 0]], -0.72, 0.1, std(0x5c6a6b, 0.3, 0.35));
  // A glass ball half full: the water in it stays level while the ship leans.
  const r = 0.27, u = { c: { value: new THREE.Color(d.c1) }, d: { value: new THREE.Color(d.c2) }, up: { value: V(0, 1, 0) }, r: { value: r } }, orb = d.add(new THREE.Group(), [0, -0.36, -1.5]);
  d.mesh(new THREE.SphereGeometry(r, 40, 28), holo('#e8f2ff', 0.45, 0.01), undefined, null, orb);
  d.mesh(new THREE.SphereGeometry(r * 0.93, 40, 28), lightMat(u, AT_NV, `${NOISE}uniform vec3 c,d,up;uniform float r;varying vec3 l,n,v,p;void main(){float h=dot(l,up)/r+sin(l.x/r*7.+time*2.)*.02;float e=smoothstep(.05,0.,abs(h));float w=step(h,0.);gl_FragColor=vec4((c*w*(.1+fbm(l/r*3.+time*.2)*.3)+d*e*.7)*mix(.5,1.,bold),1.);`, { side: THREE.FrontSide }), undefined, null, orb);
  d.ring(r * 1.12, r * 0.02, d.c1, undefined, null, orb);
  d.on((s) => (s.dead ? u.up.value.set(0, 1, 0) : u.up.value.set(Math.sin(s.tiltR), 1, -Math.sin(s.tiltF)).normalize()));
  land(d, 0.42, [-0.86, -0.64, -1.45], { ship: mini(d, 'crew', 0.12), up: 0.34 });
  d.gauge(fast, { r0: 0.36, r1: 0.39, from: Math.PI * 1.25, a: -Math.PI * 1.5, segs: 0, p: [0, -0.36, -1.5], grade: by('down') });
  // Those aboard, each with a heartbeat; an empty seat is a faint one.
  const beat = 'uniform vec3 c;uniform float o,on;varying vec2 u;void main(){float f=fract(u.x*2.-time*.9-o);float a=(f-.5)*26.,b=(f-.58)*26.;float y=.5+on*.4*(exp(-a*a)-.45*exp(-b*b));gl_FragColor=vec4(c*smoothstep(.09,0.,abs(u.y-y))*(.25+on*1.15),1.);';
  for (let i = 0; i < 4; i++) {
    const x = 0.56 + i * 0.2, z = -1.46 + i * 0.04, body = holo(d.c2, 1.6, 0.25), h = { c: { value: new THREE.Color(d.c1) }, o: { value: i * 0.31 }, on: { value: 1 } };
    d.mesh(new THREE.CapsuleGeometry(0.035, 0.09, 6, 16), body, [x, -0.5, z]);
    d.mesh(new THREE.SphereGeometry(0.036, 16, 12), body, [x, -0.37, z]);
    d.mesh(new THREE.PlaneGeometry(0.18, 0.1), lightMat(h, AT_UV, beat), [x, -0.25, z]);
    d.on((s) => {
      h.on.value = i < s.aboard ? 1 : 0;
      body.uniforms.k.value = i < s.aboard ? 1.6 : 0.35;
    });
  }
  d.num('ABOARD', (s) => `${s.aboard} of ${s.seats}`, [0.88, -0.08, -1.5], 0.34);
  d.num('HEIGHT', high, [-0.44, 0.02, -1.6], 0.32, { unit: 'metres' });
  d.num('DOWN', down, [0, 0.13, -1.6], 0.3, { unit: 'm/s', grade: by('down') });
  d.num('DRIFT', drift, [0.44, 0.02, -1.6], 0.3, { unit: 'm/s', grade: by('side') });
  d.gauge(fuel, { r0: 0.44, r1: 0.47, from: Math.PI * 1.22, a: Math.PI * 0.56, segs: 30, color: d.c2, p: [0, -0.36, -1.5], grade: by('fuel'), mark: home });
  d.num('FUEL', (s) => pct(s.fuel), [0.36, -0.68, -1.35], 0.22, { unit: '%', grade: by('fuel') });
  d.note([LEAN, SLOPE], [-0.34, -0.68, -1.3], 0.24);
  ways(d, [[0, 0.5, -1.8], [-0.54, 0.42, -1.8], [0.54, 0.42, -1.8]]);
  return d;
}

/** The load is the instrument: the ship in light, and what hangs in her. */
function hauler(): D {
  const d: D = new Deck('#ffc02e', '#4cc4ff', 0x6b4a10);
  d.slab([[-2.4, -1.5], [-0.9, -1.9], [0.9, -1.9], [2.4, -1.5], [2.4, -0.2], [-2.4, -0.2]], -0.74, 0.14);
  d.hard(new THREE.BoxGeometry(5, 0.2, 0.3), d.shell, [0, 1.0, -1.95]);
  for (const x of [-1, 0, 1]) d.hard(new THREE.BoxGeometry(0.09, 2, 0.12), d.shell, [x * 1.25, 0.1, -2.05], [0, 0, x * -0.1]);
  d.hard(new THREE.BoxGeometry(3.6, 0.012, 0.012), d.seam, [0, -0.7, -1.3]);
  land(d, 0.5, [0, -0.66, -1.6], { up: 0.02, lines: 0.7 });
  const ship = d.add(mini(d, 'hauler', 0.56, 0.6), [0, -0.5, -1.6]), hang = d.add(new THREE.Group(), [0, 0.02, 0], null, ship), boxes: { uniforms: Record<string, THREE.IUniform> }[] = [];
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const m = holo(d.c2, 0.9, 0.22);
    boxes.push(m);
    d.mesh(new THREE.BoxGeometry(0.1, 0.13, 0.1), m, [x * 0.09, 0.02, z * 0.09], null, hang);
    d.mesh(new THREE.BoxGeometry(0.004, 0.14, 0.004), flat(d.c2), [x * 0.09, 0.15, z * 0.09], null, hang);
  }
  hang.position.y = 0.2;
  const sw = d.add(new THREE.Group(), [0, 0.55, -1.7]), bob = d.dot(0.03, d.c2, undefined, sw);
  d.ring(0.62, 0.004, d.c1, undefined, [0, 0, Math.PI * 1.5 - 0.8], sw, 0.6, 1.6);
  d.ring(0.62, 0.012, '#4fd27a', undefined, [0, 0, Math.PI * 1.5 - 0.12], sw, 1, 0.24);
  const how = (s: S): number => Math.hypot(s.load.r, s.load.f) * s.load.share;
  d.on((s) => {
    const a = clamp(s.load.r * s.load.share * 1.4, -0.8, 0.8);
    bob.position.set(Math.sin(a) * 0.62, -Math.cos(a) * 0.62, 0);
    bob.material.color.set(Math.abs(a) > 0.35 ? '#ff5a48' : Math.abs(a) > 0.12 ? '#ffb347' : '#8dffb8');
    hang.rotation.set(-clamp(s.load.f * 0.8, -0.8, 0.8), 0, clamp(s.load.r * 0.8, -0.8, 0.8));
    for (const b of boxes) b.uniforms.k.value = 0.15 + 0.9 * s.load.share;
  });
  const swings = (s: S): string => {
    if (!s.load.share) return 'empty';
    if (how(s) < 0.06) return 'still';
    return Math.abs(s.load.r) > Math.abs(s.load.f) ? (s.load.r > 0 ? '› › ›' : '‹ ‹ ‹') : s.load.f > 0 ? 'ahead' : 'back';
  };
  d.num('LOAD SWINGS', swings, [0, 0.2, -1.7], 0.32, { grade: (s) => (how(s) > 0.4 ? 2 : how(s) > 0.15 ? 1 : 0) });
  d.gauge((s) => tall(s.h), { a: 0, w: 0.13, h: 1, segs: 24, k: 0.75, p: [-1.32, -0.14, -1.75], r: [0, 0.35, 0] });
  d.num('HEIGHT', high, [-0.92, 0.02, -1.6], 0.5, { unit: 'metres', r: [0, 0.25, 0] });
  d.gauge(fast, { a: 0, w: 0.13, h: 1, segs: 24, k: 0.75, p: [1.32, -0.14, -1.75], r: [0, -0.35, 0], grade: by('down') });
  d.num('DOWN', down, [0.92, 0.02, -1.6], 0.5, { unit: 'm/s', r: [0, -0.25, 0], grade: by('down') });
  // One ring for each engine: one that lifts a leaning side burns a little more.
  for (let i = 0; i < 4; i++) d.gauge((s) => s.push * (0.94 + clamp((i % 2 ? 1 : -1) * s.spinR + (i > 1 ? -1 : 1) * s.spinF, -1, 1) * 0.12), { r0: 0.05, r1: 0.08, a: -TAU, from: Math.PI / 2, segs: 12, p: [-0.98 + (i % 2) * 0.22, -0.36 - Math.floor(i / 2) * 0.2, -1.5], color: d.c2 });
  d.num('4 ENGINES', (s) => pct(s.push), [-0.86, -0.2, -1.5], 0.2);
  d.flask(fuel, 0.07, 0.42, [0.92, -0.42, -1.5], d.c1, [0, 0, -Math.PI / 2], { mark: home, grade: by('fuel') });
  d.num('FUEL', (s) => pct(s.fuel), [0.92, -0.27, -1.5], 0.2, { unit: '%', grade: by('fuel') });
  d.note([DRIFT, LEAN, SLOPE], [0.88, -0.62, -1.4], 0.34);
  ways(d, [[0, 0.62, -1.85], [-0.55, 0.6, -1.85], [0.55, 0.6, -1.85]]);
  return d;
}

/** Each shuttle's dashboard. */
export const SHUTTLE_DECKS: Record<ShipId, () => D> = { basic: pioneer, scout, needle, crew, bulldog, hauler };
