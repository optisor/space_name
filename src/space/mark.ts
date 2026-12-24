/** The sizes of the mark in space, of the crosshair under it and of the turn arrow (flight guide design). */

/** px: the arm of the mark for a push of `sizeKmS`, on a log scale from 16 for nothing to 60 for 2 km/s or more. */
export const markArm = (sizeKmS: number): number => 16 + 44 * Math.min(1, Math.log1p(sizeKmS / 0.02) / Math.log1p(2 / 0.02));

/** px: how far the mark's arms reach as drawn: never so little that they are lost in its circle. */
export const markReach = (sizeKmS: number): number => Math.max(22, markArm(sizeKmS));

/** px: the crosshair's arm, from its own `base` to the mark's arm by the share given of all the push. */
export const crossArm = (given: number, still: number, base: number): number =>
  given > 0 ? base + (markReach(given + still) - base) * (given / (given + still)) : base;

/** s the mark and the crosshair stay green once she is on course. */
export const MATCHED_S = 2;

/** s the engine may rest before the push given is forgotten. */
const REST = 1.5;

/** The push given since W was pressed, in km/s. */
export class Given {
  value = 0;
  private rest = 0;

  /** `near`: her nose is on the mark, so what the engine gives counts. */
  step(dt: number, burning: boolean, pushKmS2: number, onCourse: boolean, near = true): void {
    this.rest = burning ? 0 : this.rest + dt;
    if (onCourse || this.rest >= REST) this.value = 0;
    else if (burning && near) this.value += pushKmS2 * dt;
  }
}

const NEAR = (10 * Math.PI) / 180, FULL = Math.PI / 2;

/** The turn arrow's size share at `angle` radians off: 1 at a quarter turn and over, 0 at 10 degrees. */
export const turnArrow = (angle: number): number => Math.max(0, Math.min(1, (angle - NEAR) / (FULL - NEAR)));
