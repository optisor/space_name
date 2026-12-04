import { hash3 } from '../core/random';
import { PLANET_TYPES, PLANET_TYPE_IDS, type PlanetType, type PlanetTypeId } from '../data/planetTypes';
import { buildGeology, volumeGrid, type GeologyMeta } from '../geology/model';
import { buildVolume, MemoryTileSource, VolumeReader, type VolumeStats } from '../geology/volume';
import { landformModule, landformsNear } from '../landforms';
import { applyLandforms } from '../landforms/apply';
import type { HeightField } from './heightField';
import { chooseLandingAreas, flattenPads, type LandingArea } from './landing';
import { addTalus, trimTalus } from './talus';
import { generateHeights, type GridOptions } from './terrain';

/** Bump when generation output changes for the same seed. */
export const GENERATOR_VERSION = 5;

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
  /** Replaces the built-in planet type with this one: for tests. */
  type?: PlanetType;
  onProgress?: (done: number, total: number) => void;
}

export interface PlanetParts {
  id: PlanetTypeId;
  heights: HeightField;
  landingAreas: LandingArea[];
  geology: GeologyMeta;
  /** Talus thickness per height sample in metres (row by row, z then x); null where the type has no landforms. */
  talus: Float32Array | null;
}

/** Everything before the volume, so a caller can build the tiles its own way. */
export function generateParts(seed: number, typeId?: PlanetTypeId, opts: GenerateOptions = {}): PlanetParts {
  const id = opts.type?.id ?? typeId ?? typeForSeed(seed);
  const type = opts.type ?? PLANET_TYPES[id];
  // The geology hangs from the base terrain, so a tall landform does not lift every layer on the planet.
  const base = generateHeights(seed, type, opts.grid);
  const geology = buildGeology(seed, type, base, opts.depth);
  const { heights, landforms, scale } = applyLandforms(seed, type, geology, base);
  geology.landforms = landforms;
  geology.landformScale = scale;
  // Scree at the foot of every cliff, once the landforms have cut their cliffs and before pads look for flat ground.
  const talus = type.relief && Object.keys(type.landforms).length ? addTalus(heights) : null;
  const noPads = (x: number, z: number) => landformsNear(geology, x, z).some((l) => landformModule(l.id).noPads?.(l, x, z) ?? false);
  const landingAreas = chooseLandingAreas(heights, seed, type, noPads);
  const unflattened = talus ? heights.data.slice() : null;
  flattenPads(heights, landingAreas);
  if (talus && unflattened) trimTalus(talus, unflattened, heights.data);
  // The volume spans the final surface; dikes reach its new bottom.
  const { min, max } = heights.minMax();
  geology.grid = volumeGrid(heights.size, min, max, opts.depth);
  for (const it of geology.intrusions) if (it.kind === 'dike') it.bottom = geology.grid.yBottom;
  return { id, heights, landingAreas, geology, talus };
}

export function assemblePlanet(seed: number, parts: PlanetParts, tiles: Uint8Array[], stats: VolumeStats, generatedAt?: string): PlanetData {
  const { min, max } = parts.heights.minMax();
  return {
    meta: {
      id: planetId(parts.id, seed),
      seed,
      typeId: parts.id,
      generatorVersion: GENERATOR_VERSION,
      generatedAt: generatedAt ?? new Date().toISOString(),
      size: parts.heights.size,
      spacing: parts.heights.spacing,
      stats: { minHeight: min, maxHeight: max, ...stats },
      landingAreas: parts.landingAreas,
      geology: parts.geology,
    },
    heights: parts.heights,
    volume: new VolumeReader(parts.geology.grid, new MemoryTileSource(tiles), Infinity),
  };
}

export function generatePlanet(seed: number, typeId?: PlanetTypeId, opts: GenerateOptions = {}): PlanetData {
  const parts = generateParts(seed, typeId, opts);
  const { tiles, stats } = buildVolume(parts.geology, parts.heights, parts.landingAreas, opts.onProgress, parts.talus);
  return assemblePlanet(seed, parts, tiles, stats, opts.generatedAt);
}
