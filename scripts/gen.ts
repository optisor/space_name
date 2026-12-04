/**
 * Generates planet blobs into a folder.
 *   npm run gen -- --type storm --seed 48213
 *   npm run gen -- --count 5            (five random planets)
 * Options: --type moon|storm|asteroid|giant, --seed N, --count N, --out DIR (default: planets)
 */
import { resolve } from 'node:path';
import { planetToBlob } from '../src/blob/planetBlob';
import { randomSeed } from '../src/core/random';
import { PLANET_TYPE_IDS, PLANET_TYPES, type PlanetTypeId } from '../src/data/planetTypes';
import { DIFFICULTY_LABELS } from '../src/planetgen/landing';
import { generatePlanet } from '../src/planetgen/generate';
import { NodeFileStore } from '../src/store/nodeFileStore';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function fail(msg: string): never {
  console.error(msg);
  process.exit(1);
}

const type = arg('type') as PlanetTypeId | undefined;
if (type && !PLANET_TYPE_IDS.includes(type)) fail(`Unknown type "${type}". Use one of: ${PLANET_TYPE_IDS.join(', ')}`);
const seedArg = arg('seed');
const seed = seedArg === undefined ? undefined : Number(seedArg);
if (seed !== undefined && (!Number.isInteger(seed) || seed <= 0)) fail(`--seed must be a positive whole number`);
const count = Number(arg('count') ?? 1);
if (!Number.isInteger(count) || count < 1) fail(`--count must be a positive whole number`);
if (seed !== undefined && count > 1) fail(`Use either --seed or --count, not both`);
const out = resolve(arg('out') ?? 'planets');
const store = new NodeFileStore(out);

for (let n = 0; n < count; n++) {
  const s = seed ?? randomSeed();
  const t0 = performance.now();
  const planet = generatePlanet(s, type);
  const t1 = performance.now();
  const blob = await planetToBlob(planet);
  await store.put(planet.meta.id, blob);
  const t2 = performance.now();
  const m = planet.meta;
  const res = PLANET_TYPES[m.typeId].resources;
  console.log(`\n${m.id}  (${PLANET_TYPES[m.typeId].name})`);
  console.log(`  ${(blob.length / 1024 / 1024).toFixed(2)} MB → ${out}\\${m.id}.planet   generated in ${(t1 - t0).toFixed(0)} ms, saved in ${(t2 - t1).toFixed(0)} ms`);
  console.log(`  heights ${m.stats.minHeight.toFixed(1)} to ${m.stats.maxHeight.toFixed(1)} m`);
  console.log(`  ore: ${m.stats.lumps[2]} ${res[2]} (rare), ${m.stats.lumps[1]} ${res[1]}, ${m.stats.lumps[0]} ${res[0]}  · total value ${m.stats.totalValue}`);
  for (const a of m.landingAreas) {
    const near = m.stats.nearby[a.id];
    console.log(`  · ${a.name.padEnd(13)} ${DIFFICULTY_LABELS[a.difficulty].padEnd(9)} pad ${a.radius} m at (${a.x.toFixed(0)}, ${a.z.toFixed(0)})  nearby ore: ${near[2]} rare, ${near[1]} uncommon, ${near[0]} common`);
  }
}
