import { TUNING } from '../data/tuning';
import { density } from '../data/densities';
import { ITEMS, type ItemId } from '../data/items';

export type GearKind = 'laser' | 'pack' | 'charge';
export type ItemKind =
  | { kind: 'block'; material: number }
  | { kind: 'ore'; slot: number }
  | { kind: 'gear'; gear: GearKind }
  | { kind: 'item'; id: ItemId; pack?: number | null };

const GEAR_KG: Record<GearKind, number> = {
  laser: TUNING.gear.laserKg,
  pack: TUNING.gear.packKg,
  charge: TUNING.gear.chargeKg,
};

/** Mass of one item in kg: a block is one cubic metre of its material, an ore lump weighs its tonnes. */
export function itemKg(item: ItemKind, tonnes = 0): number {
  switch (item.kind) {
    case 'block': return density(item.material) * 1000;
    case 'ore': return tonnes * 1000;
    case 'gear': return GEAR_KG[item.gear];
    case 'item': return ITEMS[item.id].kg + (item.id !== 'pack' && item.pack != null ? ITEMS.pack.kg : 0);
  }
}
