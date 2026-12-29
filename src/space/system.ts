import { PLANET_TYPES, type PlanetTypeId } from '../data/planetTypes';
import { TUNING as T } from '../data/tuning';

/** Points and speeds in space: km and km/s. x and z lie in the plane of the orbits, y stands on it. */
export interface P3 { x: number; y: number; z: number }

/**
 * A world, or the station (space flight design, "Orbits"). It runs on a circle round its parent for ever; everything
 * with `mu` pulls on whatever flies freely.
 */
export interface Body {
  id: string;
  name: string;
  type: PlanetTypeId | null;
  /** km, its radius; 0 for the station, which is nothing to fall onto. */
  R: number;
  /** km³/s², its pull. */
  mu: number;
  parent: Body | null;
  /** km from the parent, rad at clock 0, rad/s, and the lean of its circle, rad. */
  r: number;
  a0: number;
  w: number;
  lean: number;
  /** Nearer than `cap` km and slower than `capV` km/s against it, she goes into orbit, or docks. */
  cap: number;
  capV: number;
  ring: boolean;
  /** The glow of its air from outside, or 0. */
  air: number;
  /** It always turns the same side to its parent. */
  locked: boolean;
  /** Nothing is left of it but pieces (special contracts design). */
  broken?: boolean;
}

interface Row { id: string; round: string; R: number; r: number; a0: number; lean?: number; cap: number; capV: number; ring?: boolean; locked?: boolean }

const AIR: Partial<Record<PlanetTypeId, number>> = { storm: 0xc79aff, giant: 0xffa870, ice: 0x9fd8ff };
export const STATION_ID = 'station';
export const MAIN_ID = 'giant-1004';

/** The first star's family: distances in km. The calm moon's way round takes exactly its own day (12,539 s): it is locked. */
const ROWS: readonly Row[] = [
  { id: MAIN_ID, round: '', R: 54, r: 0, a0: 0, cap: 88, capV: 0.6, ring: true },
  { id: STATION_ID, round: MAIN_ID, R: 0, r: 165, a0: 0, cap: 14, capV: 0.1 },
  { id: 'ice-1005', round: MAIN_ID, R: 14, r: 265, a0: 2.3, lean: 0.03, cap: 48, capV: 0.24 },
  { id: 'asteroid-1003', round: MAIN_ID, R: 5, r: 345, a0: -1.9, lean: 0.05, cap: 32, capV: 0.15 },
  { id: 'moon-1001', round: MAIN_ID, R: 17, r: 433.2, a0: 0.55, lean: -0.02, cap: 56, capV: 0.26, locked: true },
  { id: 'storm-1002', round: MAIN_ID, R: 30, r: 500, a0: -0.7, lean: 0.02, cap: 80, capV: 0.4 },
  { id: 'giant-7', round: MAIN_ID, R: 40, r: 700, a0: 1.5, lean: -0.015, cap: 72, capV: 0.55 },
  { id: 'storm-8', round: 'giant-7', R: 20, r: 118, a0: 3.6, lean: 0.04, cap: 46, capV: 0.33 },
];

const nameOf = (id: string, twice: boolean): string => {
  const [type, n] = id.split('-'), name = PLANET_TYPES[type as PlanetTypeId]?.name ?? id;
  return twice ? `${name} ${n}` : name;
};

function make(rows: readonly Row[]): Body[] {
  const out: Body[] = [], count = new Map<string, number>();
  for (const r of rows) count.set(r.id.split('-')[0], (count.get(r.id.split('-')[0]) ?? 0) + 1);
  for (const r of rows) {
    const type = r.id === STATION_ID ? null : (r.id.split('-')[0] as PlanetTypeId), parent = out.find((b) => b.id === r.round) ?? null;
    out.push({
      id: r.id, name: type ? nameOf(r.id, count.get(type)! > 1) : 'Station', type, R: r.R, mu: type ? PLANET_TYPES[type].gravity * 1e-3 * r.R * r.R : 0,
      parent, r: r.r, a0: r.a0, w: parent ? Math.sqrt(parent.mu / r.r ** 3) : 0, lean: r.lean ?? 0, cap: r.cap, capV: r.capV,
      ring: !!r.ring, air: (type && AIR[type]) || 0, locked: !!r.locked,
    });
  }
  return out;
}

const SIZE: Record<PlanetTypeId, number> = { moon: 16, ice: 14, asteroid: 5, storm: 26, giant: 40 };
/** The seven worlds the game comes with and the station, and any world made since, further out: its number says where. */
export function makeBodies(extra: readonly string[] = []): Body[] {
  const rows = [...ROWS, ...rocks.values()], known = new Set(rows.map((r) => r.id));
  for (const id of [...extra].sort()) {
    const type = id.split('-')[0] as PlanetTypeId, n = Number(id.split('-')[1]) || 0;
    if (known.has(id) || !(type in SIZE)) continue;
    const R = SIZE[type], slot = (n * 7 + Object.keys(SIZE).indexOf(type)) % 12;
    known.add(id);
    rows.push({ id, round: MAIN_ID, R, r: 900 + slot * 60, a0: (n * 2.4) % (Math.PI * 2), cap: R * 1.4 + 28, capV: 0.15 + R * 0.008 });
  }
  return make(rows);
}

/** Something in space that work is done at (special contracts design): it is met, not docked at, and is gone when the work is. */
export interface Meeting { id: string; name: string; r: number; a0: number }
/** An asteroid that comes for the station is a world like others while the work lasts: its number begins with a 9. */
export const isRock = (id: string): boolean => /^asteroid-9\d{3}$/.test(id);
export const rockId = (seed: number): string => `asteroid-9${String(seed % 1000).padStart(3, '0')}`;
/** Those there are now: a sky made for one has them where they are. */
const rocks = new Map<string, Row>();
export const MEET = 'job-';
export const isMeeting = (b: Pick<Body, 'id'>): boolean => b.id.startsWith(MEET);
/** Puts these meetings, and no others, among the bodies; true when that changed something. */
export function setMeetings(bodies: Body[], list: readonly Meeting[], at: Body | null = null): boolean {
  const had = bodies.filter((b) => isMeeting(b) || isRock(b.id)), main = bodies.find((b) => b.id === MAIN_ID)!;
  if (had.length === list.length && list.every((m) => had.some((b) => b.id === m.id))) return false;
  // One she circles goes when she does.
  for (const b of had) if (b !== at && !list.some((m) => m.id === b.id)) {
    bodies.splice(bodies.indexOf(b), 1);
    rocks.delete(b.id);
  }
  for (const m of list) if (!bodies.some((b) => b.id === m.id)) {
    if (isRock(m.id)) {
      const row: Row = { id: m.id, round: MAIN_ID, R: 5, r: m.r, a0: m.a0, lean: 0.02, cap: 18, capV: 0.15 };
      rocks.set(m.id, row);
      bodies.push({ ...make([ROWS[0], row])[1], name: m.name, parent: main });
      continue;
    }
    bodies.push({ id: m.id, name: m.name, type: null, R: 0, mu: 0, parent: main, r: m.r, a0: m.a0, w: Math.sqrt(main.mu / m.r ** 3), lean: 0.02, cap: 14, capV: 0.1, ring: false, air: 0, locked: false });
  }
  return true;
}

export const bodyOf = (bodies: readonly Body[], id: string | null): Body | null => bodies.find((b) => b.id === id) ?? null;

/** Where a body is at `t` s of the journey's clock. Writes and returns `out`. */
export function posAt<O extends P3>(b: Body, t: number, out: O): O {
  let x = 0, y = 0, z = 0;
  for (let k: Body | null = b; k; k = k.parent) {
    if (!k.r) continue;
    const a = k.a0 + k.w * t, c = Math.cos(a) * k.r, s = Math.sin(a) * k.r;
    x += c;
    y += s * Math.sin(k.lean);
    z += s * Math.cos(k.lean);
  }
  out.x = x;
  out.y = y;
  out.z = z;
  return out;
}

/** How fast it goes, km/s. */
export function velAt<O extends P3>(b: Body, t: number, out: O): O {
  let x = 0, y = 0, z = 0;
  for (let k: Body | null = b; k; k = k.parent) {
    if (!k.r) continue;
    const a = k.a0 + k.w * t, v = k.r * k.w, c = Math.cos(a) * v;
    x -= Math.sin(a) * v;
    y += c * Math.sin(k.lean);
    z += c * Math.cos(k.lean);
  }
  out.x = x;
  out.y = y;
  out.z = z;
  return out;
}

/** km from a body's middle that she circles it at. */
export const orbitR = (b: Body): number => b.R * T.voyage.orbit;

/** Towards the sun, unit length: so far away that it is the same from everywhere, and stays so. */
export const SUN: Readonly<P3> = { x: 0, y: Math.sin(T.voyage.sunLift), z: -Math.cos(T.voyage.sunLift) };
