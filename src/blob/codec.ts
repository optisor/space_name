import { PLANET_TYPE_IDS } from '../data/planetTypes';
import { tileCount, VolumeReader, type TileSource } from '../geology/volume';
import type { PlanetData, PlanetMeta } from '../planetgen/generate';
import { HeightField } from '../planetgen/heightField';
import { gunzip, gzip } from './compress';

/** Bump when the byte layout or the meaning of a cell byte changes. */
export const FORMAT_VERSION = 4;

const MAGIC = [0x44, 0x43, 0x50, 0x4c]; // "DCPL"
const HEADER = 24;

function corrupt(why: string): never {
  throw new Error(`Planet blob is truncated or corrupt: ${why}`);
}

/** Tiles read straight out of a blob of the current format version, unzipped when asked for. */
export class BlobTileSource implements TileSource {
  constructor(private readonly bytes: Uint8Array, private readonly index: Uint32Array, private readonly base: number) {}

  get count(): number {
    return this.index.length / 2;
  }

  async raw(i: number): Promise<Uint8Array> {
    if (i < 0 || i >= this.count) throw new Error(`No tile ${i}`);
    const start = this.base + this.index[i * 2];
    try {
      return await gunzip(this.bytes.subarray(start, start + this.index[i * 2 + 1]));
    } catch {
      corrupt(`tile ${i} could not be unpacked`);
    }
  }
}

/**
 * Layout, little-endian: 0 magic "DCPL" · 4 u16 format version · 6 u16 reserved · 8 u32 metadata bytes ·
 * 12 u32 height bytes · 16 u32 index bytes · 20 u32 tile bytes, then UTF-8 JSON metadata (space-padded to a
 * multiple of 4), gzipped Int16 heights in 2 cm steps (row by row, z then x), the tile index (u32 offset from the
 * start of the tiles, u32 length, per tile) and the tiles, each gzipped on its own.
 */
export async function encodePlanet(p: PlanetData): Promise<Uint8Array> {
  const raw = new TextEncoder().encode(JSON.stringify(p.meta));
  const metaLen = Math.ceil(raw.length / 4) * 4;
  const h = p.heights.data;
  const heightRaw = new Uint8Array(h.length * 2);
  const hv = new DataView(heightRaw.buffer);
  for (let i = 0; i < h.length; i++) hv.setInt16(i * 2, h[i], true);
  const heights = await gzip(heightRaw);
  const count = p.volume.source.count;
  const tiles: Uint8Array[] = [];
  for (let t = 0; t < count; t++) tiles.push(await gzip(await p.volume.source.raw(t)));
  const indexLen = count * 8;
  const tilesLen = tiles.reduce((n, t) => n + t.length, 0);

  const out = new Uint8Array(HEADER + metaLen + heights.length + indexLen + tilesLen);
  const v = new DataView(out.buffer);
  MAGIC.forEach((b, i) => v.setUint8(i, b));
  v.setUint16(4, FORMAT_VERSION, true);
  v.setUint32(8, metaLen, true);
  v.setUint32(12, heights.length, true);
  v.setUint32(16, indexLen, true);
  v.setUint32(20, tilesLen, true);
  out.set(raw, HEADER);
  out.fill(0x20, HEADER + raw.length, HEADER + metaLen);
  let o = HEADER + metaLen;
  out.set(heights, o);
  o += heights.length;
  let at = 0;
  tiles.forEach((t, i) => {
    v.setUint32(o + i * 8, at, true);
    v.setUint32(o + i * 8 + 4, t.length, true);
    at += t.length;
  });
  o += indexLen;
  for (const t of tiles) {
    out.set(t, o);
    o += t.length;
  }
  return out;
}

function checkMeta(m: unknown): PlanetMeta {
  const meta = m as PlanetMeta;
  if (!meta || typeof meta !== 'object') corrupt('metadata is not an object');
  if (typeof meta.id !== 'string' || !Number.isFinite(meta.seed)) corrupt('missing id or seed');
  if (!(PLANET_TYPE_IDS as string[]).includes(meta.typeId)) corrupt(`unknown planet type "${meta.typeId}"`);
  if (!(meta.size > 0) || !(meta.spacing > 0)) corrupt('bad size or spacing');
  if (!Array.isArray(meta.landingAreas) || !meta.stats) corrupt('missing landing areas or stats');
  if (!meta.geology?.grid || !Array.isArray(meta.geology.stack)) corrupt('missing geology');
  const g = meta.geology.grid;
  if (g.tilesX !== Math.ceil(g.nx / g.tile) || g.tilesZ !== Math.ceil(g.nz / g.tile)) corrupt('grid tile counts do not match its size');
  if (!(g.ny > 0) || g.ny !== Math.round((g.yTop - g.yBottom) / g.cell)) corrupt('grid layer count does not match its height');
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

export async function decodePlanet(bytes: Uint8Array): Promise<PlanetData> {
  if (bytes.length >= 4 && !MAGIC.every((b, i) => bytes[i] === b)) throw new Error('Not a planet blob (wrong magic bytes)');
  if (bytes.length < 8) corrupt('shorter than the header');
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = v.getUint16(4, true);
  if (version !== FORMAT_VERSION) {
    const again = version < FORMAT_VERSION ? ' Generate the planet again with npm run gen.' : '';
    throw new Error(`Planet blob format version ${version} is not supported (this build reads version ${FORMAT_VERSION}).${again}`);
  }
  if (bytes.length < HEADER) corrupt('shorter than the header');
  const metaLen = v.getUint32(8, true), heightLen = v.getUint32(12, true);
  const indexLen = v.getUint32(16, true), tilesLen = v.getUint32(20, true);
  if (HEADER + metaLen + heightLen + indexLen + tilesLen !== bytes.length) corrupt('section sizes do not match the data');
  const meta = parseMeta(bytes.subarray(HEADER, HEADER + metaLen));
  let o = HEADER + metaLen;

  let heightRaw: Uint8Array;
  try {
    heightRaw = await gunzip(bytes.subarray(o, o + heightLen));
  } catch {
    corrupt('the height grid could not be unpacked');
  }
  const n = Math.round(meta.size / meta.spacing) + 1;
  if (heightRaw.length !== n * n * 2) corrupt(`expected ${n * n} height samples`);
  const hv = new DataView(heightRaw.buffer, heightRaw.byteOffset, heightRaw.byteLength);
  const data = new Int16Array(n * n);
  for (let i = 0; i < data.length; i++) data[i] = hv.getInt16(i * 2, true);
  o += heightLen;

  const grid = meta.geology.grid;
  const count = tileCount(grid);
  if (indexLen !== count * 8) corrupt(`expected an index of ${count} tiles`);
  const index = new Uint32Array(count * 2);
  for (let i = 0; i < count * 2; i++) index[i] = v.getUint32(o + i * 4, true);
  for (let t = 0; t < count; t++) if (index[t * 2] + index[t * 2 + 1] > tilesLen) corrupt(`tile ${t} lies outside the file`);
  o += indexLen;

  return {
    meta,
    heights: new HeightField(meta.size, meta.spacing, data),
    volume: new VolumeReader(grid, new BlobTileSource(bytes, index, o)),
  };
}
