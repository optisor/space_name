import { TUNING as T } from '../data/tuning';

/** A borer at work: its column, the layer it is on and the lowest layer it may reach. */
export interface Borer {
  x: number;
  z: number;
  y: number;
  floor: number;
  /** Steps in a row the layer's tiles were not loaded. */
  retries: number;
}

/**
 * What the borer does this frame (block-digging design, section 5), given whether its layer's tiles are loaded:
 * - floor: it is below its lowest layer; stop;
 * - retry: the layer is still loading; wait and try again;
 * - loading: it waited TUNING.tools.borer.retries steps in a row; stop;
 * - dig: damage the layer (it moves down once the whole layer is broken).
 */
export type BorerStep = 'floor' | 'retry' | 'loading' | 'dig';

export function borerStep(b: Borer, loaded: boolean): BorerStep {
  if (b.y < b.floor) return 'floor';
  if (!loaded) return ++b.retries >= T.tools.borer.retries ? 'loading' : 'retry';
  b.retries = 0;
  return 'dig';
}
