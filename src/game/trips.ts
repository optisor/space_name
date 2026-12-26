import { rebuildCost, SHIPS, type Parts, type ShipId } from '../data/ships';
import { TUNING as T } from '../data/tuning';
import type { Fleet } from './fleet';
import type { Office } from './office';
import { credits } from './trade';

/** What the end of a trip touches (flight office design). */
export interface TripWorld { office: Office; fleet: Fleet }
/** What docking from a trip did: what to say. */
export interface Docked { notes: string[] }

/** cr a bent leg of a rented ship costs to mend. */
export const legCharge = (id: ShipId): number => Math.round(SHIPS[id].price * T.office.legMend);
/** cr a wrecked rented ship costs: what bringing it back would, a third of its price, parts and all. */
export const wreckCharge = (id: ShipId, parts: Readonly<Parts>): number => rebuildCost(id, parts);

/**
 * Docked from a trip, once per trip (null otherwise, and for going straight back without leaving the station's space):
 * wrecked rentals go back, the rest stand as the next flight's choice, and the next flight is to be paid. A wreck's
 * damage was owed when it crashed, while it was still rented.
 */
export function dockFromTrip(w: TripWorld): Docked | null {
  const o = w.office;
  if (!o.away) return null;
  if (o.near) {
    o.away = o.near = false;
    return null;
  }
  const notes: string[] = [];
  for (const s of w.fleet.list.filter((x) => x.wrecked && o.isRented(x.n))) {
    if (!w.fleet.remove(s.n)) continue;
    o.goBack(s.n);
    notes.push(`The wrecked ${SHIPS[s.id].name} went back to the flight office`);
  }
  o.backFromTrip();
  const owed = o.owed.reduce((s, l) => s + l.cr, 0);
  if (owed > 0) notes.push(`Owed for damage to rented craft: ${credits(owed)}`);
  notes.push('Pay for the next flight at the flight office');
  return { notes };
}
