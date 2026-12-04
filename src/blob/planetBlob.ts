import type { PlanetData } from '../planetgen/generate';
import { decodePlanet, encodePlanet } from './codec';
import { gunzip } from './compress';

/** A planet as stored. Version 2 blobs are not gzipped as a whole: their parts are compressed inside. */
export function planetToBlob(p: PlanetData): Promise<Uint8Array> {
  return encodePlanet(p);
}

/** Reads a stored planet. Old blobs were gzipped as a whole; they are unzipped so the version check can explain them. */
export async function blobToPlanet(bytes: Uint8Array): Promise<PlanetData> {
  const gzipped = bytes[0] === 0x1f && bytes[1] === 0x8b;
  return decodePlanet(gzipped ? await gunzip(bytes) : bytes);
}
