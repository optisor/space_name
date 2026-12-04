import { expect } from 'vitest';
import { mulberry32 } from '../../src/core/random';
import { PLANET_TYPES, type PlanetTypeId } from '../../src/data/planetTypes';
import { buildGeology } from '../../src/geology/model';
import type { GeologyParams } from '../../src/geology/params';
import { findAnchors } from '../../src/landforms/anchors';
import type { Landform, LandformModule, PlaceContext } from '../../src/landforms/types';
import { generateHeights } from '../../src/planetgen/terrain';

/** Half the real planet's width, with 8 m samples: big enough for every landform, quick to build. */
export const GRID = { size: 2048, spacing: 8 };

export interface CtxOptions {
  relief?: number;
  weight?: number;
  placed?: Landform[];
  /** Overrides applied to the geology's parameters after it is built. */
  params?: Partial<GeologyParams>;
}

/** A place context on a real planet of this type and seed. */
export function ctxFor(typeId: PlanetTypeId, seed: number, o: CtxOptions = {}): PlaceContext {
  const type = PLANET_TYPES[typeId];
  const base = generateHeights(seed, type, GRID);
  const geology = buildGeology(seed, type, base, 40);
  if (o.params) geology.params = { ...geology.params, ...o.params };
  return {
    seed, type, geology, base, anchors: findAnchors(geology, base),
    relief: o.relief ?? 300, weight: o.weight ?? 1, rand: mulberry32(seed), placed: o.placed ?? [],
  };
}

/** The surface at (x, z) after applying `list` of module `m` to the base, the way applyLandforms does. */
export function heightAfter(m: LandformModule, list: readonly Landform[], ctx: PlaceContext, x: number, z: number): number {
  let h = ctx.base.height(x, z);
  for (const l of list) if (Math.abs(x - l.x) <= l.radius && Math.abs(z - l.z) <= l.radius) h = m.height(l, x, z, h);
  return h;
}

/**
 * Rules every module keeps. `make` builds a fresh context each call.
 * `bounded: false` skips the corner check, for landforms that span the planet (fault cliffs).
 */
export function checkContract(m: LandformModule, make: () => PlaceContext, opts: { bounded?: boolean } = {}): Landform[] {
  const a = m.place(make());
  expect(m.place(make())).toEqual(a);
  for (const l of a) {
    expect(l.id).toBe(m.id);
    for (const v of [l.x, l.z, l.radius, l.size, l.angle, ...l.data]) expect(Number.isFinite(v)).toBe(true);
    expect(l.radius).toBeGreaterThan(0);
    if (opts.bounded === false) continue;
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = l.x + sx * l.radius * 0.99, z = l.z + sz * l.radius * 0.99;
      expect(m.height(l, x, z, 10)).toBeCloseTo(10, 6);
    }
  }
  return a;
}
