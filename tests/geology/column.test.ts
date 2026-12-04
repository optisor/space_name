import { describe, expect, it } from 'vitest';
import { PLANET_TYPES, type PlanetTypeId } from '../../src/data/planetTypes';
import { TUNING as T } from '../../src/data/tuning';
import { BRECCIA_LAYER, CAVE, ORE_SOURCE, evalCell, newCellInfo, newColumn, prepareColumn, type CellInfo, type ColumnContext } from '../../src/geology/column';
import {
  AIR, ALTERED, BASALT, BRINE, GAS, ICE, ICY_ROCK, INTRUSION, LIMESTONE, REGOLITH, SALT, SANDSTONE, SHALE, SILTSTONE, VOID, WATER,
  material, oreTier,
} from '../../src/geology/materials';
import { buildGeology, type GeologyMeta } from '../../src/geology/model';
import { generateHeights } from '../../src/planetgen/terrain';

const G = T.geology;
const SEDIMENTS = [SALT, SILTSTONE, SANDSTONE, SHALE, LIMESTONE];

type Visit = (info: CellInfo, g: GeologyMeta, c: ColumnContext, y: number, j: number) => void;

/** Evaluates every cell of every 4th column of a 1 km test planet. `onColumn` runs before each column. */
function survey(typeId: PlanetTypeId, seed: number, visit: Visit, onColumn?: () => void): GeologyMeta {
  const type = PLANET_TYPES[typeId];
  const heights = generateHeights(seed, type, { size: 1024, spacing: 8 });
  const g = buildGeology(seed, type, heights, 160);
  const c = newColumn(g), info = newCellInfo();
  const { cell, nx, nz, ny, yTop } = g.grid;
  for (let ck = 0; ck < nz; ck += 4)
    for (let ci = 0; ci < nx; ci += 4) {
      prepareColumn(g, heights, (ci + 0.5) * cell, (ck + 0.5) * cell, c);
      onColumn?.();
      for (let j = 0; j < ny; j++) {
        const y = yTop - (j + 0.5) * cell;
        visit(evalCell(g, c, y, info), g, c, y, j);
      }
    }
  return g;
}

describe('evalCell', () => {
  it('leaves air above the ground and regolith just under it', () => {
    survey('moon', 1, (info, _g, c, y) => {
      if (y > c.surface) expect(info.material).toBe(AIR);
      else if (c.surface - y < c.regolith) expect(info.host).toBe(REGOLITH);
    });
  });

  it('keeps sedimentary rock and karst to worlds that had water', () => {
    for (const typeId of ['moon', 'asteroid'] as const)
      for (const seed of [1, 2, 3])
        survey(typeId, seed, (info) => {
          expect(SEDIMENTS).not.toContain(info.host);
          expect(info.cave).not.toBe(CAVE.karst);
        });
  });

  it('opens caves only where they form, and floods only below the water table', () => {
    for (const [typeId, seed] of [['storm', 1], ['storm', 2], ['giant', 3], ['moon', 4]] as const)
      survey(typeId, seed, (info, g, _c, y) => {
        if (info.cave === CAVE.none) return;
        if (info.cave === CAVE.karst) expect(info.host).toBe(LIMESTONE);
        if (info.cave === CAVE.lavaTube) expect(info.host).toBe(BASALT);
        if (info.cave === CAVE.faultOpening) expect(info.faultDist).toBeLessThan(1.5);
        if (info.cave === CAVE.iceCave) expect(info.host).toBe(ICY_ROCK);
        expect([VOID, WATER, BRINE, ICE]).toContain(info.material);
        if (info.material !== VOID) expect(y).toBeLessThan(g.waterTable);
      });
  });

  it('forms ore only where real ore forms', () => {
    const allowed: Record<number, number[]> = {
      1: [ORE_SOURCE.horizon, ORE_SOURCE.placer],
      2: [ORE_SOURCE.faultVein, ORE_SOURCE.intrusionVein],
      3: [ORE_SOURCE.skarn, ORE_SOURCE.denseMetal, ORE_SOURCE.impact],
    };
    for (const [typeId, seed] of [['storm', 1], ['giant', 2], ['moon', 3], ['asteroid', 4]] as const)
      survey(typeId, seed, (info) => {
        if (!info.ore) return;
        expect(material(info.material).fluid).toBe(false);
        expect(info.material).not.toBe(VOID);
        expect(allowed[oreTier(info.ore)]).toContain(info.oreSource);
        if (info.oreSource === ORE_SOURCE.faultVein) expect(info.faultDist).toBeLessThan(G.veinHalfWidth);
        if (info.oreSource === ORE_SOURCE.intrusionVein) expect(info.intrusionDist).toBeLessThan(40);
        if (info.oreSource === ORE_SOURCE.skarn) {
          expect(info.host).toBe(ALTERED);
          expect(info.intrusionDist).toBeLessThan(G.skarn);
        }
        if (info.oreSource === ORE_SOURCE.denseMetal) expect(info.host).toBe(INTRUSION);
        if (info.oreSource === ORE_SOURCE.impact) expect(info.layer).toBe(BRECCIA_LAYER);
      });
  });

  it('traps gas only in porous rock directly under a cap rock, away from faults', () => {
    for (const seed of [1, 2, 3, 4, 5, 6])
      survey('storm', seed, (info, g, c) => {
        if (info.material !== GAS) return;
        expect(material(info.host).porous).toBe(true);
        expect(info.layer).toBeGreaterThanOrEqual(1);
        expect(material(g.stack[info.layer - 1].material).cap).toBe(true);
        expect(c.bounds[info.layer - 1] - info.yr).toBeLessThan(G.gasColumn);
        expect(info.faultDist).toBeGreaterThanOrEqual(G.gasFaultClearance);
      });
  });

  it('keeps the layers in deposition order down every column', () => {
    let last = -Infinity;
    survey('giant', 5, (info, g) => {
      if (info.host === REGOLITH || info.layer < -1 || info.material === AIR) return;
      const order = info.layer === -1 ? g.stack.length : info.layer;
      expect(order).toBeGreaterThanOrEqual(last);
      last = order;
    }, () => (last = -Infinity));
  });

  it('produces each kind of feature on the planets that should have it', () => {
    const count = (typeId: PlanetTypeId, seeds: number[], test: (i: CellInfo) => boolean) => {
      let n = 0;
      for (const s of seeds) survey(typeId, s, (info) => { if (test(info)) n++; });
      return n;
    };
    const storms = [1, 2, 3, 4, 5, 6];
    expect(count('storm', storms, (i) => i.material === GAS)).toBeGreaterThan(0);
    expect(count('storm', storms, (i) => i.cave === CAVE.karst)).toBeGreaterThan(0);
    expect(count('storm', storms, (i) => i.oreSource === ORE_SOURCE.faultVein)).toBeGreaterThan(0);
    expect(count('giant', [1, 2, 3], (i) => oreTier(i.ore) === 3)).toBeGreaterThan(0);
    expect(count('moon', [1, 2, 3], (i) => i.oreSource === ORE_SOURCE.impact)).toBeGreaterThan(0);
    expect(count('asteroid', [1, 2], (i) => i.oreSource === ORE_SOURCE.horizon)).toBeGreaterThan(0);
  });

  it('gives the same answer every time', () => {
    const a: number[] = [], b: number[] = [];
    survey('giant', 9, (i) => a.push(i.material, i.ore, i.flags));
    survey('giant', 9, (i) => b.push(i.material, i.ore, i.flags));
    expect(b).toEqual(a);
  });
});
