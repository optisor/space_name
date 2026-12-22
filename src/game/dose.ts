import { TUNING as T } from '../data/tuning';

const D = T.space.dose;

export type DoseEvent = 'half' | 'high' | 'limit' | 'dead';

/**
 * A crew member's radiation dose (day and night design, 9): 0 is none and 1 the limit. It builds in the open in a solar
 * storm and fades slowly out of it. Past the limit they sicken for `sicken` s and die, unless the dose falls back under it.
 */
export class Dose {
  share = 0;
  /** s spent past the limit. */
  sick = 0;

  /** Advances dt seconds in radiation of `strength` (0 to 1; 0 under cover or with no storm); the events crossed. */
  step(dt: number, strength: number): DoseEvent | null {
    const was = this.share, sick = this.sick;
    this.share = strength > 0 ? Math.min(D.most, was + (dt * strength) / D.full) : Math.max(0, was - dt / D.fade);
    if (this.share >= 1) this.sick += dt;
    else this.sick = 0;
    if (sick < D.sicken && this.sick >= D.sicken) return 'dead';
    const up = (at: number) => was < at && this.share >= at;
    return up(1) ? 'limit' : up(0.75) ? 'high' : up(0.5) ? 'half' : null;
  }

  toJSON(): { share: number; sick: number } {
    return { share: this.share, sick: this.sick };
  }

  /** A dose as saved; none for an older record or a bad one (a dose is no reason to lose a save). */
  static fromJSON(j: unknown): Dose {
    const o = j as { share?: unknown; sick?: unknown } | null | undefined, d = new Dose();
    const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
    if (!o || typeof o !== 'object' || !num(o.share) || !num(o.sick)) return d;
    d.share = Math.min(D.most, o.share);
    d.sick = d.share >= 1 ? Math.min(D.sicken, o.sick) : 0;
    return d;
  }
}
