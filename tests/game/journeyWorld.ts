import { TUNING as T } from '../../src/data/tuning';
import { Base } from '../../src/game/base';
import { BuilderUnit } from '../../src/game/builderUnit';
import { Cargo } from '../../src/game/cargo';
import { Crew } from '../../src/game/crew';
import { Gear } from '../../src/game/gear';
import { newJourney } from '../../src/game/joinGames';
import type { GroundRecord, JourneyRecord, SiteRecord } from '../../src/game/journey';
import { Mule } from '../../src/game/mule';
import { Oxygen } from '../../src/game/oxygen';
import type { PlayerRecord } from '../../src/game/save';
import type { PlanetData } from '../../src/planetgen/generate';

const meta = (id: string, commodities: string[]) => ({
  meta: {
    id, generatorVersion: 1, size: 4000, geology: { commodities },
    landingAreas: [0, 1, 2].map((i) => ({ id: `la-${i}`, name: `Zone ${i}`, x: 500 + 900 * i, z: 700, y: 20, radius: 8, difficulty: i })),
  },
}) as unknown as PlanetData;
/** Two planets that number their ores differently. */
export const moon = meta('moon-7', ['iron', 'copper']);
export const ice = meta('ice-9', ['copper', 'iron']);

export const journeyOf = (): JourneyRecord => newJourney();
export function siteAt(x: number, z: number, built = true): SiteRecord {
  const base = new Base();
  if (built) base.builder = new BuilderUnit(x, 0, z, 0);
  return { base, mule: new Mule(x + 5, 0, z), bodies: [], marks: built ? [{ x, y: 0, z, yaw: 0 }] : [], at: 0 };
}
export const groundOf = (sites: SiteRecord[]): GroundRecord => ({ v: 1, sites, active: 0, drops: [], groundItems: [], wrecks: [], sky: { offset: 0, pad: 0 } });

/** A game from before journeys, stood at a landing zone. */
export function oldRecord(pad: number): PlayerRecord {
  const gear = new Gear(), a = moon.meta.landingAreas[pad];
  return {
    v: 4, pad, x: a.x, y: 20, z: a.z, yaw: 0, pitch: 0, shoulder: false, aboard: false, jet: T.onFoot.jetSeconds,
    gear, hold: new Cargo(T.gear.holdKg), locker: new Cargo(Infinity), mule: new Mule(a.x + 5, 20, a.z), oxygen: new Oxygen(),
    crew: Crew.start(() => gear.newPack()), chargeSize: T.blockDig.chargeMin,
  };
}
