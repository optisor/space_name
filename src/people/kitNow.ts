/** The people kit, once it has loaded: shared by whatever draws people. */
import type { Kit } from './kit';

let kit: Kit | null = null;
const waiting = new Set<(k: Kit) => void>();

/** The kit, or null until it has loaded. */
export function kitNow(): Kit | null {
  return kit;
}

export function setKit(k: Kit): void {
  kit = k;
  // One taken back while the others are called is skipped; one that throws does not stop the rest.
  for (const fn of waiting) {
    waiting.delete(fn);
    try {
      fn(k);
    } catch (err) {
      console.warn('Something could not change to the real people:', err);
    }
  }
}

/** Calls `fn` with the kit when it has loaded, at once if it has. Returns what takes it back while it still waits. */
export function onKit(fn: (k: Kit) => void): () => void {
  if (kit) fn(kit);
  else waiting.add(fn);
  return () => void waiting.delete(fn);
}
