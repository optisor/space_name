import { mulberry32 } from '../core/random';
import { Follower } from '../game/follower';
import { Act, type ActHud, type P3, type Prop, type Walker } from './act';

export const REACTOR = { zone: 15, core: 3.4, valves: 7, turn: 7, crew: 2, aboard: 7, hut: 34, stray: 130 } as const;
export const VALVES = [{ name: 'red', colour: 0xe0503a }, { name: 'blue', colour: 0x3a80e0 }, { name: 'yellow', colour: 0xe8c040 }, { name: 'green', colour: 0x40b060 }] as const;

/** The reactor: four wheels to turn in the order on its plate, in short visits, and then the crew to bring out. */
export class ReactorAct extends Act {
  /** The order of the wheels, and where they stand round it. */
  readonly order: readonly number[];
  private readonly people: Walker[] = [];
  private toldCrew = false;
  private readonly core = this.spot(0, 0);
  private readonly hut = this.spot(Math.cos((this.j.seed % 628) / 100) * REACTOR.hut, Math.sin((this.j.seed % 628) / 100) * REACTOR.hut);

  constructor(...a: ConstructorParameters<typeof Act>) {
    super(...a);
    const r = mulberry32(this.j.seed ^ 0x77), o = [0, 1, 2, 3];
    for (let i = 3; i > 0; i--) {
      const k = Math.floor(r() * (i + 1));
      [o[i], o[k]] = [o[k], o[i]];
    }
    this.order = o;
    const f = this.j.facts;
    f.on ??= 0;
    if (this.j.end) return;
    for (let i = 0; i < REACTOR.crew; i++) if (!f[`in${i}`]) {
      const p = this.post(i);
      this.people.push({ id: `crew${i}`, f: new Follower(f[`x${i}`] ?? p.x, f[`y${i}`] ?? p.y, f[`z${i}`] ?? p.z) });
    }
  }
  /** Where one of the crew waits: in the lee of the hut, or, when things are not as the paper said, one of them far out. */
  private post(i: number): P3 {
    const a = (this.j.seed % 628) / 100;
    return i && this.j.twist ? this.spot(Math.cos(a + 2) * REACTOR.stray, Math.sin(a + 2) * REACTOR.stray) : this.spot(this.hut.x - this.at.x + 1.5 * i, this.hut.z - this.at.z + 3.4);
  }
  valve(i: number): P3 {
    const a = i * (Math.PI / 2) + Math.PI / 4;
    return this.spot(Math.cos(a) * REACTOR.valves, Math.sin(a) * REACTOR.valves);
  }
  private get runs(): boolean {
    return this.j.facts.on >= 4;
  }
  props(): Prop[] {
    const f = this.j.facts, hut = this.hut;
    return [
      { id: 'beacon', look: 'beacon', ...this.spot(0, 0, 9), hide: this.runs },
      { id: 'core', look: 'reactor', ...this.spot(0, 0), on: this.runs, n: this.order.reduce((s, v) => s * 4 + v, 0) },
      ...VALVES.map((v, i): Prop => ({ id: `valve${i}`, look: 'valve', ...this.valve(i), colour: v.colour, yaw: -(i * (Math.PI / 2) + Math.PI / 4), on: this.order.indexOf(i) < f.on, n: this.holding === `v${i}` ? this.share : 0 })),
      { id: 'hut', look: 'hut', ...hut, yaw: Math.atan2(this.at.x - hut.x, this.at.z - hut.z) },
    ];
  }
  override walkers(): readonly Walker[] {
    return this.people;
  }
  override solid(x: number, y: number, z: number): boolean {
    const c = this.core, h = this.hut;
    if (y > c.y - 3 && y < c.y + 6 && Math.hypot(x - c.x, z - c.z) < REACTOR.core) return true;
    return y > h.y - 3 && y < h.y + 2.6 && Math.max(Math.abs(x - h.x), Math.abs(z - h.z)) < 1.9;
  }
  override dose(): number {
    if (this.runs || !this.h.walking()) return 0;
    // Under ground beside it is shelter enough.
    return this.flat(this.at) < REACTOR.zone && this.h.player.y > this.h.height(this.at.x, this.at.z) - 5 ? 1 : 0;
  }
  private get near(): number {
    return VALVES.findIndex((_, i) => this.flat(this.valve(i)) < 1.9);
  }
  override step(dt: number): void {
    const f = this.j.facts, i = this.runs || !this.h.walking() ? -1 : this.near;
    if (i >= 0 && this.order.indexOf(i) >= f.on && this.hold(`v${i}`, dt, REACTOR.turn, true)) {
      if (this.order[f.on] === i) {
        f.on++;
        this.h.say(this.runs ? 'It hums. The lights come on, and the counter goes quiet. Now the crew' : `The ${VALVES[i].name} wheel is open: ${f.on} of 4`);
      } else {
        // All of them shut again.
        f.on = 0;
        f.wrong = (f.wrong ?? 0) + 1;
        this.h.say(`Not the ${VALVES[i].name} one yet! It shuts itself down. The order is on its plate`, true);
      }
      this.h.save();
    } else if (i < 0) this.hold('', dt, 1, false);
    const ship = this.h.shuttle();
    for (const w of [...this.people]) {
      const k = Number(w.id.slice(4)), goes = this.runs && !!f[`go${k}`];
      if (this.h.ready(w.f.x, w.f.z)) w.f.step(dt, goes ? (this.h.walking() ? this.h.player : ship) : null, this.h.env, this.h.solid);
      [f[`x${k}`], f[`y${k}`], f[`z${k}`]] = [w.f.x, w.f.y, w.f.z];
      if (goes && ship && Math.hypot(ship.x - w.f.x, ship.z - w.f.z) <= REACTOR.aboard) {
        f[`in${k}`] = 1;
        this.people.splice(this.people.indexOf(w), 1);
        this.h.say(this.people.length ? 'One of the crew climbs into the shuttle' : 'All of the crew are in the shuttle: take them up');
        this.h.save();
      }
    }
    if (this.runs && !this.toldCrew && this.j.twist && this.people.length === 2) {
      this.toldCrew = true;
      this.h.say('The one in the hut says: “Ines went out to look for help. That was yesterday.” Her lamp is on your map', true);
    }
  }
  private get who(): Walker | null {
    return this.people.find((w) => this.flat(w.f) < 3 && Math.abs(w.f.y - this.h.player.y) < 3) ?? null;
  }
  override prompt(): string | null {
    const i = this.runs ? -1 : this.near;
    if (i >= 0 && this.order.indexOf(i) >= this.j.facts.on) return this.holding ? `The ${VALVES[i].name} wheel: ${Math.round(this.share * 100)}%` : `Hold E: turn the ${VALVES[i].name} wheel`;
    const w = this.who;
    if (!w) return null;
    if (!this.runs) return '“Not while it is dark! Start it first”';
    return this.j.facts[`go${w.id.slice(4)}`] ? 'E: they wait here' : 'E: they come with you';
  }
  override use(): void {
    const w = this.who;
    if (!w || !this.runs) return;
    const k = `go${w.id.slice(4)}`;
    this.j.facts[k] = this.j.facts[k] ? 0 : 1;
    this.h.save();
  }
  override leave(): void {
    for (const w of this.people) this.j.facts[`go${w.id.slice(4)}`] = 0;
  }
  /** It broke up with them in it: they get out, and wait. */
  override crashed(): void {
    const f = this.j.facts, q = this.h.player;
    for (let i = 0; i < REACTOR.crew; i++) if (f[`in${i}`] === 1) {
      f[`in${i}`] = 0;
      const x = q.x + 6 + i * 2, z = q.z + 4;
      this.people.push({ id: `crew${i}`, f: new Follower(x, this.h.ground(x, z, 1e4), z) });
    }
  }
  override docked(): void {
    const f = this.j.facts;
    if (!this.runs || this.j.end) return;
    for (let i = 0; i < REACTOR.crew; i++) if (f[`in${i}`]) f[`in${i}`] = 2;
    if (f.in0 && f.in1) this.h.end(this.j, true, Math.max(0.7, 1.1 - 0.1 * (f.wrong ?? 0)));
  }
  line(): { text: string; at: P3 | null } {
    const f = this.j.facts;
    if (!this.runs) return { text: `${f.on} of 4 wheels, in the order on its plate`, at: this.spot(0, 0, 2) };
    const w = this.people.find((p) => !f[`go${p.id.slice(4)}`]) ?? this.people[0];
    if (!w) return { text: 'the crew is in: take them up', at: this.h.shuttle() };
    return f[`go${w.id.slice(4)}`] ? { text: 'lead them to the shuttle', at: this.h.shuttle() } : { text: 'fetch the crew', at: w.f };
  }
  override hud(): ActHud | null {
    if (this.sheet) return super.hud();
    if (this.runs || this.flat(this.at) > REACTOR.zone + 12) return null;
    const hot = this.dose() > 0;
    return { title: 'The reactor', bars: [{ name: hot ? 'Radiation: do not stay' : 'Out of the radiation', share: hot ? 1 : 0, tone: hot ? 'bad' : 'good' }], lines: [{ text: `Next: the ${VALVES[this.order[this.j.facts.on]].name} wheel`, tone: 'good' }], sheet: null };
  }
}
