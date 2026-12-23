import { ITEMS } from '../data/items';
import { TUNING as T } from '../data/tuning';
import { DecorState } from '../decor/state';
import type { SavedDrop } from '../voxel/drops';
import { Inventory } from '../voxel/inventory';
import type { Vec3 } from '../voxel/solidity';
import { Base } from './base';
import { Cargo, type Stack } from './cargo';
import { Crew } from './crew';
import { Equipment, SLOT_IDS, everyTier, itemFromJSON, itemToJSON, packIdsIn, put } from './equipment';
import { Gear, type Pack } from './gear';
import type { SavedGroundItem } from './groundItems';
import { Lander } from './lander';
import { itemKg, type ItemKind } from './mass';
import { Mule } from './mule';
import { Oxygen } from './oxygen';
import { ShipAir } from './shipAir';
import { ShipState } from './shipState';

/** Everything saved about the on-foot player of one planet. */
export interface PlayerRecord {
  v: 4;
  /** Index into the planet's landing areas. */
  pad: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  shoulder: boolean;
  aboard: boolean;
  jet: number;
  /** Battery packs and the ship's power. */
  gear: Gear;
  hold: Cargo;
  /** The lander locker: equipment kept aboard. */
  locker: Cargo;
  mule: Mule;
  oxygen: Oxygen;
  /** Each living crew member's worn items by slot (the first is on foot), and the bodies with their kit. */
  crew: Crew;
  chargeSize: number;
  /** The drops lying on the planet (they last until taken); missing in records written before drops were kept. */
  drops?: SavedDrop[];
  /** The ship's oxygen reserve; a record written without it decodes with a full one. */
  shipAir?: ShipAir;
  /** The base on this planet (base design, 6); a record written without it has none. */
  base?: Base;
  /** The planet's decor changes (surface decor design, 11); missing in records written before them. */
  decor?: DecorState;
  /** The sky clock: seconds of play on this planet (day and night design, 10); missing in older records. */
  sky?: { clock: number };
  /** Tools, packs and charges lying on the planet (hold design, 2); missing in records written before version 4. */
  groundItems?: SavedGroundItem[];
  /** Where the ship is and how it is (flight design); missing in older records, whose ship stands on its pad. */
  ship?: ShipState;
}

const CORRUPT = 'Player record is corrupt';
const fail = (): never => {
  throw new Error(CORRUPT);
};

/** JSON in UTF-8. */
export function encodePlayer(r: PlayerRecord): Uint8Array {
  const j = {
    ...r, gear: r.gear.toJSON(), hold: r.hold.toJSON(), locker: r.locker.toJSON(), mule: r.mule.toJSON(),
    oxygen: r.oxygen.toJSON(), crew: r.crew.toJSON(), ...(r.shipAir ? { shipAir: r.shipAir.toJSON() } : {}),
    ...(r.base ? { base: r.base.toJSON() } : {}),
    ...(r.decor ? { decor: r.decor.toJSON() } : {}),
    ...(r.ship ? { ship: r.ship.toJSON() } : {}),
    ...(r.groundItems ? { groundItems: r.groundItems.map((g) => ({ item: itemToJSON(g.item), x: g.x, y: g.y, z: g.z, ...(g.buried ? { buried: g.buried } : {}) })) } : {}),
  };
  return new TextEncoder().encode(JSON.stringify(j));
}

const stackKey = (i: ItemKind): string =>
  (i.kind === 'block' ? `b:${i.material}` : i.kind === 'ore' ? `o:${i.slot}` : `i:${i.id}:${i.pack ?? ''}`);

/** Adds `count` items of total mass `kg` to a cargo's stacks, merging with a stack of the same item (no limit check). */
function merge(c: Cargo, item: ItemKind, count: number, kg: number): void {
  const s = c.stacks.find((t) => stackKey(t.item) === stackKey(item));
  if (s) {
    s.count += count;
    s.kg += kg;
  } else c.stacks.push({ item, count, kg, keep: false });
}

/** A cargo from either version 1 shape: the original slot Inventory JSON, or the interim Cargo JSON. */
function oldCargo(j: unknown): Cargo {
  const o = j as { slots?: unknown; stacks?: unknown } | null;
  if (!o || typeof o !== 'object') return fail();
  if (Array.isArray(o.stacks)) return Cargo.fromJSON(j);
  const c = new Cargo(Infinity);
  for (const s of Inventory.fromJSON(j).slots) {
    if (!s) continue;
    const n = Number(s.key.slice(2));
    if (s.key.startsWith('b:')) merge(c, { kind: 'block', material: n }, s.count, s.count * itemKg({ kind: 'block', material: n }));
    else merge(c, { kind: 'ore', slot: n }, s.count, itemKg({ kind: 'ore', slot: n }, s.tonnes));
  }
  return c;
}

/** Version 2's starting gear, as it saved: laser in slot 1 with pack 1, charges in slot 2, pack 2 and 5 charges carried. */
const V2_START = {
  lasers: 1, charges: 10, packs: [{ id: 1, charge: 1 }, { id: 2, charge: 1 }, { id: 3, charge: 1 }],
  slots: ['laser', 'charge', null, null], carriedPacks: [2], carriedCharges: 5, loaded: 1, reserveKWh: T.gear.reserveKWh,
};

/**
 * Version 1 to 2 (gear design): backpack and hold items all go into the hold, body packs become cargo, the gear is the
 * starting kit and the mule starts muleStart beside the lander's spawn point (the saved position without landers).
 */
function v1ToV2(o: Record<string, unknown>, landers: readonly Vec3[] | undefined, pos: Vec3): Record<string, unknown> {
  const pad = o.pad as number;
  const crew = o.crew as { left?: unknown; bodies?: unknown } | null;
  if (!crew || typeof crew !== 'object' || !Array.isArray(crew.bodies)) return fail();
  const bodies = (crew.bodies as { pack?: unknown }[]).map((b) => ({ ...b, pack: oldCargo(b?.pack).toJSON() }));
  const all = new Cargo(Infinity);
  for (const src of [oldCargo(o.pack), oldCargo(o.hold)]) for (const s of src.stacks) merge(all, s.item, s.count, s.kg);
  // Nothing is dropped: a converted hold that would pass the limit has its limit raised to fit what it holds.
  const hold = new Cargo(Math.max(T.gear.holdKg, all.kg()));
  for (const s of all.stacks) hold.stacks.push({ ...s, keep: false } as Stack);
  const at = landers?.[pad] ? new Lander(landers[pad]).spawnPoint() : pos;
  return {
    ...o, gear: V2_START, pack: new Cargo(Infinity).toJSON(), hold: hold.toJSON(),
    mule: Mule.fitted(at.x + T.gear.muleStart, at.y, at.z).toJSON(), crew: { left: crew.left, bodies },
  };
}

interface V2Gear { lasers: number; charges: number; packs: Pack[]; carriedPacks: number[]; carriedCharges: number; loaded: number | null; reserveKWh: number }

/** Version 2's gear, checked as strictly as version 2 read it. */
function v2Gear(j: unknown): V2Gear {
  const o = j as Record<string, unknown> | null;
  const nat = (v: unknown): number => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : fail());
  if (!o || typeof o !== 'object' || !Array.isArray(o.packs) || !Array.isArray(o.slots) || !Array.isArray(o.carriedPacks)) return fail();
  const packs = (o.packs as { id?: unknown; charge?: unknown }[]).map((p) =>
    (p && typeof p.charge === 'number' && p.charge >= 0 && p.charge <= 1 ? { id: nat(p.id), charge: p.charge } : fail()));
  const ids = new Set(packs.map((p) => p.id));
  if (ids.size !== packs.length) fail();
  const loaded = o.loaded === null ? null : nat(o.loaded);
  if (loaded !== null && !ids.has(loaded)) fail();
  const carriedPacks = (o.carriedPacks as unknown[]).map(nat);
  if (carriedPacks.some((id) => !ids.has(id) || id === loaded) || new Set(carriedPacks).size !== carriedPacks.length) fail();
  for (const s of o.slots as unknown[]) if (s !== null && s !== 'laser' && s !== 'charge') fail();
  const reserve = o.reserveKWh;
  if (typeof reserve !== 'number' || !(reserve >= 0 && reserve <= T.gear.reserveKWh)) fail();
  const g = { lasers: nat(o.lasers), charges: nat(o.charges), packs, carriedPacks, carriedCharges: nat(o.carriedCharges), loaded, reserveKWh: reserve as number };
  if (g.carriedCharges > g.charges) fail();
  return g;
}

/**
 * Version 2 to 3 (equipment design, 8): the laser goes into the right hand with its loaded pack, carried charges onto
 * belt 1 and a carried spare pack onto belt 2; tier 1 of the rest is worn and the backpack keeps its contents; every
 * other owned item, and every tier of everything, goes into the locker. The crew still aboard get starting kits;
 * bodies wear tier 1 with their backpack. A run already over keeps that kit in the locker and its backpack's contents
 * in the hold (past the hold's room, in the locker). Nothing is lost.
 */
function fromV2(o: Record<string, unknown>): Pick<PlayerRecord, 'gear' | 'hold' | 'locker' | 'mule' | 'crew'> {
  const g = v2Gear(o.gear);
  const gear = new Gear();
  gear.packs = g.packs.map((p) => ({ ...p }));
  gear.reserveKWh = g.reserveKWh;
  const kit = Equipment.dressed();
  kit.slots.backpack!.contents = Cargo.fromJSON(o.pack);
  const locker = everyTier(new Cargo(Infinity));
  let lasers = g.lasers;
  if (lasers > 0) {
    kit.slots.right = { id: 'laser1', pack: g.loaded };
    lasers--;
  }
  for (let i = 0; i < lasers; i++) put(locker, { id: 'laser1', pack: null });
  if (g.carriedCharges > 0) kit.slots.belt1 = { id: 'charge', count: g.carriedCharges };
  if (g.charges > g.carriedCharges) put(locker, { id: 'charge', count: g.charges - g.carriedCharges });
  const spare = g.carriedPacks[0];
  if (spare !== undefined) kit.slots.belt2 = { id: 'pack', pack: spare };
  const used = new Set([kit.slots.right?.pack, spare]);
  for (const p of g.packs) if (!used.has(p.id)) put(locker, { id: 'pack', pack: p.id });
  const c = o.crew as { left?: unknown; bodies?: unknown } | null;
  if (!c || typeof c !== 'object' || !Number.isInteger(c.left) || (c.left as number) < 0 || !Array.isArray(c.bodies)) return fail();
  const left = c.left as number;
  const hold = Cargo.fromJSON(o.hold);
  if (left === 0) {
    const bag = kit.backpack()!;
    bag.moveInto(hold, true);
    bag.moveInto(locker, true);
    for (const s of SLOT_IDS) {
      const it = kit.slots[s];
      if (it) put(locker, it);
    }
  }
  const crew = new Crew(left > 0 ? [kit, ...Array.from({ length: left - 1 }, () => Equipment.start(() => gear.newPack()))] : []);
  for (const b of c.bodies as { x?: unknown; y?: unknown; z?: unknown; pack?: unknown }[]) {
    if (![b?.x, b?.y, b?.z].every((v) => typeof v === 'number' && Number.isFinite(v))) fail();
    const body = Equipment.dressed();
    body.slots.backpack!.contents = Cargo.fromJSON(b.pack);
    crew.bodies.push({ x: b.x as number, y: b.y as number, z: b.z as number, kit: body, onMule: false });
  }
  return { gear, hold, locker, mule: Mule.fromJSON(o.mule), crew };
}

/** Every pack an item refers to is owned, and is referred to once (one lying on the ground counts). */
function checkPacks(r: Pick<PlayerRecord, 'gear' | 'hold' | 'locker' | 'mule' | 'crew'>, ground: readonly SavedGroundItem[] = [], wrecks: readonly { cargo: Cargo }[] = []): void {
  const owned = new Set(r.gear.packs.map((p) => p.id)), seen = new Set<number>();
  const see = (id: number) => {
    if (seen.has(id) || !owned.has(id)) fail();
    seen.add(id);
  };
  for (const k of [...r.crew.kits, ...r.crew.bodies.map((b) => b.kit)]) k.packIds().forEach(see);
  for (const c of [r.hold, r.locker, r.mule.cargo, ...wrecks.map((w) => w.cargo)]) packIdsIn(c).forEach(see);
  for (const g of ground) if (g.item.pack != null) see(g.item.pack);
}

/** Saved drops, checked, the newest maxDrops kept. */
export function savedDrops(j: unknown): SavedDrop[] {
  if (!Array.isArray(j)) return fail();
  const fin = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  const nat = (v: unknown) => Number.isInteger(v) && (v as number) >= 0;
  return (j as Partial<SavedDrop>[]).slice(-T.blockDig.maxDrops).map((d) => {
    if (!d || typeof d !== 'object' || (d.kind !== 'block' && d.kind !== 'ore') || !nat(d.material) || !nat(d.slot)
      || !fin(d.tonnes) || (d.tonnes as number) < 0 || !fin(d.x) || !fin(d.y) || !fin(d.z)) return fail();
    return { kind: d.kind, material: d.material as number, slot: d.slot as number, tonnes: d.tonnes as number, x: d.x as number, y: d.y as number, z: d.z as number };
  });
}

/** Saved item drops, checked: tools, packs and charges only, at finite places. */
export function savedGroundItems(j: unknown): SavedGroundItem[] {
  if (!Array.isArray(j)) return fail();
  const fin = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  return (j as { item?: unknown; x?: unknown; y?: unknown; z?: unknown; buried?: unknown }[]).map((g) => {
    if (!g || typeof g !== 'object' || !fin(g.x) || !fin(g.y) || !fin(g.z)) return fail();
    const item = itemFromJSON(g.item);
    if (ITEMS[item.id].slot !== 'hand') fail();
    // How far dust has buried it: optional, and a bad one is none.
    const buried = fin(g.buried) ? Math.max(0, Math.min(1, g.buried as number)) : 0;
    return { item, x: g.x as number, y: g.y as number, z: g.z as number, ...(buried > 0 ? { buried } : {}) };
  });
}

/**
 * A record's decor changes; a corrupt list loses only the decor (every piece is as the scatter made it), with a warning,
 * not the base and the gear with it.
 */
export function decorOf(j: unknown): { decor?: DecorState } {
  try {
    return { decor: DecorState.fromJSON(j) };
  } catch (e) {
    console.warn(`Saved decor changes dropped: ${(e as Error).message}`);
    return {};
  }
}

/** A record's sky clock: a finite number of seconds, 0 or more. A bad one is dropped with a warning, and the visit starts at the landing hour. */
/** s, more than three years on one planet: a clock past it is a broken one (the weather is worked out from 0 up to it). */
export const MAX_CLOCK = 1e8;
function skyOf(j: unknown): { sky?: { clock: number } } {
  const c = (j as { clock?: unknown } | null)?.clock;
  if (typeof c !== 'number' || !(c >= 0 && c <= MAX_CLOCK)) {
    console.warn('Saved sky clock dropped: not a sound number of seconds');
    return {};
  }
  return { sky: { clock: c } };
}

/**
 * Rebuilds a record, checking every field; throws 'Player record is corrupt' on anything wrong. Versions 1 and 2 are
 * converted; `landers` are the planet's landing areas, where a version 1 record's mule is placed. Version 3 has no item drops.
 */
export function decodePlayer(bytes: Uint8Array, landers?: readonly Vec3[]): PlayerRecord {
  try {
    const o = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown> | null;
    if (!o || typeof o !== 'object' || (o.v !== 1 && o.v !== 2 && o.v !== 3 && o.v !== 4)) return fail();
    const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : fail());
    const bool = (v: unknown): boolean => (typeof v === 'boolean' ? v : fail());
    if (!Number.isInteger(o.pad) || (o.pad as number) < 0) fail();
    if (o.v === 1 || o.v === 2) {
      // Fields of the old records that version 3 drops: still checked, as those versions did.
      if (o.tool !== 'laser' && o.tool !== 'charge') fail();
      if (!Number.isInteger(o.tier) || (o.tier as number) < 1 || (o.tier as number) > T.tools.tiers) fail();
    }
    const chargeSize = num(o.chargeSize);
    if (chargeSize < T.blockDig.chargeMin || chargeSize > T.blockDig.chargeMax) fail();
    const x = num(o.x), y = num(o.y), z = num(o.z);
    const own = o.v === 3 || o.v === 4
      ? { gear: Gear.fromJSON(o.gear), hold: Cargo.fromJSON(o.hold), locker: Cargo.fromJSON(o.locker), mule: Mule.fromJSON(o.mule), crew: Crew.fromJSON(o.crew) }
      : fromV2(o.v === 1 ? v1ToV2(o, landers, { x, y, z }) : o);
    const ground = o.v === 4 && o.groundItems !== undefined ? savedGroundItems(o.groundItems) : undefined;
    const ship = o.ship === undefined ? undefined : ShipState.fromJSON(o.ship);
    checkPacks(own, ground, ship?.wrecks);
    return {
      v: 4, pad: o.pad as number, x, y, z, yaw: num(o.yaw), pitch: num(o.pitch),
      shoulder: bool(o.shoulder), aboard: bool(o.aboard), jet: num(o.jet), ...own,
      oxygen: Oxygen.fromJSON(o.oxygen), chargeSize,
      shipAir: o.shipAir === undefined ? ShipAir.full() : ShipAir.fromJSON(o.shipAir),
      ...(o.v !== 1 && o.drops !== undefined ? { drops: savedDrops(o.drops) } : {}),
      ...(o.base !== undefined ? { base: Base.fromJSON(o.base) } : {}),
      ...(o.decor !== undefined ? decorOf(o.decor) : {}),
      ...(o.sky !== undefined ? skyOf(o.sky) : {}),
      ...(ground ? { groundItems: ground } : {}),
      ...(ship ? { ship } : {}),
    };
  } catch {
    throw new Error(CORRUPT);
  }
}
