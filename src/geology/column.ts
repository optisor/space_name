import { PLANET_TYPES } from '../data/planetTypes';
import { TUNING as T } from '../data/tuning';
import { landformModule, landformsNear } from '../landforms';
import type { Landform, LandformModule } from '../landforms/types';
import type { HeightField } from '../planetgen/heightField';
import { terrainHeight } from '../planetgen/terrain';
import { fbm2, valueNoise3 } from '../world/noise';
import { bowlDepth } from './craters';
import { intrusionAt, intrusionMaterial, newIntrusionColumn, newIntrusionHit, prepareIntrusions, type IntrusionColumn } from './intrusions';
import {
  AIR, ALTERED, BASALT, BRECCIA, BRINE, FLAG_ALTERED, FLAG_FRACTURED, FLAG_PRESSURE, FLAG_WEATHERED, GAS, ICE, ICY_ROCK,
  LIMESTONE, METHANE_ICE, REGOLITH, TALUS, VOID, WATER, material, packOre,
} from './materials';
import { LEGACY_ORE, slotOf, type GeologyMeta } from './model';
import type { WaterHistory } from './params';
import { columnBoundaries, layerAt } from './stack';
import { domeLevel, foldAt, nearestFault, newFaultColumn, prepareFaults, restoredY, type FaultColumn } from './structure';

const G = T.geology;
/** Degrees of slope at which regolith has all slid off. */
const STEEP = 45;

import { BRECCIA_LAYER, BUILT_LAYER, CAVE, INTRUSION_LAYER, ORE_SOURCE, RUBBLE_LAYER } from './codes';
export { BRECCIA_LAYER, BUILT_LAYER, CAVE, INTRUSION_LAYER, ORE_SOURCE, RUBBLE_LAYER };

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
  /** Metres of talus on top of the column, from the talus grid; 0 for none. */
  talus: number;
  /** Height above which cells lie in a breccia lens under a crater floor; Infinity for none. */
  rubbleBottom: number;
  /** Top of the breccia lens: the crater floor, lifted with any later raised ground. */
  rubbleTop: number;
  /** Built landforms here, top first, each holding its own band of material; `bandCount` of them are in use. */
  bands: Band[];
  bandCount: number;
  /** Landforms here that edit cells, with their modules; `hookCount` of them are in use. */
  hooks: Hook[];
  hookCount: number;
  fold: number;
  /** This column's fault terms. */
  faults: FaultColumn;
  intr: IntrusionColumn;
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
  /** Until Task 5: the palette slots of the type's old common, uncommon and rare ore. */
  legacy: number[];
}

/**
 * One built landform's own material in a column, from `top` down to (not including) `bottom`, in metres of height.
 * The bands sit one under the next from the surface down: the last landform laid is on top.
 */
export interface Band {
  landform: Landform;
  fill: number;
  top: number;
  bottom: number;
}

export interface Hook {
  landform: Landform;
  module: LandformModule;
  /** The landform's own band here, or null when it has none (not built, or worn away). */
  band: Band | null;
}

export interface CellInfo {
  material: number;
  ore: number;
  flags: number;
  /** The rock before caves and fluids replaced it. */
  host: number;
  /** Stack index, −1 basement, BRECCIA_LAYER, INTRUSION_LAYER, BUILT_LAYER or RUBBLE_LAYER. */
  layer: number;
  /** Restored height. */
  yr: number;
  cave: number;
  oreSource: number;
  faultDist: number;
  intrusionDist: number;
  /** Index of the nearest intrusion, −1 for none. */
  intrusion: number;
}

export function newColumn(g: GeologyMeta): ColumnContext {
  return {
    x: 0, z: 0, surface: 0, base: 0, lift: 0, liftDepth: 0, talus: 0, rubbleBottom: Infinity, rubbleTop: -Infinity, bands: [], bandCount: 0, hooks: [], hookCount: 0, fold: 0, faults: newFaultColumn(g.faults.length), intr: newIntrusionColumn(g.intrusions.length), bounds: new Float64Array(g.stack.length), regolith: 0, bowl: 0,
    channel: false, tube: false, horizon: 0, capOk: new Array<boolean>(g.stack.length).fill(false),
    legacy: LEGACY_ORE[g.typeId].map((id) => slotOf(g, id)),
  };
}

export const newCellInfo = (): CellInfo => ({
  material: AIR, ore: 0, flags: 0, host: AIR, layer: -1, yr: 0, cave: 0, oreSource: 0, faultDist: Infinity, intrusionDist: Infinity, intrusion: -1,
});

export function prepareColumn(g: GeologyMeta, heights: HeightField, x: number, z: number, c: ColumnContext, talus = 0): void {
  const p = g.params;
  c.x = x;
  c.z = z;
  c.surface = heights.height(x, z);
  c.base = terrainHeight(g.seed, PLANET_TYPES[g.typeId], x, z);
  c.lift = 0;
  c.liftDepth = 0;
  c.hookCount = 0;
  c.talus = talus;
  c.rubbleBottom = Infinity;
  c.rubbleTop = -Infinity;
  // Replays the landforms' height changes here, the way applyLandforms does, to stack the built ones' bands:
  // each built landform adds its own height in its material, and anything that lowers the ground wears bands
  // away from the top. Thicknesses are kept bottom first in `thick` while the stack is built.
  const scale = g.landformScale;
  // hs follows the surface after each landform, in final metres, so a crater's breccia lens hangs from its own floor.
  let h = c.base, hs = c.base, n = 0;
  for (const l of landformsNear(g, x, z)) {
    const m = landformModule(l.id);
    const ks = m.unscaled ? 1 : scale;
    if (m.uplift) {
      const u = m.uplift(l, x, z) * ks;
      if (u !== 0) {
        c.lift += u;
        c.liftDepth = Math.max(c.liftDepth, l.radius);
      }
    }
    if (m.cell) {
      const k = c.hooks[c.hookCount] ?? (c.hooks[c.hookCount] = { landform: l, module: m, band: null });
      k.landform = l;
      k.module = m;
      k.band = null;
      c.hookCount++;
    }
    if (Math.abs(x - l.x) > l.radius || Math.abs(z - l.z) > l.radius) continue;
    const next = m.height(l, x, z, h), dh = (next - h) * ks;
    h = next;
    hs += dh;
    const f = dh > 0 && m.fill ? m.fill(l, x, z) : 0;
    // Raised ground with no fill lifts an earlier lens with the layers.
    if (dh > 0 && !f && c.rubbleBottom !== Infinity) {
      c.rubbleBottom += dh;
      c.rubbleTop += dh;
    }
    if (m.rubble) {
      const r = m.rubble(l, x, z) * ks;
      if (r > 0) {
        c.rubbleBottom = Math.min(c.rubbleBottom, hs - r);
        c.rubbleTop = Math.max(c.rubbleTop, hs);
      }
    }
    if (f) {
      const b = c.bands[n] ?? (c.bands[n] = { landform: l, fill: 0, top: 0, bottom: 0 });
      b.landform = l;
      b.fill = f;
      thick[n++] = dh;
    } else if (dh < 0) {
      for (let e = -dh; n > 0 && e > 0; ) {
        if (thick[n - 1] > e) {
          thick[n - 1] -= e;
          e = 0;
        } else e -= thick[--n];
      }
    }
  }
  // Top first, hung from the final surface under any talus.
  for (let i = 0, j = n - 1; i < j; i++, j--) {
    [c.bands[i], c.bands[j]] = [c.bands[j], c.bands[i]];
    [thick[i], thick[j]] = [thick[j], thick[i]];
  }
  let top = c.surface - c.talus;
  for (let i = 0; i < n; i++) {
    const b = c.bands[i];
    b.top = top;
    b.bottom = top -= thick[i];
  }
  c.bandCount = n;
  for (let i = 0; i < c.hookCount; i++) {
    const k = c.hooks[i];
    for (let j = 0; j < n; j++) if (c.bands[j].landform === k.landform) k.band = c.bands[j];
  }
  c.fold = foldAt(p, g.seed, x, z);
  prepareFaults(g.faults, x, z, c.faults);
  prepareIntrusions(g.intrusions, x, z, c.intr);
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

/** Scratch for prepareColumn: band thicknesses, bottom first. */
const thick: number[] = [];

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
  out.intrusion = -1;
  if (y > c.surface) return out;

  const p = g.params;
  const { x, z } = c;
  const d = c.surface - y;
  const lift = c.lift !== 0 ? c.lift * Math.max(0, 1 - d / c.liftDepth) : 0;
  const yr = restoredY(g.faults, c.faults, c.fold, y) - lift;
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

  // Breccia lenses under the floors of surface craters.
  if (y > c.rubbleBottom && y <= c.rubbleTop) {
    mat = BRECCIA;
    layer = RUBBLE_LAYER;
  }

  // Intrusions, and the rock their heat altered.
  intrusionAt(g.intrusions, c.intr, x, y, z, yr, c.bounds, hit);
  out.intrusion = hit.nearest;
  out.intrusionDist = hit.dist;
  let flags = 0;
  if (hit.inside >= 0) {
    mat = intrusionMaterial(g.intrusions[hit.inside], y);
    layer = INTRUSION_LAYER;
  } else if (hit.dist < G.aureole) {
    flags |= FLAG_ALTERED;
    if (mat === LIMESTONE) mat = ALTERED;
  }

  // Talus on top, then built landforms: each one's own material in its own band under it.
  let built = false;
  if (d < c.talus) {
    mat = TALUS;
    layer = BUILT_LAYER;
    built = true;
  } else
    for (let i = 0; i < c.bandCount; i++)
      if (y > c.bands[i].bottom) {
        mat = c.bands[i].fill;
        layer = BUILT_LAYER;
        built = true;
        break;
      }

  // Faults.
  nearestFault(g.faults, c.faults, y, fault);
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
  if (!inRegolith && !built && layer !== RUBBLE_LAYER) {
    const basementTop = g.stack.length ? c.bounds[g.stack.length - 1] : g.datum;
    if (layer === g.oreLayer && (layer >= 0 || yr > basementTop - G.basementOreBand)) {
      const grade = (c.horizon - 0.55) * 60 + (valueNoise3(x / 12, y / 6, z / 12, g.seed + 611) - 0.5) * 12;
      if (grade >= 1) {
        ore = packOre(c.legacy[0], grade);
        source = ORE_SOURCE.horizon;
      }
    }
    if (c.channel && d < c.regolith + 12) {
      ore = packOre(c.legacy[0], 6 + 8 * valueNoise3(x / 8, y / 8, z / 8, g.seed + 801));
      source = ORE_SOURCE.placer;
    }
    if (mat === METHANE_ICE) {
      const v = valueNoise3(x / 20, y / 10, z / 20, g.seed + 1701);
      if (v > 0.6) {
        ore = packOre(c.legacy[1], (v - 0.6) * 40);
        source = ORE_SOURCE.methane;
      }
    }
    if (fault.index >= 0 && fault.dist < G.veinHalfWidth && d > 8) {
      const v = valueNoise3(x / 30, y / 30, z / 30, g.seed + 901 + fault.index * 7);
      if (v > 0.55) {
        ore = packOre(c.legacy[1], (v - 0.55) * 60);
        source = ORE_SOURCE.faultVein;
      }
    }
    if (hit.inside < 0 && hit.nearest >= 0 && hit.dist < 40 && g.intrusions[hit.nearest].kind === 'pluton') {
      const v = Math.abs(valueNoise3(x / 25, y / 25, z / 25, g.seed + 1001) - 0.5);
      if (v < 0.03) {
        ore = packOre(c.legacy[1], 4 + (0.03 - v) * 300);
        source = ORE_SOURCE.intrusionVein;
      }
    }
    if (mat === ALTERED && hit.dist < G.skarn) {
      ore = packOre(c.legacy[2], 6 + 9 * valueNoise3(x / 10, y / 10, z / 10, g.seed + 1101));
      source = ORE_SOURCE.skarn;
    }
    if (hit.inside >= 0) {
      const it = g.intrusions[hit.inside];
      if (it.kind === 'pluton' && it.suite === 'mafic' && y - (it.y - it.ry) < 0.3 * it.ry) {
        const v = valueNoise3(x / 15, y / 15, z / 15, g.seed + 1201);
        if (v > 0.45) {
          ore = packOre(c.legacy[2], (v - 0.45) * 30);
          source = ORE_SOURCE.denseMetal;
        }
      }
    }
    if (layer === BRECCIA_LAYER && d > c.bowl * 0.6) {
      const v = valueNoise3(x / 10, y / 10, z / 10, g.seed + 1301);
      if (v > 0.5) {
        ore = packOre(c.legacy[2], (v - 0.5) * 30);
        source = ORE_SOURCE.impact;
      }
    }
  }

  // Caves.
  let cave: number = CAVE.none;
  if (!built && layer !== RUBBLE_LAYER && d > c.regolith + 4) {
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
  for (let i = 0; i < c.hookCount; i++) {
    const k = c.hooks[i];
    k.module.cell!(k.landform, x, y, z, c, out, k.band);
  }
  return out;
}

/**
 * Fills `out` with the column's cells, top first, three bytes each: material, ore, flags.
 * `talus` is the talus thickness per height sample (row by row, z then x), or null for none.
 */
export function fillColumn(
  g: GeologyMeta, heights: HeightField, ci: number, ck: number, c: ColumnContext, info: CellInfo, out: Uint8Array, talus: Float32Array | null = null,
): void {
  const { cell, ny, yTop } = g.grid;
  const x = Math.min(heights.size, (ci + 0.5) * cell), z = Math.min(heights.size, (ck + 0.5) * cell);
  const t = talus ? talus[Math.round(z / heights.spacing) * heights.n + Math.round(x / heights.spacing)] : 0;
  prepareColumn(g, heights, x, z, c, t);
  for (let j = 0; j < ny; j++) {
    evalCell(g, c, yTop - (j + 0.5) * cell, info);
    out[j * 3] = info.material;
    out[j * 3 + 1] = info.ore;
    out[j * 3 + 2] = info.flags;
  }
}
