import { mulberry32 } from '../core/random';
import type { PlanetType, PlanetTypeId } from '../data/planetTypes';
import { COMMODITY_IDS, type CommodityId } from '../data/resources';
import { TUNING as T } from '../data/tuning';
import type { Landform } from '../landforms/types';
import type { HeightField } from '../planetgen/heightField';
import { makeCraters, type Crater } from './craters';
import { makeIntrusions, type Intrusion } from './intrusions';
import { ORE_SLOTS } from './materials';
import { geologyParams, type GeologyParams } from './params';
import { basementFor, buildStack, type Layer } from './stack';
import { makeFaults, type FaultSegment } from './structure';
import { planDeposits, type Deposit } from './systems';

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
  /** The planet's commodities in table order, at most ORE_SLOTS; the ore byte's slot s means commodities[s − 1]. */
  commodities: CommodityId[];
  /** Ore deposit systems, in geological age order. */
  deposits: Deposit[];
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

/** A palette from a set of commodities, in table order. Throws past ORE_SLOTS: the ore byte has no slot for a 16th. */
export function paletteOf(ids: Iterable<CommodityId>): CommodityId[] {
  const s = new Set(ids);
  const out = COMMODITY_IDS.filter((id) => s.has(id));
  if (out.length > ORE_SLOTS) throw new Error(`A palette of ${out.length} commodities: the ore byte holds at most ${ORE_SLOTS}`);
  return out;
}

/** The ore byte slot of a commodity on this planet, 0 when it is not in the palette. */
export const slotOf = (g: Pick<GeologyMeta, 'commodities'>, id: CommodityId) => g.commodities.indexOf(id) + 1;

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
  const faults = makeFaults(params, seed, heights.size, min);
  const g: GeologyMeta = {
    seed,
    typeId: type.id,
    params,
    stack,
    basement: basementFor(params),
    datum,
    waterTable,
    commodities: [],
    deposits: [],
    faults,
    intrusions: makeIntrusions(params, seed, heights.size, stack.length, min, max, grid.yBottom, faults),
    craters: makeCraters(params, seed, heights.size),
    landforms: [],
    landformScale: 1,
    grid,
  };
  planDeposits(g, { base: heights, size: heights.size, surfaceMin: min, surfaceMax: max });
  return g;
}
