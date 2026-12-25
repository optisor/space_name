import { FIRST_MONTH, PRICE_HISTORY, type PriceSeries } from '../data/priceHistory';
import { COMMODITY_IDS, RESOURCES, type CommodityId } from '../data/resources';
import { TUNING as T } from '../data/tuning';
import { BRICK, CUT_STONE, GLASS } from '../geology/materials';
import type { Cargo } from './cargo';
import type { ItemKind } from './mass';

const M = T.market;

/** The real price an ore follows, and how strongly: 1 as its own, less for one that only leans on a relative's. */
const FOLLOWS: Readonly<Record<CommodityId, readonly [PriceSeries, number]>> = {
  iron: ['iron', 1], aluminium: ['aluminium', 1], potash: ['potash', 1], copper: ['copper', 1], nickel: ['nickel', 1], tin: ['tin', 1],
  silver: ['silver', 1], gold: ['gold', 1], pgm: ['platinum', 1], methane: ['gas', 1],
  sulfur: ['potash', 0.6], ammonia: ['gas', 0.7], water: ['gas', 0.2], salts: ['potash', 0.3],
  molybdenum: ['copper', 0.8], chromium: ['nickel', 0.6], tungsten: ['tin', 0.7], titanium: ['aluminium', 0.7], lithium: ['nickel', 0.8],
  uranium: ['gas', 0.5], ree: ['tin', 0.6], helium3: ['gas', 0.6],
  moonglass: ['silver', 0.6], stormpearl: ['gold', 0.6], ionsalt: ['potash', 0.6], voidcrystal: ['platinum', 0.6], corediamond: ['gold', 0.8], frostopal: ['silver', 0.6],
};

/** cr a tonne for what the builder makes: more than the bare rock in it, which nobody buys. */
const MADE: Readonly<Record<number, number>> = { [BRICK]: 2, [GLASS]: 4, [CUT_STONE]: 1.5 };
/** The market made blocks share. */
const MADE_KEY = 'made';

/** Months there are real prices for. */
export const MONTHS = PRICE_HISTORY.copper.length;
const DAYS = (MONTHS - 1) * M.monthDays;

/** −1 to 1, the same for the same ore and day every time. */
function noise(seed: number, day: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(day + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 0x7fffffff - 1;
}

/** What an ore's worth is multiplied by on a trading day, counted from the first month there is; past the last it begins again. */
export function realFactor(id: CommodityId, day: number): number {
  const [name, share] = FOLLOWS[id], series: readonly number[] = PRICE_HISTORY[name];
  const d = ((Math.floor(day) % DAYS) + DAYS) % DAYS, m = Math.floor(d / M.monthDays), k = d / M.monthDays - m;
  const real = (series[m] * (1 - k) + series[m + 1] * k) / 100;
  // Nothing strays on the days that have a real price.
  const stray = 1 + noise(COMMODITY_IDS.indexOf(id), d) * M.dayWobble * Math.sin(Math.PI * k);
  return Math.min(M.swing[1], Math.max(M.swing[0], real ** share * stray));
}

/** The month a trading day falls in, as "2026-11". */
export function monthOf(day: number): string {
  const d = ((Math.floor(day) % DAYS) + DAYS) % DAYS, first = Number(FIRST_MONTH.slice(0, 4)) * 12 + Number(FIRST_MONTH.slice(5)) - 1;
  const n = first + Math.floor(d / M.monthDays);
  return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;
}

/** What the law makes of selling an ore (council design). */
export interface Rule {
  /** What its price is multiplied by, cr a tonne it may cost at most, and the share of a sale that is yours. */
  times: number;
  most: number;
  keep: number;
  /** t the trader may still take, and which law it is that stops it there. */
  left: number;
  bar: 'licence' | 'limit' | null;
}
export interface Rules { of(key: string, clock: number): Rule; sold(key: string, t: number, clock: number, tax: number): void }
const FREE: Rule = { times: 1, most: Infinity, keep: 1, left: Infinity, bar: null };

const bad = () => new Error('Market is corrupt');
const amount = (v: unknown): number => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw bad();
  return v;
};

/**
 * Money, and what the station pays (ships and money design): the real prices day by day, less what you have sold lately.
 * Selling takes a price down tonne by tonne, so a load brings the same in one go as in many.
 */
export class Market {
  /** cr. */
  money = 0;
  /** The laws a sale goes by, if there are any. */
  rules: Rules | null = null;
  /** t of each still weighing on its price, by ore or MADE_KEY. */
  private readonly glut = new Map<string, number>();
  /** The journey's clock when `glut` was last right. */
  private at = 0;

  /** `start`: the trading day the journey's clock began on. */
  constructor(readonly start: number) {}

  /** A market that begins at some month of its own, `share` 0 to 1 of the way through the real ones. */
  static begin(share: number): Market {
    return new Market(Math.floor(Math.min(0.999999, Math.max(0, share)) * (MONTHS - 1)) * M.monthDays);
  }

  day(clock: number): number {
    return this.start + Math.floor(Math.max(0, clock) / M.daySeconds);
  }

  /** What an item is sold as, its worth in cr a tonne before selling moves it, and t that take the price to 1/e; null for what nobody buys. */
  private kind(it: ItemKind, clock: number, ores: readonly string[]): { key: string; worth: number; depth: number } | null {
    if (it.kind === 'block') return MADE[it.material] ? { key: MADE_KEY, worth: MADE[it.material], depth: M.depth[0] } : null;
    const def = it.kind === 'ore' ? RESOURCES[ores[it.slot - 1]] : undefined;
    return def ? { key: def.id, worth: def.value * realFactor(def.id, this.day(clock)), depth: M.depth[def.tier] } : null;
  }

  private weighing(key: string, clock: number): number {
    return (this.glut.get(key) ?? 0) * Math.exp(-Math.max(0, clock - this.at) / M.recover);
  }

  /** cr for the next tonne of it now, 0 for what nobody buys. */
  price(it: ItemKind, clock: number, ores: readonly string[]): number {
    const k = this.kind(it, clock, ores);
    if (!k) return 0;
    const r = this.rule(k.key, clock);
    return r.left > 1e-6 ? Math.min(r.most, k.worth * r.times * Math.exp(-this.weighing(k.key, clock) / k.depth)) * r.keep : 0;
  }
  private rule(key: string, clock: number): Rule {
    return this.rules?.of(key, clock) ?? FREE;
  }

  /** The price against what it would be had you sold none, 0 to 1. */
  standing(it: ItemKind, clock: number, ores: readonly string[]): number {
    const k = this.kind(it, clock, ores);
    return k ? Math.exp(-this.weighing(k.key, clock) / k.depth) : 0;
  }

  /** cr for `kg` of it sold now. */
  quote(it: ItemKind, kg: number, clock: number, ores: readonly string[]): number {
    const k = this.kind(it, clock, ores);
    if (!k || kg <= 0) return 0;
    const r = this.rule(k.key, clock);
    return this.brings(k, Math.min(kg / 1000, r.left), clock, r) * r.keep;
  }
  /** The same with no law in the way. */
  free(it: ItemKind, kg: number, clock: number, ores: readonly string[]): number {
    const k = this.kind(it, clock, ores);
    return k ? this.brings(k, kg / 1000, clock, FREE) : 0;
  }
  /** cr for `t` at a price that falls with each: flat as long as a cap holds it down. */
  private brings(k: { key: string; worth: number; depth: number }, t: number, clock: number, r: Rule): number {
    const g = this.weighing(k.key, clock), worth = k.worth * r.times, flat = r.most < worth ? Math.min(t, Math.max(0, k.depth * Math.log(worth / r.most) - g)) : 0;
    return (flat ? flat * r.most : 0) + worth * k.depth * (Math.exp(-(g + flat) / k.depth) - Math.exp(-(g + t) / k.depth));
  }

  /** cr for `kg` of it at the day's price, however much it is: what others reckon it is worth (contracts design). */
  quoteFlat(it: ItemKind, kg: number, clock: number, ores: readonly string[]): number {
    return ((this.kind(it, clock, ores)?.worth ?? 0) * kg) / 1000;
  }

  /** Sells up to `n` of stack `i`; returns the cr it brought, 0 moving nothing for what nobody buys. */
  sell(from: Cargo, i: number, n: number, clock: number, ores: readonly string[]): number {
    const s = from.stacks[i], k = s && this.kind(s.item, clock, ores);
    if (!s || !k || n <= 0) return 0;
    const r = this.rule(k.key, clock);
    if (r.left <= 1e-6) return 0;
    // In whole lumps: the last one may go over what the law allows.
    const kg = from.takeAt(i, Math.min(n, Math.ceil((r.left * 1000) / (s.kg / s.count) - 1e-6))), all = this.brings(k, kg / 1000, clock, r);
    this.weigh(k.key, kg, clock);
    this.rules?.sold(k.key, kg / 1000, clock, all * (1 - r.keep));
    this.money += all * r.keep;
    return all * r.keep;
  }
  /** Takes up to `n` of stack `i` past the law, for a share of its worth; what that is, not yet paid. */
  sellAway(from: Cargo, i: number, n: number, clock: number, ores: readonly string[], share: number): number {
    const s = from.stacks[i], k = s && this.kind(s.item, clock, ores);
    if (!s || !k || n <= 0) return 0;
    const kg = from.takeAt(i, n), cr = this.brings(k, kg / 1000, clock, FREE) * share;
    this.weigh(k.key, kg, clock);
    return cr;
  }
  private weigh(key: string, kg: number, clock: number): void {
    this.settle(clock);
    this.glut.set(key, (this.glut.get(key) ?? 0) + kg / 1000);
  }

  /** cr for all of these stores together, sold now: how much you could raise. */
  worthOf(stores: readonly Cargo[], clock: number, ores: readonly string[]): number {
    const t = new Market(this.start), gone = new Map<string, number>();
    // The same laws, and what this very sale would use up of a limit.
    t.rules = this.rules && { of: (key, at) => ({ ...this.rules!.of(key, at), left: Math.max(0, this.rules!.of(key, at).left - (gone.get(key) ?? 0)) }), sold: () => {} };
    t.at = clock;
    for (const [key] of this.glut) t.glut.set(key, this.weighing(key, clock));
    let cr = 0;
    for (const { item, kg } of stores.flatMap((c) => c.stacks)) {
      const k = t.kind(item, clock, ores);
      if (!k) continue;
      cr += t.quote(item, kg, clock, ores);
      t.glut.set(k.key, (t.glut.get(k.key) ?? 0) + kg / 1000);
      gone.set(k.key, (gone.get(k.key) ?? 0) + kg / 1000);
    }
    return cr;
  }

  /** Pays `cr`; false, paying nothing, when there is not enough. */
  pay(cr: number): boolean {
    if (!(cr >= 0) || cr > this.money + 1e-6) return false;
    this.money = Math.max(0, this.money - cr);
    return true;
  }

  /** Brings what weighs on the prices up to this moment. */
  private settle(clock: number): void {
    for (const key of [...this.glut.keys()]) {
      const t = this.weighing(key, clock);
      if (t < 1e-3) this.glut.delete(key);
      else this.glut.set(key, t);
    }
    this.at = Math.max(this.at, clock);
  }

  toJSON(): unknown {
    return { money: this.money, start: this.start, at: this.at, glut: Object.fromEntries(this.glut) };
  }

  static fromJSON(j: unknown): Market {
    const o = j as { money?: unknown; start?: unknown; at?: unknown; glut?: unknown } | null;
    if (!o || typeof o !== 'object' || !o.glut || typeof o.glut !== 'object') throw bad();
    const m = new Market(Math.floor(amount(o.start)));
    m.money = amount(o.money);
    m.at = amount(o.at);
    for (const [k, v] of Object.entries(o.glut)) {
      if (k !== MADE_KEY && !Object.hasOwn(RESOURCES, k)) throw bad();
      m.glut.set(k, amount(v));
    }
    return m;
  }
}
