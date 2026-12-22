import type { PlanetTypeId } from '../data/planetTypes';
import type { CommodityId } from '../data/resources';
import {
  BASALT, BRECCIA, CARBONACEOUS, ICE, ICY_ROCK, IMPACT_MELT, IRON_NICKEL, LIMESTONE, PROBE_ALLOY, SANDSTONE, STAINED_ICE,
  VEIN_QUARTZ,
} from '../geology/materials';

/** Decor kind numbers, as a piece stores them (surface decor design, 2). A wind pillar is a stem and a cap. */
export const KIND = {
  rock: 0, meteorite: 1, iceBoulder: 2, iceSpike: 3, geode: 4, pillar: 5, pillarCap: 6, basalt: 7, vent: 8, wreck: 9,
  glass: 10, concretion: 11, sulfur: 12, stainedIce: 13, crag: 14, bomb: 15,
} as const;
export type KindId = (typeof KIND)[keyof typeof KIND];

/** A piece's solid shape (design, 4): a half ellipsoid, an upright cylinder, an upright cone, a turned box. */
export const DOME = 0, COLUMN = 1, CONE = 2, BOX = 3;
export type Prim = typeof DOME | typeof COLUMN | typeof CONE | typeof BOX;

/** A kind's lumps: the world's rock (WORLD_ROCK), or none. Any other value is a material. */
export const WORLD = -1, NONE = 0;

export interface DecorKind {
  id: KindId;
  name: string;
  /** Its building refusal's subject: "A boulder is in the way". */
  big: string;
  prim: Prim;
  /** Drawn with the rock shapes, placed by size and middle height as rocks are. */
  rockLook: boolean;
  material: number;
  /** Its ores with tonnes per m³: the first the planet's palette holds is used. */
  ores: readonly (readonly [CommodityId, number])[];
  rolls: boolean;
  /** Display colour; 0 for its world's rock colour (rocks, crags). */
  colour: number;
}

const k = (
  id: KindId, name: string, big: string, prim: Prim, rockLook: boolean, material: number, ores: DecorKind['ores'],
  rolls: boolean, colour: number,
): DecorKind => ({ id, name, big, prim, rockLook, material, ores, rolls, colour });

/** Every kind, in KIND order. Every kind breaks, with any laser (procedural decor design, 5). */
export const KINDS: readonly DecorKind[] = [
  k(KIND.rock, 'Rock', 'A boulder', DOME, true, WORLD, [], true, 0),
  k(KIND.meteorite, 'Meteorite', 'A meteorite', DOME, true, IRON_NICKEL, [['nickel', 0.6], ['iron', 0.6]], false, 0x3b3734),
  k(KIND.iceBoulder, 'Ice boulder', 'An ice boulder', DOME, true, ICE, [], true, 0xbfe6ff),
  k(KIND.iceSpike, 'Ice spike', 'An ice spike', CONE, false, ICE, [], false, 0xd8f0ff),
  k(KIND.geode, 'Crystal geode', 'A geode', DOME, false, VEIN_QUARTZ, [['voidcrystal', 0.15], ['frostopal', 0.15], ['moonglass', 0.15]], false, 0x6c6660),
  k(KIND.pillar, 'Wind pillar', 'A wind pillar', COLUMN, false, SANDSTONE, [], false, 0xa5785a),
  k(KIND.pillarCap, 'Wind pillar', 'A wind pillar', DOME, true, LIMESTONE, [], false, 0x5b4a3e),
  k(KIND.basalt, 'Basalt column', 'A basalt column', COLUMN, false, BASALT, [], false, 0x35383d),
  // A vent's mound breaks into the world's rock, with sulfur where the palette holds it (procedural decor design, 6).
  k(KIND.vent, 'Gas vent', 'A gas vent', DOME, false, WORLD, [['sulfur', 0.6]], false, 0xc9b84a),
  k(KIND.wreck, 'Old probe', 'An old probe', BOX, false, PROBE_ALLOY, [], false, 0x9aa3ad),
  k(KIND.glass, 'Impact glass', 'A glass bomb', DOME, true, IMPACT_MELT, [['moonglass', 0.4]], true, 0x2a2b30),
  k(KIND.concretion, 'Iron concretion', 'A concretion', DOME, false, NONE, [['stormpearl', 1.5], ['iron', 2]], true, 0x5a3a2c),
  k(KIND.sulfur, 'Sulfur crust', 'A sulfur mound', DOME, true, NONE, [['sulfur', 1.2]], false, 0xd8c24a),
  k(KIND.stainedIce, 'Salt-stained ice', 'An ice block', DOME, true, STAINED_ICE, [['salts', 0.2]], true, 0xb08a6a),
  // Mountain decor (mountain decor design, 4): a crag is a layered box of the world's rock standing out of a slope; a
  // lava bomb a blob of basalt the volcano threw.
  k(KIND.crag, 'Crag', 'A crag', BOX, false, WORLD, [], false, 0),
  k(KIND.bomb, 'Lava bomb', 'A lava bomb', DOME, true, BASALT, [], true, 0x3a2f2a),
];

/** The rock each world's rocks are made of (design, 2). */
export const WORLD_ROCK: Readonly<Record<PlanetTypeId, number>> = {
  moon: BRECCIA, storm: SANDSTONE, giant: BASALT, ice: ICY_ROCK, asteroid: CARBONACEOUS,
};

/** The block material a kind breaks into on a world; NONE for none. */
export function materialOf(kind: number, typeId: PlanetTypeId): number {
  const m = KINDS[kind].material;
  return m === WORLD ? WORLD_ROCK[typeId] : m;
}

/** A kind's ore on a planet: the first of its ores the palette holds, its ore slot and tonnes per m³; null for none. */
export function oreOf(kind: number, palette: readonly string[]): { slot: number; perM3: number } | null {
  for (const [id, perM3] of KINDS[kind].ores) {
    const i = palette.indexOf(id);
    if (i >= 0) return { slot: i + 1, perM3 };
  }
  return null;
}
