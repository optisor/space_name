import { PLANET_TYPE_IDS } from '../data/planetTypes';
import type { Tier } from '../data/resources';
import type { PlanetData, PlanetMeta } from '../planetgen/generate';
import { HeightField } from '../planetgen/heightField';
import type { OreRecord } from '../planetgen/ore';

/** Bump when the byte layout changes. */
export const FORMAT_VERSION = 1;

const MAGIC = [0x44, 0x43, 0x50, 0x4c]; // "DCPL"
const HEADER = 20;
const ORE_RECORD = 16;

/**
 * Layout, little-endian:
 * 0 magic "DCPL" · 4 u16 format version · 6 u16 reserved · 8 u32 metadata bytes · 12 u32 height bytes · 16 u32 ore bytes,
 * then UTF-8 JSON metadata (space-padded to a multiple of 4 bytes), Int16 heights in cm (row by row, z then x),
 * and 16-byte ore records: f32 x, f32 y, f32 z, u8 resource, u8 tier, u8 units, u8 reserved.
 */
export function encodePlanet(p: PlanetData): Uint8Array {
  const json = JSON.stringify(p.meta);
  const raw = new TextEncoder().encode(json);
  const metaLen = Math.ceil(raw.length / 4) * 4;
  const heightBytes = p.heights.data.length * 2;
  const oreBytes = p.ore.length * ORE_RECORD;
  const out = new Uint8Array(HEADER + metaLen + heightBytes + oreBytes);
  const v = new DataView(out.buffer);
  MAGIC.forEach((b, i) => v.setUint8(i, b));
  v.setUint16(4, FORMAT_VERSION, true);
  v.setUint32(8, metaLen, true);
  v.setUint32(12, heightBytes, true);
  v.setUint32(16, oreBytes, true);
  out.set(raw, HEADER);
  out.fill(0x20, HEADER + raw.length, HEADER + metaLen);
  let o = HEADER + metaLen;
  const h = p.heights.data;
  for (let i = 0; i < h.length; i++, o += 2) v.setInt16(o, h[i], true);
  for (const r of p.ore) {
    v.setFloat32(o, r.x, true);
    v.setFloat32(o + 4, r.y, true);
    v.setFloat32(o + 8, r.z, true);
    v.setUint8(o + 12, r.resource);
    v.setUint8(o + 13, r.tier);
    v.setUint8(o + 14, r.units);
    o += ORE_RECORD;
  }
  return out;
}

function corrupt(why: string): never {
  throw new Error(`Planet blob is truncated or corrupt: ${why}`);
}

function checkMeta(m: unknown): PlanetMeta {
  const meta = m as PlanetMeta;
  if (!meta || typeof meta !== 'object') corrupt('metadata is not an object');
  if (typeof meta.id !== 'string' || !Number.isFinite(meta.seed)) corrupt('missing id or seed');
  if (!(PLANET_TYPE_IDS as string[]).includes(meta.typeId)) corrupt(`unknown planet type "${meta.typeId}"`);
  if (!(meta.size > 0) || !(meta.spacing > 0)) corrupt('bad size or spacing');
  if (!Array.isArray(meta.landingAreas) || !meta.stats) corrupt('missing landing areas or stats');
  return meta;
}

function parseMeta(bytes: Uint8Array): PlanetMeta {
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    corrupt('metadata is not valid JSON');
  }
  return checkMeta(parsed);
}

export function decodePlanet(bytes: Uint8Array): PlanetData {
  if (bytes.length >= 4 && !MAGIC.every((b, i) => bytes[i] === b)) throw new Error('Not a planet blob (wrong magic bytes)');
  if (bytes.length < HEADER) corrupt('shorter than the header');
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = v.getUint16(4, true);
  if (version !== FORMAT_VERSION) {
    throw new Error(`Planet blob format version ${version} is not supported (this build reads version ${FORMAT_VERSION})`);
  }
  const metaLen = v.getUint32(8, true), heightLen = v.getUint32(12, true), oreLen = v.getUint32(16, true);
  if (HEADER + metaLen + heightLen + oreLen !== bytes.length) corrupt('section sizes do not match the data');
  if (oreLen % ORE_RECORD || heightLen % 2) corrupt('section sizes are not whole records');
  const meta = parseMeta(bytes.subarray(HEADER, HEADER + metaLen));
  const n = Math.round(meta.size / meta.spacing) + 1;
  if (heightLen !== n * n * 2) corrupt(`expected ${n * n} height samples`);
  const data = new Int16Array(n * n);
  let o = HEADER + metaLen;
  for (let i = 0; i < data.length; i++, o += 2) data[i] = v.getInt16(o, true);
  const ore: OreRecord[] = [];
  for (const end = o + oreLen; o < end; o += ORE_RECORD) {
    ore.push({
      x: v.getFloat32(o, true),
      y: v.getFloat32(o + 4, true),
      z: v.getFloat32(o + 8, true),
      resource: v.getUint8(o + 12),
      tier: v.getUint8(o + 13) as Tier,
      units: v.getUint8(o + 14),
    });
  }
  return { meta, heights: new HeightField(meta.size, meta.spacing, data), ore };
}
