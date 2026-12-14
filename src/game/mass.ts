import { density } from '../data/densities';
import { ITEMS, type ItemId } from '../data/items';

export type ItemKind =
  | { kind: 'block'; material: number }
  | { kind: 'ore'; slot: number }
  | { kind: 'item'; id: ItemId; pack?: number | null };

/** Mass of one item in kg: a block is one cubic metre of its material, an ore lump weighs its tonnes. */
export function itemKg(item: ItemKind, tonnes = 0): number {
  switch (item.kind) {
    case 'block': return density(item.material) * 1000;
    case 'ore': return tonnes * 1000;
    case 'item': return ITEMS[item.id].kg + (item.id !== 'pack' && item.pack != null ? ITEMS.pack.kg : 0);
  }
}

/** Tonnes to one decimal, without a trailing ".0". */
export const tonnes = (kg: number): string => String(Number((kg / 1000).toFixed(1)));

/** "2.7 t" from a tonne up (one decimal, a whole number without it), "400 kg" below. */
export function formatMass(kg: number): string {
  return Math.round(kg) < 1000 ? `${Math.round(kg)} kg` : `${tonnes(kg)} t`;
}

/** How full against a limit (hold design, 1): "9.8 of 10 t" for a limit of a tonne or more, "42 of 60 kg" below; `sep` " / " for bars. */
export function ofText(kg: number, limitKg: number, sep = ' of '): string {
  return limitKg >= 1000 ? `${tonnes(kg)}${sep}${tonnes(limitKg)} t` : `${Math.round(kg)}${sep}${Math.round(limitKg)} kg`;
}
