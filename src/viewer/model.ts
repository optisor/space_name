import { PLANET_TYPES, type PlanetType } from '../data/planetTypes';
import { resource, type ResourceDef } from '../data/resources';
import type { PlanetData } from '../planetgen/generate';
import type { LandingArea } from '../planetgen/landing';
import type { OreRecord } from '../planetgen/ore';

export type Selection = { kind: 'ore'; index: number } | { kind: 'area'; id: string } | null;

export const TIER_NAMES = ['Common', 'Uncommon', 'Rare'] as const;
export const DIFFICULTY_COLORS = ['#7dff9a', '#ffd166', '#ff9a62', '#ff5c7a'] as const;

export const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

export function typeOf(p: PlanetData): PlanetType {
  return PLANET_TYPES[p.meta.typeId];
}

export function resourceOf(p: PlanetData, o: OreRecord): ResourceDef {
  return resource(typeOf(p).resources[o.resource]);
}

export function nearestArea(p: PlanetData, x: number, z: number): { area: LandingArea; dist: number } | null {
  let best: { area: LandingArea; dist: number } | null = null;
  for (const a of p.meta.landingAreas) {
    const dist = Math.hypot(a.x - x, a.z - z);
    if (!best || dist < best.dist) best = { area: a, dist };
  }
  return best;
}

export function depthOf(p: PlanetData, o: OreRecord): number {
  return p.heights.height(o.x, o.z) - o.y;
}

export function selectionPoint(p: PlanetData, sel: Selection): { x: number; z: number } | null {
  if (!sel) return null;
  if (sel.kind === 'ore') {
    const o = p.ore[sel.index];
    return o ? { x: o.x, z: o.z } : null;
  }
  const a = p.meta.landingAreas.find((l) => l.id === sel.id);
  return a ? { x: a.x, z: a.z } : null;
}

/**
 * The ore lump closest to a line of sight: within maxDist metres and maxAngle radians of the direction.
 * `dir` must be a unit vector. Returns the lump index, or -1.
 */
export function aimedLump(
  ore: readonly OreRecord[],
  eye: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  maxDist: number,
  maxAngle: number,
): number {
  const minCos = Math.cos(maxAngle);
  let best = -1, bestCos = minCos;
  ore.forEach((o, i) => {
    const dx = o.x - eye.x, dy = o.y - eye.y, dz = o.z - eye.z;
    if (Math.abs(dx) > maxDist || Math.abs(dz) > maxDist) return;
    const d = Math.hypot(dx, dy, dz);
    if (d > maxDist || d < 1e-6) return;
    const cos = (dx * dir.x + dy * dir.y + dz * dir.z) / d;
    if (cos > bestCos) {
      bestCos = cos;
      best = i;
    }
  });
  return best;
}
