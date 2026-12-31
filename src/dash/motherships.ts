import * as THREE from 'three';
import type { HullId } from '../data/ships';
import { buildMothership } from '../space/models';
import { Deck, LAYFLAT, type NoteRow } from './deck';
import { clamp, flat, holo, lightMat, likeness, NOISE, V, type P3 } from './light';
import type { Grade, HerSeen } from './seen';
import { STATION_ID } from '../space/system';
import { worlds } from './worlds';

type S = HerSeen;
type D = Deck<S>;

const clock = (s: number): string => (Number.isFinite(s) ? `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}` : '–');
const slow = (k: number): boolean => Math.abs(k) < 1;
const quick = (k: number): string => (slow(k) ? String(Math.round(k * 1000)) : k.toFixed(2));
const unit = (k: number): string => (slow(k) ? 'm/s' : 'km/s');
const pct = (v: number): string => String(Math.round(v * 100));
const km = (d: number): string => (d < 10 ? d.toFixed(1) : String(Math.round(d)));
/** Under what it takes to be caught there, or time to brake. */
const late = (s: S): Grade => (s.brake < 0 ? 2 : s.brake < 15 ? 1 : 0);
const dry = (s: S): Grade => (s.fuel < 0.07 ? 2 : s.fuel < 0.15 ? 1 : 0);
const hot = (s: S): Grade => (s.hot ? 2 : s.heat > 0.75 ? 1 : 0);

const closing = (d: D, p: P3, size: number, r: P3 | null = null, to?: THREE.Object3D): void => void d.num('CLOSING', (s) => quick(s.closing), p, size, { unit: (s) => unit(s.closing), r, grade: (s) => (s.closing > s.under && s.far < 6 ? 1 : 0) }, to);
const toGo = (d: D, p: P3, size: number, r: P3 | null = null): void => void d.num('TO GO', (s) => km(s.far), p, size, { unit: 'km', r });
const brake = (d: D, p: P3, size: number, r: P3 | null = null): void => void d.num('BRAKE IN', (s) => (s.brake < 0 ? 'now' : clock(s.brake)), p, size, { r, grade: late });
const fuel = (d: D, p: P3, size: number, r: P3 | null = null): void => void d.num('FUEL', (s) => pct(s.fuel), p, size, { unit: '%', r, grade: dry });
const target = (d: D, p: P3, w: number, r: P3 | null = null): void => void d.say((s) => `▸ ${s.to.id === STATION_ID ? 'The station' : s.to.name}`, p, w, d.c2, r);

const WAY: readonly NoteRow<S>[] = [
  ['Passes', (s) => (s.hit ? 'hits!' : s.dead ? 'on it' : s.pass < Infinity ? `${km(s.pass)} km` : '–'), (s) => (s.hit ? 2 : s.on ? 0 : 1)],
  ['In', (s) => clock(s.at)],
  ['Caught at', (s) => `${Math.round(s.under * 1000)} m/s`],
];
const HER: readonly NoteRow<S>[] = [
  ['Cargo', (s) => `${Math.round(s.cargoT)} / ${Math.round(s.y.frame.hold / 1000)} t`],
  ['Weight', (s) => `${Math.round(s.weight)} t`],
  ['Push', (s) => `${(s.y.push * 1000).toFixed(1)} m/s²`],
  ['Fuel for', (s) => `${s.reach.toFixed(1)} km/s`],
  ['Time', (s) => `×${s.warp}`],
];

/** Herself in light, turning as she turns, her engine burning. */
function mini(d: D, id: HullId, size: number, k = 1.1): THREE.Group {
  const o = d.shape(likeness(buildMothership(id).hull), size, true, d.c1, k), fire = d.mesh(new THREE.ConeGeometry(size * 0.05, size * 0.3, 16, 1, true).rotateX(Math.PI / 2).translate(0, 0, size * 0.15), flat(d.c2, 0.9), [0, 0, size * 0.48], null, o);
  o.rotation.order = 'YXZ';
  d.on((s) => {
    fire.visible = s.push > 0.04;
    fire.scale.z = 0.3 + s.push * 0.8 + 0.05 * Math.sin(s.t * 47);
    o.rotation.x = clamp(s.pitch * 1.5, -0.6, 0.6);
    o.rotation.z = clamp(s.yaw * 1.5, -0.6, 0.6);
  });
  return o;
}
const hand = (s: S): readonly [number, number, number] => [clamp(-s.yaw * 6, -1, 1), clamp(s.pitch * 6, -1, 1), Math.max(s.push, s.back)];

/** The worlds themselves hang in a well before you, and eight tanks stand beside it. */
function standard(id: 'standard' | 'freighter'): D {
  const tail = id === 'freighter', d: D = tail ? new Deck('#3ce0b0', '#ffb347', 0x4d6b68) : new Deck('#6fb8ff', '#ffc36a', 0xcfd6df);
  d.hard(new THREE.CylinderGeometry(1.1, 0.8, 0.55, 72), d.dark, [0, -1.05, -2]);
  for (const r of [1.1, 0.72]) d.hard(new THREE.TorusGeometry(r, 0.03, 10, 100), d.shell, [0, -0.77, -2], LAYFLAT);
  d.hard(new THREE.TorusGeometry(1.03, 0.008, 8, 100), d.seam, [0, -0.755, -2], LAYFLAT);
  for (const x of [-1, 1]) {
    d.tube([[x * 1.5, 1.3, -2.3], [x * 1.95, 0.2, -2.2], [x * 1.7, -1.2, -1.9]], 0.08);
    d.tube([[x * 1.46, 1.3, -2.24], [x * 1.89, 0.2, -2.12], [x * 1.64, -1.2, -1.82]], 0.006, d.seam);
    d.slab([[x * 0.95, -1.75], [x * 2.6, -2], [x * 2.6, -0.8], [x * 1.1, -0.9]], -0.8, 0.1);
  }
  worlds(d, 0.86, [0, -0.5, -1.95], 0.3);
  d.gauge((s) => s.left, { r0: 0.95, r1: 1.0, from: Math.PI * 0.8, a: -Math.PI * 1.6, segs: 70, p: [0, -0.73, -2], r: LAYFLAT, color: d.c2 });
  target(d, [0, -0.04, -2.1], 0.9);
  d.add(mini(d, id, 0.5), [-1.18, -0.56, -1.6], [0, 0.7, 0]);
  closing(d, [-1.08, 0.24, -1.7], 0.38, [0, 0.2, 0]);
  brake(d, [-0.56, 0.02, -1.8], 0.34, [0, 0.15, 0]);
  toGo(d, [1.08, 0.24, -1.7], 0.38, [0, -0.2, 0]);
  for (let i = 0; i < 8; i++) d.flask((s) => clamp(s.fuel * 8 - i, 0, 1), 0.026, 0.17, [0.8 + i * 0.07, -0.42, -1.6 + i * 0.02], d.c2, null, { grade: dry });
  fuel(d, [0.56, 0.02, -1.8], 0.3, [0, -0.15, 0]);
  d.note(tail ? [...WAY, ['Tail', (s) => `${Math.abs((s.tail * 180) / Math.PI).toFixed(0)}° ${Math.abs(s.tail) < 0.02 ? '' : s.tail > 0 ? 'left' : 'right'}`, (s) => (Math.abs(s.tail) > 0.12 ? 1 : 0)]] : WAY, [1.08, -0.06, -1.65], 0.42, [0, -0.15, 0]);
  d.note(HER, [-1.12, -0.13, -1.7], 0.42, [0, 0.15, 0]);
  d.touch([0, -0.66, -1.1], 0.09, hand);
  return d;
}

/** A tunnel of light through space, and the heat of her heart all round it. */
function clipper(): D {
  const d: D = new Deck('#48e6ff', '#ff5ad0', 0x10151f);
  d.hard(new THREE.TorusGeometry(1.5, 0.1, 12, 6), d.shell, [0, 0, -1.7]).scale.set(1.12, 0.72, 1);
  d.hard(new THREE.TorusGeometry(1.4, 0.007, 8, 6), d.seam, [0, 0, -1.62]).scale.set(1.12, 0.72, 1);
  d.tube([[-2, -0.7, -1.5], [-0.7, -0.92, -1.5], [0, -0.95, -1.5], [0.7, -0.92, -1.5], [2, -0.7, -1.5]], 0.1, d.dark);
  // It rushes by as fast as she closes in, and stands when she does.
  const hoops = Array.from({ length: 9 }, () => d.ring(1.7, 0.006, d.c1, undefined, null, undefined, 0.5));
  let gone = 0;
  d.on((s, dt) => {
    gone = (gone + dt * Math.sign(s.closing) * Math.min(9, Math.log1p(Math.abs(s.closing) * 20) * 2.2) + 900) % 2;
    hoops.forEach((h, i) => {
      h.position.set(0, 0.42, -2.6 - i * 2 + gone);
      h.rotation.z = i * 0.2;
      h.material.lit = 0.55 * clamp(1 - i / 9, 0, 1) * clamp((-1.9 - h.position.z) / 1.4, 0, 1);
    });
  });
  const u = { h: { value: 0 }, off: { value: 0 }, a: { value: new THREE.Color(d.c1) }, b: { value: new THREE.Color('#ff3b2f') } };
  d.on((s) => {
    u.h.value = s.heat;
    u.off.value = s.hot ? 1 : 0;
  });
  d.mesh(new THREE.RingGeometry(0.66, 0.9, 120, 1), lightMat(u, 'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);',
    `${NOISE}uniform float h,off;uniform vec3 a,b;varying vec2 q;void main(){float r=length(q);float f=fbm(vec3(q*9.,time*1.4));float edge=.67+h*.17*f*1.6;float on=smoothstep(edge+.03,edge,r);vec3 c=mix(mix(a,vec3(1.,.1,.55),smoothstep(.15,.6,h)),b,max(off,smoothstep(.6,.95,h)));
    gl_FragColor=vec4(c*on*(.12+f*.42)*(1.-off*.5*(.5+.5*sin(time*9.)))+c*smoothstep(.006,0.,abs(r-.665))*.9,1.);`), [0, 0.03, -1.6]);
  worlds(d, 0.36, [0, -0.6, -1.35], 0.35);
  target(d, [0, -0.3, -1.5], 0.55);
  closing(d, [0, -0.13, -1.55], 0.36);
  d.num('HEAT', (s) => (s.hot ? 'cooling' : pct(s.heat)), [-1.12, 0.22, -1.6], 0.38, { unit: '%', grade: hot, r: [0, 0.25, 0] });
  brake(d, [-1.12, -0.06, -1.6], 0.3, [0, 0.25, 0]);
  toGo(d, [1.12, 0.22, -1.6], 0.38, [0, -0.25, 0]);
  fuel(d, [1.12, -0.06, -1.6], 0.3, [0, -0.25, 0]);
  d.gauge((s) => s.push, { a: 0, w: 0.035, h: 0.5, segs: 0, p: [-0.68, -0.54, -1.4], r: [0, 0, 0.5], color: d.c2 });
  d.gauge((s) => s.fuel, { a: 0, w: 0.035, h: 0.5, segs: 0, p: [0.68, -0.54, -1.4], r: [0, 0, -0.5], grade: dry });
  d.note(HER, [-1.2, -0.42, -1.55], 0.42, [0, 0.15, 0]);
  d.note(WAY, [1.2, -0.36, -1.55], 0.42, [0, -0.15, 0]);
  return d;
}

/** Her reactor stands in the middle of the bridge, and the rings round it are the gauges. */
function ox(): D {
  const d: D = new Deck('#ff8a2a', '#ffe9b0', 0x4a4f4c);
  for (const x of [-1, 1]) {
    d.hard(new THREE.BoxGeometry(0.5, 2.6, 0.4), d.shell, [x * 1.95, 0, -2.1], [0, x * -0.3, x * -0.1]);
    d.hard(new THREE.BoxGeometry(1.1, 0.35, 0.9), d.dark, [x * 1.35, -1.0, -1.6], [0.1, x * -0.25, 0]);
    d.hard(new THREE.BoxGeometry(0.014, 1.5, 0.014), d.seam, [x * 1.66, 0.05, -1.95], [0, 0, x * -0.1]);
  }
  d.hard(new THREE.BoxGeometry(4.4, 0.35, 0.4), d.shell, [0, 1.12, -2.1]);
  d.hard(new THREE.BoxGeometry(3, 0.014, 0.014), d.seam, [0, 0.94, -1.9]);
  d.hard(new THREE.CylinderGeometry(0.34, 0.5, 0.3, 8), d.shell, [0, -1.0, -1.75]);
  const u = { p: { value: 0 }, c: { value: new THREE.Color(d.c1) } };
  d.on((s) => (u.p.value = Math.max(s.push, s.back)));
  d.mesh(new THREE.SphereGeometry(0.2, 48, 32), lightMat(u,
    `varying vec3 n,v,l;uniform float p,time;${NOISE}void main(){l=position;float f=fbm(position*9.+time*.8);vec3 q=position*(1.+(f-.45)*(.25+p*.8));vec4 m=modelViewMatrix*vec4(q,1.);n=normalize(normalMatrix*normal);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;`,
    `${NOISE}uniform vec3 c;uniform float p;varying vec3 n,v,l;void main(){float f=fbm(l*14.+vec3(0.,time*1.2,0.));float e=pow(max(0.,1.-abs(dot(normalize(n),normalize(v)))),1.5);gl_FragColor=vec4(c*(f*f*(.5+p*.55)+e*.3)+vec3(1.,.8,.5)*pow(max(0.,f),4.)*(.3+p*.6),1.);`,
    { side: THREE.FrontSide }), [0, -0.36, -1.7]);
  d.mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.8, 40, 1, true), holo('#dfe8ff', 0.5, 0.01), [0, -0.42, -1.7]);
  const thick = (get: (s: S) => number, y: number, r: number, color: string, grade?: (s: S) => Grade) => d.gauge(get, { r0: r, r1: r + 0.1, from: Math.PI * 0.98, a: Math.PI * 1.04, segs: 18, color, grade, p: [0, y, -1.7], r: LAYFLAT });
  // Each full is: caught no more, a full tank, the whole way still to go.
  thick((s) => clamp(s.speed / Math.max(0.1, s.under * 6), 0, 1), -0.62, 0.5, d.c1);
  thick((s) => s.fuel, -0.66, 0.66, d.c2, dry);
  thick((s) => s.left, -0.7, 0.82, '#ff4a2a');
  closing(d, [-1.1, 0.32, -1.65], 0.42, [0, 0.25, 0]);
  toGo(d, [1.1, 0.32, -1.65], 0.42, [0, -0.25, 0]);
  brake(d, [-0.5, 0.05, -1.75], 0.3);
  fuel(d, [0.5, 0.05, -1.75], 0.3);
  target(d, [0, 0.0, -1.8], 0.6);
  // Her two ways to push, as strong as each other.
  for (const [x, get, name] of [[-1, (s: S) => s.push, 'AHEAD'], [1, (s: S) => s.back, 'BACK']] as const) {
    const lit = new THREE.Color(x < 0 ? '#ffb347' : '#59c8ff');
    for (let i = 0; i < 6; i++) {
      const a = d.mesh(new THREE.ConeGeometry(0.06, 0.06, 3), flat(lit), [x * 0.62, x < 0 ? -0.5 + i * 0.065 : -0.17 - i * 0.065, -1.5], x > 0 ? [Math.PI, 0, 0] : null);
      d.on((s) => (a.material.lit = 0.12 + clamp(get(s) * 6 - i, 0, 1) * 1.1));
    }
    d.num(name, (s) => pct(get(s)), [x * 0.8, -0.36, -1.5], 0.24, { unit: '%' });
  }
  worlds(d, 0.28, [1.02, -0.54, -1.4], 0.5);
  d.note(HER, [-1.2, -0.05, -1.6], 0.42, [0, 0.15, 0]);
  d.note(WAY, [1.18, 0.02, -1.6], 0.42, [0, -0.15, 0]);
  return d;
}

/** From her tower you look over her own deck, and every place on it says who stands there. */
function carrier(): D {
  const d: D = new Deck('#5aa2ff', '#7dffb0', 0x27364a), k = 0.05, at = (x: number, y: number, z: number): P3 => [(x - 14) * k, (y - 27) * k, (z - 24) * k];
  // Her deck as it is built, her own size left out; what is over and behind the eye is cut away.
  const her = buildMothership('carrier'), body = her.hull, cut = [new THREE.Plane(V(0, 0, -1), -0.75)];
  body.scale.setScalar(k);
  body.position.set(...at(0, 0, 0));
  body.traverse((m) => {
    if (m instanceof THREE.Mesh) (m.material as THREE.Material).clippingPlanes = cut;
  });
  her.flame.visible = false;
  d.cab.add(body);
  d.tube([[-2, -0.74, -1.25], [0, -0.84, -1.2], [2, -0.74, -1.25]], 0.09, d.dark);
  d.tube([[-2, -0.65, -1.23], [0, -0.75, -1.17], [2, -0.65, -1.23]], 0.006, d.seam);
  for (const x of [-1, 1]) d.tube([[x * 1.25, 1.2, -1.7], [x * 1.6, 0.2, -1.6], [x * 1.45, -1.1, -1.4]], 0.05);
  // Only inside, where her deck is; from outside you see it itself.
  const spots = d.add(new THREE.Group());
  [[-15, -24], [15, -24], [-16.5, 0], [16.5, 0], [-17, 24]].forEach(([x, z], i) => {
    const p = at(x, 6.6, z), there = (s: S): boolean => i < s.shuttles;
    d.on((s) => (her.bays[i].visible = there(s)));
    if (p[2] > -0.75) return;
    const ring = d.ring(0.33, 0.007, d.c2, p, [Math.PI / 2, 0, 0], spots), pillar = d.mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.35, 40, 1, true), holo(d.c2, 0.7, 0.03), [p[0], p[1] + 0.17, p[2]], null, spots);
    d.on((s) => {
      const c = there(s) ? d.c2 : i < s.places ? '#ffb347' : '#5a6478';
      ring.material.color.set(c);
      (pillar.material.uniforms.c.value as THREE.Color).set(c);
      pillar.material.uniforms.k.value = there(s) ? 0.7 : 0.3;
    });
    // The nearest are seen from above: their light says it.
    if (p[2] < -1.8) d.num('PLACE ' + (i + 1), (s) => (there(s) ? 'home' : 'empty'), [p[0], p[1] + 0.5, p[2]], 0.36, { grade: (s) => (there(s) ? 0 : 1) }, spots);
  });
  d.on(() => (spots.visible = d.cab.parent !== null));
  worlds(d, 0.25, [0.56, -0.5, -1.2], 0.5);
  target(d, [0, -0.17, -1.35], 0.5);
  closing(d, [-1.05, 0.32, -1.6], 0.42, [0, 0.25, 0]);
  toGo(d, [1.02, 0.32, -1.6], 0.42, [0, -0.25, 0]);
  brake(d, [-1.05, 0.06, -1.6], 0.32, [0, 0.25, 0]);
  fuel(d, [1.02, 0.06, -1.6], 0.32, [0, -0.25, 0]);
  d.gauge((s) => s.fuel, { a: 0, w: 0.05, h: 0.8, segs: 28, p: [1.34, 0.08, -1.6], r: [0, -0.3, 0], color: d.c2, grade: dry });
  d.note(HER, [1.08, -0.38, -1.4], 0.38, [0, -0.15, 0]);
  d.note(WAY, [-1.05, -0.17, -1.6], 0.42, [0, 0.15, 0]);
  return d;
}

/** Each mothership's bridge. The Freighter has the Mothership's until her own is chosen. */
export const HER_DECKS: Record<HullId, () => D> = { standard: () => standard('standard'), freighter: () => standard('freighter'), clipper, ox, carrier };
