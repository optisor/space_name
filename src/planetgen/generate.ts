import { hash3 } from '../core/random';
import { PLANET_TYPES, PLANET_TYPE_IDS, type PlanetType, type PlanetTypeId } from '../data/planetTypes';
import { resource } from '../data/resources';
import { TUNING as T } from '../data/tuning';
import type { HeightField } from './heightField';
import { chooseLandingAreas, flattenPads, type LandingArea } from './landing';
import { placeOre, type OreRecord } from './ore';
import { generateHeights, type GridOptions } from './terrain';

/** Bump when generation output changes for the same seed. */
export const GENERATOR_VERSION = 1;

export type TierCounts = [number, number, number];

export interface PlanetStats {
  minHeight: number;
  maxHeight: number;
  lumps: TierCounts;
  totalValue: number;
  /** Lumps within T.planet.nearbyRadius of each landing area, by tier. */
  nearby: Record<string, TierCounts>;
}

export interface PlanetMeta {
  id: string;
  seed: number;
  typeId: PlanetTypeId;
  generatorVersion: number;
  generatedAt: string;
  size: number;
  spacing: number;
  stats: PlanetStats;
  landingAreas: LandingArea[];
}

export interface PlanetData {
  meta: PlanetMeta;
  heights: HeightField;
  ore: OreRecord[];
}

export function planetId(typeId: PlanetTypeId, seed: number): string {
  return `${typeId}-${seed}`;
}

export function typeForSeed(seed: number): PlanetTypeId {
  return PLANET_TYPE_IDS[Math.floor(hash3(seed, 0, 7) * PLANET_TYPE_IDS.length)];
}

export function computeStats(type: PlanetType, heights: HeightField, ore: OreRecord[], areas: LandingArea[]): PlanetStats {
  const lumps: TierCounts = [0, 0, 0];
  let totalValue = 0;
  const nearby: Record<string, TierCounts> = Object.fromEntries(areas.map((a) => [a.id, [0, 0, 0] as TierCounts]));
  const r = T.planet.nearbyRadius;
  for (const o of ore) {
    lumps[o.tier]++;
    totalValue += o.units * resource(type.resources[o.resource]).value;
    for (const a of areas) if (Math.hypot(o.x - a.x, o.z - a.z) <= r) nearby[a.id][o.tier]++;
  }
  const { min, max } = heights.minMax();
  return { minHeight: min, maxHeight: max, lumps, totalValue, nearby };
}

export interface GenerateOptions {
  grid?: GridOptions;
  generatedAt?: string;
}

export function generatePlanet(seed: number, typeId?: PlanetTypeId, opts: GenerateOptions = {}): PlanetData {
  const id = typeId ?? typeForSeed(seed);
  const type = PLANET_TYPES[id];
  const heights = generateHeights(seed, type, opts.grid);
  const landingAreas = chooseLandingAreas(heights, seed, type);
  flattenPads(heights, landingAreas);
  const ore = placeOre(heights, landingAreas, seed, type);
  return {
    meta: {
      id: planetId(id, seed),
      seed,
      typeId: id,
      generatorVersion: GENERATOR_VERSION,
      generatedAt: opts.generatedAt ?? new Date().toISOString(),
      size: heights.size,
      spacing: heights.spacing,
      stats: computeStats(type, heights, ore, landingAreas),
      landingAreas,
    },
    heights,
    ore,
  };
}
