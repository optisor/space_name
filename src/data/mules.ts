import { TUNING as T } from './tuning';

/** The mules there are (mules design). Every base has a machine of its own; the others are bought, one at a time. */
export const MULE_KINDS = ['machine', 'expedition', 'pearl'] as const;
export type MuleKind = (typeof MULE_KINDS)[number];
export type SoldMule = Exclude<MuleKind, 'machine'>;
/** Those that are sold, the best last. */
export const SOLD_MULES: readonly SoldMule[] = ['expedition', 'pearl'];

export interface MuleSpec {
  name: string;
  about: string;
  /** cr for one; 0 for the one every base has. */
  price: number;
  /** kg it carries. */
  kg: number;
  /** m/s on the flat, empty and at its limit. */
  speed: number;
  loaded: number;
  /** Share of its speed it keeps on its steepest climbs. */
  uphill: number;
  /** Share of its speed the strongest head wind takes; whether it stops for gusts; and how much more than the machine it takes to tip it over. */
  head: number;
  waits: boolean;
  steady: number;
}

const G = T.gear;
export const MULES: Readonly<Record<MuleKind, MuleSpec>> = {
  machine: { name: 'Machine', about: 'Every base has one', price: 0, kg: G.muleKg, speed: G.muleSpeed, loaded: G.muleSpeedLoaded, uphill: G.muleUphillMin, head: T.weather.muleHead, waits: true, steady: 1 },
  expedition: { name: 'Expedition', about: 'As quick uphill as on the flat, and drives on in storms', price: 5000, kg: 16_000, speed: 4.5, loaded: 2.8, uphill: 1, head: 0, waits: false, steady: 1.5 },
  pearl: { name: 'Pearl', about: 'The biggest bed, and the fastest', price: 9000, kg: 25_000, speed: 7, loaded: 4.5, uphill: G.muleUphillMin, head: T.weather.muleHead, waits: true, steady: 1 },
};

/** Those you bought that stand at no base: they ride in the ship. */
export type MuleStock = Record<SoldMule, number>;
export const NO_MULES = (): MuleStock => ({ expedition: 0, pearl: 0 });
