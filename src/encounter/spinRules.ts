import type { SpinTale } from '../data/secrets/spins';
import { mulberry32 } from '../core/random';

/** Numbers of the spinning ship (special contracts design): metres, m/s, rad, rad/s. */
export const SPIN = {
  from: 90,                 // m before her ring you begin
  push: 0.55, side: 0.4,    // m/s² along, and to the sides
  roll: 0.13, rollMost: 0.95, // rad/s² the roll jets give, and the fastest you turn
  ring: 1.1,                // m from her axis within which the ring takes hold
  soft: 1.3, hard: 3.2,     // m/s: over the first it bounces, over the second something breaks
  match: 0.07,              // rad/s your spin may be off hers
  bumps: 3,                 // broken ones that end it
  climb: 5,                 // s each of them takes to come over
  back: 170,                // m away: you have left
} as const;
export interface SpinKeys { along: number; side: number; up: number; roll: number }
export type SpinNews = 'bounce' | 'broke' | 'held' | 'across' | 'air' | null;

/**
 * Docking with a ship that turns like a wheel. You fly the shuttle in its own turning frame: what is to your right is
 * pushed to by the right jets. `x`, `y`: from her axis; `z`: before her ring.
 */
export class SpinRun {
  x: number; y: number; z: number = SPIN.from;
  vx = 0; vy = 0; vz = -1.5;
  /** Yours and hers: how far turned, and how fast. */
  roll = 0; rate = 0;
  her = 0; w: number;
  air: number;
  readonly fullAir: number;
  bumps = 0;
  /** The ring has hold of her, and s since. */
  held = false;
  since = 0;
  /** Those aboard, and those who came over. */
  readonly people: number;
  over = 0;
  gone = false;

  /** `trust`: how hard; `time`: 0 to 1 of the time that was left when you came. */
  constructor(seed: number, trust: number, time: number, readonly tale: SpinTale) {
    const r = mulberry32(seed ^ 0x51ed), a = r() * Math.PI * 2;
    this.x = Math.cos(a) * 9;
    this.y = Math.sin(a) * 9;
    this.w = (0.26 + 0.05 * trust + r() * 0.08) * (r() < 0.5 ? -1 : 1);
    this.people = tale.people ?? 2 + Math.floor(r() * 4);
    this.fullAir = this.air = (300 - 15 * trust) * (0.55 + 0.45 * Math.max(0, Math.min(1, time)));
  }
  get off(): number {
    return Math.hypot(this.x, this.y);
  }
  /** rad/s between your spin and hers. */
  get slip(): number {
    return this.w - this.rate;
  }
  get speed(): number {
    return Math.hypot(this.vx, this.vy, this.vz);
  }
  get done(): 'won' | 'lost' | 'left' | null {
    if (this.over >= this.people) return 'won';
    if (this.bumps >= SPIN.bumps || (this.air <= 0 && !this.held)) return 'lost';
    if (this.air <= 0) return this.over ? 'won' : 'lost';
    return this.gone ? 'left' : null;
  }

  step(dt: number, k: Readonly<SpinKeys>): SpinNews {
    if (this.done) return null;
    const aired = this.air;
    this.air = Math.max(0, this.air - dt);
    if (!this.held) this.w += Math.sign(this.w) * (this.tale.grows ?? 0) * dt;
    this.her += this.w * dt;
    if (this.held) {
      this.since += dt;
      this.roll += this.w * dt;
      const n = Math.min(this.people, Math.floor(this.since / SPIN.climb));
      if (n > this.over) {
        this.over = n;
        return 'across';
      }
      return null;
    }
    this.rate = Math.max(-SPIN.rollMost, Math.min(SPIN.rollMost, this.rate + k.roll * SPIN.roll * dt));
    this.roll += this.rate * dt;
    const c = Math.cos(this.roll), s = Math.sin(this.roll), ax = k.side * SPIN.side, ay = k.up * SPIN.side;
    this.vx += (ax * c - ay * s) * dt;
    this.vy += (ax * s + ay * c) * dt;
    this.vz -= k.along * SPIN.push * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
    if (this.z > SPIN.back || this.off > SPIN.back) this.gone = true;
    if (this.z <= 0) return this.touch();
    return aired > 30 && this.air <= 30 ? 'air' : null;
  }

  private touch(): SpinNews {
    const v = this.speed, fits = this.off <= SPIN.ring && Math.abs(this.slip) <= SPIN.match && v <= SPIN.soft;
    this.z = 0;
    if (fits) {
      this.held = true;
      this.vx = this.vy = this.vz = 0;
      this.rate = this.w;
      return 'held';
    }
    // Thrown back; her hull takes some of your spin and gives some of hers.
    this.vz = Math.max(0.6, Math.abs(this.vz) * 0.5);
    this.vx *= 0.5;
    this.vy *= 0.5;
    this.z = 0.05;
    this.rate += this.slip * 0.15;
    if (v <= SPIN.hard) return 'bounce';
    this.bumps++;
    return 'broke';
  }
}
