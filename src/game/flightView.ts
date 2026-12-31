import * as THREE from 'three';
import { puffTexture } from '../render/decorView';
import { jetFade } from '../render/jetFade';
import type { Gate } from '../data/lessons';
import type { Verdict } from './flight';
import type { Flying } from './flying';
import { hullRadiusAt, SHIPS, type ShipId, type ShipShape } from '../data/ships';
import { buildWreck } from './landerModel';
import type { Mark, Wreck } from './shipState';

export const GRADE: Record<Verdict, number> = { safe: 0x4fd27a, hard: 0xffc24f, wreck: 0xff5a4f };
/** Where the small jets point, level: front, back, left, right. */
const JET_OUT = [[0, -1], [0, 1], [-1, 0], [1, 0]] as const;

/**
 * How hard each small jet fires, in that order, for what the ship's spins are doing (Flight.steer). The jets sit near the
 * top, so a lean is started by the one on the far side: the back one tips it ahead, the left one to the right. A turn
 * fires both sides.
 */
export function steerJets(s: Readonly<{ f: number; r: number; y: number }>): [number, number, number, number] {
  const turn = Math.abs(s.y) / 2;
  return [Math.max(0, -s.f), Math.max(0, s.f), Math.max(s.r, turn), Math.max(-s.r, turn)];
}
/** The most engines a ship has. */
const ENGINES = Math.max(...Object.values(SHIPS).map((s) => (s.shape as ShipShape).bells?.length ?? 1));
const JET_FADE = 0.4; // s a shuttle jet takes to die away
/** Points round a level's circle. */
const AROUND = 72;
const PUFFS = 36, PILLARS = 6, PLACE = { target: 0x7ff3ff, base: 0x4fd27a, zone: 0xffd27a } as const;

/**
 * What flying adds to the view (flight design): the engine's flame, the ring where the ship would touch down with its
 * shade, dust blown off the ground, light pillars over the places it can go to, the marks of your bases, and wrecks.
 * All of it is in the scene, shown, while the shaders warm; nothing is made in flight but a wreck, of the lander's stuff.
 */
export class FlightView {
  /** Hung under the lander's nozzle by its owner, before the lander goes into the scene. */
  readonly flame = new THREE.Group();
  private readonly flameParts: THREE.Mesh[] = [];
  /** The small jets near the top of the hull: front, back, left, right. Hung on the lander with the flame. */
  readonly jets = new THREE.Group();
  /** The ship is off the ground under the pilot: the small jets may fire. */
  private aloft = false;
  private readonly ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly shade: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly under = new THREE.Group();
  /** The circle of a simulator's level, and the ring round its middle third, laid over the ground. */
  private readonly circle: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  /** A ring in the air to fly through (ship exams design). */
  private readonly gate: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly pillars: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly marks: THREE.Group[] = [];
  private readonly puffs: { s: THREE.Sprite; x: number; y: number; z: number; vx: number; vz: number; age: number; life: number }[] = [];
  private readonly map = puffTexture();
  private readonly fade = jetFade();
  private wrecks: THREE.Group[] = [];
  /** The fuel the mothership sent: a pod with a light over it; and a fuel maker's hose to the ship. */
  private readonly pod = new THREE.Group();
  private readonly hose: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private hoseKey = '';
  private next = 0;
  private sinceDust = 0;
  private clock = 0;
  private turn = 0;

  constructor(private readonly add: (o: THREE.Object3D, key: string) => void, private readonly remove: (o: THREE.Object3D) => void, dust: number) {
    const basic = (color: number, opacity: number, o: THREE.MeshBasicMaterialParameters = {}) =>
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, ...o });
    const cones = ([[0.5, 3.6, 0x8fc8ff, 0.45], [0.28, 2.2, 0xf4fbff, 0.9]] as const).map(([r, l, c, a]) => {
      const g = new THREE.ConeGeometry(r, l, 12, 1, true);
      g.rotateX(Math.PI);
      g.translate(0, -l / 2, 0);
      return new THREE.Mesh(g, basic(c, a, { blending: THREE.AdditiveBlending, toneMapped: false }));
    });
    // One for each engine a ship may have.
    for (let i = 0; i < ENGINES; i++) {
      const one = new THREE.Group();
      for (const c of cones) {
        const m = c.clone();
        this.flameParts.push(m);
        one.add(m);
      }
      one.visible = !i;
      this.flame.add(one);
    }
    this.flame.position.y = 0.75;
    // The outer flame's look, small. Its base is at the hull and it points out: ahead is -z.
    for (const [x, z] of JET_OUT) {
      const g = new THREE.ConeGeometry(0.125, 1, 8, 1, true);
      g.translate(0, 0.5, 0);
      // Here the wide end is at the hull: the fade is turned over to be bright there.
      const uv = g.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
      const m = new THREE.Mesh(g, basic(0x8fc8ff, 0.9, { map: this.fade, blending: THREE.AdditiveBlending, toneMapped: false }));
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, 0, z));
      this.jets.add(m);
    }
    const flat = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2);
    this.ring = new THREE.Mesh(flat(new THREE.RingGeometry(2.5, 3, 48)), basic(GRADE.safe, 0.85));
    this.shade = new THREE.Mesh(flat(new THREE.CircleGeometry(2.4, 32)), basic(0x000000, 0.45));
    this.under.add(this.shade, this.ring);
    this.under.rotation.order = 'YXZ';
    add(this.under, 'flight-ring');
    const lines = new THREE.BufferGeometry(), at0 = new Float32Array(2 * AROUND * 2 * 3), faces: number[] = [];
    for (let k = 0; k < 2; k++) for (let i = 0; i < AROUND; i++) {
      const o = (k * AROUND + i) * 2, n = (k * AROUND + ((i + 1) % AROUND)) * 2;
      faces.push(o, n, o + 1, n, n + 1, o + 1);
    }
    lines.setAttribute('position', new THREE.BufferAttribute(at0, 3));
    lines.setIndex(faces);
    this.circle = new THREE.Mesh(lines, basic(PLACE.target, 0.8));
    this.circle.frustumCulled = false;
    add(this.circle, 'flight-circle');
    this.gate = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 10, 72), basic(PLACE.target, 0.9));
    this.gate.frustumCulled = false;
    add(this.gate, 'flight-gate');
    for (let i = 0; i < PILLARS; i++) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 200, 8, 1, true), basic(PLACE.target, 0.3));
      p.position.y = 100;
      p.frustumCulled = false;
      this.pillars.push(p);
      add(p, 'flight-pillar');
    }
    for (let i = 0; i < PUFFS; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: dust, map: this.map, transparent: true, depthWrite: false, opacity: 0.4 }));
      this.puffs.push({ s, x: 0, y: 0, z: 0, vx: 0, vz: 0, age: 1, life: 1 });
      add(s, 'flight-dust');
    }
    for (let i = 0; i < 4; i++) {
      // A ring and a bar that points the way the ship faces.
      const g = new THREE.Group(), m = basic(PLACE.base, 0.6);
      g.add(new THREE.Mesh(flat(new THREE.RingGeometry(2.7, 3, 40)), m), new THREE.Mesh(flat(new THREE.PlaneGeometry(0.25, 1.6)).translate(0, 0, -2), m));
      this.marks.push(g);
      add(g, 'flight-mark');
    }
    const solid = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.3 }), white = solid(0xe6e9ef), green = solid(0x3fae6a);
    const at = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
      const o = new THREE.Mesh(g, m);
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      this.pod.add(o);
    };
    at(new THREE.CylinderGeometry(0.55, 0.7, 1.1, 14), white, 0, 0.95, 0);
    at(new THREE.SphereGeometry(0.55, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), green, 0, 1.5, 0);
    at(new THREE.CylinderGeometry(0.72, 0.72, 0.16, 14), green, 0, 0.6, 0);
    for (let i = 0; i < 3; i++) at(new THREE.BoxGeometry(0.12, 0.6, 0.12), white, Math.cos(i * 2.094) * 0.7, 0.28, Math.sin(i * 2.094) * 0.7);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 60, 8, 1, true), basic(PLACE.base, 0.28));
    beam.position.y = 32;
    this.pod.add(beam);
    add(this.pod, 'flight-pod');
    this.hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(), new THREE.Vector3(1, 0, 0)), 32, 0.07, 6), solid(0xc9853c));
    this.hose.castShadow = true;
    this.hose.frustumCulled = false;
    add(this.hose, 'flight-hose');
  }

  /** The flame, the small jets and the ring for the ship that flies. */
  setShip(id: ShipId): void {
    const s = SHIPS[id], [y, k] = s.shape.flame;
    this.flame.position.y = y + 0.05;
    this.flame.scale.setScalar(k);
    const bells = (s.shape as ShipShape).bells ?? [[0, 0]];
    this.flame.children.forEach((o, i) => {
      o.visible = i < bells.length;
      if (bells[i]) o.position.set(bells[i][0] / k, 0, bells[i][1] / k);
    });
    // Just off the skin, where the steering help's thrusters are.
    const high = s.height * 0.8, out = (hullRadiusAt(s.shape, high) ?? 1) + 0.05;
    this.jets.children.forEach((o, i) => o.position.set(JET_OUT[i][0] * out, high, JET_OUT[i][1] * out));
    this.under.children.forEach((o) => o.scale.setScalar(s.footOut / 2));
    this.wide = s.footOut / 2;
  }
  private wide = 1;

  /** Lays a level's circle over the ground at a place, or takes it away. */
  setCircle(c: { x: number; z: number; r: number } | null, floor: (x: number, z: number) => number): void {
    this.circle.visible = !!c;
    if (!c) return;
    const p = this.circle.geometry.getAttribute('position') as THREE.BufferAttribute, wide = Math.max(0.3, c.r * 0.05);
    this.circle.position.set(c.x, floor(c.x, c.z), c.z);
    for (let k = 0; k < 2; k++) for (let i = 0; i < AROUND; i++) for (let j = 0; j < 2; j++) {
      const a = (i / AROUND) * Math.PI * 2, r = k ? c.r / 3 - j * wide * 0.5 : c.r - j * wide, x = Math.cos(a) * r, z = Math.sin(a) * r;
      p.setXYZ((k * AROUND + i) * 2 + j, x, floor(c.x + x, c.z + z) - this.circle.position.y + 0.2, z);
    }
    p.needsUpdate = true;
  }

  /** Hangs a ring in the air over a place, or takes it away. */
  setGate(g: Gate | null, floor: (x: number, z: number) => number): void {
    this.gate.visible = !!g;
    if (!g) return;
    this.gate.position.set(g.x, floor(g.x, g.z) + g.up, g.z);
    this.gate.rotation.y = g.yaw;
    this.gate.scale.setScalar(g.r);
  }

  /** Fires the small jets for what the ship's spins are doing (Flight.steer); after update, which sets the flame. */
  showJets(steer: Readonly<{ f: number; r: number; y: number }>, t: number): void {
    this.jets.visible = this.aloft;
    if (!this.jets.visible) return void this.jetShown.fill(0);
    // The spins come up to speed in a tenth of a second, so each jet dies away over JET_FADE: a tap shows as a puff.
    const power = steerJets(steer), dt = Math.max(0, Math.min(0.1, t - this.jetT)), shown = this.jetShown;
    this.jetT = t;
    this.jets.children.forEach((o, i) => {
      shown[i] = Math.max(power[i], shown[i] - dt / JET_FADE);
      o.visible = shown[i] > 0.05;
      o.scale.setScalar((0.35 + 0.65 * shown[i]) * (0.9 + 0.1 * Math.sin(t * 67 + i * 2) * Math.sin(t * 41)));
    });
  }
  private jetT = 0;
  private readonly jetShown = [0, 0, 0, 0];

  /** Puts the fuel pod at a place, or away. */
  setPod(at: { x: number; y: number; z: number } | null): void {
    this.pod.visible = !!at;
    if (at) this.pod.position.set(at.x, at.y, at.z);
  }

  /** Lays the hose from a maker's reel to the ship, or takes it in; it is made again only when either moved. */
  setHose(a: { x: number; y: number; z: number } | null, b: { x: number; y: number; z: number } | null): void {
    this.hose.visible = !!a && !!b;
    if (!a || !b) return;
    const key = `${a.x} ${a.y} ${a.z} ${b.x} ${b.y} ${b.z}`;
    if (key === this.hoseKey) return;
    this.hoseKey = key;
    const p = (t: number, y: number) => new THREE.Vector3(a.x + (b.x - a.x) * t, y, a.z + (b.z - a.z) * t), low = Math.min(a.y, b.y) - 0.4;
    const curve = new THREE.CatmullRomCurve3([p(0, a.y), p(0.12, low), p(0.5, low - 0.1), p(0.85, low), p(1, b.y)]);
    this.hose.geometry.dispose();
    this.hose.geometry = new THREE.TubeGeometry(curve, 32, 0.07, 6);
  }

  /** The shaders are compiled: everything not in use goes out of sight. */
  warmed(): void {
    this.under.visible = this.circle.visible = this.gate.visible = this.flame.visible = this.jets.visible = false;
    for (const p of this.pillars) p.visible = false;
    for (const p of this.puffs) p.s.visible = false;
    for (const m of this.marks) m.visible = false;
    this.pod.visible = this.hose.visible = false;
  }

  setWrecks(list: readonly Wreck[]): void {
    while (this.wrecks.length > list.length) this.remove(this.wrecks.pop()!);
    list.forEach((w, i) => {
      const had = this.wrecks[i];
      if (had && had.userData.ship !== w.ship) this.remove(had);
      const g = had && had.userData.ship === w.ship ? had : (this.wrecks[i] = buildWreck(w.ship));
      g.userData.ship = w.ship;
      if (!g.parent) this.add(g, 'lander');
      g.position.set(w.x, w.y, w.z);
      g.rotation.y = w.yaw;
    });
  }

  /** Each picture: `marks` are drawn on the ground while no ship stands on them. */
  update(dt: number, f: Flying, marks: readonly Mark[], floor: (x: number, z: number) => number): void {
    this.clock += dt;
    const v = f.view, up = f.mode === 'up', on = up || f.mode === 'next' || f.flight.throttle > 0.01;
    const k = f.mode === 'away' ? 0 : f.flight.throttle;
    this.aloft = f.mode === 'up' && !f.flight.landed;
    this.flame.visible = k > 0.02;
    if (this.flame.visible) {
      // A quick flicker, the same for every run.
      const w = 0.9 + 0.1 * Math.sin(this.clock * 71) * Math.sin(this.clock * 43);
      this.flameParts.forEach((m, i) => (i % 2 ? m.scale.set(1, k * (1.9 - w), 1) : m.scale.set(0.8 + 0.2 * k, k * w, 0.8 + 0.2 * k)));
    }
    this.under.visible = up && v.height < 90 && v.height > 0.15;
    if (this.under.visible) {
      const y = f.pose.y - v.height, near = Math.max(0, 1 - v.height / 90);
      this.under.position.set(f.pose.x, y + 0.25, f.pose.z);
      this.under.rotation.set(-f.plane.z, f.pose.yaw, -f.plane.x);
      this.ring.material.color.setHex(v.dead ? 0xaab4c4 : GRADE[v.verdict]);
      this.ring.material.opacity = 0.35 + 0.5 * near;
      this.shade.material.opacity = 0.5 * near * near;
      this.ring.scale.setScalar(this.wide * (1 + v.height * 0.03));
    }
    for (let i = 0; i < this.pillars.length; i++) {
      const p = this.pillars[i], at = up ? v.places[i] : undefined;
      p.visible = !!at && at.dist > 8;
      if (!at || !p.visible) continue;
      const w = Math.max(1, at.dist * 0.008);
      p.position.set(at.x, floor(at.x, at.z) + 100, at.z);
      p.scale.set(w, 1, w);
      p.material.color.setHex(PLACE[at.kind]);
      p.material.opacity = Math.min(0.4, at.dist / 200);
    }
    for (let i = 0; i < this.marks.length; i++) {
      const g = this.marks[i], m = marks[i];
      g.visible = !!m && (!f.here || Math.hypot(m.x - f.pose.x, m.z - f.pose.z) > 2);
      if (m && g.visible) {
        g.position.set(m.x, m.y + 0.06, m.z);
        g.rotation.y = m.yaw;
      }
    }
    const h = f.mode === 'next' ? f.pose.y - f.state.at.y : v.height;
    this.dust(dt, on && h < 14 ? k * (1 - h / 14) : 0, f, f.pose.y - h);
  }

  private dust(dt: number, strength: number, f: Flying, ground: number): void {
    this.sinceDust += dt * strength;
    while (this.sinceDust > 0.03) {
      this.sinceDust -= 0.03;
      const p = this.puffs[this.next];
      this.next = (this.next + 1) % PUFFS;
      this.turn += 2.399;
      const c = Math.cos(this.turn), s = Math.sin(this.turn), v = 5 + 4 * strength;
      p.x = f.pose.x + c * 1.2; p.y = ground + 0.4; p.z = f.pose.z + s * 1.2;
      p.vx = c * v; p.vz = s * v;
      p.age = 0;
      p.life = 0.9 + 0.5 * strength;
    }
    for (const p of this.puffs) {
      p.age += dt;
      p.s.visible = p.age < p.life;
      if (!p.s.visible) continue;
      const k = p.age / p.life, slow = Math.exp(-2 * p.age);
      p.x += p.vx * slow * dt;
      p.z += p.vz * slow * dt;
      p.s.position.set(p.x, p.y + k * 0.9, p.z);
      p.s.scale.setScalar(1 + k * 3.2);
      p.s.material.opacity = 0.42 * (1 - k);
    }
  }

  dispose(): void {
    for (const o of [this.under, this.circle, this.gate, ...this.pillars, ...this.marks, ...this.wrecks, this.pod, this.hose, ...this.puffs.map((p) => p.s)]) {
      this.remove(o);
      o.traverse((c) => {
        if (!(c instanceof THREE.Mesh || c instanceof THREE.Sprite)) return;
        if (c instanceof THREE.Mesh) c.geometry.dispose();
        (c.material as THREE.Material).dispose();
      });
    }
    this.wrecks = [];
    this.map.dispose();
    this.fade.dispose();
  }
}
