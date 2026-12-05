import type { CellInfo } from './column';
import { COVER } from './codes';
import {
  ALTERED, BASALT, BIF, CRYO_ICE, DOLERITE, GABBRO, GOSSAN, GRANITE, GRAVEL, ICE_CRUST, IMPACT_MELT, INTRUSION, KIMBERLITE,
  LATERITE, LEUCOGRANITE, LIMESTONE, PALLASITE, PERIDOTITE, PHYLLIC, POTASH, POTASSIC, PROPYLITIC, SALT, SANDSTONE,
  SKARN, STAINED_ICE, VEIN_QUARTZ,
} from './materials';
import type { GeologyMeta } from './model';
import { systemModule, type Deposit } from './systems';

/** What each host or halo rock tells a prospector (real-geology.md, sections 3 and 10.1). */
export const HOST_HINTS: Partial<Record<number, string>> = {
  [GRANITE]: 'Plain granite or gneiss: mostly barren. Ore needs a system: an intrusion, a fault with fluids, or a special layer. Iron does not come from granite: look for banded iron formation, skarn where gabbro meets limestone, magnetite layers high in gabbro, or the ferricrete top of laterite.',
  [LEUCOGRANITE]: 'Pale S-type granite: points to tin and tungsten in its top and roof veins, lithium in pegmatites around it, and uranium where faults cut it.',
  [INTRUSION]: 'Granodiorite porphyry: copper, molybdenum and gold in shells around its top. Follow green, then bleached, then pink rock towards the centre.',
  [GABBRO]: 'Gabbro: nickel-copper sulfide at its base, platinum metals below it, magnetite (iron) layers in its upper part, and iron skarn where it touches limestone.',
  [PERIDOTITE]: 'Peridotite: nickel-copper sulfide at its base with platinum metals below, and thin chromite seams inside it.',
  [DOLERITE]: 'Dolerite: it fills a fracture. Mostly barren, but it marks a fracture system that fluids may have used.',
  [LIMESTONE]: 'Limestone: skarn where an intrusion touches it. Iron by gabbro, copper by a porphyry, tungsten by pale granite.',
  [ALTERED]: 'Altered rock or marble: baked or bleached by hot fluids, so an intrusion or a vein system is near.',
  [BIF]: 'Banded iron formation: iron through the whole layer, richest near faults and fold hinges within 200 m of the surface.',
  [SALT]: 'Salt: an evaporite layer. Potash lies in its top quarter, and on dry worlds perchlorate crusts in its top 20 m.',
  [POTASH]: 'Potash salt: the top of an evaporite layer, where potassium salts crystallised last.',
  [SANDSTONE]: 'Sandstone: porous, so a groundwater redox front can carry uranium along it. Follow the red-to-grey colour change.',
  [BASALT]: 'Basalt: dark volcanic rock, mostly barren. On the Moon, ilmenite soil lies over it.',
  [KIMBERLITE]: 'Kimberlite: the rock of a diamond pipe. Diamonds are scattered through blue ground; the pipe goes straight down.',
  [IMPACT_MELT]: 'Impact melt rock: nickel pools at the base of the sheet, glass at its top, platinum veins in the floor below.',
  [PALLASITE]: 'Pallasite: iron-nickel with olivine crystals, the old core-mantle boundary of a shattered metal body.',
  [ICE_CRUST]: 'Ice crust: clean water ice for melting, richest in patches a hundred metres across.',
  [CRYO_ICE]: 'Ammonia ice: frozen in a cryovolcanic dike. Fuel and fertiliser, with the dike close by.',
  [POTASSIC]: 'Potassic (pink) rock: the copper ore shell of a porphyry, or its edge.',
  [PHYLLIC]: 'Bleached pyrite rock: the middle halo of a porphyry or a tin granite. The ore is towards the inner edge of this zone.',
  [PROPYLITIC]: 'Green altered rock: the outer halo of a porphyry. The stock and its ore lie towards the centre of the ring.',
  [GOSSAN]: 'An iron oxide cap left where water washed sulfides away: a sulfide body lies below.',
  [SKARN]: 'Skarn: limestone baked and replaced at an intrusion contact. The pluton is on the other side; garnet skarn is the richest.',
  [LATERITE]: 'Laterite: a red tropical crust. Iron ferricrete in patches at its top, aluminium ore in its middle, nickel at its base over peridotite, thin on slopes.',
  [STAINED_ICE]: 'Salt-stained ice: brine seeped out of a fault here. The salt vein lies on the fault, a few metres in.',
  [VEIN_QUARTZ]: 'Vein quartz: a vein along a fault. It may carry gold; follow it along the fault and down its dip.',
  [GRAVEL]: 'River gravel: the fill of an old river channel. Heavy grains are richest at its bottom, on the bedrock.',
};

const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] as const;

/** Eight-point name of the bearing of (dx, dz): +x is east, −z is north, as the map draws them. */
export function compass(dx: number, dz: number): string {
  return POINTS[Math.round(bearing(dx, dz) / 45) % 8];
}

/** Compass bearing in degrees, 0 north, 90 east, in [0, 360). */
function bearing(dx: number, dz: number): number {
  return ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
}

/** The deposit module's ore core as a point, or null where there is none. */
function corePoint(g: GeologyMeta, d: Deposit, x: number, y: number, z: number): [number, number, number] | null {
  return systemModule(d.kind).core?.(d, g, x, y, z) ?? null;
}

/** Bearing in degrees (0 north, 90 east) from (x, z) to the deposit's core, or null where it has none. */
export function coreBearing(g: GeologyMeta, d: Deposit, x: number, y: number, z: number): number | null {
  const c = corePoint(g, d, x, y, z);
  return c ? bearing(c[0] - x, c[2] - z) : null;
}

function directionTo(g: GeologyMeta, d: Deposit, x: number, y: number, z: number): string | null {
  const c = corePoint(g, d, x, y, z);
  if (!c) return null;
  const dx = c[0] - x, dz = c[2] - z, dist = Math.hypot(dx, dz);
  // Relative to the probe, not to a surface: the ground over the core can stand far above or below the ground here.
  const level = c[1] - y;
  const vertical = level < -20 ? `, about ${Math.round(-level / 10) * 10} m deeper than here`
    : level > 20 ? `, about ${Math.round(level / 10) * 10} m shallower than here` : '';
  if (dist < 30) return `Core: directly here${vertical}`;
  const b = Math.round(bearing(dx, dz));
  return `Core: about ${Math.round(dist / 10) * 10} m to the ${compass(dx, dz)}, bearing ${b}°${vertical}`;
}

/** Systems whose halo is the bleached wall rock of a vein. */
const VEIN_SYSTEMS = new Set(['orogenic', 'epithermal']);

/**
 * The host line where it depends on the planet: potash only where an evaporite deposit was placed (the palette
 * cap can drop it), clean ice only in a layer a clean-ice deposit holds, and bleached rock in a vein deposit
 * named as the vein's wall rock.
 */
function hostLine(g: GeologyMeta, info: CellInfo, own: Deposit | undefined): string | null {
  const m = info.material;
  if (m === SALT && !g.deposits.some((d) => d.kind === 'evaporite')) return 'Salt: an evaporite layer, with no ore on this planet.';
  if (m === ICE_CRUST && !g.deposits.some((d) => d.kind === 'cleanIce' && d.host === info.layer)) return 'Ice crust: frozen ocean water, here too dusty and salty to be worth melting.';
  if (m === PHYLLIC && own && VEIN_SYSTEMS.has(own.kind)) return 'Bleached pyrite rock: the bleached wall rock of a vein. The vein is on the fault, within about 100 m.';
  return HOST_HINTS[m] ?? null;
}

/** Systems whose halo or indicators reach far enough to be worth a direction from outside their deposit. */
const FAR_SYSTEMS = new Set(['porphyry', 'kimberlite']);
const INDICATOR_RANGE = 2500;

export interface CellStory {
  system: string | null;
  zone: string | null;
  meaning: string | null;
  direction: string | null;
  pathfinders: string | null;
  host: string | null;
  indicator: string | null;
}

/** What a cell tells a prospector: its system and zone, what they mean, where the core is, the host rock and indicators. */
export function cellStory(g: GeologyMeta, info: CellInfo, x: number, y: number, z: number): CellStory {
  const story: CellStory = {
    system: null, zone: null, meaning: null, direction: null, pathfinders: null, host: null, indicator: null,
  };
  const own = info.deposit >= 0 ? g.deposits[info.deposit] : undefined;
  story.host = hostLine(g, info, own);
  if (own) {
    const m = systemModule(own.kind);
    const zone = m.zones[info.zone - 1];
    story.system = m.name;
    story.zone = zone?.name ?? null;
    story.meaning = zone?.meaning ?? null;
    story.pathfinders = `Pathfinders: ${m.pathfinders}`;
    story.direction = directionTo(g, own, x, y, z);
    // Inside a system the host is not barren, so the plain-granite warning would contradict the system line.
    if (info.material === GRANITE) story.host = 'Granite, here part of the system above.';
  } else {
    let best: Deposit | null = null, bestDist = Infinity;
    for (const d of g.deposits) {
      if (!FAR_SYSTEMS.has(d.kind) || d.reach <= 0) continue;
      const dist = Math.hypot(x - d.x, z - d.z);
      if (dist < d.reach && dist < bestDist) [best, bestDist] = [d, dist];
    }
    if (best) {
      const dir = directionTo(g, best, x, y, z);
      if (dir) story.direction = `Inside the reach of a ${systemModule(best.kind).name.toLowerCase()}; ${dir.charAt(0).toLowerCase()}${dir.slice(1)}`;
    }
  }
  if (info.cover === COVER.regolith && g.deposits.some((d) => d.kind === 'kimberlite' && Math.hypot(x - d.x, z - d.z) < INDICATOR_RANGE)) {
    story.indicator = 'Pyrope garnet and chrome diopside grains in the soil: a kimberlite pipe within a few kilometres.';
  }
  return story;
}
