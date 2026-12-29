import { ITEMS, type ItemId } from '../data/items';
import { MULES, type MuleStock, type SoldMule } from '../data/mules';
import { BUILD_NAMES, type BuildKind } from '../data/modules';
import { ARM_NAMES, ARM_PRICES, ARM_SPEEDS, HER_PARTS, herFrame, ITEM_PRICES, JET_PRICES, MACHINE_PRICES, type ArmId, type ArmStep, type ArmSteps, type HerPart, type HerSteps, type Kit } from '../data/prices';
import { partCost, PARTS, rebuildCost, SHIPS, type HullId, type PartId, type ShipId } from '../data/ships';
import type { Cargo } from './cargo';
import { isLaser, put } from './equipment';
import type { Fleet } from './fleet';
import type { Licences } from './licences';
import type { Market } from './market';
import type { Office } from './office';

/** What the station's shop sells into: all of it is the journey's. */
export interface Buyer {
  market: Market;
  fleet: Fleet;
  /** The flight office: what is rented (flight office design). */
  office: Office;
  /** What you may fly (ship looks design). */
  licences: Licences;
  /** Machines to build with, wherever you go. */
  stock: Kit;
  her: HerSteps;
  /** Which mothership she is. */
  hull: HullId;
  jets: number;
  /** Mules that ride in the ship. */
  mules: MuleStock;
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

export function shipOffer(b: Pick<Buyer, 'fleet' | 'market' | 'her' | 'hull' | 'licences'>, id: ShipId): Offer {
  const s = SHIPS[id], why = b.licences.refusal(id) ?? b.fleet.buyRefusal(id, places(b), b.market);
  return { name: s.name, about: s.about, cost: s.price, why, buy: () => why === null && !!b.fleet.buy(id, places(b), b.market) };
}
/** Why a wrecked rented one is not brought back here: it goes back at the dock. */
const GOES_BACK = 'It goes back to the flight office at the dock';
/** The next step of a part of your shuttle `n`. */
export function partOffer(b: Buyer, n: number, part: PartId): Offer {
  const s = b.fleet.get(n)!, p = PARTS[part], level = s.parts[part], cost = partCost(s.id, part, level);
  return offer(b, p.cost.length > 1 && cost !== null ? `${p.name} ${level + 1}` : p.name, p.about, cost, () => s.parts[part]++, s.wrecked ? 'It lies wrecked' : b.office.isRented(n) ? 'Not on a rented ship' : null);
}
export function rebuildOffer(b: Buyer, n: number): Offer {
  const s = b.fleet.get(n)!, cost = rebuildCost(s.id, s.parts), why = !s.wrecked ? 'It is whole' : b.office.isRented(n) ? GOES_BACK : b.fleet.whole.length >= places(b) ? 'No place left in her bay' : b.market.money + 1e-6 < cost ? 'Not enough money' : null;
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
/** One mule more, for one base (mules design). */
export function muleOffer(b: Buyer, id: SoldMule): Offer {
  const m = MULES[id], n = b.mules[id];
  return offer(b, m.name, `${m.about}. Carries ${m.kg / 1000} t. ${n ? `${n} in the ship` : 'For one base'}`, m.price, () => b.mules[id]++);
}
/** The next step for all the arms of one type of machine (arm upgrades design). */
export function armOffer(b: Buyer, id: ArmId, what: keyof ArmStep): Offer {
  const had = b.arms[id][what], cost = ARM_PRICES[id][what][had] ?? null, speed = ARM_SPEEDS[had + (cost === null ? 0 : 1)];
  const o = offer(b, `${ARM_NAMES[id]}: ${what === 'next' ? 'straight to the next' : `${speed} times as fast`}`, what === 'speed' ? 'Its arm works faster. For all you have' : id === 'extractor' || id === 'enricher' ? 'A quicker way to what lies close by. For all you have' : 'It no longer goes back first. For all you have', cost, () => b.arms[id][what]++);
  return cost === null && what === 'next' ? { ...o, why: 'You have it' } : o;
}
export function herOffer(b: Buyer, part: HerPart): Offer {
  const p = HER_PARTS[part], l = b.her[part];
  return offer(b, p.cost.length === 1 || p.cost[l] === undefined ? p.name : `${p.name} ${l + 1}`, p.about, p.cost[l] ?? null, () => b.her[part]++, b.office.own === b.hull ? null : 'Not on a rented mothership');
}
