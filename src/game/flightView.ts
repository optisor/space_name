import * as THREE from 'three';
import { puffTexture } from '../render/decorView';
import type { Verdict } from './flight';
import type { Flying } from './flying';
import { buildWreck } from './landerModel';
import type { Mark, Wreck } from './shipState';

export const GRADE: Record<Verdict, number> = { safe: 0x4fd27a, hard: 0xffc24f, wreck: 0xff5a4f };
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
  private readonly ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly shade: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly under = new THREE.Group();
  private readonly pillars: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly marks: THREE.Group[] = [];
  private readonly puffs: { s: THREE.Sprite; x: number; y: number; z: number; vx: number; vz: number; age: number; life: number }[] = [];
  private readonly map = puffTexture();
  private wrecks: THREE.Group[] = [];
  private next = 0;
  private sinceDust = 0;
  private clock = 0;
  private turn = 0;

  constructor(private readonly add: (o: THREE.Object3D, key: string) => void, private readonly remove: (o: THREE.Object3D) => void, dust: number) {
    const basic = (color: number, opacity: number, o: THREE.MeshBasicMaterialParameters = {}) =>
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, ...o });
    for (const [r, l, c, a] of [[0.5, 3.6, 0x8fc8ff, 0.45], [0.28, 2.2, 0xf4fbff, 0.9]] as const) {
      const g = new THREE.ConeGeometry(r, l, 12, 1, true);
      g.rotateX(Math.PI);
      g.translate(0, -l / 2, 0);
      const m = new THREE.Mesh(g, basic(c, a, { blending: THREE.AdditiveBlending, toneMapped: false }));
      this.flameParts.push(m);
      this.flame.add(m);
    }
    this.flame.position.y = 0.75;
    const flat = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2);
    this.ring = new THREE.Mesh(flat(new THREE.RingGeometry(2.5, 3, 48)), basic(GRADE.safe, 0.85));
    this.shade = new THREE.Mesh(flat(new THREE.CircleGeometry(2.4, 32)), basic(0x000000, 0.45));
    this.under.add(this.shade, this.ring);
    this.under.rotation.order = 'YXZ';
    add(this.under, 'flight-ring');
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
  }

  /** The shaders are compiled: everything not in use goes out of sight. */
  warmed(): void {
    this.under.visible = this.flame.visible = false;
    for (const p of this.pillars) p.visible = false;
    for (const p of this.puffs) p.s.visible = false;
    for (const m of this.marks) m.visible = false;
  }

  setWrecks(list: readonly Wreck[]): void {
    while (this.wrecks.length > list.length) this.remove(this.wrecks.pop()!);
    list.forEach((w, i) => {
      const g = this.wrecks[i] ?? (this.wrecks[i] = buildWreck());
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
    this.flame.visible = k > 0.02;
    if (this.flame.visible) {
      // A quick flicker, the same for every run.
      const w = 0.9 + 0.1 * Math.sin(this.clock * 71) * Math.sin(this.clock * 43);
      this.flameParts[0].scale.set(0.8 + 0.2 * k, k * w, 0.8 + 0.2 * k);
      this.flameParts[1].scale.set(1, k * (1.9 - w), 1);
    }
    this.under.visible = up && v.height < 90 && v.height > 0.15;
    if (this.under.visible) {
      const y = f.pose.y - v.height, near = Math.max(0, 1 - v.height / 90);
      this.under.position.set(f.pose.x, y + 0.25, f.pose.z);
      this.under.rotation.set(-f.plane.z, f.pose.yaw, -f.plane.x);
      this.ring.material.color.setHex(GRADE[v.verdict]);
      this.ring.material.opacity = 0.35 + 0.5 * near;
      this.shade.material.opacity = 0.5 * near * near;
      this.ring.scale.setScalar(1 + v.height * 0.03);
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
    for (const o of [this.under, ...this.pillars, ...this.marks, ...this.wrecks, ...this.puffs.map((p) => p.s)]) {
      this.remove(o);
      o.traverse((c) => {
        if (!(c instanceof THREE.Mesh || c instanceof THREE.Sprite)) return;
        if (c instanceof THREE.Mesh) c.geometry.dispose();
        (c.material as THREE.Material).dispose();
      });
    }
    this.wrecks = [];
    this.map.dispose();
  }
}
