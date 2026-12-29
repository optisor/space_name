import type { Place } from '../game/flying';
import { TUNING as T } from '../data/tuning';
import type { Body } from '../space/system';
import type { Voyage } from '../space/voyage';
import type { Relief } from './relief';

/** What the instruments are told (ship looks design): they know nothing else of the game, so the simulator's are the same. */

/** 0 safe, 1 take care, 2 danger. */
export type Grade = 0 | 1 | 2;

/** A shuttle's. Lengths in m, angles in radians; ahead and right are as the view has them. */
export interface DownSeen {
  t: number;
  /** In the air: on the ground they rest. */
  flying: boolean;
  h: number;
  down: number;
  side: number;
  right: number;
  ahead: number;
  tiltR: number;
  tiltF: number;
  tilt: number;
  /** rad/s she leans to the right and ahead at. */
  spinR: number;
  spinF: number;
  push: number;
  /** s her engine burns on when it is let go. */
  after: number;
  fuel: number;
  /** Share of the tank that gets her home. */
  leave: number;
  slope: number;
  /** How much harder a landing her legs take. */
  legs: number;
  grade: { down: Grade; side: Grade; tilt: Grade; slope: Grade; fuel: Grade };
  /** The dials of speed and lean are dead. */
  dead: boolean;
  x: number;
  z: number;
  /** The way up is on the picture of the ground. */
  yaw: number;
  /** Where her load hangs: m to the right and ahead, and how full she is. */
  load: { r: number; f: number; share: number };
  aboard: number;
  seats: number;
  places: Place[];
  /** Added to a place's bearing, for a view that is turned. */
  look: number;
  relief: Relief;
}

export const restingDown = (relief: Relief): DownSeen => ({
  t: 0, flying: false, h: 0, down: 0, side: 0, right: 0, ahead: 0, tiltR: 0, tiltF: 0, tilt: 0, spinR: 0, spinF: 0, push: 0, after: T.flight.spool, fuel: 1, leave: 0, slope: 0, legs: 1,
  grade: { down: 0, side: 0, tilt: 0, slope: 0, fuel: 0 }, dead: false, x: 0, z: 0, yaw: 0, load: { r: 0, f: 0, share: 0 }, aboard: 1, seats: 1, places: [], look: 0, relief,
});

/** A mothership's. Lengths in km, speeds in km/s against her target. */
export interface HerSeen {
  t: number;
  y: Voyage;
  to: Body;
  /** How fast she comes closer, and how fast she goes at all against it. */
  closing: number;
  speed: number;
  far: number;
  /** Share of the way there that is left, from where the target was picked. */
  left: number;
  /** s until she must brake, until she is nearest, and km she passes at. */
  brake: number;
  at: number;
  pass: number;
  /** Her way ends on the target, or on another world. */
  dead: boolean;
  hit: Body | null;
  on: boolean;
  /** Under this she is caught. */
  under: number;
  fuel: number;
  reach: number;
  cargo: number;
  cargoT: number;
  weight: number;
  /** 0 to 1 of her engine ahead and back, eased for the eye. */
  push: number;
  back: number;
  heat: number;
  hot: boolean;
  tail: number;
  /** rad/s she turns to the left and up. */
  yaw: number;
  pitch: number;
  warp: number;
  /** The push she needs: which way, and km/s; none when she is on course. */
  need: { x: number; y: number; z: number; size: number };
  /** Her shuttles: which, and whether each is aboard. */
  shuttles: { id: string; name: string; home: boolean }[];
}
