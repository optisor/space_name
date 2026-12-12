import { TUNING as T } from '../data/tuning';
import { Inventory } from '../voxel/inventory';
import { Crew } from './crew';
import { Oxygen } from './oxygen';

/** Everything saved about the on-foot player of one planet. */
export interface PlayerRecord {
  v: 1;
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
  pack: Inventory;
  hold: Inventory;
  oxygen: Oxygen;
  crew: Crew;
  tool: 'laser' | 'charge';
  tier: number;
  chargeSize: number;
}

const CORRUPT = 'Player record is corrupt';

/** JSON in UTF-8. */
export function encodePlayer(r: PlayerRecord): Uint8Array {
  const j = { ...r, pack: r.pack.toJSON(), hold: r.hold.toJSON(), oxygen: r.oxygen.toJSON(), crew: r.crew.toJSON() };
  return new TextEncoder().encode(JSON.stringify(j));
}

/** Rebuilds a record, checking every field; throws 'Player record is corrupt' on anything wrong. */
export function decodePlayer(bytes: Uint8Array): PlayerRecord {
  try {
    const o = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown> | null;
    if (!o || typeof o !== 'object' || o.v !== 1) throw new Error(CORRUPT);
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
    return {
      v: 1, pad: o.pad as number, x: num(o.x), y: num(o.y), z: num(o.z), yaw: num(o.yaw), pitch: num(o.pitch),
      shoulder: bool(o.shoulder), aboard: bool(o.aboard), jet: num(o.jet),
      pack: Inventory.fromJSON(o.pack), hold: Inventory.fromJSON(o.hold), oxygen: Oxygen.fromJSON(o.oxygen), crew: Crew.fromJSON(o.crew),
      tool: o.tool, tier: o.tier as number, chargeSize,
    };
  } catch {
    throw new Error(CORRUPT);
  }
}
