import { PLANET_TYPES } from '../data/planetTypes';
import type { PlanetData } from '../planetgen/generate';
import { shadeHeights } from '../viewer/mapRender';

/** The map's side on screen, in CSS pixels. */
export const MAP_PX = 420;
/** A dot is hit within this many pixels of its middle. */
export const HIT_PX = 12;

/** Where a zone's dot sits on a map `side` pixels across of a planet `size` metres across (x right, z down). */
export function dotAt(a: { x: number; z: number }, size: number, side: number): { x: number; y: number } {
  return { x: (a.x * side) / size, y: (a.z * side) / size };
}

/** The zone whose dot is nearest (px, py) within HIT_PX, or −1. */
export function zoneAt(areas: readonly { x: number; z: number }[], size: number, side: number, px: number, py: number): number {
  let best = -1, bestD = HIT_PX;
  areas.forEach((a, i) => {
    const d = dotAt(a, size, side), r = Math.hypot(d.x - px, d.y - py);
    if (r <= bestD) {
      bestD = r;
      best = i;
    }
  });
  return best;
}

/** The last planet's terrain picture: the map is drawn from the planet's heights once per planet. */
let terrain: { id: string; canvas: HTMLCanvasElement } | null = null;

/** The planet from above, hill-shaded in its surface colours, about two picture pixels a map pixel. */
export function terrainOf(p: PlanetData): HTMLCanvasElement | null {
  if (terrain?.id === p.meta.id) return terrain.canvas;
  const step = Math.max(1, Math.ceil((p.heights.n - 1) / (MAP_PX * 2)));
  const r = shadeHeights(p.heights, PLANET_TYPES[p.meta.typeId].surface, step);
  const c = document.createElement('canvas');
  c.width = r.width;
  c.height = r.height;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.putImageData(new ImageData(r.data as Uint8ClampedArray<ArrayBuffer>, r.width, r.height), 0, 0);
  terrain = { id: p.meta.id, canvas: c };
  return c;
}
