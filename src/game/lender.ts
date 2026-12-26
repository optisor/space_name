import { TUNING as T } from '../data/tuning';
import type { Market } from './market';

const L = T.lease;

/** What the lender can own: one of your shuttles by its number, or the mothership (leasing design). */
export type Craft = { kind: 'shuttle'; n: number } | { kind: 'her' };
/** How a craft is held: leased to own, or rented; one in no contract is your own. */
export type How = 'leaseToOwn' | 'rented';
export type Holding = How | 'owned';
/** One craft in a contract, and its fee a trip. */
export interface Part { craft: Craft; name: string; fee: number }
/** A contract with the lender: for a lease to own, `left` trips still to pay of `of`; a rental has 0 of 0 and never ends by itself. */
export interface Contract { id: number; how: How; parts: Part[]; left: number; of: number }
export type LineKind = 'fee' | 'fuel' | 'tanks' | 'damage' | 'interest' | 'debt';
export interface Line { kind: LineKind; text: string; cr: number }
/**
 * The bill drawn up on docking. `fuel`: t her tank had as she docked, t there was room for, and t put in; `tanks`: lander
 * tanks bought; `paid`: cr paid toward it.
 */
export interface Bill { lines: Line[]; paid: number; fuel: { had: number; room: number; t: number }; tanks: number }

/** kg of fuel in a lander tank: a basic lander's full tank. */
export const TANK_KG = T.fuelMaker.tankKg;
const ORDER: readonly LineKind[] = ['fee', 'fuel', 'tanks', 'damage', 'interest', 'debt'];

export const sameCraft = (a: Craft, b: Craft): boolean => a.kind === b.kind && (a.kind === 'her' || a.n === (b as { n: number }).n);

/**
 * The one lender (leasing design): what you lease and rent, the bill of each trip, the debt and the missed payments, and
 * the lander fuel kept aboard her. It owns nothing of the game's: the session asks it and does what it says.
 */
export class Lender {
  contracts: Contract[] = [];
  /** cr owed beyond the open bill. */
  debt = 0;
  /** Missed payments in a row. */
  misses = 0;
  /** The bill of the last trip, until you undock; null when none was drawn up. */
  bill: Bill | null = null;
  /** Undocked and not back yet: a trip is under way. */
  away = false;
  /** The start's contract is signed; a journey from before leasing signs at its next dock. */
  signed = true;
  /** A payment was missed: at the next dock the lender takes cargo. */
  seizeNext = false;
  /** Damage to rented craft on this trip, for the next bill. */
  charges: Line[] = [];
  /** kg of lander fuel in tanks aboard her. */
  landerKg = 0;
  private next = 1;

  /** A new journey: her and the basic lander `landerN` leased to own, and tanks for the first trip. */
  static start(landerN: number): Lender {
    const l = new Lender();
    l.sign(landerN);
    l.landerKg = L.startTanks * TANK_KG;
    return l;
  }

  /** A journey from before leasing: nothing signed yet; `away` when it is not docked now, so its next dock signs. */
  static present(away: boolean): Lender {
    const l = new Lender();
    l.signed = false;
    l.away = away;
    l.landerKg = L.startTanks * TANK_KG;
    return l;
  }

  /** The start's lease to own, for her and the basic lander `landerN`. */
  sign(landerN: number): void {
    this.contracts.push({
      id: this.next++, how: 'leaseToOwn', left: L.start.trips, of: L.start.trips,
      parts: [{ craft: { kind: 'her' }, name: 'The mothership', fee: L.start.her }, { craft: { kind: 'shuttle', n: landerN }, name: 'Basic lander', fee: L.start.lander }],
    });
    this.signed = true;
  }

  holding(c: Craft): Holding {
    return this.contractOf(c)?.how ?? 'owned';
  }
  contractOf(c: Craft): Contract | undefined {
    return this.contracts.find((k) => k.parts.some((p) => sameCraft(p.craft, c)));
  }

  /** A new contract for one craft: rented, or leased to own over `trips`. */
  take(c: Craft, name: string, how: How, fee: number, trips = 0): Contract {
    const n = how === 'rented' ? 0 : trips, k: Contract = { id: this.next++, how, parts: [{ craft: c, name, fee }], left: n, of: n };
    this.contracts.push(k);
    return k;
  }

  /** A craft goes out of its contract: handed back, its lease stopped, or bought outright. Nothing paid on it counts. */
  release(c: Craft): void {
    for (const k of this.contracts) k.parts = k.parts.filter((p) => !sameCraft(p.craft, c));
    this.contracts = this.contracts.filter((k) => k.parts.length > 0);
  }

  /** Damage done to a craft: on the next bill when it is rented. Returns whether it was. */
  damaged(c: Craft, text: string, cr: number): boolean {
    if (this.holding(c) !== 'rented') return false;
    this.charges.push({ kind: 'damage', text, cr: Math.round(cr) });
    return true;
  }

  /** cr the fees of one trip come to. */
  get fees(): number {
    return this.contracts.reduce((s, k) => s + k.parts.reduce((t, p) => t + p.fee, 0), 0);
  }

  /**
   * Back at the station from a trip: the bill for it, with `fuel.t` of fuel and `tanks` lander tanks put on it. Returns
   * the names of what a lease to own made yours.
   */
  drawUp(fuel: { had: number; room: number; t: number }, tanks: number): string[] {
    const lines: Line[] = [], owned: string[] = [];
    for (const k of this.contracts) for (const p of k.parts) lines.push({ kind: 'fee', text: k.how === 'rented' ? `${p.name}, rented` : `${p.name}, trip ${k.of - k.left + 1} of ${k.of}`, cr: p.fee });
    for (const k of this.contracts) if (k.how === 'leaseToOwn' && --k.left <= 0) owned.push(...k.parts.map((p) => p.name));
    this.contracts = this.contracts.filter((k) => k.how === 'rented' || k.left > 0);
    lines.push(...this.charges);
    this.charges = [];
    // Task 2 adds the interest and the part of the debt here.
    this.bill = { lines, paid: 0, fuel: { ...fuel, t: 0 }, tanks: 0 };
    this.away = false;
    this.setFuel(fuel.t);
    this.setTanks(tanks);
    return owned;
  }

  /** Asks for `t` of fuel in her tank, no more than there was room for; only before paying. Returns t put in. */
  setFuel(t: number): number {
    const b = this.bill;
    if (!b || b.paid > 0) return b?.fuel.t ?? 0;
    b.fuel.t = Math.max(0, Math.min(b.fuel.room, t));
    this.line('fuel', `${Math.round(b.fuel.t)} t of fuel for her tank`, b.fuel.t * L.fuel);
    return b.fuel.t;
  }

  /** Asks for `n` lander tanks, none fewer than are still aboard of those bought; only before paying. Returns how many. */
  setTanks(n: number): number {
    const b = this.bill;
    if (!b || b.paid > 0) return b?.tanks ?? 0;
    n = Math.max(0, Math.round(n), b.tanks - Math.floor(this.landerKg / TANK_KG));
    this.landerKg += (n - b.tanks) * TANK_KG;
    b.tanks = n;
    this.line('tanks', `${n} lander tank${n === 1 ? '' : 's'}`, n * L.tank);
    return n;
  }

  private line(kind: LineKind, text: string, cr: number): void {
    const b = this.bill!;
    b.lines = b.lines.filter((l) => l.kind !== kind);
    if (Math.round(cr) > 0) b.lines.push({ kind, text, cr: Math.round(cr) });
    b.lines.sort((a, c) => ORDER.indexOf(a.kind) - ORDER.indexOf(c.kind));
  }

  get total(): number {
    return this.bill ? this.bill.lines.reduce((s, l) => s + l.cr, 0) : 0;
  }
  /** cr still to pay before undocking. */
  get due(): number {
    return this.bill ? Math.max(0, this.total - this.bill.paid) : 0;
  }

  /** Pays what money there is toward the bill; returns cr paid. */
  pay(market: Market): number {
    const cr = Math.min(this.due, market.money);
    if (!(cr > 0) || !market.pay(cr)) return 0;
    this.bill!.paid += cr;
    return cr;
  }

  /**
   * Undocks: a trip begins. What is unpaid of the bill becomes debt (task 2); returns whether that was a missed payment.
   * You can always go.
   */
  undock(): boolean {
    const b = this.bill;
    this.bill = null;
    this.away = true;
    return !!b && b.paid + 1e-6 < this.sumOf(b);
  }

  private sumOf(b: Bill): number {
    return b.lines.reduce((s, l) => s + l.cr, 0);
  }
}
