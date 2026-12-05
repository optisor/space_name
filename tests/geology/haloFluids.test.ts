import { describe, expect, it } from 'vitest';
import { material } from '../../src/geology/materials';
import { registerSystem } from '../../src/geology/systems';
import { isRock, putHalo } from '../../src/geology/systems/helpers';
import { cells, world } from './systemHelpers';

describe('halos and fluids', () => {
  it('clears the deposit and zone of a halo-only cell that fluid fills, as caves do', () => {
    // A test system that claims every rock cell with a halo of the same rock, so fluids form exactly as they would
    // without it. Registered under a kind with no module yet; vitest keeps it inside this file.
    registerSystem({
      kind: 'cryoDikes', name: 'Test halo', signs: '', pathfinders: '', zones: [{ name: 'halo', meaning: '' }],
      plan: () => [],
      cell(d, _g, _c, _y, out) {
        if (isRock(out)) putHalo(out, d, out.material, 1);
      },
    });
    let fluid = 0, halo = 0;
    for (const seed of [3, 4]) {
      const { g, heights } = world('storm', seed);
      g.deposits.push({ kind: 'cryoDikes', id: g.deposits.length, x: 0, z: 0, reach: 0, host: -1, y: 0, size: 0, seed: 1, ores: [], slots: [], data: [] });
      const id = g.deposits.length - 1;
      for (const { info } of cells(g, heights)) {
        if (material(info.material).fluid && info.layer >= 0) {
          fluid++;
          expect(info.deposit).toBe(-1);
          expect(info.zone).toBe(0);
        } else if (info.deposit === id) halo++;
      }
    }
    expect(fluid).toBeGreaterThan(0);
    expect(halo).toBeGreaterThan(0);
  });
});
