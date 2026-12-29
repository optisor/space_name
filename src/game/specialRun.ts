import { CLIENTS, type ClientId } from '../data/clients';
import { SPECIAL, type SpecialKind } from '../data/special';
import { TUNING as T } from '../data/tuning';
import type { WorldFacts } from '../data/worlds';
import { WRECK_TALES } from '../data/secrets/derelicts';
import { CAUGHT, WATCH_CALLS, type WatchCall } from '../data/secrets/watch';
import { SpinScene } from '../encounter/spin';
import { WreckScene } from '../encounter/wreck';
import { WRECK } from '../encounter/wreckRules';
import type { SceneEnd, SpaceScene } from '../encounter/types';
import type { Meeting } from '../space/system';
import { bodyOf, MEET, rockId } from '../space/system';
import type { Voyage } from '../space/voyage';
import type { Contracts } from './contracts';
import type { Market } from './market';
import type { Memory } from './memory';
import { CRAFT, giveBack, keptFact } from './licences';
import { quietOne, quietTalk, type QuietDeed, type QuietWhy } from './quiet';
import type { Specials, SpecialJob, SpecialOffer } from './special';
import { Talk, type TalkHost } from './talk';
import { credits } from './trade';

const S = T.special;
/** The kinds that are played beside a place in space. */
const MET: readonly SpecialKind[] = ['spin', 'derelict'];
const NAMES: Partial<Record<SpecialKind, string>> = { spin: 'The spinning ship', derelict: 'The silent ship', asteroid: 'The asteroid' };
/** The rooms of the station an asteroid may hit, and s one is shut for. */
export const HIT = { rooms: ['bar', 'library', 'baths', 'theatre', 'gardens', 'school'], shut: 6 * 3600 } as const;

/** The station watch and a sealed box: the share of boxes it asks about, s into a flight it calls, the fine as a share of your money and its limits, and s a licence is kept. */
export const WATCH = { asks: 0.6, after: 45, fine: 0.25, least: 300, most: 3000, keeps: 3 * 3600 } as const;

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
  /** A ship of the company's is lent to you: its number, or null when her bay has no place; and given back. */
  lend(): number | null;
  giveBack(n: number): void;
  /** Somebody of your crew was hurt at the station: who, or ''. */
  hurtOne(): string;
  /** The watch takes the licence of the shuttle that flies until then: her name, or '' when there is none to take. */
  keepLicence(until: number): string;
  save(): void;
}
/** A call that waits for an answer. */
export type Call = { left: number } & ({ offer: SpecialOffer; watch?: undefined } | { offer?: undefined; watch: WatchCall; job: string })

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
    const y = this.h.voyage, st = y.station, rock = j.kind === 'asteroid', r = rock ? 198 : 196 + (j.seed % 15), w = Math.sqrt(st.parent!.mu / r ** 3), now = this.h.time(), side = (j.seed >> 5) & 1 ? 1 : -1;
    const from = j.way === 'radio' ? Math.atan2(y.p.z, y.p.x) : st.a0 + st.w * now;
    j.facts.r = r;
    j.facts.a0 = (from + side * ((rock ? 0.75 : 0.32) + ((j.seed >> 7) % 10) * 0.02) - w * now) % (Math.PI * 2);
  }
  /** Every place in space there is work at now. */
  meetings(): Meeting[] {
    return this.h.special.jobs.filter((j) => NAMES[j.kind] && !j.end).map((j) => {
      if (j.facts.r === undefined) this.place(j);
      if (j.kind === 'asteroid') j.world = rockId(j.seed);
      return { id: j.world ?? MEET + j.id, name: NAMES[j.kind]!, r: j.facts.r, a0: j.facts.a0 };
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
    const b = j.kind === 'asteroid' && j.world ? bodyOf(this.h.voyage.bodies, j.world) : null;
    if (b && won) b.broken = true;
    j.facts.share = Math.max(0, Math.min(2, share));
  }
  /** The pay for work that is done: null when it is not. */
  collect(id: string): { cr: number; level: number | null; star: boolean; gift: string } | null {
    const h = this.h, j = h.special.job(id), now = h.time();
    if (!j || j.end !== 'won') return null;
    const paid = h.special.settle(id, j.facts.share ?? 1)!;
    this.closed(j);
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
    for (const j of lost) {
      s.settle(j.id);
      this.closed(j);
    }
    const caught = this.caught();
    return [...lost.map((j) => `Lost: ${SPECIAL[j.kind].name.toLowerCase()}. ${CLIENTS[j.client].name === 'No name' ? 'They' : CLIENTS[j.client].name} will remember it for a while${j.kind === 'asteroid' ? `. ${this.hit(j)}` : ''}`), caught].filter(Boolean).join(' · ');
  }
  /** At the dock the watch waits for whoever had the box: a fine they can pay, and a licence kept for some hours. */
  private caught(): string {
    const { memory: m, market } = this.h, now = this.h.time();
    if (!m.get('watch.waits') || this.h.voyage.mode !== 'dock') return '';
    const fine = Math.round(Math.min(market.money, WATCH.most, Math.max(WATCH.least, market.money * WATCH.fine)));
    market.money -= fine;
    m.set('watch.waits', 0, now);
    m.add('did.watched', 1, now);
    const ship = this.h.keepLicence(Math.round(now + WATCH.keeps));
    return CAUGHT(credits(fine), ship || 'lander', WATCH.keeps / 3600);
  }

  // ---------- the bar ----------

  /** Why somebody sits in the bar for you on this visit, or null when nobody does. */
  private quietWhy(): QuietWhy | null {
    const h = this.h, m = h.memory;
    if (m.get('quiet.visit') === m.visit && m.visit) return { kind: 'done' };
    if (m.get('owe.favour')) {
      // Not on the visit it was promised at.
      const offer = m.holds('owe.favour~1', () => null) ? h.special.favour(h.market.start, m.visit, h.worlds()) : null;
      return offer && { kind: 'favour', offer, n: m.get('did.owed') };
    }
    if (CRAFT.some((c) => m.get(keptFact(c)) > h.time())) return { kind: 'out' };
    const offer = h.special.quiet(h.market.start, m.visit, h.contracts.stars, h.worlds());
    return offer && { kind: 'job', offer };
  }
  private get quietSeed(): number {
    return (Math.imul(this.h.memory.visit + 1, 0x9e3779b1) ^ this.h.market.start) >>> 8;
  }
  quietGuest(): ReturnType<typeof quietOne>[] {
    return this.quietWhy() ? [quietOne(this.quietSeed)] : [];
  }
  /** A word with them. */
  quietTalk(id: string, host: TalkHost): Talk | null {
    const why = this.quietWhy();
    if (!why) return null;
    return new Talk(id, quietTalk(why, this.quietSeed), { ...host, refuse: (d) => (d === 'quiet:take' ? this.quietRefusal() : null), act: (d) => this.quietDeed(d as QuietDeed) });
  }
  private quietRefusal(): string | null {
    const w = this.quietWhy();
    return w && 'offer' in w ? this.refusal(w.offer) : 'Too late';
  }
  private quietDeed(d: QuietDeed): void {
    const w = this.quietWhy(), m = this.h.memory, now = this.h.time();
    if (!w || w.kind === 'done') return;
    if (d === 'quiet:owe') {
      giveBack(m, now);
      m.set('owe.favour', 1, now);
      m.add('did.owed', 1, now);
    } else if ('offer' in w) {
      if (d === 'quiet:take' && !this.take(w.offer)) return;
      if (d !== 'quiet:take') this.h.special.pass(w.offer);
      if (d === 'quiet:refuse') {
        m.set('owe.favour', 0, now);
        this.h.keepLicence(Math.round(now + WATCH.keeps / 2));
      }
    }
    m.set('quiet.visit', m.visit, now);
    this.h.save();
  }
  /** The asteroid came: a room is shut for some hours, and somebody is hurt. */
  private hit(j: SpecialJob): string {
    const k = j.seed % HIT.rooms.length, now = this.h.time(), who = this.h.hurtOne();
    this.h.memory.set('hit.room', k, now);
    this.h.memory.set('hit.until', Math.round(now + HIT.shut), now);
    this.h.memory.add('did.hit', 1, now);
    return `The asteroid hit the station: the ${HIT.rooms[k]} is shut for six hours, and people are hurt${who ? `. ${who} is one of them` : ''}`;
  }
  /** The room that is shut now, and s until it opens; or null. */
  shut(): { room: (typeof HIT.rooms)[number]; left: number } | null {
    const m = this.h.memory, left = m.get('hit.until') - this.h.time();
    return left > 0 ? { room: HIT.rooms[m.get('hit.room') % HIT.rooms.length], left } : null;
  }

  // ---------- taking it on ----------

  /** Why this offer cannot be taken by this journey now, or null. */
  refusal(o: SpecialOffer): string | null {
    return this.h.special.refusal(o);
  }
  /** Takes an offer, with all that comes with it. */
  take(o: SpecialOffer): SpecialJob | null {
    const j = this.h.special.take(o, this.h.time());
    if (!j) return null;
    if (j.kind === 'test') {
      const n = this.h.lend();
      if (n !== null) j.facts.ship = n;
    }
    // A favour is asked in the same way, but for nothing.
    if (j.kind === 'box' && j.cr === 0) this.h.memory.set('owe.favour', 0, this.h.time());
    this.h.voyage.meet(this.meetings());
    return j;
  }
  drop(id: string): boolean {
    const j = this.h.special.job(id);
    if (!j || !this.h.special.drop(id)) return false;
    this.closed(j);
    this.h.voyage.meet(this.meetings());
    return true;
  }
  /** It is off the list: what was lent for it goes back. */
  private closed(j: SpecialJob): void {
    if (j.facts.ship !== undefined) this.h.giveBack(j.facts.ship);
  }

  // ---------- the radio ----------

  /** s of flying went by: the call that waits for an answer now, or null. */
  radio(dt: number): Call | null {
    const h = this.h;
    this.flown += dt;
    const box = h.special.of('box');
    if (box && !this.waits && this.flown >= WATCH.after && !box.facts.asked) {
      box.facts.asked = 1;
      if (box.twist || ((box.seed >> 3) % 100) / 100 < WATCH.asks) this.waits = { watch: WATCH_CALLS[box.seed % WATCH_CALLS.length], job: box.id, left: S.callFor };
    }
    if (this.next === undefined) this.next = h.special.call(h.market.start, h.memory.get('did.flights'), h.contracts.stars, h.worlds());
    if (this.next && !this.waits && this.flown >= this.next.after) {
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
    if (c.watch) {
      const a = yes ? c.watch.yes : c.watch.no, box = s.job(c.job);
      if (a.caught && box && !box.end) {
        this.end(box, false);
        this.h.memory.set('watch.waits', 1, this.h.time());
      }
      this.h.save();
      return a.say;
    }
    const j = yes ? this.take(c.offer) : null;
    if (!j) s.pass(c.offer);
    else if (MET.includes(j.kind)) {
      const b = this.h.voyage.bodies.find((k) => k.id === MEET + j.id);
      if (b) this.h.voyage.setTarget(b);
    }
    this.h.save();
    return !j ? 'You fly on. Somebody else will have to hear them' : j.world ? 'They thank you. The place is marked on its map' : 'They thank you. She is your target now';
  }
}
