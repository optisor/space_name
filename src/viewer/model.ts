import { PLANET_TYPES, type PlanetType } from '../data/planetTypes';
import { systemModule } from '../geology/systems';
import { resource, type ResourceDef } from '../data/resources';
import type { PlanetData } from '../planetgen/generate';
import type { LandingArea } from '../planetgen/landing';

export type Selection = { kind: 'area'; id: string } | { kind: 'point'; x: number; z: number } | null;

/** Value classes, indexed by ResourceDef.tier. */
export const TIER_NAMES = ['Common', 'Uncommon', 'Rare'] as const;
export const DIFFICULTY_COLORS = ['#7dff9a', '#ffd166', '#ff9a62', '#ff5c7a'] as const;

export const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

export function typeOf(p: PlanetData): PlanetType {
  return PLANET_TYPES[p.meta.typeId];
}

/** The planet's commodities, by ore byte slot − 1. */
export function commoditiesOf(p: PlanetData): ResourceDef[] {
  return p.meta.geology.commodities.map((id) => resource(id));
}

/** Tonnes per value class [common, uncommon, rare] from tonnes per slot. */
export function tierTonnes(palette: readonly ResourceDef[], tonnes: readonly number[]): [number, number, number] {
  const out: [number, number, number] = [0, 0, 0];
  palette.forEach((d, i) => (out[d.tier] += tonnes[i] ?? 0));
  return out;
}

export function nearestArea(p: PlanetData, x: number, z: number): { area: LandingArea; dist: number } | null {
  let best: { area: LandingArea; dist: number } | null = null;
  for (const a of p.meta.landingAreas) {
    const dist = Math.hypot(a.x - x, a.z - z);
    if (!best || dist < best.dist) best = { area: a, dist };
  }
  return best;
}

export function selectionPoint(p: PlanetData, sel: Selection): { x: number; z: number } | null {
  if (!sel) return null;
  if (sel.kind === 'point') return { x: sel.x, z: sel.z };
  const a = p.meta.landingAreas.find((l) => l.id === sel.id);
  return a ? { x: a.x, z: a.z } : null;
}

/**
 * The point closest to a line of sight: within maxDist metres and maxAngle radians of the direction.
 * `dir` must be a unit vector. Returns the point's index, or -1.
 */
export function aimedPoint(
  points: readonly { x: number; y: number; z: number }[],
  eye: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  maxDist: number,
  maxAngle: number,
): number {
  let best = -1, bestCos = Math.cos(maxAngle);
  points.forEach((o, i) => {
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

/**
 * The commodities the planet really holds: those with tonnes above 0. The palette is planned before the cells are
 * filled, so it can list a commodity that no cell ended up with; every list of tonnes hides those.
 */
export function foundCommodities(p: PlanetData): { d: ResourceDef; i: number; tonnes: number }[] {
  return commoditiesOf(p)
    .map((d, i) => ({ d, i, tonnes: p.meta.stats.oreTonnes[i] ?? 0 }))
    .filter((c) => c.tonnes > 0);
}

/** Names of the deposit systems that list a commodity, in age order, each once. */
export function systemsHolding(p: PlanetData, id: string): string[] {
  const names = new Set<string>();
  for (const d of p.meta.geology.deposits) if ((d.ores as string[]).includes(id)) names.add(systemModule(d.kind).name);
  return [...names];
}

/**
 * The planet's deposit systems found in the volume: each kind's name, count and the commodities it lists that have
 * tonnes, in age order. A kind none of whose commodities was found is left out: it was planned but wrote nothing.
 */
export function depositSystems(p: PlanetData): { kind: string; name: string; count: number; ores: string[] }[] {
  const found = new Set<string>(foundCommodities(p).map((f) => f.d.id));
  const out = new Map<string, { kind: string; name: string; count: number; ores: string[] }>();
  for (const d of p.meta.geology.deposits) {
    const e = out.get(d.kind) ?? { kind: d.kind, name: systemModule(d.kind).name, count: 0, ores: [] };
    e.count++;
    for (const o of d.ores) if (found.has(o) && !e.ores.includes(o)) e.ores.push(o);
    out.set(d.kind, e);
  }
  return [...out.values()].filter((e) => e.ores.length > 0);
}
