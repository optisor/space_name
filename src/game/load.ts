import { TUNING } from '../data/tuning';

const G = TUNING.gear;

/** The most the suit bears in kg: the worn suit's force over gravity, so lighter worlds allow more. */
export function suitLimitKg(gravity: number, loadN: number): number {
  return gravity > 0 ? loadN / gravity : Infinity;
}

export interface LoadEffect {
  move: number;      // factor on walking and running
  jump: number;      // factor on jump speed
  jet: number;       // factor on jetpack lift
  canJump: boolean;
  canJet: boolean;
  over: boolean;     // carrying more than the suit's limit
}

/** How a load slows the wearer: free to loadFree of the limit, then down to loadAtLimit, then a slow walk. */
export function loadEffect(carriedKg: number, gravity: number, loadN: number): LoadEffect {
  const share = carriedKg <= 0 ? 0 : carriedKg / suitLimitKg(gravity, loadN);
  if (share > 1) return { move: G.overLimitWalk, jump: 0, jet: 0, canJump: false, canJet: false, over: true };
  const f = share <= G.loadFree ? 1 : 1 - (1 - G.loadAtLimit) * (share - G.loadFree) / (1 - G.loadFree);
  return { move: f, jump: f, jet: f, canJump: true, canJet: true, over: false };
}
