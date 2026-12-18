import { WATER_ORE, waterShare } from '../data/modules';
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
