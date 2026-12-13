import { ITEMS, ITEM_IDS } from '../data/items';
import { TUNING as T } from '../data/tuning';

export type OxygenEvent = 'warn20' | 'warn10' | 'empty' | 'dead';
const O = T.onFoot;
/** The largest tank any breathing pack holds. */
export const MAX_AIR = Math.max(O.o2Seconds, ...ITEM_IDS.map((id) => ITEMS[id].stats.airSeconds ?? 0));

/** The suit tank (on-foot design, 4.6): its size is the worn breathing pack's (equipment design, 2). */
export class Oxygen {
  /** Seconds of air when full. */
  capacity: number = O.o2Seconds;
  left: number = O.o2Seconds;
  /** Seconds spent suffocating; 0 while the tank holds air. */
  suffocating = 0;
  private warned = 0;

  /** The breathing pack changed (aboard): the tank keeps what it holds, at most the new capacity. */
  setCapacity(seconds: number): void {
    this.capacity = Math.max(0, Math.min(MAX_AIR, seconds));
    this.left = Math.min(this.left, this.capacity);
    const share = this.share();
    this.warned = O.o2Warn.filter((w) => share <= w).length;
  }

  /** Advances dt seconds; returns the events crossed. Inside the lander nothing drains. */
  step(dt: number, inside: boolean): OxygenEvent[] {
    if (inside) return [];
    const out: OxygenEvent[] = [];
    if (this.left > 0) {
      this.left = Math.max(0, this.left - dt);
      const share = this.share();
      O.o2Warn.forEach((w, i) => {
        if (share <= w && this.warned <= i) {
          this.warned = i + 1;
          out.push(i === 0 ? 'warn20' : 'warn10');
        }
      });
      if (this.left === 0) out.push('empty');
      return out;
    }
    const before = this.suffocating;
    this.suffocating += dt;
    if (before < O.suffocateSeconds && this.suffocating >= O.suffocateSeconds) out.push('dead');
    return out;
  }

  refill(): void {
    this.left = this.capacity;
    this.suffocating = 0;
    this.warned = 0;
  }

  /** Adds up to `seconds` of air (never past full); returns what was added. Any air ends suffocation. */
  fill(seconds: number): number {
    const moved = Math.min(Math.max(0, seconds), this.capacity - this.left);
    if (moved <= 0) return 0;
    this.left += moved;
    this.suffocating = 0;
    const share = this.share();
    this.warned = O.o2Warn.filter((w) => share <= w).length;
    return moved;
  }

  /** Share of a full tank, 0 to 1. */
  share(): number {
    return this.capacity > 0 ? this.left / this.capacity : 0;
  }

  toJSON(): { capacity: number; left: number; suffocating: number; warned: number } {
    return { capacity: this.capacity, left: this.left, suffocating: this.suffocating, warned: this.warned };
  }

  /** A record without a capacity (version 2) holds the first breathing pack's. */
  static fromJSON(j: unknown): Oxygen {
    const o = j as { capacity?: unknown; left?: unknown; suffocating?: unknown; warned?: unknown };
    const num = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
    const cap = o?.capacity === undefined ? O.o2Seconds : o.capacity;
    if (!o || !num(cap, MAX_AIR) || !num(o.left, cap as number) || !num(o.suffocating, O.suffocateSeconds)) throw new Error('Oxygen is corrupt');
    const x = new Oxygen();
    x.capacity = cap as number;
    x.left = o.left as number;
    x.suffocating = o.suffocating as number;
    x.warned = num(o.warned, O.o2Warn.length) ? Math.round(o.warned as number) : 0;
    return x;
  }
}
