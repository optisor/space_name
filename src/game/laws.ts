import { hash3 } from '../core/random';
import { COMMODITY_IDS, RESOURCES, type CommodityId } from '../data/resources';
import { TUNING as T } from '../data/tuning';
import { WORLDS } from '../data/worlds';
import type { Cargo } from './cargo';
import { goodName } from './contracts';
import { realFactor, type Market, type Rule, type Rules } from './market';
import type { Memory } from './memory';
import { STORE_ORES } from './oreNames';
import { credits } from './trade';

const L = T.laws, KINDS = ['tax', 'cap', 'support', 'limit', 'licence', 'well', 'air', 'repeal'] as const;
export type LawKind = (typeof KINDS)[number];
/** One law, in force or proposed. `n`: the tax in per cent; of a repeal, which kind of law it ends. */
export interface Law { kind: LawKind; ore: CommodityId | null; n: number; /** The turns it came in, and ends before; a tax stays until another comes. */ from: number; until: number }
/** What is voted on now: how the seven of the council stand, and how long there is. */
export interface Bill { law: Law; yes: number; no: number; unsure: number; mine: boolean }
interface State { laws: Law[]; bill: Bill }
export type Rank = 0 | 1 | 2;
export const RANKS = ['Visitor', 'Resident', 'Citizen'] as const;
export const rankOf = (stars: number): Rank => (stars >= L.citizen ? 2 : stars >= L.resident ? 1 : 0);

/** A law as one number, to be remembered. */
const code = (l: Pick<Law, 'kind' | 'ore' | 'n'>): number => 1 + l.n + 100 * (l.ore ? COMMODITY_IDS.indexOf(l.ore) + 1 : 0) + 10_000 * KINDS.indexOf(l.kind);
function decode(c: number): Pick<Law, 'kind' | 'ore' | 'n'> {
  const k = c - 1, o = Math.floor(k / 100) % 100;
  return { kind: KINDS[Math.floor(k / 10_000)] ?? 'tax', ore: o ? COMMODITY_IDS[o - 1] ?? null : null, n: k % 100 };
}
const same = (a: Pick<Law, 'kind' | 'ore'>, b: Pick<Law, 'kind' | 'ore'>) => a.kind === b.kind && a.ore === b.ore;
export const licenceCost = (ore: CommodityId): number => L.licence[RESOURCES[ore].tier];
export const limitOf = (ore: CommodityId): number => L.limit[RESOURCES[ore].tier];
/** Ores that lie in the worlds there are; those a licence may be asked for. */
const ORES = [...new Set(WORLDS.flatMap((w) => [...w.near, ...w.far]))], LICENSED: readonly CommodityId[] = ['uranium', 'gold', 'corediamond', 'stormpearl'];

/**
 * The council's laws (council design): one proposal at a time, decided a turn later. What is proposed and how the seven
 * vote follows from the journey's own number and from how you voted, so nothing but your votes has to be kept.
 */
export class Laws implements Rules {
  private readonly states = new Map<number, State>();

  constructor(private readonly m: Memory, private readonly market: Market) {}

  turn(clock: number): number {
    return Math.floor(Math.max(0, clock) / L.turn);
  }
  /** s until the proposal is decided. */
  left(clock: number): number {
    return (this.turn(clock) + 1) * L.turn - clock;
  }
  /** The council sits from now on; an older journey has had no laws until then. */
  begin(clock: number): void {
    if (!this.m.get('law.from')) this.m.set('law.from', this.turn(clock) + 1, clock);
  }
  private state(turn: number): State | null {
    const from = this.m.get('law.from') - 1;
    if (from < 0 || turn < from) return null;
    let t = turn;
    while (t > from && !this.states.has(t)) t--;
    let s = this.states.get(t);
    if (!s) this.states.set(t, (s = this.sit(t, [{ kind: 'tax', ore: null, n: L.taxes[0], from: t, until: Infinity }])));
    for (; t < turn; t++) this.states.set(t + 1, (s = this.sit(t + 1, this.after(t, s).filter((l) => l.until > t + 1))));
    return s;
  }
  private rnd(turn: number, k: number): number {
    return hash3(turn, this.market.start, 8800 + k);
  }

  /** What the council has before it in a turn. */
  private sit(turn: number, laws: Law[]): State {
    const mine = this.m.get(`bill.${turn}`), law: Law = { ...(mine ? decode(mine) : this.draft(turn, laws)), from: turn + 1, until: turn + 1 + L.lasts[0] + Math.floor(this.rnd(turn, 1) * (L.lasts[1] - L.lasts[0] + 1)) };
    const unsure = 1 + Math.floor(this.rnd(turn, 2) * 3), sure = 7 - unsure, yes = Math.min(sure, Math.max(0, Math.round(sure * (0.2 + 0.6 * this.rnd(turn, 3)))));
    return { laws, bill: { law, yes, no: sure - yes, unsure, mine: mine > 0 } };
  }
  private draft(turn: number, laws: readonly Law[]): Pick<Law, 'kind' | 'ore' | 'n'> {
    const pick = <A>(of: readonly A[], k: number): A => of[Math.min(of.length - 1, Math.floor(this.rnd(turn, k) * of.length))], rest = laws.filter((l) => l.kind !== 'tax');
    if (rest.length >= L.most) {
      const l = pick(rest, 4);
      return { kind: 'repeal', ore: l.ore, n: KINDS.indexOf(l.kind) };
    }
    const tax = laws.find((l) => l.kind === 'tax')?.n ?? 0, can = (['tax', 'tax', 'cap', 'cap', 'support', 'support', 'limit', 'licence', 'well', 'air'] as const).filter((k) => !(k === 'well' || k === 'air' || k === 'licence') || !rest.some((l) => l.kind === k)), kind = pick(can, 5);
    if (kind === 'tax') return { kind, ore: null, n: pick(L.taxes.filter((n) => n !== tax), 6) };
    if (kind === 'well' || kind === 'air') return { kind, ore: null, n: 0 };
    // Never two laws for one ore.
    const free = (kind === 'licence' ? LICENSED : ORES).filter((o) => !rest.some((l) => l.ore === o));
    return free.length ? { kind, ore: pick(free, 7), n: 0 } : { kind: 'tax', ore: null, n: pick(L.taxes.filter((n) => n !== tax), 6) };
  }
  /** Whether a proposal goes through: those who are not sure go with you, or as the wind blows. */
  private passes(turn: number, b: Bill): boolean {
    const vote = this.m.get(`vote.${turn}`), go = vote ? vote === 1 : this.rnd(turn, 8) < 0.5;
    return b.yes + (vote === 1 ? 1 : 0) + (go ? b.unsure : 0) > b.no + (vote === 2 ? 1 : 0) + (go ? 0 : b.unsure);
  }
  private after(turn: number, { laws, bill }: State): Law[] {
    if (!this.passes(turn, bill)) return laws;
    const l = bill.law;
    if (l.kind === 'repeal') return laws.filter((k) => !same(k, { kind: KINDS[l.n], ore: l.ore }));
    if (l.kind === 'tax') return [...laws.filter((k) => k.kind !== 'tax'), ...(l.n ? [{ ...l, until: Infinity }] : [])];
    return [...laws.filter((k) => !same(k, l) && (l.ore === null || k.ore !== l.ore)), l];
  }

  // ---------- what there is to read ----------

  inForce(clock: number): readonly Law[] {
    return this.state(this.turn(clock))?.laws ?? [];
  }
  bill(clock: number): Bill | null {
    return this.state(this.turn(clock))?.bill ?? null;
  }
  /** How you voted on what is before the council: 1 for, 2 against, 0 not. */
  voted(clock: number): number {
    return this.m.get(`vote.${this.turn(clock)}`);
  }
  vote(yes: boolean, stars: number, clock: number): string | null {
    if (rankOf(stars) < 1) return `Residents vote: that takes ${L.resident} stars`;
    if (!this.bill(clock)) return 'There is nothing to vote on';
    if (!this.voted(clock)) this.m.add('did.vote', 1, clock);
    this.m.set(`vote.${this.turn(clock)}`, yes ? 1 : 2, clock);
    return null;
  }
  /** What a citizen may bring before the council next; `ores`: those you have dug. */
  proposals(clock: number, ores: readonly CommodityId[]): Law[] {
    const laws = this.inForce(clock), tax = laws.find((l) => l.kind === 'tax')?.n ?? 0, make = (kind: LawKind, ore: CommodityId | null, n: number): Law => ({ kind, ore, n, from: this.turn(clock) + 2, until: this.turn(clock) + 2 + L.lasts[0] });
    return [
      ...(tax ? [make('tax', null, Math.max(0, tax - 10))] : []),
      ...laws.filter((l) => l.kind !== 'tax' && l.kind !== 'support').map((l) => make('repeal', l.ore, KINDS.indexOf(l.kind))),
      ...ores.filter((o) => !laws.some((l) => l.ore === o)).map((o) => make('support', o, 0)),
    ];
  }
  /** What you have brought for the next turn. */
  proposed(clock: number): Law | null {
    const c = this.m.get(`bill.${this.turn(clock) + 1}`);
    return c ? { ...decode(c), from: this.turn(clock) + 2, until: this.turn(clock) + 2 + L.lasts[0] } : null;
  }
  propose(l: Law, stars: number, clock: number): string | null {
    if (rankOf(stars) < 2) return `Citizens propose laws: that takes ${L.citizen} stars`;
    if (this.proposed(clock)) return 'You have a proposal waiting already';
    this.m.set(`bill.${this.turn(clock) + 1}`, code(l), clock);
    return null;
  }
  /** What came in and what ended since this was last asked, in one line; '' for nothing. */
  news(clock: number): string {
    const now = this.turn(clock), seen = this.m.get('law.seen') - 1;
    this.m.set('law.seen', now + 1, clock);
    const fresh = this.inForce(clock).filter((l) => seen >= 0 && l.from > seen);
    return fresh.length ? `New at the council: ${fresh.map(lawName).join('; ')}` : '';
  }

  // ---------- at the trader ----------

  of(key: string, clock: number): Rule {
    const laws = this.inForce(clock), tax = (laws.find((l) => l.kind === 'tax')?.n ?? 0) / 100, l = laws.find((k) => k.ore === key), r: Rule = { times: 1, most: Infinity, left: Infinity, keep: 1 - tax, bar: null };
    if (!l?.ore) return r;
    if (l.kind === 'cap') return { ...r, most: this.capOf(l), keep: 1 };
    if (l.kind === 'support') return { ...r, times: L.support };
    if (l.kind === 'limit') return { ...r, left: Math.max(0, limitOf(l.ore) - this.m.get(`sold.${l.ore}.${l.from}`)), bar: 'limit' };
    if (l.kind === 'licence' && !this.m.get(`licence.${l.ore}`)) return { ...r, left: 0, bar: 'licence' };
    return r;
  }
  sold(key: string, t: number, clock: number, tax: number): void {
    const l = this.inForce(clock).find((k) => k.kind === 'limit' && k.ore === key);
    if (l) this.m.add(`sold.${key}.${l.from}`, t, clock);
    if (tax > 0) this.m.add('did.tax', tax, clock);
  }
  /** cr a tonne a capped ore may cost: a share of what it was worth when the law came. */
  capOf(l: Law): number {
    return l.ore ? Math.max(0.5, Math.round(RESOURCES[l.ore].value * realFactor(l.ore, this.market.day(l.from * L.turn)) * L.cap * 2) / 2) : Infinity;
  }
  buyLicence(ore: CommodityId, clock: number): string | null {
    if (this.m.get(`licence.${ore}`)) return 'You have it already';
    if (!this.market.pay(licenceCost(ore))) return `The licence costs ${credits(licenceCost(ore))}, and you have ${credits(this.market.money)}`;
    this.m.set(`licence.${ore}`, 1, clock);
    return null;
  }
  has(ore: CommodityId): boolean {
    return this.m.get(`licence.${ore}`) > 0;
  }

  // ---------- breaking them ----------

  /** What the trader may not take of what you have, by ore: this somebody in the bar buys. */
  barred(stores: readonly Cargo[], clock: number): { ore: CommodityId; kg: number; count: number; why: 'licence' | 'limit'; cr: number }[] {
    const out = new Map<CommodityId, { ore: CommodityId; kg: number; count: number; why: 'licence' | 'limit'; cr: number }>();
    for (const s of stores.flatMap((c) => c.stacks)) {
      const ore = s.item.kind === 'ore' ? (STORE_ORES[s.item.slot - 1] as CommodityId) : null, r = ore && this.of(ore, clock);
      if (!ore || !r?.bar || r.left > 1e-6) continue;
      const had = out.get(ore) ?? { ore, kg: 0, count: 0, why: r.bar, cr: 0 };
      had.kg += s.kg;
      had.count += s.count;
      had.cr = this.market.free(s.item, had.kg, clock, STORE_ORES) * L.away;
      out.set(ore, had);
    }
    return [...out.values()];
  }
  /** Whether there is more of an ore than the trader may still take of it. */
  over(stores: readonly Cargo[], clock: number): boolean {
    const kg = new Map<CommodityId, number>();
    for (const s of stores.flatMap((c) => c.stacks)) if (s.item.kind === 'ore') {
      const ore = STORE_ORES[s.item.slot - 1] as CommodityId;
      kg.set(ore, (kg.get(ore) ?? 0) + s.kg);
    }
    return [...kg].some(([ore, n]) => n / 1000 > this.of(ore, clock).left);
  }
  /** Whether anybody still buys in the bar this turn. */
  dealer(clock: number): boolean {
    return this.m.get('dealer.gone') !== this.turn(clock) + 1;
  }
  /** Up to `n` lumps sold past the law; the watch may see it: then the load is gone, and there is a fine. */
  deal(ore: CommodityId, n: number, stores: readonly Cargo[], clock: number): { text: string; caught: boolean } {
    if (!this.dealer(clock)) return { text: 'Nobody is here today', caught: true };
    const slot = STORE_ORES.indexOf(ore) + 1, k = this.m.get('did.deal'), caught = hash3(k, this.market.start, 8850) < L.watch;
    let cr = 0;
    for (const c of stores) for (let i = c.stacks.findIndex((s) => s.item.kind === 'ore' && s.item.slot === slot); i >= 0 && n > 0;) {
      const m = Math.min(n, c.stacks[i].count);
      cr += this.market.sellAway(c, i, m, clock, STORE_ORES, L.away);
      n -= m;
      i = -1;
    }
    this.m.add('did.deal', 1, clock);
    if (!caught) {
      this.market.money += cr;
      return { text: `${goodName(ore)} for ${credits(cr)}. Nobody saw anything`, caught };
    }
    const fine = Math.min(this.market.money, Math.max(L.leastFine, (cr / L.away) * L.fine));
    this.market.money -= fine;
    this.m.add('did.caught', 1, clock);
    this.m.set('dealer.gone', this.turn(clock) + 1, clock);
    return { text: `The station watch was standing behind you. The load is gone, and the fine is ${credits(fine)}`, caught };
  }
  /** You set down on a world: what of the duties was not kept. */
  landed(is: { hurt: boolean; spare: boolean }, clock: number): void {
    const broke = this.inForce(clock).filter((l) => (l.kind === 'well' && is.hurt) || (l.kind === 'air' && !is.spare)).length;
    if (broke) this.m.add('duty.broke', broke, clock);
  }
  /** Back at the station: the watch looks through your log, or not. What to say of it. */
  check(clock: number): string {
    const broke = this.m.get('duty.broke');
    if (!broke) return '';
    this.m.set('duty.broke', 0, clock);
    if (hash3(this.m.visit, this.market.start, 8860) >= L.logRead) return '';
    const fine = Math.min(this.market.money, broke * L.dutyFine);
    this.market.money -= fine;
    this.m.add('did.caught', 1, clock);
    return `The watch read your log: a duty was not kept. Fine: ${credits(fine)}`;
  }
  /** What the law asks of whoever goes down now; '' for nothing. */
  duties(clock: number): string {
    return this.inForce(clock).filter((l) => l.kind === 'well' || l.kind === 'air').map((l) => `By law: ${lawAbout(l, this).replace(/\. Fine.*$/, '').replace(/^./, (c) => c.toLowerCase())}`).join('. ');
  }
}

const oreOf = (l: Law): string => (l.ore ? goodName(l.ore).toLowerCase() : '');
/** A law in a few words, as people say it: "sales tax of 20%". */
export function lawName(l: Law): string {
  switch (l.kind) {
    case 'tax': return l.n ? `sales tax of ${l.n}%` : 'no sales tax';
    case 'cap': return `price cap on ${oreOf(l)}`;
    case 'support': return `support for ${oreOf(l)}`;
    case 'limit': return `limit on ${oreOf(l)}`;
    case 'licence': return `licence for ${oreOf(l)}`;
    case 'well': return 'nobody hurt goes down';
    case 'air': return 'spare air on every landing';
    case 'repeal': return `end of the ${lawName({ ...l, kind: KINDS[l.n] ?? 'cap', n: 0 })}`;
  }
}
/** And what it means for you. */
export function lawAbout(l: Law, laws: Laws): string {
  switch (l.kind) {
    case 'tax': return l.n ? `${l.n}% of every sale at the trader goes to the station` : 'All that a sale brings is yours';
    case 'cap': return `The trader pays at most ${laws.capOf(l)} cr a tonne. No tax on it`;
    case 'support': return `The station adds ${Math.round((L.support - 1) * 100)}% to its price`;
    case 'limit': return l.ore ? `At most ${limitOf(l.ore)} t from each seller while the law lasts` : '';
    case 'licence': return l.ore ? `Only bought from those with a licence: ${credits(licenceCost(l.ore))}, once` : '';
    case 'well': return `Whoever goes down to a world must not be hurt. Fine: ${credits(L.dutyFine)}`;
    case 'air': return `A spare breathing pack must be aboard the shuttle when it lands. Fine: ${credits(L.dutyFine)}`;
    case 'repeal': return 'The law ends at once';
  }
}
