import { TUNING as T } from '../data/tuning';

/**
 * Seconds to break a block (block-digging design, section 4): breakTime by hardness, times tierSpeedup for each tool
 * tier above the hardness, times fracturedSpeedup on fractured rock. Infinity when the tier is below the hardness;
 * 0 when there is no block (hardness 0).
 */
export function breakTime(hardness: number, tier: number, fractured: boolean): number {
  if (hardness <= 0) return 0;
  if (tier < hardness) return Infinity;
  const b = T.blockDig;
  return b.breakTime[hardness] * b.tierSpeedup ** (tier - hardness) * (fractured ? b.fracturedSpeedup : 1);
}

/** Crack stage shown after `elapsed` of `total` seconds: 0 before any progress, then 1 to crackStages. */
export function crackStage(elapsed: number, total: number): number {
  if (!(elapsed > 0) || !(total > 0) || !Number.isFinite(total)) return 0;
  const n = T.blockDig.crackStages;
  return Math.min(n, 1 + Math.floor((elapsed / total) * n));
}

/** The block the hand tool is aimed at: a key naming it and its break time (Infinity when the tier is too low). */
export interface BreakTarget {
  key: string;
  seconds: number;
}

/** idle: nothing aimed, or not held on a breakable block; blocked: a too-hard block is aimed (held or not); breaking: in progress; done: it broke this step. */
export type BreakEvent = 'idle' | 'blocked' | 'breaking' | 'done';

/**
 * Hold-to-break progress on one block. Progress resets when the button is let go, the aim moves to another block, or
 * reset() is called (pointer lock or window focus lost). After a block breaks, progress starts over for the next one.
 */
export class BreakProgress {
  private key: string | null = null;
  private elapsed = 0;
  private seconds = 0;

  step(target: BreakTarget | null, holding: boolean, dt: number): BreakEvent {
    if (target && !Number.isFinite(target.seconds)) {
      this.reset();
      return 'blocked';
    }
    if (!target || !holding) {
      this.reset();
      return 'idle';
    }
    if (target.key !== this.key) {
      this.reset();
      this.key = target.key;
    }
    this.seconds = target.seconds;
    this.elapsed += dt;
    if (this.elapsed >= this.seconds) {
      this.reset();
      return 'done';
    }
    return 'breaking';
  }

  reset(): void {
    this.key = null;
    this.elapsed = 0;
    this.seconds = 0;
  }

  /** Crack stage of the block being broken, 0 to crackStages. */
  get stage(): number {
    return this.key ? crackStage(this.elapsed, this.seconds) : 0;
  }
}

/** Times a borer layer or a vehicle slice: done once `seconds` have passed on the same pattern key. */
export class PatternTimer {
  private key = '';
  private elapsed = 0;

  step(key: string, seconds: number, dt: number): boolean {
    if (key !== this.key) {
      this.key = key;
      this.elapsed = 0;
    }
    this.elapsed += dt;
    if (this.elapsed < seconds) return false;
    this.key = '';
    this.elapsed = 0;
    return true;
  }

  reset(): void {
    this.key = '';
    this.elapsed = 0;
  }
}
