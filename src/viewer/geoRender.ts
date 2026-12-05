import { evalCell, newCellInfo, newColumn, prepareColumn, type CellInfo, type ColumnContext } from '../geology/column';
import {
  AIR, ALTERATION, BRINE, FLAG_FRACTURED, FLAG_PRESSURE, GAS, REGOLITH, TALUS, VOID, WATER, material, oreGrade, oreSlot,
} from '../geology/materials';
import { cellStory, type CellStory } from '../geology/hints';
import { realGrade, type ResourceDef } from '../data/resources';
import type { GeologyMeta } from '../geology/model';
import { temperatureAt } from '../geology/temperature';
import type { VolumeReader } from '../geology/volume';
import type { HeightField } from '../planetgen/heightField';
import { landformNameAt } from './landformMap';
import type { Raster } from './mapRender';

/** The planet's commodities by slot − 1. */
export type OrePalette = readonly ResourceDef[];
export type SliceMode = 'rock' | 'ore' | 'hazard';
export const BACKGROUND = 0x0d111c;

export interface SectionLine {
  ax: number;
  az: number;
  bx: number;
  bz: number;
}

const GREY = 0x2a2f3a;

function mix(a: number, b: number, t: number): number {
  const ch = (s: number) => Math.round(((a >> s) & 255) + ((((b >> s) & 255) - ((a >> s) & 255)) * t));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

export function cellColor(m: number, ore: number, flags: number, mode: SliceMode, palette: OrePalette): number {
  if (m === AIR) return BACKGROUND;
  const base = material(m).color;
  const slot = oreSlot(ore);
  if (mode === 'rock') return slot ? mix(base, palette[slot - 1].color, 0.45 + (oreGrade(ore) / 15) * 0.55) : base;
  const grey = mix(base, GREY, 0.8);
  if (mode === 'ore') return slot ? palette[slot - 1].color : material(m).solid ? grey : mix(base, BACKGROUND, 0.6);
  if (m === VOID) return 0x000000;
  if (m === GAS || m === WATER || m === BRINE) return flags & FLAG_PRESSURE ? mix(base, 0xff3355, 0.45) : base;
  if (flags & FLAG_FRACTURED) return mix(grey, 0xff9a62, 0.5);
  return grey;
}

function raster(width: number, height: number): Raster {
  return { width, height, data: new Uint8ClampedArray(width * height * 4) };
}

function put(r: Raster, i: number, k: number, rgb: number, a = 255): void {
  const o = (k * r.width + i) * 4;
  r.data[o] = (rgb >> 16) & 255;
  r.data[o + 1] = (rgb >> 8) & 255;
  r.data[o + 2] = rgb & 255;
  r.data[o + 3] = a;
}

/** Opacity by value class: common, uncommon, rare. */
const ALPHA = [170, 220, 255];

/** One pixel per column: the colour of its richest ore (highest value class, then grade), transparent where it has none. */
export function oreOverview(vol: VolumeReader, palette: OrePalette): Raster {
  const { nx, nz, ny } = vol.grid;
  const r = raster(nx, nz);
  const col = new Uint8Array(ny * 3);
  for (let ck = 0; ck < nz; ck++)
    for (let ci = 0; ci < nx; ci++) {
      if (!vol.column(ci, ck, col)) continue;
      let best = -1, def: ResourceDef | null = null;
      for (let j = 0; j < ny; j++) {
        const o = col[j * 3 + 1];
        if (!o) continue;
        const d = palette[oreSlot(o) - 1], rank = d.tier * 16 + oreGrade(o);
        if (rank > best) {
          best = rank;
          def = d;
        }
      }
      if (def) put(r, ci, ck, def.color, ALPHA[def.tier]);
    }
  return r;
}

/** One pixel per column: the first solid rock below the regolith. */
export function bedrockMap(vol: VolumeReader): Raster {
  const { nx, nz, ny } = vol.grid;
  const r = raster(nx, nz);
  const col = new Uint8Array(ny * 3);
  for (let ck = 0; ck < nz; ck++)
    for (let ci = 0; ci < nx; ci++) {
      if (!vol.column(ci, ck, col)) continue;
      for (let j = 0; j < ny; j++) {
        const m = col[j * 3];
        if (m !== REGOLITH && material(m).solid) {
          put(r, ci, ck, material(m).color);
          break;
        }
      }
    }
  return r;
}

/** One pixel per column: the first rock below regolith and talus where it is a halo rock, transparent elsewhere. */
export function alterationMap(vol: VolumeReader): Raster {
  const { nx, nz, ny } = vol.grid;
  const r = raster(nx, nz);
  const col = new Uint8Array(ny * 3);
  for (let ck = 0; ck < nz; ck++)
    for (let ci = 0; ci < nx; ci++) {
      if (!vol.column(ci, ck, col)) continue;
      for (let j = 0; j < ny; j++) {
        const m = col[j * 3];
        if (m === REGOLITH || m === TALUS || !material(m).solid) continue;
        if (ALTERATION.has(m)) put(r, ci, ck, material(m).color);
        break;
      }
    }
  return r;
}

/** A horizontal map of the cells `depth` metres below the local surface. */
export function renderDepthSlice(vol: VolumeReader, heights: HeightField, depth: number, mode: SliceMode, palette: OrePalette): Raster {
  const { nx, nz, cell } = vol.grid;
  const r = raster(nx, nz);
  const one = new Uint8Array(3);
  for (let ck = 0; ck < nz; ck++)
    for (let ci = 0; ci < nx; ci++) {
      const x = (ci + 0.5) * cell, z = (ck + 0.5) * cell;
      const ok = vol.cellAt(x, heights.height(x, z) - depth, z, one);
      put(r, ci, ck, ok ? cellColor(one[0], one[1], one[2], mode, palette) : BACKGROUND);
    }
  return r;
}

/** A vertical cut along a line: one pixel column per cell length, one row per cell, top row at grid.yTop. */
export function renderSection(vol: VolumeReader, line: SectionLine, mode: SliceMode, palette: OrePalette): { raster: Raster; length: number; samples: number } {
  const { ny, cell } = vol.grid;
  const length = Math.hypot(line.bx - line.ax, line.bz - line.az);
  const samples = Math.max(2, Math.round(length / cell) + 1);
  const r = raster(samples, ny);
  const col = new Uint8Array(ny * 3);
  for (let s = 0; s < samples; s++) {
    const t = s / (samples - 1);
    const ci = Math.floor((line.ax + (line.bx - line.ax) * t) / cell), ck = Math.floor((line.az + (line.bz - line.az) * t) / cell);
    const ok = vol.column(ci, ck, col);
    for (let j = 0; j < ny; j++) put(r, s, j, ok ? cellColor(col[j * 3], col[j * 3 + 1], col[j * 3 + 2], mode, palette) : BACKGROUND);
  }
  return { raster: r, length, samples };
}

/** The centre of the volume cell holding (x, y, z), where fillColumn sampled it. */
function cellCentre(g: GeologyMeta, heights: HeightField, x: number, y: number, z: number): [number, number, number] {
  const { cell, yTop } = g.grid;
  return [
    Math.min(heights.size, (Math.floor(x / cell) + 0.5) * cell),
    yTop - (Math.floor((yTop - y) / cell) + 0.5) * cell,
    Math.min(heights.size, (Math.floor(z / cell) + 0.5) * cell),
  ];
}

/**
 * The cell info recomputed at a stored cell's centre (c prepared there), checked against the stored bytes. Where
 * the stored rock or ore differs (talus, which the recompute does not know, a cave, a fluid, a sub-cell surface
 * difference), no deposit is claimed, so the story never names a system the cell does not hold; the host line
 * then speaks of the stored rock.
 */
function storedCellInfo(g: GeologyMeta, c: ColumnContext, y: number, m: number, ore: number, info: CellInfo): CellInfo {
  evalCell(g, c, y, info);
  const d = info.deposit >= 0 ? g.deposits[info.deposit] : undefined;
  const slot = oreSlot(ore);
  if (info.material !== m || info.ore !== ore || (slot && !d?.slots.includes(slot))) {
    info.deposit = -1;
    info.zone = 0;
    info.material = m;
  }
  return info;
}

export interface LogEntry {
  /** Metres below the surface. */
  top: number;
  bottom: number;
  rock: string;
  /** For example "Sulfur up to grade 9", or null. */
  ore: string | null;
  /** "<system name>, <zone name>" for an ore run, from its richest cell; null where it has none. */
  system: string | null;
}

/** The column under (x, z) as a drill log: runs of the same rock and commodity, in whole metres below the surface. */
export function columnLog(g: GeologyMeta, vol: VolumeReader, heights: HeightField, x: number, z: number, palette: OrePalette): LogEntry[] {
  const { ny, cell, yTop } = vol.grid;
  const col = new Uint8Array(ny * 3);
  if (!vol.column(Math.floor(x / cell), Math.floor(z / cell), col)) return [];
  const surface = heights.height(x, z);
  const out: (LogEntry & { m: number; slot: number; grade: number; best: number })[] = [];
  for (let j = 0; j < ny; j++) {
    const m = col[j * 3];
    if (m === AIR) continue;
    const slot = oreSlot(col[j * 3 + 1]), grade = oreGrade(col[j * 3 + 1]);
    const bottom = Math.round(surface - (yTop - (j + 1) * cell));
    const last = out.at(-1);
    if (last && last.m === m && last.slot === slot) {
      last.bottom = bottom;
      if (grade > last.grade) [last.grade, last.best] = [grade, j];
    } else {
      out.push({ top: last ? last.bottom : 0, bottom, rock: material(m).name, ore: null, system: null, m, slot, grade, best: j });
    }
  }
  // One column context for the whole log; the richest cell of each ore run says which system wrote it.
  const c = newColumn(g), info = newCellInfo();
  const [cx, , cz] = cellCentre(g, heights, x, yTop - 0.5 * cell, z);
  let prepared = false;
  return out
    .filter((e) => e.bottom > e.top)
    .map((e, i, all) => {
      let system: string | null = null;
      if (e.slot) {
        if (!prepared) {
          prepareColumn(g, heights, cx, cz, c);
          prepared = true;
        }
        const y = yTop - (e.best + 0.5) * cell;
        const story = cellStory(g, storedCellInfo(g, c, y, e.m, col[e.best * 3 + 1], info), cx, y, cz);
        system = story.system ? (story.zone ? `${story.system}, ${story.zone}` : story.system) : null;
      }
      return {
        top: i === 0 ? 0 : all[i - 1].bottom,
        bottom: e.bottom,
        rock: e.rock,
        ore: e.slot ? `${palette[e.slot - 1].name} up to grade ${e.grade}` : null,
        system,
      };
    });
}

export interface OreCell {
  x: number;
  y: number;
  z: number;
  /** Commodity slot in the planet's palette, 1 to 15. */
  slot: number;
  grade: number;
}

/** Ore cells (their centres) in columns within `radius` of (cx, cz); the richest `limit` of them. */
export function collectOreCells(vol: VolumeReader, cx: number, cz: number, radius: number, limit = 20000): OreCell[] {
  const { cell, ny, yTop, nx, nz } = vol.grid;
  const col = new Uint8Array(ny * 3);
  const out: OreCell[] = [];
  const c0 = Math.max(0, Math.floor((cx - radius) / cell)), c1 = Math.min(nx - 1, Math.floor((cx + radius) / cell));
  const k0 = Math.max(0, Math.floor((cz - radius) / cell)), k1 = Math.min(nz - 1, Math.floor((cz + radius) / cell));
  for (let ck = k0; ck <= k1; ck++)
    for (let ci = c0; ci <= c1; ci++) {
      const x = (ci + 0.5) * cell, z = (ck + 0.5) * cell;
      if (Math.hypot(x - cx, z - cz) > radius || !vol.column(ci, ck, col)) continue;
      for (let j = 0; j < ny; j++) {
        const o = col[j * 3 + 1];
        if (o) out.push({ x, y: yTop - (j + 0.5) * cell, z, slot: oreSlot(o), grade: oreGrade(o) });
      }
    }
  if (out.length <= limit) return out;
  return out.sort((a, b) => b.grade - a.grade).slice(0, limit);
}

export interface CellDescription {
  rock: string;
  ore: string | null;
  hazards: string[];
  /** Drill tier needed. */
  hardness: number;
  /** °C, rounded. */
  temperature: number;
  depth: number;
  landform: string | null;
  /** The deposit system, zone, meaning, direction, host rock and indicators for this cell. */
  story: CellStory;
}

/** What is at a point: rock, ore, hazards, drill tier and temperature. Null in the air or where the tile is not loaded. */
export function describeCell(
  g: GeologyMeta, vol: VolumeReader, heights: HeightField, palette: OrePalette, x: number, y: number, z: number,
): CellDescription | null {
  const one = new Uint8Array(3);
  if (!vol.cellAt(x, y, z, one) || one[0] === AIR) return null;
  const [m, ore, flags] = one;
  const depth = heights.height(x, z) - y;
  // The story is told for the stored cell: recomputed at its centre, as the volume was built.
  const [cx, cy, cz] = cellCentre(g, heights, x, y, z);
  const c = newColumn(g);
  prepareColumn(g, heights, cx, cz, c);
  const info = storedCellInfo(g, c, cy, m, ore, newCellInfo());
  const hazards: string[] = [];
  if (m === GAS) hazards.push('Gas pocket');
  if (m === WATER) hazards.push('Water');
  if (m === BRINE) hazards.push('Brine');
  if (m === VOID) hazards.push('Open cave');
  if (flags & FLAG_PRESSURE) hazards.push('High pressure');
  if (flags & FLAG_FRACTURED) hazards.push('Fractured rock, may collapse');
  const slot = oreSlot(ore), def = slot ? palette[slot - 1] : null, grade = oreGrade(ore);
  return {
    rock: material(m).name,
    ore: def ? `${def.name} · grade ${grade} (about ${realGrade(def, grade)})` : null,
    hazards,
    hardness: material(m).hardness,
    temperature: Math.round(temperatureAt(g.params, depth, info.intrusionDist)),
    depth,
    landform: landformNameAt(g, x, z),
    story: cellStory(g, info, cx, cy, cz),
  };
}
