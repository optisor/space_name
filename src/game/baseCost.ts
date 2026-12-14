import { METAL_ORES, WATER_ORE, waterShare, type Cost } from '../data/modules';
import type { CommodityId } from '../data/resources';
import { Cargo, sameItem, type Stack } from './cargo';
import type { ItemKind } from './mass';
import { formatMass } from './pickup';

export type CostPart = keyof Cost;
export const PARTS: readonly CostPart[] = ['metal', 'copper', 'rock'];
export const NO_COST: Readonly<Cost> = { metal: 0, copper: 0, rock: 0 };
const EPS = 1e-6;

const commodityOf = (item: ItemKind, commodities: readonly string[]): string | undefined =>
  (item.kind === 'ore' ? commodities[item.slot - 1] : undefined);

/** What a hold item pays for (base design, 2): metal ore, copper ore, rock (a block holding no water), or nothing. */
export function partOf(item: ItemKind, commodities: readonly string[]): CostPart | null {
  if (item.kind === 'block') return waterShare(item.material) > 0 ? null : 'rock';
  const id = commodityOf(item, commodities);
  if (id === 'copper') return 'copper';
  return id !== undefined && METAL_ORES.includes(id as CommodityId) ? 'metal' : null;
}

/** The share of an item's mass that is water: an ice-bearing block's, all of water ore, else 0. */
export function waterOf(item: ItemKind, commodities: readonly string[]): number {
  if (item.kind === 'block') return waterShare(item.material);
  return commodityOf(item, commodities) === WATER_ORE ? 1 : 0;
}

/** Kg of each part the hold has. */
export function available(hold: Cargo, commodities: readonly string[]): Cost {
  const out = { metal: 0, copper: 0, rock: 0 };
  for (const s of hold.stacks) {
    const p = partOf(s.item, commodities);
    if (p) out[p] += s.kg;
  }
  return out;
}

/** Kg of each part the hold lacks for a cost; 0 where it has enough. */
export function shortfall(hold: Cargo, cost: Readonly<Cost>, commodities: readonly string[]): Cost {
  const a = available(hold, commodities);
  return { metal: Math.max(0, cost.metal - a.metal), copper: Math.max(0, cost.copper - a.copper), rock: Math.max(0, cost.rock - a.rock) };
}

/** "Needs 120 kg more metal" for the first part lacking (metal, copper, rock), or null. */
export function shortText(short: Readonly<Cost>): string | null {
  for (const p of PARTS) if (short[p] > EPS) return `Needs ${formatMass(Math.max(1, Math.ceil(short[p])))} more ${p}`;
  return null;
}

/** "600 kg metal", "1.5 t rock": each part a cost holds, marked where the hold lacks it. */
export function costParts(cost: Readonly<Cost>, short: Readonly<Cost>): { text: string; short: boolean }[] {
  return PARTS.filter((p) => cost[p] > 0).map((p) => ({ text: `${formatMass(cost[p])} ${p}`, short: short[p] > EPS }));
}

/** Adds `count` items of total mass `kg` to a cargo with no limit (what was paid). */
function addMany(c: Cargo, item: ItemKind, count: number, kg: number): void {
  for (let k = 0; k < count; k++) c.add(item, kg / count);
}

const metalRank = (s: Stack, commodities: readonly string[]): number =>
  METAL_ORES.indexOf(commodityOf(s.item, commodities) as CommodityId);

/** Takes `need` kg of one part from the hold into `paid`: blocks whole, ore lumps whole or split by mass. */
function take(hold: Cargo, paid: Cargo, part: CostPart, need: number, commodities: readonly string[]): void {
  const queue = hold.stacks.filter((s) => partOf(s.item, commodities) === part);
  // A stable sort: within one ore, the hold's order.
  if (part === 'metal') queue.sort((a, b) => metalRank(a, commodities) - metalRank(b, commodities));
  for (const s of queue) {
    if (need <= EPS) return;
    const i = hold.stacks.indexOf(s), item = s.item;
    if (item.kind === 'block') {
      const n = Math.min(s.count, Math.ceil((need - EPS) / (s.kg / s.count)));
      const kg = hold.takeAt(i, n);
      addMany(paid, item, n, kg);
      need -= kg;
    } else if (s.kg <= need + EPS) {
      hold.stacks.splice(i, 1);
      addMany(paid, item, s.count, s.kg);
      need -= s.kg;
    } else {
      const per = s.kg / s.count;
      const whole = Math.min(s.count - 1, Math.floor(need / per));
      const rest = need - whole * per;
      s.count -= whole;
      s.kg -= need;
      addMany(paid, item, whole + (rest > EPS ? 1 : 0), need);
      need = 0;
    }
  }
}

export type PayResult = { ok: true; paid: Cargo } | { ok: false; why: string };

/**
 * Pays a module's cost from the hold (base design, 2): metal from iron, nickel, aluminium then titanium ore, copper
 * from copper ore, rock from blocks holding no water. Refused, changing nothing, when anything is short. `free`
 * (the debug panel's free building) takes nothing.
 */
export function pay(hold: Cargo, cost: Readonly<Cost>, commodities: readonly string[], free = false): PayResult {
  const paid = new Cargo(Infinity);
  if (free) return { ok: true, paid };
  const why = shortText(shortfall(hold, cost, commodities));
  if (why) return { ok: false, why };
  for (const p of PARTS) take(hold, paid, p, cost[p], commodities);
  return { ok: true, paid };
}

export type RefundResult = { ok: true; kg: number } | { ok: false; why: string };

/** Puts everything paid back into the hold, merging with its stacks; refused, moving nothing, when it would not fit. */
export function refund(hold: Cargo, paid: Cargo): RefundResult {
  const kg = paid.kg();
  if (kg > hold.free()) return { ok: false, why: `Hold too full for the refund (${formatMass(kg)})` };
  for (const s of paid.stacks) {
    const t = hold.stacks.find((x) => sameItem(x.item, s.item));
    if (t) {
      t.count += s.count;
      t.kg += s.kg;
    } else hold.stacks.push({ item: structuredClone(s.item), count: s.count, kg: s.kg, keep: false });
  }
  paid.stacks.length = 0;
  return { ok: true, kg };
}

/**
 * The extractor's feed (base design, 3): takes the first ice-bearing item from the hold (a block with water, or a
 * lump of water ore) and returns the kg of water it holds; 0 when there is none. The rest of its mass is lost.
 */
export function takeIce(hold: Cargo, commodities: readonly string[]): number {
  const i = hold.stacks.findIndex((s) => waterOf(s.item, commodities) > 0);
  if (i < 0) return 0;
  const share = waterOf(hold.stacks[i].item, commodities);
  return hold.takeAt(i, 1) * share;
}
