import { rebuildCost, SHIPS, type Parts, type ShipId } from '../data/ships';
import type { Cargo } from './cargo';
import type { Fleet } from './fleet';
import { TUNING as T } from '../data/tuning';
import { sameCraft, wholeTanks, type Lender } from './lender';
import type { Market } from './market';
import { credits } from './trade';

/** What the end of a trip touches (leasing design, "The bill"). */
export interface TripWorld {
  lender: Lender;
  market: Market;
  fleet: Fleet;
  /** Her hold, the lander's hold and the storehouse, in that order: what the lender may take. */
  cargo: readonly Cargo[];
  clock: number;
  /** t in her tank as she docks, and t it takes. */
  her: { fuel: number; tank: number };
}
/** What docking from a trip did: what to say, t of fuel the station put in her tank, and whether the lender took her; `warn`: it took cargo. */
export interface Docked { notes: string[]; fuel: number; lost: boolean; warn: boolean }

export const LENDER_TOOK = 'The lender took the mothership.';
const SIGNED = 'You signed the lease to own for her and the basic lander';

/** cr a bent leg of a rented ship costs to mend. */
export const legCharge = (id: ShipId): number => Math.round(SHIPS[id].price * T.lease.legMend);
/** cr a wrecked rented ship costs: what bringing it back would, a third of its price, parts and all. */
export const wreckCharge = (id: ShipId, parts: Readonly<Parts>): number => rebuildCost(id, parts);

/**
 * The basic lander a journey began with: the first basic one, or the first of all, of those `free` (in no contract);
 * null when none is.
 */
export const firstLander = (f: Fleet, free: (n: number) => boolean = () => true): number | null => {
  const mine = f.list.filter((s) => free(s.n)).sort((a, b) => a.n - b.n);
  return (mine.find((s) => s.id === 'basic') ?? mine[0])?.n ?? null;
};

/**
 * Docked from a trip, once per trip (null otherwise, and for going straight back without leaving the station's space): after a miss the lender takes cargo; three misses with the debt
 * standing and it takes her; else the bill is drawn up, and a journey from before leasing signs.
 */
export function dockFromTrip(w: TripWorld): Docked | null {
  const l = w.lender;
  if (!l.away) return null;
  if (l.near) {
    l.away = l.near = false;
    return null;
  }
  const notes: string[] = [];
  let warn = false;
  if (l.seizeNext) {
    const cr = l.seize(w.cargo, w.market, w.clock);
    if (cr > 0) notes.push(`The lender took cargo worth ${credits(cr)} to them against the debt`);
    warn = cr > 0;
  }
  // The lender would take her: what money you have goes to the debt first, so it never takes her while you could pay.
  if (l.lost) {
    const cr = l.payDebt(w.market);
    if (cr > 0) notes.push(`Your money paid ${credits(cr)} of the debt`);
  }
  if (l.lost) {
    l.away = false;
    return { notes, fuel: 0, lost: true, warn: true };
  }
  // The station fills her on docking and tops the lander tanks up, and puts both on the bill.
  const tanks = Math.max(0, T.lease.keepTanks - wholeTanks(l.landerKg));
  const room = Math.max(0, w.her.tank - w.her.fuel), fresh = !l.signed, owned = l.drawUp({ had: w.her.fuel, room, t: room }, tanks);
  if (fresh) {
    l.sign(firstLander(w.fleet, (n) => !l.contractOf({ kind: 'shuttle', n })));
    notes.push(SIGNED);
  }
  // A wrecked rental goes back to the lender on this bill, which has its fee: released only now, so that it does.
  for (const s of w.fleet.list.filter((x) => x.wrecked && l.holding({ kind: 'shuttle', n: x.n }) === 'rented')) {
    const c = { kind: 'shuttle', n: s.n } as const, name = l.contractOf(c)?.parts.find((p) => sameCraft(p.craft, c))?.name ?? SHIPS[s.id].name;
    if (!w.fleet.remove(s.n)) continue;
    l.release(c);
    notes.push(`The wrecked ${name} went back to the lender`);
  }
  if (owned.length) notes.push(`${owned.join(' and ')} ${owned.length > 1 ? 'are' : 'is'} yours now`);
  if (Math.round(l.bill!.fuel.t) > 0) notes.push(`${Math.round(l.bill!.fuel.t)} t of fuel put in`);
  notes.push(l.due > 0 ? `The bill: ${credits(l.due)}, due before you undock` : 'Nothing to pay the lender');
  return { notes, fuel: l.bill!.fuel.t, lost: false, warn };
}
