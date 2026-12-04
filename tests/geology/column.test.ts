import { describe, expect, it } from 'vitest';
import { firstDiff } from '../helpers';
import { PLANET_TYPES, type PlanetTypeId } from '../../src/data/planetTypes';
import { TUNING as T } from '../../src/data/tuning';
import { BRECCIA_LAYER, CAVE, ORE_SOURCE, evalCell, newCellInfo, newColumn, prepareColumn } from '../../src/geology/column';
import {
  AIR, ALTERED, BASALT, BRINE, GAS, ICE, ICY_ROCK, INTRUSION, LIMESTONE, REGOLITH, SALT, SANDSTONE, SHALE, SILTSTONE, VOID, WATER,
  material, oreSlot,
} from '../../src/geology/materials';
import { buildGeology } from '../../src/geology/model';
import { generateHeights } from '../../src/planetgen/terrain';

const G = T.geology;
const SEDIMENTS = [SALT, SILTSTONE, SANDSTONE, SHALE, LIMESTONE];
/** Allowed ore sources by old tier t, whose ore is in palette slot c.legacy[t − 1]. */
const ALLOWED_ORE: Record<number, number[]> = {
  1: [ORE_SOURCE.horizon, ORE_SOURCE.placer],
  2: [ORE_SOURCE.faultVein, ORE_SOURCE.intrusionVein],
  3: [ORE_SOURCE.skarn, ORE_SOURCE.denseMetal, ORE_SOURCE.impact],
};

type Rule = 'air' | 'sediment' | 'cave' | 'ore' | 'oreRegolith' | 'oreHorizon' | 'oreBand' | 'gas' | 'gasIntrusion' | 'order';

interface Report {
  /** First violation of each rule, or null. */
  bad: Record<Rule, string | null>;
  gas: number;
  karst: number;
  faultVein: number;
  tier3: number;
  impact: number;
  horizon: number;
  sum: number[];
}

/**
 * Evaluates every cell of every 4th column of a 1 km test planet, checking every rule with plain code and
 * keeping only the first violation of each. Results are memoised so planets shared between tests are surveyed once.
 */
const reports = new Map<string, Report>();
function survey(typeId: PlanetTypeId, seed: number, fresh = false): Report {
  const key = `${typeId} ${seed}`;
  const known = reports.get(key);
  if (known && !fresh) return known;

  const type = PLANET_TYPES[typeId];
  const heights = generateHeights(seed, type, { size: 1024, spacing: 8 });
  const g = buildGeology(seed, type, heights, 160);
  const c = newColumn(g), info = newCellInfo();
  const { cell, nx, nz, ny, yTop } = g.grid;
  const r: Report = {
    bad: { air: null, sediment: null, cave: null, ore: null, oreRegolith: null, oreHorizon: null, oreBand: null, gas: null, gasIntrusion: null, order: null },
    gas: 0, karst: 0, faultVein: 0, tier3: 0, impact: 0, horizon: 0, sum: [],
  };
  const fail = (rule: Rule, y: number) => {
    r.bad[rule] ??= `${key} ${rule} y=${y} ${JSON.stringify(info)}`;
  };
  const waterWorld = typeId !== 'moon' && typeId !== 'asteroid';

  for (let ck = 0; ck < nz; ck += 4)
    for (let ci = 0; ci < nx; ci += 4) {
      prepareColumn(g, heights, (ci + 0.5) * cell, (ck + 0.5) * cell, c);
      let last = -Infinity;
      for (let j = 0; j < ny; j++) {
        const y = yTop - (j + 0.5) * cell;
        evalCell(g, c, y, info);
        r.sum.push(info.material, info.ore, info.flags);
        const m = info.material;

        // Air above the ground, regolith just under it.
        if (y > c.surface ? m !== AIR : c.surface - y < c.regolith && info.host !== REGOLITH) fail('air', y);
        if (y > c.surface) continue;

        // Sedimentary rock and karst only on worlds that had water.
        if (!waterWorld && (SEDIMENTS.includes(info.host) || info.cave === CAVE.karst)) fail('sediment', y);

        // Caves.
        if (info.cave !== CAVE.none) {
          const ok =
            (info.cave !== CAVE.karst || info.host === LIMESTONE) &&
            (info.cave !== CAVE.lavaTube || info.host === BASALT) &&
            (info.cave !== CAVE.faultOpening || info.faultDist < 1.5) &&
            (info.cave !== CAVE.iceCave || info.host === ICY_ROCK) &&
            (m === VOID || m === WATER || m === BRINE || m === ICE) &&
            (m === VOID || y < g.waterTable);
          if (!ok) fail('cave', y);
        }

        // Ore. The old tier t of an ore byte is the t whose slot c.legacy[t − 1] it carries.
        const tier = info.ore ? c.legacy.indexOf(oreSlot(info.ore)) + 1 : 0;
        if (info.ore) {
          const src = info.oreSource;
          const ok =
            !material(m).fluid && m !== VOID &&
            ALLOWED_ORE[tier]?.includes(src) &&
            (src !== ORE_SOURCE.faultVein || info.faultDist < G.veinHalfWidth) &&
            (src !== ORE_SOURCE.intrusionVein || info.intrusionDist < 40) &&
            (src !== ORE_SOURCE.skarn || (info.host === ALTERED && info.intrusionDist < G.skarn)) &&
            (src !== ORE_SOURCE.denseMetal || info.host === INTRUSION) &&
            (src !== ORE_SOURCE.impact || info.layer === BRECCIA_LAYER);
          if (!ok) fail('ore', y);
          if (info.host === REGOLITH) fail('oreRegolith', y);
        }
        if (info.oreSource === ORE_SOURCE.horizon && info.layer !== g.oreLayer) fail('oreHorizon', y);
        if (info.oreSource === ORE_SOURCE.horizon && info.layer === -1 && !(info.yr > (g.stack.length ? c.bounds[g.stack.length - 1] : g.datum) - G.basementOreBand)) fail('oreBand', y);

        // Gas.
        if (m === GAS) {
          const ok =
            material(info.host).porous && info.layer >= 1 &&
            material(g.stack[info.layer - 1].material).cap &&
            c.bounds[info.layer - 1] - info.yr < G.gasColumn &&
            info.faultDist >= G.gasFaultClearance;
          if (!ok) fail('gas', y);
          if (!(info.intrusionDist > G.gasIntrusionClearance)) fail('gasIntrusion', y);
        }

        // Layers keep their deposition order down the column.
        if (info.host !== REGOLITH && info.layer >= -1) {
          const order = info.layer === -1 ? g.stack.length : info.layer;
          if (order < last) fail('order', y);
          last = order;
        }

        if (m === GAS) r.gas++;
        if (info.cave === CAVE.karst) r.karst++;
        if (info.oreSource === ORE_SOURCE.faultVein) r.faultVein++;
        if (tier === 3) r.tier3++;
        if (info.oreSource === ORE_SOURCE.impact) r.impact++;
        if (info.oreSource === ORE_SOURCE.horizon) r.horizon++;
      }
    }
  if (!fresh) reports.set(key, r);
  return r;
}

/** Every rule must hold on every given planet. */
function expectRules(rules: Rule[], planets: [PlanetTypeId, number][]): void {
  for (const [typeId, seed] of planets) {
    const { bad } = survey(typeId, seed);
    for (const rule of rules) expect(bad[rule]).toBeNull();
  }
}

describe('evalCell', () => {
  it('leaves air above the ground and regolith just under it', () => {
    expectRules(['air'], [['moon', 1]]);
  });

  it('keeps sedimentary rock and karst to worlds that had water', () => {
    expectRules(['sediment'], [1, 2, 3].flatMap((s) => [['moon', s], ['asteroid', s]] as [PlanetTypeId, number][]));
  });

  it('opens caves only where they form, and floods only below the water table', () => {
    expectRules(['cave'], [['storm', 1], ['storm', 2], ['giant', 3], ['moon', 4]]);
  });

  it('forms ore only where real ore forms, never in regolith, and horizon ore only in the ore layer (in the basement, only in a band under the stack)', () => {
    expectRules(['ore', 'oreRegolith', 'oreHorizon', 'oreBand'], [['storm', 1], ['giant', 2], ['moon', 3], ['asteroid', 4]]);
  });

  it('traps gas only in porous rock directly under a cap rock, away from faults and intrusions', () => {
    expectRules(['gas', 'gasIntrusion'], [1, 2, 3, 4, 5, 6].map((s) => ['storm', s] as [PlanetTypeId, number]));
  });

  it('keeps the layers in deposition order down every column', () => {
    expectRules(['order'], [['giant', 5]]);
  });

  it('produces each kind of feature on the planets that should have it', () => {
    const total = (typeId: PlanetTypeId, seeds: number[], pick: (r: Report) => number) =>
      seeds.reduce((n, s) => n + pick(survey(typeId, s)), 0);
    const storms = [1, 2, 3, 4, 5, 6];
    expect(total('storm', storms, (r) => r.gas)).toBeGreaterThan(0);
    expect(total('storm', storms, (r) => r.karst)).toBeGreaterThan(0);
    expect(total('storm', storms, (r) => r.faultVein)).toBeGreaterThan(0);
    expect(total('giant', [1, 2, 3], (r) => r.tier3)).toBeGreaterThan(0);
    expect(total('moon', [1, 2, 3], (r) => r.impact)).toBeGreaterThan(0);
    expect(total('asteroid', [1, 2], (r) => r.horizon)).toBeGreaterThan(0);
    expect(total('moon', [1, 2, 3], (r) => r.horizon)).toBeGreaterThan(0);
  });

  it('gives the same answer every time', () => {
    const a = survey('giant', 9, true).sum;
    const b = survey('giant', 9, true).sum;
    expect(firstDiff(b, a)).toBe(-1);
  });
});
