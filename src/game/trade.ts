import { sameItem, type Cargo } from './cargo';
import type { Market } from './market';
import type { ItemKind } from './mass';
import { STORE_ORES } from './oreNames';

/** One thing the station buys: how much of it there is in all the stores, and what it brings. */
export interface Ware { item: ItemKind; count: number; kg: number; /** cr for the next tonne, and for all of it. */ price: number; all: number; /** The price against one nobody has sold into, 0 to 1. */ standing: number }
/** What there is to sell in some stores, the dearest load first. */
export function waresIn(stores: readonly Cargo[], market: Market, clock: number): Ware[] {
  const out: Ware[] = [];
  for (const s of stores.flatMap((c) => c.stacks)) {
    const price = market.price(s.item, clock, STORE_ORES), had = out.find((w) => sameItem(w.item, s.item));
    if (had) {
      had.count += s.count;
      had.kg += s.kg;
    } else if (price > 0) out.push({ item: s.item, count: s.count, kg: s.kg, price, all: 0, standing: market.standing(s.item, clock, STORE_ORES) });
  }
  for (const w of out) w.all = market.quote(w.item, w.kg, clock, STORE_ORES);
  return out.sort((a, b) => b.all - a.all);
}
/** Sells up to `n` of an item out of the stores, the first ones first; returns the cr it brought. */
export function sellWare(stores: readonly Cargo[], item: ItemKind, n: number, market: Market, clock: number): number {
  let cr = 0;
  for (const c of stores) {
    const i = c.stacks.findIndex((s) => sameItem(s.item, item));
    if (i < 0 || n <= 0) continue;
    const k = Math.min(n, c.stacks[i].count);
    cr += market.sell(c, i, k, clock, STORE_ORES);
    n -= k;
  }
  return cr;
}
export const credits = (cr: number): string => `${Math.floor(cr + 1e-6).toLocaleString('en-US')} cr`;

/**
 * Sells just enough out of the stores to have `need` cr, the dearest loads first; returns what it brought, or null,
 * selling nothing, when all of it would not do.
 */
export function raise(need: number, stores: readonly Cargo[], market: Market, clock: number): number | null {
  if (market.money >= need) return 0;
  if (market.money + market.worthOf(stores, clock, STORE_ORES) < need) return null;
  let cr = 0;
  while (market.money + 1e-6 < need) {
    const w = waresIn(stores, market, clock)[0];
    if (!w) return null;
    // At the price of the next tonne it takes at least so many; the price falls, so a few more after.
    const each = (w.price * w.kg) / w.count / 1000, n = Math.max(1, Math.min(w.count, Math.floor((need - market.money) / each)));
    cr += sellWare(stores, w.item, n, market, clock);
  }
  return cr;
}
