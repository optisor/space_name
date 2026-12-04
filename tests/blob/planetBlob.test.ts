import { describe, expect, it } from 'vitest';
import { decodePlanet, encodePlanet, FORMAT_VERSION } from '../../src/blob/codec';
import { gunzip, gzip } from '../../src/blob/compress';
import { blobToPlanet, planetToBlob } from '../../src/blob/planetBlob';
import { generatePlanet } from '../../src/planetgen/generate';

const small = generatePlanet(48213, 'storm', { grid: { size: 400, spacing: 8 }, generatedAt: '2026-12-04T12:00:00.000Z' });

describe('codec', () => {
  it('round-trips a planet exactly', () => {
    const back = decodePlanet(encodePlanet(small));
    expect(back.meta).toEqual(small.meta);
    expect(back.heights.data).toEqual(small.heights.data);
    expect(back.heights.size).toBe(400);
    expect(back.ore.length).toBe(small.ore.length);
    back.ore.forEach((o, i) => {
      const s = small.ore[i];
      expect(o.x).toBeCloseTo(s.x, 3);
      expect(o.y).toBeCloseTo(s.y, 3);
      expect(o.z).toBeCloseTo(s.z, 3);
      expect([o.resource, o.tier, o.units]).toEqual([s.resource, s.tier, s.units]);
    });
  });
  it('starts with the magic and version', () => {
    const b = encodePlanet(small);
    expect(String.fromCharCode(...b.slice(0, 4))).toBe('DCPL');
    expect(new DataView(b.buffer, b.byteOffset).getUint16(4, true)).toBe(FORMAT_VERSION);
  });
  it('rejects other files', () => {
    const b = encodePlanet(small);
    b[0] = 0x58;
    expect(() => decodePlanet(b)).toThrow(/not a planet blob/i);
  });
  it('rejects newer format versions', () => {
    const b = encodePlanet(small);
    new DataView(b.buffer, b.byteOffset).setUint16(4, FORMAT_VERSION + 1, true);
    expect(() => decodePlanet(b)).toThrow(/format version/i);
  });
  it('rejects truncated data', () => {
    const b = encodePlanet(small);
    expect(() => decodePlanet(b.slice(0, b.length - 10))).toThrow(/truncated or corrupt/i);
    expect(() => decodePlanet(b.slice(0, 10))).toThrow(/truncated or corrupt/i);
  });
});

describe('compression', () => {
  it('round-trips bytes', async () => {
    const raw = new Uint8Array(5000).map((_, i) => i % 7);
    const z = await gzip(raw);
    expect(z.length).toBeLessThan(raw.length);
    expect(await gunzip(z)).toEqual(raw);
  });
});

describe('planet blobs', () => {
  it('round-trips through compressed blobs and also reads uncompressed ones', async () => {
    const blob = await planetToBlob(small);
    expect(blob[0]).toBe(0x1f);
    expect((await blobToPlanet(blob)).meta).toEqual(small.meta);
    expect((await blobToPlanet(encodePlanet(small))).meta).toEqual(small.meta);
  });
  it('keeps a full 4 km planet under 8 MB', async () => {
    const full = generatePlanet(48213, 'storm', { generatedAt: '2026-12-04T12:00:00.000Z' });
    const blob = await planetToBlob(full);
    expect(blob.length).toBeLessThan(8 * 1024 * 1024);
    const back = await blobToPlanet(blob);
    expect(back.heights.data).toEqual(full.heights.data);
  }, 60_000);
});
