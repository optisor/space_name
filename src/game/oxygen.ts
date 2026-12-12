import { TUNING as T } from '../data/tuning';

export type OxygenEvent = 'warn20' | 'warn10' | 'empty' | 'dead';
const O = T.onFoot;

/** The suit tank (on-foot design, 4.6): drains outside, refills in the lander, then 30 s of suffocation. */
export class Oxygen {
  left: number = O.o2Seconds;
  /** Seconds spent suffocating; 0 while the tank holds air. */
  suffocating = 0;
  private warned = 0;

  /** Advances dt seconds; returns the events crossed. Inside the lander nothing drains. */
  step(dt: number, inside: boolean): OxygenEvent[] {
    if (inside) return [];
    const out: OxygenEvent[] = [];
    if (this.left > 0) {
      this.left = Math.max(0, this.left - dt);
      const share = this.left / O.o2Seconds;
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
    this.left = O.o2Seconds;
    this.suffocating = 0;
    this.warned = 0;
  }

  /** Adds up to `seconds` of air (never past full); returns what was added. Any air ends suffocation. */
  fill(seconds: number): number {
    const moved = Math.min(Math.max(0, seconds), O.o2Seconds - this.left);
    if (moved <= 0) return 0;
    this.left += moved;
    this.suffocating = 0;
    const share = this.left / O.o2Seconds;
    this.warned = O.o2Warn.filter((w) => share <= w).length;
    return moved;
  }

  /** Share of a full tank, 0 to 1. */
  share(): number {
    return this.left / O.o2Seconds;
  }

  toJSON(): { left: number; suffocating: number; warned: number } {
    return { left: this.left, suffocating: this.suffocating, warned: this.warned };
  }

  static fromJSON(j: unknown): Oxygen {
    const o = j as { left?: unknown; suffocating?: unknown; warned?: unknown };
    const num = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
    if (!o || !num(o.left, O.o2Seconds) || !num(o.suffocating, O.suffocateSeconds)) throw new Error('Oxygen is corrupt');
    const x = new Oxygen();
    x.left = o.left as number;
    x.suffocating = o.suffocating as number;
    x.warned = num(o.warned, O.o2Warn.length) ? Math.round(o.warned as number) : 0;
    return x;
  }
}
