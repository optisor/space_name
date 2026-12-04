import { parentPort, workerData } from 'node:worker_threads';
import { buildTiles } from '../src/geology/volume';
import { generateParts } from '../src/planetgen/generate';

const { seed, typeId, from, to } = workerData as { seed: number; typeId: string; from: number; to: number };
const parts = generateParts(seed, typeId as never);
const result = buildTiles(parts.geology, parts.heights, parts.landingAreas, from, to, () => parentPort!.postMessage({ tile: true }), parts.talus);
parentPort!.postMessage({ done: result }, result.tiles.map((t) => t.buffer as ArrayBuffer));
