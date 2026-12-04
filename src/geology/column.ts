import { PLANET_TYPES } from '../data/planetTypes';
import { TUNING as T } from '../data/tuning';
import { landformModule, landformsNear } from '../landforms';
import type { Landform } from '../landforms/types';
import type { HeightField } from '../planetgen/heightField';
import { terrainHeight } from '../planetgen/terrain';
import { fbm2, valueNoise3 } from '../world/noise';
import { bowlDepth } from './craters';
import { intrusionAt, newIntrusionHit } from './intrusions';
import {
  AIR, ALTERED, BASALT, BRECCIA, BRINE, FLAG_ALTERED, FLAG_FRACTURED, FLAG_PRESSURE, FLAG_WEATHERED, GAS, ICE, ICY_ROCK,
  INTRUSION, LIMESTONE, METHANE_ICE, REGOLITH, VOID, WATER, material, packOre,
} from './materials';
import type { GeologyMeta } from './model';
import type { WaterHistory } from './params';
import { columnBoundaries, layerAt } from './stack';
import { domeLevel, foldAt, nearestFault, restoredY } from './structure';

const G = T.geology;
/** Degrees of slope at which regolith has all slid off. */
const STEEP = 45;

/** Layer codes besides stack indices (0 and up) and the basement (−1). */
export const BRECCIA_LAYER = -2, INTRUSION_LAYER = -3, BUILT_LAYER = -4;
export const CAVE = { none: 0, karst: 1, lavaTube: 2, faultOpening: 3, iceCave: 4 } as const;
export const ORE_SOURCE = { none: 0, horizon: 1, placer: 2, faultVein: 3, intrusionVein: 4, skarn: 5, denseMetal: 6, impact: 7, methane: 8 } as const;

/** Values that depend only on (x, z), worked out once per column. */
export interface ColumnContext {
  x: number;
  z: number;
  surface: number;
  /** Base terrain height here, before any landform. */
  base: number;
  /** Metres raised landforms lift the layers at the surface, and the depth over which the lift fades out. */
  lift: number;
  liftDepth: number;
  /** Material of a built landform between the base and final surface, or 0. */
  fill: number;
  /** Landforms here that edit cells. */
  hooks: Landform[];
  fold: number;
  /** Restored height of the bottom of each layer. */
  bounds: Float64Array;
  regolith: number;
  /** Depth of impact breccia below the surface; 0 outside craters. */
  bowl: number;
  /** An old riverbed runs here (heavy-mineral placers). */
  channel: boolean;
  /** A lava tube runs here, inside any basalt flow. */
  tube: boolean;
  /** Noise deciding how rich the ore horizon is here. */
  horizon: number;
  /** capOk[i]: layer i is porous with a cap rock at least two cells thick directly above it here. */
  capOk: boolean[];
}

export interface CellInfo {
  material: number;
  ore: number;
  flags: number;
  /** The rock before caves and fluids replaced it. */
  host: number;
  /** Stack index, −1 basement, BRECCIA_LAYER or INTRUSION_LAYER. */
  layer: number;
  /** Restored height. */
  yr: number;
  cave: number;
  oreSource: number;
  faultDist: number;
  intrusionDist: number;
}

export function newColumn(g: GeologyMeta): ColumnContext {
  return {
    x: 0, z: 0, surface: 0, base: 0, lift: 0, liftDepth: 0, fill: 0, hooks: [], fold: 0, bounds: new Float64Array(g.stack.length), regolith: 0, bowl: 0,
    channel: false, tube: false, horizon: 0, capOk: new Array<boolean>(g.stack.length).fill(false),
  };
}

export const newCellInfo = (): CellInfo => ({
  material: AIR, ore: 0, flags: 0, host: AIR, layer: -1, yr: 0, cave: 0, oreSource: 0, faultDist: Infinity, intrusionDist: Infinity,
});

export function prepareColumn(g: GeologyMeta, heights: HeightField, x: number, z: number, c: ColumnContext): void {
  const p = g.params;
  c.x = x;
  c.z = z;
  c.surface = heights.height(x, z);
  c.base = terrainHeight(g.seed, PLANET_TYPES[g.typeId], x, z);
  c.lift = 0;
  c.liftDepth = 0;
  c.fill = 0;
  c.hooks.length = 0;
  for (const l of landformsNear(g, x, z)) {
    const m = landformModule(l.id);
    if (m.uplift) {
      const u = m.uplift(l, x, z) * g.landformScale;
      if (u !== 0) {
        c.lift += u;
        c.liftDepth = Math.max(c.liftDepth, l.radius);
      }
    }
    if (m.fill) {
      const f = m.fill(l, x, z);
      if (f) c.fill = f;
    }
    if (m.cell) c.hooks.push(l);
  }
  c.fold = foldAt(p, g.seed, x, z);
  columnBoundaries(g.stack, g.datum, x, z, c.bounds);
  c.regolith = (1 + p.age * 0.8 + p.impacts * 4) * (0.6 + 0.8 * fbm2(x / 300, z / 300, g.seed + 401, 3));
  c.regolith *= Math.max(0, 1 - heights.slopeDeg(x, z) / STEEP);
  c.bowl = bowlDepth(g.craters, x, z);
  c.channel = p.water === 'ancient' && Math.abs(fbm2(x / 500, z / 500, g.seed + 501, 4) - 0.5) < 0.012;
  c.tube = Math.abs(fbm2(x / 250, z / 250, g.seed + 701, 3) - 0.5) < 0.01;
  c.horizon = fbm2(x / 120, z / 120, g.seed + 601, 3);
  for (let i = 0; i < g.stack.length; i++) {
    let ok = false;
    if (i >= 1 && material(g.stack[i].material).porous && material(g.stack[i - 1].material).cap) {
      const capTop = i - 1 === 0 ? g.datum : c.bounds[i - 2];
      const top = c.bounds[i - 1];
      ok = capTop - top >= 2 * G.cell && top - c.bounds[i] > 0;
    }
    c.capOk[i] = ok;
  }
}

const liquid = (water: WaterHistory, depth: number) => (water === 'frozen' ? ICE : depth > G.brineDepth ? BRINE : WATER);

const fault = { dist: 0, index: -1 };
const hit = newIntrusionHit();

export function evalCell(g: GeologyMeta, c: ColumnContext, y: number, out: CellInfo): CellInfo {
  out.material = AIR;
  out.ore = 0;
  out.flags = 0;
  out.host = AIR;
  out.layer = -1;
  out.yr = y;
  out.cave = CAVE.none;
  out.oreSource = ORE_SOURCE.none;
  out.faultDist = Infinity;
  out.intrusionDist = Infinity;
  if (y > c.surface) return out;

  const p = g.params;
  const { x, z } = c;
  const d = c.surface - y;
  const lift = c.lift !== 0 ? c.lift * Math.max(0, 1 - d / c.liftDepth) : 0;
  const yr = restoredY(g.faults, c.fold, x, y, z) - lift;
  out.yr = yr;

  // Layers, folded and faulted.
  const li = layerAt(c.bounds, g.stack.length, yr);
  let mat = li >= 0 ? g.stack[li].material : g.basement;
  let layer = li;

  // Buried impact craters.
  if (c.bowl > 0 && d < c.bowl) {
    mat = BRECCIA;
    layer = BRECCIA_LAYER;
  }

  // Intrusions, and the rock their heat altered.
  intrusionAt(g.intrusions, x, y, z, yr, c.bounds, hit);
  out.intrusionDist = hit.dist;
  let flags = 0;
  if (hit.inside >= 0) {
    mat = INTRUSION;
    layer = INTRUSION_LAYER;
  } else if (hit.dist < G.aureole) {
    flags |= FLAG_ALTERED;
    if (mat === LIMESTONE) mat = ALTERED;
  }

  // Built landforms: their own material between the base and the final surface.
  const built = c.fill !== 0 && y > c.base;
  if (built) {
    mat = c.fill;
    layer = BUILT_LAYER;
  }

  // Faults.
  nearestFault(g.faults, x, y, z, fault);
  out.faultDist = fault.dist;
  if (fault.dist < G.faultDamage) flags |= FLAG_FRACTURED;

  // Regolith and weathering.
  const inRegolith = !built && d < c.regolith;
  if (inRegolith) mat = REGOLITH;
  if (d < G.weathered) flags |= FLAG_WEATHERED;
  out.host = mat;
  out.layer = layer;

  // Ore, where real ore forms.
  let ore = 0, source: number = ORE_SOURCE.none;
  if (!inRegolith && !built) {
    const basementTop = g.stack.length ? c.bounds[g.stack.length - 1] : g.datum;
    if (layer === g.oreLayer && (layer >= 0 || yr > basementTop - G.basementOreBand)) {
      const grade = (c.horizon - 0.55) * 60 + (valueNoise3(x / 12, y / 6, z / 12, g.seed + 611) - 0.5) * 12;
      if (grade >= 1) {
        ore = packOre(1, grade);
        source = ORE_SOURCE.horizon;
      }
    }
    if (c.channel && d < c.regolith + 12) {
      ore = packOre(1, 6 + 8 * valueNoise3(x / 8, y / 8, z / 8, g.seed + 801));
      source = ORE_SOURCE.placer;
    }
    if (mat === METHANE_ICE) {
      const v = valueNoise3(x / 20, y / 10, z / 20, g.seed + 1701);
      if (v > 0.6) {
        ore = packOre(2, (v - 0.6) * 40);
        source = ORE_SOURCE.methane;
      }
    }
    if (fault.index >= 0 && fault.dist < G.veinHalfWidth && d > 8) {
      const v = valueNoise3(x / 30, y / 30, z / 30, g.seed + 901 + fault.index * 7);
      if (v > 0.55) {
        ore = packOre(2, (v - 0.55) * 60);
        source = ORE_SOURCE.faultVein;
      }
    }
    if (hit.inside < 0 && hit.nearest >= 0 && hit.dist < 40 && g.intrusions[hit.nearest].kind === 'pluton') {
      const v = Math.abs(valueNoise3(x / 25, y / 25, z / 25, g.seed + 1001) - 0.5);
      if (v < 0.03) {
        ore = packOre(2, 4 + (0.03 - v) * 300);
        source = ORE_SOURCE.intrusionVein;
      }
    }
    if (mat === ALTERED && hit.dist < G.skarn) {
      ore = packOre(3, 6 + 9 * valueNoise3(x / 10, y / 10, z / 10, g.seed + 1101));
      source = ORE_SOURCE.skarn;
    }
    if (hit.inside >= 0) {
      const it = g.intrusions[hit.inside];
      if (it.kind === 'pluton' && it.mafic && y - (it.y - it.ry) < 0.3 * it.ry) {
        const v = valueNoise3(x / 15, y / 15, z / 15, g.seed + 1201);
        if (v > 0.45) {
          ore = packOre(3, (v - 0.45) * 30);
          source = ORE_SOURCE.denseMetal;
        }
      }
    }
    if (layer === BRECCIA_LAYER && d > c.bowl * 0.6) {
      const v = valueNoise3(x / 10, y / 10, z / 10, g.seed + 1301);
      if (v > 0.5) {
        ore = packOre(3, (v - 0.5) * 30);
        source = ORE_SOURCE.impact;
      }
    }
  }

  // Caves.
  let cave: number = CAVE.none;
  if (!built && d > c.regolith + 4) {
    if (p.water !== 'none' && mat === LIMESTONE && Math.abs(y - g.waterTable) < 40) {
      if (Math.abs(valueNoise3(x / 45, y / 18, z / 45, g.seed + 1401) - 0.5) < 0.05) cave = CAVE.karst;
    } else if (mat === BASALT && c.tube && li >= 0 && layer === li) {
      const top = li === 0 ? g.datum : c.bounds[li - 1];
      if (Math.abs(yr - (top + c.bounds[li]) / 2) < 3) cave = CAVE.lavaTube;
    } else if (fault.dist < 1.5 && d > 30 && valueNoise3(x / 20, y / 20, z / 20, g.seed + 1501) > 0.62) {
      cave = CAVE.faultOpening;
    } else if (mat === ICY_ROCK && Math.abs(valueNoise3(x / 35, y / 20, z / 35, g.seed + 1601) - 0.5) < 0.04) {
      cave = CAVE.iceCave;
    }
  }
  if (cave !== CAVE.none) {
    mat = VOID;
    ore = 0;
    source = ORE_SOURCE.none;
  }

  // Fluids.
  if (mat === VOID) {
    if (p.water !== 'none' && y < g.waterTable) mat = liquid(p.water, d);
  } else if (
    li >= 0 && layer === li && !inRegolith && c.capOk[li] && p.water !== 'none' && material(mat).porous &&
    fault.dist >= G.gasFaultClearance && hit.dist > G.gasIntrusionClearance && d > c.bowl + G.cell
  ) {
    const below = c.bounds[li - 1] - yr;
    if (c.fold > domeLevel(p) && below < G.gasColumn) mat = GAS;
    else if (y < g.waterTable) mat = liquid(p.water, d);
  }
  if (material(mat).fluid) {
    ore = 0;
    source = ORE_SOURCE.none;
    if (d > G.highPressureDepth) flags |= FLAG_PRESSURE;
  }

  out.material = mat;
  out.ore = ore;
  out.flags = flags;
  out.cave = cave;
  out.oreSource = source;
  for (let i = 0; i < c.hooks.length; i++) landformModule(c.hooks[i].id).cell!(c.hooks[i], x, y, z, c, out);
  return out;
}

/** Fills `out` with the column's cells, top first, three bytes each: material, ore, flags. */
export function fillColumn(g: GeologyMeta, heights: HeightField, ci: number, ck: number, c: ColumnContext, info: CellInfo, out: Uint8Array): void {
  const { cell, ny, yTop } = g.grid;
  prepareColumn(g, heights, Math.min(heights.size, (ci + 0.5) * cell), Math.min(heights.size, (ck + 0.5) * cell), c);
  for (let j = 0; j < ny; j++) {
    evalCell(g, c, yTop - (j + 0.5) * cell, info);
    out[j * 3] = info.material;
    out[j * 3 + 1] = info.ore;
    out[j * 3 + 2] = info.flags;
  }
}
