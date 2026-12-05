/**
 * Generates planet blobs into a folder.
 *   npm run gen -- --type storm --seed 48213
 *   npm run gen -- --count 5            (five random planets)
 * Options: --type moon|storm|asteroid|giant|ice, --seed N, --count N, --out DIR (default: planets)
 */
import { resolve } from 'node:path';
import { planetToBlob } from '../src/blob/planetBlob';
import { randomSeed } from '../src/core/random';
import { PLANET_TYPE_IDS, PLANET_TYPES, type PlanetTypeId } from '../src/data/planetTypes';
import { countLabel, landformSummary } from '../src/viewer/landformMap';
import { DIFFICULTY_LABELS } from '../src/planetgen/landing';
import { assemblePlanet, generateParts } from '../src/planetgen/generate';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { finishStats, tileCount, type PartialStats } from '../src/geology/volume';
import { NodeFileStore } from '../src/store/nodeFileStore';
import { formatTonnes, formatVolume } from '../src/core/format';
import { material } from '../src/geology/materials';
import { faultCount } from '../src/geology/structure';
import { commoditiesOf, depositSystems, tierTonnes } from '../src/viewer/model';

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

async function generateFast(s: number, typeId: PlanetTypeId | undefined) {
  const parts = generateParts(s, typeId);
  const total = tileCount(parts.geology.grid);
  const workers = Math.max(1, Math.min(availableParallelism() - 1, 16));
  const per = Math.ceil(total / workers);
  let done = 0;
  const ranges = Array.from({ length: workers }, (_, w) => [w * per, Math.min(total, (w + 1) * per)]).filter(([a, b]) => a < b);
  const running: Worker[] = [];
  const stopAll = () => { for (const w of running) void w.terminate(); };
  let results: { tiles: Uint8Array[]; stats: PartialStats[] }[];
  try {
    results = await Promise.all(ranges.map(([from, to]) => new Promise<{ tiles: Uint8Array[]; stats: PartialStats[] }>((ok, reject) => {
      const w = new Worker(new URL('./genTiles.ts', import.meta.url), {
        workerData: { seed: s, typeId: parts.id, from, to },
        execArgv: ['--import', 'tsx'],
      });
      running.push(w);
      let finished = false;
      w.on('message', (m) => {
        if (m.tile) process.stdout.write(`\r  building the underground: tile ${++done} of ${total}   `);
        if (m.done) {
          finished = true;
          ok({ tiles: m.done.tiles.map((t: Uint8Array) => new Uint8Array(t)), stats: m.done.stats });
        }
      });
      w.on('error', reject);
      w.on('exit', (code) => {
        if (!finished) reject(new Error(`worker for tiles ${from} to ${to - 1} exited with code ${code} before finishing`));
      });
    })));
  } catch (e) {
    stopAll();
    throw e;
  }
  return { planet: assemblePlanet(s, parts, results.flatMap((r) => r.tiles), finishStats(results.flatMap((r) => r.stats))), talus: parts.talus };
}

for (let n = 0; n < count; n++) {
  const s = seed ?? randomSeed();
  const t0 = performance.now();
  const made = await generateFast(s, type).catch((e) => fail(`\nGeneration failed: ${e instanceof Error ? e.message : e}`));
  const planet = made.planet;
  process.stdout.write('\r' + ' '.repeat(50) + '\r');
  const t1 = performance.now();
  const blob = await planetToBlob(planet);
  await store.put(planet.meta.id, blob);
  const t2 = performance.now();
  const m = planet.meta;
  const g = m.geology;
  const p = g.params;
  const st = m.stats;
  const palette = commoditiesOf(planet);
  const kinds = (k: string) => g.intrusions.filter((i) => i.kind === k).length;
  const plutonSuites = g.intrusions.flatMap((i) => (i.kind === 'pluton' ? [i.suite] : []));
  const plutonSummary = `${plutonSuites.length} plutons${plutonSuites.length ? ` (${plutonSuites.join(', ')})` : ''}`;
  const dikeGroups = new Set(g.intrusions.flatMap((i) => (i.kind === 'dike' ? [i.group] : []))).size;
  console.log(`\n${m.id}  (${PLANET_TYPES[m.typeId].name})`);
  console.log(`  ${(blob.length / 1e6).toFixed(2)} MB → ${out}\\${m.id}.planet   generated in ${((t1 - t0) / 1000).toFixed(1)} s, saved in ${((t2 - t1) / 1000).toFixed(1)} s`);
  console.log(`  heights ${st.minHeight.toFixed(1)} to ${st.maxHeight.toFixed(1)} m, volume down to ${g.grid.yBottom} m (${g.grid.nx} × ${g.grid.nz} × ${g.grid.ny} cells)`);
  console.log(`  geology: ${p.composition}, ${p.age} billion years, tectonics ${p.tectonics}, volcanism ${p.volcanism}, water ${p.water}, impacts ${p.impacts}, ${p.heatGradient} °C per 100 m from ${p.surfaceTemp} °C`);
  console.log(`  layers, top down: ${g.stack.map((l) => `${material(l.material).name.toLowerCase()} ${l.thickness.toFixed(0)} m`).join(', ')}, then ${material(g.basement).name.toLowerCase()}`);
  console.log(`  ${faultCount(g.faults)} faults (${g.faults.length} segments), ${plutonSummary}, ${kinds('dike')} dikes in ${dikeGroups} groups, ${kinds('sill')} sills, ${g.craters.length} buried craters`);
  const forms = landformSummary(g.landforms);
  console.log(`  landforms: ${forms.length ? forms.map((f) => countLabel(f.id, f.count)).join(', ') : 'none'}${forms.length ? ` (heights scaled ×${g.landformScale})` : ''}`);
  const fresh = g.landforms.filter((l) => l.id === 'crater' && l.data[2] < 0.1).length;
  let scree = 0;
  if (made.talus) for (let j = 0; j < made.talus.length; j++) if (made.talus[j] >= 0.5) scree++;
  console.log(`  surface detail: ${fresh} fresh craters, talus on ${((scree * m.spacing ** 2) / 1e4).toFixed(1)} ha`);
  const systems = depositSystems(planet).map((k) => (g.deposits.some((d) => d.kind === k.kind && d.reach > 0) ? `${k.kind} ×${k.count}` : k.kind));
  console.log(`  systems: ${systems.length ? systems.join(', ') : 'none'}`);
  const ore = palette
    .map((d, i) => ({ d, i }))
    .filter(({ i }) => (st.oreTonnes[i] ?? 0) > 0)
    .sort((a, b) => b.d.tier - a.d.tier || a.i - b.i)
    .map(({ d, i }) => `${formatTonnes(st.oreTonnes[i] ?? 0)} ${d.name.toLowerCase()}${d.tier === 2 ? ' (rare)' : ''}`);
  console.log(`  ore: ${ore.length ? ore.join(', ') : 'none'} · deepest ${st.deepestOre.toFixed(0)} m`);
  console.log(`  caves ${formatVolume(st.caveVolume)} · gas ${formatVolume(st.gasVolume)} · water ${formatVolume(st.waterVolume)}`);
  for (const a of m.landingAreas) {
    const near = tierTonnes(palette, st.nearby[a.id]);
    console.log(`  · ${a.name.padEnd(13)} ${DIFFICULTY_LABELS[a.difficulty].padEnd(9)} pad ${a.radius} m at (${a.x.toFixed(0)}, ${a.z.toFixed(0)})  within 150 m: ${formatTonnes(near[2])} rare, ${formatTonnes(near[1])} uncommon, ${formatTonnes(near[0])} common`);
  }
}
