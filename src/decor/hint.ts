import type { PlanetTypeId } from '../data/planetTypes';
import { RESOURCES } from '../data/resources';
import { TUNING as T } from '../data/tuning';
import { compass } from '../geology/hints';
import { MATERIALS } from '../geology/materials';
import type { Deposit } from '../geology/systems/types';
import { KIND, WORLD_ROCK } from './kinds';

const D = T.decor;
const METALS = ['nickel', 'iron', 'pgm'];
/** What a vent's gas comes from, by the planet's icy deposits, first found wins. */
const VENT_SOURCES: readonly [string, string][] = [
  ['cryoDikes', 'water vapour and ammonia from a cryovolcanic dike below'],
  ['clathrate', 'methane and water vapour from clathrate ice below'],
  ['cleanIce', 'water vapour from buried ice'],
];

export interface HintCtx { typeId: PlanetTypeId; deposits: readonly Deposit[]; palette: readonly string[]; survey: boolean; searched: boolean }

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const name = (id: string) => RESOURCES[id]?.name ?? id;

function meteorite(x: number, z: number, c: HintCtx): string {
  let best: Deposit | null = null, bd: number = D.hintRange;
  for (const d of c.deposits) {
    if (d.reach <= 0 || !d.ores.some((o) => METALS.includes(o))) continue;
    const dist = Math.hypot(d.x - x, d.z - z);
    if (dist <= bd) [best, bd] = [d, dist];
  }
  const head = 'Meteorite: iron-nickel. ';
  if (best) {
    const ore = name(best.ores.find((o) => METALS.includes(o))!);
    return c.survey ? `${head}Metal nearby: ${ore}, about ${Math.round(bd / 10) * 10} m to the ${compass(best.x - x, best.z - z)}` : `${head}Metal nearby: ${ore}`;
  }
  const wide = c.deposits.find((d) => d.reach === 0 && d.ores.some((o) => METALS.includes(o)));
  if (wide) return `${head}${name(wide.ores.find((o) => METALS.includes(o))!)} lies in a layer under this ground`;
  return `${head}No metal ore within ${D.hintRange} m: it fell alone`;
}

/** The visor's line for an aimed piece (surface decor design, 6). `h` is its height. */
export function decorHint(kind: number, h: number, x: number, z: number, c: HintCtx): string {
  switch (kind) {
    case KIND.rock: return `${h > D.knee ? 'Boulder' : 'Rock'}: ${lower(MATERIALS[WORLD_ROCK[c.typeId]].name)}, broken from the ground here`;
    case KIND.meteorite: return meteorite(x, z, c);
    case KIND.iceBoulder: return c.typeId === 'moon' ? 'Water ice from the cold floor of this crater: melt it in a water extractor' : 'Ice boulder: water ice for the water extractor';
    case KIND.iceSpike: return 'Penitentes: ice cut into blades by sunlight. Clean water ice';
    case KIND.geode: {
      const gem = ['voidcrystal', 'frostopal', 'moonglass'].find((g) => c.palette.includes(g));
      return `Crystal geode: quartz grew in a gas bubble in old lava${gem ? `, with ${lower(name(gem))}` : ''}`;
    }
    case KIND.pillar: case KIND.pillarCap: return 'Wind pillar: soft sandstone under a hard limestone cap, cut by the wind';
    case KIND.basalt: return 'Basalt columns: lava cooled and cracked into columns. Lava reaches the surface here';
    case KIND.vent: {
      const src = VENT_SOURCES.find(([k]) => c.deposits.some((d) => d.kind === k));
      const what = src ? src[1] : c.typeId === 'giant' ? 'steam and sulfur gases from hot rock below' : 'water vapour from buried ice';
      return `Gas vent: ${what}. A vent tap collects its water. A broken vent grows back in time`;
    }
    case KIND.wreck: return c.searched ? 'Old probe: searched. Break it for probe alloy' : 'Old probe: crashed long ago. E to search it';
    case KIND.glass: return `Impact glass: melt thrown out by a fresh crater${c.palette.includes('moonglass') ? '. Moon glass inside' : ''}`;
    case KIND.concretion: return `Iron concretion: it grew in groundwater in the sandstone. ${c.palette.includes('stormpearl') ? 'Storm pearl' : 'Iron'} inside`;
    case KIND.sulfur: return "Sulfur crust: the vent's gas left it";
    case KIND.crag: return `Crag: ${lower(MATERIALS[WORLD_ROCK[c.typeId]].name)} harder than the slope round it, left standing as the slope wore back`;
    case KIND.bomb: return 'Lava bomb: a blob of lava the volcano threw, cooled in the air. Basalt';
    default: return 'Salt-stained ice: brine welled up through the chaos here and froze';
  }
}
