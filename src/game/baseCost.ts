import { URANIUM_ORE, WATER_ORE, waterShare } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import { Cargo, sameItem } from './cargo';
import type { ItemKind } from './mass';
import { formatMass } from './pickup';

/** The share of an item's mass that is water: an ice-bearing block's, all of water ore, else 0. */
export function waterOf(item: ItemKind, commodities: readonly string[]): number {
  if (item.kind === 'block') return waterShare(item.material);
  return item.kind === 'ore' && commodities[item.slot - 1] === WATER_ORE ? 1 : 0;
}

export type RefundResult = { ok: true; kg: number } | { ok: false; why: string };

/** Puts everything in `paid` into the hold, merging with its stacks; refused, moving nothing, when it would not fit. */
export function refund(hold: Cargo, paid: Cargo): RefundResult {
  const kg = paid.kg();
  if (!hold.fits(kg)) return { ok: false, why: `Hold too full for the refund (${formatMass(kg)})` };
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

/** The extractor's feed with its arms (machine arms design, 2): the ice its arms brought first, then the hold's. */
export function feedIce(input: Cargo, hold: Cargo, commodities: readonly string[]): number {
  const w = takeIce(input, commodities);
  return w > 0 ? w : takeIce(hold, commodities);
}

/** How many water-bearing items a cargo holds (waterOf > 0), counted by stack counts. */
export function iceCount(c: Cargo, commodities: readonly string[]): number {
  let n = 0;
  for (const s of c.stacks) if (waterOf(s.item, commodities) > 0) n += s.count;
  return n;
}

/** Whether an item is uranium ore: a lump whose commodity is uranium (reactors design). */
export const isUranium = (item: ItemKind, commodities: readonly string[]): boolean =>
  item.kind === 'ore' && commodities[item.slot - 1] === URANIUM_ORE;

/** Takes the first uranium lump from a cargo; the fuel kg it makes (enricher.fuelPerT a tonne), 0 for none. */
function takeUranium(c: Cargo, commodities: readonly string[]): number {
  for (let i = 0; i < c.stacks.length; i++) {
    if (isUranium(c.stacks[i].item, commodities)) return (c.takeAt(i, 1) / 1000) * T.enricher.fuelPerT;
  }
  return 0;
}

/**
 * The enricher's feed (reactors design): the first uranium lump its arms brought, else the hold's; the fuel kg it makes
 * (enricher.fuelPerT a tonne: a lump's mass carries its grade); 0 for none.
 */
export function feedUranium(input: Cargo, hold: Cargo, commodities: readonly string[]): number {
  const f = takeUranium(input, commodities);
  return f > 0 ? f : takeUranium(hold, commodities);
}

/** How many uranium lumps a cargo holds, by stack counts. */
export function uraniumCount(c: Cargo, commodities: readonly string[]): number {
  let n = 0;
  for (const s of c.stacks) if (isUranium(s.item, commodities)) n += s.count;
  return n;
}
