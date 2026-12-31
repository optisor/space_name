import { mulberry32 } from '../core/random';
import { Act, type ActHud, type P3, type Prop } from './act';

export const RACE = { gates: 9, apart: [95, 150], up: [16, 42], wide: 11, others: 3, pace: [12.5, 17], ready: 3 } as const;
export const PILOTS = ['Bruno Vek', 'Ivy Stroud', 'Old Harko', 'Sanna Lind', 'The Mole', 'Pim Orsay', 'Dagny Roe', 'Mister Ash'] as const;
const COLOURS = [0xff8a6a, 0x8ad0ff, 0xc8a0ff] as const;
const PAYS = [1.5, 0.9, 0.6, 0.3] as const;

/** A race through gates over a real world, against pilots seen as pale ships. */
export class RaceAct extends Act {
  readonly gates: readonly (P3 & { yaw: number })[];
  private readonly length: number;
  readonly others: readonly { name: string; pace: number; seed: number }[];
  /** s since the first gate; below 0 it counts down; null: not flying it. */
  time: number | null = null;
  private next = 0;
  private was: P3 | null = null;
  private place = 0;

  constructor(...a: ConstructorParameters<typeof Act>) {
    super(...a);
    const r = mulberry32(this.j.seed ^ 0x3a1), size = this.h.planet!.meta.size, g: (P3 & { yaw: number })[] = [];
    let dir = Math.atan2(size / 2 - this.at.z, size / 2 - this.at.x) + (r() - 0.5), x = this.at.x, z = this.at.z;
    const bend = r() < 0.5 ? 1 : -1;
    for (let i = 0; i < RACE.gates; i++) {
      const d = RACE.apart[0] + r() * (RACE.apart[1] - RACE.apart[0]);
      if (i) {
        // Near the edge of the surveyed land it turns back towards the middle.
        const ax = x + Math.cos(dir) * (d + 90), az = z + Math.sin(dir) * (d + 90);
        if (Math.min(ax, az) < 160 || Math.max(ax, az) > size - 160) dir = Math.atan2(size / 2 - z, size / 2 - x);
        x += Math.cos(dir) * d;
        z += Math.sin(dir) * d;
        dir += bend * (0.35 + r() * 0.5) * (r() < 0.25 ? -1 : 1);
      }
      g.push({ x, y: this.h.height(x, z) + RACE.up[0] + r() * (RACE.up[1] - RACE.up[0]), z, yaw: 0 });
    }
    // No gate lies much over or under the one before, nor behind a hill on the way there.
    for (let i = 1; i < g.length; i++) {
      const p = g[i - 1], q = g[i];
      let over = -Infinity;
      for (let k = 1; k < 8; k++) over = Math.max(over, this.h.height(p.x + ((q.x - p.x) * k) / 8, p.z + ((q.z - p.z) * k) / 8));
      q.y = Math.max(q.y, over + 6, p.y - 22);
      p.y = Math.max(p.y, q.y - 26, over - 4);
    }
    g.forEach((q, i) => {
      const from = g[Math.max(0, i - 1)], to = g[Math.min(g.length - 1, i + 1)];
      q.yaw = Math.atan2(to.x - from.x, to.z - from.z);
    });
    this.gates = g;
    this.length = g.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - g[i].x, q.y - g[i].y, q.z - g[i].z), 0);
    const names = [...PILOTS];
    this.others = Array.from({ length: RACE.others }, (_, i) => ({
      name: names.splice(Math.floor(r() * names.length), 1)[0], seed: r() * 100,
      // One is slow, one fair, one good; better for those who are trusted more; and one not as the paper said.
      pace: (RACE.pace[0] + ((RACE.pace[1] - RACE.pace[0]) * i) / (RACE.others - 1)) * (1 + 0.04 * this.j.trust) * (this.j.twist && i === 2 ? 1.18 : 1),
    }));
  }
  /** Seconds a pilot takes for all of it, and how far along they are at `t`, m. */
  timeOf(i: number): number {
    return this.length / this.others[i].pace;
  }
  private along(i: number, t: number): number {
    const o = this.others[i];
    return Math.max(0, Math.min(this.length, t * o.pace + Math.sin(t * 0.35 + o.seed) * 7 * Math.min(1, t / 6)));
  }
  private pointAt(m: number): P3 {
    const g = this.gates;
    for (let i = 1; i < g.length; i++) {
      const a = g[i - 1], b = g[i], d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      if (m <= d || i === g.length - 1) {
        const k = Math.min(1, m / d), e = k * k * (3 - 2 * k);
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * e + Math.sin(k * Math.PI) * 2, z: a.z + (b.z - a.z) * k };
      }
      m -= d;
    }
    return g[0];
  }
  /** How far you are, m: the gates behind you, and the way to the next. */
  private mine(p: P3): number {
    let m = 0;
    for (let i = 1; i < this.next; i++) m += Math.hypot(this.gates[i].x - this.gates[i - 1].x, this.gates[i].y - this.gates[i - 1].y, this.gates[i].z - this.gates[i - 1].z);
    if (!this.next || this.next >= this.gates.length) return m;
    const a = this.gates[this.next - 1], b = this.gates[this.next], d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    return m + Math.max(0, d - Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z));
  }
  props(): Prop[] {
    const t = this.time, out: Prop[] = this.gates.map((g, i) => ({ id: `gate${i}`, look: 'gate', x: g.x, y: g.y, z: g.z, yaw: g.yaw, on: i < this.next, n: i === this.next ? 1 : i === this.next + 1 ? 2 : 0 }));
    this.others.forEach((_, i) => {
      const m = t === null ? -1 : this.along(i, Math.max(0, t)), side = [-13, 12, 20][i], p = this.pointAt(Math.max(0, m)), q = this.pointAt(Math.max(0, m) + 3), yaw = Math.atan2(q.x - p.x, q.z - p.z);
      out.push({ id: `ghost${i}`, look: 'ghost', x: p.x + Math.cos(yaw) * side, y: p.y - 3 + i * 1.5, z: p.z - Math.sin(yaw) * side, yaw: yaw + Math.PI, colour: COLOURS[i], hide: t === null });
    });
    return out;
  }
  override step(dt: number): void {
    const f = this.h.flight();
    if (this.j.end || this.sheet) return;
    if (!f) {
      if (this.time !== null && this.h.shuttle()) this.stop('You came down: fly through the first gate to begin again');
      this.was = null;
      return;
    }
    const at = { x: f.x, y: f.y + 3, z: f.z }, was = this.was ?? at, g = this.gates[this.next];
    this.was = at;
    if (this.time !== null) {
      this.time += dt;
      // The others are in long ago.
      if (this.time > this.length / RACE.pace[0] + 90) return this.stop('The others have gone home. Through the first gate to begin again');
    }
    if (!this.through(was, at, g)) return;
    this.next++;
    if (this.time === null) {
      this.time = 0;
      this.h.say(`Go! ${this.others.map((o) => o.name).join(', ')} are beside you`);
    } else if (this.next === this.gates.length) this.finish();
  }
  /** Whether the way from `a` to `b` goes through a gate, either way round. */
  through(a: P3, b: P3, g: P3 & { yaw: number }): boolean {
    const n = { x: Math.sin(g.yaw), z: Math.cos(g.yaw) }, s = (p: P3) => (p.x - g.x) * n.x + (p.z - g.z) * n.z, sa = s(a), sb = s(b);
    if (sa * sb > 0 || sa === sb) return false;
    const k = sa / (sa - sb), x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k, z = a.z + (b.z - a.z) * k;
    return Math.hypot(x - g.x, y - g.y, z - g.z) <= RACE.wide;
  }
  private stop(say = ''): void {
    this.time = null;
    this.next = 0;
    if (say) this.h.say(say);
  }
  private finish(): void {
    const t = this.time!, place = this.others.filter((_, i) => this.timeOf(i) < t).length, f = this.j.facts, best = f.place === undefined ? place : Math.min(f.place, place);
    f.place = best;
    f.best = Math.min(f.best ?? Infinity, t);
    this.place = place;
    this.stop();
    const list = [...this.others.map((o, i) => ({ n: o.name, t: this.timeOf(i) })), { n: 'You', t }].sort((a, b) => a.t - b.t).map((e, i) => `${i + 1}. ${e.n}: ${e.t.toFixed(1)} s`).join('\n');
    this.ask(['First!', 'Second', 'Third', 'Last'][place], `${list}${this.j.twist && place ? '\nSomebody has more engine than the rules allow. Nobody here seems to mind.' : ''}`, [`Hand in ${place === best ? 'this' : 'your best'} place: ${Math.round(PAYS[best] * 100)}% of the pay`, 'Fly it again'], (n) => {
      if (!n) this.h.end(this.j, true, PAYS[best]);
      this.h.save();
    });
    this.h.save();
  }
  override crashed(): void {
    this.stop();
  }
  override docked(): void {
    this.stop();
    // Whoever flew it and went home has handed it in.
    if (this.j.facts.place !== undefined && !this.j.end) this.h.end(this.j, true, PAYS[this.j.facts.place]);
  }
  line(): { text: string; at: P3 | null } {
    if (this.j.end) return { text: 'done: the station pays', at: null };
    return { text: this.time === null ? 'fly through the first gate' : `gate ${Math.min(this.next + 1, this.gates.length)} of ${this.gates.length}`, at: this.gates[Math.min(this.next, this.gates.length - 1)] };
  }
  override hud(): ActHud | null {
    if (this.sheet) return super.hud();
    const f = this.h.flight(), t = this.time;
    if (!f || t === null) return null;
    const me = this.mine(f), before = this.others.filter((_, i) => this.along(i, t) > me).length;
    return {
      title: `${['1st', '2nd', '3rd', '4th'][before]} of 4 · ${t.toFixed(1)} s`, sheet: null, lines: [],
      bars: [{ name: 'You', share: me / this.length, tone: 'good' }, ...this.others.map((o, i) => ({ name: o.name, share: this.along(i, t) / this.length, tone: 'plain' as const }))],
    };
  }
}
