import { ITEMS, type ItemId } from '../data/items';
import { BUILD_NAMES, type BuildKind } from '../data/modules';
import { ARM_NAMES, ARM_PRICES, ARM_SPEEDS, HER_PARTS, herFrame, ITEM_PRICES, JET_PRICES, MACHINE_PRICES, type ArmId, type ArmStep, type ArmSteps, type HerPart, type HerSteps, type Kit } from '../data/prices';
import { HULLS, partCost, PARTS, rebuildCost, SHIPS, shipSpec, type HullId, type PartId, type ShipId } from '../data/ships';
import type { Thing } from './bayPlan';
import type { Cargo } from './cargo';
import { isLaser, put } from './equipment';
import type { Fleet } from './fleet';
import type { Craft, Holding, Lender } from './lender';
import type { Market } from './market';
import { TUNING as T } from '../data/tuning';
import { credits } from './trade';

/** What the station's shop sells into: all of it is the journey's. */
export interface Buyer {
  market: Market;
  fleet: Fleet;
  /** The lender: what is rented and leased (leasing design). */
  lender: Lender;
  /** Machines to build with, wherever you go. */
  stock: Kit;
  her: HerSteps;
  /** Which mothership she is. */
  hull: HullId;
  jets: number;
  /** What was bought for each type of machine's arms. */
  arms: ArmSteps;
  /** Where gear goes, and a number for a new battery pack. */
  locker: Cargo;
  newPack(): number;
  /** Puts what the lander holds over `holdKg` into her stores; false when they have no room for all of it. */
  shed(holdKg: number): boolean;
}

/** Something there is to buy: `cost` null when there is no more of it to have, and why it cannot be bought now. */
export interface Offer {
  name: string; about: string; cost: number | null; why: string | null; buy(): boolean;
  /** What is said once it is done; else "<name> bought for <cost>". */
  done?: string;
}

const offer = (b: Buyer, name: string, about: string, cost: number | null, get: () => void, not: string | null = null): Offer => {
  const why = cost === null ? 'The best there is' : not ?? (b.market.money + 1e-6 < cost ? 'Not enough money' : null);
  return {
    name, about, cost, why, buy() {
      if (why !== null || !b.market.pay(cost!)) return false;
      get();
      return true;
    },
  };
};

export const places = (b: Pick<Buyer, 'her' | 'hull'>): number => herFrame(b.her, b.hull).places;

export function shipOffer(b: Pick<Buyer, 'fleet' | 'market' | 'her' | 'hull'>, id: ShipId): Offer {
  const s = SHIPS[id], why = b.fleet.buyRefusal(id, places(b), b.market);
  return { name: s.name, about: s.about, cost: s.price, why, buy: () => why === null && !!b.fleet.buy(id, places(b), b.market) };
}
const shuttle = (n: number): Craft => ({ kind: 'shuttle', n });
/** Why a wrecked rented one is neither brought back nor handed back here: the dock does it, with its fee on the bill. */
const GOES_BACK = 'It goes back to the lender on the next bill';
const noPlace = (b: Buyer): string | null => (b.fleet.whole.length >= places(b) ? 'No place left in her bay' : null);

export function rentOffer(b: Buyer, id: ShipId): Offer {
  const s = SHIPS[id], why = noPlace(b);
  return {
    name: `${s.name}, rented`, about: 'A fee each trip, on the bill. Hand it back at the station any time; damage to it is yours to pay', cost: s.rent, why, done: `${s.name} rented: ${credits(s.rent)} a trip, on the bill`,
    buy() {
      const got = why === null ? b.fleet.take(id, places(b)) : null;
      if (got) b.lender.take(shuttle(got.n), s.name, 'rented', s.rent);
      return !!got;
    },
  };
}
export function leaseOffer(b: Buyer, id: ShipId): Offer {
  const s = SHIPS[id], [fee, trips] = s.lease, why = noPlace(b);
  return {
    name: `${s.name}, leased to own`, about: `${credits(fee)} a trip for ${trips} trips, then it is yours. Stopping hands it back, and nothing paid counts`, cost: fee, why, done: `${s.name} leased to own: ${credits(fee)} a trip for ${trips} trips`,
    buy() {
      const got = why === null ? b.fleet.take(id, places(b)) : null;
      if (got) b.lender.take(shuttle(got.n), s.name, 'leaseToOwn', fee, trips);
      return !!got;
    },
  };
}
/** A rented one goes back, or a lease to own stops. The bill already drawn up keeps its fee. */
export function handBackOffer(b: Buyer, n: number): Offer {
  const s = b.fleet.get(n)!, name = SHIPS[s.id].name, how = b.lender.holding(shuttle(n));
  const why = how === 'owned' ? 'It is yours: nothing to hand back' : how === 'rented' && s.wrecked ? GOES_BACK : b.fleet.whole.some((x) => x.n !== n) ? null : 'You need a shuttle that flies';
  const o: Offer = {
    name: `${name}: ${how === 'rented' ? 'hand it back' : 'stop the lease'}`, about: how === 'rented' ? 'No more fees from the next trip' : 'It goes back; nothing paid on it counts', cost: 0, why,
    done: `${name} handed back to the lender`,
    buy() {
      if (o.why !== null) return false;
      // The one that flies goes: what is loaded must fit the one that flies next (`Fleet.remove` takes the first whole one).
      const next = b.fleet.flying.n === n ? b.fleet.whole.find((x) => x.n !== n)! : null;
      if (next && !b.shed(shipSpec(next.id, next.parts).holdKg)) {
        o.why = 'The next shuttle’s hold is too small for what is loaded, and her hold is full';
        return false;
      }
      if (!b.fleet.remove(n)) return false;
      b.lender.release(shuttle(n));
      return true;
    },
  };
  return o;
}
export function buyOutOffer(b: Buyer, n: number): Offer {
  const s = b.fleet.get(n)!, price = SHIPS[s.id].price, how = b.lender.holding(shuttle(n));
  const why = how === 'owned' ? 'It is yours' : s.wrecked ? 'It lies wrecked' : b.market.money + 1e-6 < price ? 'Not enough money' : null;
  return {
    name: `${SHIPS[s.id].name}: buy it outright`, about: 'The full price, whatever was paid on it', cost: price, why,
    buy() {
      if (why !== null || !b.market.pay(price)) return false;
      b.lender.release(shuttle(n));
      return true;
    },
  };
}
/** Why she can be neither traded nor bought out yet: in no contract before the start is signed, she is not yet yours. */
const SIGN_FIRST = 'Sign for her first: at your next docking';
/** cr your owned mothership counts for when you take another: a share of her price, never more than was paid into her. */
export const tradeIn = (hull: HullId, paid: number): number => Math.min(Math.round(HULLS[hull].price * T.lease.tradeIn), Math.round(paid));
/**
 * Her as another mothership (leasing design): rented, leased to own, or bought. Yours goes back: nothing paid on a
 * contract counts. An owned one trades in (`tradeIn`): off the price when buying, what is over it paid back; else paid
 * to you. A bill already drawn up keeps her old fee; the new one is on the next.
 */
export function hullOffer(b: Buyer, id: HullId, how: Holding): Offer {
  const H = HULLS[id], cur = b.hull, worth = b.lender.holding({ kind: 'her' }) === 'owned' ? tradeIn(cur, b.lender.herPaid) : 0;
  const cost = how === 'owned' ? Math.max(0, H.price - worth) : how === 'rented' ? H.rent : H.lease[0];
  const back = how === 'owned' ? Math.max(0, worth - H.price) : worth;
  // Signing after a trade would lease her a second time.
  const why = id === cur ? (b.lender.signed && b.lender.holding({ kind: 'her' }) !== 'owned' ? 'She is this one: 3 buys her outright' : 'She is this one') : !b.lender.signed ? SIGN_FIRST
    : b.fleet.whole.length > herFrame(b.her, id).places ? 'Her bay would be too small for your shuttles' : how === 'owned' && b.market.money + 1e-6 < cost ? 'Not enough money' : null;
  const name = how === 'owned' ? H.name : `${H.name}, ${how === 'rented' ? 'rented' : 'leased to own'}`, counted = worth ? `yours counted for ${credits(worth)}` : '';
  return {
    name, about: H.about, cost, why,
    done: how === 'owned' ? `${H.name} bought${counted && `, ${counted}`}${back ? `, ${credits(back)} of it paid back to you` : ''}` : `${name}: ${credits(cost)} a trip${counted && `; ${counted}, paid to you`}`,
    buy() {
      if (why !== null || (how === 'owned' && !b.market.pay(cost))) return false;
      b.lender.release({ kind: 'her' });
      if (how !== 'owned') b.lender.take({ kind: 'her' }, H.name, how, cost, how === 'leaseToOwn' ? H.lease[1] : 0);
      // The credit used counts as paid too: it was never more than was paid into the old one.
      b.lender.newHer(how === 'owned' ? cost + Math.min(worth, H.price) : 0);
      b.market.money += back;
      b.hull = id;
      return true;
    },
  };
}
/** Her as she is, rented or leased, made yours at her hull's price; her part of a contract ends, the rest of it goes on. */
export function buyOutHerOffer(b: Buyer): Offer {
  const H = HULLS[b.hull], why = !b.lender.signed ? SIGN_FIRST : b.lender.holding({ kind: 'her' }) === 'owned' ? 'She is yours' : b.market.money + 1e-6 < H.price ? 'Not enough money' : null;
  return {
    name: `${H.name}: buy her outright`, about: 'The full price, whatever was paid on her', cost: H.price, why, done: `${H.name} bought: she is yours`,
    buy() {
      if (why !== null || !b.market.pay(H.price)) return false;
      b.lender.release({ kind: 'her' });
      b.lender.herPaid += H.price;
      return true;
    },
  };
}
/** What keys 1, 2 and 3 do at a thing: rent, lease to own, buy (a shuttle for sale, or a mothership; on your own mothership, buy her outright); for one of yours, hand back or stop the lease, and buy outright. */
export function termsOf(b: Buyer, t: Thing): (Offer | null)[] {
  // The one she is: buying her out, unless she is yours already. Before signing she is in no contract either.
  if (t.kind === 'hull' && t.id === b.hull && (!b.lender.signed || b.lender.holding({ kind: 'her' }) !== 'owned')) return [null, null, buyOutHerOffer(b)];
  if (t.kind === 'hull') return [hullOffer(b, t.id, 'rented'), hullOffer(b, t.id, 'leaseToOwn'), hullOffer(b, t.id, 'owned')];
  if (t.kind === 'sale') return [rentOffer(b, t.id), leaseOffer(b, t.id), shipOffer(b, t.id)];
  if (t.kind === 'mine' && !t.part && b.fleet.get(t.n) && b.lender.holding(shuttle(t.n)) !== 'owned') return [handBackOffer(b, t.n), null, buyOutOffer(b, t.n)];
  return [null, null, null];
}
/** The next step of a part of your shuttle `n`. */
export function partOffer(b: Buyer, n: number, part: PartId): Offer {
  const s = b.fleet.get(n)!, p = PARTS[part], level = s.parts[part], cost = partCost(s.id, part, level);
  return offer(b, p.cost.length > 1 && cost !== null ? `${p.name} ${level + 1}` : p.name, p.about, cost, () => s.parts[part]++, s.wrecked ? 'It lies wrecked' : b.lender.holding(shuttle(n)) === 'rented' ? 'Not on a rented ship' : null);
}
export function rebuildOffer(b: Buyer, n: number): Offer {
  const s = b.fleet.get(n)!, cost = rebuildCost(s.id, s.parts), why = !s.wrecked ? 'It is whole' : b.lender.holding(shuttle(n)) === 'rented' ? GOES_BACK : b.fleet.whole.length >= places(b) ? 'No place left in her bay' : b.market.money + 1e-6 < cost ? 'Not enough money' : null;
  return { name: `${SHIPS[s.id].name}, wrecked`, about: 'A third of its price brings it back, parts and all', cost, why, buy: () => why === null && b.fleet.rebuild(n, places(b), b.market) };
}
export function machineOffer(b: Buyer, kind: BuildKind): Offer {
  const { cr, n } = MACHINE_PRICES[kind];
  return offer(b, n > 1 ? `${BUILD_NAMES[kind]} × ${n}` : BUILD_NAMES[kind], `You have ${b.stock[kind]}`, cr, () => (b.stock[kind] += n));
}
/** Gear goes into the shuttle's locker; `n` for charges, which come five at a time. */
export function itemOffer(b: Buyer, id: ItemId): Offer {
  const n = id === 'charge' ? 5 : 1, had = b.locker.stacks.reduce((k, s) => k + (s.item.kind === 'item' && s.item.id === id ? s.count : 0), 0);
  return offer(b, n > 1 ? `${ITEMS[id].name} × ${n}` : ITEMS[id].name, had ? `${had} in the locker` : 'Goes into the locker', ITEM_PRICES[id] * n,
    () => put(b.locker, id === 'pack' ? { id, pack: b.newPack() } : isLaser(id) ? { id, pack: null } : id === 'charge' ? { id, count: n } : { id }));
}
export const jetsOffer = (b: Buyer): Offer =>
  offer(b, b.jets < JET_PRICES.length ? `Mule jets ${b.jets + 1}` : 'Mule jets', 'For all your mules', JET_PRICES[b.jets] ?? null, () => b.jets++);
/** The next step for all the arms of one type of machine (arm upgrades design). */
export function armOffer(b: Buyer, id: ArmId, what: keyof ArmStep): Offer {
  const had = b.arms[id][what], cost = ARM_PRICES[id][what][had] ?? null, speed = ARM_SPEEDS[had + (cost === null ? 0 : 1)];
  const o = offer(b, `${ARM_NAMES[id]}: ${what === 'next' ? 'straight to the next' : `${speed} times as fast`}`, what === 'speed' ? 'Its arm works faster. For all you have' : id === 'extractor' || id === 'enricher' ? 'A quicker way to what lies close by. For all you have' : 'It no longer goes back first. For all you have', cost, () => b.arms[id][what]++);
  return cost === null && what === 'next' ? { ...o, why: 'You have it' } : o;
}
export function herOffer(b: Buyer, part: HerPart): Offer {
  const p = HER_PARTS[part], l = b.her[part];
  return offer(b, p.cost.length === 1 || p.cost[l] === undefined ? p.name : `${p.name} ${l + 1}`, p.about, p.cost[l] ?? null, () => b.her[part]++);
}
