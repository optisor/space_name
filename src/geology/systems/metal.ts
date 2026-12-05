import { columnNoise3, resetColumnNoise3, valueNoise3 } from '../../world/noise';
import { BRECCIA, IRON_NICKEL, PALLASITE } from '../materials';
import { isRock, putHalo, putOre, seedFrom } from './helpers';
import type { SystemModule } from './types';

/*
 * The metal body (real-geology.md 6.6): an iron-nickel asteroid whose core-mantle boundary is pallasite, with
 * nickel in bands, platinum metals deep down and water ice in the impact breccia. Everything is noise-shaped.
 */

/** Pallasite is the top 30 m of the basement. */
const PALLASITE_THICK = 30;

export const metal: SystemModule = {
  kind: 'metal', name: 'Metal body',
  signs: 'A shattered iron-nickel core: olive pallasite and gem crystals at the old core-mantle boundary, nickel-rich bands, platinum metals at depth and ice in the impact breccia.',
  pathfinders: 'iridium, osmium, germanium, gallium',
  zones: [
    { name: 'pallasite', meaning: 'Iron-nickel with olivine crystals: the old core-mantle boundary. Void crystals hide in its pockets.' },
    { name: 'nickel band', meaning: 'Nickel-rich iron in bands tens of metres thick: follow the band sideways, it dips little.' },
    { name: 'platinum metals', meaning: 'Platinum-group metals in the deep iron, below 250 m: they get richer the deeper you go.' },
    { name: 'breccia ice', meaning: 'Water ice trapped in impact breccia: the impact came from above, the ice lies in its shattered rock.' },
  ],
  plan({ g, rand }) {
    if (g.params.composition !== 'iron') return [];
    return [{
      kind: 'metal', x: 0, z: 0, reach: 0, host: -1, y: 0, size: 0, seed: seedFrom(rand),
      ores: ['water', 'nickel', 'pgm', 'voidcrystal'], data: [],
    }];
  },
  column(_d, g, c, s) {
    // s[0]: the top of the basement, restored height.
    s[0] = g.stack.length ? c.bounds[g.stack.length - 1] : g.datum;
    // The nickel band and platinum noises step through the column's cells: s[1..3] and s[4..6] cache their lattice planes.
    resetColumnNoise3(s, 1);
    resetColumnNoise3(s, 4);
  },
  cell(d, _g, c, y, out, s) {
    if (!isRock(out)) return;
    const m = out.material;
    if (m === IRON_NICKEL) {
      if (out.yr > s[0] - PALLASITE_THICK) {
        putHalo(out, d, PALLASITE, 1);
        const v = valueNoise3(c.x / 6, y / 6, c.z / 6, d.seed);
        if (v > 0.78) putOre(out, d, 3, 4 + 40 * (v - 0.78), 1);
        return;
      }
      const band = Math.abs(columnNoise3(s, 1, c.x / 60, y / 25, c.z / 60, d.seed + 1) - 0.5);
      if (band < 0.06) putOre(out, d, 1, 4 + 100 * (0.06 - band), 2);
      if (out.depth > 250) {
        const v2 = columnNoise3(s, 4, c.x / 14, y / 14, c.z / 14, d.seed + 2);
        if (v2 > 0.85) putOre(out, d, 2, 3 + 8 * Math.min(1, (out.depth - 250) / 250), 3);
      }
    } else if (m === BRECCIA) {
      const v3 = valueNoise3(c.x / 12, y / 12, c.z / 12, d.seed + 3);
      if (v3 > 0.74) putOre(out, d, 0, 3 + 20 * (v3 - 0.74), 4);
    }
  },
};

export const metalSystems: SystemModule[] = [metal];
