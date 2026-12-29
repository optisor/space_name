import { TUNING as T } from '../data/tuning';
import { BUILD_KINDS } from '../data/modules';
import { isHullId, type HullId } from '../data/ships';
import { NO_MULES, SOLD_MULES, type MuleStock } from '../data/mules';
import { ARM_IDS, ARM_PRICES, HER_PART_IDS, HER_PARTS, NO_ARMS, NO_KIT, NO_STEPS, SMALL_KIT, type ArmSteps, type HerSteps, type Kit } from '../data/prices';
import type { DecorState } from '../decor/state';
import type { SavedDrop } from '../voxel/drops';
import type { Vec3 } from '../voxel/solidity';
import { Base } from './base';
import { Cargo } from './cargo';
import { Contracts } from './contracts';
import { Specials } from './special';
import { Memory } from './memory';
import { bodyFrom, bodyJSON, Crew, type Body } from './crew';
import { itemToJSON, packIdsIn } from './equipment';
import { Fleet } from './fleet';
import { Gear } from './gear';
import { Surveys } from './groundSurvey';
import type { SavedGroundItem } from './groundItems';
import { orbitsFrom, orbitsJSON, type Orbits } from './launcher';
import { giveOld } from './licences';
import { Market } from './market';
import { Mule } from './mule';
import { MAX_MULE_JETS, MULE_JETS_FITTED } from './muleJets';
import { Office } from './office';
import { Oxygen } from './oxygen';
import { heapJSON, heapsOf, type Heap } from './heap';
import { decorOf, MAX_CLOCK, savedDrops, savedGroundItems } from './save';
import { voyageRecord, type VoyageRecord } from '../space/voyage';
import { ShipAir } from './shipAir';
import { markOf, ShipState, wreckJSON, wreckOf, type Mark, type Wreck } from './shipState';

/**
 * One journey (flight design, part 2): the crew, what they wear, the mothership's stores, the lander and one clock.
 * What stands on a planet is in that planet's ground.
 */
export interface JourneyRecord {
  v: 1;
  /** Seconds of play. */
  clock: number;
  /** The planet the lander is at, or was last; null before the first way down. */
  planet: string | null;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  shoulder: boolean;
  aboard: boolean;
  jet: number;
  gear: Gear;
  /** The living; the lost lie on the planets' grounds. */
  crew: Crew;
  /** The mothership's stores: blocks, ore and equipment together. */
  stores: Cargo;
  hold: Cargo;
  locker: Cargo;
  oxygen: Oxygen;
  shipAir: ShipAir;
  /** The lander. Its marks and wrecks are the ground's. */
  ship: ShipState;
  chargeSize: number;
  /** Where the mothership is; null in a journey from before she flew. */
  voyage: VoyageRecord | null;
  /** What lies at the station. */
  station: Cargo;
  /** Money, and what the station pays. */
  market: Market;
  /** The flight office's book (flight office design). */
  office: Office;
  /** Your shuttles; one Pioneer in a journey from before there were more. */
  fleet: Fleet;
  /** Machines to build with, anywhere; the steps bought for the mothership; and the jets of your mules. */
  stock: Kit;
  her: HerSteps;
  /** Which mothership she is (leasing design); the present one in a journey from before. */
  hull: HullId;
  jets: number;
  /** The mules you bought that ride in the ship; none in a journey from before there were any. */
  mules: MuleStock;
  /** What was bought for each type of machine's arms; nothing in a journey from before there was any. */
  arms: ArmSteps;
  /** The work for others: stars, and what was taken on. */
  contracts: Contracts;
  /** The work that is not mining, and who trusts you; none in a journey from before there was any. */
  special: Specials;
  /** What the station's people remember of you; empty in a journey from before they did. */
  memory: Memory;
  /** The ground surveys you bought, and what your digging says of them. */
  surveys: Surveys;
  /** What the launchers shot up and nobody took in yet, by world; nothing in a journey from before there were any. */
  orbits: Orbits;
  /** Why the journey is over, or null; when the last of the crew died it is over too. */
  ended: string | null;
}

/** A base and what belongs to it: its mule, the lost round it, the marks of its landers, and the journey's clock when its machines last ran. */
export interface SiteRecord { base: Base; mule: Mule; bodies: Body[]; marks: Mark[]; at: number }

/** Everything on one planet. */
export interface GroundRecord {
  v: 1;
  sites: SiteRecord[];
  /** The one you are at. */
  active: number;
  drops: SavedDrop[];
  groundItems: SavedGroundItem[];
  decor?: DecorState;
  wrecks: Wreck[];
  /** What was thrown out here (throwing away design); absent for none. */
  heaps?: Heap[];
  /**
   * This planet's sky clock is the journey's plus `offset`; `pad` is the landing zone its sky is drawn for. `real`: its
   * clock has been set for the sky with the worlds one can fly to; older grounds have not.
   */
  sky: { offset: number; pad: number; real?: true };
}

const text = (j: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(j));
const read = (b: Uint8Array): Record<string, unknown> => {
  const o = JSON.parse(new TextDecoder().decode(b)) as Record<string, unknown> | null;
  if (!o || typeof o !== 'object' || o.v !== 1) throw new Error('unknown version');
  return o;
};
const num = (v: unknown): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error('not a number');
  return v;
};
const bool = (v: unknown): boolean => {
  if (typeof v !== 'boolean') throw new Error('not a yes or no');
  return v;
};

/** A whole number for each key, none over what `most` says; one that is missing is `out`'s. */
function counts<K extends string>(j: unknown, keys: readonly K[], out: Record<K, number>, most: (k: K) => number): Record<K, number> {
  const o = j as Partial<Record<K, unknown>> | null;
  if (!o || typeof o !== 'object') throw new Error('counts');
  for (const k of keys) {
    const n = o[k] === undefined ? out[k] : num(o[k]);
    if (!Number.isInteger(n) || n < 0 || n > most(k)) throw new Error('counts');
    out[k] = n;
  }
  return out;
}

function armSteps(j: unknown): ArmSteps {
  const out = NO_ARMS(), o = (j === undefined ? {} : j) as Record<string, unknown> | null;
  if (!o || typeof o !== 'object') throw new Error('arms');
  for (const k of ARM_IDS) if (o[k] !== undefined) counts(o[k], ['next', 'speed'], out[k], (w) => ARM_PRICES[k][w].length);
  return out;
}

export function encodeJourney(r: JourneyRecord): Uint8Array {
  return text({
    ...r, gear: r.gear.toJSON(), crew: { ...r.crew.toJSON(), bodies: [] }, stores: { ...r.stores.toJSON(), limitKg: null }, station: r.station.toJSON(), market: r.market.toJSON(), office: r.office.toJSON(), fleet: r.fleet.toJSON(), hold: r.hold.toJSON(), locker: r.locker.toJSON(),
    orbits: orbitsJSON(r.orbits), contracts: r.contracts.toJSON(), special: r.special.toJSON(), memory: r.memory.toJSON(), surveys: r.surveys.toJSON(), oxygen: r.oxygen.toJSON(), shipAir: r.shipAir.toJSON(), ship: { ...(r.ship.toJSON() as object), marks: [], wrecks: [] },
  });
}

/** Whether a journey was saved before losing was final (ships and money design): it is copied aside once. */
export const beforeShips = (bytes: Uint8Array): boolean => read(bytes).fleet === undefined;

/** Whether a journey was saved before the flight office (flight office design): it is copied aside once. */
export const beforeOffice = (bytes: Uint8Array): boolean => read(bytes).office === undefined;

/** Rebuilds a journey, checking every field; throws 'Journey is corrupt' on anything wrong. */
export function decodeJourney(bytes: Uint8Array): JourneyRecord {
  try {
    const o = read(bytes);
    const clock = num(o.clock), chargeSize = num(o.chargeSize);
    if (clock < 0 || clock > MAX_CLOCK * 10 || (o.planet !== null && typeof o.planet !== 'string')) throw new Error('clock or planet');
    if (chargeSize < T.blockDig.chargeMin || chargeSize > T.blockDig.chargeMax) throw new Error('charge size');
    const market = o.market === undefined ? Market.begin(0.5) : Market.fromJSON(o.market);
    const fleet = o.fleet === undefined ? Fleet.start() : Fleet.fromJSON(o.fleet);
    const hull: HullId = o.hull === undefined ? 'standard' : isHullId(o.hull) ? o.hull : (() => { throw new Error('hull'); })();
    const away = o.voyage == null ? o.planet !== null : (o.voyage as { mode?: unknown }).mode !== 'dock';
    // A journey of the leasing build converts; an older one owns its ships (flight office design, "Saves"). One saved
    // as she docked, her trip not yet ended, is still away: the trip ends on docking.
    const leaseAway = away || (o.lender as { away?: unknown } | null)?.away === true;
    const office = o.office !== undefined ? Office.fromJSON(o.office) : o.lender !== undefined ? Office.fromLender(o.lender, hull, fleet.list.map((s) => s.n), leaseAway) : Office.owner(hull, away);
    const r: JourneyRecord = {
      v: 1, clock, planet: o.planet as string | null, x: num(o.x), y: num(o.y), z: num(o.z), yaw: num(o.yaw), pitch: num(o.pitch),
      shoulder: bool(o.shoulder), aboard: bool(o.aboard), jet: num(o.jet), gear: Gear.fromJSON(o.gear), crew: Crew.fromJSON(o.crew),
      stores: Cargo.fromJSON(o.stores), hold: Cargo.fromJSON(o.hold), locker: Cargo.fromJSON(o.locker), oxygen: Oxygen.fromJSON(o.oxygen),
      shipAir: ShipAir.fromJSON(o.shipAir), ship: ShipState.fromJSON(o.ship), chargeSize,
      voyage: o.voyage == null ? null : voyageRecord(o.voyage), station: o.station === undefined ? new Cargo(Infinity) : Cargo.fromJSON(o.station),
      market, office,
      surveys: Surveys.fromJSON(o.surveys, Math.floor(market.start * 1000 + clock)),
      fleet,
      stock: o.stock === undefined ? SMALL_KIT() : counts(o.stock, BUILD_KINDS, NO_KIT(), () => 1e6),
      her: o.her === undefined ? NO_STEPS() : counts(o.her, HER_PART_IDS, NO_STEPS(), (k) => HER_PARTS[k].cost.length),
      hull,
      mules: o.mules === undefined ? NO_MULES() : counts(o.mules, SOLD_MULES, NO_MULES(), () => 1e6),
      arms: armSteps(o.arms), orbits: orbitsFrom(o.orbits),
      jets: o.jets === undefined ? MULE_JETS_FITTED : Math.min(MAX_MULE_JETS, Math.max(0, Math.round(num(o.jets)))), ended: typeof o.ended === 'string' ? o.ended : null, contracts: Contracts.fromJSON(o.contracts), special: Specials.fromJSON(o.special), memory: Memory.fromJSON(o.memory),
    };
    // Every pack an item refers to is owned, and is in one place.
    const owned = new Set(r.gear.packs.map((p) => p.id));
    for (const id of [...r.crew.kits.flatMap((k) => k.packIds()), ...[r.stores, r.station, r.hold, r.locker].flatMap(packIdsIn)]) if (!owned.delete(id)) throw new Error('packs');
    giveOld(r.memory, r.fleet, [r.hull, r.office.own]);
    // Every shuttle the office rents is one of yours.
    for (const n of r.office.rented) if (!r.fleet.get(n)) throw new Error('office');
    return r;
  } catch (e) {
    throw new Error(`Journey is corrupt: ${(e as Error).message}`);
  }
}

/** A site as JSON text: one you are not at does not change, so its text is kept rather than made at every save. */
export const encodeSite = (s: SiteRecord): string =>
  JSON.stringify({ base: s.base.toJSON(), mule: s.mule.toJSON(), bodies: s.bodies.map(bodyJSON), marks: s.marks, at: s.at });

export function decodeSite(j: unknown): SiteRecord {
  const o = j as { base?: unknown; mule?: unknown; bodies?: unknown; marks?: unknown; at?: unknown } | null;
  if (!o || typeof o !== 'object' || !Array.isArray(o.bodies) || !Array.isArray(o.marks)) throw new Error('site');
  return { base: Base.fromJSON(o.base), mule: Mule.fromJSON(o.mule), bodies: o.bodies.map(bodyFrom), marks: o.marks.map(markOf), at: Math.max(0, num(o.at)) };
}

export function encodeGround(r: GroundRecord, sites: readonly string[] = r.sites.map(encodeSite)): Uint8Array {
  const rest = JSON.stringify({
    v: 1, active: r.active, drops: r.drops, wrecks: r.wrecks.map(wreckJSON), ...(r.heaps?.length ? { heaps: r.heaps.map(heapJSON) } : {}), sky: r.sky, ...(r.decor ? { decor: r.decor.toJSON() } : {}),
    groundItems: r.groundItems.map((g) => ({ item: itemToJSON(g.item), x: g.x, y: g.y, z: g.z, ...(g.buried ? { buried: g.buried } : {}) })),
  });
  return new TextEncoder().encode(`${rest.slice(0, -1)},"sites":[${sites.join(',')}]}`);
}

/** Rebuilds a ground, checking every field; throws 'Ground is corrupt' on anything wrong. */
export function decodeGround(bytes: Uint8Array): GroundRecord {
  try {
    const o = read(bytes), sky = o.sky as { offset?: unknown; pad?: unknown; real?: unknown } | null;
    if (!Array.isArray(o.sites) || !Array.isArray(o.wrecks)) throw new Error('lists');
    const sites = o.sites.map(decodeSite), active = num(o.active);
    if (!Number.isInteger(active) || active < 0 || (active > 0 && active >= sites.length)) throw new Error('active');
    return {
      v: 1, sites, active, drops: savedDrops(o.drops), groundItems: savedGroundItems(o.groundItems), wrecks: o.wrecks.map(wreckOf), ...(o.heaps === undefined ? {} : { heaps: heapsOf(o.heaps) }),
      sky: { offset: num(sky?.offset), pad: Math.max(0, Math.round(num(sky?.pad))), ...(sky?.real === true ? { real: true as const } : {}) }, ...(o.decor === undefined ? {} : decorOf(o.decor)),
    };
  } catch (e) {
    throw new Error(`Ground is corrupt: ${(e as Error).message}`);
  }
}

/** A site's mule is in the ship, or none has come there yet. */
export const muleShipped = (s: Pick<SiteRecord, 'mule'>): boolean => s.mule.y < -1e4;

/** m from a site to a place: to the nearest thing of its own, or the lost or its mule when it has nothing else. */
export function siteDistance(s: Pick<SiteRecord, 'base' | 'bodies' | 'marks' | 'mule'>, x: number, z: number): number {
  let d = Infinity;
  const near = (o: { x: number; z: number }) => {
    d = Math.min(d, Math.hypot(o.x - x, o.z - z));
  };
  const b = s.base;
  s.marks.forEach(near);
  for (const l of [b.modules, b.hatches, b.belts, b.lifts, b.poles, b.lamps]) (l as readonly { x: number; z: number }[]).forEach(near);
  if (b.builder) near(b.builder);
  if (d === Infinity) s.bodies.forEach(near);
  if (d === Infinity && !muleShipped(s)) near(s.mule);
  return d;
}

/** Whether nothing at a site is worth keeping: nothing built, nothing on its mule, nobody lost there. */
export function siteEmpty(s: Pick<SiteRecord, 'base' | 'bodies' | 'marks' | 'mule'>): boolean {
  const b = s.base;
  return !b.modules.length && !b.hatches.length && !b.belts.length && !b.lifts.length && !b.poles.length && !b.lamps.length && !b.builder && !b.moving
    && !s.bodies.length && !s.marks.length && s.mule.cargo.empty();
}

/** What the map shows of a site you own. */
export interface SiteInfo extends Vec3 { pieces: number; mule: boolean }
export function siteInfo(s: SiteRecord): SiteInfo {
  const b = s.base, at = s.marks[0] ?? b.modules[0] ?? b.builder ?? s.bodies[0] ?? s.mule;
  return { x: at.x, y: at.y, z: at.z, pieces: b.modules.length + b.hatches.length + b.lifts.length + (b.builder ? 1 : 0), mule: !s.mule.cargo.empty() };
}
