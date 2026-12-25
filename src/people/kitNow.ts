/** The people kit, once it has loaded: shared by whatever draws people. */
import type { Kit } from './kit';

let kit: Kit | null = null;
const waiting: ((k: Kit) => void)[] = [];

/** The kit, or null until it has loaded. */
export function kitNow(): Kit | null {
  return kit;
}

export function setKit(k: Kit): void {
  kit = k;
  for (const fn of waiting.splice(0)) fn(k);
}

/** Calls `fn` with the kit when it has loaded, at once if it has. */
export function onKit(fn: (k: Kit) => void): void {
  if (kit) fn(kit);
  else waiting.push(fn);
}
