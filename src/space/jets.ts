import type { HullId } from '../data/ships';
import type { Jets } from './voyage';

/** A small jet on her hull. `at`: metres, her nose −z, x right, y up. `dir`: the way the gas leaves, length 1. `job`: the ones at the front that only brake her, at her nose, at her tail, at her wing tips that only roll her. */
export interface Nozzle { at: [number, number, number]; dir: [number, number, number]; job: 'brake' | 'nose' | 'tail' | 'tip' }
type P2 = readonly [number, number];

/** The brakes blow a little outwards, so that they are seen from the seat. */
const OUT = 0.29, FORE = Math.sqrt(1 - OUT * OUT);
const CROSS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** Where the jets of a hull are: how far along her, and how far out to the side and up. */
interface Places { brake: readonly [number, ...P2]; nose: readonly [number, ...P2]; tail: readonly [number, ...P2]; tip: P2; /** The tail's side jets sit this high, so that their flames clear what stands out there. */ lift?: number }
const PLACES: Record<HullId, Places> = {
  standard: { brake: [-61, 3, 3], nose: [-55.5, 4.6, 4.6], tail: [45, 2.9, 2.9], tip: [18, 36], lift: 0.8 },
  ox: { brake: [-64, 3.9, 2.6], nose: [-52, 6.6, 5.6], tail: [45, 7.6, 7.1], tip: [22, 34] },
  clipper: { brake: [-60, 3.6, 1.9], nose: [-52, 6.6, 3.3], tail: [44, 6.6, 3.7], tip: [27, 38] },
  freighter: { brake: [-71.6, 12, 2.6], nose: [-61, 17.2, 3.4], tail: [55, 24.6, 6.2], tip: [20, 42] },
  carrier: { brake: [-79.6, 7, 3], nose: [-70, 14.5, 4.2], tail: [58, 25.8, 4.8], tip: [36, 55] },
};
const nozzles = ({ brake, nose, tail, tip, lift = 0 }: Places): readonly Nozzle[] => [
  ...CROSS.map(([x, y]): Nozzle => ({ at: [x * brake[1], y * brake[2], brake[0]], dir: [x * OUT, y * OUT, -FORE], job: 'brake' })),
  ...CROSS.map(([x, y]): Nozzle => ({ at: [x * nose[1], y * nose[2], nose[0]], dir: [x, y, 0], job: 'nose' })),
  ...CROSS.map(([x, y]): Nozzle => ({ at: [x * tail[1], x ? lift : y * tail[2], tail[0]], dir: [x, y, 0], job: 'tail' })),
  ...[-tip[0], tip[0]].flatMap((x) => [-1, 1].map((y): Nozzle => ({ at: [x, 0, tip[1]], dir: [0, y, 0], job: 'tip' }))),
];
/** The same sixteen on every hull, in the same order, each where that hull has room for it. */
export const NOZZLES: Readonly<Record<HullId, readonly Nozzle[]>> = {
  standard: nozzles(PLACES.standard), ox: nozzles(PLACES.ox), clipper: nozzles(PLACES.clipper), freighter: nozzles(PLACES.freighter), carrier: nozzles(PLACES.carrier),
};

/** How much of a job, −1 to 1 along its axis, a nozzle must have before it is one of those that do it. */
const CLEAR = 0.5;
/** What a nozzle gives to an axis asked for `want`, when its own job lies `along` it. */
const share = (want: number, along: number) => (Math.abs(along) > CLEAR && want * along > 0 ? Math.abs(want) : 0);

/** 0 to 1: how hard this nozzle fires for what she is doing. */
export function jetPower(n: Nozzle, j: Jets): number {
  const [x, y, z] = n.at, fx = -n.dir[0], fy = -n.dir[1], fz = -n.dir[2];
  const tx = y * fz - z * fy, ty = z * fx - x * fz, tz = x * fy - y * fx, t = Math.hypot(tx, ty, tz) || 1;
  // The wing tips are there to roll her and the retro jets to brake her: neither does anything else.
  if (n.job === 'tip') return Math.min(1, share(j.roll, Math.sign(tz)));
  if (n.job === 'brake') return Math.min(1, share(j.retro, fz));
  return Math.min(1, share(j.side, fx) + share(j.up, fy) + share(j.pitch, tx / t) + share(j.yaw, ty / t) + share(j.roll, tz / t));
}
