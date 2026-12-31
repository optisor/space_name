import { NO_ARMS, NO_STEPS, SMALL_KIT } from '../data/prices';
import { TUNING as T } from '../data/tuning';
import { DecorState } from '../decor/state';
import type { PlanetData } from '../planetgen/generate';
import { BlockGrids, GRID_BYTES, UNTOUCHED } from '../voxel/blocks';
import { BlockDamage } from '../voxel/damage';
import type { SavedDrop } from '../voxel/drops';
import { DigStore } from '../voxel/store';
import { Base } from './base';
import { Cargo } from './cargo';
import { Contracts } from './contracts';
import { Specials } from './special';
import { Crew } from './crew';
import { Equipment, smallLocker, startLocker } from './equipment';
import { Fleet } from './fleet';
import { Gear } from './gear';
import { encodeGround, encodeJourney, type GroundRecord, type JourneyRecord, type SiteRecord } from './journey';
import { giveOld, noLicences } from './licences';
import { Market } from './market';
import { itemKg, type ItemKind } from './mass';
import { Memory } from './memory';
import { Office } from './office';
import { NO_MULES } from '../data/mules';
import { MULE_JETS_FITTED } from './muleJets';
import { allOres, renumber, renumberKit, slotIn, STORE_ORES } from './oreNames';
import { Oxygen } from './oxygen';
import { Surveys } from './groundSurvey';
import { decodePlayer, encodePlayer, type PlayerRecord } from './save';
import { ShipAir } from './shipAir';
import { ShipState } from './shipState';

/** A game from before there were journeys: a landing zone of a planet. */
export interface OldGame {
  planetId: string;
  pad: number;
  /** The id its digs are kept under. */
  digs: string;
  record: PlayerRecord;
}

type Meta = PlanetData['meta'];
const oresOf = (m: Meta): string[] => allOres(m.geology.commodities);

/** A new journey's crew and lander, aboard the mothership with nowhere chosen yet; `month`: 0 to 1, where in the real prices it begins. */
export function newJourney(month = 0.5): JourneyRecord {
  const gear = new Gear(), crew = Crew.start(() => gear.newPack(), Math.floor(month * 1e6) + 1), ship = new ShipState({ x: 0, y: 0, z: 0 });
  ship.leg = { kind: 'away' };
  const market = Market.begin(month);
  market.money = T.market.begin;
  const fleet = Fleet.start(), memory = new Memory();
  noLicences(memory);
  return {
    v: 1, clock: 0, planet: null, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, shoulder: false, aboard: true, jet: 0, gear, crew,
    stores: new Cargo(Infinity), hold: new Cargo(T.gear.holdKg), locker: smallLocker(() => gear.newPack()),
    oxygen: new Oxygen(), shipAir: ShipAir.full(), ship, chargeSize: Math.round((T.blockDig.chargeMin + T.blockDig.chargeMax) / 2),
    voyage: null, station: new Cargo(Infinity), market, fleet, office: Office.start(fleet.flying.n), stock: SMALL_KIT(), her: NO_STEPS(), hull: 'standard', jets: 0, mules: NO_MULES(), arms: NO_ARMS(), orbits: new Map(), contracts: new Contracts(), special: new Specials(), memory, surveys: new Surveys(Math.floor(month * 1e9)), ended: null,
  };
}

/** Every game saved from before journeys that reads, on planets there still are; `skipped` counts the rest. */
export async function oldGames(ds: DigStore, metaOf: (planetId: string) => Promise<Meta | null>): Promise<{ games: OldGame[]; skipped: number }> {
  const runs = await ds.oldRuns(), games: OldGame[] = [];
  let skipped = 0;
  for (const r of runs) {
    // One from before each zone had its own game is that zone's, unless the zone has one of its own.
    const digs = r.pad === null ? r.planetId : DigStore.runId(r.planetId, r.pad);
    const meta = await metaOf(r.planetId);
    const { record } = meta ? await ds.loadPlayer(digs, meta.landingAreas) : { record: null };
    if (!meta || !record) {
      skipped++;
      continue;
    }
    const pad = Math.min(meta.landingAreas.length - 1, r.pad ?? record.pad);
    if (r.pad === null && runs.some((o) => o.planetId === r.planetId && o.pad === pad)) continue;
    games.push({ planetId: r.planetId, pad, digs, record });
  }
  return { games, skipped };
}

/** The record with every battery pack numbered `by` higher, so the packs of many games fit in one crew's gear. */
function shiftPacks(r: PlayerRecord, by: number): PlayerRecord {
  const j = JSON.parse(new TextDecoder().decode(encodePlayer(r))) as { gear: { packs: { id: number }[] } };
  for (const p of j.gear.packs) p.id += by;
  const walk = (v: unknown): void => {
    if (!v || typeof v !== 'object') return;
    const o = v as Record<string, unknown>;
    if (typeof o.pack === 'number') o.pack += by;
    for (const k in o) walk(o[k]);
  };
  walk(j);
  return decodePlayer(new TextEncoder().encode(JSON.stringify(j)));
}

/** A game's changes to the planet's decor put into `to`; a piece both changed keeps the first. */
function joinDecor(to: DecorState, from: DecorState): void {
  const clock = Math.max(to.clock, from.clock), ahead = clock - to.clock, behind = clock - from.clock;
  for (const r of to.regrow.values()) r.at += ahead;
  for (const id of from.gone) to.gone.add(id);
  for (const id of from.searched) to.searched.add(id);
  for (const [id, m] of from.moved) if (!to.moved.has(id)) to.moved.set(id, m);
  for (const [id, r] of from.regrow) if (!to.regrow.has(id)) to.regrow.set(id, { ...r, at: r.at + behind });
  to.clock = clock;
}

/** A game's changed blocks put into `to`; a block both changed keeps the first. */
export function joinGrids(to: BlockGrids, from: BlockGrids): void {
  for (const key of from.keys()) {
    const a = to.chunk(key), b = from.chunk(key)!;
    if (!a) {
      to.put(key, b);
      continue;
    }
    for (let i = 0; i < GRID_BYTES; i++) if (a[i] === UNTOUCHED) a[i] = b[i];
  }
}

/**
 * The games from before journeys as one (flight design, "One journey"): everything built, dug, left or lost stays where
 * it is; the living join one crew, and what the other landers carried goes into the mothership's stores. `at` is the
 * game to go on from: its lander is the one you have. Nothing of the old games is changed.
 */
export async function joinGames(ds: DigStore, games: readonly OldGame[], at: number, metaOf: (planetId: string) => Promise<Meta | null>): Promise<JourneyRecord> {
  const order = [games[at], ...games.filter((_, i) => i !== at)];
  let by = 0;
  const all = order.map((g) => {
    const r = by ? shiftPacks(g.record, by) : g.record;
    by = r.gear.packs.reduce((m, p) => Math.max(m, p.id), by);
    return { ...g, record: r };
  });
  const j = newJourney(), first = all[0], f = first.record, alive = f.crew.left > 0;
  j.gear = f.gear;
  for (const g of all.slice(1)) j.gear.packs.push(...g.record.gear.packs);
  // What the others carry is numbered as the planet you go on from, or as the stores when nobody is on one.
  const homeMeta = await metaOf(first.planetId), home = alive && homeMeta ? oresOf(homeMeta) : STORE_ORES;
  for (const g of all) {
    const m = await metaOf(g.planetId);
    if (m) for (const k of g.record.crew.kits) renumberKit(k, oresOf(m), home);
  }
  const kits: Equipment[] = [], doses: Crew['doses'][number][] = [];
  for (const g of all) {
    kits.push(...g.record.crew.kits);
    doses.push(...g.record.crew.doses);
  }
  const anyone = kits.length > 0;
  j.crew = new Crew(anyone ? kits : Crew.start(() => j.gear.newPack()).kits);
  doses.forEach((d, i) => (j.crew.doses[i] = d));
  j.memory = new Memory();
  giveOld(j.memory, j.fleet, ['standard']);
  j.clock = 0;
  j.jets = MULE_JETS_FITTED;
  j.locker = new Cargo(Infinity);
  if (alive) {
    Object.assign(j, { planet: first.planetId, x: f.x, y: f.y, z: f.z, yaw: f.yaw, pitch: f.pitch, shoulder: f.shoulder, aboard: f.aboard, jet: f.jet });
    j.hold = f.hold;
    j.locker = f.locker;
    j.oxygen = f.oxygen;
    j.shipAir = f.shipAir ?? ShipAir.full();
    j.chargeSize = f.chargeSize;
    // A game from before the office owns its ships, and it is out on a world now.
    j.office = Office.owner('standard', true);
  }
  const store = (c: Cargo, ores: readonly string[]) => {
    renumber(c, ores, STORE_ORES);
    c.moveInto(j.stores, true);
  };
  const grounds = new Map<string, GroundRecord>(), digs = new Map<string, { blocks: BlockGrids; damage: BlockDamage; version: number }>();
  for (const g of all) {
    const r = g.record, meta = await metaOf(g.planetId);
    if (!meta) throw new Error(`the planet ${g.planetId} is not there`);
    const area = meta.landingAreas[g.pad], mine = g === first && alive;
    const ship = r.ship ?? new ShipState({ x: area.x, y: area.y, z: area.z });
    if (mine) j.ship = ship;
    else {
      store(r.hold, oresOf(meta));
      store(r.locker, oresOf(meta));
    }
    let ground = grounds.get(g.planetId);
    if (!ground) {
      ground = { v: 1, sites: [], active: 0, drops: [], groundItems: [], decor: new DecorState(), wrecks: [], sky: { offset: r.sky?.clock ?? 0, pad: g.pad } };
      grounds.set(g.planetId, ground);
      digs.set(g.planetId, { blocks: new BlockGrids(), damage: new BlockDamage(), version: meta.generatorVersion });
    }
    // Where its lander stood is the base's mark, so the next one meets its belts.
    const site: SiteRecord = { base: r.base ?? new Base(), mule: r.mule, bodies: r.crew.bodies, marks: [...ship.marks], at: 0 };
    if (!mine && ship.leg.kind === 'ground' && !site.marks.some((m) => Math.hypot(m.x - ship.at.x, m.z - ship.at.z) < 20)) site.marks.push({ ...ship.at, yaw: ship.yaw });
    ground.sites.push(site);
    ground.wrecks.push(...ship.wrecks);
    ground.groundItems.push(...(r.groundItems ?? []));
    ground.drops.push(...(r.drops ?? []));
    if (r.decor) joinDecor(ground.decor!, r.decor);
    const d = digs.get(g.planetId)!, old = await ds.load(g.digs, d.version);
    joinGrids(d.blocks, old.grids);
    d.damage.join(await ds.loadDamage(g.digs, d.version));
  }
  // Past what may lie about on one planet, blocks and lumps go to the stores.
  for (const [id, ground] of grounds) stowSpare(ground.drops, j.stores, oresOf((await metaOf(id))!));
  j.ship.marks = [];
  j.ship.wrecks = [];
  if (!alive) j.locker = startLocker(() => j.gear.newPack());
  for (const [id, d] of digs) {
    await ds.save(DigStore.groundId(id), d.version, d.blocks, d.blocks.keys());
    await ds.saveDamage(DigStore.groundId(id), d.version, d.damage);
  }
  // The journey is written last, with the last ground: until it is there, the joining is simply done again.
  const list = [...grounds], bytes = encodeJourney(j);
  for (const [id, g] of list) await ds.saveGround(id, encodeGround(g));
  await ds.saveJourney(bytes, null, null);
  return j;
}

function stowSpare(drops: SavedDrop[], stores: Cargo, ores: readonly string[]): void {
  const spare = drops.splice(0, Math.max(0, drops.length - T.blockDig.maxDrops));
  for (const d of spare) {
    const item: ItemKind = d.kind === 'block' ? { kind: 'block', material: d.material } : { kind: 'ore', slot: slotIn(d.slot, ores, STORE_ORES) };
    stores.add(item, itemKg(item, d.tonnes));
  }
}
