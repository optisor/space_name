/**
 * Measures the stored worlds for the ground surveys (survey design) and writes src/data/ground.ts: `npm run ground`.
 * With an id and a file it measures that world alone into the file; without, it runs itself for each world.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { blobToPlanet } from '../src/blob/planetBlob';
import type { GroundFacts, OreFacts } from '../src/data/ground';
import { COMMODITY_IDS, type CommodityId } from '../src/data/resources';
import { SURVEY_DEPTHS } from '../src/data/surveyKinds';
import { AIR, material, oreGrade, oreSlot } from '../src/geology/materials';

/** Tiles a side for where an ore is thickest. Every column is read: some patterns repeat, and reading every third one misjudged them. */
const TILES = 8;
/** Ore or rock in less than this share of the columns counts as none; ore in more than `WIDE` of the tiles is everywhere. */
const LEAST = 0.0005, WIDE = 0.45;
const DEEP = SURVEY_DEPTHS[2];

async function measure(file: string, id: string): Promise<GroundFacts> {
  const p = await blobToPlanet(new Uint8Array(fs.readFileSync(file)));
  await p.volume.loadAll();
  const g = p.meta.geology, G = g.grid, out = new Uint8Array(G.ny * 3), deep = Math.ceil(DEEP / G.cell);
  const ores = g.commodities.map(() => ({ cols: [0, 0, 0], at: new Float64Array(deep), tiles: new Float64Array(TILES * TILES), has: new Float64Array(TILES * TILES) }));
  const rocks = new Map<number, number[]>(), layers = Array.from({ length: deep }, () => new Map<number, number>()), perTile = new Float64Array(TILES * TILES);
  let cols = 0;
  for (let ck = 0; ck < G.nz; ck++) for (let ci = 0; ci < G.nx; ci++) {
    p.volume.column(ci, ck, out);
    cols++;
    const tile = Math.floor((ck * TILES) / G.nz) * TILES + Math.floor((ci * TILES) / G.nx), first = new Map<number, number>(), oreFirst = new Map<number, number>();
    perTile[tile]++;
    // A column runs from its top down: the ground begins where the air ends.
    let top = 0;
    while (top < G.ny && out[top * 3] === AIR) top++;
    for (let k = 0; k < deep; k++) {
      const j = top + k;
      if (j >= G.ny) break;
      const m = out[j * 3], o = out[j * 3 + 1];
      layers[k].set(m, (layers[k].get(m) ?? 0) + 1);
      if (!first.has(m)) first.set(m, k);
      if (!o) continue;
      const s = oreSlot(o) - 1;
      if (!oreFirst.has(s)) oreFirst.set(s, k);
      ores[s].at[k]++;
      ores[s].tiles[tile] += oreGrade(o);
    }
    const count = (n: number[], k: number) => SURVEY_DEPTHS.forEach((d, i) => (n[i] += k * G.cell < d ? 1 : 0));
    for (const [s, k] of oreFirst) {
      count(ores[s].cols, k);
      ores[s].has[tile]++;
    }
    for (const [m, k] of first) {
      if (!rocks.has(m)) rocks.set(m, [0, 0, 0]);
      count(rocks.get(m)!, k);
    }
  }
  const share = (n: number) => Number((n / cols).toPrecision(2)), size = p.meta.size / TILES;
  const range = (at: Float64Array, limit: number): [number, number] => {
    const n = Math.ceil(limit / G.cell), sum = at.slice(0, n).reduce((a, b) => a + b, 0);
    let a = -1, b = 0, run = 0;
    for (let k = 0; k < n; k++) {
      run += at[k];
      if (a < 0 && run > sum * 0.05) a = k;
      if (run < sum * 0.95) b = k + 1;
    }
    return [Math.max(0, a) * G.cell, Math.min(limit, (b + 1) * G.cell)];
  };
  const facts: OreFacts[] = ores.flatMap((o, s) => {
    if (o.cols[2] / cols < LEAST) return [];
    const wide = [...o.has].filter((n, t) => n > perTile[t] * 0.01).length / o.has.length > WIDE;
    const spots: [number, number][] = [];
    if (!wide) for (const { t } of [...o.tiles].map((v, t) => ({ v, t })).filter((x) => x.v > 0).sort((x, y) => y.v - x.v)) {
      const at: [number, number] = [Math.round(((t % TILES) + 0.5) * size), Math.round((Math.floor(t / TILES) + 0.5) * size)];
      if (spots.every((q) => Math.hypot(q[0] - at[0], q[1] - at[1]) >= 1000)) spots.push(at);
      if (spots.length === 2) break;
    }
    return [{ id: g.commodities[s] as CommodityId, share: o.cols.map((n) => (n / cols < LEAST ? 0 : share(n))) as [number, number, number], depth: SURVEY_DEPTHS.map((d) => range(o.at, d)) as unknown as OreFacts['depth'], spots }];
  }).sort((a, b) => COMMODITY_IDS.indexOf(a.id) - COMMODITY_IDS.indexOf(b.id));
  const ground: [number, number][] = [];
  layers.forEach((l, k) => {
    const m = [...l].filter(([id]) => material(id).solid).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (m !== undefined && ground[ground.length - 1]?.[1] !== m) ground.push([k * G.cell, m]);
  });
  // Thin layers would only be lines in the picture.
  const thick = ground.filter(([d], i) => (ground[i + 1]?.[0] ?? DEEP) - d >= Math.max(4, d * 0.08));
  if (thick.length) thick[0][0] = 0;
  return { id, ores: facts, rocks: [...rocks].filter(([m, n]) => material(m).solid && n[2] / cols >= LEAST).sort((a, b) => a[0] - b[0]).map(([m, n]) => [m, ...n.map((v) => (v / cols < LEAST ? 0 : share(v)))] as unknown as GroundFacts['rocks'][number]), ground: thick };
}

async function main(): Promise<void> {
  const [id, to] = process.argv.slice(2).filter((a) => a !== '--'), dir = path.resolve('planets');
  if (id && to) return fs.writeFileSync(to, JSON.stringify(await measure(path.join(dir, `${id}.planet`), id)));
  const ids = fs.readdirSync(dir).filter((f) => f.endsWith('.planet')).map((f) => f.slice(0, -7)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ground-')), left = [...ids];
  const next = async (): Promise<void> => {
    for (let w = left.shift(); w; w = left.shift()) await new Promise<void>((done, fail) => {
      spawn(process.execPath, ['node_modules/vite-node/vite-node.mjs', 'scripts/ground.ts', '--', w!, path.join(tmp, `${w}.json`)], { stdio: 'inherit' })
        .on('exit', (code) => (code ? fail(new Error(`${w} could not be measured`)) : done()));
    });
  };
  await Promise.all([next(), next(), next()]);
  const lines = ids.map((w) => `  ${fs.readFileSync(path.join(tmp, `${w}.json`), 'utf8')},`), at = 'src/data/ground.ts', old = fs.readFileSync(at, 'utf8'), mark = '// Measured: do not edit below, run `npm run ground`.';
  fs.writeFileSync(at, `${old.slice(0, old.indexOf(mark))}${mark}\nexport const GROUND: readonly GroundFacts[] = [\n${lines.join('\n')}\n];\n`);
  fs.rmSync(tmp, { recursive: true });
}
void main();
