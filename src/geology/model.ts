import { mulberry32 } from '../core/random';
import type { PlanetType, PlanetTypeId } from '../data/planetTypes';
import { COMMODITY_IDS, type CommodityId } from '../data/resources';
import { TUNING as T } from '../data/tuning';
import type { Landform } from '../landforms/types';
import type { HeightField } from '../planetgen/heightField';
import { makeCraters, type Crater } from './craters';
import { makeIntrusions, type Intrusion } from './intrusions';
import { BASALT, ICE_CRUST, SANDSTONE, SHALE } from './materials';
import { geologyParams, type GeologyParams } from './params';
import { basementFor, buildStack, type Layer } from './stack';
import { makeFaults, type FaultSegment } from './structure';

/** The 4 m cell grid. Cell j of a column (0 = top) spans heights yTop − (j+1)·cell to yTop − j·cell. */
export interface VolumeGrid {
  cell: number;
  nx: number;
  nz: number;
  ny: number;
  yTop: number;
  yBottom: number;
  tile: number;
  tilesX: number;
  tilesZ: number;
}

/** Everything that decides a planet's underground. Plain JSON, stored in the blob metadata. */
export interface GeologyMeta {
  seed: number;
  typeId: PlanetTypeId;
  params: GeologyParams;
  /** Youngest layer first. */
  stack: Layer[];
  basement: number;
  /** Restored height of the top of the stack. */
  datum: number;
  /** Old water table: karst forms around it, and caves and porous rock below it hold water. */
  waterTable: number;
  /** Stack index of the layer holding layered (common) ore, or −1 for the basement. */
  oreLayer: number;
  /** The planet's commodities in table order; the ore byte's slot s means commodities[s − 1]. */
  commodities: CommodityId[];
  /** Fault segments, a fault's segments together. */
  faults: FaultSegment[];
  intrusions: Intrusion[];
  craters: Crater[];
  /** Landforms on the surface, in the order they were applied. */
  landforms: Landform[];
  /** Factor the landforms' height changes were scaled by to fit the type's relief; uplift is scaled the same way. */
  landformScale: number;
  grid: VolumeGrid;
}

/** A palette from a set of commodities, in table order. */
export function paletteOf(ids: Iterable<CommodityId>): CommodityId[] {
  const s = new Set(ids);
  return COMMODITY_IDS.filter((id) => s.has(id));
}

/** The ore byte slot of a commodity on this planet, 0 when it is not in the palette. */
export const slotOf = (g: Pick<GeologyMeta, 'commodities'>, id: CommodityId) => g.commodities.indexOf(id) + 1;

/** Until the deposit systems replace them (Task 5): each type's old common, uncommon and rare ore as real commodities. */
export const LEGACY_ORE: Record<PlanetTypeId, [CommodityId, CommodityId, CommodityId]> = {
  moon: ['iron', 'titanium', 'moonglass'],
  storm: ['copper', 'ionsalt', 'stormpearl'],
  asteroid: ['nickel', 'water', 'voidcrystal'],
  giant: ['sulfur', 'copper', 'corediamond'],
  ice: ['water', 'methane', 'frostopal'],
};

export function volumeGrid(size: number, minHeight: number, maxHeight: number, depth: number = T.geology.depth): VolumeGrid {
  const { cell, tile } = T.geology;
  const nx = Math.ceil(size / cell);
  const yTop = Math.ceil(maxHeight / cell) * cell;
  const yBottom = Math.floor((minHeight - depth) / cell) * cell;
  const tiles = Math.ceil(nx / tile);
  return { cell, nx, nz: nx, ny: Math.round((yTop - yBottom) / cell), yTop, yBottom, tile, tilesX: tiles, tilesZ: tiles };
}

export function buildGeology(seed: number, type: PlanetType, heights: HeightField, depth: number = T.geology.depth): GeologyMeta {
  const params = geologyParams(seed, type);
  const { min, max } = heights.minMax();
  const grid = volumeGrid(heights.size, min, max, depth);
  const stack = buildStack(params, seed);
  const r = mulberry32((seed ^ 0x6c8e9cf5) >>> 0);
  const datum = max + 10 + r() * 30;
  const waterTable = min - (20 + r() * 60);
  const pick = (materials: number[]): number | null => {
    const found = stack.flatMap((l, i) => (materials.includes(l.material) ? [i] : []));
    return found.length ? found[Math.floor(r() * found.length)] : null;
  };
  const faults = makeFaults(params, seed, heights.size, min);
  const oreLayer = pick([SHALE, SANDSTONE]) ?? pick([BASALT]) ?? pick([ICE_CRUST]) ?? -1;
  return {
    seed,
    typeId: type.id,
    params,
    stack,
    basement: basementFor(params),
    datum,
    waterTable,
    oreLayer,
    commodities: paletteOf(LEGACY_ORE[type.id]),
    faults,
    intrusions: makeIntrusions(params, seed, heights.size, stack.length, min, max, grid.yBottom, faults),
    craters: makeCraters(params, seed, heights.size),
    landforms: [],
    landformScale: 1,
    grid,
  };
}
