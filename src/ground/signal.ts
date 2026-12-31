import { mulberry32 } from '../core/random';
import { CHAPTERS, SIGNALS, type SignalTale } from '../data/secrets/signals';
import { Act, type ActHud, type P3, type Prop } from './act';

export const SIGNAL = { deep: [5, 8], off: 26, hears: 120, reach: 2.4, beat: 11 } as const;

/** Which signal it is: the next chapter of the long story, or, every other time and after the last of them, one of the others. */
export function signalOf(chapter: number, done: number, seed: number, had: (n: number) => boolean): number {
  if (chapter < CHAPTERS && done % 2 === 0) return chapter;
  const rest = SIGNALS.map((_, i) => i).slice(CHAPTERS), left = rest.filter((n) => !had(n)), of = left.length ? left : chapter < CHAPTERS ? [chapter] : rest;
  return of[seed % of.length];
}

/** Something under the ground sends: a detector tells how near it is, and you dig. */
export class SignalAct extends Act {
  readonly tale: SignalTale;
  private readonly thing: P3;
  constructor(...a: ConstructorParameters<typeof Act>) {
    super(...a);
    const m = this.h.memory, r = mulberry32(this.j.seed ^ 0x9d1);
    if (this.j.facts.tale === undefined) this.j.facts.tale = signalOf(m.get('signal.chapter'), m.get('did.signal'), this.j.seed, (n) => m.get(`had.signal${n}`) > 0);
    this.tale = SIGNALS[this.j.facts.tale % SIGNALS.length];
    const ang = r() * Math.PI * 2, d = 8 + r() * (SIGNAL.off - 8);
    // The mark is only about where it is.
    this.thing = this.spot(Math.cos(ang) * d, Math.sin(ang) * d, -(SIGNAL.deep[0] + r() * (SIGNAL.deep[1] - SIGNAL.deep[0])));
  }
  get place(): P3 {
    return this.thing;
  }
  /** 0 to 1: what the detector hears; it hears nothing more once it is found. */
  get heard(): number {
    return Math.max(0, 1 - this.far(this.thing) / SIGNAL.hears) ** 2;
  }
  private get free(): boolean {
    const c = this.thing, q = this.h.player, d = Math.max(0.1, Math.hypot(q.x - c.x, q.y + 1 - c.y, q.z - c.z)), k = Math.min(1, 0.95 / d);
    return this.far(c) <= SIGNAL.reach && this.h.solid(c.x + (q.x - c.x) * k, c.y + (q.y + 1 - c.y) * k, c.z + (q.z - c.z) * k) <= 0;
  }
  props(): Prop[] {
    const done = !!this.j.end;
    return [{ id: 'beacon', look: 'beacon', ...this.spot(0, 0), hide: done }, { id: 'thing', look: this.tale.look, ...this.thing, on: this.h.time() % SIGNAL.beat < 0.6 || done, hide: done && !this.tale.stays }];
  }
  override prompt(): string | null {
    if (this.j.end || this.far(this.thing) > SIGNAL.reach) return null;
    return this.free ? `E: ${this.tale.name}` : 'It is behind this rock: dig it free';
  }
  override use(): void {
    if (this.j.end || !this.free || this.sheet) return;
    const t = this.tale;
    this.ask(t.title, t.text(this.h.memory), t.choices.map((c) => c.text), (n) => {
      const c = t.choices[n], m = this.h.memory, now = this.h.time(), k = this.j.facts.tale;
      if (c.set) m.set(`signal.${c.set}`, 1, now);
      m.set(`had.signal${k}`, 1, now);
      if (k < CHAPTERS) m.set('signal.chapter', k + 1, now);
      this.h.end(this.j, true, c.share ?? 1);
      this.h.save();
      this.ask(t.title, c.say);
    });
  }
  line(): { text: string; at: P3 | null } {
    if (this.j.end) return { text: 'done: the station pays', at: null };
    return { text: this.flat(this.at) > SIGNAL.off * 2 ? 'go to the mark' : 'follow the detector', at: this.flat(this.at) > SIGNAL.off ? this.spot(0, 0) : null };
  }
  override hud(): ActHud | null {
    if (this.sheet) return super.hud();
    if (this.j.end || !this.h.walking() || this.heard < 0.12) return null;
    const c = this.thing, up = c.y - (this.h.player.y + 1), side = this.flat(c);
    return {
      title: 'Detector', sheet: null, bars: [{ name: 'Signal', share: this.heard, tone: this.heard > 0.75 ? 'good' : 'plain' }],
      lines: [{ text: side < 2.5 ? (up < -1.5 ? 'Straight down' : up > 1.5 ? 'Over you' : 'Beside you') : side < 9 ? 'Very near, and lower down' : 'Walk, and see when it grows', tone: side < 9 ? 'good' : undefined }],
    };
  }
}
