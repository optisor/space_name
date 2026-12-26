import { TUNING as T } from '../data/tuning';
import type { Cargo } from './cargo';
import type { Market } from './market';
import { STORE_ORES } from './oreNames';
import { credits, raise, sellWare, waresIn } from './trade';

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
 * tanks bought; `paid`: cr paid toward it; `her`: cr of her lease to own fee on it not paid yet.
 */
export interface Bill { lines: Line[]; paid: number; fuel: { had: number; room: number; t: number }; tanks: number; her: number }

/** kg of fuel in a lander tank: a basic lander's full tank. */
export const TANK_KG = T.fuelMaker.tankKg;
/** Whole lander tanks in `kg`; one short only by rounding counts. */
export const wholeTanks = (kg: number): number => Math.floor(kg / TANK_KG + 1e-6);
const ORDER: readonly LineKind[] = ['fee', 'fuel', 'tanks', 'damage', 'interest', 'debt'];
/** cr: money comes in fractions, and less than this left owing counts as paid and is written off. */
const SPARE = 1;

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
  /** Undocked and not yet out of the station's space: docking again from there is no trip. */
  near = false;
  /** The start's contract is signed; a journey from before leasing signs at its next dock. */
  signed = true;
  /** A payment was missed: at the next dock the lender takes cargo. */
  seizeNext = false;
  /** Damage to rented craft on this trip, for the next bill. */
  charges: Line[] = [];
  /** kg of lander fuel in tanks aboard her. */
  landerKg = 0;
  /** cr paid into the mothership you have, as a lease to own or her price: she trades in for no more. */
  herPaid = 0;
  /** cr of her lease to own fees left unpaid and now in the debt: paid into her once the debt is cleared. */
  herOwed = 0;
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

  /**
   * The start's lease to own, for her and the basic lander `landerN` (null: no lander to sign for). A craft already
   * under contract stays in its own and is left out; with neither left, nothing new is signed.
   */
  sign(landerN: number | null): void {
    const parts: Part[] = [{ craft: { kind: 'her' }, name: 'The mothership', fee: L.start.her }];
    if (landerN !== null) parts.push({ craft: { kind: 'shuttle', n: landerN }, name: 'Basic lander', fee: L.start.lander });
    const free = parts.filter((p) => !this.contractOf(p.craft));
    if (free.length) this.contracts.push({ id: this.next++, how: 'leaseToOwn', left: L.start.trips, of: L.start.trips, parts: free });
    this.signed = true;
  }

  holding(c: Craft): Holding {
    return this.contractOf(c)?.how ?? 'owned';
  }
  contractOf(c: Craft): Contract | undefined {
    return this.contracts.find((k) => k.parts.some((p) => sameCraft(p.craft, c)));
  }

  /**
   * A new contract for one craft: rented, or leased to own over `trips`. Throws for a craft still under contract
   * (`release` it first), and for a lease to own without its trips.
   */
  take(c: Craft, name: string, how: How, fee: number, trips = 0): Contract {
    if (this.contractOf(c)) throw new Error(`${name} is already under contract`);
    if (how === 'leaseToOwn' && !(Number.isInteger(trips) && trips > 0)) throw new Error(`A lease to own for ${name} needs its trips`);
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

  /** She is another now, `paid` cr paid for her: nothing paid or owed on the one before counts. */
  newHer(paid: number): void {
    this.herPaid = paid;
    this.herOwed = 0;
    if (this.bill) this.bill.her = 0;
  }

  /** cr the fees of one trip come to. */
  get fees(): number {
    return this.contracts.reduce((s, k) => s + k.parts.reduce((t, p) => t + p.fee, 0), 0);
  }

  /**
   * Back at the station from a trip: the bill for it, with `fuel.t` of fuel and `tanks` lander tanks put on it. Returns
   * the names of what a lease to own made yours. At the dock `seize` must run before this: run after it, the bill would
   * still ask interest and a part of a debt the cargo has already paid.
   */
  drawUp(fuel: { had: number; room: number; t: number }, tanks: number): string[] {
    const lines: Line[] = [], owned: string[] = [];
    for (const k of this.contracts) for (const p of k.parts) lines.push({ kind: 'fee', text: k.how === 'rented' ? `${p.name}, rented` : `${p.name}, trip ${k.of - k.left + 1} of ${k.of}`, cr: p.fee });
    const her = this.contracts.filter((k) => k.how === 'leaseToOwn').flatMap((k) => k.parts).reduce((s, p) => s + (p.craft.kind === 'her' ? p.fee : 0), 0);
    for (const k of this.contracts) if (k.how === 'leaseToOwn' && --k.left <= 0) owned.push(...k.parts.map((p) => p.name));
    this.contracts = this.contracts.filter((k) => k.how === 'rented' || k.left > 0);
    lines.push(...this.charges);
    this.charges = [];
    if (this.debt > 1e-6) {
      const interest = Math.round(this.debt * L.interest);
      if (interest > 0) lines.push({ kind: 'interest', text: `Interest on ${credits(this.debt)}`, cr: interest });
      lines.push({ kind: 'debt', text: `Toward the debt of ${credits(this.debt)}`, cr: this.asked() });
    }
    this.bill = { lines, paid: 0, fuel: { ...fuel, t: 0 }, tanks: 0, her };
    this.away = false;
    this.setFuel(fuel.t);
    this.setTanks(tanks);
    return owned;
  }

  /** Fills a shuttle's tank, `share` full now, from the lander tanks aboard; `tankKg`: kg its full tank takes. Returns its share. */
  fill(share: number, tankKg: number): number {
    const kg = Math.min(this.landerKg, Math.max(0, (1 - share) * tankKg));
    this.landerKg -= kg;
    return Math.min(1, share + kg / tankKg);
  }
  /** What is in a shuttle's tank goes back into the tanks aboard: it is put away, or another flies. */
  drain(share: number, tankKg: number): void {
    this.landerKg += Math.max(0, share) * tankKg;
  }

  /** Asks for `t` of fuel in her tank, no more than there was room for; only before paying. Returns t put in. */
  setFuel(t: number): number {
    const b = this.bill;
    if (!b || b.paid > 0) return b?.fuel.t ?? 0;
    b.fuel.t = Math.max(0, Math.min(b.fuel.room, t));
    this.line('fuel', `${Math.round(b.fuel.t)} t of fuel for her tank`, b.fuel.t * L.fuel);
    return b.fuel.t;
  }

  /** The most lander tanks the open bill may ask for: up to `keepTanks` whole ones aboard, with those there were before. */
  get mostTanks(): number {
    const b = this.bill;
    return b ? Math.max(0, L.keepTanks - wholeTanks(this.landerKg - b.tanks * TANK_KG)) : 0;
  }

  /**
   * Asks for `n` lander tanks, none fewer than are still aboard of those bought and no more than `mostTanks`; only before
   * paying. Returns how many. More are bought for cash once the bill is paid.
   */
  setTanks(n: number): number {
    const b = this.bill;
    if (!b || b.paid > 0) return b?.tanks ?? 0;
    n = Math.max(0, Math.min(Math.round(n), this.mostTanks), b.tanks - wholeTanks(this.landerKg));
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
    const left = this.bill ? this.total - this.bill.paid : 0;
    return left < SPARE ? 0 : left;
  }

  /** Pays what money there is toward the bill, her fee first; returns cr paid. */
  pay(market: Market): number {
    const cr = Math.min(this.due, market.money);
    if (!(cr > 0) || !market.pay(cr)) return 0;
    const b = this.bill!, her = Math.min(cr, b.her);
    b.paid += cr;
    b.her -= her;
    this.herPaid += her;
    return cr;
  }

  /**
   * Whether you must pay before you go: something is due and `money` with `worth`, cr the cargo you may sell would bring,
   * covers it. Only when they cannot may you go without paying (leasing design, "The bill").
   */
  mustPay(money: number, worth: number): boolean {
    const due = this.due;
    return due > 0 && money + worth >= due;
  }

  /** Pays what money there is toward the debt, no more than it is; a cleared debt ends the misses. Returns cr paid. */
  payDebt(market: Market): number {
    const cr = Math.min(this.debt, market.money);
    if (!(cr > 0) || !market.pay(cr)) return 0;
    this.debt -= cr;
    if (this.debt < SPARE) this.clear();
    return cr;
  }

  /** cr of the debt a bill asks back: a part, at least `debtLeast`, all of a small one. */
  private asked(): number {
    return Math.min(Math.ceil(this.debt), Math.max(L.debtLeast, Math.ceil(this.debt * L.debtPart)));
  }

  /** What the next bill comes to before her fuel, the lander tanks and damage. */
  get coming(): number {
    return this.fees + (this.debt > 1e-6 ? Math.round(this.debt * L.interest) + this.asked() : 0);
  }

  /** Three misses in a row and the debt still there: the lender takes her. */
  get lost(): boolean {
    return this.misses >= L.misses && this.debt > 1e-6;
  }

  /**
   * After a miss, at the dock: the lender takes cargo from these stores, in turn, and sells it at a share of the day's
   * price against the debt, no more than covers it. What a last lump brings over the debt is yours. Returns cr it brought.
   * Run it before `drawUp`.
   */
  seize(cargo: readonly Cargo[], market: Market, clock: number): number {
    this.seizeNext = false;
    let cr = 0;
    for (const c of cargo) for (let i = c.stacks.length - 1; i >= 0 && this.debt - cr >= SPARE; i--) {
      // The stack may be gone once taken: its item is kept first.
      const s = c.stacks[i], item = s.item, each = market.quoteFlat(item, s.kg / s.count, clock, STORE_ORES) * L.seize;
      if (!(each > 0)) continue;
      const kg = c.takeAt(i, Math.min(s.count, Math.floor((this.debt - cr - SPARE) / each) + 1));
      cr += market.quoteFlat(item, kg, clock, STORE_ORES) * L.seize;
    }
    market.money += Math.max(0, cr - this.debt);
    this.debt = Math.max(0, this.debt - cr);
    if (this.debt < SPARE) this.clear();
    return cr;
  }

  /**
   * Undocks: a trip begins. What is unpaid of the bill becomes debt; returns whether that was a missed payment. It does
   * not ask whether you may go: the session does, with `mustPay`.
   */
  undock(): boolean {
    const b = this.bill;
    this.bill = null;
    this.away = true;
    if (!b) return false;
    // Payments go to the trip's own charges first, then to the part of the debt.
    const sum = this.sumOf(b), part = b.lines.find((l) => l.kind === 'debt')?.cr ?? 0, owed = sum - part;
    const missed = sum - b.paid >= SPARE, paid = missed ? b.paid : sum;
    this.debt = Math.max(0, this.debt - Math.max(0, paid - owed) + Math.max(0, owed - paid));
    if (missed) {
      this.misses++;
      this.seizeNext = true;
    } else this.misses = 0;
    // Her fee still unpaid went into the debt; what was written off under 1 cr counts as paid.
    if (missed) this.herOwed += b.her;
    else this.herPaid += b.her;
    if (this.debt < SPARE) {
      this.clear();
      this.seizeNext = false;
    }
    return missed;
  }

  /** The debt is gone, and with it what was owed on her. */
  private clear(): void {
    this.debt = 0;
    this.misses = 0;
    this.herPaid += this.herOwed;
    this.herOwed = 0;
  }

  toJSON(): unknown {
    const { contracts, debt, misses, bill, away, near, signed, seizeNext, charges, landerKg, herPaid, herOwed, next } = this;
    return { contracts, debt, misses, bill, away, near, signed, seizeNext, charges, landerKg, herPaid, herOwed, next };
  }

  static fromJSON(j: unknown): Lender {
    const bad = () => new Error('Lender is corrupt'), o = j as Record<string, unknown> | null;
    const cr = (v: unknown): number => {
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw bad();
      return v;
    };
    const whole = (v: unknown): number => {
      const n = cr(v);
      if (!Number.isInteger(n)) throw bad();
      return n;
    };
    const yes = (v: unknown): boolean => {
      if (typeof v !== 'boolean') throw bad();
      return v;
    };
    const text = (v: unknown): string => {
      if (typeof v !== 'string') throw bad();
      return v;
    };
    const craft = (v: unknown): Craft => {
      const c = v as { kind?: unknown; n?: unknown } | null;
      if (c?.kind === 'her') return { kind: 'her' };
      if (c?.kind === 'shuttle') return { kind: 'shuttle', n: whole(c.n) };
      throw bad();
    };
    const line = (v: unknown): Line => {
      const x = v as { kind?: unknown; text?: unknown; cr?: unknown } | null;
      if (!x || !ORDER.includes(x.kind as LineKind)) throw bad();
      return { kind: x.kind as LineKind, text: text(x.text), cr: cr(x.cr) };
    };
    const list = (v: unknown): unknown[] => {
      if (!Array.isArray(v)) throw bad();
      return v;
    };
    if (!o || typeof o !== 'object') throw bad();
    const l = new Lender();
    l.contracts = list(o.contracts).map((v) => {
      const k = v as Partial<Record<keyof Contract, unknown>> | null;
      if (!k || (k.how !== 'leaseToOwn' && k.how !== 'rented')) throw bad();
      const parts = list(k.parts).map((p) => {
        const q = p as { craft?: unknown; name?: unknown; fee?: unknown } | null;
        return { craft: craft(q?.craft), name: text(q?.name), fee: cr(q?.fee) };
      });
      if (!parts.length) throw bad();
      return { id: whole(k.id), how: k.how, parts, left: whole(k.left), of: whole(k.of) };
    });
    l.debt = cr(o.debt);
    l.misses = whole(o.misses);
    l.away = yes(o.away);
    l.near = yes(o.near ?? false);
    l.signed = yes(o.signed);
    l.seizeNext = yes(o.seizeNext);
    l.charges = list(o.charges).map(line);
    l.landerKg = cr(o.landerKg);
    l.herPaid = cr(o.herPaid ?? 0);
    l.herOwed = cr(o.herOwed ?? 0);
    l.next = whole(o.next);
    if (o.bill !== null) {
      const b = o.bill as { lines?: unknown; paid?: unknown; fuel?: { had?: unknown; room?: unknown; t?: unknown }; tanks?: unknown; her?: unknown } | null;
      if (!b || !b.fuel) throw bad();
      l.bill = { lines: list(b.lines).map(line), paid: cr(b.paid), fuel: { had: cr(b.fuel.had), room: cr(b.fuel.room), t: cr(b.fuel.t) }, tanks: whole(b.tanks), her: cr(b.her ?? 0) };
    }
    if (l.contracts.some((k) => k.id >= l.next)) throw bad();
    return l;
  }

  private sumOf(b: Bill): number {
    return b.lines.reduce((s, l) => s + l.cr, 0);
  }
}

/** Sells cargo at the day's price to have `need` cr, the dearest loads first; all of it when that would not do. Returns cr. */
export function cover(need: number, stores: readonly Cargo[], market: Market, clock: number): number {
  const got = raise(need, stores, market, clock);
  if (got !== null) return got;
  let cr = 0;
  for (const w of waresIn(stores, market, clock)) cr += sellWare(stores, w.item, w.count, market, clock);
  return cr;
}

/** The corner line (leasing design): the next bill and where it is due, or the bill due now; red after a miss. */
export function billLine(l: Lender, docked: boolean): { text: string; warn: boolean } | null {
  const warn = l.misses > 0, left = L.misses - l.misses;
  const miss = warn ? ` · missed ${l.misses}: ${left > 0 ? `${left} more and the lender takes her` : 'the lender takes her when you are back, unless the debt is cleared'}` : '';
  const debt = l.debt > 0 ? ` · debt ${credits(l.debt)}` : '';
  if (docked && l.bill) return { text: l.due > 0 ? `Bill due now: ${credits(l.due)}${debt}${miss}` : `Bill paid${debt}${miss}`, warn: warn || l.due > 0 };
  if (!l.signed) return { text: 'You sign the lease at your next dock', warn: false };
  if (!l.coming && !l.debt) return null;
  return { text: `Next bill ${credits(l.coming)} and fuel, due at the station${debt}${miss}`, warn };
}
