import { TUNING as T } from '../data/tuning';

/** A borer at work: its column, the layer it is on, the lowest layer it may reach, and its time on this layer. */
export interface Borer {
  x: number;
  z: number;
  y: number;
  floor: number;
  elapsed: number;
  /** Steps in a row the layer's tiles were not loaded. */
  retries: number;
}

/**
 * What the borer does this frame (block-digging design, section 5), given the seconds its layer takes (patternTime:
 * null while the layer's tiles load, Infinity when a block is too hard for its tier):
 * - floor: it is below its lowest layer; stop;
 * - retry: the layer is still loading; wait and try again;
 * - loading: it waited TUNING.tools.borer.retries steps in a row; stop;
 * - stuck: a block of the layer is too hard for its tier; stop;
 * - wait: still breaking the layer;
 * - break: the layer's time is up; break it and move down one.
 */
export type BorerStep = 'floor' | 'retry' | 'loading' | 'stuck' | 'wait' | 'break';

export function borerStep(b: Borer, seconds: number | null, dt: number): BorerStep {
  if (b.y < b.floor) return 'floor';
  if (seconds === null) return ++b.retries >= T.tools.borer.retries ? 'loading' : 'retry';
  b.retries = 0;
  if (!Number.isFinite(seconds)) return 'stuck';
  b.elapsed += dt;
  if (b.elapsed < seconds) return 'wait';
  b.elapsed = 0;
  return 'break';
}
