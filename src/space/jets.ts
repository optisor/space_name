import type { Jets } from './voyage';

/** A small jet on her hull. `at`: metres, her nose −z, x right, y up. `dir`: the way the gas leaves, length 1. */
export interface Nozzle { at: [number, number, number]; dir: [number, number, number] }

/** The bridge at her nose and the reactor at her tail: where, along her, and how far out. */
const NOSE_Z = -55.5, NOSE_R = 4.1, TAIL_Z = 45, TAIL_R = 2.7;
/** The retro jets sit on the front of the bridge and blow a little outwards, so that they are seen from the seat. */
const RETRO_Z = -61, RETRO_R = 3, OUT = 0.29, FORE = Math.sqrt(1 - OUT * OUT);
const CROSS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export const NOZZLES: readonly Nozzle[] = [
  ...CROSS.map(([x, y]): Nozzle => ({ at: [x * RETRO_R, y * RETRO_R, RETRO_Z], dir: [x * OUT, y * OUT, -FORE] })),
  ...CROSS.map(([x, y]): Nozzle => ({ at: [x * NOSE_R, y * NOSE_R, NOSE_Z], dir: [x, y, 0] })),
  // The tail's side jets sit a little high, so that their flames clear the heat wings.
  ...CROSS.map(([x, y]): Nozzle => ({ at: [x * 2.6, x ? 0.8 : y * TAIL_R, TAIL_Z], dir: [x, y, 0] })),
  // The wing tips, up and down.
  ...[-18, 18].flatMap((x) => [-1, 1].map((y): Nozzle => ({ at: [x, 0, 36], dir: [0, y, 0] }))),
];

/** How much of a job, −1 to 1 along its axis, a nozzle must have before it is one of those that do it. */
const CLEAR = 0.5;
/** What a nozzle gives to an axis asked for `want`, when its own job lies `along` it. */
const share = (want: number, along: number) => (Math.abs(along) > CLEAR && want * along > 0 ? Math.abs(want) : 0);

/** 0 to 1: how hard this nozzle fires for what she is doing. */
export function jetPower(n: Nozzle, j: Jets): number {
  const [x, y, z] = n.at, fx = -n.dir[0], fy = -n.dir[1], fz = -n.dir[2];
  const tx = y * fz - z * fy, ty = z * fx - x * fz, tz = x * fy - y * fx, t = Math.hypot(tx, ty, tz) || 1;
  // The wing tips are there to roll her and the retro jets to brake her: neither does anything else.
  if (Math.abs(x) > 10) return Math.min(1, share(j.roll, Math.sign(tz)));
  if (fz > CLEAR) return Math.min(1, share(j.retro, fz));
  return Math.min(1, share(j.side, fx) + share(j.up, fy) + share(j.pitch, tx / t) + share(j.yaw, ty / t) + share(j.roll, tz / t));
}
