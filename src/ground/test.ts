import { mulberry32 } from '../core/random';
import { Act, type ActHud, type Fault, type P3, type Prop } from './act';

/** What can be wrong with a new ship: what it does, and what it is called on the paper. */
export const FAULTS: readonly { id: string; name: string; does: Fault }[] = [
  { id: 'coughs', name: 'The engine cuts out for moments', does: { coughs: true } },
  { id: 'push', name: 'One jet is open: she slides to one side', does: { push: 1.1 } },
  { id: 'dead', name: 'The dials of speed and tilt are dead', does: { dead: true } },
  { id: 'turn', name: 'She turns by herself', does: { turn: 0.4 } },
  { id: 'swapped', name: 'Leaning left and right are wired the wrong way round', does: { swapped: true } },
  { id: 'leak', name: 'The tank leaks', does: { leak: 0.0016 } },
];
export const TEST = { air: 60 } as const;

/** A ship with something wrong that nobody told you of: fly her, set her down, and say what it is. */
export class TestAct extends Act {
  readonly wrong: number;
  readonly also: number | null;
  readonly offered: readonly number[];
  constructor(...a: ConstructorParameters<typeof Act>) {
    super(...a);
    const r = mulberry32(this.j.seed ^ 0x51f), all = FAULTS.map((_, i) => i);
    for (let i = all.length - 1; i > 0; i--) {
      const k = Math.floor(r() * (i + 1));
      [all[i], all[k]] = [all[k], all[i]];
    }
    this.wrong = all[0];
    // Two at once, when it is not as the paper said.
    this.also = this.j.twist ? all[1] : null;
    this.offered = all.slice(0, 4).sort((p, q) => p - q);
    this.j.facts.air ??= 0;
  }
  props(): Prop[] {
    return [];
  }
  /** It is their ship that flies. */
  private get hers(): boolean {
    return this.j.facts.ship === undefined || this.h.ship() === this.j.facts.ship;
  }
  override fault(): Fault | null {
    if (this.j.end || this.j.facts.said !== undefined || !this.hers) return null;
    return { ...FAULTS[this.wrong].does, ...(this.also === null ? {} : FAULTS[this.also].does) };
  }
  override step(dt: number): void {
    if (this.h.flight() && this.hers) this.j.facts.air += dt;
  }
  override landed(): void {
    const f = this.j.facts;
    if (this.j.end || f.said !== undefined || !this.hers) return;
    if (f.air < TEST.air) return this.h.say(`Down. ${Math.ceil(TEST.air - f.air)} s more in the air, before you can say what is wrong with her`);
    this.ask('What is wrong with her?', this.also === null ? 'The paper has room for one answer.' : 'The paper has room for one answer. You could swear that there are two.', [...this.offered.map((i) => FAULTS[i].name), 'I don’t know yet: fly some more'], (n) => {
      if (n >= this.offered.length) return;
      const right = this.offered[n] === this.wrong || this.offered[n] === this.also;
      f.said = right ? 1 : 0;
      this.h.say(right ? 'You turn a screw, and she flies like a new ship. Bring her home' : 'You turn a screw. It was not that. They will find out at the station: bring her home', !right);
      this.h.save();
    });
  }
  override crashed(): void {
    if (this.j.end || !this.hers) return;
    this.h.say('Their new ship lies in pieces. The company will hear of it', true);
    this.h.end(this.j, false);
  }
  override docked(): void {
    if (this.j.end || this.j.facts.said === undefined || !this.hers) return;
    this.h.end(this.j, true, this.j.facts.said ? (this.also === null ? 1 : 1.3) : 0.4);
  }
  line(): { text: string; at: P3 | null } {
    const f = this.j.facts;
    if (!this.hers) return { text: 'fly the company’s ship', at: null };
    if (f.said !== undefined) return { text: 'bring her home', at: null };
    return { text: f.air < TEST.air ? `${Math.ceil(TEST.air - f.air)} s more in the air` : 'land, and say what is wrong', at: null };
  }
  override hud(): ActHud | null {
    if (this.sheet) return super.hud();
    const f = this.j.facts;
    if (!this.h.flight() || !this.hers || f.said !== undefined) return null;
    return { title: 'Test flight', bars: [{ name: 'Seen enough of her', share: Math.min(1, f.air / TEST.air), tone: 'plain' }], lines: [], sheet: null };
  }
}
