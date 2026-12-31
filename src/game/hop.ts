import { TUNING } from '../data/tuning';

const W = TUNING.stationWalls;
/** Your height on the station: a jump, a fall and what you stand on (station walls design). */
export class Hop {
  /** m over the floor, and m/s up. */
  feet = 0;
  private v = 0;
  /** `ground`: what is under the feet, m over the floor; `over`: how high the place is. */
  step(dt: number, jump: boolean, ground: number, over: number): void {
    if (this.feet <= ground + 1e-6 && this.v <= 0) {
      this.feet = ground;
      this.v = jump ? W.jump : 0;
      if (!jump) return;
    }
    // The mean of its speed over the step, so that a jump is as high at any frame rate.
    const v = this.v - W.fall * dt, y = this.feet + ((this.v + v) / 2) * dt, top = Math.max(ground, over - W.head);
    this.v = v;
    if (y > top) {
      this.feet = top;
      this.v = Math.min(0, v);
    } else this.feet = y;
    if (this.feet <= ground) {
      this.feet = ground;
      this.v = 0;
    }
  }
  stand(): void {
    this.feet = this.v = 0;
  }
}
