import * as THREE from 'three';
import { wreckTale } from '../data/secrets/derelicts';
import { mulberry32 } from '../core/random';
import { freeScene, spaceSky } from './spaceSky';
import type { SceneEnd, SceneHud, SpaceScene } from './types';
import { ROOM_NAMES, type RoomKind, type WreckRoom } from './wreckPlan';
import { WRECK, WreckRun, type Item } from './wreckRules';

const lam = (color: number, emissive = 0) => new THREE.MeshStandardMaterial({ color, emissive, roughness: 0.75, metalness: 0.15 });
const lit = (color: number) => new THREE.MeshBasicMaterial({ color });
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Plates of a wall: seams, rivets, scratches. */
function plates(seed: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'), g = c.getContext('2d'), r = mulberry32(seed);
  c.width = c.height = 512;
  if (g) {
    g.fillStyle = '#8a919b';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const v = 120 + Math.floor(r() * 36);
      g.fillStyle = `rgb(${v},${v + 5},${v + 13})`;
      g.fillRect(i * 128 + 2, j * 128 + 2, 124, 124);
      g.fillStyle = 'rgba(30,34,42,.8)';
      for (const [x, y] of [[10, 10], [114, 10], [10, 114], [114, 114]]) g.fillRect(i * 128 + x, j * 128 + y, 4, 4);
      if (r() < 0.25) {
        g.fillStyle = 'rgba(40,46,56,.7)';
        for (let k = 0; k < 6; k++) g.fillRect(i * 128 + 26, j * 128 + 30 + k * 12, 76, 5);
      }
    }
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '40,34,30' : '210,216,224'},${0.05 + r() * 0.16})`;
      g.fillRect(r() * 512, r() * 512, 2 + r() * 40, 1 + r() * 3);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const COLOURS: Readonly<Record<RoomKind, number>> = { lock: 0xc8b070, spine: 0xaeb6c2, bridge: 0x7fa0c0, engine: 0xc07a5a, quarters: 0xc0a080, galley: 0xc8c090, lab: 0x90c0c0, hold: 0xa0a090, medbay: 0xd0dce0, store: 0xb0a088, garden: 0x88b080 };

/** Inside the silent ship: you float through her by the light of your lamp (special contracts design). */
export class WreckScene implements SpaceScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(70, 1, 0.05, 20000);
  readonly mouse = true;
  readonly run: WreckRun;
  private readonly lamp = new THREE.SpotLight(0xfff2d8, 9, 40, 0.6, 0.7, 0.75);
  private readonly lights: THREE.PointLight[] = [];
  private readonly models = new Map<Item, THREE.Object3D>();
  private readonly loose: { m: THREE.Object3D; v: THREE.Vector3; w: THREE.Vector3 }[] = [];
  private readonly door: THREE.Mesh;
  private readonly soft = new THREE.AmbientLight(0x6a7488, 0.16);
  private being: THREE.Group | null = null;
  private time = 0;
  private said: { text: string; left: number } | null = null;
  private lastSay = 0;
  private breath = 0;

  constructor(private readonly seed: number, tale: number, facts: Readonly<Record<string, number>>, air: number) {
    this.run = new WreckRun(seed, wreckTale(tale), facts);
    this.run.air = air;
    const s = this.scene;
    // The sky shows through the bridge's window only: its lights are its own.
    spaceSky(s, seed);
    for (const o of [...s.children]) if (o instanceof THREE.Light) o.removeFromParent();
    s.add(this.soft, this.lamp, this.lamp.target);
    this.walls();
    this.door = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 0.3), lam(0xb0562a));
    this.door.position.copy(this.run.room('bridge').door as THREE.Vector3);
    s.add(this.door);
    for (const r of this.run.plan.rooms) this.dress(r);
    for (const i of this.run.items) {
      const m = itemModel(i);
      m.position.set(i.x, i.y, i.z);
      this.models.set(i, m);
      s.add(m);
    }
    const b = this.run.tale.being;
    if (b) s.add((this.being = beingModel(b.look)));
    const glow = this.run.tale.glow ?? 0x8090a0;
    for (const k of ['engine', 'spine', 'bridge'] as const) {
      const r = this.run.room(k), p = new THREE.PointLight(k === 'spine' ? 0xffb070 : glow, k === 'spine' ? 0 : 4, 14, 1.8);
      p.position.set(r.mid.x, r.mid.y + 1, r.mid.z);
      this.lights.push(p);
      s.add(p);
    }
    this.place();
  }

  /** A face between every open cell and what is not open. */
  private walls(): void {
    const p = this.run.plan, byRoom = new Map<RoomKind, number[]>(), uvs = new Map<RoomKind, number[]>(), window = this.run.room('bridge');
    const D: [number, number, number][] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    const all = new Set([...p.open, ...p.shut]);
    for (const c of all) {
      const x = (c % 128) - 64, y = (Math.floor(c / 128) % 128) - 64, z = Math.floor(c / 16384) - 100;
      const room = p.rooms.find((r) => x >= r.lo.x && x < r.hi.x && y >= r.lo.y && y < r.hi.y && z >= r.lo.z && z < r.hi.z), kind = room?.kind ?? 'spine';
      const pos = byRoom.get(kind) ?? [], uv = uvs.get(kind) ?? [];
      byRoom.set(kind, pos);
      uvs.set(kind, uv);
      for (const [dx, dy, dz] of D) {
        if (all.has((x + dx + 64) + (y + dy + 64) * 128 + (z + dz + 100) * 16384)) continue;
        // Her window: the front wall of the bridge, over its desk.
        if (room === window && dz < 0 && z === window.lo.z && y >= -1 && y < 2 && Math.abs(x + 0.5) < 3) continue;
        const u = dy ? [1, 0, 0] : dx ? [0, 0, 1] : [1, 0, 0], v = dy ? [0, 0, 1] : [0, 1, 0];
        const o = [x + (dx > 0 ? 1 : 0), y + (dy > 0 ? 1 : 0), z + (dz > 0 ? 1 : 0)], q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => [o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b]);
        // Seen from inside: turned towards the open cell.
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], flip = n[0] * dx + n[1] * dy + n[2] * dz > 0;
        for (const i of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
          pos.push(...q[i]);
          const [a, b] = dy ? [q[i][0], q[i][2]] : dx ? [q[i][2], q[i][1]] : [q[i][0], q[i][1]];
          uv.push(a / 4, b / 4);
        }
      }
    }
    const map = plates(this.seed);
    for (const [kind, pos] of byRoom) {
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uvs.get(kind)!, 2));
      g.computeVertexNormals();
      this.scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, color: COLOURS[kind], roughness: 0.8, metalness: 0.2 })));
    }
  }

  /** What stands and what floats in a room, and its name over the door. */
  private dress(r: WreckRoom): void {
    const g = new THREE.Group(), R = mulberry32(this.seed ^ (r.kind.length * 7919 + r.kind.charCodeAt(0))), S = { x: r.hi.x - r.lo.x, y: r.hi.y - r.lo.y, z: r.hi.z - r.lo.z };
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(r.mid.x + x, r.mid.y + y, r.mid.z + z);
      g.add(b);
      return b;
    };
    const steel = lam(0x707a88), dark = lam(0x3a424e), floor = -S.y / 2;
    if (r.kind === 'quarters') for (let i = 0; i < 4; i++) {
      box(0.8, 0.12, 2, (i % 2 ? 1 : -1) * (S.x / 2 - 0.45), floor + 0.6 + Math.floor(i / 2) * 1.3, 1, steel);
      box(0.74, 0.16, 1.8, (i % 2 ? 1 : -1) * (S.x / 2 - 0.45), floor + 0.74 + Math.floor(i / 2) * 1.3, 1, lam([0x8a5a4a, 0x4a6a8a, 0x6a8a4a, 0x8a7a4a][i]));
    }
    else if (r.kind === 'galley') {
      box(1.9, 0.1, 1.2, 0, floor + 0.9, -1.4, lam(0xc8c0b0));
      for (const x of [-0.7, 0.7]) box(0.1, 0.9, 0.1, x, floor + 0.45, -1.4, steel);
      box(S.x * 0.7, 0.9, 0.5, 0, floor + 0.45, S.z / 2 - 0.3, steel);
    } else if (r.kind === 'lab' || r.kind === 'medbay') {
      box(S.x * 0.75, 0.85, 0.7, 0, floor + 0.43, -S.z / 2 + 0.4, lam(0xd8dee6));
      for (let i = 0; i < 5; i++) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.4, 12), new THREE.MeshStandardMaterial({ color: [0x7ff3ff, 0x8df0ae, 0xffb06a][i % 3], transparent: true, opacity: 0.6, emissive: 0x102020 }));
        c.position.set(r.mid.x - S.x * 0.3 + i * S.x * 0.15, r.lo.y + 1.06, r.lo.z + 0.4);
        g.add(c);
      }
    } else if (r.kind === 'engine') {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, S.y * 0.9, 20), lam(0x8a4a3a, 0x1a0600));
      c.position.set(r.mid.x, r.mid.y, r.hi.z - 1);
      g.add(c);
      for (let i = 0; i < 4; i++) box(0.16, S.y, 0.16, -S.x / 2 + 0.3 + (i * (S.x - 0.6)) / 3, 0, -S.z / 2 + 0.2, dark);
    } else if (r.kind === 'hold' || r.kind === 'store') for (let i = 0; i < 9; i++) {
      const s = 0.6 + R() * 0.5;
      box(s, s, s, (R() - 0.5) * (S.x - 1.6), (R() < 0.7 ? -1 : 1) * (S.y / 2 - s / 2), (R() < 0.5 ? -1 : 1) * (S.z / 2 - s / 2), lam([0xb0803a, 0x5d6b45, 0x7a6a58, 0x4a6a94][i % 4]));
    }
    else if (r.kind === 'garden') for (let i = 0; i < 26; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.14 + R() * 0.2, 0.7 + R() * 0.9, 5), lam([0x4a8a3a, 0x3a7048, 0x6a9a3a][i % 3], 0x040a02));
      const up = R() < 0.65;
      c.position.set(r.mid.x + (R() - 0.5) * (S.x - 0.6), up ? r.lo.y + 0.4 : r.hi.y - 0.4, r.mid.z + (R() < 0.5 ? -1 : 1) * (0.8 + R() * (S.z / 2 - 1.1)));
      c.rotation.set((R() - 0.5) * 0.7, 0, (up ? 0 : Math.PI) + (R() - 0.5) * 0.7);
      g.add(c);
    }
    else if (r.kind === 'bridge') {
      box(5.6, 0.9, 0.8, 0, floor + 0.75, -S.z / 2 + 0.7, dark);
      for (let i = 0; i < 5; i++) box(0.8, 0.44, 0.05, -2.2 + i * 1.1, floor + 1.36, -S.z / 2 + 0.85, new THREE.MeshBasicMaterial({ map: screen(this.seed + i, ['#7ff3ff', '#8df0ae', '#ffb06a'][i % 3]) }));
      for (const x of [-1.6, 1.6]) {
        box(0.8, 0.12, 0.8, x, floor + 0.7, 0.4, lam(0x44506a));
        box(0.8, 1, 0.12, x, floor + 1.2, 0.8, lam(0x44506a));
      }
    } else if (r.kind === 'lock') for (const x of [-1, 1]) box(0.5, 1.7, 0.4, x * 1.6, -0.4, 1.6, lam(0xd0d6de));
    // A frame of light round its door, and its name beside it.
    if (r.kind !== 'spine') {
      const sign = nameSign(ROOM_NAMES[r.kind], COLOURS[r.kind]), w = r.way, d = r.door;
      if (r.kind === 'bridge') sign.position.set(0, 1.4, d.z + 0.54);
      else if (r.kind === 'lock') {
        sign.position.set(0, 1.4, -0.02);
        sign.rotation.y = Math.PI;
      } else {
        // On the passage's own wall, over the door as one comes from the lock.
        sign.position.set(d.x - w.x * 0.54, d.y - w.y * 0.54, d.z + 1.55);
        if (w.x) {
          sign.rotation.y = -w.x * (Math.PI / 2);
          sign.position.y = 1.3;
          sign.position.z = d.z;
        } else sign.rotation.x = w.y * (Math.PI / 2);
      }
      g.add(sign);
    }
    this.scene.add(g);
    // Loose things, turning.
    for (let i = 0; i < (r.kind === 'spine' ? 14 : 5); i++) {
      const m = new THREE.Mesh(i % 3 ? new THREE.BoxGeometry(0.08 + R() * 0.2, 0.05 + R() * 0.12, 0.1 + R() * 0.2) : new THREE.SphereGeometry(0.05 + R() * 0.07, 10, 8), lam([0xc8c0b0, 0x8a5a4a, 0x5a7a9a, 0xb0a040][i % 4]));
      m.position.set(r.lo.x + 0.5 + R() * (S.x - 1), r.lo.y + 0.5 + R() * (S.y - 1), r.lo.z + 0.5 + R() * (S.z - 1));
      this.loose.push({ m, v: new THREE.Vector3((R() - 0.5) * 0.1, (R() - 0.5) * 0.1, (R() - 0.5) * 0.1), w: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5) });
      this.scene.add(m);
    }
  }

  step(dt: number, held: ReadonlySet<string>, look: { x: number; y: number }): void {
    const r = this.run, on = (...c: string[]) => (c.some((k) => held.has(k)) ? 1 : 0);
    this.time += dt;
    if (!r.sheet) {
      r.yaw -= look.x;
      r.pitch = Math.max(-1.5, Math.min(1.5, r.pitch - look.y));
      // Without a mouse the arrows turn the head.
      r.yaw += (on('ArrowLeft') - on('ArrowRight')) * dt * 1.6;
      r.pitch = Math.max(-1.5, Math.min(1.5, r.pitch + (on('ArrowUp') - on('ArrowDown')) * dt * 1.2));
    }
    r.step(dt, { along: on('KeyW') - on('KeyS'), side: on('KeyD') - on('KeyA'), up: on('Space') - on('KeyC') });
    if (r.said.length > this.lastSay) {
      this.lastSay = r.said.length;
      this.said = { text: r.say!, left: 5 + r.say!.length * 0.05 };
    }
    if (this.said && !r.sheet && (this.said.left -= dt) <= 0) this.said = null;
    this.place();
    for (const l of this.loose) {
      l.m.position.addScaledVector(l.v, dt);
      l.m.rotation.x += l.w.x * dt;
      l.m.rotation.y += l.w.y * dt;
      // You push them aside.
      const d = l.m.position.distanceTo(this.camera.position);
      if (d < 0.7) l.v.add(l.m.position.clone().sub(this.camera.position).setLength((0.7 - d) * dt * 3));
      const c = Math.sin(this.time * 0.2);
      l.v.multiplyScalar(1 - 0.02 * dt * Math.abs(c));
      const room = r.plan.rooms.find((k) => l.m.position.x > k.lo.x && l.m.position.x < k.hi.x && l.m.position.y > k.lo.y && l.m.position.y < k.hi.y && l.m.position.z > k.lo.z && l.m.position.z < k.hi.z);
      if (!room) l.v.negate();
      if (!room) l.m.position.addScaledVector(l.v, dt * 3);
    }
  }

  private place(): void {
    const r = this.run, c = this.camera, a = r.ahead(), t = this.time;
    c.position.set(r.x, r.y, r.z);
    c.rotation.set(r.pitch + Math.sin(t * 0.7) * 0.006, r.yaw, Math.sin(t * 0.43) * 0.025, 'YXZ');
    // The lamp sits beside the helmet, and swings a little behind the look.
    this.lamp.position.set(r.x + Math.cos(r.yaw) * 0.22, r.y + 0.12, r.z - Math.sin(r.yaw) * 0.22);
    this.lamp.target.position.lerp(new THREE.Vector3(r.x + a.x * 6, r.y + a.y * 6, r.z + a.z * 6), 0.35);
    if (!t) this.lamp.target.position.set(r.x + a.x * 6, r.y + a.y * 6, r.z + a.z * 6);
    this.soft.intensity = r.power ? 0.75 : 0.16;
    this.lights.forEach((l, i) => (l.intensity = r.power ? (i === 1 ? 30 : 16) * (Math.sin(t * 13 + i * 9) > -0.97 ? 1 : 0.2) : i === 1 ? 0 : 3 + Math.sin(t * 1.7 + i)));
    this.door.visible = !r.power;
    for (const [i, m] of this.models) {
      m.visible = !i.done || (i.kind !== 'fuse' && i.kind !== 'recorder' && i.look !== 'crate');
      if (i.kind === 'fuse' || i.kind === 'recorder' || i.kind === 'note') m.rotation.y = t * 0.4;
    }
    const b = r.being, g = this.being;
    if (!b || !g) return;
    g.visible = !b.gone && (b.awake || r.tale.being!.look !== 'shade');
    g.position.set(b.x, b.y + Math.sin(t * 1.3) * 0.08, b.z);
    if (b.awake) g.rotation.y = Math.atan2(b.vx, b.vz);
    g.children.forEach((k, i) => {
      if (k.userData.beat) k.scale.setScalar(1 + Math.sin(t * k.userData.beat + i) * 0.12);
      if (k.userData.orbit) k.position.set(Math.cos(t * k.userData.orbit + i * 2.4) * (0.3 + (i % 5) * 0.12), Math.sin(t * 1.7 + i) * 0.4, Math.sin(t * k.userData.orbit + i * 2.4) * (0.3 + (i % 4) * 0.13));
    });
  }

  key(code: string): void {
    if (code === 'KeyE' || code === 'Enter' || (this.run.sheet && !this.run.sheet.choices.length && code === 'Space')) this.run.use();
  }
  choose(n: number): void {
    this.run.choose(n);
  }

  hud(): SceneHud {
    const r = this.run, here = r.here;
    const low = r.air < 90;
    this.breath = low ? 0.5 + 0.5 * Math.sin(this.time * 4) : 0;
    return {
      title: here ? ROOM_NAMES[here.kind] : 'Doorway',
      bars: [{ name: 'Your air', share: r.air / WRECK.air, tone: low ? 'bad' : 'plain', text: clock(r.air) }],
      lines: [{ text: r.goal, tone: r.recorder ? 'good' : undefined }, { text: r.power ? 'Power: on' : r.fuse ? 'You have a fuse' : 'Power: off', tone: r.power ? 'good' : 'bad' }],
      prompt: r.sheet ? null : r.prompt(), sheet: r.sheet && { title: r.sheet.title, text: r.sheet.text, choices: r.sheet.choices.map((c) => c.text) },
      say: this.said?.text ?? null, cross: 'dot', black: r.air < 40 ? (1 - r.air / 40) * 0.6 * this.breath : 0,
      keys: 'W A S D: float · Space, C: up, down · mouse: look · E: use',
    };
  }

  ended(): SceneEnd | null {
    const r = this.run, facts = r.facts();
    if (!r.end) return null;
    if (r.end === 'dead') return { end: 'dead', share: 0, facts, say: 'The air ran out, far from the shuttle. The shuttle came back by itself.' };
    if (r.end === 'left') return { end: 'left', share: 1, facts, say: 'Back in the shuttle, with full tanks. R goes over to her again while you are near' };
    return { end: 'won', share: r.share, facts, say: r.tale.end };
  }
  dispose(): void {
    freeScene(this.scene);
  }
}

/** A picture on one of her screens: a graph, a ring or rows of text. */
function screen(seed: number, ink: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'), g = c.getContext('2d'), r = mulberry32(seed);
  c.width = 256;
  c.height = 140;
  if (g) {
    g.fillStyle = '#07111a';
    g.fillRect(0, 0, 256, 140);
    g.strokeStyle = g.fillStyle = ink;
    g.lineWidth = 3;
    g.beginPath();
    if (seed % 3 === 0) for (let x = 12; x < 244; x += 8) g.lineTo(x, 70 + Math.sin(x * 0.07 + r() * 0.8) * 34);
    else if (seed % 3 === 1) {
      for (const q of [18, 36, 54]) {
        g.moveTo(128 + q, 70);
        g.arc(128, 70, q, 0, 7);
      }
      g.moveTo(128, 70);
      g.lineTo(170, 34);
    } else for (let y = 18; y < 130; y += 16) g.fillRect(16, y, 50 + r() * 170, 6);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function nameSign(name: string, colour: number): THREE.Mesh {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = 512;
  c.height = 96;
  if (g) {
    g.fillStyle = '#10151f';
    g.fillRect(0, 0, 512, 96);
    g.fillStyle = `#${colour.toString(16).padStart(6, '0')}`;
    g.fillRect(0, 84, 512, 12);
    g.font = "700 56px 'Work Sans', system-ui, sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(name, 256, 44, 480);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.32), new THREE.MeshBasicMaterial({ map }));
}

function itemModel(i: Item): THREE.Object3D {
  const g = new THREE.Group(), add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    g.add(o);
    return o;
  };
  switch (i.look) {
    case 'fuse':
      add(new THREE.CylinderGeometry(0.09, 0.09, 0.34, 14), new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x2a7aa0, transparent: true, opacity: 0.8 }));
      for (const y of [-0.2, 0.2]) add(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 14), lam(0xd8a840), 0, y);
      break;
    case 'breaker':
      add(new THREE.BoxGeometry(0.9, 1.1, 0.9), lam(0x4a5260));
      add(new THREE.BoxGeometry(0.94, 0.3, 0.94), lam(0xd8a840), 0, 0.2);
      add(new THREE.BoxGeometry(1, 0.08, 1), lit(0xff5a3a), 0, -0.2);
      break;
    case 'recorder':
      add(new THREE.BoxGeometry(0.5, 0.26, 0.3), lam(0xf07a2a, 0x3a1400));
      add(new THREE.BoxGeometry(0.52, 0.04, 0.32), lit(0xffffff));
      add(new THREE.SphereGeometry(0.05, 10, 8), lit(0x4fd27a), 0.18, 0.16);
      break;
    case 'out':
      add(new THREE.TorusGeometry(1, 0.1, 10, 36), lit(0x7ff3ff), 0, 0, 0.3);
      add(new THREE.CircleGeometry(0.95, 32), lam(0xc8d0da, 0x203038), 0, 0, 0.35).rotation.y = Math.PI;
      break;
    case 'pod':
      add(new THREE.CapsuleGeometry(0.45, 1.5, 6, 18), new THREE.MeshStandardMaterial({ color: 0x9adfff, emissive: 0x103848, transparent: true, opacity: 0.45 })).rotation.z = Math.PI / 2;
      add(new THREE.CapsuleGeometry(0.2, 1.1, 5, 12), lam(0xc8b8a8)).rotation.z = Math.PI / 2;
      add(new THREE.BoxGeometry(2.3, 0.3, 0.8), lam(0x5a6472), 0, -0.5);
      break;
    case 'plant':
      add(new THREE.BoxGeometry(0.6, 0.1, 0.6), lam(0x6a4a30));
      add(new THREE.BoxGeometry(0.6, 0.8, 0.1), lam(0x6a4a30), 0, 0.4, 0.25);
      for (let k = 0; k < 14; k++) add(new THREE.ConeGeometry(0.08, 0.7, 5), lam(0x4a9a3a, 0x061004), Math.cos(k * 2.4) * 0.4, 0.2 + (k % 5) * 0.12, Math.sin(k * 2.4) * 0.4).rotation.set(k, 0, k * 2);
      break;
    case 'egg':
      add(new THREE.SphereGeometry(0.3, 24, 18), new THREE.MeshStandardMaterial({ color: 0xb8a0e8, emissive: 0x4a2a8a, roughness: 0.4 })).scale.y = 1.35;
      break;
    case 'toy':
      add(new THREE.PlaneGeometry(0.5, 0.38), new THREE.MeshStandardMaterial({ color: 0xf0e8d0, side: THREE.DoubleSide, emissive: 0x2a2618 }));
      add(new THREE.BoxGeometry(0.3, 0.03, 0.02), lit(0x4a6ac8), 0, 0.05);
      add(new THREE.BoxGeometry(0.2, 0.03, 0.02), lit(0xc84a4a), 0, -0.06);
      break;
    case 'box':
      add(new THREE.BoxGeometry(0.4, 0.3, 0.4), lam(0xc84a5a, 0x200408));
      add(new THREE.BoxGeometry(0.42, 0.32, 0.07), lam(0xf0d070));
      add(new THREE.BoxGeometry(0.07, 0.32, 0.42), lam(0xf0d070));
      break;
    case 'crate':
      add(new THREE.BoxGeometry(1.1, 1.9, 0.7), lam(0x8a6a48));
      add(new THREE.BoxGeometry(0.03, 1.8, 0.72), lam(0x2a2018));
      break;
    default:
      add(new THREE.PlaneGeometry(0.34, 0.44), new THREE.MeshStandardMaterial({ color: 0xf0ecd8, side: THREE.DoubleSide, emissive: 0x3a3828 }));
      for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(0.24, 0.015, 0.008), lit(0x555a66), 0, 0.12 - k * 0.07);
  }
  return g;
}

function beingModel(look: string): THREE.Group {
  const g = new THREE.Group(), add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, data: Record<string, number> = {}) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.userData = data;
    g.add(o);
    return o;
  };
  const see = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  if (look === 'jelly') {
    add(new THREE.SphereGeometry(0.45, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), see(0x7affc8, 0.4), 0, 0, 0, { beat: 2 });
    add(new THREE.SphereGeometry(0.2, 16, 12), see(0xd0fff0, 0.7), 0, 0.12, 0, { beat: 3 });
    for (let i = 0; i < 9; i++) add(new THREE.CylinderGeometry(0.015, 0.004, 1.1, 5), see(0x7affc8, 0.45), Math.cos(i * 0.7) * 0.3, -0.55, Math.sin(i * 0.7) * 0.3, { beat: 1.4 });
    g.add(new THREE.PointLight(0x7affc8, 5, 7, 1.8));
  } else if (look === 'shade') {
    for (let i = 0; i < 12; i++) add(new THREE.SphereGeometry(0.22 + (i % 4) * 0.08, 14, 10), new THREE.MeshBasicMaterial({ color: 0x030206 }), Math.cos(i * 2.4) * 0.28, (i % 5) * 0.2 - 0.4, Math.sin(i * 2.4) * 0.28, { beat: 1 + i * 0.3 });
    for (const x of [-0.09, 0.09]) add(new THREE.SphereGeometry(0.03, 8, 6), lit(0xe8d8ff), x, 0.3, 0.5);
  } else if (look === 'robot') {
    add(new THREE.CylinderGeometry(0.28, 0.34, 0.9, 18), lam(0xe0e4ea));
    add(new THREE.SphereGeometry(0.24, 18, 14), lam(0xe0e4ea), 0, 0.62);
    add(new THREE.BoxGeometry(0.26, 0.08, 0.06), lit(0x7ff3ff), 0, 0.64, 0.22);
    add(new THREE.BoxGeometry(0.16, 0.09, 0.05), lam(0x20242c), 0, 0.36, 0.3);
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 18), lam(0xc0a050), 0.2, 0.15, 0.5);
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 12), lam(0x4a9ac8), 0.2, 0.32, 0.5);
  } else if (look === 'moths') {
    for (let i = 0; i < 70; i++) add(new THREE.CircleGeometry(0.035, 3), new THREE.MeshBasicMaterial({ color: i % 3 ? 0xf0dcA0 : 0xffffff, side: THREE.DoubleSide }), 0, 0, 0, { orbit: 0.9 + (i % 7) * 0.3 });
    g.add(new THREE.PointLight(0xf0d090, 3, 5, 1.8));
  } else if (look === 'cat') {
    const fur = lam(0xc87a3a, 0x140800);
    add(new THREE.CapsuleGeometry(0.13, 0.32, 6, 14), fur).rotation.x = Math.PI / 2;
    add(new THREE.SphereGeometry(0.13, 16, 12), fur, 0, 0.12, 0.3);
    for (const x of [-0.07, 0.07]) {
      add(new THREE.ConeGeometry(0.045, 0.1, 6), fur, x, 0.25, 0.29);
      add(new THREE.SphereGeometry(0.02, 8, 6), lit(0xb8ff7a), x * 0.75, 0.15, 0.415);
      for (const z of [-0.18, 0.18]) add(new THREE.CapsuleGeometry(0.035, 0.2, 4, 8), fur, x, -0.16, z).rotation.x = z * 3;
    }
    add(new THREE.CapsuleGeometry(0.03, 0.45, 4, 8), fur, 0, 0.16, -0.38).rotation.x = -0.7;
  } else {
    const cloth = lam(0x6a5a4a), glass = new THREE.MeshStandardMaterial({ color: 0x05060a, metalness: 0.9, roughness: 0.15 });
    add(new THREE.CapsuleGeometry(0.26, 0.5, 6, 14), cloth);
    add(new THREE.SphereGeometry(0.22, 18, 14), glass, 0, 0.6);
    for (const x of [-1, 1]) {
      add(new THREE.CapsuleGeometry(0.09, 0.55, 5, 10), cloth, x * 0.35, 0.2, 0.25).rotation.x = -1.2;
      add(new THREE.CapsuleGeometry(0.11, 0.6, 5, 10), cloth, x * 0.14, -0.75, -0.1).rotation.x = 0.4;
    }
  }
  return g;
}
