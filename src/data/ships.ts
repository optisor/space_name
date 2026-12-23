import { TUNING as T } from './tuning';

/** What a ship is (flight design, "Ships"): a new one is a row in SHIPS, flown by the same code. */
export interface ShipSpec {
  name: string;
  /** kg, with nothing in the hold. */
  mass: number;
  holdKg: number;
  /** m/s² an empty one's engine gives: `perG` times the world's gravity, at least `min`. */
  engine: { min: number; perG: number };
  /** The tank against the basic lander's. */
  tank: number;
  /** rad/s it tilts and turns at while a key is held, and s to get there. */
  tiltRate: number;
  turnRate: number;
  turnEase: number;
  /** m from its middle to each foot, on the diagonals, and up to its top. */
  footOut: number;
  height: number;
}

export const SHIPS = {
  basic: {
    name: 'Basic lander', mass: 56_000, holdKg: T.gear.holdKg, engine: { min: 5, perG: 2.4 }, tank: 1,
    tiltRate: 0.7, turnRate: 0.9, turnEase: 0.12, footOut: 2, height: 4.2,
  },
} satisfies Record<string, ShipSpec>;

export type ShipId = keyof typeof SHIPS;
export const isShipId = (v: unknown): v is ShipId => typeof v === 'string' && Object.hasOwn(SHIPS, v);
