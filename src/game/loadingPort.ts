import { TUNING as T } from '../data/tuning';
import type { Cargo } from './cargo';
import type { Vec3 } from '../voxel/solidity';
import type { EquipContext } from './equipView';

/**
 * The ground under the loading port (logistics design, 1), at its middle and its four corners: it stands on the
 * highest (`top`), as the builder unit does, and its post reaches down to the lowest (`low`). Null (wait) while any
 * point is not loaded (NaN); points with nothing under them (−∞) are left out, and with nothing under any it stands at
 * the lander's pad height.
 */
export function portGround(ground: (x: number, z: number) => number, lander: Vec3, yaw = 0): { top: number; low: number } | null {
  const [w, , d] = T.loadingPort.size, c = Math.cos(yaw), s = Math.sin(yaw);
  let top = -Infinity, low = Infinity;
  for (let i = 0; i < 5; i++) {
    const sx = i === 0 ? 0 : i <= 2 ? -1 : 1, sz = i === 0 ? 0 : i % 2 ? -1 : 1;
    const lx = T.loadingPort.offset + (sx * w) / 2, lz = (sz * d) / 2, g = ground(lander.x + lx * c + lz * s, lander.z - lx * s + lz * c);
    if (Number.isNaN(g)) return null;
    if (!Number.isFinite(g)) continue;
    top = Math.max(top, g);
    low = Math.min(low, g);
  }
  return top === -Infinity ? { top: lander.y, low: lander.y } : { top, low };
}

/** Whether the prompt says "E: the hold": outside, aimed at the port, its screen not already open. */
export const portHint = (s: { aboard: boolean; portOpen: boolean; portLooked: boolean }): boolean => !s.aboard && !s.portOpen && s.portLooked;

/**
 * What the prompt names after "E: " for the piece screen looked at (equipment screens): its name ("battery", "storage
 * unit"), outside with no screen open; else null.
 */
export const screenHint = (s: { aboard: boolean; open: boolean; screen: string | null }): string | null => (s.aboard || s.open ? null : s.screen);

/**
 * What E weighs on foot (logistics design, 1 and 3; base part 1b, 3 and 4): the screens open and what is looked at or
 * near.
 */
export interface EState {
  /** The builder's screen is open. */
  builderOpen: boolean;
  /** The equipment screen is open at the loading port or at a storage unit. */
  portOpen: boolean;
  /** A hatch within its reach. */
  hatch: boolean;
  /** In a closed room. */
  inRoom: boolean;
  /** Within the lander's boarding distance. */
  canBoard: boolean;
  /** Looking at the loading port within its reach. */
  portLooked: boolean;
  /** A piece's full screen is open (equipment screens). */
  screenOpen: boolean;
  /** Looking at a piece's screen within screens.reach (equipment screens). */
  screenLooked: boolean;
  /** Looking at the builder unit within its reach. */
  builderLooked: boolean;
  /** Within the builder's reach of its box. */
  nearBuilder: boolean;
  /** Within reach of a fallen crew member's body. */
  nearBody: boolean;
  /** An unsearched wreck within T.decor.search (surface decor design, 7). */
  wreck?: boolean;
  /** Looking at a heap of thrown-out things within its reach (throwing away design). */
  heap?: boolean;
  /** Beside the mule lying on its side (day and night design, 7). */
  muleTipped?: boolean;
  /** Looking at a dusty solar row (day and night design, 7). */
  dusty?: boolean;
}

export type EAction = 'closeScreen' | 'closeBuilder' | 'closePort' | 'hatch' | 'port' | 'screen' | 'board' | 'builder' | 'body' | 'wreck' | 'heap' | 'right' | 'wipe' | null;

/** Whether E boards here: within boarding distance, looking at neither the builder nor the loading port. */
export const boards = (s: Pick<EState, 'canBoard' | 'portLooked' | 'builderLooked'>): boolean => s.canBoard && !s.portLooked && !s.builderLooked;

/**
 * What E does on foot: an open screen closes first (a piece's full screen before all); a piece's screen looked at
 * (and not the port) opens before a room's hatch, which is only near, not chosen; in a room the hatch comes next; then
 * the port or a piece's screen when looked at, righting a tipped mule and wiping a dusty row or a heap looked at (any may be
 * within boarding distance), boarding, a hatch, the builder and a body, in that order.
 */
export function whatE(s: EState): EAction {
  if (s.screenOpen) return 'closeScreen';
  if (s.builderOpen) return 'closeBuilder';
  if (s.portOpen) return 'closePort';
  if (s.screenLooked && !s.portLooked) return 'screen';
  if (s.hatch && s.inRoom) return 'hatch';
  if (s.portLooked) return 'port';
  if (s.muleTipped) return 'right';
  if (s.dusty) return 'wipe';
  if (s.heap) return 'heap';
  if (boards(s)) return 'board';
  if (s.hatch) return 'hatch';
  if (s.nearBuilder) return 'builder';
  if (s.nearBody) return 'body';
  if (s.wreck) return 'wreck';
  return null;
}

/**
 * The stores the equipment screen works on (hold design, 1; logistics design, 1 and 3): the locker aboard only, the hold
 * aboard or at the loading port, the open storage unit's store, the worn backpack, and the mule when the caller finds
 * it in reach.
 */
export function equipStores(o: {
  aboard: boolean;
  atPort: boolean;
  lander: { locker: Cargo; hold: Cargo };
  bag: Cargo | null;
  mule: Cargo | null;
  storage: Cargo | null;
  heap?: Cargo | null;
}): EquipContext['stores'] {
  return {
    ...(o.aboard ? { locker: o.lander.locker } : {}),
    ...(o.aboard || o.atPort ? { hold: o.lander.hold } : {}),
    ...(o.storage ? { storage: o.storage } : {}),
    ...(o.bag ? { backpack: o.bag } : {}),
    ...(o.mule ? { mule: o.mule } : {}),
    ...(o.heap ? { heap: o.heap } : {}),
  };
}
