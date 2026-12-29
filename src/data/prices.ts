import type { ItemId } from './items';
import { BUILD_KINDS, type BuildKind } from './modules';
import { HULL_IDS, HULLS, type HerHabit, type HullId } from './ships';

/** How many of each piece there are to build. */
export type Kit = Record<BuildKind, number>;
export const NO_KIT = (): Kit => Object.fromEntries(BUILD_KINDS.map((k) => [k, 0])) as Kit;
/** What a new journey has to build with (ships and money design): some power, some light, a store and a belt to it. */
export const SMALL_KIT = (): Kit => ({ ...NO_KIT(), solar: 1, battery: 1, storage: 1, belt: 30, pole: 4, lamp: 4 });

/** cr for a machine at the station, or for `n` pieces of what comes in metres and dozens. */
export const MACHINE_PRICES: Readonly<Record<BuildKind, { cr: number; n: number }>> = {
  solar: { cr: 150, n: 1 }, battery: { cr: 100, n: 1 }, pole: { cr: 25, n: 5 }, lamp: { cr: 25, n: 5 }, polelamp: { cr: 40, n: 5 },
  storage: { cr: 200, n: 1 }, hatch: { cr: 150, n: 1 }, extractor: { cr: 400, n: 1 }, generator: { cr: 400, n: 1 },
  belt: { cr: 30, n: 10 }, upbelt: { cr: 50, n: 10 }, fork: { cr: 40, n: 1 }, lift: { cr: 500, n: 1 }, biglift: { cr: 1200, n: 1 },
  venttap: { cr: 500, n: 1 }, fuelmaker: { cr: 800, n: 1 }, enricher: { cr: 1200, n: 1 }, yardarm: { cr: 2500, n: 1 },
  railcrane: { cr: 1500, n: 1 }, rail: { cr: 400, n: 1 },
  launcher: { cr: 10_000, n: 1 },
  smr: { cr: 2500, n: 1 }, bigreactor: { cr: 12_000, n: 1 },
};

/** cr for one of each item. */
export const ITEM_PRICES: Readonly<Record<ItemId, number>> = {
  suit1: 80, suit2: 600, suit3: 2000, helmet1: 40, helmet2: 300, helmet3: 1500, breath1: 80, breath2: 500, breath3: 1800,
  jet1: 100, jet2: 600, jet3: 2000, backpack1: 30, backpack2: 250, backpack3: 900, boots1: 30, boots2: 250, boots3: 900,
  laser1: 120, laser2: 900, laser3: 3000, pack: 40, charge: 8, fuel: 300,
};
/** cr of each better set of mule jets, for all your mules. */
export const JET_PRICES: readonly number[] = [300, 900, 2500];

/** The machines whose arms can be bettered, a type at a time (arm upgrades design). */
export const ARM_NAMES = { builder: 'Builder', storage: 'Storage unit', extractor: 'Water extractor', enricher: 'Enricher', port: 'Cargo box', yardarm: 'Yard tower arm', railcrane: 'Yard rail crane' } as const;
export type ArmId = keyof typeof ARM_NAMES;
export const ARM_IDS = Object.keys(ARM_NAMES) as ArmId[];
/** What was bought for a type's arms: whether they go straight to the next thing, and steps of speed. */
export interface ArmStep { next: number; speed: number }
export type ArmSteps = Record<ArmId, ArmStep>;
export const NO_ARMS = (): ArmSteps => Object.fromEntries(ARM_IDS.map((k) => [k, { next: 0, speed: 0 }])) as ArmSteps;
/** How many times as fast an arm is after each step. */
export const ARM_SPEEDS: readonly number[] = [1, 1.5, 2, 3];
/** cr, for all of a type's arms. */
export const ARM_PRICES: Readonly<Record<ArmId, Readonly<Record<keyof ArmStep, readonly number[]>>>> = {
  builder: { next: [400], speed: [600, 1200, 2400] }, storage: { next: [400], speed: [600, 1200, 2400] }, extractor: { next: [400], speed: [600, 1200, 2400] },
  enricher: { next: [600], speed: [900, 1800, 3600] }, port: { next: [400], speed: [600, 1200, 2400] },
  yardarm: { next: [800], speed: [1200, 2500, 5000] }, railcrane: { next: [800], speed: [1200, 2500, 5000] },
};
/** Whether a type's arms are the new white ones: they have both. */
export const whiteArm = (s: Readonly<ArmStep>): boolean => s.next > 0 && s.speed > 0;

/** What can be bettered on the mothership, in steps (ships and money design, "The mothership"). */
export type HerPart = 'hold' | 'tank' | 'engine' | 'bay' | 'autopilot';
export const HER_PARTS: Readonly<Record<HerPart, { name: string; about: string; cost: readonly number[] }>> = {
  hold: { name: 'Her hold', about: '200 t more', cost: [2500, 6000, 12_000] },
  tank: { name: 'Her tank', about: '25% more fuel', cost: [2000, 5000, 10_000] },
  engine: { name: 'Her engine', about: '20% more push', cost: [2000, 5000, 10_000] },
  bay: { name: 'Her bay', about: 'Room for one more shuttle', cost: [1000, 2500, 5000] },
  autopilot: { name: 'Her autopilot', about: 'Flies her trips by herself', cost: [12_000] },
};
export const HER_PART_IDS = Object.keys(HER_PARTS) as HerPart[];
export type HerSteps = Record<HerPart, number>;
export const NO_STEPS = (): HerSteps => ({ hold: 0, tank: 0, engine: 0, bay: 0, autopilot: 0 });

/** What the mothership is, with what was bought for her. */
export interface HerFrame {
  /** kg her hold takes. */
  hold: number;
  /** t in her full tank. */
  tank: number;
  /** t·km/s² of her engine. */
  push: number;
  /** Shuttles she has room for. */
  places: number;
  /** She can fly her trips by herself. */
  autopilot: boolean;
  /** t empty. */
  dry: number;
  /** What is hers alone in the way she flies. */
  habit: Readonly<HerHabit>;
}
export const herFrame = (s: Readonly<HerSteps>, hull: HullId = 'standard'): HerFrame => {
  const H = HULLS[hull];
  return { hold: H.hold + 200_000 * s.hold, tank: H.tank * (1 + 0.25 * s.tank), push: H.push * (1 + 0.2 * s.engine), places: H.places + s.bay, autopilot: s.autopilot >= 1, dry: H.dry, habit: H.habit };
};
const ALL_STEPS: HerSteps = { hold: 3, tank: 3, engine: 3, bay: 3, autopilot: 1 };
/** The most of each that any hull with every step has: what a saved value may be. */
export const HER_MOST: HerFrame = HULL_IDS.map((id) => herFrame(ALL_STEPS, id)).reduce((a, b) => ({
  hold: Math.max(a.hold, b.hold), tank: Math.max(a.tank, b.tank), push: Math.max(a.push, b.push), places: Math.max(a.places, b.places), autopilot: true, dry: Math.max(a.dry, b.dry), habit: a.habit,
}));
