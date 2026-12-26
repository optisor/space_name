import { HULL_IDS, HULLS, isHullId, SHIPS, type HullId, type ShipId } from '../data/ships';
import { TUNING as T } from '../data/tuning';
import type { Fleet } from './fleet';
import type { Market } from './market';

const O = T.office;

/** The ready-made flights the office rents (flight office design, "Renting"). */
export type PackId = 'start' | 'hauler' | 'freighter' | 'carrier';
/** A package: the mothership she is, and the landers that come with her. */
export interface Pack { name: string; her: HullId; landers: readonly ShipId[] }
export const PACKS: Readonly<Record<PackId, Pack>> = {
  start: { name: 'The start', her: 'standard', landers: ['basic'] },
  hauler: { name: 'Mothership and hauler', her: 'standard', landers: ['hauler'] },
  freighter: { name: 'Freighter and two haulers', her: 'freighter', landers: ['hauler', 'hauler'] },
  carrier: { name: 'Carrier, crew ship and two haulers', her: 'carrier', landers: ['crew', 'hauler', 'hauler'] },
};
export const PACK_IDS = Object.keys(PACKS) as PackId[];
/** cr a package rents for a trip: its parts' rents, a tenth less. */
export const packRent = (id: PackId): number =>
  Math.round((1 - O.packOff) * (HULLS[PACKS[id].her].rent + PACKS[id].landers.reduce((s, l) => s + SHIPS[l].rent, 0)));

export type LineKind = 'pack' | 'her' | 'lander' | 'fuel' | 'tanks' | 'damage';
/** One line of what a flight costs. */
export interface Line { kind: LineKind; text: string; cr: number }

/** kg of fuel in a lander tank: a basic lander's full tank. */
export const TANK_KG = T.fuelMaker.tankKg;
/** Whole lander tanks in `kg`; one short only by rounding counts. */
export const wholeTanks = (kg: number): number => Math.floor(kg / TANK_KG + 1e-6);
/** t: less than this of room in her tank is a full tank. */
export const LEAST_T = 0.5;

/** What a flight is priced from, as the session has it now: the hull she is, your shuttles, her tank. */
export interface FlightNow { hull: HullId; fleet: Fleet; her: { fuel: number; tank: number } }

/** Whether `have` holds every one of `want`, each as many times as it is there. */
const holdsAll = (have: readonly ShipId[], want: readonly ShipId[]): boolean => {
  const left = [...have];
  return want.every((id) => {
    const i = left.indexOf(id);
    if (i < 0) return false;
    left.splice(i, 1);
    return true;
  });
};

/**
 * The flight office's book (flight office design): what is rented and owed, the choice for the next flight, the lander
 * fuel aboard her, and whether the flight is paid. It owns nothing of the game's: the session asks it and does what it says.
 */
export class Office {
  /** The mothership that is yours, or null: whenever she is another, she is rented. */
  own: HullId | null = null;
  /** cr paid into the mothership that is yours: she trades in for no more. */
  herPaid = 0;
  /** The shuttles of the fleet that are rented, by number: they go back after each trip and are the next flight's choice. */
  rented: number[] = [];
  /** The package chosen; it is priced as one while all of it is chosen. */
  pack: PackId | null = null;
  /** Damage to rented craft, paid with the next flight. */
  owed: Line[] = [];
  /** kg of lander fuel in tanks aboard her. */
  landerKg = 0;
  /** The flight fills her tank to the brim; else `fuel` t. */
  full = true;
  fuel = 0;
  /** Lander tanks asked for the flight. */
  tanks = 0;
  /** This flight is paid: she may undock. */
  paid = false;
  /** Undocked and not back yet: a trip is under way. */
  away = false;
  /** Undocked and not yet out of the station's space: docking again from there is no trip. */
  near = false;

  isRented(n: number): boolean {
    return this.rented.includes(n);
  }
  /** Shuttle `n` of the fleet is rented from now on. */
  rentIn(n: number): void {
    if (!this.isRented(n)) this.rented.push(n);
  }
  /** Shuttle `n` is no longer rented: given back, or bought. */
  goBack(n: number): void {
    this.rented = this.rented.filter((x) => x !== n);
  }
  /** What kinds the rented shuttles that fly are. */
  rentedKinds(fleet: Fleet): ShipId[] {
    return fleet.list.filter((s) => !s.wrecked && this.isRented(s.n)).map((s) => s.id);
  }
  /** The package that is chosen and whole now: she is its hull and rented, and all its landers are rented. */
  packIn(hull: HullId, fleet: Fleet): PackId | null {
    const p = this.pack;
    if (!p || this.own === hull || PACKS[p].her !== hull) return null;
    return holdsAll(this.rentedKinds(fleet), PACKS[p].landers) ? p : null;
  }

  /** t of fuel the flight puts in her tank: up to the room there is. */
  fuelT(f: FlightNow): number {
    const room = Math.max(0, f.her.tank - f.her.fuel);
    if (room < LEAST_T) return 0;
    return this.full ? room : Math.min(this.fuel, room);
  }
  /** Asks for `t` of fuel in her tank, no more than there is room for; returns t asked. */
  setFuel(t: number, f: FlightNow): number {
    const room = Math.max(0, f.her.tank - f.her.fuel);
    t = Math.max(0, Math.min(room, t));
    this.full = t >= room - LEAST_T;
    this.fuel = t;
    return t;
  }
  /** The most lander tanks a flight asks for: up to `keepTanks` whole ones aboard. */
  get mostTanks(): number {
    return Math.max(0, O.keepTanks - wholeTanks(this.landerKg));
  }
  /** Asks for `n` lander tanks, no more than `mostTanks`; returns how many. More are bought for cash. */
  setTanks(n: number): number {
    this.tanks = Math.max(0, Math.min(Math.round(n), this.mostTanks));
    return this.tanks;
  }

  /** What the flight costs, line by line: the rents, her fuel, the lander tanks, what is owed. */
  lines(f: FlightNow): Line[] {
    const out: Line[] = [], singles = this.rentedKinds(f.fleet), p = this.packIn(f.hull, f.fleet);
    const rent = (kind: LineKind, name: string, cr: number) => out.push({ kind, text: `${name}, rented for this trip`, cr });
    if (p) {
      rent('pack', PACKS[p].name, packRent(p));
      for (const id of PACKS[p].landers) singles.splice(singles.indexOf(id), 1);
    } else if (this.own !== f.hull) rent('her', HULLS[f.hull].name, HULLS[f.hull].rent);
    for (const id of singles) rent('lander', SHIPS[id].name, SHIPS[id].rent);
    const t = this.fuelT(f), fuel = Math.round(t * O.fuel);
    if (fuel > 0) out.push({ kind: 'fuel', text: `${Math.round(t)} t of fuel for her tank`, cr: fuel });
    if (this.tanks > 0) out.push({ kind: 'tanks', text: `${this.tanks} lander tank${this.tanks === 1 ? '' : 's'}`, cr: this.tanks * O.tank });
    out.push(...this.owed);
    return out;
  }
  total(f: FlightNow): number {
    return this.lines(f).reduce((s, l) => s + l.cr, 0);
  }

  /**
   * Pays for the flight from money, all of it or nothing: the tanks go aboard and what was owed is cleared. Returns what
   * was paid and the t of fuel to put in her tank, or null when the money is short. Paid already, nothing more.
   */
  pay(market: Market, f: FlightNow): { cr: number; fuel: number } | null {
    if (this.paid) return { cr: 0, fuel: 0 };
    const cr = this.total(f), fuel = this.fuelT(f);
    if (cr > 0 && !market.pay(cr)) return null;
    this.landerKg += this.tanks * TANK_KG;
    this.tanks = 0;
    this.owed = [];
    this.paid = true;
    return { cr, fuel };
  }

  /** Damage to shuttle `n` is owed if it is rented: true when it is. Yours is yours to mend. */
  damaged(n: number, text: string, cr: number): boolean {
    if (!this.isRented(n)) return false;
    this.owed.push({ kind: 'damage', text, cr: Math.round(cr) });
    return true;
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
  /** She undocks: a trip begins, near the station until she leaves its space. */
  undock(): void {
    this.away = this.near = true;
  }
  /** Docked from a trip: the rentals went back and stand as the next flight's choice, to be paid for again. */
  backFromTrip(): void {
    this.away = this.near = false;
    this.paid = false;
    this.full = true;
    this.fuel = 0;
    this.tanks = this.mostTanks;
  }

  toJSON(): unknown {
    const { own, herPaid, rented, pack, owed, landerKg, full, fuel, tanks, paid, away, near } = this;
    return { own, herPaid, rented, pack, owed, landerKg, full, fuel, tanks, paid, away, near };
  }

  static fromJSON(j: unknown): Office {
    const bad = () => new Error('Office is corrupt'), o = j as Record<string, unknown> | null;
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
    const list = (v: unknown): unknown[] => {
      if (!Array.isArray(v)) throw bad();
      return v;
    };
    if (!o || typeof o !== 'object') throw bad();
    const f = new Office();
    if (o.own !== null && !isHullId(o.own)) throw bad();
    f.own = o.own as HullId | null;
    if (o.pack !== null && !PACK_IDS.includes(o.pack as PackId)) throw bad();
    f.pack = o.pack as PackId | null;
    f.herPaid = cr(o.herPaid);
    f.rented = list(o.rented).map(whole);
    f.owed = list(o.owed).map((v) => {
      const x = v as { kind?: unknown; text?: unknown; cr?: unknown } | null;
      if (x?.kind !== 'damage' || typeof x.text !== 'string') throw bad();
      return { kind: 'damage' as const, text: x.text, cr: cr(x.cr) };
    });
    f.landerKg = cr(o.landerKg);
    f.full = yes(o.full);
    f.fuel = cr(o.fuel);
    f.tanks = whole(o.tanks);
    f.paid = yes(o.paid);
    f.away = yes(o.away);
    f.near = yes(o.near);
    return f;
  }

  /** A new journey: the start package rented, `n` its basic lander, and its first flight paid for it (flight office design). */
  static start(n: number): Office {
    const o = new Office();
    o.rentIn(n);
    o.pack = 'start';
    o.landerKg = O.startTanks * TANK_KG;
    o.paid = true;
    return o;
  }
  /** A journey from before leasing: she (`own`) and its shuttles are yours. `away`: it is on a trip, which went paid. */
  static owner(own: HullId, away: boolean): Office {
    const o = new Office();
    o.own = own;
    o.landerKg = O.startTanks * TANK_KG;
    o.away = o.paid = away;
    o.tanks = away ? 0 : o.mostTanks;
    return o;
  }
  /**
   * A journey from the leasing build, from its lender's JSON (flight office design, "Saves"): leases to own are yours,
   * debt and misses go, the bill goes. Rented shuttles still in the fleet (`fleetNs`) stay rented as the next flight's
   * choice; she is yours unless rented. `away`: on a trip, which went paid.
   */
  static fromLender(j: unknown, hull: HullId, fleetNs: readonly number[], away: boolean): Office {
    const bad = () => new Error('Office is corrupt'), l = j as { contracts?: unknown; landerKg?: unknown; herPaid?: unknown } | null;
    if (!l || !Array.isArray(l.contracts)) throw bad();
    const o = Office.owner(hull, away);
    o.landerKg = typeof l.landerKg === 'number' && l.landerKg >= 0 ? l.landerKg : o.landerKg;
    o.herPaid = typeof l.herPaid === 'number' && l.herPaid >= 0 ? l.herPaid : 0;
    for (const k of l.contracts as { how?: unknown; parts?: { craft?: { kind?: unknown; n?: unknown } }[] }[]) {
      if (k?.how !== 'rented' || !Array.isArray(k.parts)) continue;
      for (const p of k.parts) {
        if (p.craft?.kind === 'her') o.own = null;
        else if (p.craft?.kind === 'shuttle' && typeof p.craft.n === 'number' && fleetNs.includes(p.craft.n)) o.rentIn(p.craft.n);
      }
    }
    if (o.own === null) o.herPaid = 0;
    o.tanks = away ? 0 : o.mostTanks;
    return o;
  }
}

/** Why a journey ends at the office or on docking (flight office design, "The end"). */
export const OUT_OF_MONEY = 'Out of money: no flight can be paid for.';

/** The lander that rents for least. */
export const cheapestLander = (): ShipId => (Object.keys(SHIPS) as ShipId[]).reduce((a, b) => (SHIPS[b].rent < SHIPS[a].rent ? b : a));

/**
 * cr of the cheapest flight there is from here: her and a lander, each yours or the cheapest to rent (the start package
 * when both are rented), fuel for a round trip to the nearest world over what is in her tank, a lander tank unless one is
 * aboard, and what is owed.
 */
export const cheapestFlight = (o: Office, f: FlightNow): number => {
  const herRent = o.own !== null ? 0 : Math.min(...HULL_IDS.map((h) => HULLS[h].rent));
  const landerRent = f.fleet.whole.some((s) => !o.isRented(s.n)) ? 0 : SHIPS[cheapestLander()].rent;
  const craft = herRent > 0 && landerRent > 0 ? Math.min(herRent + landerRent, packRent('start')) : herRent + landerRent;
  const fuel = Math.round(Math.max(0, O.leastFuel - f.her.fuel) * O.fuel), tank = wholeTanks(o.landerKg) >= 1 ? 0 : O.tank;
  return craft + fuel + tank + o.owed.reduce((s, l) => s + l.cr, 0);
};
/** Whether the journey is over: money and all you may sell (`worth`) do not pay for the cheapest flight. */
export const cannotFly = (o: Office, f: FlightNow, money: number, worth: number): boolean => money + worth + 1e-6 < cheapestFlight(o, f);

/**
 * The only shuttle that flew is wrecked far from home: the office sends the cheapest lander, rented for the rest of the
 * trip (its rent is paid now, by the caller). It comes whatever places her bay has; null only if the fleet gives none.
 */
export const rescue = (o: Office, fleet: Fleet): { n: number; cr: number } | null => {
  const id = cheapestLander(), s = fleet.take(id, Infinity);
  if (!s) return null;
  fleet.active = s.n;
  o.rentIn(s.n);
  return { n: s.n, cr: SHIPS[id].rent };
};

/** The corner line in the bay (flight office design): whether the next flight is paid. Nothing on the planet. */
export interface FlightLine { text: string; paid: boolean }
export const flightLine = (o: Office, due: number): FlightLine =>
  o.paid || due <= 0 ? { text: 'Flight paid', paid: true } : { text: 'Pay for the flight at the office', paid: false };
