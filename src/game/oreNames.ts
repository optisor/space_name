import { COMMODITY_IDS } from '../data/resources';
import type { Cargo } from './cargo';
import type { Equipment } from './equipment';

/**
 * Ore is numbered by its place in a planet's list, so the same number is another ore elsewhere. A planet's list here is
 * its own ores first, then every other there is: whatever is brought down keeps its name. Aboard the mothership ore is
 * numbered by STORE_ORES, the same for every planet.
 */
export const STORE_ORES: readonly string[] = COMMODITY_IDS;
export const allOres = (own: readonly string[]): string[] => [...own, ...COMMODITY_IDS.filter((id) => !own.includes(id))];

/** Renumbers a cargo's ore from one list to another; both name every ore. */
export function renumber(c: Cargo, from: readonly string[], to: readonly string[]): void {
  for (const s of c.stacks) if (s.item.kind === 'ore') s.item = { kind: 'ore', slot: slotIn(s.item.slot, from, to) };
}
export function slotIn(slot: number, from: readonly string[], to: readonly string[]): number {
  const id = from[slot - 1], i = id === undefined ? -1 : to.indexOf(id);
  return i < 0 ? slot : i + 1;
}

/** The same for what somebody carries. */
export function renumberKit(k: Equipment, from: readonly string[], to: readonly string[]): void {
  const bag = k.backpack();
  if (bag) renumber(bag, from, to);
}
