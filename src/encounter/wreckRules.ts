import { mulberry32 } from '../core/random';
import type { WreckChoice, WreckTale } from '../data/secrets/derelicts';
import { free, planWreck, roomAt, type P3, type RoomKind, type WreckPlan, type WreckRoom } from './wreckPlan';

export const WRECK = {
  body: 0.35, push: 2.4, drag: 0.35, most: 3.2, bounce: 0.35, // m, m/s², 1/s, m/s, share of the speed a wall gives back
  reach: 2.1,   // m to what E does something to
  air: 600,     // s in the suit when you go in
  touch: 45,    // s of air one touch of what tears a suit takes
  seen: 0.9,    // cosine: nearer the middle of the lamp than this it is in the light
} as const;
export type ItemKind = 'fuse' | 'breaker' | 'recorder' | 'note' | 'thing' | 'out';
export interface Item extends P3 { id: string; kind: ItemKind; name: string; done: boolean; title: string; text: string; look: string; choices: readonly WreckChoice[] }
export interface Moves { along: number; side: number; up: number }
export interface Being extends P3 { awake: boolean; vx: number; vy: number; vz: number; rest: number; /** Room it goes round to next. */ next: number; gone: boolean }

const len = (x: number, y: number, z: number) => Math.hypot(x, y, z);

/** You, floating through her, and all there is aboard. It knows no picture. */
export class WreckRun {
  readonly plan: WreckPlan;
  readonly items: Item[] = [];
  x = 0; y = 0; z = 4;
  vx = 0; vy = 0; vz = 0;
  yaw = 0; pitch = 0;
  air: number = WRECK.air;
  fuse = false;
  power = false;
  recorder = false;
  /** What was decided: its share of the pay and what is said of it. */
  share = 1;
  say: string | null = null;
  readonly said: string[] = [];
  sheet: { title: string; text: string; choices: readonly WreckChoice[]; item: Item | null } | null = null;
  end: 'won' | 'left' | 'dead' | null = null;
  readonly being: Being | null;
  private time = 0;

  constructor(seed: number, readonly tale: WreckTale, facts: Readonly<Record<string, number>> = {}) {
    this.plan = planWreck(seed);
    const r = mulberry32(seed ^ 0x9e11), spot = (k: RoomKind, n: number): P3 => {
      const m = this.room(k), a = r() * 6.28 + n * 2.1, q = (lo: number, hi: number, v: number) => (lo + hi) / 2 + v * Math.max(0, (hi - lo) / 2 - 0.9);
      return { x: q(m.lo.x, m.hi.x, Math.cos(a) * 0.95), y: q(m.lo.y, m.hi.y, Math.sin(n * 1.7) * 0.7), z: q(m.lo.z, m.hi.z, Math.sin(a) * 0.95) };
    };
    const add = (kind: ItemKind, id: string, at: P3, o: Partial<Item> = {}) => this.items.push({ id, kind, ...at, name: id, done: false, title: '', text: '', look: kind, choices: [], ...o });
    const back = (k: RoomKind): P3 => {
      const m = this.room(k);
      return { x: m.mid.x + m.way.x * ((m.hi.x - m.lo.x) / 2 - 0.5), y: m.mid.y + m.way.y * ((m.hi.y - m.lo.y) / 2 - 0.5), z: m.mid.z };
    };
    add('out', 'lock', { x: 0, y: 0, z: 5.6 }, { name: 'the shuttle' });
    const hides = (['store', 'hold', 'galley', 'quarters'] as const)[Math.floor(r() * 4)];
    add('fuse', 'fuse', spot(hides, 0), { name: 'a power fuse' });
    add('breaker', 'breaker', back('engine'), { name: 'her main switch' });
    add('recorder', 'recorder', { x: 0, y: -1.2, z: this.room('bridge').lo.z + 1 }, { name: 'her recorder' });
    tale.notes.forEach((n, i) => add('note', `note${i}`, spot(n.room, i + 1), { name: n.name ?? 'something written', title: n.title, text: n.text, look: n.look ?? 'note' }));
    (tale.things ?? []).forEach((n, i) => add('thing', `thing${i}`, spot(n.room, i + 5), { name: n.name, title: n.title, text: n.text, look: n.look, choices: n.choices ?? [] }));
    this.fuse = !!facts.fuse;
    this.power = !!facts.power;
    if (this.fuse || this.power) this.items.find((i) => i.kind === 'fuse')!.done = true;
    if (this.power) this.items.find((i) => i.kind === 'breaker')!.done = true;
    // It begins as far from the lock as there is a room.
    const b = tale.being, home = b && [...this.plan.rooms].filter((k) => k.kind !== 'lock' && k.kind !== 'spine' && k.kind !== 'bridge').sort((a, c) => a.mid.z - c.mid.z)[0];
    this.being = b && home ? { ...home.mid, awake: b.wakes === 'start', vx: 0, vy: 0, vz: 0, rest: 0, next: 0, gone: false } : null;
    if (this.being && b!.wakes === 'power' && this.power) this.being.awake = true;
    this.tell(tale.enter);
  }

  room(k: RoomKind): WreckRoom {
    return this.plan.rooms.find((r) => r.kind === k)!;
  }
  get here(): WreckRoom | null {
    return roomAt(this.plan, this.x, this.y, this.z);
  }
  private tell(text: string): void {
    this.say = text;
    this.said.push(text);
  }
  facts(): Record<string, number> {
    return { fuse: this.fuse ? 1 : 0, power: this.power ? 1 : 0 };
  }
  /** What to do next, in a few words. */
  get goal(): string {
    if (this.recorder) return 'Back to the shuttle with it';
    if (this.power) return 'Her recorder is on the bridge';
    return this.fuse ? 'Put the fuse into the main switch, in the engine room' : 'Find a power fuse';
  }
  ahead(): P3 {
    const c = Math.cos(this.pitch);
    return { x: -Math.sin(this.yaw) * c, y: Math.sin(this.pitch), z: -Math.cos(this.yaw) * c };
  }

  /** What is in reach and looked at. */
  aimed(): Item | null {
    const a = this.ahead();
    let best: Item | null = null, least = Infinity;
    for (const i of this.items) {
      if (i.done || (i.kind === 'recorder' && !this.power)) continue;
      const dx = i.x - this.x, dy = i.y - this.y, dz = i.z - this.z, d = len(dx, dy, dz);
      if (d > WRECK.reach || (d > 0.7 && (dx * a.x + dy * a.y + dz * a.z) / d < 0.72) || d >= least) continue;
      best = i;
      least = d;
    }
    return best;
  }
  prompt(): string | null {
    const i = this.aimed();
    if (!i) return null;
    if (i.kind === 'out') return this.recorder ? 'E: into the shuttle, and away' : 'E: back into the shuttle';
    if (i.kind === 'breaker') return this.fuse ? 'E: put the fuse in' : 'Her main switch: a fuse is missing';
    return i.kind === 'fuse' ? 'E: take the fuse' : i.kind === 'recorder' ? 'E: take her recorder' : `E: ${i.kind === 'note' ? 'read' : 'look at'} ${i.name}`;
  }
  use(): void {
    if (this.sheet) {
      if (!this.sheet.choices.length) this.sheet = null;
      return;
    }
    const i = this.aimed();
    if (!i || this.end) return;
    if (i.kind === 'out') this.end = this.recorder ? 'won' : 'left';
    else if (i.kind === 'fuse') {
      i.done = this.fuse = true;
      this.tell('A fuse, and it is whole. It goes into the main switch');
    } else if (i.kind === 'breaker') {
      if (!this.fuse) return this.tell('The fuse is gone from it. There will be another aboard');
      i.done = this.power = true;
      this.tell(this.tale.onPower);
      this.wake('power');
    } else if (i.kind === 'recorder') {
      this.sheet = { title: 'Her recorder', text: this.tale.recorder, choices: this.tale.choices, item: i };
    } else this.sheet = { title: i.title, text: i.text, choices: i.choices, item: i };
  }
  choose(n: number): void {
    const s = this.sheet, c = s?.choices[n];
    if (!s || !c) return;
    this.sheet = null;
    this.share *= c.share ?? 1;
    if (s.item) s.item.done = true;
    if (s.item?.kind === 'recorder') {
      this.recorder = true;
      this.wake('recorder');
    }
    if (c.stills && this.being) this.being.gone = true;
    if (c.air) this.air = Math.max(20, this.air + c.air);
    this.tell(c.say);
  }
  private wake(at: 'power' | 'recorder'): void {
    if (this.being && this.tale.being!.wakes === at) this.being.awake = true;
  }

  step(dt: number, k: Readonly<Moves>): void {
    if (this.end || this.sheet) return;
    this.time += dt;
    this.air = Math.max(0, this.air - dt);
    if (this.air <= 0) {
      this.end = 'dead';
      return;
    }
    const a = this.ahead(), sx = Math.cos(this.yaw), sz = -Math.sin(this.yaw), P = WRECK.push * dt, drag = Math.exp(-WRECK.drag * dt);
    this.vx = (this.vx + (a.x * k.along + sx * k.side) * P) * drag;
    this.vy = (this.vy + (a.y * k.along + k.up) * P) * drag;
    this.vz = (this.vz + (a.z * k.along + sz * k.side) * P) * drag;
    const v = len(this.vx, this.vy, this.vz);
    if (v > WRECK.most) {
      const f = WRECK.most / v;
      this.vx *= f;
      this.vy *= f;
      this.vz *= f;
    }
    for (const ax of ['x', 'y', 'z'] as const) {
      const w = `v${ax}` as const, to = { x: this.x, y: this.y, z: this.z };
      to[ax] += this[w] * dt;
      if (free(this.plan, this.power, to.x, to.y, to.z, WRECK.body)) this[ax] = to[ax];
      else this[w] *= -WRECK.bounce;
    }
    if (this.being && !this.being.gone && this.being.awake) this.live(dt, this.being);
  }

  /** The other one aboard: it goes from room to room by the passage, or after you. */
  private live(dt: number, b: Being): void {
    const t = this.tale.being!, dx = this.x - b.x, dy = this.y - b.y, dz = this.z - b.z, d = len(dx, dy, dz) || 1, a = this.ahead();
    const lit = d < 14 && -(dx * a.x + dy * a.y + dz * a.z) / d > WRECK.seen;
    b.rest = Math.max(0, b.rest - dt);
    let to: P3 = this, speed = t.speed;
    if (t.way === 'rounds') {
      const rooms = this.plan.rooms.filter((r) => r.kind !== 'bridge' && r.kind !== 'spine');
      to = rooms[b.next % rooms.length].mid;
      if (len(to.x - b.x, to.y - b.y, to.z - b.z) < 1) b.next++;
    } else if (t.way === 'near') {
      // Comes to a few metres, and no further.
      if (d < 3.2) speed = d < 2.2 ? -speed : 0;
    }
    if (t.light === 'stops' && lit) speed = 0;
    if (t.light === 'flees' && lit) speed = -speed * 1.4;
    if (b.rest > 0) speed = -t.speed;
    const g = this.steer(b, to), n = len(g.x - b.x, g.y - b.y, g.z - b.z) || 1, e = 1 - Math.exp(-dt * 2.5);
    b.vx += (((g.x - b.x) / n) * speed - b.vx) * e;
    b.vy += (((g.y - b.y) / n) * speed - b.vy) * e;
    b.vz += (((g.z - b.z) / n) * speed - b.vz) * e;
    for (const ax of ['x', 'y', 'z'] as const) {
      const q = { x: b.x, y: b.y, z: b.z };
      q[ax] += b[`v${ax}`] * dt;
      if (free(this.plan, this.power, q.x, q.y, q.z, 0.3)) b[ax] = q[ax];
    }
    if (d < 1.1 && b.rest <= 0) {
      b.rest = 6;
      if (t.touch === 'tears') this.air = Math.max(0, this.air - WRECK.touch);
      else if (t.touch === 'gives') this.air = Math.min(WRECK.air, this.air + 60);
      this.tell(t.says);
    }
  }
  /** The next point on the way: through the doors, by the passage. */
  private steer(b: P3, to: P3): P3 {
    const here = roomAt(this.plan, b.x, b.y, b.z), there = roomAt(this.plan, to.x, to.y, to.z);
    if (!there || here === there) return to;
    const by = (r: WreckRoom): P3 => ({ x: r.door.x - r.way.x * 1.6, y: r.door.y - r.way.y * 1.6, z: r.door.z - r.way.z * 1.6 });
    if (here && here.kind !== 'spine') {
      const d = here.door;
      return len(b.x - d.x, b.y - d.y, b.z - d.z) > 0.9 ? d : by(here);
    }
    if (there.kind === 'spine') return to;
    const p = by(there);
    // In the passage: along to its door first; in the doorway (no room of its own) straight on.
    return here && len(b.x - p.x, b.y - p.y, b.z - p.z) > 0.9 && len(b.x - there.door.x, b.y - there.door.y, b.z - there.door.z) > 1.5 ? p : there.mid;
  }
}
