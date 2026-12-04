import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { BUILT_LAYER, ORE_SOURCE, evalCell, newCellInfo, newColumn, prepareColumn } from '../../src/geology/column';
import { ALTERED, BASALT, INTRUSION, LIMESTONE, SAND, VOID } from '../../src/geology/materials';
import { buildGeology } from '../../src/geology/model';
import { landformModule } from '../../src/landforms';
import { landform } from '../../src/landforms/shape';
import type { Landform } from '../../src/landforms/types';
import { generateHeights } from '../../src/planetgen/terrain';

/** A real moon with these landforms laid on it by hand, the way applyLandforms lays them, at scale 1. */
function world(list: Landform[]) {
  const heights = generateHeights(5, PLANET_TYPES.moon, { size: 1024, spacing: 4 });
  const g = buildGeology(5, PLANET_TYPES.moon, heights, 40);
  g.landforms = list;
  g.landformScale = 1;
  for (let k = 0; k < heights.n; k++)
    for (let i = 0; i < heights.n; i++) {
      const x = i * heights.spacing, z = k * heights.spacing;
      let h = heights.get(i, k);
      for (const l of list) if (Math.abs(x - l.x) <= l.radius && Math.abs(z - l.z) <= l.radius) h = landformModule(l.id).height(l, x, z, h);
      heights.setHeight(i, k, h);
    }
  return { g, heights, c: newColumn(g), info: newCellInfo() };
}

/** The grid node near (x0, z0) where `l` adds the most height, searched over a square of side 2 × reach. */
function peakOf(l: Landform, x0: number, z0: number, reach: number): { x: number; z: number; h: number } {
  const m = landformModule(l.id);
  let best = { x: x0, z: z0, h: -Infinity };
  for (let x = x0 - reach; x <= x0 + reach; x += 4)
    for (let z = z0 - reach; z <= z0 + reach; z += 4) {
      const h = m.height(l, x, z, 0);
      if (h > best.h) best = { x, z, h };
    }
  return best;
}

describe('built landform bands', () => {
  // A cone with a spire field on its flank, well away from the throat.
  const cone = landform('volcano', 512, 512, 300, 150, 11, 0, [-200, 37, 22]);
  const field = landform('spires', 650, 512, 40, 30, 12345, 0, [LIMESTONE, 10]);

  it('give a spire on a volcano only its own needle; the cone under it stays volcanic', () => {
    const { g, heights, c, info } = world([cone, field]);
    const p = peakOf(field, 650, 512, 36);
    expect(p.h).toBeGreaterThan(4);
    prepareColumn(g, heights, p.x, p.z, c);
    expect(c.bandCount).toBe(2);
    expect(c.bands[0].landform).toBe(field);
    expect(c.bands[1].landform).toBe(cone);
    expect(c.bands[0].top - c.bands[0].bottom).toBeCloseTo(p.h, 6);

    evalCell(g, c, c.surface - p.h / 2, info);
    expect(info.material).toBe(LIMESTONE);
    expect(info.oreSource).toBe(ORE_SOURCE.spire);

    let spireOre = 0, basalt = 0;
    for (let y = c.bands[0].bottom - 0.5; y > c.bands[1].bottom; y -= 4) {
      evalCell(g, c, y, info);
      if (info.oreSource === ORE_SOURCE.spire) spireOre++;
      if (info.material === BASALT && info.layer === BUILT_LAYER) basalt++;
    }
    expect(spireOre).toBe(0);
    expect(basalt).toBeGreaterThan(5);
  });

  it('keep a dune its sand when it lies in a crater, below the base surface', () => {
    const pit = landform('crater', 512, 512, 240, 60, 3, 0, [150, 0]);
    const dune = landform('dunes', 512, 512, 100, 8, 777, 0.4, [70]);
    const { g, heights, c, info } = world([pit, dune]);
    const p = peakOf(dune, 512, 512, 50);
    expect(p.h).toBeGreaterThan(2);
    prepareColumn(g, heights, p.x, p.z, c);
    expect(c.surface).toBeLessThan(c.base - 20);
    expect(c.bandCount).toBe(1);
    evalCell(g, c, c.surface - p.h / 2, info);
    expect(info.material).toBe(SAND);
    expect(info.layer).toBe(BUILT_LAYER);
    evalCell(g, c, c.surface - p.h - 4, info);
    expect(info.layer).not.toBe(BUILT_LAYER);
  });

  it('wear away under later cuts', () => {
    const pit = landform('crater', 650, 512, 60, 20, 3, 0, [37, 0]);
    const { g, heights, c } = world([cone, pit]);
    prepareColumn(g, heights, 650, 512, c);
    const coneHeight = landformModule('volcano').height(cone, 650, 512, 0);
    expect(c.bandCount).toBe(1);
    expect(c.bands[0].top - c.bands[0].bottom).toBeCloseTo(coneHeight - 20, 6);
  });

  it('still let the volcano throat and the vent shaft override the fill', () => {
    const vent = landform('vents', 300, 300, 30, 6, 9, 0, [20]);
    const { g, heights, c, info } = world([cone, vent]);
    prepareColumn(g, heights, 513, 512, c);
    evalCell(g, c, c.surface - 2, info);
    expect(info.material).toBe(INTRUSION);
    evalCell(g, c, c.surface - 60, info);
    expect(info.material).toBe(INTRUSION);

    prepareColumn(g, heights, 301, 300, c);
    let open = 0;
    for (let y = c.surface - 0.5; y > c.base - 20; y -= 4) {
      evalCell(g, c, y, info);
      expect(info.material).toBe(VOID);
      open++;
    }
    expect(open).toBeGreaterThan(3);
    // Beside the shaft the mound is altered rock.
    prepareColumn(g, heights, 310, 300, c);
    evalCell(g, c, c.surface - 1, info);
    expect(info.material).toBe(ALTERED);
  });
});
