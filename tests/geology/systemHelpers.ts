import { PLANET_TYPES, type PlanetType, type PlanetTypeId } from '../../src/data/planetTypes';
import type { CommodityId } from '../../src/data/resources';
import { evalCell, newCellInfo, newColumn, prepareColumn, type CellInfo } from '../../src/geology/column';
import { buildGeology, type GeologyMeta } from '../../src/geology/model';
import type { HeightField } from '../../src/planetgen/heightField';
import { generateHeights } from '../../src/planetgen/terrain';

/** A test planet's base terrain and geology (no landforms). */
export function world(id: PlanetTypeId, seed: number, type: PlanetType = PLANET_TYPES[id], size = 1024, spacing = 8, depth = 160) {
  const heights = generateHeights(seed, type, { size, spacing });
  return { g: buildGeology(seed, type, heights, depth), heights };
}

export const withGeo = (id: PlanetTypeId, geo: Partial<PlanetType['geology']>): PlanetType =>
  ({ ...PLANET_TYPES[id], geology: { ...PLANET_TYPES[id].geology, ...geo } });

/** Palette slot of a commodity, 0 where the planet does not have it. */
export const slot = (g: GeologyMeta, id: CommodityId) => g.commodities.indexOf(id) + 1;

/**
 * Every cell of every `step`th column, with its column context. `keep(x, z)` limits the columns visited.
 * The same objects are reused: copy what must outlive one step.
 */
export function* cells(g: GeologyMeta, heights: HeightField, step = 8, keep: (x: number, z: number) => boolean = () => true) {
  const c = newColumn(g), info = newCellInfo();
  for (let ck = 0; ck < g.grid.nz; ck += step)
    for (let ci = 0; ci < g.grid.nx; ci += step) {
      const x = (ci + 0.5) * g.grid.cell, z = (ck + 0.5) * g.grid.cell;
      if (!keep(x, z)) continue;
      prepareColumn(g, heights, x, z, c);
      for (let j = 0; j < g.grid.ny; j++) {
        const y = g.grid.yTop - (j + 0.5) * g.grid.cell;
        evalCell(g, c, y, info);
        yield { c, info: info as CellInfo, x, y, z };
      }
    }
}
