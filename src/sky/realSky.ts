import { PLANET_TYPES, type PlanetTypeId } from '../data/planetTypes';
import { TUNING as T } from '../data/tuning';
import { bodyOf, makeBodies, posAt, SUN, type Body, type P3 } from '../space/system';
import type { BodyNow } from './sky';
import { makeSystem, type BodyKind, type SkyBody, type Star, type StarSystem } from './system';

const TAU = Math.PI * 2, SUN_AT = Math.atan2(SUN.z, SUN.x);

/** The star the first system goes round: the same over every world. */
export const FIRST_STAR: Star = { cls: 'G', colour: 0xfff4e0, brightness: 1, radius: 0.0055, offset: 0, dec: 0 };

/** The world a sky is seen from, among its neighbours. `offset`: s its own clock is ahead of the journey's. */
export interface Place { self: Body; others: Body[]; offset: number }

const KIND: Record<PlanetTypeId, BodyKind> = { giant: 'banded', storm: 'banded', moon: 'moon', ice: 'moon', asteroid: 'moon' };
const ALBEDO: Record<PlanetTypeId, number> = { giant: 0.4, storm: 0.45, moon: 0.15, ice: 0.6, asteroid: 0.1 };

function skyBody(b: Body): SkyBody {
  const type = b.type!, c = PLANET_TYPES[type].surface;
  return {
    kind: b.ring ? 'ringed' : KIND[type], radius: 0, albedo: ALBEDO[type], colours: [c[2], c[1], c[3]], rings: b.ring,
    fixed: null, period: 0, phase0: 0, tilt: 0, node0: 0, nodeDays: 1,
  };
}

/**
 * The sky over a world (space flight design, part 1): the first star, and the very worlds one can fly to, where they
 * are. The length of its day, the landing hour, the latitude and the sun's height stay as they were made for it.
 */
export function realSky(id: string, seed: number, type: PlanetTypeId, pad: number, offset: number): StarSystem {
  const made = makeSystem(seed, type, pad), bodies = makeBodies([id]), self = bodyOf(bodies, id);
  if (!self) return made;
  const others = bodies.filter((b) => b !== self && b.type);
  return { ...made, suns: [{ ...FIRST_STAR }], bodies: others.map(skyBody), isMoon: self.locked, belt: type === 'asteroid', place: { self, others, offset } };
}

const me: P3 = { x: 0, y: 0, z: 0 }, it: P3 = { x: 0, y: 0, z: 0 };
/** Where the neighbours stand at `clock` of this world: hour angle behind the sun's and declination go to `seen`. */
export function seeBodies(sys: StarSystem, clock: number, bodies: BodyNow[], seen: (b: BodyNow, behindSun: number, dec: number) => void): void {
  const { self, others, offset } = sys.place!, t = clock - offset;
  posAt(self, t, me);
  for (let i = 0; i < others.length; i++) {
    posAt(others[i], t, it);
    const x = it.x - me.x, y = it.y - me.y, z = it.z - me.z, d = Math.sqrt(x * x + y * y + z * z);
    bodies[i].far = d;
    bodies[i].radius = Math.asin(Math.min(1, others[i].R / d));
    seen(bodies[i], SUN_AT - Math.atan2(z, x), sys.sunDec - T.voyage.sunLift + Math.asin(y / d));
  }
}

const wrap = (a: number) => a - TAU * Math.round(a / TAU);

/** The hour angle its parent hangs at for ever in the sky of a world that always turns the same side to it, or null. */
export function parentAngle(sys: StarSystem): number | null {
  const p = sys.place;
  if (!p?.self.locked || !p.self.parent) return null;
  const t = -p.offset, h = sys.landHour / 24;
  posAt(p.self, t, me);
  posAt(p.self.parent, t, it);
  return wrap(h * TAU - Math.PI + SUN_AT - Math.atan2(it.z - me.z, it.x - me.x));
}

/**
 * s to put a world's clock on so that its parent hangs well up in its sky: 0 where it does already, or there is none.
 * `byDay`: for a first landing, and only if it stays day.
 */
export function shiftForParent(sys: StarSystem, byDay = false): number {
  const at = parentAngle(sys), most = 1;
  if (at === null || Math.abs(at) <= most) return 0;
  // The clock only goes on: from past the west on through the night to the east, or a little from the east.
  const turn = at < 0 ? -most - at : TAU - most - at;
  if (byDay && Math.abs(wrap((sys.landHour / 24) * TAU - Math.PI + turn)) > 1.3) return 0;
  return (turn / TAU) * sys.dayLength;
}
