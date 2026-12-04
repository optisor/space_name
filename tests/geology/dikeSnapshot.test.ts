import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { intrusionAt, intrusionMaterial, makeIntrusions, newIntrusionColumn, newIntrusionHit, prepareIntrusions, type Dike } from '../../src/geology/intrusions';
import { geologyParams } from '../../src/geology/params';
import { makeFaults } from '../../src/geology/structure';

/** Counts of intrusion rock and of near misses over a grid around every dike of a giant, fixed before the dike speed-up. */
describe('dikes near cells', () => {
  it('give the same rock and distances as the reference', () => {
    const p = { ...geologyParams(1004, PLANET_TYPES.giant), volcanism: 1, tectonics: 0.9 };
    const faults = makeFaults(p, 1004, 4000, 0);
    const list = makeIntrusions(p, 1004, 4000, 8, 0, 50, -600, faults);
    const dikes = list.filter((i): i is Dike => i.kind === 'dike');
    const col = newIntrusionColumn(list.length), hit = newIntrusionHit(), bounds = new Float64Array([-50]);
    const counts: Record<string, number> = {};
    let near = 0, distSum = 0;
    for (const d of dikes) {
      const c = Math.cos(d.strike), s = Math.sin(d.strike);
      for (let a = -d.half - 80; a <= d.half + 80; a += 17) {
        for (let b = -45; b <= 45; b += 7) {
          const x = d.x + a * c - b * s, z = d.z + a * s + b * c;
          prepareIntrusions(list, x, z, col);
          for (let y = -500; y <= 40; y += 53) {
            intrusionAt(list, col, x, y, z, y, bounds, hit);
            if (hit.inside >= 0) {
              const k = `${hit.inside}:${intrusionMaterial(list[hit.inside], y)}`;
              counts[k] = (counts[k] ?? 0) + 1;
            } else if (hit.dist < 60) {
              near++;
              distSum += hit.dist;
            }
          }
        }
      }
    }
    expect({ counts, near, distSum: Math.round(distSum) }).toEqual(REFERENCE);
  });
});
const REFERENCE = {
  counts: { '3:41': 225, '9:41': 346, '17:41': 153, '8:41': 351, '4:41': 227, '5:41': 236, '6:41': 112, '7:41': 443, '10:41': 207, '11:41': 172, '12:41': 99, '13:41': 163, '14:41': 231, '15:41': 287, '16:41': 157 },
  near: 58698,
  distSum: 1482131,
};
