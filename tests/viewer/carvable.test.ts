import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ROCK_STRIDE } from '../../src/render/rocks';
import { createHoleUniforms } from '../../src/render/terrainMaterial';
import { CarvableLayer, CarveBatch, keepRocks, meshGeometry } from '../../src/viewer/carvable';
import type { BuiltMesh } from '../../src/voxel/builder';
import { ChunkStreamer } from '../../src/voxel/chunks';
import { parseChunkKey } from '../../src/voxel/blocks';
import type { MeshData } from '../../src/voxel/mesher';
import { GRID, makeHeights } from '../voxel/fixtures';

const heights = makeHeights();
const fakeMesh = (tag = 0): MeshData => ({
  positions: new Float32Array([0, tag, 0, 1, tag, 0, 0, tag, 1]), normals: new Float32Array(9), index: new Uint32Array([0, 1, 2]),
  weights0: new Float32Array(12), weights1: new Float32Array(12), under: new Float32Array(12), cut: new Float32Array(12), glint: new Float32Array(12), slots: [16],
});

class StubClient {
  asked: { key: string; urgent: boolean }[] = [];
  dropped: string[] = [];
  tag = 0;
  /** Keys whose next answer is a dropped result. */
  dropNext = new Set<string>();
  /** Keys whose next answers fail, and how many times. */
  failNext = new Map<string, number>();
  async request(key: string, urgent = false): Promise<BuiltMesh> {
    this.asked.push({ key, urgent });
    const fails = this.failNext.get(key) ?? 0;
    if (fails > 0) {
      this.failNext.set(key, fails - 1);
      throw new Error('tiles did not load');
    }
    if (this.dropNext.delete(key)) return { key, mesh: null, ms: 0, dropped: true };
    return { key, mesh: parseChunkKey(key)[1] >= 1 ? fakeMesh(this.tag) : null, ms: 1 };
  }
  drop(key: string): void {
    this.dropped.push(key);
  }
}

const flush = () => new Promise((r) => setTimeout(r, 0));

function layer() {
  const scene = new THREE.Scene();
  const client = new StubClient();
  const hole = createHoleUniforms(8);
  const clock = { t: 0 };
  const logs: string[] = [];
  const l = new CarvableLayer({
    scene, streamer: new ChunkStreamer(heights, GRID.yBottom), heights, client, hole,
    material: () => new THREE.MeshStandardMaterial(), seamMaterial: new THREE.MeshBasicMaterial(), depthMaterial: null,
    now: () => clock.t, log: (m) => logs.push(m),
  });
  return { scene, client, hole, l, clock, logs };
}

async function settle(l: CarvableLayer, eye: { x: number; y: number; z: number }) {
  for (let i = 0; i < 40; i++) {
    l.update(eye, new Set(), 50);
    await flush();
  }
}

describe('carvable layer', () => {
  it('keeps a column with the height grid until its dug chunk below the surface span is built', async () => {
    const scene = new THREE.Scene();
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const client = new (class extends StubClient {
      seen: string[] = [];
      async request(key: string, urgent = false): Promise<BuiltMesh> {
        if (key === '3,0,3') { this.seen.push(key); await gate; }
        return super.request(key, urgent);
      }
    })();
    const l = new CarvableLayer({
      scene, streamer: new ChunkStreamer(heights, GRID.yBottom), heights, client, hole: createHoleUniforms(8),
      material: () => new THREE.MeshStandardMaterial(), seamMaterial: new THREE.MeshBasicMaterial(), depthMaterial: null,
    });
    const eye = { x: 100, y: 50, z: 100 }, dug = new Set(['3,3']), dugChunks = new Set(['3,0,3']);
    for (let i = 0; i < 40; i++) { l.update(eye, dug, 50, dugChunks); await flush(); }
    expect(client.seen).toContain('3,0,3');
    expect(l.readyAt(3, 3)).toBe(false);
    expect(l.readyAt(4, 3)).toBe(true);
    release();
    for (let i = 0; i < 5; i++) { l.update(eye, dug, 50, dugChunks); await flush(); }
    expect(l.readyAt(3, 3)).toBe(true);
  });

  it('gives surface chunks the material with the inverse hole and underground chunks the plain one', async () => {
    const scene = new THREE.Scene();
    const client = new (class extends StubClient {
      async request(key: string, urgent = false): Promise<BuiltMesh> {
        this.asked.push({ key, urgent });
        return { key, mesh: fakeMesh(), ms: 1 };
      }
    })();
    const streamer = new ChunkStreamer(heights, GRID.yBottom);
    const flags: boolean[] = [];
    const l = new CarvableLayer({
      scene, streamer, heights, client, hole: createHoleUniforms(8),
      material: (_slots, surface) => {
        flags.push(surface);
        return new THREE.MeshStandardMaterial();
      },
      seamMaterial: new THREE.MeshBasicMaterial(), depthMaterial: null,
    });
    await settle(l, { x: 100, y: 20, z: 100 });
    const surfaceAsked = client.asked.filter((a) => {
      const [cx, cy, cz] = parseChunkKey(a.key);
      return streamer.kind(cx, cy, cz) === 'surface';
    }).length;
    expect(flags.filter((f) => f).length).toBe(surfaceAsked);
    expect(flags.some((f) => !f)).toBe(true);
  });

  it('builds chunks nearest first and marks their columns ready in the hole texture', async () => {
    const { client, hole, l } = layer();
    const eye = { x: 100, y: 50, z: 100 };
    await settle(l, eye);
    expect(client.asked[0].key).toBe('3,1,3');
    expect(l.count()).toBeGreaterThan(4);
    expect(l.readyAt(3, 3)).toBe(true);
    const rect = hole.uHoleRect.value, n = hole.uHole.value.image.width;
    const i = Math.floor((3 * 32 + 16 - rect.x) / 32), k = Math.floor((3 * 32 + 16 - rect.y) / 32);
    expect((hole.uHole.value.image.data as Uint8Array)[k * n + i]).toBe(255);
    expect(rect.z).toBe(n * 32);
    // The hole edge sits on the column lines, where the mesh boundary and the seam skirt are.
    expect(Math.abs(rect.x % 32)).toBe(0);
    expect(Math.abs(rect.y % 32)).toBe(0);
  });

  it('drops far chunks and gives their columns back to the height grid', async () => {
    const { client, hole, l, scene } = layer();
    await settle(l, { x: 100, y: 50, z: 100 });
    const before = scene.children.length;
    await settle(l, { x: 100, y: 50, z: 2000 });
    expect(client.dropped.length).toBeGreaterThan(0);
    expect(l.readyAt(3, 3)).toBe(false);
    expect(scene.children.length).toBeLessThan(before);
    expect([...(hole.uHole.value.image.data as Uint8Array)].every((v) => v === 0)).toBe(true);
  });

  it('keeps the old mesh until the re-mesh arrives', async () => {
    const { client, l, scene } = layer();
    await settle(l, { x: 100, y: 50, z: 100 });
    const old = scene.children.filter((o) => o instanceof THREE.Mesh && (o as THREE.Mesh).geometry.getAttribute('position')?.getY(0) === 0).length;
    client.tag = 5;
    const asked = l.remesh(['3,1,3', '99,99,99']);
    expect(asked).toEqual(['3,1,3']);
    expect(l.readyAt(3, 3)).toBe(true);
    expect(client.asked[client.asked.length - 1]).toEqual({ key: '3,1,3', urgent: true });
    await flush();
    const now = scene.children.filter((o) => o instanceof THREE.Mesh && (o as THREE.Mesh).geometry.getAttribute('position')?.getY(0) === 0).length;
    expect(now).toBe(old - 1);
  });

  it('never takes a dropped result for air', async () => {
    const { client, l } = layer();
    client.dropNext.add('3,1,3');
    l.update({ x: 100, y: 50, z: 100 }, new Set(), 50);
    await flush();
    l.update({ x: 100, y: 50, z: 100 }, new Set(), 50);
    expect(l.readyAt(3, 3)).toBe(false);
    await settle(l, { x: 100, y: 50, z: 100 });
    expect(client.asked.filter((a) => a.key === '3,1,3').length).toBe(2);
    expect(l.readyAt(3, 3)).toBe(true);
  });

  it('keeps the old mesh when a re-mesh comes back dropped', async () => {
    const { client, l } = layer();
    await settle(l, { x: 100, y: 50, z: 100 });
    const n = l.count();
    client.dropNext.add('3,1,3');
    l.remesh(['3,1,3']);
    await flush();
    expect(l.count()).toBe(n);
    expect(l.readyAt(3, 3)).toBe(true);
  });

  it('asks once more for a chunk whose first build failed, after a delay', async () => {
    const { client, l, clock, logs } = layer();
    client.failNext.set('3,1,3', 1);
    await settle(l, { x: 100, y: 50, z: 100 });
    expect(l.readyAt(3, 3)).toBe(false);
    expect(client.asked.filter((a) => a.key === '3,1,3').length).toBe(1);
    clock.t = 2500;
    await settle(l, { x: 100, y: 50, z: 100 });
    expect(client.asked.filter((a) => a.key === '3,1,3').length).toBe(2);
    expect(l.readyAt(3, 3)).toBe(true);
    expect(logs.length).toBe(1);
  });

  it('gives up on a chunk whose retry fails too', async () => {
    const { client, l, clock } = layer();
    client.failNext.set('3,1,3', 5);
    await settle(l, { x: 100, y: 50, z: 100 });
    clock.t = 2500;
    await settle(l, { x: 100, y: 50, z: 100 });
    clock.t = 9000;
    await settle(l, { x: 100, y: 50, z: 100 });
    expect(client.asked.filter((a) => a.key === '3,1,3').length).toBe(2);
    expect(l.readyAt(3, 3)).toBe(false);
  });

  it('turns mesh data into geometry with every terrain attribute', () => {
    const g = meshGeometry(fakeMesh());
    for (const a of ['position', 'normal', 'aW0', 'aW1', 'aUnder', 'aCut', 'aGlint']) expect(g.getAttribute(a)).toBeDefined();
    expect(g.getIndex()!.count).toBe(3);
  });
});

describe('rocks over cut ground', () => {
  it('drops rocks whose ground is gone, only where asked to look', () => {
    const rocks = new Float32Array(ROCK_STRIDE * 3);
    rocks.set([10, 5, 10, 1], 0);
    rocks.set([20, 5, 20, 1], ROCK_STRIDE);
    rocks.set([30, 5, 30, 1], ROCK_STRIDE * 2);
    const solidity = (x: number, y: number) => (y !== 5 ? NaN : x === 10 ? -1 : x === 20 ? 1 : NaN);
    expect([...keepRocks(rocks, solidity, () => 5.5, () => true)].filter((_, i) => i % ROCK_STRIDE === 0)).toEqual([20, 30]);
    expect(keepRocks(rocks, solidity, () => 5.5, () => false).length).toBe(rocks.length);
  });

  it('tests the ground under a big rock, not below its centre', () => {
    const rocks = new Float32Array(ROCK_STRIDE);
    rocks.set([10, 12, 10, 6], 0); // a 6 m rock whose centre sits 2 m above the ground at 10 m
    const solidity = (_x: number, y: number) => (y < 10 ? 1 : -1);
    expect(keepRocks(rocks, solidity, () => 10, () => true).length).toBe(ROCK_STRIDE);
  });

  it('drops rocks a placed block covers at the base or the centre, where asked to look', () => {
    const rocks = new Float32Array(ROCK_STRIDE * 3);
    rocks.set([10.5, 10.3, 10.5, 1], 0); // base at 10 m, in the block placed at (10, 10, 10)
    rocks.set([20.5, 11.2, 20.5, 3], ROCK_STRIDE); // centre in the block placed at (20, 11, 20), one above its base
    rocks.set([30.5, 10.3, 30.5, 1], ROCK_STRIDE * 2); // nothing placed here
    const solidity = (_x: number, y: number) => (y < 10 ? 1 : -1);
    const cubes = ['10,10,10', '20,11,20'];
    const placed = (x: number, y: number, z: number) => cubes.includes(`${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`);
    expect([...keepRocks(rocks, solidity, () => 10, () => true, placed)].filter((_, i) => i % ROCK_STRIDE === 0)).toEqual([30.5]);
    expect(keepRocks(rocks, solidity, () => 10, () => false, placed).length).toBe(rocks.length);
    expect(keepRocks(rocks, solidity, () => 10, () => true).length).toBe(rocks.length);
  });
});

describe('carve batch', () => {
  it('sends the carves of one task once: the union of grids first, then the union of re-meshes', async () => {
    const calls: [string, string[]][] = [];
    const b = new CarveBatch({ sendGrids: (k) => calls.push(['grids', k]), remesh: (k) => calls.push(['remesh', k]) });
    expect(b.add(['1,1,1'], ['1,1,1', '2,1,1'])).toBe(true);
    expect(b.add(['1,1,1', '2,1,1'], ['2,1,1'])).toBe(false);
    expect(b.add(['3,1,1'], ['3,1,1'])).toBe(false);
    expect(calls).toEqual([]);
    await Promise.resolve();
    expect(calls).toEqual([
      ['grids', ['1,1,1', '2,1,1', '3,1,1']],
      ['remesh', ['1,1,1', '2,1,1', '3,1,1']],
    ]);
    expect(b.add(['4,1,1'], ['4,1,1'])).toBe(true);
    await Promise.resolve();
    expect(calls.length).toBe(4);
  });

  it('sends nothing once cleared', async () => {
    const calls: string[] = [];
    const b = new CarveBatch({ sendGrids: () => calls.push('grids'), remesh: () => calls.push('remesh') });
    b.add(['1,1,1'], ['1,1,1']);
    b.clear();
    await Promise.resolve();
    expect(calls).toEqual([]);
  });
});
