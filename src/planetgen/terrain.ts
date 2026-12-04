import type { PlanetType } from '../data/planetTypes';
import { TUNING as T } from '../data/tuning';
import { fbm2 } from '../world/noise';
import { HeightField } from './heightField';

export interface GridOptions {
  size: number;
  spacing: number;
}

const DEFAULT_GRID: GridOptions = { size: T.planet.size, spacing: T.planet.spacing };

/** Raw terrain height before any landing pads are flattened: large landforms plus local detail. */
export function terrainHeight(seed: number, type: PlanetType, x: number, z: number): number {
  const macro = (fbm2(x * type.macroFreq, z * type.macroFreq, seed + 101, 3) - 0.5) * 2 * type.macroAmp;
  const detail = (fbm2(x * type.freq, z * type.freq, seed, 4) - 0.5) * 2 * type.amp;
  return macro + detail;
}

export function generateHeights(seed: number, type: PlanetType, grid: GridOptions = DEFAULT_GRID): HeightField {
  const f = new HeightField(grid.size, grid.spacing);
  for (let k = 0; k < f.n; k++)
    for (let i = 0; i < f.n; i++) f.setHeight(i, k, terrainHeight(seed, type, i * f.spacing, k * f.spacing));
  return f;
}
