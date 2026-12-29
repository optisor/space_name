import { herFrame, type HerSteps } from '../data/prices';
import { HULLS, NO_PARTS, SHIPS, shipSpec, type HullId, type Parts, type ShipId } from '../data/ships';
import { TUNING as T } from '../data/tuning';
import type { Fleet } from './fleet';
import type { Licences } from './licences';
import type { Market } from './market';
import { PACK_IDS, PACKS, packRent, type Office, type PackId } from './office';
import type { Offer } from './shop';
import { credits } from './trade';

/** What the flight office's clerk works with: the session's `Buyer` is one. */
export interface Desk {
  market: Market;
  fleet: Fleet;
  office: Office;
  /** What you may fly: nothing else is rented or sold (ship looks design). */
  licences: Licences;
  her: HerSteps;
  /** Which mothership she is: yours, or rented. */
  hull: HullId;
  /** Puts what the lander holds over `holdKg` into her stores; false when they have no room for all of it. */
  shed(holdKg: number): boolean;
}

/** Why nothing is chosen once the flight is paid; a lander may still be bought. */
export const PAID = 'The flight is paid: the choice is made until you are back';
const MUST_SHED = 'The next lander’s hold is too small for what is loaded, and her hold is full';
const placesOf = (d: Desk, hull: HullId): number => herFrame(d.her, hull).places;
/** Your own shuttles that fly. */
const ownWhole = (d: Desk) => d.fleet.whole.filter((s) => !d.office.isRented(s.n));

/** The packages the clerk offers: none while she is yours, nor one with a lander of a kind you own. */
export const packsOffered = (d: Desk): PackId[] => {
  if (d.office.own !== null) return [];
  const mine = new Set(ownWhole(d).map((s) => s.id));
  return PACK_IDS.filter((id) => !PACKS[id].landers.some((l) => mine.has(l)));
};

/**
 * Before landers go back: if the flying one is `going`, what it holds over `next`'s hold goes to her stores. `next` is
 * the lander that flies after it, with its parts. False (and no lander or office change) when her stores have no room.
 */
const makeRoom = (d: Desk, going: readonly number[], next: { id: ShipId; parts: Parts }): boolean =>
  !going.includes(d.fleet.flying.n) || d.shed(shipSpec(next.id, next.parts).holdKg);

/** A package for the next flight: her hull and its landers, in place of the rented ones. Paid with the flight. */
export function takePack(d: Desk, id: PackId): Offer {
  const P = PACKS[id], o = d.office, mine = ownWhole(d).length;
  const why = d.licences.refusal(P.her, ...P.landers) ?? (o.paid ? PAID : o.own !== null ? 'Your mothership flies: rent landers on their own'
    : !packsOffered(d).includes(id) ? 'You have one of its landers: rent the rest on their own'
    : o.pack === id && o.packIn(d.hull, d.fleet) === id ? 'It is your choice already'
    : mine + P.landers.length > placesOf(d, P.her) ? 'Her bay would be too small for your own landers' : null);
  const r: Offer = {
    name: P.name, about: `${HULLS[P.her].name} and ${P.landers.map((l) => SHIPS[l].name.toLowerCase()).join(', ')}, a tenth under their rents`, cost: packRent(id), why,
    done: `${P.name}: ${credits(packRent(id))} for the trip, paid with the flight`,
    buy() {
      if (r.why !== null) return false;
      const going = d.fleet.list.filter((s) => o.isRented(s.n)).map((s) => s.n);
      // Your own lander flies if you have one, else the package's first.
      if (!makeRoom(d, going, ownWhole(d)[0] ?? { id: P.landers[0], parts: NO_PARTS() })) {
        r.why = MUST_SHED;
        return false;
      }
      const came = P.landers.map((l) => d.fleet.take(l, Infinity)!);
      for (const s of came) o.rentIn(s.n);
      for (const n of going) {
        d.fleet.remove(n);
        o.goBack(n);
      }
      if (going.length && !ownWhole(d).some((s) => s.n === d.fleet.flying.n)) d.fleet.active = came[0].n;
      o.pack = id;
      d.hull = P.her;
      return true;
    },
  };
  return r;
}

/** A lander rented for the next flight, into a free place in her bay. */
export function rentLander(d: Desk, id: ShipId): Offer {
  const S = SHIPS[id], why = d.licences.refusal(id) ?? (d.office.paid ? PAID : d.fleet.whole.length >= placesOf(d, d.hull) ? 'No place left in her bay' : null);
  return {
    name: `${S.name}, rented`, about: `${S.about}. For one trip; damage to it is yours to pay`, cost: S.rent, why,
    done: `${S.name} rented: ${credits(S.rent)} for the trip, paid with the flight`,
    buy() {
      const s = why === null ? d.fleet.take(id, placesOf(d, d.hull)) : null;
      if (s) d.office.rentIn(s.n);
      return !!s;
    },
  };
}

/** A rented lander goes back before the flight; another must fly. */
export function giveBack(d: Desk, n: number): Offer {
  const s = d.fleet.get(n), o = d.office, other = d.fleet.whole.find((x) => x.n !== n);
  const why = o.paid ? PAID : !s || !o.isRented(n) ? 'It is yours' : !other ? 'You need a lander for the flight: rent another first' : null;
  const r: Offer = {
    name: `${s ? SHIPS[s.id].name : 'Lander'}: give it back`, about: 'No rent for it this trip', cost: 0, why, done: `${s ? SHIPS[s.id].name : 'Lander'} given back`,
    buy() {
      if (r.why !== null) return false;
      if (!makeRoom(d, [n], other!)) {
        r.why = MUST_SHED;
        return false;
      }
      if (!d.fleet.remove(n)) return false;
      o.goBack(n);
      return true;
    },
  };
  return r;
}

/** Her for the next flight: another mothership rented, or yours again. Yours stays at the station meanwhile. */
export function chooseHull(d: Desk, id: HullId): Offer {
  const H = HULLS[id], o = d.office, yours = o.own === id;
  const why = d.licences.refusal(id) ?? (o.paid ? PAID : id === d.hull ? 'She is this one' : d.fleet.whole.length > placesOf(d, id) ? 'Her bay would be too small for your landers' : null);
  return {
    name: yours ? `Your ${H.name}` : `${H.name}, rented`, about: H.about, cost: yours ? 0 : H.rent, why,
    done: yours ? `Your ${H.name} flies` : `${H.name} rented: ${credits(H.rent)} for the trip, paid with the flight`,
    buy() {
      if (why !== null) return false;
      d.hull = id;
      return true;
    },
  };
}

/** cr your mothership counts for when you buy another: a share of her price, never more than was paid into her. */
export const tradeIn = (hull: HullId, paid: number): number => Math.min(Math.round(HULLS[hull].price * T.office.tradeIn), Math.round(paid));

/** A mothership bought outright at her price; yours, if any, trades in (`tradeIn`), and what is over the price is paid back. */
export function buyHullOffer(d: Desk, id: HullId): Offer {
  const H = HULLS[id], o = d.office, worth = o.own === null ? 0 : tradeIn(o.own, o.herPaid);
  const cost = Math.max(0, H.price - worth), back = Math.max(0, worth - H.price);
  const why = d.licences.refusal(id) ?? (o.paid ? PAID : o.own === id ? 'She is yours' : d.fleet.whole.length > placesOf(d, id) ? 'Her bay would be too small for your landers'
    : d.market.money + 1e-6 < cost ? 'Not enough money' : null);
  return {
    name: `${H.name}: buy her`, about: H.about, cost, why,
    done: `${H.name} bought${worth ? `, yours counted for ${credits(worth)}` : ''}${back ? `, ${credits(back)} of it paid back to you` : ''}`,
    buy() {
      if (why !== null || !d.market.pay(cost)) return false;
      d.market.money += back;
      o.own = id;
      // The credit used counts as paid too: it was never more than was paid into the old one.
      o.herPaid = cost + Math.min(worth, H.price);
      d.hull = id;
      return true;
    },
  };
}

/** A rented lander bought outright at its full price; at any time, the flight paid or not: it just flies too. */
export function buyRentedOffer(d: Desk, n: number): Offer {
  const s = d.fleet.get(n), o = d.office, price = s ? SHIPS[s.id].price : 0;
  const why = !s || !o.isRented(n) ? 'It is yours' : s.wrecked ? 'It lies wrecked' : d.licences.refusal(s.id) ?? (d.market.money + 1e-6 < price ? 'Not enough money' : null);
  return {
    name: `${s ? SHIPS[s.id].name : 'Lander'}: buy it`, about: 'The full price; it is yours from now on', cost: price, why,
    buy() {
      if (why !== null || !d.market.pay(price)) return false;
      o.goBack(n);
      return true;
    },
  };
}
