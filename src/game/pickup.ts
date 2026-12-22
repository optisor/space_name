import { ITEMS } from '../data/items';
import { resource } from '../data/resources';
import { material } from '../geology/materials';
import type { PlaceSource } from '../voxel/inventory';
import type { Cargo } from './cargo';
import { formatMass, tonnes, type ItemKind } from './mass';

export { formatMass };

/**
 * Where an aimed block or ore lump goes when F is pressed (F to belt): onto a belt within T.belts.fReach with a free
 * metre on that run, else into the mule within muleReach with room, else it stays where it lies. Never the backpack:
 * that is for gear, and later for artifacts.
 */
export type DropRoute = 'belt' | 'mule' | 'mule-full' | 'mule-too-heavy' | 'stays';

export interface DropCheck {
  /** The drop's mass. */
  kg: number;
  /** A belt is within reach and its run has a free metre for it. */
  beltFree: boolean;
  /** The mule is within reach of the player. */
  muleNear: boolean;
  muleFreeKg: number;
  /** The mule's whole limit. */
  muleLimitKg: number;
}

/**
 * What F goes for (gear design, 3; machine arms design, 2): the aimed item drop or block drop, else a body. A drop in an
 * arm's claw (gripped since it was aimed) is not taken, and F then does nothing.
 */
export function fTarget(aim: { item: unknown; drop: { held?: boolean } | null } | null): 'item' | 'drop' | 'body' | 'none' {
  if (aim?.item) return 'item';
  if (!aim?.drop) return 'body';
  return aim.drop.held ? 'none' : 'drop';
}

/**
 * The belt first, then the mule; with the mule near but unable to take it, why not (full, or the lump outweighs even
 * its whole limit); with neither near, it stays.
 */
export function routeDrop(c: DropCheck): DropRoute {
  if (c.beltFree) return 'belt';
  if (!c.muleNear) return 'stays';
  if (c.kg > c.muleLimitKg) return 'mule-too-heavy';
  return c.kg <= c.muleFreeKg ? 'mule' : 'mule-full';
}

/** The prompt for what F would do with the aimed block or lump: onto the belt, into the mule, or nothing to say. */
export function dropPrompt(route: DropRoute): string {
  return route === 'belt' ? 'F: onto the belt' : route === 'mule' ? 'F: into the mule' : '';
}

/** "Granite block", "Copper ore" (the planet's commodity of an ore slot), "Laser", "Battery pack", "Charge". */
export function itemName(item: ItemKind, commodities: readonly string[]): string {
  if (item.kind === 'block') return `${material(item.material).name} block`;
  if (item.kind === 'ore') {
    const id = commodities[item.slot - 1];
    return id ? `${resource(id).name} ore` : 'Ore';
  }
  return ITEMS[item.id].name;
}

/** An item's colour (0xRRGGBB): its material's, its commodity's, or grey for gear and unknown ore. */
export function itemColour(item: ItemKind, commodities: readonly string[]): number {
  if (item.kind === 'block') return material(item.material).color;
  const id = item.kind === 'ore' ? commodities[item.slot - 1] : undefined;
  return id ? resource(id).color : 0x888888;
}

/** The message for F on an aimed block or lump: where it went, or why it stays. */
export function dropMessage(route: DropRoute, name: string, muleKg: number, muleLimitKg: number, kg = 0): { text: string; warn: boolean } {
  switch (route) {
    case 'belt': return { text: `${name} onto the belt`, warn: false };
    case 'mule': return { text: `${name} into the mule`, warn: false };
    case 'mule-full': return { text: `Mule full (${tonnes(muleKg)} of ${tonnes(muleLimitKg)} t)`, warn: true };
    case 'mule-too-heavy': return { text: `Too heavy even for the mule (${tonnes(kg)} t)`, warn: true };
    case 'stays': return { text: `No belt or mule near: the ${name.toLowerCase()} stays`, warn: true };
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

