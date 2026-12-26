import { TUNING as T } from '../data/tuning';
import type { Base } from './base';

const A = T.away;

/** What a run through a base's time alone does with it. */
export interface AwayWork {
  /** The sun's share at a time of the journey's clock. */
  sun(at: number): number;
  /** Power, water, air. */
  power(dt: number, sun: number): void;
  /** Belts, arms, the builder, the yards. */
  work(dt: number): void;
  /** Anything that differs once something was carried, made or moved. */
  sign(): string;
}

/**
 * A base's time alone, run through quickly with the steps it takes when you stand there (flight design, part 3). When
 * nothing moved for a minute only its power, water and air run on, and its arms look again every ten minutes.
 */
export class AwayRun {
  site: { at: number } | null = null;
  /** s run through so far. */
  ran = 0;
  private sunNow = 0;
  private sunUntil = -Infinity;
  private windowEnd = 0;
  private sign = '';
  private quietUntil = -Infinity;

  begin(site: { at: number }, at: number): void {
    this.site = site;
    this.ran = 0;
    this.sunUntil = -Infinity;
    this.windowEnd = at + A.window;
    this.sign = '';
    this.quietUntil = -Infinity;
  }

  /** Runs the site up to `to`, or until the clock on the wall (ms) says stop. */
  go(to: number, until: number, w: AwayWork, now: () => number = () => performance.now()): void {
    const s = this.site!;
    if (!this.sign) this.sign = w.sign();
    while (s.at < to - 1e-9) {
      // Looked at now and then: asking the time costs more than a small base's step.
      for (let i = 0; i < 8 && s.at < to - 1e-9; i++) this.stepOne(s, to, w);
      if (now() >= until) return;
    }
    s.at = to;
  }

  private stepOne(s: { at: number }, to: number, w: AwayWork): void {
    if (s.at >= this.sunUntil) {
      this.sunNow = w.sun(s.at);
      this.sunUntil = s.at + 10;
    }
    if (s.at < this.quietUntil) {
      const dt = Math.min(1, to - s.at);
      w.power(dt, this.sunNow);
      s.at += dt;
      this.ran += dt;
      if (s.at >= this.quietUntil) {
        this.windowEnd = s.at + A.window;
        this.sign = w.sign();
      }
      return;
    }
    const dt = Math.min(A.step, to - s.at);
    w.power(dt, this.sunNow);
    w.work(dt);
    s.at += dt;
    this.ran += dt;
    if (s.at < this.windowEnd) return;
    const sign = w.sign();
    if (sign === this.sign) this.quietUntil = s.at + A.quiet;
    this.sign = sign;
    this.windowEnd = s.at + A.window;
  }
}

/** What a base's belts, arms and builder are at: the same twice only when nothing moved between. */
export function workSign(base: Base, arms: { list: readonly { claw: { x: number; y: number; z: number } }[]; net: { riders(): readonly { id: number; progress: number }[] } }, drops: number): string {
  let a = 0;
  for (const k of arms.list) a += k.claw.x * 3.1 + k.claw.y * 5.3 + k.claw.z * 7.7;
  let r = 0;
  for (const k of arms.net.riders()) r += k.id * 13.7 + k.progress;
  const u = base.builder;
  let y = 0;
  for (const k of base.yards.values()) y += k.mast + (k.spec.crane ? 3.1 * k.a + 5.3 * k.r + 7.7 * k.h : 0);
  for (const l of base.launchers.values()) y += 7.3 * l.charge + l.pod.kg() + 0.01 * l.idle;
  return `${drops} ${a.toFixed(3)} ${r.toFixed(3)} ${u ? `${u.queue.length} ${u.job ? u.job.left ?? 1 : 0}` : ''} ${y.toFixed(3)}`;
}
