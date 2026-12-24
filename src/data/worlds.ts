import type { CommodityId } from './resources';

/** What others may ask to have brought: an ore, or what the builder makes. */
export type Made = 'brick' | 'glass' | 'cutStone';
export type Good = CommodityId | Made;

/** What the work offered at the station needs to know of a world without reading it (contracts design). */
export interface WorldFacts {
  id: string;
  /** Ore within 12 m of the surface over a fair part of the world. */
  near: readonly CommodityId[];
  /** Ore that lies deeper, or in few places. */
  far: readonly CommodityId[];
  /** Made blocks its ground gives the stuff for. */
  made: readonly Made[];
  /** Stars from which work may lie there. */
  stars: number;
  /** km its way passes from the station's, about. */
  way: number;
}

/** Measured on the stored worlds: every column 24 m apart, 120 m down. */
export const WORLDS: readonly WorldFacts[] = [
  { id: 'moon-1001', near: ['iron', 'helium3', 'ree'], far: ['moonglass'], made: ['brick', 'glass', 'cutStone'], stars: 0, way: 430 },
  { id: 'ice-1005', near: ['water', 'methane'], far: [], made: ['brick', 'glass'], stars: 0, way: 260 },
  { id: 'asteroid-1003', near: ['nickel', 'voidcrystal'], far: [], made: ['brick', 'glass'], stars: 0, way: 340 },
  { id: 'storm-1002', near: ['iron', 'aluminium', 'potash', 'ionsalt', 'gold'], far: ['stormpearl', 'uranium'], made: ['brick', 'glass', 'cutStone'], stars: 1, way: 500 },
  { id: 'storm-8', near: ['iron', 'aluminium', 'potash', 'ionsalt', 'gold'], far: ['stormpearl', 'uranium'], made: ['brick', 'glass', 'cutStone'], stars: 2, way: 750 },
  { id: 'giant-1004', near: [], far: ['sulfur'], made: ['brick', 'glass'], stars: 2, way: 160 },
  { id: 'giant-7', near: [], far: ['corediamond'], made: ['brick', 'glass'], stars: 3, way: 700 },
];

/** Loads for somebody with nothing: common ore on the surface of a near world. */
export const FIRST_LOADS: readonly (readonly [string, CommodityId])[] = [['moon-1001', 'iron'], ['ice-1005', 'water']];
