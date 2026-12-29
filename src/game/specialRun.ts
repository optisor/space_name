import { CLIENTS, type ClientId } from '../data/clients';
import { SPECIAL, type SpecialKind } from '../data/special';
import { TUNING as T } from '../data/tuning';
import type { WorldFacts } from '../data/worlds';
import { WRECK_TALES } from '../data/secrets/derelicts';
import { SpinScene } from '../encounter/spin';
import { WreckScene } from '../encounter/wreck';
import { WRECK } from '../encounter/wreckRules';
import type { SceneEnd, SpaceScene } from '../encounter/types';
import type { Meeting } from '../space/system';
import { MEET } from '../space/system';
import type { Voyage } from '../space/voyage';
import type { Contracts } from './contracts';
import type { Market } from './market';
import type { Memory } from './memory';
import type { Specials, SpecialJob, SpecialOffer } from './special';

const S = T.special;
/** The kinds that are played beside a place in space. */
const MET: readonly SpecialKind[] = ['spin', 'derelict'];
const NAMES: Partial<Record<SpecialKind, string>> = { spin: 'The spinning ship', derelict: 'The silent ship' };

/** What special work sees of the journey. */
export interface RunHost {
  readonly special: Specials;
  readonly contracts: Contracts;
  readonly memory: Memory;
  readonly market: Market;
  readonly voyage: Voyage;
  time(): number;
  worlds(): readonly WorldFacts[];
  /** The one who does it dies out there: who it was. */
  loseYou(): string;
  /** A gift from a client whose trust reached 2 or 4: what it is. */
  gift(c: ClientId, level: number): string;
  save(): void;
}
/** A call that waits for an answer. */
export interface Call { offer: SpecialOffer; left: number }

/** What special work does in the journey: its places in space, its scenes, the calls, and what follows when it is over. */
export class SpecialRun {
  /** s of this flight, and its call: not looked at yet, on its way, waiting, or over. */
  private flown = 0;
  private next: { offer: SpecialOffer; after: number } | null | undefined;
  private waits: Call | null = null;

  constructor(private readonly h: RunHost) {}

  /** A flight begins: at most one call reaches it. */
  undocked(): void {
    this.h.memory.add('did.flights', 1, this.h.time());
    this.flown = 0;
    this.next = undefined;
    this.waits = null;
  }

  // ---------- places in space ----------

  /** Gives work in space its place: near the station, or, called for by radio, near her. */
  private place(j: SpecialJob): void {
    const y = this.h.voyage, st = y.station, r = 196 + (j.seed % 15), w = Math.sqrt(st.parent!.mu / r ** 3), now = this.h.time(), side = (j.seed >> 5) & 1 ? 1 : -1;
    const from = j.way === 'radio' ? Math.atan2(y.p.z, y.p.x) : st.a0 + st.w * now;
    j.facts.r = r;
    j.facts.a0 = (from + side * (0.32 + ((j.seed >> 7) % 10) * 0.02) - w * now) % (Math.PI * 2);
  }
  /** Every place in space there is work at now. */
  meetings(): Meeting[] {
    return this.h.special.jobs.filter((j) => MET.includes(j.kind) && !j.end).map((j) => {
      if (j.facts.r === undefined) this.place(j);
      return { id: MEET + j.id, name: NAMES[j.kind]!, r: j.facts.r, a0: j.facts.a0 };
    });
  }
  jobAt(body: string): SpecialJob | null {
    return body.startsWith(MEET) ? this.h.special.job(body.slice(MEET.length)) : null;
  }
  /** What is played at a place in space, or null when there is nothing left to do there. */
  scene(body: string): SpaceScene | null {
    const j = this.jobAt(body);
    if (!j || j.end) return null;
    const left = j.due === null ? 1 : (j.due - this.h.time()) / Math.max(1, j.time ?? 1);
    if (j.kind === 'spin') return new SpinScene(j.seed, j.trust, left, j.twist);
    if (j.kind === 'derelict') return new WreckScene(j.seed, this.tale(j, WRECK_TALES.length), j.facts, WRECK.air - (j.twist ? 120 : 0));
    return null;
  }
  /** Which of `n` scenarios a job is: one you have not had, while there is any. */
  tale(j: SpecialJob, n: number): number {
    if (j.facts.tale === undefined) {
      const m = this.h.memory, left = Array.from({ length: n }, (_, i) => i).filter((i) => !m.get(`had.${j.kind}${i}`)), of = left.length ? left : Array.from({ length: n }, (_, i) => i);
      j.facts.tale = of[j.seed % of.length];
      m.set(`had.${j.kind}${j.facts.tale}`, 1, this.h.time());
    }
    return j.facts.tale;
  }
  /** A scene is over: what is said of it. */
  over(body: string, e: SceneEnd): string {
    const j = this.jobAt(body);
    if (!j) return e.say;
    Object.assign(j.facts, e.facts);
    let say = e.say;
    if (e.end === 'dead') say = `${this.h.loseYou()} died aboard her. ${e.say}`;
    if (e.end === 'won' || e.end === 'lost') this.end(j, e.end === 'won', e.share);
    if (e.end === 'won') say += ' Your pay waits at the station.';
    this.h.save();
    return say;
  }

  // ---------- the end of a job ----------

  end(j: SpecialJob, won: boolean, share = 1): void {
    if (j.end) return;
    j.end = won ? 'won' : 'lost';
    j.facts.share = Math.max(0, Math.min(2, share));
  }
  /** The pay for work that is done: null when it is not. */
  collect(id: string): { cr: number; level: number | null; star: boolean; gift: string } | null {
    const h = this.h, j = h.special.job(id), now = h.time();
    if (!j || j.end !== 'won') return null;
    const paid = h.special.settle(id, j.facts.share ?? 1)!;
    h.market.money += paid.cr;
    h.memory.add('did.special', 1, now);
    h.memory.add(`did.${j.kind}`, 1, now);
    const star = h.contracts.credit(), gift = paid.level === 2 || paid.level === 4 ? h.gift(j.client, paid.level) : '';
    return { cr: paid.cr, level: paid.level, star, gift };
  }
  /** Work whose time ran out, and work that was lost, is settled; says so. */
  news(): string {
    const s = this.h.special;
    s.tick(this.h.time());
    const lost = s.jobs.filter((j) => j.end === 'lost');
    for (const j of lost) s.settle(j.id);
    return lost.map((j) => `Lost: ${SPECIAL[j.kind].name.toLowerCase()}. ${CLIENTS[j.client].name === 'No name' ? 'They' : CLIENTS[j.client].name} will remember it for a while`).join(' · ');
  }

  // ---------- the radio ----------

  /** s of flying went by: the call that waits for an answer now, or null. */
  radio(dt: number): Call | null {
    const h = this.h;
    this.flown += dt;
    if (this.next === undefined) this.next = h.special.call(h.market.start, h.memory.get('did.flights'), h.contracts.stars, h.worlds());
    if (this.next && this.flown >= this.next.after) {
      this.waits = { offer: this.next.offer, left: S.callFor };
      this.next = null;
    }
    const c = this.waits;
    if (!c) return null;
    c.left -= dt;
    if (c.left <= 0) this.answer(false);
    return this.waits;
  }
  /** What is said when a call was answered. */
  answer(yes: boolean): string {
    const c = this.waits, s = this.h.special;
    this.waits = null;
    if (!c) return '';
    const j = yes ? s.take(c.offer, this.h.time()) : null;
    if (!j) s.pass(c.offer);
    else if (MET.includes(j.kind)) {
      this.h.voyage.meet(this.meetings());
      const b = this.h.voyage.bodies.find((k) => k.id === MEET + j.id);
      if (b) this.h.voyage.setTarget(b);
    }
    this.h.save();
    return !j ? 'You fly on. Somebody else will have to hear them' : j.world ? 'They thank you. The place is marked on its map' : 'They thank you. She is your target now';
  }
}
