import { ITEMS } from '../data/items';
import { resource } from '../data/resources';
import { material } from '../geology/materials';
import type { PlaceSource } from '../voxel/inventory';
import type { Cargo } from './cargo';
import { backpackFullText } from './equipment';
import type { ItemKind } from './mass';

/** Where an aimed drop goes when F is pressed (gear design, 3). */
export type PickupRoute = 'pack' | 'mule' | 'too-heavy' | 'mule-too-heavy' | 'mule-full' | 'suit-full' | 'backpack-full' | 'no-backpack';

export interface PickupCheck {
  /** The drop's mass. */
  kg: number;
  /** What the suit can still bear: its limit less everything on you (may be negative after changing planets). */
  suitFreeKg: number;
  /** The suit's whole limit on this planet. */
  suitLimitKg: number;
  /** The mule is within reach of the player. */
  muleNear: boolean;
  muleFreeKg: number;
  /** The mule's whole limit. */
  muleLimitKg: number;
  /** A backpack is worn; with none nothing goes into it. */
  hasPack: boolean;
  /** Room left in the backpack under its own limit (equipment design, 3). */
  packFreeKg: number;
}

/**
 * The backpack when the suit bears it within its limit; else the mule when it is near and has room; else why not: the
 * drop outweighs even the empty mule, the mule is near but full, the drop is heavier than the suit could ever bear, or
 * the suit is too full for it.
 */
export function routePickup(c: PickupCheck): PickupRoute {
  if (c.hasPack && c.kg <= c.suitFreeKg && c.kg <= c.packFreeKg) return 'pack';
  if (c.kg > c.muleLimitKg) return 'mule-too-heavy';
  if (c.muleNear) return c.kg <= c.muleFreeKg ? 'mule' : 'mule-full';
  if (c.kg > c.suitLimitKg) return 'too-heavy';
  if (c.kg > c.suitFreeKg) return 'suit-full';
  return c.hasPack ? 'backpack-full' : 'no-backpack';
}

/** Tonnes to one decimal, without a trailing ".0". */
const tonnes = (kg: number): string => String(Number((kg / 1000).toFixed(1)));

/** "2.7 t" from a tonne up (one decimal, a whole number without it), "400 kg" below. */
export function formatMass(kg: number): string {
  return Math.round(kg) < 1000 ? `${Math.round(kg)} kg` : `${tonnes(kg)} t`;
}

/** "Granite block", "Copper ore" (the planet's commodity of an ore slot), "Laser", "Battery pack", "Charge". */
export function itemName(item: ItemKind, commodities: readonly string[]): string {
  if (item.kind === 'block') return `${material(item.material).name} block`;
  if (item.kind === 'ore') {
    const id = commodities[item.slot - 1];
    return id ? `${resource(id).name} ore` : 'Ore';
  }
  if (item.kind === 'item') return ITEMS[item.id].name;
  return item.gear === 'laser' ? 'Laser' : item.gear === 'pack' ? 'Battery pack' : 'Charge';
}

/** An item's colour (0xRRGGBB): its material's, its commodity's, or grey for gear and unknown ore. */
export function itemColour(item: ItemKind, commodities: readonly string[]): number {
  if (item.kind === 'block') return material(item.material).color;
  const id = item.kind === 'ore' ? commodities[item.slot - 1] : undefined;
  return id ? resource(id).color : 0x888888;
}

/** The message for a pickup that did not go into the backpack; null when there is nothing to say. */
export function pickupMessage(route: PickupRoute, name: string, muleKg: number, muleLimitKg: number, kg = 0,
  pack?: { kg: number; limitKg: number }): { text: string; warn: boolean } | null {
  switch (route) {
    case 'pack': return null;
    case 'mule': return { text: `${name} into the mule`, warn: false };
    case 'mule-full': return { text: `Mule full (${tonnes(muleKg)} of ${tonnes(muleLimitKg)} t)`, warn: true };
    case 'mule-too-heavy': return { text: `Too heavy even for the mule (${tonnes(kg)} t)`, warn: true };
    case 'too-heavy': return { text: 'Too heavy to carry: bring the mule closer', warn: true };
    case 'suit-full': return { text: 'Suit at its limit', warn: true };
    case 'backpack-full': return { text: backpackFullText(pack?.kg ?? 0, pack?.limitKg ?? 0), warn: true };
    case 'no-backpack': return { text: 'No backpack: nothing can be picked up into it', warn: true };
  }
}

/**
 * Blocks to place from the backpack first, then from the mule while it is near (gear design, 5). The `mule` getter
 * returns the mule's cargo when it is within reach, else null; nothing is allocated per call.
 */
export function placeFrom(pack: Cargo, mule: () => Cargo | null): PlaceSource {
  return {
    count: (m) => pack.count(m) + (mule()?.count(m) ?? 0),
    take: (m) => pack.take(m) || (mule()?.take(m) ?? false),
  };
}

/** Block materials to choose from for placing: the backpack's, then the near mule's not already listed. */
export function placeMaterials(pack: Cargo, mule: Cargo | null): number[] {
  const out = pack.materials();
  if (mule) for (const m of mule.materials()) if (!out.includes(m)) out.push(m);
  return out;
}

/**
 * Moves items from `src` into `dest` one at a time (stacks merge; keep marks are ignored, as for a body's backpack)
 * while each fits both `dest` and `budgetKg`. Returns items moved and items left behind.
 */
export function moveUpTo(src: Cargo, dest: Cargo, budgetKg: number): { moved: number; left: number } {
  let moved = 0, left = 0, budget = budgetKg;
  for (let i = 0; i < src.stacks.length;) {
    const s = src.stacks[i];
    while (s.count > 0) {
      const per = s.kg / s.count;
      if (per > budget + 1e-9 || !dest.add(s.item, per)) break;
      budget -= per;
      if (--s.count > 0) s.kg -= per;
      moved++;
    }
    if (s.count === 0) src.stacks.splice(i, 1);
    else {
      left += s.count;
      i++;
    }
  }
  return { moved, left };
}
