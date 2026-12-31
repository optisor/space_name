import { mulberry32 } from '../core/random';
import { CLIENT_IDS, CLIENTS, isClient, type ClientId } from '../data/clients';
import { isSpecialKind, SPECIAL, type SpecialKind, type Way } from '../data/special';
import { TUNING as T } from '../data/tuning';
import type { WorldFacts } from '../data/worlds';
import { hungAt, MOST_STARS } from './contracts';

const S = T.special;
export const MOST_TRUST = S.trust.length;

/** Special work that is offered (special contracts design). `twist` is never shown: the paper does not know it. */
export interface SpecialOffer { id: string; kind: SpecialKind; client: ClientId; way: Way; trust: number; world: string | null; cr: number; time: number | null; seed: number; twist: boolean }
/** Taken on. `stage` and `facts` are the kind's own: how far it is, and what it must remember. */
export interface SpecialJob extends SpecialOffer {
  due: number | null;
  at: { x: number; z: number } | null;
  stage: number;
  facts: Record<string, number>;
  end: 'won' | 'lost' | null;
}
/** What came of work handed in: `level` is the client's new trust when it went up. */
export interface Settled { cr: number; late: boolean; level: number | null }

/** The kinds a journey can be offered: each joins the list when it can be played to its end. */
export const PLAYABLE: SpecialKind[] = ['spin', 'derelict', 'asteroid', 'reactor', 'signal', 'passenger', 'test', 'race', 'box', 'town'];

const mix = (...n: number[]): number => n.reduce((h, v) => Math.imul(h ^ (v + 0x9e3779b9), 0x85ebca6b) ^ (h >>> 13), 0x3c6ef372) >>> 0;

/** An offer by its number: the same one for the same journey, way and place. Null when nothing fits. */
export function offerAt(id: string, seed: number, way: Way, trustOf: (c: ClientId) => number, stars: number, worlds: readonly WorldFacts[], kinds: readonly SpecialKind[], avoid: readonly SpecialKind[] = []): SpecialOffer | null {
  const r = mulberry32(seed), worldsFor = (k: SpecialKind) => {
    const on = SPECIAL[k].on;
    return Array.isArray(on) ? worlds.filter((w) => on.includes(w.id.split('-')[0]) && w.stars <= Math.max(1, stars)) : [];
  };
  const fit = kinds.filter((k) => {
    const s = SPECIAL[k];
    // One step more than they trust you with is shown, so there is something to work towards; not by radio or in the bar.
    return s.ways.includes(way) && !avoid.includes(k) && CLIENTS[s.client].stars <= stars && s.trust <= trustOf(s.client) + (way === 'board' ? 1 : 0) && (!Array.isArray(s.on) || worldsFor(k).length > 0);
  });
  const roll = [r(), r(), r(), r(), r()];
  if (!fit.length) return null;
  const kind = fit[Math.floor(roll[0] * fit.length)], s = SPECIAL[kind], on = worldsFor(kind), over = Math.min(MOST_TRUST - s.trust, Math.max(0, trustOf(s.client) - s.trust));
  // Up to the trust you have, bigger work for more pay.
  const trust = s.trust + Math.floor(roll[1] * (over + 1));
  return {
    id, kind, client: s.client, way, trust, world: on.length ? on[Math.floor(roll[2] * on.length)].id : null,
    cr: Math.round((s.cr * (1 + s.more * (trust - s.trust)) * (0.9 + roll[3] * 0.2)) / 50) * 50, time: s.time, seed, twist: roll[4] < S.twist,
  };
}

const bad = () => new Error('Special contracts are corrupt');
const num = (v: unknown, lo = -Infinity, hi = Infinity): number => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) throw bad();
  return v;
};
const whole = (v: unknown, lo: number, hi: number): number => {
  if (!Number.isInteger(v)) throw bad();
  return num(v, lo, hi);
};
const WAYS: readonly unknown[] = ['board', 'bar', 'radio'] satisfies Way[];

/** All special work of a journey: how far each client trusts you, what you have taken on, and what is gone. It knows no picture. */
export class Specials {
  /** Work done for each client that counts, since their last step of trust; and the steps. */
  private readonly trust = new Map<ClientId, { level: number; parts: number }>();
  jobs: SpecialJob[] = [];
  /** Offers taken or refused that could still hang. */
  private gone: string[] = [];

  constructor(private readonly kinds: readonly SpecialKind[] = PLAYABLE) {}

  level(c: ClientId): number {
    return this.trust.get(c)?.level ?? 0;
  }
  /** How full the client's next step is: parts done, and parts it takes; 0 of 0 with all of them. */
  next(c: ClientId): { parts: number; of: number } {
    return { parts: this.trust.get(c)?.parts ?? 0, of: S.trust[this.level(c)] ?? 0 };
  }

  private offer(id: string, start: number, salt: number[], way: Way, stars: number, worlds: readonly WorldFacts[], avoid?: readonly SpecialKind[]): SpecialOffer | null {
    return this.gone.includes(id) || this.jobs.some((j) => j.id === id) ? null : offerAt(id, mix(start, ...salt), way, (c) => this.level(c), stars, worlds, this.kinds, avoid);
  }
  /** The board's places for special work; no kind hangs there twice, and none you have. */
  board(start: number, clock: number, stars: number, worlds: readonly WorldFacts[]): (SpecialOffer | null)[] {
    const seen = this.jobs.map((j) => j.kind);
    return Array.from({ length: S.places }, (_, slot) => {
      const tick = hungAt(start, 20 + slot, clock), o = this.offer(`b${slot}-${tick}`, start, [slot, tick, 1], 'board', stars, worlds, seen);
      if (o) seen.push(o.kind);
      return o;
    });
  }
  /** The quiet job somebody in the bar has on this visit, or null. */
  quiet(start: number, visit: number, stars: number, worlds: readonly WorldFacts[]): SpecialOffer | null {
    return this.offer(`q0-${visit}`, start, [visit, 2], 'bar', stars, worlds, this.jobs.map((j) => j.kind));
  }
  /** The call that reaches a flight, the `flight`-th of the journey, and s into it; or null for a quiet one. */
  call(start: number, flight: number, stars: number, worlds: readonly WorldFacts[]): { offer: SpecialOffer; after: number } | null {
    const r = mulberry32(mix(start, flight, 5));
    if (r() >= S.calls || this.jobs.length >= S.most) return null;
    const offer = this.offer(`r0-${flight}`, start, [flight, 3], 'radio', stars, worlds, this.jobs.map((j) => j.kind));
    return offer && { offer, after: S.callAfter[0] + r() * (S.callAfter[1] - S.callAfter[0]) };
  }

  /** A favour that is owed: a sealed box, and no pay. Null while you carry one. */
  favour(start: number, visit: number, worlds: readonly WorldFacts[]): SpecialOffer | null {
    const o = this.jobs.some((j) => j.kind === 'box') ? null : offerAt(`q1-${visit}`, mix(start, visit, 7), 'bar', () => 0, MOST_STARS, worlds, ['box']);
    return o && !this.gone.includes(o.id) ? { ...o, cr: 0 } : null;
  }

  refusal(o: SpecialOffer): string | null {
    if (this.level(o.client) < o.trust) return `${CLIENTS[o.client].name}: trust ${o.trust} needed`;
    if (this.jobs.length >= S.most) return `You have ${S.most} special jobs already`;
    if (this.jobs.some((j) => j.kind === o.kind)) return 'You have one like it already';
    return null;
  }
  take(o: SpecialOffer, clock: number): SpecialJob | null {
    if (this.refusal(o) || this.gone.includes(o.id) || this.jobs.some((j) => j.id === o.id)) return null;
    const j: SpecialJob = { ...structuredClone(o), due: o.time === null ? null : clock + o.time, at: null, stage: 0, facts: {}, end: null };
    this.jobs.push(j);
    this.forget(o.id);
    return j;
  }
  /** A call or a quiet job let go: it does not come again. */
  pass(o: SpecialOffer): void {
    this.forget(o.id);
  }
  private forget(id: string): void {
    this.gone = [...this.gone.filter((g) => g !== id), id].slice(-40);
  }

  job(id: string): SpecialJob | null {
    return this.jobs.find((j) => j.id === id) ?? null;
  }
  /** The first of a kind still to be done. */
  of(kind: SpecialKind): SpecialJob | null {
    return this.jobs.find((j) => j.kind === kind && !j.end) ?? null;
  }

  /** Ends work whose time is up: those of it that cannot be late are lost. The ones just lost. */
  tick(clock: number): SpecialJob[] {
    const out = this.jobs.filter((j) => !j.end && j.due !== null && clock > j.due);
    for (const j of out) j.end = 'lost';
    return out;
  }

  /** Won or lost work is settled and off the list. `share`: how much of the pay was earned. Null when it is not over. */
  settle(id: string, share = 1): Settled | null {
    const i = this.jobs.findIndex((j) => j.id === id), j = this.jobs[i];
    if (!j?.end) return null;
    this.jobs.splice(i, 1);
    if (j.end === 'lost') {
      this.lose(j.client);
      return { cr: 0, late: false, level: null };
    }
    return { cr: Math.round(j.cr * Math.max(0, Math.min(2, share))), late: false, level: this.gain(j.client) };
  }
  /** Gives work up: their trust falls as if it was lost. */
  drop(id: string): boolean {
    const j = this.job(id);
    if (!j || j.end) return false;
    j.end = 'lost';
    this.settle(id);
    return true;
  }

  /** Work done for a client counts: their new step of trust, if that filled it. */
  private gain(c: ClientId): number | null {
    const t = this.trust.get(c) ?? { level: 0, parts: 0 };
    this.trust.set(c, t);
    if (t.level >= MOST_TRUST || ++t.parts < S.trust[t.level]) return null;
    t.level++;
    t.parts = 0;
    return t.level;
  }
  /** Only the parts of the next step can be lost: a step reached stays. */
  private lose(c: ClientId): void {
    const t = this.trust.get(c);
    if (t) t.parts = Math.max(0, t.parts - S.loses);
  }

  toJSON(): unknown {
    return { trust: Object.fromEntries(this.trust), jobs: this.jobs, gone: this.gone };
  }
  /** Rebuilds it, checking every field; a journey from before there was any has none. */
  static fromJSON(v: unknown, kinds: readonly SpecialKind[] = PLAYABLE): Specials {
    const s = new Specials(kinds);
    if (v === undefined) return s;
    const o = v as { trust?: Record<string, { level?: unknown; parts?: unknown }>; jobs?: unknown; gone?: unknown } | null;
    if (!o || typeof o !== 'object' || !o.trust || typeof o.trust !== 'object' || !Array.isArray(o.jobs) || !Array.isArray(o.gone) || o.jobs.length > S.most) throw bad();
    for (const c of CLIENT_IDS) {
      const t = o.trust[c];
      if (!t) continue;
      const level = whole(t.level, 0, MOST_TRUST);
      s.trust.set(c, { level, parts: whole(t.parts, 0, Math.max(0, (S.trust[level] ?? 1) - 1)) });
    }
    s.jobs = o.jobs.map(jobOf);
    if (new Set(s.jobs.map((j) => j.id)).size !== s.jobs.length) throw bad();
    s.gone = o.gone.map(idOf);
    return s;
  }
}

const idOf = (v: unknown): string => {
  if (typeof v !== 'string' || !/^[bqr]\d+-\d+$/.test(v)) throw bad();
  return v;
};
function jobOf(v: unknown): SpecialJob {
  const o = v as Record<string, unknown> | null;
  if (!o || typeof o !== 'object' || !isSpecialKind(o.kind) || !isClient(o.client) || !WAYS.includes(o.way) || (o.world !== null && typeof o.world !== 'string') || typeof o.twist !== 'boolean') throw bad();
  if (o.end !== null && o.end !== 'won' && o.end !== 'lost') throw bad();
  if (!o.facts || typeof o.facts !== 'object' || Array.isArray(o.facts)) throw bad();
  const at = o.at as { x?: unknown; z?: unknown } | null;
  return {
    id: idOf(o.id), kind: o.kind, client: o.client, way: o.way as Way, trust: whole(o.trust, 0, MOST_TRUST), world: o.world as string | null, cr: num(o.cr, 0), time: o.time === null ? null : num(o.time, 1), seed: num(o.seed, 0), twist: o.twist,
    due: o.due === null ? null : num(o.due, 0), at: at === null ? null : { x: num(at?.x), z: num(at?.z) }, stage: whole(o.stage, 0, 1000), facts: Object.fromEntries(Object.entries(o.facts).map(([k, n]) => [k, num(n)])), end: o.end,
  };
}
