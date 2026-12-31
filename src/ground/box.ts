import { BOXES, type BoxTale } from '../data/secrets/boxes';
import { Act, type P3, type Prop } from './act';

export const BOX = { near: 4 } as const;

/** The sealed box: set it down at the mark; or have a look first. */
export class BoxAct extends Act {
  readonly tale: BoxTale;
  constructor(...a: ConstructorParameters<typeof Act>) {
    super(...a);
    this.tale = BOXES[(this.j.facts.tale ??= this.j.seed % BOXES.length) % BOXES.length];
  }
  props(): Prop[] {
    const down = !!this.j.facts.down, p = this.spot(0, 0);
    return [{ id: 'beacon', look: 'beacon', ...p, hide: down }, { id: 'drop', look: 'drop', ...p }, { id: 'box', look: 'box', ...this.spot(0, 0, 0.12), on: !!this.j.facts.open, hide: !down }];
  }
  override prompt(): string | null {
    return !this.j.end && this.h.walking() && this.flat(this.at) < BOX.near ? 'E: the box' : null;
  }
  override use(): void {
    const f = this.j.facts, t = this.tale;
    if (this.sheet || this.j.end) return;
    if (f.open) return this.opened();
    this.ask('The box', `Nobody is here. The mark is a cross of old paint. ${t.hint}`, ['Set it down, and go', 'Open it first', 'Not yet'], (n) => {
      if (n === 0) this.set(1, 'You set it down. When you look back from the shuttle, it is gone.');
      else if (n === 1) {
        f.open = 1;
        this.h.save();
        this.opened();
      }
    });
  }
  private opened(): void {
    const t = this.tale;
    this.ask(t.title, t.text, t.choices.map((c) => c.text), (n) => {
      const c = t.choices[n];
      this.j.facts.chose = n;
      this.set(c.share ?? 1, c.say, !!c.betrays);
      if (c.cr) this.h.pay(c.cr);
    });
  }
  private set(share: number, say: string, betrays = false): void {
    this.j.facts.down = 1;
    this.h.end(this.j, !betrays, share);
    this.h.save();
    this.ask('Done', say);
  }
  line(): { text: string; at: P3 | null } {
    return this.j.end ? { text: 'done: the station pays', at: null } : { text: 'bring the box to the mark', at: this.spot(0, 0) };
  }
}
