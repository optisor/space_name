import { TUNING as T } from './tuning';

/** What a ship is made of, for its model, what is solid of it and what hits things in flight; m, its middle on the ground at 0. */
export interface ShipShape {
  /** Round sections on the axis: bottom, top, and the radius of the eight-sided model at each. */
  body: readonly (readonly [number, number, number, number])[];
  /** Round sections beside it: middle x and z, bottom, top, radius. */
  pods: readonly (readonly [number, number, number, number, number])[];
  /** A leg's top: out from the axis, up, and how thick it is. */
  leg: readonly [number, number, number];
  /** Where a leg's brace leaves the body: out and up. */
  brace: readonly [number, number];
  /** Where the loading port's pipe comes in, along +x: out and up. */
  pipe: readonly [number, number];
  /** The underside of the engine, and how big its flame is against the basic lander's. */
  flame: readonly [number, number];
}

/** m from the axis to the hull's side at a height, along x or z; undefined above and below it. */
export function hullRadiusAt(shape: ShipShape, y: number): number | undefined {
  for (const [y0, y1, r0, r1] of shape.body) if (y >= y0 && y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  return undefined;
}

/** What a ship is (flight design, "Ships"): a new one is a row in SHIPS, flown by the same code. */
export interface ShipSpec {
  name: string;
  /** What it is for, in a few words. */
  about: string;
  /** cr, new. */
  price: number;
  /** cr a trip rented, and cr a trip with the trips it takes leased to own (leasing design). */
  rent: number;
  lease: readonly [number, number];
  /** What its parts cost against the basic lander's. */
  partPrice: number;
  /** People it takes down. */
  seats: number;
  /** kg, with nothing in the hold. */
  mass: number;
  holdKg: number;
  /** m/s² an empty one's engine gives: `perG` times the world's gravity, at least `min`. */
  engine: { min: number; perG: number };
  /** How many trips the tank is good for, against the basic lander's. */
  tank: number;
  /** How hard a touchdown its legs take, against the table of the flight design. */
  legs: number;
  /** It rights itself when no key tilts it. */
  steady: boolean;
  /** rad/s it tilts and turns at while a key is held, and s to get there. */
  tiltRate: number;
  turnRate: number;
  turnEase: number;
  /** m from its middle to each foot, on the diagonals, and up to its top. */
  footOut: number;
  height: number;
  shape: ShipShape;
}

const D = Math.SQRT1_2;
const pods = (r: number, [y0, y1, w]: [number, number, number]) => ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([x, z]) => [x * r * D, z * r * D, y0, y1, w] as const);

/**
 * Prices (balance, 2026-12-26; tests/game/leaseBalance.test.ts), from a trip that brings 1,067 cr and leaves 377 cr after
 * fuel, tanks and the start’s fee. The basic lander is about 5 such trips; the others keep their ratios to it (5/3,
 * 8/3, 4). Every craft rents at the hauler’s share
 * of its price, to the ten: 7.5 to 7.6%. The hauler’s 610 cr lies between what 180 t and 360 t a trip bring over
 * the basic’s 120 t (505 and 1,910 cr), and each rent is under that craft’s lease fee a trip. A lease to own is 1.3 × the price, over 10 trips.
 */
export const SHIPS = {
  basic: {
    name: 'Basic lander', about: 'Does a bit of everything', price: 2000, rent: 150, lease: [260, 10], partPrice: 1, seats: 1,
    mass: 56_000, holdKg: T.gear.holdKg, engine: { min: 5, perG: 2.4 }, tank: 1, legs: 1, steady: false,
    tiltRate: 0.7, turnRate: 0.9, turnEase: 0.12, footOut: 2, height: 4.2,
    shape: { body: [[0.7, 1.2, 0.6, 0.35], [1.2, 2.3, 1.5, 1.5], [2.3, 3.6, 1.4, 1.15], [3.6, 4.2, 1.15, 0]], pods: [], leg: [1.3, 1.9, 0.08], brace: [1.45, 1.25], pipe: [1.45, 1.6], flame: [0.7, 1] },
  },
  scout: {
    name: 'Scout', about: 'Quick, and goes far on a tank', price: 3300, rent: 250, lease: [429, 10], partPrice: 0.8, seats: 1,
    mass: 18_000, holdKg: 10_000, engine: { min: 8, perG: 3.4 }, tank: 2, legs: 1, steady: false,
    tiltRate: 1, turnRate: 1.3, turnEase: 0.09, footOut: 1.7, height: 4.6,
    shape: { body: [[0.55, 1.2, 0.6, 0.3], [1.2, 2, 0.9, 0.75], [2, 3.5, 0.85, 0.55], [3.5, 4.6, 0.55, 0]], pods: [[1.05, 0, 1.3, 2.65, 0.28], [-1.05, 0, 1.3, 2.65, 0.28]], leg: [0.8, 1.6, 0.055], brace: [0.85, 1.25], pipe: [1.25, 1.6], flame: [0.55, 0.75] },
  },
  crew: {
    name: 'Crew ship', about: 'Four seats: a crash does not kill everyone', price: 5300, rent: 400, lease: [689, 10], partPrice: 1.3, seats: 4,
    mass: 62_000, holdKg: 30_000, engine: { min: 5, perG: 2.3 }, tank: 1.15, legs: 1.1, steady: false,
    tiltRate: 0.6, turnRate: 0.75, turnEase: 0.15, footOut: 2.9, height: 5.4,
    shape: { body: [[0.8, 1.3, 0.55, 0.3], [1.3, 2.3, 2.1, 2.1], [2.3, 3.7, 2.05, 1.95], [3.7, 5, 1.9, 1.35], [5, 5.4, 1.3, 0.6]], pods: [], leg: [1.9, 1.9, 0.1], brace: [2, 1.4], pipe: [2.05, 1.7], flame: [0.8, 1.1] },
  },
  hauler: {
    name: 'Hauler', about: 'Three times the load. Slow to turn and to stop', price: 8000, rent: 610, lease: [1040, 10], partPrice: 2, seats: 1,
    mass: 110_000, holdKg: 120_000, engine: { min: 6, perG: 2.95 }, tank: 1, legs: 1.1, steady: false,
    tiltRate: 0.42, turnRate: 0.5, turnEase: 0.3, footOut: 3.9, height: 6.45,
    shape: { body: [[0.9, 1.75, 1, 0.5], [1.75, 2.25, 2.4, 2.4], [2.25, 4.65, 1.2, 1.2], [4.65, 5.95, 1.35, 1.05], [5.95, 6.45, 1.05, 0]], pods: pods(2.25, [2.3, 4.6, 1.2]), leg: [2.3, 2.1, 0.13], brace: [2.35, 1.8], pipe: [2.2, 1.95], flame: [0.9, 1.7] },
  },
} satisfies Record<string, ShipSpec>;

export type ShipId = keyof typeof SHIPS;
export const SHIP_IDS = Object.keys(SHIPS) as ShipId[];
export const isShipId = (v: unknown): v is ShipId => typeof v === 'string' && Object.hasOwn(SHIPS, v);

/** Where a ship's autopilot sits: how far up, as a share of its height, and how far round from the hatch, rad. */
export const AUTO_AT = { up: 0.72, round: 1.18 } as const;

/** What a mothership is (leasing design, "Bigger motherships"): her hold, tank, engine, weight and bay places before steps, her price and terms, and how big she is drawn against the present one. */
export interface HullSpec {
  name: string;
  /** What she is for, in a few words. */
  about: string;
  /** cr, new. */
  price: number;
  /** cr a trip rented, and cr a trip with the trips it takes leased to own. */
  rent: number;
  lease: readonly [number, number];
  /** How big she is drawn against the present one. */
  size: number;
  /** kg her hold takes, t in her full tank, t·km/s² of her engine, t empty, shuttles she has places for. */
  hold: number;
  tank: number;
  push: number;
  dry: number;
  places: number;
}
/** Prices (balance, 2026-12-26): the standard is 12 basic landers, the freighter 2.25 and the carrier 3.5 of her. Rent and lease as for SHIPS, the standard over 12 trips, the bigger ones over 15. */
export const HULLS = {
  standard: { name: 'Mothership', about: 'The one you began with', price: 24_000, rent: 1830, lease: [2600, 12], size: 1, hold: T.voyage.hold, tank: T.voyage.fuel, push: T.voyage.push, dry: T.voyage.dry, places: 2 },
  freighter: { name: 'Freighter', about: 'Twice the hold, a bigger tank, a place more', price: 54_000, rent: 4120, lease: [4680, 15], size: 1.35, hold: 800_000, tank: 1100, push: 24, dry: 1100, places: 3 },
  carrier: { name: 'Carrier', about: 'Places for five shuttles', price: 84_000, rent: 6410, lease: [7280, 15], size: 1.5, hold: 600_000, tank: 1200, push: 26, dry: 1300, places: 5 },
} satisfies Record<string, HullSpec>;
export type HullId = keyof typeof HULLS;
export const HULL_IDS = Object.keys(HULLS) as HullId[];
export const isHullId = (v: unknown): v is HullId => typeof v === 'string' && Object.hasOwn(HULLS, v);

/** What can be bettered on a ship, in steps (ships and money design); steering help and the autopilot are one step each. */
export type PartId = 'engine' | 'tank' | 'legs' | 'hold' | 'steering' | 'autopilot';
export const PART_IDS: readonly PartId[] = ['engine', 'tank', 'legs', 'hold', 'steering', 'autopilot'];
export type Parts = Record<PartId, number>;
export const NO_PARTS = (): Parts => ({ engine: 0, tank: 0, legs: 0, hold: 0, steering: 0, autopilot: 0 });
export interface PartDef { name: string; /** cr of each step on the basic lander. */ cost: readonly number[]; about: string }
// Scaled with the basic lander’s price, 1,500 to 2,000, to the hundred (balance, 2026-12-26).
export const PARTS: Readonly<Record<PartId, PartDef>> = {
  engine: { name: 'Engine', cost: [500, 1200, 2400], about: '15% more push' },
  tank: { name: 'Tank', cost: [500, 1200, 2400], about: '25% more fuel' },
  legs: { name: 'Legs', cost: [500, 1200, 2400], about: 'Take a 15% harder landing' },
  hold: { name: 'Hold', cost: [500, 1200, 2400], about: '20% more load' },
  steering: { name: 'Steering help', cost: [1100], about: 'Rights the ship when you let go of the keys' },
  autopilot: { name: 'Autopilot', cost: [3000], about: 'Flies up to the mothership and down to your place. You sit in it' },
};

/** A ship as it flies with its parts. */
export function shipSpec(id: ShipId, parts: Readonly<Parts>): ShipSpec {
  const s: ShipSpec = SHIPS[id], e = 1 + 0.15 * parts.engine;
  return {
    ...s, holdKg: Math.round(s.holdKg * (1 + 0.2 * parts.hold)), engine: { min: s.engine.min * e, perG: s.engine.perG * e },
    tank: s.tank * (1 + 0.25 * parts.tank), legs: s.legs * (1 + 0.15 * parts.legs), steady: s.steady || parts.steering > 0,
  };
}
/** kg a ship's full tank takes: the basic lander's (T.fuelMaker.tankKg), as much more as its tank and its mass are. */
export const tankKg = (spec: Pick<ShipSpec, 'tank' | 'mass'>): number => (T.fuelMaker.tankKg * spec.tank * spec.mass) / SHIPS.basic.mass;
/** cr for the next step of a part, or null when there is none. */
export function partCost(id: ShipId, part: PartId, level: number): number | null {
  const c = PARTS[part].cost[level];
  return c === undefined ? null : Math.round((c * SHIPS[id].partPrice) / 10) * 10;
}
/** cr a ship and all its parts cost new. */
export function shipWorth(id: ShipId, parts: Readonly<Parts>): number {
  let cr: number = SHIPS[id].price;
  for (const p of PART_IDS) for (let i = 0; i < parts[p]; i++) cr += partCost(id, p, i) ?? 0;
  return cr;
}
/** cr that bring a wrecked one back. */
export const rebuildCost = (id: ShipId, parts: Readonly<Parts>): number => Math.round(shipWorth(id, parts) / 3);
