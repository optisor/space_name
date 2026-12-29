import * as THREE from 'three';
import { Astronaut } from '../game/astronaut';
import { disposeGeometry, type ModelMaterials } from '../game/itemModels';
import { WORK_COLOUR } from '../game/workMarks';
import type { Prop, Walker } from './act';

type Add = (o: THREE.Object3D, key: string) => void;
type Detach = (o: THREE.Object3D) => void;

/** What special work puts on a world, drawn: made once for each thing, then moved, lit and hidden. */
export class SpecialView {
  private readonly made = new Map<string, { root: THREE.Group; prop: Prop }>();
  private readonly people = new Map<string, Astronaut>();
  private readonly solid = new Map<string, THREE.MeshLambertMaterial>();
  private readonly glow = new Map<string, THREE.MeshBasicMaterial>();
  private time = 0;

  constructor(private readonly add: Add, private readonly detach: Detach, private readonly mats: ModelMaterials) {}

  private lam(color: number): THREE.MeshLambertMaterial {
    const k = String(color);
    let m = this.solid.get(k);
    if (!m) this.solid.set(k, (m = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })));
    return m;
  }
  private lit(color: THREE.ColorRepresentation, opacity = 1): THREE.MeshBasicMaterial {
    const k = `${color}/${opacity}`;
    let m = this.glow.get(k);
    if (!m) this.glow.set(k, (m = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1, side: THREE.DoubleSide })));
    return m;
  }

  update(dt: number, time: number, props: readonly { key: string; p: Prop }[], walkers: readonly { key: string; w: Walker }[]): void {
    this.time += dt;
    const seen = new Set<string>();
    for (const { key, p } of props) {
      seen.add(key);
      let m = this.made.get(key);
      if (!m) {
        m = { root: this.build(p), prop: p };
        this.made.set(key, m);
        this.add(m.root, 'body-beacon');
      }
      const r = m.root;
      r.visible = !p.hide;
      if (p.hide) continue;
      r.position.set(p.x, p.y, p.z);
      r.rotation.y = p.yaw ?? 0;
      if (p.s) r.scale.setScalar(p.s);
      this.move(r, p);
    }
    for (const [key, m] of this.made) if (!seen.has(key)) {
      this.detach(m.root);
      disposeGeometry(m.root);
      this.made.delete(key);
    }
    const here = new Set<string>();
    for (const { key, w } of walkers) {
      here.add(key);
      let a = this.people.get(key);
      if (!a) {
        a = new Astronaut(this.add, this.detach, this.mats);
        a.setLook({ suit: 'suit1', helmet: 'helmet1', breath: 'breath1', boots: 'boots1' });
        this.people.set(key, a);
      }
      const f = w.f;
      a.visible = !w.hide;
      a.update(dt, { x: f.x, y: f.y, z: f.z, yaw: f.yaw, speed: f.speed, onGround: f.onGround, jetting: false, firing: false, aim: 0, time });
    }
    for (const [key, a] of this.people) if (!here.has(key)) {
      a.dispose();
      this.people.delete(key);
    }
  }

  /** What moves and what is lit. Parts say it in their name: `on` and `off` are shown by the prop's state, `spin` turns, `beat` swells. */
  private move(r: THREE.Group, p: Prop): void {
    const t = this.time, on = !!p.on;
    r.traverse((o) => {
      switch (o.name) {
        case 'on': o.visible = on; break;
        case 'off': o.visible = !on; break;
        case 'next': o.visible = p.n === 1; break;
        case 'later': o.visible = !on && p.n !== 1; break;
        case 'spin': o.rotation.y = t * 1.2; break;
        case 'wheel': o.rotation.z = on ? Math.PI * 2 : (p.n ?? 0) * Math.PI * 2; break;
        case 'beat': o.scale.setScalar(1 + (on ? 0.14 : 0.04) * Math.sin(t * (on ? 9 : 2))); break;
      }
    });
    if (p.look === 'gate' && p.n === 1) r.scale.setScalar(1 + 0.03 * Math.sin(t * 5));
    else if (p.look === 'gate') r.scale.setScalar(1);
  }

  private build(p: Prop): THREE.Group {
    const g = new THREE.Group(), put = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, name = '', to: THREE.Object3D = g) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.name = name;
      to.add(o);
      return o;
    };
    const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), cyl = (a: number, b: number, h: number, n = 20) => new THREE.CylinderGeometry(a, b, h, n), ball = (r: number, n = 20) => new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7));
    const steel = this.lam(0x8a929e), dark = this.lam(0x3c4450), white = this.lam(0xdfe5ec), gold = this.lam(0xd8a840);
    switch (p.look) {
      case 'beacon': put(cyl(0.22, 0.22, 40, 8), this.lit(WORK_COLOUR, 0.4), 0, 20); break;
      case 'heart': {
        const m = put(new THREE.IcosahedronGeometry(1.15, 1), this.lam(0x6a3a30), 0, 0, 0, 'beat');
        for (let i = 0; i < 12; i++) {
          const a = i * 2.4, y = 1 - (i / 11) * 2, r = Math.sqrt(1 - y * y);
          const c = put(new THREE.ConeGeometry(0.17, 0.7, 6), this.lit(0xff8a3a), Math.cos(a) * r * 1.05, y * 1.05, Math.sin(a) * r * 1.05, '', m);
          c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
        }
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3, c = put(box(0.34, 0.24, 0.24), this.lam(0xc8342a), Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3, 'on');
          put(ball(0.07, 8), this.lit(0xffe060), 0, 0.16, 0, '', c);
        }
        break;
      }
      case 'reactor': {
        put(cyl(3.2, 3.6, 1.2, 28), dark, 0, 0.3);
        put(cyl(2.2, 2.6, 3.6, 28), white, 0, 2.6);
        put(ball(2.2, 28), white, 0, 4.4);
        for (const y of [1.6, 2.8]) put(cyl(2.52, 2.62, 0.22, 28), gold, 0, y);
        put(cyl(2.46, 2.54, 0.5, 28), this.lit(0xff4a2a), 0, 3.6, 0, 'off');
        put(cyl(2.46, 2.54, 0.5, 28), this.lit(0x5af0c0), 0, 3.6, 0, 'on');
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + Math.PI / 4, pipe = put(cyl(0.16, 0.16, 4.4, 10), steel, Math.cos(a) * 4.8, 0.5, Math.sin(a) * 4.8);
          pipe.rotation.set(Math.PI / 2, 0, 0);
          pipe.rotation.order = 'YXZ';
          pipe.rotation.y = -a + Math.PI / 2;
        }
        // Its plate: the order of the wheels, on all four sides.
        const order = [0, 1, 2, 3].map((i) => Math.floor((p.n ?? 0) / 4 ** (3 - i)) % 4), ink = [0xe0503a, 0x3a80e0, 0xe8c040, 0x40b060];
        for (let k = 0; k < 4; k++) {
          const plate = new THREE.Group(), a = (k * Math.PI) / 2;
          put(box(2.6, 0.9, 0.08), dark, 0, 0, 0, '', plate);
          order.forEach((v, i) => {
            put(box(0.46, 0.46, 0.06), this.lit(ink[v]), -0.93 + i * 0.62, 0.02, 0.06, '', plate);
            if (i < 3) put(new THREE.ConeGeometry(0.07, 0.12, 3), this.lit(0xffffff), -0.62 + i * 0.62, 0.02, 0.07, '', plate).rotation.z = -Math.PI / 2;
          });
          plate.position.set(Math.sin(a) * 3.35, 1.7, Math.cos(a) * 3.35);
          plate.rotation.y = a;
          g.add(plate);
        }
        break;
      }
      case 'valve': {
        put(cyl(0.14, 0.2, 1.5, 12), steel, 0, 0.6);
        const w = new THREE.Group();
        w.name = 'wheel';
        w.position.set(0, 1.25, 0);
        put(new THREE.TorusGeometry(0.5, 0.07, 10, 28), this.lam(p.colour!), 0, 0, 0, '', w);
        for (let i = 0; i < 3; i++) put(box(0.96, 0.07, 0.05), this.lam(p.colour!), 0, 0, 0, '', w).rotation.z = (i * Math.PI) / 3;
        const turn = new THREE.Group();
        turn.rotation.y = Math.PI / 2;
        turn.add(w);
        g.add(turn);
        put(ball(0.15, 12), this.lit(0x5af0a0), 0, 1.95, 0, 'on');
        put(ball(0.15, 12), this.lit(p.colour!), 0, 1.95, 0, 'off');
        break;
      }
      case 'hut': case 'house': {
        const n = p.n ?? 0, wall = p.look === 'hut' ? 0x9a8a78 : [0xb88a68, 0xa8a090, 0xc8a878, 0x98a8a8][n % 4], roof = p.look === 'hut' ? 0x4a5260 : [0x8a4a3a, 0x4a6a7a, 0x6a7a4a][n % 3], s = this.lam(wall);
        put(box(3.6, 3.4, 3.6), s, 0, 0.5);
        const r = put(new THREE.CylinderGeometry(2.7, 2.7, 4.1, 3, 1), this.lam(roof), 0, 2.94, 0);
        r.rotation.set(-Math.PI / 2, 0, 0);
        r.scale.set(1.02, 1, 0.55);
        put(box(0.95, 1.9, 0.08), dark, -0.8, 0.6, 1.82);
        for (const [x, z, yaw] of [[0.8, 1.83, 0], [1.83, 0, Math.PI / 2], [-1.83, 0, Math.PI / 2]]) put(box(0.9, 0.8, 0.05), this.lit(0xffd890), x, 1.15, z).rotation.y = yaw;
        put(cyl(0.18, 0.18, 1, 10), dark, 1.1, 3.6, -0.6);
        break;
      }
      case 'dome':
        put(new THREE.SphereGeometry(2.5, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), this.lam(0xc8d0d8));
        put(cyl(2.55, 2.7, 1.8, 28), steel, 0, -0.75);
        for (let i = 0; i < 6; i++) put(ball(0.3, 12), this.lit(0xffd890), Math.cos(i * 1.047) * 2.2, 1.15, Math.sin(i * 1.047) * 2.2);
        put(box(1.1, 1.9, 0.5), dark, 0, 0.75, 2.35);
        break;
      case 'depot':
        put(box(3, 0.3, 2.4), dark, 0, 0.05);
        for (let i = 0; i < 5; i++) put(box(0.8, 0.7, 0.8), this.lam([0xb8642c, 0x5f7d95, 0x8a7a3c][i % 3]), -1 + (i % 3) * 1, 0.55 + Math.floor(i / 3) * 0.7, i % 2 ? 0.5 : -0.4, 'on');
        for (const x of [-1.45, 1.45]) for (const z of [-1.1, 1.1]) put(cyl(0.05, 0.05, 2.6, 8), steel, x, 1.4, z);
        put(box(3.3, 0.08, 2.7), this.lam(0x6a7a4a), 0, 2.7);
        break;
      case 'flag':
        put(cyl(0.06, 0.08, 7, 10), steel, 0, 3.2);
        put(new THREE.PlaneGeometry(1.8, 1.1, 6, 1), this.lam(0x6ad0c0), 0.95, 6, 0, 'on');
        put(ball(0.2, 12), this.lit(0xffe0a0), 0, 6.8, 0, 'on');
        break;
      case 'sender':
        put(new THREE.CapsuleGeometry(0.3, 0.5, 6, 16), this.lam(0x4a4038)).rotation.z = Math.PI / 2;
        put(new THREE.TorusGeometry(0.31, 0.03, 8, 24), gold).rotation.y = Math.PI / 2;
        put(ball(0.12, 12), this.lit(0x9affe0), 0, 0.32, 0, 'on');
        put(ball(0.12, 12), dark, 0, 0.32, 0, 'off');
        break;
      case 'machine':
        put(box(0.9, 0.6, 0.6), this.lam(0x6a5a48));
        put(new THREE.ConeGeometry(0.4, 0.7, 20, 1, true), gold, 0.25, 0.65, 0).rotation.z = -2.4;
        for (const x of [-0.25, 0, 0.25]) put(cyl(0.07, 0.07, 0.06, 12), steel, x, 0.02, 0.33).rotation.x = Math.PI / 2;
        put(ball(0.07, 10), this.lit(0xffb060), -0.32, 0.36, 0.2, 'on');
        break;
      case 'stone':
        put(new THREE.IcosahedronGeometry(0.55, 2), this.lam(0x7a7468), 0, 0, 0, 'beat').scale.y = 0.7;
        put(new THREE.TorusGeometry(0.42, 0.04, 8, 28), this.lit(0x9affe0), 0, 0.36, 0, 'on').rotation.x = Math.PI / 2;
        break;
      case 'pod':
        put(new THREE.CapsuleGeometry(0.5, 1.1, 8, 20), this.lit(0x9ae8ff, 0.35)).rotation.z = Math.PI / 2;
        put(new THREE.CapsuleGeometry(0.17, 0.5, 6, 14), this.lam(0x8a9a8a), 0.1).rotation.z = Math.PI / 2;
        put(ball(0.2, 16), this.lam(0x9aaa9a), -0.45);
        put(ball(0.1, 10), this.lit(0x9affe0), 0, 0.12, 0, 'on');
        break;
      case 'child': {
        const skin = this.lam(0x9aaa9a);
        put(new THREE.CapsuleGeometry(0.17, 0.42, 6, 14), this.lam(0x5a7a9a), 0, 0.1);
        put(ball(0.24, 20), skin, 0, 0.62);
        for (const x of [-0.09, 0.09]) put(ball(0.06, 10), this.lit(0x101418), x, 0.65, 0.2);
        for (const x of [-1, 1]) for (let k = 0; k < 4; k++) put(cyl(0.015, 0.02, 0.32, 6), skin, x * 0.2 + (k - 1.5) * 0.03, 0.02, 0.2).rotation.x = 1 + k * 0.12;
        put(ball(0.1, 12), this.lit(0x9affe0), 0, 0.12, 0.3, 'beat');
        break;
      }
      case 'gate': {
        const ring = new THREE.TorusGeometry(11, 0.45, 10, 48);
        put(ring, this.lit(0xffd24a), 0, 0, 0, 'next');
        put(ring.clone(), this.lit(0x7a86a8, 0.45), 0, 0, 0, 'later');
        put(ring.clone(), this.lit(0x4fd27a, 0.3), 0, 0, 0, 'on');
        for (let i = 0; i < 8; i++) put(box(1.3, 1.3, 1.1), dark, Math.cos((i * Math.PI) / 4) * 11, Math.sin((i * Math.PI) / 4) * 11);
        break;
      }
      case 'ghost': {
        const m = this.lit(p.colour!, 0.34);
        put(cyl(0.5, 1.6, 2.6, 16), m, 0, 3.6);
        put(cyl(1.7, 1.9, 1.8, 16), m, 0, 1.7);
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + Math.PI / 4, l = put(cyl(0.12, 0.12, 2.4, 6), m, Math.cos(a) * 2, 0.6, Math.sin(a) * 2);
          l.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * -0.45);
        }
        put(new THREE.ConeGeometry(0.8, 3.2, 14, 1, true), this.lit(0xffffff, 0.22), 0, -1).rotation.x = Math.PI;
        break;
      }
      case 'box':
        put(box(0.9, 0.7, 0.7), this.lam(0x4a4e58), 0, 0.35);
        for (const x of [-0.3, 0.3]) put(box(0.08, 0.73, 0.73), this.lam(0xa04a8a), x, 0.35);
        put(box(0.16, 0.2, 0.06), gold, 0, 0.4, 0.37, 'off');
        break;
      case 'drop':
        for (const r of [Math.PI / 4, -Math.PI / 4]) put(box(4, 0.06, 0.5), this.lam(0xd8d0b0), 0, 0.1).rotation.y = r;
        break;
      case 'view': {
        // A bench, and a glass on a stand to look through.
        put(box(1.8, 0.1, 0.5), this.lam(0x8a6a48), 0, 0.5);
        for (const x of [-0.7, 0.7]) put(box(0.1, 0.9, 0.4), dark, x, 0.05);
        put(cyl(0.05, 0.08, 1.8, 10), steel, 1.8, 0.6, -0.4);
        put(cyl(0.12, 0.17, 0.8, 14), gold, 1.8, 1.55, -0.4).rotation.x = 1.35;
        break;
      }
    }
    return g;
  }

  dispose(): void {
    for (const m of this.made.values()) {
      this.detach(m.root);
      disposeGeometry(m.root);
    }
    for (const a of this.people.values()) a.dispose();
    this.made.clear();
    this.people.clear();
    for (const m of [...this.solid.values(), ...this.glow.values()]) m.dispose();
  }
}
