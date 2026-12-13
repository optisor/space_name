import { TUNING as T } from '../data/tuning';
import type { SavedDrop } from '../voxel/drops';
import { Inventory } from '../voxel/inventory';
import type { Vec3 } from '../voxel/solidity';
import { Cargo, type Stack } from './cargo';
import { Crew } from './crew';
import { Gear } from './gear';
import { Lander } from './lander';
import { itemKg, type ItemKind } from './mass';
import { Mule } from './mule';
import { Oxygen } from './oxygen';
import { ShipAir } from './shipAir';

/** Everything saved about the on-foot player of one planet. */
export interface PlayerRecord {
  v: 2;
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
  gear: Gear;
  /** The backpack. */
  pack: Cargo;
  hold: Cargo;
  mule: Mule;
  oxygen: Oxygen;
  crew: Crew;
  tool: 'laser' | 'charge';
  tier: number;
  chargeSize: number;
  /** The drops lying on the planet (they last until taken); missing in records written before drops were kept. */
  drops?: SavedDrop[];
  /** The ship's oxygen reserve; a record written without it decodes with a full one. */
  shipAir?: ShipAir;
}

const CORRUPT = 'Player record is corrupt';

/** JSON in UTF-8. */
export function encodePlayer(r: PlayerRecord): Uint8Array {
  const j = {
    ...r, gear: r.gear.toJSON(), pack: r.pack.toJSON(), hold: r.hold.toJSON(), mule: r.mule.toJSON(), oxygen: r.oxygen.toJSON(),
    crew: r.crew.toJSON(), ...(r.shipAir ? { shipAir: r.shipAir.toJSON() } : {}),
  };
  return new TextEncoder().encode(JSON.stringify(j));
}

const stackKey = (i: ItemKind): string => (i.kind === 'block' ? `b:${i.material}` : i.kind === 'ore' ? `o:${i.slot}` : i.kind === 'item' ? `i:${i.id}:${i.pack ?? ''}` : `g:${i.gear}`);

/** Adds `count` items of total mass `kg` to a cargo's stacks, merging with a stack of the same item (no limit check). */
function put(c: Cargo, item: ItemKind, count: number, kg: number): void {
  const s = c.stacks.find((t) => stackKey(t.item) === stackKey(item));
  if (s) {
    s.count += count;
    s.kg += kg;
  } else c.stacks.push({ item, count, kg, keep: false });
}

/** A cargo from either older shape: the original slot Inventory JSON, or the interim Cargo JSON. */
function oldCargo(j: unknown): Cargo {
  const o = j as { slots?: unknown; stacks?: unknown } | null;
  if (!o || typeof o !== 'object') throw new Error(CORRUPT);
  if (Array.isArray(o.stacks)) return Cargo.fromJSON(j);
  const c = new Cargo(Infinity);
  for (const s of Inventory.fromJSON(j).slots) {
    if (!s) continue;
    const n = Number(s.key.slice(2));
    if (s.key.startsWith('b:')) put(c, { kind: 'block', material: n }, s.count, s.count * itemKg({ kind: 'block', material: n }));
    else put(c, { kind: 'ore', slot: n }, s.count, itemKg({ kind: 'ore', slot: n }, s.tonnes));
  }
  return c;
}

/**
 * Converts a record from before gear: the backpack and hold items all go into the new hold, body packs become cargo,
 * the gear is the starting kit and the mule starts muleStart beside the lander's spawn point (the saved position when
 * the planet's landers are not known).
 */
function convert(o: Record<string, unknown>, landers: readonly Vec3[] | undefined, pos: Vec3): Omit<PlayerRecord, 'v' | 'pad' | 'x' | 'y' | 'z' | 'yaw' | 'pitch' | 'shoulder' | 'aboard' | 'jet' | 'oxygen' | 'tool' | 'tier' | 'chargeSize'> {
  const pad = o.pad as number;
  const crew = o.crew as { left?: unknown; bodies?: unknown } | null;
  if (!crew || typeof crew !== 'object' || !Array.isArray(crew.bodies)) throw new Error(CORRUPT);
  const bodies = (crew.bodies as { pack?: unknown }[]).map((b) => ({ ...b, pack: oldCargo(b?.pack).toJSON() }));
  const all = new Cargo(Infinity);
  for (const src of [oldCargo(o.pack), oldCargo(o.hold)]) for (const s of src.stacks) put(all, s.item, s.count, s.kg);
  // Nothing is dropped: a converted hold that would pass the limit has its limit raised to fit what it holds.
  const hold = new Cargo(Math.max(T.gear.holdKg, all.kg()));
  for (const s of all.stacks) hold.stacks.push({ ...s, keep: false } as Stack);
  const at = landers?.[pad] ? new Lander(landers[pad]).spawnPoint() : pos;
  return {
    gear: Gear.start(), pack: new Cargo(Infinity), hold, mule: new Mule(at.x + T.gear.muleStart, at.y, at.z),
    crew: Crew.fromJSON({ left: crew.left, bodies }),
  };
}

/** Saved drops, checked, the newest maxDrops kept. */
function savedDrops(j: unknown): SavedDrop[] {
  if (!Array.isArray(j)) throw new Error(CORRUPT);
  const fin = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  const nat = (v: unknown) => Number.isInteger(v) && (v as number) >= 0;
  return (j as Partial<SavedDrop>[]).slice(-T.blockDig.maxDrops).map((d) => {
    if (!d || typeof d !== 'object' || (d.kind !== 'block' && d.kind !== 'ore') || !nat(d.material) || !nat(d.slot)
      || !fin(d.tonnes) || (d.tonnes as number) < 0 || !fin(d.x) || !fin(d.y) || !fin(d.z)) throw new Error(CORRUPT);
    return { kind: d.kind, material: d.material as number, slot: d.slot as number, tonnes: d.tonnes as number, x: d.x as number, y: d.y as number, z: d.z as number };
  });
}

/**
 * Rebuilds a record, checking every field; throws 'Player record is corrupt' on anything wrong. A version 1 record (the
 * slot-inventory original, or the interim cargo one) is converted; `landers` are the planet's landing areas, where its
 * mule is placed.
 */
export function decodePlayer(bytes: Uint8Array, landers?: readonly Vec3[]): PlayerRecord {
  try {
    const o = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown> | null;
    if (!o || typeof o !== 'object' || (o.v !== 1 && o.v !== 2)) throw new Error(CORRUPT);
    const num = (v: unknown): number => {
      if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(CORRUPT);
      return v;
    };
    const bool = (v: unknown): boolean => {
      if (typeof v !== 'boolean') throw new Error(CORRUPT);
      return v;
    };
    if (!Number.isInteger(o.pad) || (o.pad as number) < 0) throw new Error(CORRUPT);
    if (o.tool !== 'laser' && o.tool !== 'charge') throw new Error(CORRUPT);
    if (!Number.isInteger(o.tier) || (o.tier as number) < 1 || (o.tier as number) > T.tools.tiers) throw new Error(CORRUPT);
    const chargeSize = num(o.chargeSize);
    if (chargeSize < T.blockDig.chargeMin || chargeSize > T.blockDig.chargeMax) throw new Error(CORRUPT);
    const x = num(o.x), y = num(o.y), z = num(o.z);
    const own = o.v === 2
      ? { gear: Gear.fromJSON(o.gear), pack: Cargo.fromJSON(o.pack), hold: Cargo.fromJSON(o.hold), mule: Mule.fromJSON(o.mule), crew: Crew.fromJSON(o.crew) }
      : convert(o, landers, { x, y, z });
    return {
      v: 2, pad: o.pad as number, x, y, z, yaw: num(o.yaw), pitch: num(o.pitch),
      shoulder: bool(o.shoulder), aboard: bool(o.aboard), jet: num(o.jet),
      gear: own.gear, pack: own.pack, hold: own.hold, mule: own.mule, oxygen: Oxygen.fromJSON(o.oxygen), crew: own.crew,
      tool: o.tool, tier: o.tier as number, chargeSize,
      shipAir: o.shipAir === undefined ? ShipAir.full() : ShipAir.fromJSON(o.shipAir),
      ...(o.v === 2 && o.drops !== undefined ? { drops: savedDrops(o.drops) } : {}),
    };
  } catch {
    throw new Error(CORRUPT);
  }
}
