import { hash3 } from '../core/random';
import { PLANET_TYPES, PLANET_TYPE_IDS, type PlanetTypeId } from '../data/planetTypes';
import { buildGeology, type GeologyMeta } from '../geology/model';
import { buildVolume, MemoryTileSource, VolumeReader, type VolumeStats } from '../geology/volume';
import type { HeightField } from './heightField';
import { chooseLandingAreas, flattenPads, type LandingArea } from './landing';
import { generateHeights, type GridOptions } from './terrain';

/** Bump when generation output changes for the same seed. */
export const GENERATOR_VERSION = 2;

export interface PlanetStats extends VolumeStats {
  minHeight: number;
  maxHeight: number;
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
  geology: GeologyMeta;
}

export interface PlanetData {
  meta: PlanetMeta;
  heights: HeightField;
  volume: VolumeReader;
}

export function planetId(typeId: PlanetTypeId, seed: number): string {
  return `${typeId}-${seed}`;
}

export function typeForSeed(seed: number): PlanetTypeId {
  return PLANET_TYPE_IDS[Math.floor(hash3(seed, 0, 7) * PLANET_TYPE_IDS.length)];
}

export interface GenerateOptions {
  grid?: GridOptions;
  generatedAt?: string;
  /** Metres of volume below the lowest surface point (default TUNING.geology.depth). */
  depth?: number;
  onProgress?: (done: number, total: number) => void;
}

export function generatePlanet(seed: number, typeId?: PlanetTypeId, opts: GenerateOptions = {}): PlanetData {
  const id = typeId ?? typeForSeed(seed);
  const type = PLANET_TYPES[id];
  const heights = generateHeights(seed, type, opts.grid);
  const landingAreas = chooseLandingAreas(heights, seed, type);
  flattenPads(heights, landingAreas);
  const geology = buildGeology(seed, type, heights, opts.depth);
  const { tiles, stats } = buildVolume(geology, heights, landingAreas, opts.onProgress);
  const { min, max } = heights.minMax();
  return {
    meta: {
      id: planetId(id, seed),
      seed,
      typeId: id,
      generatorVersion: GENERATOR_VERSION,
      generatedAt: opts.generatedAt ?? new Date().toISOString(),
      size: heights.size,
      spacing: heights.spacing,
      stats: { minHeight: min, maxHeight: max, ...stats },
      landingAreas,
      geology,
    },
    heights,
    volume: new VolumeReader(geology.grid, new MemoryTileSource(tiles), Infinity),
  };
}
