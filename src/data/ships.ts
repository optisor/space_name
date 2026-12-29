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
  /** The underside of the engine, and how big its flame is against the Pioneer's. */
  flame: readonly [number, number];
  /** Where her engines are when there is more than one in the middle: x and z. */
  bells?: readonly (readonly [number, number])[];
  /** Her sections are round, not eight-sided. */
  round?: boolean;
}

/**
 * The way a shuttle flies that is hers alone (ship looks design): no part or step takes it away. Only the Pioneer has none.
 */
export interface Habit {
  /** What her pilot must know, in one line; empty for none. */
  line: string;
  /** s her engine takes to full push, and to none. */
  up: number;
  down: number;
  /** She leans on for a moment when the key is let go: s in which most of that dies away. */
  coast?: number;
  /** 1/s she rights herself at when no key is held. */
  rights?: number;
  /** rad she leans at most. */
  most?: number;
  /** How hard a full hold swings and pulls her: m/s² for each m it hangs out. */
  sway?: number;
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
  /** cr a trip rented from the flight office. */
  rent: number;
  /** What its parts cost against the Pioneer's. */
  partPrice: number;
  /** People it takes down. */
  seats: number;
  /** kg, with nothing in the hold. */
  mass: number;
  holdKg: number;
  /** m/s² an empty one's engine gives: `perG` times the world's gravity, at least `min`. */
  engine: { min: number; perG: number };
  /** How many trips the tank is good for, against the Pioneer's. */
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
  habit: Habit;
  shape: ShipShape;
}

const D = Math.SQRT1_2;
const pods = (r: number, [y0, y1, w]: [number, number, number]) => ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([x, z]) => [x * r * D, z * r * D, y0, y1, w] as const);

/**
 * Prices (balance, 2026-12-26; tests/game/officeBalance.test.ts), from a trip that brings 1,067 cr: the Pioneer is
 * about 4 trips' profit, the others keep their ratios to it (5/3, 8/3, 4). Rents are a trip's, at the flight office:
 * every lander at 3.5% of its price, to the ten, so that the start with her fuel and tanks leaves at least half a trip.
 */
export const SHIPS = {
  basic: {
    name: 'Pioneer', about: 'Does a bit of everything', price: 2000, rent: 70, partPrice: 1, seats: 1,
    mass: 56_000, holdKg: T.gear.holdKg, engine: { min: 5, perG: 2.4 }, tank: 1, legs: 1, steady: false,
    tiltRate: 0.7, turnRate: 0.9, turnEase: 0.12, footOut: 2, height: 4.2,
    habit: { line: '', up: T.flight.spool, down: T.flight.spool },
    shape: { body: [[0.7, 1.15, 0.6, 0.4], [1.15, 2.2, 1.6, 1.6], [2.2, 3.45, 1.25, 1.0], [3.45, 4.2, 1.0, 0.4]], pods: [], leg: [1.45, 1.95, 0.075], brace: [1.4, 1.35], pipe: [1.5, 1.6], flame: [0.7, 1] },
  },
  scout: {
    name: 'Scout', about: 'Quick, and goes far on a tank', price: 3300, rent: 120, partPrice: 0.8, seats: 1,
    mass: 18_000, holdKg: 10_000, engine: { min: 8, perG: 3.4 }, tank: 2, legs: 1, steady: false,
    tiltRate: 0.8, turnRate: 1.3, turnEase: 0.15, footOut: 1.7, height: 4.9,
    habit: { line: 'Leans on for a moment after you let go', up: 0.15, down: 0.15, coast: 0.3 },
    shape: { body: [[0.5, 0.95, 0.42, 0.3], [0.95, 2, 0.6, 0.78], [2, 2.9, 0.78, 0.7], [2.9, 4.1, 0.7, 0.42], [4.1, 4.9, 0.42, 0.05]], pods: [[1.5, 0, 0.55, 2.9, 0.43], [-1.5, 0, 0.55, 2.9, 0.43]], leg: [0.68, 1.5, 0.05], brace: [0.6, 0.95], pipe: [1.85, 1.6], flame: [0.5, 0.55], bells: [[0, 0], [1.5, 0], [-1.5, 0]], round: true },
  },
  needle: {
    name: 'Needle', about: 'Climbs hardest with a light load', price: 4200, rent: 150, partPrice: 1.1, seats: 1,
    mass: 24_000, holdKg: 20_000, engine: { min: 9, perG: 3.9 }, tank: 1.5, legs: 1, steady: false,
    tiltRate: 0.8, turnRate: 1.1, turnEase: 0.1, footOut: 2.2, height: 4.12,
    habit: { line: 'Her engine wakes slowly and burns on after you let go', up: 0.9, down: 1.6 },
    shape: { body: [[0.55, 0.95, 0.6, 0.4], [0.95, 1.4, 0.9, 1.5], [1.4, 2.25, 1.5, 1.6], [2.25, 3.2, 1.6, 1.2], [3.2, 3.75, 1.2, 0.8], [3.75, 4.12, 0.8, 0.05]], pods: [], leg: [1.35, 1.7, 0.09], brace: [1.3, 1.3], pipe: [1.55, 1.6], flame: [0.55, 0.95], round: true },
  },
  crew: {
    name: 'Crew ship', about: 'Four seats: a crash does not kill everyone', price: 5300, rent: 190, partPrice: 1.3, seats: 4,
    mass: 62_000, holdKg: 30_000, engine: { min: 5, perG: 2.3 }, tank: 1.15, legs: 1.1, steady: false,
    tiltRate: 0.6, turnRate: 0.75, turnEase: 0.15, footOut: 2.9, height: 5.45,
    habit: { line: 'Rights herself, and never leans far', up: 0.4, down: 0.4, rights: 1.8, most: 0.3 },
    shape: { body: [[1.05, 1.6, 1.6, 2.3], [1.6, 2.5, 2.3, 2.4], [2.5, 3.7, 2.4, 1.98], [3.7, 5.05, 1.96, 1], [5.05, 5.45, 0.95, 0.85]], pods: ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([x, z]) => [x * 2.35 * D, z * 2.35 * D, 1.5, 3, 0.45] as const), leg: [2.2, 1.75, 0.1], brace: [1.8, 1.4], pipe: [2.2, 1.65], flame: [1.05, 0.55], bells: ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([x, z]) => [x * 2.4 * D, z * 2.4 * D] as const), round: true },
  },
  bulldog: {
    name: 'Bulldog', about: 'Bad ground: her legs take twice the landing', price: 6500, rent: 230, partPrice: 1.6, seats: 1,
    mass: 84_000, holdKg: 60_000, engine: { min: 7, perG: 3.8 }, tank: 1.1, legs: 2, steady: false,
    tiltRate: 0.42, turnRate: 0.55, turnEase: 0.26, footOut: 2.6, height: 4.4,
    habit: { line: 'All push or none, and slow to lean', up: 0.03, down: 0.03 },
    shape: { body: [[0.5, 1.2, 0.6, 0.4], [1.2, 2.2, 1.6, 1.6], [2.2, 3.5, 1.15, 1.15], [3.5, 4.4, 1, 0.75]], pods: [...pods(1.85, [1.35, 2.05, 0.36]), [1.25, -0.2, 2, 3.5, 0.36], [-1.25, -0.2, 2, 3.5, 0.36]], leg: [1.9, 1.8, 0.13], brace: [1.6, 1.3], pipe: [1.45, 1.6], flame: [0.5, 1.2], round: true },
  },
  hauler: {
    name: 'Hauler', about: 'Three times the load. Slow to turn and to stop', price: 8000, rent: 280, partPrice: 2, seats: 1,
    mass: 110_000, holdKg: 120_000, engine: { min: 6, perG: 2.95 }, tank: 1, legs: 1.1, steady: false,
    tiltRate: 0.42, turnRate: 0.5, turnEase: 0.3, footOut: 3.9, height: 6.4,
    habit: { line: 'Her load swings and pulls her, the more the fuller she is', up: 0.4, down: 0.3, sway: 2.2 },
    shape: { body: [[0.75, 1.9, 0.5, 0.5], [1.9, 2.3, 2, 2], [2.3, 4.6, 1.7, 1.7], [4.6, 4.95, 2, 2], [4.95, 6.4, 0.95, 0.8]], pods: [...pods(1.8, [2.3, 4.6, 0.95]), ...pods(3.58, [0.75, 2.9, 0.46]), [0, -1.1, 4.95, 6.3, 0.85]], leg: [3.4, 1.85, 0.12], brace: [3, 1.9], pipe: [2, 2], flame: [0.75, 0.75], bells: ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([x, z]) => [x * 3.58 * D, z * 3.58 * D] as const), round: true },
  },
} satisfies Record<string, ShipSpec>;

export type ShipId = keyof typeof SHIPS;
export const SHIP_IDS = Object.keys(SHIPS) as ShipId[];
export const isShipId = (v: unknown): v is ShipId => typeof v === 'string' && Object.hasOwn(SHIPS, v);

/** Where a ship's autopilot sits: how far up, as a share of its height, and how far round from the hatch, rad. */
export const AUTO_AT = { up: 0.72, round: 1.18 } as const;

/** What a mothership is (flight office design, "Renting"): her hold, tank, engine, weight and bay places before steps, her price and rent, and how big she is drawn against the present one. */
export interface HullSpec {
  name: string;
  /** What she is for, in a few words. */
  about: string;
  /** cr, new. */
  price: number;
  /** cr a trip rented from the flight office. */
  rent: number;
  /** How many times her own model's measures she is drawn. */
  size: number;
  /** kg her hold takes, t in her full tank, t·km/s² of her engine, t empty, shuttles she has places for. */
  hold: number;
  tank: number;
  push: number;
  dry: number;
  places: number;
  habit: HerHabit;
}
/** The way a mothership flies that is hers alone (ship looks design); the first one has none. */
export interface HerHabit {
  /** What her pilot must know, in one line; empty for none. */
  line: string;
  /** Times as fast as the first one turns, and comes to it. */
  turn: number;
  ease: number;
  /** She brakes with a whole engine at S, not with her nose jets. */
  back?: boolean;
  /** Shares of all the heat she can take: what a second at full push brings, what a second without it takes away, and how cool she must be to burn again. */
  heat?: { up: number; down: number; on: number };
  /** How hard her tail pulls her nose about after a turn: its spring and what stills it, 1/s² and 1/s, and its share of her. */
  tail?: { spring: number; still: number; pull: number };
  /** km/s² she slides at while she turns at full rate: to the side her nose comes from. */
  slide?: number;
}
/** Prices (balance, 2026-12-26): the mothership is 20 Pioneers, the freighter 2.25 and the carrier 3.5 of her. Each rents at 0.725% of her price, to the ten. */
export const HULLS = {
  standard: { name: 'Mothership', about: 'The one you began with', price: 40_000, rent: 290, size: 1, hold: T.voyage.hold, tank: T.voyage.fuel, push: T.voyage.push, dry: T.voyage.dry, places: 2, habit: { line: '', turn: 1, ease: 1 } },
  ox: { name: 'Ox', about: 'Heavy loads. Brakes without turning round', price: 60_000, rent: 440, size: 1, hold: 600_000, tank: 900, push: 15, dry: 900, places: 2, habit: { line: 'Pushes back as hard as ahead, but weakly', turn: 0.7, ease: 1, back: true } },
  clipper: { name: 'Clipper', about: 'Short trips: twice the push', price: 75_000, rent: 540, size: 1, hold: 250_000, tank: 800, push: 28, dry: 600, places: 2, habit: { line: 'Her engine gets hot and shuts off', turn: 1.3, ease: 1.4, heat: { up: 0.125, down: 0.15, on: 0.5 } } },
  freighter: { name: 'Freighter', about: 'Twice the hold, a bigger tank, a place more', price: 90_000, rent: 650, size: 1.25, hold: 800_000, tank: 1100, push: 24, dry: 1100, places: 3, habit: { line: 'Her tail swings on after a turn and pulls her nose', turn: 0.85, ease: 0.6, tail: { spring: 3.2, still: 1.1, pull: 0.9 } } },
  carrier: { name: 'Carrier', about: 'Places for five shuttles', price: 140_000, rent: 1020, size: 1.3, hold: 600_000, tank: 1200, push: 26, dry: 1300, places: 5, habit: { line: 'Slides sideways as she turns', turn: 0.8, ease: 0.9, slide: 0.003 } },
} satisfies Record<string, HullSpec>;
export type HullId = keyof typeof HULLS;
export const HULL_IDS = Object.keys(HULLS) as HullId[];
export const isHullId = (v: unknown): v is HullId => typeof v === 'string' && Object.hasOwn(HULLS, v);

/** What can be bettered on a ship, in steps (ships and money design); steering help and the autopilot are one step each. */
export type PartId = 'engine' | 'tank' | 'legs' | 'hold' | 'steering' | 'autopilot';
export const PART_IDS: readonly PartId[] = ['engine', 'tank', 'legs', 'hold', 'steering', 'autopilot'];
export type Parts = Record<PartId, number>;
export const NO_PARTS = (): Parts => ({ engine: 0, tank: 0, legs: 0, hold: 0, steering: 0, autopilot: 0 });
export interface PartDef { name: string; /** cr of each step on the Pioneer. */ cost: readonly number[]; about: string }
// Scaled with the Pioneer’s price, 1,500 to 2,000, to the hundred (balance, 2026-12-26).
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
/** kg a ship's full tank takes: the Pioneer's (T.fuelMaker.tankKg), as much more as its tank and its mass are. */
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
