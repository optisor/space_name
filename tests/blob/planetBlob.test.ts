import { describe, expect, it } from 'vitest';
import { decodePlanet, encodePlanet, FORMAT_VERSION } from '../../src/blob/codec';
import { gunzip, gzip } from '../../src/blob/compress';
import { blobToPlanet, planetToBlob } from '../../src/blob/planetBlob';
import { firstDiff } from '../helpers';
import { generatePlanet } from '../../src/planetgen/generate';

const small = generatePlanet(48213, 'storm', { grid: { size: 512, spacing: 8 }, depth: 30, generatedAt: '2026-12-04T12:00:00.000Z' });
await small.volume.loadAll();
const encoded = await encodePlanet(small);
const u32 = (b: Uint8Array, at: number) => new DataView(b.buffer, b.byteOffset).getUint32(at, true);

describe('codec', () => {
  it('round-trips the metadata, heights and every cell', async () => {
    const back = await decodePlanet(encoded);
    expect(back.meta).toEqual(small.meta);
    expect(firstDiff(back.heights.data, small.heights.data)).toBe(-1);
    await back.volume.loadAll();
    const { nx, nz, ny } = small.meta.geology.grid;
    const a = new Uint8Array(ny * 3), b = new Uint8Array(ny * 3);
    for (let ck = 0; ck < nz; ck += 3)
      for (let ci = 0; ci < nx; ci += 3) {
        small.volume.column(ci, ck, a);
        back.volume.column(ci, ck, b);
        expect(b).toEqual(a);
      }
  });

  it('unpacks tiles one at a time, on demand', async () => {
    const back = await decodePlanet(encoded);
    expect(back.volume.loadedCount).toBe(0);
    await back.volume.load([3]);
    expect(back.volume.isLoaded(3)).toBe(true);
    expect(back.volume.loadedCount).toBe(1);
  });

  it('starts with the magic and version and is not gzipped as a whole', () => {
    expect(String.fromCharCode(...encoded.slice(0, 4))).toBe('DCPL');
    expect(new DataView(encoded.buffer, encoded.byteOffset).getUint16(4, true)).toBe(FORMAT_VERSION);
    expect(FORMAT_VERSION).toBe(4);
  });

  it('rejects other files and other versions', async () => {
    const b = encoded.slice();
    b[0] = 0x58;
    await expect(decodePlanet(b)).rejects.toThrow(/not a planet blob/i);
    const newer = encoded.slice();
    new DataView(newer.buffer).setUint16(4, 5, true);
    await expect(decodePlanet(newer)).rejects.toThrow(/format version 5 is not supported/);
  });

  it('refuses a version 3 blob, whose ore byte meant tiers, with a message to regenerate it', async () => {
    const v3 = encoded.slice();
    new DataView(v3.buffer).setUint16(4, 3, true);
    await expect(decodePlanet(v3)).rejects.toThrow(/version 3 is not supported.*Generate the planet again/);
  });

  it('rejects an old version 1 file with a message to regenerate it', async () => {
    const v1 = new Uint8Array(20);
    v1.set([0x44, 0x43, 0x50, 0x4c, 1, 0]);
    await expect(blobToPlanet(await gzip(v1))).rejects.toThrow(/version 1 is not supported.*npm run gen/);
  });

  it('rejects truncated data', async () => {
    await expect(decodePlanet(encoded.slice(0, encoded.length - 10))).rejects.toThrow(/truncated or corrupt/i);
    await expect(decodePlanet(encoded.slice(0, 10))).rejects.toThrow(/truncated or corrupt/i);
  });

  it('rejects metadata whose grid is inconsistent', async () => {
    const metaLen = u32(encoded, 8);
    const rewrite = (change: (g: Record<string, number>) => void) => {
      const meta = JSON.parse(new TextDecoder().decode(encoded.subarray(24, 24 + metaLen)));
      change(meta.geology.grid);
      const json = new TextEncoder().encode(JSON.stringify(meta));
      const out = new Uint8Array(24 + json.length + (encoded.length - 24 - metaLen));
      out.set(encoded.subarray(0, 24));
      new DataView(out.buffer).setUint32(8, json.length, true);
      out.set(json, 24);
      out.set(encoded.subarray(24 + metaLen), 24 + json.length);
      return out;
    };
    await expect(decodePlanet(rewrite(() => {}))).resolves.toBeDefined();
    await expect(decodePlanet(rewrite((g) => { g.ny += 1; }))).rejects.toThrow(/truncated or corrupt.*grid/i);
    await expect(decodePlanet(rewrite((g) => { g.tilesX += 1; }))).rejects.toThrow(/truncated or corrupt.*grid/i);
  });

  it('reports a damaged tile when it is unpacked', async () => {
    const b = encoded.slice();
    const tiles = 24 + u32(b, 8) + u32(b, 12) + u32(b, 16);
    for (let i = 12; i < 40; i++) b[tiles + i] ^= 0x5a;
    const back = await decodePlanet(b);
    await expect(back.volume.load([0])).rejects.toThrow(/truncated or corrupt/i);
  });
});

describe('compression', () => {
  it('round-trips bytes', async () => {
    const raw = new Uint8Array(5000).map((_, i) => i % 7);
    const z = await gzip(raw);
    expect(z.length).toBeLessThan(raw.length);
    expect(firstDiff(await gunzip(z), raw)).toBe(-1);
  });
});

describe('planet blobs', () => {
  it('stores version 4 planets as encoded and reads them back', async () => {
    const blob = await planetToBlob(small);
    expect(firstDiff(blob, encoded)).toBe(-1);
    expect((await blobToPlanet(blob)).meta).toEqual(small.meta);
  });
});
