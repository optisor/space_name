import type { Good } from '../data/worlds';
import { amount, goodName, haveKg, takeKg, timeText } from '../game/contracts';
import { networkOf } from '../game/base';
import { mulberry32 } from '../core/random';
import { Act, type P3, type Prop } from './act';

export const TOWN = { round: 26, ring: 38, solar: 2, battery: 1, lamps: 1, builds: 1200, most: 14, done: 4, near: 4, pause: 2400, over: 1.6 } as const;
/** What they ask for, load by load; the last ones go round. `kg` they can build a house from; `cr`: for each kg, once the contract is over. */
export const WANTS: readonly { good: Good; kg: number; cr: number; why: string }[] = [
  { good: 'brick', kg: 2000, cr: 0.5, why: 'walls for the first house' }, { good: 'water', kg: 1500, cr: 0.6, why: 'water for the winter, whenever that is' },
  { good: 'glass', kg: 800, cr: 1.2, why: 'windows: they want to look out' }, { good: 'iron', kg: 2500, cr: 0.9, why: 'beams, and a bell' },
  { good: 'brick', kg: 3000, cr: 0.5, why: 'a school' }, { good: 'water', kg: 3000, cr: 0.6, why: 'a garden' },
];
export const townFact = (world: string, what = ''): string => `town.${world}${what ? `.${what}` : ''}`;

/** A town (special contracts design): you build the first shelter, then bring what they ask for; they build the rest themselves, also while you are away. */
export class TownAct extends Act {
  private since = Infinity;
  private seen = { solar: 0, battery: 0, lamps: 0, hatch: false, wired: false };

  private get world(): string {
    return this.h.planet!.meta.id;
  }
  private fact(what: string): number {
    return this.h.memory.get(townFact(this.world, what));
  }
  private put(what: string, v: number): void {
    this.h.memory.set(townFact(this.world, what), v, this.h.time());
  }
  get founded(): boolean {
    return this.fact('') > 0;
  }
  get houses(): number {
    return this.fact('houses');
  }
  private get want(): (typeof WANTS)[number] {
    return WANTS[this.fact('brought') % WANTS.length];
  }
  private get depot(): P3 {
    return this.spot(0, 0);
  }
  /** Where the houses stand: on two rings round the depot, on the flattest place near each point of them. */
  house(i: number): P3 & { yaw: number } {
    const r = mulberry32(this.j.seed ^ (i * 77 + 5)), a = i * 2.399 + (this.j.seed % 628) / 100, d = TOWN.ring + (i % 2) * 13 + r() * 4;
    let best = this.spot(Math.cos(a) * d, Math.sin(a) * d), least = Infinity;
    for (let k = 0; k < 7; k++) {
      const p = this.spot(Math.cos(a) * d + (r() - 0.5) * 9, Math.sin(a) * d + (r() - 0.5) * 9), h = [[3, 0], [-3, 0], [0, 3], [0, -3]].map(([x, z]) => this.h.height(p.x + x, p.z + z)), steep = Math.max(...h) - Math.min(...h);
      if (steep >= least) continue;
      least = steep;
      best = { ...p, y: Math.min(...h) };
    }
    return { ...best, yaw: Math.atan2(this.at.x - best.x, this.at.z - best.z) };
  }
  private readonly homes: (P3 & { yaw: number })[] = [];
  props(): Prop[] {
    const n = this.houses;
    while (this.homes.length < n) this.homes.push(this.house(this.homes.length));
    return [
      { id: 'beacon', look: 'beacon', ...this.depot, hide: this.founded }, { id: 'flag', look: 'flag', ...this.depot, on: this.founded, n },
      { id: 'depot', look: 'depot', ...this.spot(3.2, 0), hide: !this.founded, on: this.fact('stock') > 0 },
      ...this.homes.slice(0, n).map((h, i): Prop => ({ id: `house${i}`, look: i % 5 === 4 ? 'dome' : 'house', ...h, n: i })),
    ];
  }
  override solid(x: number, y: number, z: number): boolean {
    return this.homes.slice(0, this.houses).some((h) => y > h.y - 2 && y < h.y + 3 && Math.hypot(x - h.x, z - h.z) < 2.5);
  }
  /** What stands of the first shelter. */
  private look(): void {
    const b = this.h.base, near = (o: { x: number; z: number }) => Math.hypot(o.x - this.at.x, o.z - this.at.z) <= TOWN.round, m = b.modules.filter(near), net = networkOf(b);
    const solar = m.filter((k) => k.kind === 'solar'), battery = m.filter((k) => k.kind === 'battery');
    this.seen = { solar: solar.length, battery: battery.length, lamps: b.lamps.filter((l) => near(l) && b.lampOn(l.id)).length, hatch: b.hatches.some(near), wired: solar.some((s) => battery.some((k) => net.get(s.id) !== undefined && net.get(s.id) === net.get(k.id))) };
  }
  private get ready(): boolean {
    const s = this.seen;
    return s.solar >= TOWN.solar && s.battery >= TOWN.battery && s.lamps >= TOWN.lamps && s.hatch && s.wired;
  }
  override step(dt: number): void {
    this.since += dt;
    if (this.since < 1) return;
    this.since = 0;
    if (this.founded) return this.grow();
    if (this.j.end) return;
    if (Math.hypot(this.at.x - this.h.player.x, this.at.z - this.h.player.z) > 80 || !this.h.ready(this.at.x, this.at.z)) return;
    this.look();
  }
  /** They built while the clock ran: one house after another, for as long as there is something to build from. */
  private grow(): void {
    const now = this.h.time();
    let n = this.houses, stock = this.fact('stock'), at = this.fact('at');
    if (!stock) return;
    while (stock > 0 && now >= at && n < TOWN.most) {
      n++;
      stock--;
      at += TOWN.builds;
      this.h.say(n === 1 ? 'The first house of the town stands' : `The town has ${n} houses now`);
    }
    if (n === this.houses) return;
    this.put('houses', n);
    this.put('stock', stock);
    this.put('at', at);
    if (n >= TOWN.done && this.j.kind === 'town' && !this.j.end && this.j.id !== 'old') {
      this.h.end(this.j, true, 1);
      this.h.say('Forty people live here now. The scientists pay at the station, and the town will still have work for you');
    }
    this.h.save();
  }
  private get by(): boolean {
    return this.h.walking() && this.flat(this.founded ? this.spot(3.2, 0) : this.depot) < TOWN.near;
  }
  private get kg(): number {
    return haveKg(this.want.good, this.h.here(), this.h.ores);
  }
  private get rests(): number {
    return this.fact('next') - this.h.time();
  }
  override prompt(): string | null {
    if (!this.by) return null;
    if (!this.founded) return this.ready ? 'E: found the town' : null;
    if (this.rests > 0) return null;
    const w = this.want;
    return this.kg + 1e-6 >= w.kg ? `E: give them ${amount(w.kg)} of ${goodName(w.good).toLowerCase()}` : null;
  }
  override use(): void {
    if (!this.founded) {
      if (!this.ready) return;
      const now = this.h.time();
      this.put('', 1);
      this.put('x', Math.round(this.at.x));
      this.put('z', Math.round(this.at.z));
      this.put('seed', this.j.seed % 1e6);
      this.put('at', now);
      this.j.stage = 1;
      const near = (o: { x: number; z: number }) => Math.hypot(o.x - this.at.x, o.z - this.at.z) <= TOWN.round, b = this.h.base;
      for (const o of [...b.modules, ...b.poles, ...b.lamps, ...b.hatches]) if (near(o)) b.theirs.add(o.id);
      this.ask('The first evening', this.j.twist ? 'The ship comes down with sixty people, not forty. Nobody at the station had the heart to say no to the other twenty. They look at the one lamp, and at you. “It is perfect,” says somebody.' : 'The ship comes down, and forty people get out, very slowly. A woman puts her hand on the wall you built. “It is warm,” she says to the others.', ['We will need more bricks']);
      return this.h.save();
    }
    const w = this.want, now = this.h.time();
    if (this.kg + 1e-6 < w.kg || this.rests > 0) return;
    takeKg(w.good, w.kg, this.h.here(), this.h.ores);
    if (!this.fact('stock')) this.put('at', now + TOWN.builds);
    this.put('stock', this.fact('stock') + 1);
    this.put('brought', this.fact('brought') + 1);
    if (this.j.id === 'old') {
      const cr = Math.round((w.kg * w.cr * TOWN.over) / 10) * 10;
      this.h.pay(cr);
      this.put('next', now + TOWN.pause);
      this.h.say(`The town pays you ${cr.toLocaleString('en-US')} cr`);
    } else this.h.say(`They carry it off, all of them at once: ${w.why}. A new house takes them ${timeText(TOWN.builds)}`);
    this.h.save();
  }
  line(): { text: string; at: P3 | null } {
    const at = this.founded ? this.spot(3.2, 0) : this.depot;
    if (!this.founded) {
      const s = this.seen, out: string[] = [];
      if (s.solar < TOWN.solar) out.push(`${s.solar} of ${TOWN.solar} panels`);
      if (s.battery < TOWN.battery) out.push('a battery');
      else if (s.solar >= TOWN.solar && !s.wired) out.push('a wire between them');
      if (s.lamps < TOWN.lamps) out.push('a lit lamp');
      if (!s.hatch) out.push('a hatch for the shelter');
      return { text: out.length ? `build by the mark: ${out.join(', ')}` : 'it stands: raise the flag', at };
    }
    const w = this.want, stock = this.fact('stock');
    if (this.j.id === 'old' && this.rests > 0) return { text: `${this.houses} houses`, at: null };
    return { text: `${this.houses} houses${stock ? `, ${stock} to build` : ''} · bring ${amount(w.kg)} of ${goodName(w.good).toLowerCase()}`, at };
  }
}
