import { TUNING as T } from '../data/tuning';
import type { DigReport } from '../voxel/tools';

/**
 * What the shaft borer does after one step's cut:
 * - retry: part of the step waited for the underground to load; keep the bottom where it was and cut the slice again;
 * - loading: it has waited TUNING.tools.borer.retries steps in a row; stop;
 * - stuck: everything it reached was too hard for its tier; stop;
 * - floor: it reached the bottom of its range (its maximum depth or the bottom of the underground); stop;
 * - advance: move the bottom down to the step's target and keep boring.
 * `retries` counts the incomplete steps before this one.
 */
export type BorerStep = 'retry' | 'loading' | 'stuck' | 'floor' | 'advance';

export function borerStep(r: Pick<DigReport, 'incomplete' | 'blocked' | 'removed'>, target: number, floor: number, retries: number): BorerStep {
  if (r.incomplete) return retries + 1 >= T.tools.borer.retries ? 'loading' : 'retry';
  if (r.blocked > 0 && Object.keys(r.removed).length === 0) return 'stuck';
  if (target <= floor) return 'floor';
  return 'advance';
}
