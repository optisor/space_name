import {
  ALTERED, BASALT, BIF, BRECCIA, BRICK, CARBONACEOUS, CRYO_ICE, CUT_STONE, DOLERITE, GLASS, GABBRO, GOSSAN, GRANITE, GRAVEL, ICE, ICE_CRUST,
  ICY_ROCK, IMPACT_MELT, INTRUSION, IRON_NICKEL, KIMBERLITE, LATERITE, LEUCOGRANITE, LIMESTONE, METHANE_ICE,
  PALLASITE, PERIDOTITE, PHYLLIC, POTASH, POTASSIC, PROBE_ALLOY, PROPYLITIC, REGOLITH, SALT, SAND, SANDSTONE, SHALE, SILTSTONE,
  SKARN, STAINED_ICE, TALUS, VEIN_QUARTZ, material,
} from '../geology/materials';

/** Bulk density in t/m³ of every solid material, from standard values (gear design, section 2). */
export const DENSITY: Readonly<Record<number, number>> = {
  [ICE]: 0.92, [ICE_CRUST]: 0.92,
  [METHANE_ICE]: 0.95,
  [CRYO_ICE]: 0.96,
  [STAINED_ICE]: 1.1,
  [REGOLITH]: 1.5,
  [SAND]: 1.6, [TALUS]: 1.6,
  [GRAVEL]: 1.8,
  [LATERITE]: 1.9,
  [POTASH]: 2.0, [ICY_ROCK]: 2.0,
  [SALT]: 2.2, [CARBONACEOUS]: 2.2,
  [SANDSTONE]: 2.3,
  [BRECCIA]: 2.4, [GOSSAN]: 2.4,
  [SILTSTONE]: 2.5, [SHALE]: 2.5,
  [LIMESTONE]: 2.6, [PHYLLIC]: 2.6, [VEIN_QUARTZ]: 2.6, [LEUCOGRANITE]: 2.6,
  [ALTERED]: 2.65, [POTASSIC]: 2.65,
  [GRANITE]: 2.7, [INTRUSION]: 2.7, [PROPYLITIC]: 2.7,
  [IMPACT_MELT]: 2.8, [KIMBERLITE]: 2.8,
  [BASALT]: 2.9, [DOLERITE]: 2.9,
  [GABBRO]: 3.0,
  [SKARN]: 3.2,
  [PERIDOTITE]: 3.3,
  [BIF]: 3.4,
  [PALLASITE]: 4.8,
  [IRON_NICKEL]: 7.8,
  [BRICK]: 1.8, [CUT_STONE]: 2.3, [GLASS]: 2.5,
  [PROBE_ALLOY]: 0.8, // aluminium honeycomb and frame (surface decor design, 5)
};

/** Density in t/m³; only solid materials have one, so asking for air or a fluid is a bug. */
export function density(id: number): number {
  const d = DENSITY[id];
  if (d === undefined) throw new Error(`No density for material ${id} (${material(id).name}): not a solid`);
  return d;
}
