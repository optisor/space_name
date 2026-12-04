import type { PlanetData } from '../planetgen/generate';
import { decodePlanet, encodePlanet } from './codec';
import { gunzip, gzip } from './compress';

/** A planet as stored: the encoded planet, gzip-compressed. */
export async function planetToBlob(p: PlanetData): Promise<Uint8Array> {
  return gzip(encodePlanet(p));
}

/** Reads a stored planet. Uncompressed blobs (starting with "DCPL") are accepted too. */
export async function blobToPlanet(bytes: Uint8Array): Promise<PlanetData> {
  const gzipped = bytes[0] === 0x1f && bytes[1] === 0x8b;
  return decodePlanet(gzipped ? await gunzip(bytes) : bytes);
}
