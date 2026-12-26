import type { Cargo } from './cargo';
import { heldIn, orderItemKey, orderItemOf, sameOrderItem, type OrderItem } from './orders';

/** `n` of `item` still to go out of the hold. */
export interface SendLine { item: OrderItem; n: number }

const bad = () => new Error('What the hold sends is corrupt');

/**
 * What the loading port's arm is to put out of the hold onto a belt that leads away (outside cargo screen): a line for
 * each thing, in the order asked. A line shrinks as the belt takes its things, and never asks for more than the hold has.
 */
export class HoldSend {
  readonly lines: SendLine[] = [];
  revision = 0;

  private at(item: OrderItem): number {
    return this.lines.findIndex((l) => sameOrderItem(l.item, item));
  }

  /** How many of an item are still to go. */
  left(item: OrderItem): number {
    return this.lines[this.at(item)]?.n ?? 0;
  }

  /** Up to d more of an item the hold has `held` of; how many were added. */
  add(item: OrderItem, d: number, held: number): number {
    const i = this.at(item), n = Math.max(0, Math.min(Math.floor(d), held - (this.lines[i]?.n ?? 0)));
    if (!(n > 0)) return 0;
    if (i >= 0) this.lines[i].n += n;
    else this.lines.push({ item: { ...item }, n });
    this.revision++;
    return n;
  }

  /** One less to go: the belt took one, or it was asked back. */
  less(item: OrderItem): boolean {
    const i = this.at(item);
    if (i < 0) return false;
    if (--this.lines[i].n <= 0) this.lines.splice(i, 1);
    this.revision++;
    return true;
  }

  cancel(item: OrderItem): void {
    const i = this.at(item);
    if (i < 0) return;
    this.lines.splice(i, 1);
    this.revision++;
  }

  clear(): void {
    if (!this.lines.length) return;
    this.lines.length = 0;
    this.revision++;
  }

  /** Asks for no more than the hold has now, `claw` being the one in the port's claw: things may have been taken out by hand. */
  trim(hold: Cargo, claw: OrderItem | null = null): void {
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i], has = heldIn(hold, l.item) + (claw && sameOrderItem(claw, l.item) ? 1 : 0);
      if (has >= l.n) continue;
      if (has > 0) l.n = has;
      else this.lines.splice(i, 1);
      this.revision++;
    }
  }

  toJSON(): SendLine[] {
    return this.lines.map((l) => ({ item: { ...l.item }, n: l.n }));
  }

  static fromJSON(j: unknown): HoldSend {
    if (!Array.isArray(j)) throw bad();
    const out = new HoldSend(), seen = new Set<string>();
    for (const l of j as { item?: unknown; n?: unknown }[]) {
      const item = orderItemOf(l?.item);
      if (!item || !Number.isInteger(l.n) || (l.n as number) < 1 || seen.has(orderItemKey(item))) throw bad();
      seen.add(orderItemKey(item));
      out.lines.push({ item, n: l.n as number });
    }
    return out;
  }
}
