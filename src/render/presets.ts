import { PLANET_TYPES, type PlanetTypeId } from '../data/planetTypes';
import {
  AIR, ALTERED, BASALT, BRECCIA, BRICK, BRINE, CARBONACEOUS, CUT_STONE, GAS, GLASS, GRANITE, ICE, ICE_CRUST, ICY_ROCK, INTRUSION, IRON_NICKEL,
  LIMESTONE, MATERIALS, PROBE_ALLOY,
  POTASSIC, PHYLLIC, PROPYLITIC, GOSSAN, SKARN, GABBRO, PERIDOTITE, DOLERITE, LEUCOGRANITE, BIF, POTASH, LATERITE, IMPACT_MELT,
  KIMBERLITE, VEIN_QUARTZ, CRYO_ICE, STAINED_ICE, PALLASITE, METHANE_ICE, REGOLITH, SALT, SAND, SANDSTONE, SHALE, SILTSTONE, TALUS, VOID, WATER,
} from '../geology/materials';
import { mulHex } from './colour';

/** Shader pattern ids; the numbers are what the shader compares against. */
export const PATTERN = { gravel: 0, ripples: 1, lava: 2, polygons: 3, layered: 4, ice: 5 } as const;
export type Pattern = (typeof PATTERN)[keyof typeof PATTERN];

export interface MaterialLook {
  /** Display (sRGB) colour. */
  color: number;
  pattern: Pattern;
  /** How strongly the pattern catches light, 0 to 1.5. */
  relief: number;
  /** How strongly regolith or talus over this rock takes its colour, 0 to 1. */
  stain: number;
}

const PATTERN_OF: Record<number, Pattern> = {
  [AIR]: PATTERN.gravel, [VOID]: PATTERN.gravel, [WATER]: PATTERN.ice, [BRINE]: PATTERN.ice, [GAS]: PATTERN.gravel,
  [ICE]: PATTERN.ice, [REGOLITH]: PATTERN.gravel, [SALT]: PATTERN.polygons,
  [SILTSTONE]: PATTERN.layered, [SANDSTONE]: PATTERN.layered, [SHALE]: PATTERN.layered, [LIMESTONE]: PATTERN.layered,
  [BRECCIA]: PATTERN.gravel, [BASALT]: PATTERN.lava, [ALTERED]: PATTERN.gravel, [GRANITE]: PATTERN.gravel,
  [INTRUSION]: PATTERN.gravel, [IRON_NICKEL]: PATTERN.gravel, [ICY_ROCK]: PATTERN.ice, [CARBONACEOUS]: PATTERN.gravel,
  [ICE_CRUST]: PATTERN.ice, [METHANE_ICE]: PATTERN.ice, [SAND]: PATTERN.ripples,
  [TALUS]: PATTERN.gravel,
  [POTASSIC]: PATTERN.gravel, [PHYLLIC]: PATTERN.gravel, [PROPYLITIC]: PATTERN.gravel, [GOSSAN]: PATTERN.gravel,
  [SKARN]: PATTERN.gravel, [GABBRO]: PATTERN.gravel, [PERIDOTITE]: PATTERN.gravel, [DOLERITE]: PATTERN.gravel,
  [LEUCOGRANITE]: PATTERN.gravel, [BIF]: PATTERN.layered, [POTASH]: PATTERN.polygons, [LATERITE]: PATTERN.gravel,
  [IMPACT_MELT]: PATTERN.gravel, [KIMBERLITE]: PATTERN.gravel, [VEIN_QUARTZ]: PATTERN.gravel, [CRYO_ICE]: PATTERN.ice,
  [STAINED_ICE]: PATTERN.ice, [PALLASITE]: PATTERN.gravel,
  [BRICK]: PATTERN.polygons, [GLASS]: PATTERN.ice, [CUT_STONE]: PATTERN.polygons,
  [PROBE_ALLOY]: PATTERN.polygons,
};

/** Regolith tint over each rock: 18% by default, stronger over halos, as alteration shows through thin soil. */
const STAIN: Record<number, number> = {
  [POTASSIC]: 0.4, [PHYLLIC]: 0.4, [PROPYLITIC]: 0.4, [SKARN]: 0.4, [STAINED_ICE]: 0.4,
  [GOSSAN]: 0.45, [LATERITE]: 0.45, [BIF]: 0.3, [VEIN_QUARTZ]: 0.3, [KIMBERLITE]: 0.25, [PALLASITE]: 0.25,
};

/** Every material's look. Colours start from the material table; patterns from PATTERN_OF. */
export const MATERIAL_LOOKS: Record<number, MaterialLook> = Object.fromEntries(
  Object.values(MATERIALS).map((m) => [m.id, { color: m.color, pattern: PATTERN_OF[m.id] ?? PATTERN.gravel, relief: 1, stain: STAIN[m.id] ?? 0.18 }]),
);

export interface RockStyle {
  /** Display colour of the rocks. */
  colour: number;
  /** Wind-rounded rather than angular. */
  round: boolean;
  /** Rocks of 1 m or more per hectare on open ground. */
  plain: number;
  /** Extra per hectare at full strength on fresh crater rims. */
  rim: number;
  /** Extra per hectare on steep ground that is not talus. */
  talus: number;
  /** Rocks of 1 m or more per hectare on talus aprons. */
  scree: number;
  /** Extra per hectare on lava (basalt at the surface). */
  lava: number;
  /** Extra per hectare inside chaos fields. */
  chaos: number;
  /** Largest rock diameter, metres. */
  maxSize: number;
}

export interface Atmosphere {
  /** Sky colour (display hex). */
  sky: number;
  /** Exponential haze density per metre; 0 for none. */
  haze: number;
  stars: boolean;
  sun: number;
  /** Sun intensity in Three's physical units. */
  sunIntensity: number;
  /** Direction towards the sun (not normalised). */
  sunDir: [number, number, number];
  ambientSky: number;
  ambientGround: number;
  ambient: number;
  /** Radius for the horizon drop-off r² / 2R, metres; 0 for a flat horizon. */
  curveRadius: number;
}

export interface WorldLook {
  /** Multiplies every material colour (display hex); 0xffffff for none. */
  tint: number;
  /** Small-crater strength. */
  tiny: number;
  /** Overall relief strength of the patterns. */
  bump: number;
  /** Wind direction in x, z for sand ripples: the planet type's. */
  wind: [number, number];
  rocks: RockStyle;
  atmosphere: Atmosphere;
}

export const WORLD_LOOKS: Record<PlanetTypeId, WorldLook> = {
  moon: {
    tint: 0xffffff, tiny: 1.0, bump: 1.0, wind: PLANET_TYPES.moon.windDir,
    rocks: { colour: 0x807d78, round: false, plain: 0.6, rim: 60, talus: 8, scree: 40, lava: 0, chaos: 0, maxSize: 6 },
    atmosphere: { sky: 0x000000, haze: 0, stars: true, sun: 0xffffff, sunIntensity: 3.2, sunDir: [-0.9, 0.4, 0.25], ambientSky: 0x202430, ambientGround: 0x050505, ambient: 0.12, curveRadius: 0 },
  },
  storm: {
    tint: 0xffdcb4, tiny: 0, bump: 1.0, wind: PLANET_TYPES.storm.windDir,
    rocks: { colour: 0x856147, round: true, plain: 22, rim: 0, talus: 60, scree: 60, lava: 0, chaos: 0, maxSize: 6 },
    atmosphere: { sky: 0x9a6a48, haze: 0.0022, stars: false, sun: 0xffe2c0, sunIntensity: 2.2, sunDir: [-0.6, 0.5, 0.35], ambientSky: 0xc89a78, ambientGround: 0x3a2418, ambient: 0.55, curveRadius: 0 },
  },
  giant: {
    tint: 0xa8968a, tiny: 0, bump: 1.2, wind: PLANET_TYPES.giant.windDir,
    rocks: { colour: 0x2b292b, round: false, plain: 25, rim: 0, talus: 60, scree: 60, lava: 70, chaos: 0, maxSize: 6 },
    atmosphere: { sky: 0x3a2014, haze: 0.0028, stars: false, sun: 0xffc890, sunIntensity: 2.0, sunDir: [0.5, 0.42, -0.6], ambientSky: 0x8a4a2a, ambientGround: 0x1a0c06, ambient: 0.8, curveRadius: 0 },
  },
  ice: {
    tint: 0xffffff, tiny: 0.3, bump: 0.8, wind: PLANET_TYPES.ice.windDir,
    rocks: { colour: 0xc7d6e6, round: false, plain: 0.3, rim: 8, talus: 10, scree: 15, lava: 0, chaos: 40, maxSize: 6 },
    atmosphere: { sky: 0x000000, haze: 0, stars: true, sun: 0xf2f6ff, sunIntensity: 2.4, sunDir: [-0.7, 0.35, -0.4], ambientSky: 0x2a3550, ambientGround: 0x080a10, ambient: 0.25, curveRadius: 0 },
  },
  asteroid: {
    tint: 0x6e6e6e, tiny: 1.2, bump: 1.0, wind: PLANET_TYPES.asteroid.windDir,
    rocks: { colour: 0x33302e, round: false, plain: 260, rim: 0, talus: 0, scree: 0, lava: 0, chaos: 0, maxSize: 14 },
    atmosphere: { sky: 0x000000, haze: 0, stars: true, sun: 0xffffff, sunIntensity: 3.0, sunDir: [0.75, 0.38, 0.5], ambientSky: 0x1a1a22, ambientGround: 0x040404, ambient: 0.1, curveRadius: 900 },
  },
};

/** A material's look on a given planet type, with the type's tint applied. */
export function lookOf(material: number, typeId: PlanetTypeId): MaterialLook {
  const base = MATERIAL_LOOKS[material] ?? MATERIAL_LOOKS[REGOLITH];
  const tint = WORLD_LOOKS[typeId].tint;
  return tint === 0xffffff ? base : { ...base, color: mulHex(base.color, tint) };
}
