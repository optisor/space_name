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
  LIMESTONE, REGOLITH, TALUS, VOID, WATER, material,
} from './materials';
import type { GeologyMeta } from './model';
import type { WaterHistory } from './params';
import { columnBoundaries, layerAt } from './stack';
import { domeLevel, foldAt, nearestFault, newFaultColumn, prepareFaults, restoredY, type FaultColumn } from './structure';
import { systemModule, type SystemModule } from './systems';
import { SCRATCH } from './systems/helpers';

const G = T.geology;
/** Degrees of slope at which regolith has all slid off. */
const STEEP = 45;

import { BRECCIA_LAYER, BUILT_LAYER, CAVE, COVER, INTRUSION_LAYER, RUBBLE_LAYER, SPIRE_DEPOSIT } from './codes';
export { BRECCIA_LAYER, BUILT_LAYER, CAVE, COVER, INTRUSION_LAYER, RUBBLE_LAYER, SPIRE_DEPOSIT };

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
  /** capOk[i]: layer i is porous with a cap rock at least two cells thick directly above it here. */
  capOk: boolean[];
  /** Ground slope here, degrees. */
  slope: number;
  /** How fresh the youngest crater ejecta here is: 0 none or worn out, 1 a fresh crater floor (project 2 crater ages). */
  fresh: number;
  /** Deposits that reach this column, by id, in age order; `depCount` of them are in use. */
  deps: Int32Array;
  depCount: number;
  /** Per-deposit numbers for this column, indexed by deposit id. */
  scratch: Float64Array[];
  /** Each deposit's system module, indexed by deposit id: looked up once, not per cell. */
  mods: SystemModule[];
  /** Per deposit id: the depth below the surface at and below which it writes nothing in this column. */
  floor: Float64Array;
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
  /** Deposit that wrote the ore or halo, −1 for none, SPIRE_DEPOSIT inside a crystal spire. */
  deposit: number;
  /** Zone code within that deposit's system, index + 1 of its zones; 0 for none. */
  zone: number;
  /** Metres below the surface. */
  depth: number;
  /** What covers the cell: COVER.rock, regolith, built (bands and talus) or rubble (the breccia lens). */
  cover: number;
  faultDist: number;
  intrusionDist: number;
  /** Index of the nearest intrusion, −1 for none. */
  intrusion: number;
}

export function newColumn(g: GeologyMeta): ColumnContext {
  return {
    x: 0, z: 0, surface: 0, base: 0, lift: 0, liftDepth: 0, talus: 0, rubbleBottom: Infinity, rubbleTop: -Infinity, bands: [], bandCount: 0, hooks: [], hookCount: 0, fold: 0, faults: newFaultColumn(g.faults.length), intr: newIntrusionColumn(g.intrusions.length), bounds: new Float64Array(g.stack.length), regolith: 0, bowl: 0,
    channel: false, tube: false, capOk: new Array<boolean>(g.stack.length).fill(false),
    slope: 0, fresh: 0, deps: new Int32Array(g.deposits.length), depCount: 0, scratch: g.deposits.map(() => new Float64Array(SCRATCH)),
    mods: g.deposits.map((d) => systemModule(d.kind)), floor: new Float64Array(g.deposits.length),
  };
}

export const newCellInfo = (): CellInfo => ({
  material: AIR, ore: 0, flags: 0, host: AIR, layer: -1, yr: 0, cave: 0, deposit: -1, zone: 0, depth: 0, cover: 0, faultDist: Infinity, intrusionDist: Infinity, intrusion: -1,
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
  c.fresh = 0;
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
    // Fresh ejecta: a crater's age fades it; a glassed crater is the freshest kind and has no age, so counts as 0 (P36).
    if ((l.id === 'crater' && l.data.length >= 3) || l.id === 'glassCrater') {
      const q = Math.hypot(x - l.x, z - l.z) / l.data[0];
      if (q < 2) c.fresh = Math.max(c.fresh, (l.id === 'crater' ? 1 - l.data[2] : 1) * (q < 1 ? 1 : 2 - q));
    }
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
  c.slope = heights.slopeDeg(x, z);
  c.regolith *= Math.max(0, 1 - c.slope / STEEP);
  c.bowl = bowlDepth(g.craters, x, z);
  c.channel = p.water === 'ancient' && Math.abs(fbm2(x / 500, z / 500, g.seed + 501, 4) - 0.5) < 0.012;
  c.tube = Math.abs(fbm2(x / 250, z / 250, g.seed + 701, 3) - 0.5) < 0.01;
  for (let i = 0; i < g.stack.length; i++) {
    let ok = false;
    if (i >= 1 && material(g.stack[i].material).porous && material(g.stack[i - 1].material).cap) {
      const capTop = i - 1 === 0 ? g.datum : c.bounds[i - 2];
      const top = c.bounds[i - 1];
      ok = capTop - top >= 2 * G.cell && top - c.bounds[i] > 0;
    }
    c.capOk[i] = ok;
  }
  // Deposits that reach this column, in age order, with their per-column numbers. The reach test is the cheap
  // rejection before any noise; a module's column step may reject the column too (it returns false).
  c.depCount = 0;
  for (const d of g.deposits) {
    if (d.reach > 0 && (x - d.x) ** 2 + (z - d.z) ** 2 > d.reach * d.reach) continue;
    const m = c.mods[d.id];
    const r = m.column ? m.column(d, g, c, c.scratch[d.id]) : undefined;
    if (r === false) continue;
    c.floor[d.id] = r === undefined ? Infinity : r;
    c.deps[c.depCount++] = d.id;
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
  out.deposit = -1;
  out.zone = 0;
  out.depth = 0;
  out.cover = COVER.rock;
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

  // Breccia lenses under the floors of surface craters. The flag outlives an intrusion found later (P36).
  const rubble = y > c.rubbleBottom && y <= c.rubbleTop;
  if (rubble) {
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

  // Deposit systems: halos and ore, oldest first, so younger systems overprint.
  out.material = mat;
  out.ore = 0;
  out.deposit = -1;
  out.zone = 0;
  out.depth = d;
  out.cover = built ? COVER.built : inRegolith ? COVER.regolith : rubble ? COVER.rubble : COVER.rock;
  for (let k = 0; k < c.depCount; k++) {
    const id = c.deps[k];
    if (d < c.floor[id]) c.mods[id].cell(g.deposits[id], g, c, y, out, c.scratch[id]);
  }
  mat = out.material;
  let ore = out.ore;

  // Caves.
  let cave: number = CAVE.none;
  if (!built && layer !== RUBBLE_LAYER && d > c.regolith + 4) {
    // Cave levels follow the old water table, which rolls up to 20 m either way rather than lying flat.
    if (p.water !== 'none' && mat === LIMESTONE && Math.abs(y - g.waterTable - 40 * (fbm2(x / 350, z / 350, g.seed + 1402, 2) - 0.5)) < 40) {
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
    out.deposit = -1;
    out.zone = 0;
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
    // Fluid fills the cell: no ore, and no halo either (a halo-only cell keeps no deposit), as for caves.
    ore = 0;
    out.deposit = -1;
    out.zone = 0;
    if (d > G.highPressureDepth) flags |= FLAG_PRESSURE;
  }

  out.material = mat;
  out.ore = ore;
  out.flags = flags;
  out.cave = cave;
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
