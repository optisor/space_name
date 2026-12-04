import { evalCell, newCellInfo, newColumn, prepareColumn } from '../geology/column';
import {
  AIR, BRINE, FLAG_FRACTURED, FLAG_PRESSURE, GAS, REGOLITH, VOID, WATER, material, oreGrade, oreTier,
} from '../geology/materials';
import type { GeologyMeta } from '../geology/model';
import { temperatureAt } from '../geology/temperature';
import type { VolumeReader } from '../geology/volume';
import type { HeightField } from '../planetgen/heightField';
import { landformNameAt } from './landformMap';
import type { Raster } from './mapRender';

/** Colours of the planet's common, uncommon and rare resources. */
export type OreColors = readonly [number, number, number];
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

export function cellColor(m: number, ore: number, flags: number, mode: SliceMode, colors: OreColors): number {
  if (m === AIR) return BACKGROUND;
  const base = material(m).color;
  const tier = oreTier(ore);
  if (mode === 'rock') return tier ? mix(base, colors[tier - 1], 0.45 + (oreGrade(ore) / 15) * 0.55) : base;
  const grey = mix(base, GREY, 0.8);
  if (mode === 'ore') return tier ? colors[tier - 1] : material(m).solid ? grey : mix(base, BACKGROUND, 0.6);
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

const ALPHA = [0, 170, 220, 255];

/** One pixel per column: the colour of its richest ore (highest tier, then grade), transparent where it has none. */
export function oreOverview(vol: VolumeReader, colors: OreColors): Raster {
  const { nx, nz, ny } = vol.grid;
  const r = raster(nx, nz);
  const col = new Uint8Array(ny * 3);
  for (let ck = 0; ck < nz; ck++)
    for (let ci = 0; ci < nx; ci++) {
      if (!vol.column(ci, ck, col)) continue;
      let best = 0;
      for (let j = 0; j < ny; j++) {
        const o = col[j * 3 + 1];
        if (o) best = Math.max(best, oreTier(o) * 16 + oreGrade(o));
      }
      if (best) put(r, ci, ck, colors[(best >> 4) - 1], ALPHA[best >> 4]);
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

/** A horizontal map of the cells `depth` metres below the local surface. */
export function renderDepthSlice(vol: VolumeReader, heights: HeightField, depth: number, mode: SliceMode, colors: OreColors): Raster {
  const { nx, nz, cell } = vol.grid;
  const r = raster(nx, nz);
  const one = new Uint8Array(3);
  for (let ck = 0; ck < nz; ck++)
    for (let ci = 0; ci < nx; ci++) {
      const x = (ci + 0.5) * cell, z = (ck + 0.5) * cell;
      const ok = vol.cellAt(x, heights.height(x, z) - depth, z, one);
      put(r, ci, ck, ok ? cellColor(one[0], one[1], one[2], mode, colors) : BACKGROUND);
    }
  return r;
}

/** A vertical cut along a line: one pixel column per cell length, one row per cell, top row at grid.yTop. */
export function renderSection(vol: VolumeReader, line: SectionLine, mode: SliceMode, colors: OreColors): { raster: Raster; length: number; samples: number } {
  const { ny, cell } = vol.grid;
  const length = Math.hypot(line.bx - line.ax, line.bz - line.az);
  const samples = Math.max(2, Math.round(length / cell) + 1);
  const r = raster(samples, ny);
  const col = new Uint8Array(ny * 3);
  for (let s = 0; s < samples; s++) {
    const t = s / (samples - 1);
    const ci = Math.floor((line.ax + (line.bx - line.ax) * t) / cell), ck = Math.floor((line.az + (line.bz - line.az) * t) / cell);
    const ok = vol.column(ci, ck, col);
    for (let j = 0; j < ny; j++) put(r, s, j, ok ? cellColor(col[j * 3], col[j * 3 + 1], col[j * 3 + 2], mode, colors) : BACKGROUND);
  }
  return { raster: r, length, samples };
}

export interface LogEntry {
  /** Metres below the surface. */
  top: number;
  bottom: number;
  rock: string;
  /** For example "Sulfur up to grade 9", or null. */
  ore: string | null;
}

/** The column under (x, z) as a drill log: runs of the same rock and ore tier, in whole metres below the surface. */
export function columnLog(vol: VolumeReader, heights: HeightField, x: number, z: number, names: readonly string[]): LogEntry[] {
  const { ny, cell, yTop } = vol.grid;
  const col = new Uint8Array(ny * 3);
  if (!vol.column(Math.floor(x / cell), Math.floor(z / cell), col)) return [];
  const surface = heights.height(x, z);
  const out: (LogEntry & { m: number; tier: number; grade: number })[] = [];
  for (let j = 0; j < ny; j++) {
    const m = col[j * 3];
    if (m === AIR) continue;
    const tier = oreTier(col[j * 3 + 1]), grade = oreGrade(col[j * 3 + 1]);
    const bottom = Math.round(surface - (yTop - (j + 1) * cell));
    const last = out.at(-1);
    if (last && last.m === m && last.tier === tier) {
      last.bottom = bottom;
      last.grade = Math.max(last.grade, grade);
    } else {
      out.push({ top: last ? last.bottom : 0, bottom, rock: material(m).name, ore: null, m, tier, grade });
    }
  }
  return out
    .filter((e) => e.bottom > e.top)
    .map((e, i, all) => ({
      top: i === 0 ? 0 : all[i - 1].bottom,
      bottom: e.bottom,
      rock: e.rock,
      ore: e.tier ? `${names[e.tier - 1]} up to grade ${e.grade}` : null,
    }));
}

export interface OreCell {
  x: number;
  y: number;
  z: number;
  tier: number;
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
        if (o) out.push({ x, y: yTop - (j + 0.5) * cell, z, tier: oreTier(o), grade: oreGrade(o) });
      }
    }
  if (out.length <= limit) return out;
  return out.sort((a, b) => b.tier * 16 + b.grade - (a.tier * 16 + a.grade)).slice(0, limit);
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
}

/** What is at a point: rock, ore, hazards, drill tier and temperature. Null in the air or where the tile is not loaded. */
export function describeCell(
  g: GeologyMeta, vol: VolumeReader, heights: HeightField, names: readonly string[], x: number, y: number, z: number,
): CellDescription | null {
  const one = new Uint8Array(3);
  if (!vol.cellAt(x, y, z, one) || one[0] === AIR) return null;
  const [m, ore, flags] = one;
  const depth = heights.height(x, z) - y;
  const c = newColumn(g);
  prepareColumn(g, heights, x, z, c);
  const info = evalCell(g, c, y, newCellInfo());
  const hazards: string[] = [];
  if (m === GAS) hazards.push('Gas pocket');
  if (m === WATER) hazards.push('Water');
  if (m === BRINE) hazards.push('Brine');
  if (m === VOID) hazards.push('Open cave');
  if (flags & FLAG_PRESSURE) hazards.push('High pressure');
  if (flags & FLAG_FRACTURED) hazards.push('Fractured rock, may collapse');
  const tier = oreTier(ore);
  return {
    rock: material(m).name,
    ore: tier ? `${names[tier - 1]} · grade ${oreGrade(ore)}` : null,
    hazards,
    hardness: material(m).hardness,
    temperature: Math.round(temperatureAt(g.params, depth, info.intrusionDist)),
    depth,
    landform: landformNameAt(g, x, z),
  };
}
