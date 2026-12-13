import { TUNING as T } from '../data/tuning';
import type { Oxygen } from './oxygen';

const full = (): number => T.cockpit.o2Refills * T.onFoot.o2Seconds;

/** The ship's oxygen reserve (cockpit design, 4): breathed aboard, and it refills the suit tank. */
export class ShipAir {
  /** Breathing-seconds left; full is o2Refills suit tanks. */
  seconds: number = full();
  private low = false;

  static full(): ShipAir {
    return new ShipAir();
  }

  /** Share of a full reserve, 0 to 1. */
  share(): number {
    return this.seconds / full();
  }

  /** Moves what the tank is missing, or what is left, into the tank; returns the seconds moved. */
  refill(tank: Oxygen): number {
    const moved = tank.fill(Math.min(this.seconds, tank.capacity - tank.left));
    this.seconds -= moved;
    return moved;
  }

  /**
   * The breathing pack changed aboard: the tank takes the new size, the air it can no longer hold goes back into the
   * reserve (up to full), and then it fills from the reserve as on boarding. Nothing is lost by swapping packs.
   */
  resize(tank: Oxygen, capacity: number): void {
    const before = tank.left;
    tank.setCapacity(capacity);
    this.seconds = Math.min(full(), this.seconds + Math.max(0, before - tank.left));
    this.refill(tank);
  }

  /** Draws dt seconds of breath aboard; false when the reserve could not cover it (the suit drains instead). */
  breathe(dt: number): boolean {
    const covered = this.seconds >= dt && this.seconds > 0;
    this.seconds = Math.max(0, this.seconds - dt);
    return covered;
  }

  /** True once when the reserve falls to the warning share; re-arms when it is above again. */
  warned(): boolean {
    const low = this.share() <= T.cockpit.o2Warn;
    const fire = low && !this.low;
    this.low = low;
    return fire;
  }

  toJSON(): { seconds: number; low: boolean } {
    return { seconds: this.seconds, low: this.low };
  }

  static fromJSON(j: unknown): ShipAir {
    const o = j as { seconds?: unknown; low?: unknown } | null;
    if (!o || typeof o !== 'object' || typeof o.seconds !== 'number' || !Number.isFinite(o.seconds) || o.seconds < 0 || o.seconds > full()) {
      throw new Error('Ship air is corrupt');
    }
    if (o.low !== undefined && typeof o.low !== 'boolean') throw new Error('Ship air is corrupt');
    const a = new ShipAir();
    a.seconds = o.seconds;
    a.low = o.low ?? a.share() <= T.cockpit.o2Warn;
    return a;
  }
}
