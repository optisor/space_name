import type { Cargo } from './cargo';
import type { EquipContext } from './equipView';

/** What E weighs on foot (logistics design, 1; base part 1b, 3 and 4): the screens open and what is looked at or near. */
export interface EState {
  /** The builder's screen is open. */
  builderOpen: boolean;
  /** The equipment screen is open at the loading port. */
  portOpen: boolean;
  /** A hatch within its reach. */
  hatch: boolean;
  /** In a closed room. */
  inRoom: boolean;
  /** Within the lander's boarding distance. */
  canBoard: boolean;
  /** Looking at the loading port within its reach. */
  portLooked: boolean;
  /** Looking at the builder unit within its reach. */
  builderLooked: boolean;
  /** Within the builder's reach of its box. */
  nearBuilder: boolean;
  /** Within reach of a fallen crew member's body. */
  nearBody: boolean;
}

export type EAction = 'closeBuilder' | 'closePort' | 'hatch' | 'port' | 'board' | 'builder' | 'body' | null;

/** Whether E boards here: within boarding distance, looking at neither the builder nor the loading port. */
export const boards = (s: Pick<EState, 'canBoard' | 'portLooked' | 'builderLooked'>): boolean => s.canBoard && !s.portLooked && !s.builderLooked;

/**
 * What E does on foot: an open screen closes first; in a room the hatch comes first; then the port when looked at,
 * boarding, a hatch, the builder and a body, in that order.
 */
export function whatE(s: EState): EAction {
  if (s.builderOpen) return 'closeBuilder';
  if (s.portOpen) return 'closePort';
  if (s.hatch && s.inRoom) return 'hatch';
  if (s.portLooked) return 'port';
  if (boards(s)) return 'board';
  if (s.hatch) return 'hatch';
  if (s.nearBuilder) return 'builder';
  if (s.nearBody) return 'body';
  return null;
}

/**
 * The stores the equipment screen works on (hold design, 1; logistics design, 1): the locker aboard only, the hold
 * aboard or at the loading port, the worn backpack, and the mule when the caller finds it in reach.
 */
export function equipStores(o: {
  aboard: boolean;
  atPort: boolean;
  lander: { locker: Cargo; hold: Cargo };
  bag: Cargo | null;
  mule: Cargo | null;
}): EquipContext['stores'] {
  return {
    ...(o.aboard ? { locker: o.lander.locker } : {}),
    ...(o.aboard || o.atPort ? { hold: o.lander.hold } : {}),
    ...(o.bag ? { backpack: o.bag } : {}),
    ...(o.mule ? { mule: o.mule } : {}),
  };
}
