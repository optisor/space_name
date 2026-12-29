import { callerLooks } from '../data/callers';
import { PASSENGERS, type PassengerTale } from '../data/passengers';
import { Follower } from '../game/follower';
import { Act, type ActHud, type FaceMood, type P3, type Prop, type Walker } from './act';

export const RIDE = { near: 9, aboard: 7, out: 90, pull: 5.5, lean: 0.55, hurts: 9, eases: 2.2, bent: 35, say: 9 } as const;
/** Where they are: with you in the shuttle on the way there, out and walking, at the place, and in the shuttle again. */
const IN = 0, OUT = 1, BACK = 2;

/** Somebody who has never flown: gently there, to the place they want to see, and gently back. */
export class PassengerAct extends Act {
  readonly tale: PassengerTale;
  private who: Walker | null = null;
  private readonly v = { x: 0, y: 0, z: 0 };
  private flew = false;
  private sinceSaid = 0;
  private said = '';
  private worst: FaceMood = 'rest';

  constructor(...a: ConstructorParameters<typeof Act>) {
    super(...a);
    this.tale = PASSENGERS[(this.j.facts.tale ??= this.j.seed % PASSENGERS.length) % PASSENGERS.length];
    const f = this.j.facts;
    f.ease ??= 80;
    f.sum ??= 0;
    f.t ??= 0;
    this.said = this.tale.first;
    if (this.j.stage === OUT && !this.j.end) this.who = { id: 'rider', f: new Follower(f.x, f.y, f.z) };
  }
  get mood(): FaceMood {
    const e = this.j.facts.ease;
    return e > 72 ? 'glad' : e > 42 ? 'rest' : e > 14 ? 'scared' : 'sick';
  }
  /** 0 to 1: how well the ride went so far. */
  get ride(): number {
    const f = this.j.facts;
    return f.t < 5 ? 0.8 : f.sum / f.t / 100;
  }
  props(): Prop[] {
    const done = !!this.j.facts.seen;
    return [{ id: 'beacon', look: 'beacon', ...this.spot(0, 0), hide: done }, { id: 'view', look: 'view', ...this.spot(0, 0), yaw: (this.j.seed % 628) / 100 }];
  }
  override walkers(): readonly Walker[] {
    return this.who ? [this.who] : [];
  }
  private speak(lines: readonly string[]): void {
    this.sinceSaid = 0;
    this.said = lines[Math.floor(this.h.time() / 7) % lines.length];
  }
  override step(dt: number): void {
    const f = this.j.facts, s = this.h.flight(), w = this.who;
    if (this.j.end) return;
    this.sinceSaid += dt;
    if (!w && s) {
      // What throws them about: how the speed changes, and how far she leans.
      const pull = this.flew && dt > 0 ? Math.hypot(s.vx - this.v.x, s.vy - this.v.y, s.vz - this.v.z) / dt : 0, bad = Math.max(0, (pull - RIDE.pull) / RIDE.pull) + Math.max(0, (s.tilt - RIDE.lean) / 0.35);
      this.v.x = s.vx;
      this.v.y = s.vy;
      this.v.z = s.vz;
      this.flew = true;
      f.ease = Math.max(0, Math.min(100, f.ease + (bad > 0 ? -Math.min(3, bad) * RIDE.hurts : RIDE.eases) * dt));
      f.sum += f.ease * dt;
      f.t += dt;
      const m = this.mood, rank = ['glad', 'rest', 'scared', 'sick'];
      if (rank.indexOf(m) > 1 && rank.indexOf(m) > rank.indexOf(this.worst)) this.speak(this.tale.scared);
      else if (this.sinceSaid > 26 && m !== 'scared' && m !== 'sick') this.speak(this.tale.calm);
      this.worst = m;
    } else this.flew = false;
    if (!w) return;
    const ship = this.h.shuttle(), to = f.waits ? null : this.h.walking() ? this.h.player : ship;
    if (this.h.ready(w.f.x, w.f.z)) w.f.step(dt, to, this.h.env, this.h.solid);
    [f.x, f.y, f.z] = [w.f.x, w.f.y, w.f.z];
    if (!f.seen && Math.hypot(w.f.x - this.at.x, w.f.z - this.at.z) < 5) this.arrive();
    if (f.seen && ship && !f.waits && Math.hypot(ship.x - w.f.x, ship.z - w.f.z) <= RIDE.aboard) {
      this.who = null;
      this.j.stage = BACK;
      this.said = '“Home, then.”';
      this.h.say(`${this.tale.who} is in the shuttle: take them home`);
      this.h.save();
    }
  }
  private arrive(): void {
    const f = this.j.facts, t = this.j.twist ? this.tale.twist : this.tale;
    f.seen = 1;
    f.waits = 1;
    this.ask(this.tale.who, t.there, t.choices.map((c) => c.text), (n) => {
      const c = t.choices[n];
      f.waits = 0;
      f.more = c.share ?? 0;
      if (c.stays) {
        f.stays = 1;
        f.waits = 1;
        this.j.stage = BACK;
      }
      this.h.say(c.say);
      this.h.save();
    });
    this.h.save();
  }
  private get byMark(): boolean {
    return this.flat(this.at) < RIDE.out;
  }
  override prompt(): string | null {
    const ship = this.h.shuttle(), w = this.who, f = this.j.facts;
    if (this.j.end) return null;
    if (!w && this.j.stage === IN && ship && this.flat(ship) < RIDE.near) return this.byMark ? `E: help ${this.tale.who} out` : null;
    if (w && !f.stays && this.flat(w.f) < 3) return f.waits ? 'E: come with me' : 'E: wait here';
    return null;
  }
  override use(): void {
    const ship = this.h.shuttle(), f = this.j.facts, w = this.who;
    if (w) f.waits = f.waits ? 0 : 1;
    else if (ship) {
      const q = this.h.player;
      this.who = { id: 'rider', f: new Follower(q.x + 1.2, this.h.ground(q.x + 1.2, q.z, q.y + 1), q.z) };
      this.j.stage = OUT;
      this.h.say(`${this.tale.who} walks after you: lead them to the mark`);
    }
    this.h.save();
  }
  override leave(): void {
    if (this.who) this.j.facts.waits = 1;
  }
  override landed(hard: boolean): void {
    if (this.who || this.j.end) return;
    if (hard) {
      this.j.facts.ease = Math.max(0, this.j.facts.ease - RIDE.bent);
      this.speak(this.tale.scared);
    }
    this.h.save();
  }
  override crashed(): void {
    if (this.who || this.j.facts.stays || this.j.end) return;
    this.h.say(`${this.tale.who} was in the shuttle. The rescue service has them, alive. They will not fly again`, true);
    this.h.end(this.j, false);
  }
  override docked(): void {
    const f = this.j.facts;
    if (this.j.stage !== BACK || this.who && !f.stays || this.j.end) return;
    this.h.end(this.j, true, Math.max(0.3, 0.35 + this.ride * 0.85 + (f.more ?? 0)));
  }
  line(): { text: string; at: P3 | null } {
    const f = this.j.facts, m = this.spot(0, 0);
    if (this.j.stage === IN) return { text: this.byMark && this.h.shuttle() ? 'help them out' : 'fly gently to the mark', at: this.byMark ? this.h.shuttle() ?? m : m };
    if (this.j.stage === BACK) return { text: f.stays ? 'they stay: go home' : 'gently home', at: this.h.shuttle() };
    return f.seen ? { text: 'back to the shuttle', at: this.h.shuttle() } : { text: 'lead them to the mark', at: m };
  }
  override hud(): ActHud | null {
    const f = this.j.facts, rides = !this.who && !f.stays && !this.j.end && (this.h.aboard() || !!this.h.flight());
    if (!rides) return super.hud();
    const m = this.mood;
    return {
      title: this.tale.who, sheet: this.sheet, lines: [],
      bars: [{ name: { glad: 'At ease', rest: 'Holding on', scared: 'Afraid', sick: 'Sick' }[m], share: f.ease / 100, tone: m === 'glad' ? 'good' : m === 'rest' ? 'plain' : 'bad' }],
      face: { id: `rider-${this.j.seed}`, looks: { ...callerLooks(this.j.seed), ...(this.tale.id === 'boy' ? { age: 0, beard: undefined } : {}) }, mood: m, says: this.sinceSaid < RIDE.say ? this.said : '' },
    };
  }
}
