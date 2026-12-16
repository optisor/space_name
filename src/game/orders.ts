import type { Cargo } from './cargo';
import { formatMass, itemKg, type ItemKind } from './mass';

/** What can be ordered to the hold: what a storage unit's stacks hold, a block or ore (named as the stack names it). */
export type OrderItem = Extract<ItemKind, { kind: 'block' | 'ore' }>;

/**
 * One line of the order to the hold (logistics design, 5): `n` of `item` from the storage unit `unit` (its module id),
 * `sent` of them put on a belt to the loading port and `aboard` of them taken into the hold by the port's arm. `kg` is
 * one item's mass as at the last addition (an ore lump's is its stack's average). `gone`: its unit was taken back, so
 * nothing more is sent; it finishes as what is on its way arrives, and what is lost is no longer ordered. `cancelled`:
 * what was not sent was cancelled, and what is lost is no longer ordered either (until more is added to it).
 */
export interface OrderLine { id: number; unit: number; item: OrderItem; n: number; sent: number; aboard: number; kg: number; gone?: boolean; cancelled?: boolean }

/**
 * What an addition is checked against: how many of the item the unit holds (its stacks, and one of this line's in its
 * arm's claw, lent out and not yet sent), one item's kg, the hold's free kg, whether the unit's arm reaches a run to the
 * port (`BaseArms.canSend`) and the unit's name for the note.
 */
export interface OrderCtx { held: number; kg: number; freeKg: number; canSend: boolean; unitName: string }

export interface OrdersJSON { nextId: number; lines: OrderLine[] }

/** The refusal for a unit whose arm puts onto no run ending at the loading port. */
export const NO_BELT = 'No belt to the port';
/** The refusal for an addition that is not a whole number from 1. */
export const NOT_A_COUNT = 'Not a count';
/** A line's state while it has items to send and the hold has no room for the next. */
export const WAIT_HOLD_FULL = 'waiting: hold full';
/** A line's state while it has items to send and its unit can't send (no run to the port, or no port arm). */
export const WAIT_NO_BELT = 'waiting: no belt to the port';

/**
 * What a line waits for (`WAIT_NO_BELT`, `WAIT_HOLD_FULL`) while it has items to send and they can't go: `canSend`
 * whether its unit can send now, `room` whether the hold has room for one more of it (`BaseArms.sendRoom`). Null while
 * nothing waits.
 */
export function lineWait(l: OrderLine, canSend: boolean, room: (kg: number) => boolean): string | null {
  if (l.aboard >= l.n || l.n - l.sent <= 0) return null;
  return !canSend ? WAIT_NO_BELT : room(l.kg) ? null : WAIT_HOLD_FULL;
}

/** Two order items name the same thing: a block by its material, ore by its slot (as `sameItem` stacks them). */
export const sameOrderItem = (a: OrderItem, b: OrderItem): boolean =>
  a.kind === b.kind && (a.kind === 'block' ? a.material === (b as typeof a).material : a.slot === (b as typeof a).slot);

/** A stable string key for an order item: `block:<material>` or `ore:<slot>`. */
export const orderItemKey = (it: OrderItem): string => (it.kind === 'block' ? `block:${it.material}` : `ore:${it.slot}`);

/** An order item read from JSON (a stack's item as saved): a block with an integer material, or ore with an integer slot; null otherwise. */
export function orderItemOf(j: unknown): OrderItem | null {
  const o = j as { kind?: unknown; material?: unknown; slot?: unknown } | null;
  if (!o || typeof o !== 'object') return null;
  if (o.kind === 'block' && Number.isInteger(o.material)) return { kind: 'block', material: o.material as number };
  if (o.kind === 'ore' && Number.isInteger(o.slot)) return { kind: 'ore', slot: o.slot as number };
  return null;
}

/** How many of an item a store's stacks hold. */
export function heldIn(store: Cargo, item: OrderItem): number {
  const st = store.stacks;
  for (let i = 0; i < st.length; i++) {
    const it = st[i].item;
    if (it.kind !== 'item' && sameOrderItem(it, item)) return st[i].count;
  }
  return 0;
}

/** One item's kg as a store holds it: a block's from its material, an ore lump's its stack's average (0 with no stack). */
export function kgIn(store: Cargo, item: OrderItem): number {
  if (item.kind === 'block') return itemKg(item);
  const st = store.stacks;
  for (let i = 0; i < st.length; i++) {
    const it = st[i].item;
    if (it.kind === 'ore' && it.slot === item.slot) return st[i].kg / st[i].count;
  }
  return 0;
}

const EPS = 1e-9;
const bad = () => new Error('Orders are corrupt');

/**
 * The order to the hold (logistics design, 5): one line per unit and item. Lines are added to and lessened from the
 * stores panel; storage arms send what is unsent (`next`, `onSent`), the port's arm counts what it takes in
 * (`onArrived`), and a rider let go off the belts no longer counts as sent (`onLost`). Done lines (all aboard) stay
 * until `clearDone`. Pure: no belts, arms or hold here. `revision` changes with every change, for screens to follow.
 */
export class Orders {
  readonly lines: OrderLine[] = [];
  revision = 0;
  private nextId = 1;

  /**
   * Adds up to d of `item` from `unit`, merged into its line (which is then no longer cancelled). Asked for more than
   * the unit holds past its line's unsent, it adds what is left and says so ("Only 3 in Unit 1"); null when all d went
   * in. Refused (nothing added, `revision` unchanged, the text says why) when d is not a whole number from 1, the unit
   * can't send, nothing more is left in it, or when one item's kg times what would be added plus every line's mass not
   * yet aboard would pass the hold's free kg.
   */
  add(unit: number, item: OrderItem, d: number, ctx: OrderCtx): string | null {
    if (!Number.isInteger(d) || d < 1) return NOT_A_COUNT;
    const line = this.find(unit, item);
    if (!ctx.canSend) return NO_BELT;
    const unsent = line ? line.n - line.sent : 0, left = Math.max(0, ctx.held - unsent);
    const only = `Only ${ctx.held} in ${ctx.unitName}`;
    if (left === 0) return only;
    const k = Math.min(d, left), pending = this.pendingKg();
    if (pending + ctx.kg * k > ctx.freeKg + EPS) return `Too heavy: ${formatMass(Math.max(0, ctx.freeKg - pending))} free in the hold`;
    if (line) {
      line.n += k;
      line.kg = ctx.kg;
      delete line.cancelled;
    } else this.lines.push({ id: this.nextId++, unit, item: { ...item }, n: k, sent: 0, aboard: 0, kg: ctx.kg });
    this.revision++;
    return k < d ? only : null;
  }

  /** One less of a unit's item, if one is still unsent; a line left with nothing ordered goes. Whether it lessened. */
  less(unit: number, item: OrderItem): boolean {
    const line = this.find(unit, item);
    if (!line || line.n <= line.sent) return false;
    line.n--;
    if (line.n === 0) this.lines.splice(this.lines.indexOf(line), 1);
    this.revision++;
    return true;
  }

  /**
   * Cancels what of a line is not yet sent (n = sent); a line with nothing sent goes. One kept is marked `cancelled`:
   * what of it is lost is not sent again.
   */
  cancel(id: number): void {
    const line = this.get(id);
    if (!line) return;
    line.n = line.sent;
    line.cancelled = true;
    if (line.sent === 0) this.lines.splice(this.lines.indexOf(line), 1);
    this.revision++;
  }

  /**
   * A storage unit is gone: its lines are marked `gone` and what they have not sent is cancelled (a line with nothing
   * sent goes). What is on its way still counts, and a done line stays until `clearDone`.
   */
  dropUnit(unit: number): void {
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i];
      if (l.unit !== unit) continue;
      l.gone = true;
      this.cancel(l.id);
    }
  }

  /** Drops the done lines (all aboard): the panel does when it opens. */
  clearDone(): void {
    const before = this.lines.length;
    for (let i = this.lines.length - 1; i >= 0; i--) if (this.lines[i].aboard >= this.lines[i].n) this.lines.splice(i, 1);
    if (this.lines.length !== before) this.revision++;
  }

  /** The lines not all aboard, in order. */
  open(): OrderLine[] {
    return this.lines.filter((l) => l.aboard < l.n);
  }

  get(id: number): OrderLine | null {
    for (let i = 0; i < this.lines.length; i++) if (this.lines[i].id === id) return this.lines[i];
    return null;
  }

  /** A unit's line for an item, or null. */
  find(unit: number, item: OrderItem): OrderLine | null {
    for (let i = 0; i < this.lines.length; i++) {
      const l = this.lines[i];
      if (l.unit === unit && sameOrderItem(l.item, item)) return l;
    }
    return null;
  }

  /**
   * The unit's line with the most unsent (the first of equals), passing `ok` when given (e.g. its unit still holds the
   * item); null when none has any unsent. Allocates nothing.
   */
  next(unit: number, ok: ((l: OrderLine) => boolean) | null = null): OrderLine | null {
    let best: OrderLine | null = null;
    for (let i = 0; i < this.lines.length; i++) {
      const l = this.lines[i];
      if (l.unit !== unit || l.n - l.sent <= 0 || (best && l.n - l.sent <= best.n - best.sent)) continue;
      if (ok && !ok(l)) continue;
      best = l;
    }
    return best;
  }

  /** One of a line's items went onto a belt to the port. One sent past a cancel (it was in the claw) is ordered after all. */
  onSent(id: number): void {
    const l = this.get(id);
    if (!l) return;
    l.sent++;
    if (l.sent > l.n) l.n = l.sent;
    this.revision++;
  }

  /** The port's arm took one of a line's items off its belt into the hold's keeping. */
  onArrived(id: number): void {
    const l = this.get(id);
    if (!l || l.aboard >= l.sent) return;
    l.aboard++;
    this.revision++;
  }

  /**
   * One of a line's items left the belts some other way (taken back, spilled, taken off by another arm): it is unsent.
   * A gone line's unit can't send it again, and a cancelled line's is not to, so it is no longer ordered either; such a
   * line left with nothing goes.
   */
  onLost(id: number): void {
    const l = this.get(id);
    if (!l || l.sent <= l.aboard) return;
    l.sent--;
    if (l.gone || l.cancelled) {
      l.n--;
      if (l.n === 0) this.lines.splice(this.lines.indexOf(l), 1);
    }
    this.revision++;
  }

  /** The mass ordered and not yet aboard, kg: each line's n − aboard times its item's kg (`kgOf`, the line's own by default). */
  pendingKg(kgOf: ((l: OrderLine) => number) | null = null): number {
    let kg = 0;
    for (let i = 0; i < this.lines.length; i++) {
      const l = this.lines[i];
      kg += (l.n - l.aboard) * (kgOf ? kgOf(l) : l.kg);
    }
    return kg;
  }

  toJSON(): OrdersJSON {
    return { nextId: this.nextId, lines: this.lines.map((l) => ({ ...l, item: { ...l.item } })) };
  }

  /** Rebuilds saved orders; throws 'Orders are corrupt' on anything wrong. */
  static fromJSON(j: unknown): Orders {
    const o = j as Partial<OrdersJSON> | null;
    if (!o || typeof o !== 'object' || !Number.isInteger(o.nextId) || (o.nextId as number) < 1 || !Array.isArray(o.lines)) throw bad();
    const out = new Orders(), nextId = o.nextId as number;
    const int = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
    for (const l of o.lines as Partial<OrderLine>[]) {
      const item = orderItemOf(l?.item);
      if (!l || !item || !int(l.id) || l.id < 1 || l.id >= nextId || out.get(l.id) || !int(l.unit) || !int(l.n) || !int(l.sent) || !int(l.aboard)) throw bad();
      if (l.n < 1 || l.sent > l.n || l.aboard > l.sent || typeof l.kg !== 'number' || !Number.isFinite(l.kg) || l.kg < 0) throw bad();
      if ((l.gone !== undefined && l.gone !== true) || (l.cancelled !== undefined && l.cancelled !== true) || out.find(l.unit, item)) throw bad();
      out.lines.push({
        id: l.id, unit: l.unit, item, n: l.n, sent: l.sent, aboard: l.aboard, kg: l.kg, ...(l.gone ? { gone: true } : {}), ...(l.cancelled ? { cancelled: true } : {}),
      });
    }
    out.nextId = nextId;
    return out;
  }
}
