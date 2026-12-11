import * as THREE from 'three';
import type { HeightField } from '../planetgen/heightField';
import { ROCK_STRIDE } from '../render/rocks';
import type { HoleUniforms } from '../render/terrainMaterial';
import type { BuiltMesh } from '../voxel/builder';
import { holeMask, seamSkirt, type ChunkStreamer } from '../voxel/chunks';
import { columnKey } from '../voxel/digGrid';
import type { MeshData } from '../voxel/mesher';
import { CHUNK, type Vec3 } from '../voxel/solidity';

export function meshGeometry(m: MeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(m.normals, 3));
  g.setAttribute('aW0', new THREE.BufferAttribute(m.weights0, 4));
  g.setAttribute('aW1', new THREE.BufferAttribute(m.weights1, 4));
  g.setAttribute('aUnder', new THREE.BufferAttribute(m.under, 4));
  g.setAttribute('aCut', new THREE.BufferAttribute(m.cut, 4));
  g.setAttribute('aGlint', new THREE.BufferAttribute(m.glint, 4));
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  g.computeBoundingSphere();
  return g;
}

/**
 * Rocks (ROCK_STRIDE floats each: x, y, z, size, …) whose ground is still there. Only rocks where `check` says so
 * are tested: half a metre under the ground height at the rock (`ground`) must be solid. A rock's centre sits up to
 * a third of its size above the ground, so the centre is no guide. Unknown solidity (NaN) keeps the rock.
 */
export function keepRocks(
  rocks: Float32Array,
  solidity: (x: number, y: number, z: number) => number,
  ground: (x: number, z: number) => number,
  check: (x: number, z: number) => boolean,
): Float32Array {
  const keep: number[] = [];
  let dropped = false;
  for (let o = 0; o < rocks.length; o += ROCK_STRIDE) {
    const x = rocks[o], z = rocks[o + 2];
    if (check(x, z) && solidity(x, ground(x, z) - 0.5, z) <= 0) {
      dropped = true;
      continue;
    }
    for (let k = 0; k < ROCK_STRIDE; k++) keep.push(rocks[o + k]);
  }
  return dropped ? Float32Array.from(keep) : rocks;
}

export interface CarvableClient {
  request(key: string, urgent?: boolean): Promise<BuiltMesh>;
  drop(key: string): void;
}

export interface CarvableOptions {
  scene: THREE.Scene;
  streamer: ChunkStreamer;
  heights: HeightField;
  client: CarvableClient;
  /** A terrain material for a chunk's slots, styled for the current view mode; no hole. */
  material(slots: number[]): THREE.MeshStandardMaterial;
  seamMaterial: THREE.Material;
  hole: HoleUniforms;
  depthMaterial: THREE.Material | null;
  onInstalled?(r: BuiltMesh, urgent: boolean): void;
  log?(message: string): void;
}

interface Slot {
  cx: number;
  cy: number;
  cz: number;
  state: 'waiting' | 'ready' | 'failed';
  /** The request whose answer this slot takes; numbered across the layer, so an old slot's answer never fits a new one. */
  version: number;
  mesh: THREE.Mesh | null;
}

/** The carvable chunks around the camera, the columns they cover in the height grid's hole, and the seam skirt. */
export class CarvableLayer {
  readonly meshTimes: number[] = [];
  private readonly chunks = new Map<string, Slot>();
  private readyCols = new Set<string>();
  private seam: THREE.Mesh | null = null;
  private seamOn = true;
  private eye: Vec3 = { x: 0, y: 0, z: 0 };
  private origin = { x: NaN, z: NaN };
  private dirty = true;
  private seq = 0;

  constructor(private readonly o: CarvableOptions) {}

  update(eye: Vec3, dug: ReadonlySet<string>, budget = 6): void {
    this.eye = { x: eye.x, y: eye.y, z: eye.z };
    const st = this.o.streamer;
    for (const [key, c] of this.chunks) if (!st.keep(c.cx, c.cy, c.cz, eye, dug)) this.remove(key);
    let room = budget;
    for (const c of this.chunks.values()) if (c.state === 'waiting') room--;
    for (const w of st.wanted(eye, dug)) {
      if (room <= 0) break;
      if (this.chunks.has(w.key)) continue;
      const slot: Slot = { cx: w.cx, cy: w.cy, cz: w.cz, state: 'waiting', version: 0, mesh: null };
      this.chunks.set(w.key, slot);
      this.ask(w.key, slot, false);
      room--;
    }
    this.refresh();
  }

  /** Urgent re-meshes of the named chunks this layer holds; returns the keys it asked for. */
  remesh(keys: Iterable<string>): string[] {
    const asked: string[] = [];
    for (const key of keys) {
      const slot = this.chunks.get(key);
      if (!slot) continue;
      this.ask(key, slot, true);
      asked.push(key);
    }
    return asked;
  }

  readyAt(cx: number, cz: number): boolean {
    return this.readyCols.has(columnKey(cx, cz));
  }

  restyle(style: (m: THREE.MeshStandardMaterial) => void): void {
    for (const c of this.chunks.values()) if (c.mesh) style(c.mesh.material as THREE.MeshStandardMaterial);
  }

  setSeamVisible(on: boolean): void {
    this.seamOn = on;
    if (this.seam) this.seam.visible = on;
  }

  count(): number {
    let n = 0;
    for (const c of this.chunks.values()) if (c.mesh) n++;
    return n;
  }

  dispose(): void {
    for (const key of [...this.chunks.keys()]) this.remove(key);
    if (this.seam) {
      this.o.scene.remove(this.seam);
      this.seam.geometry.dispose();
      this.seam = null;
    }
  }

  private ask(key: string, slot: Slot, urgent: boolean): void {
    const version = (slot.version = ++this.seq);
    this.o.client.request(key, urgent).then(
      (r) => this.install(key, version, r, urgent),
      (err: unknown) => {
        const s = this.chunks.get(key);
        if (!s || s.version !== version) return;
        // A failed re-mesh keeps the old mesh; a failed first build leaves the column to the height grid.
        if (s.state === 'waiting') s.state = 'failed';
        this.o.log?.(`Chunk ${key} could not be built: ${err instanceof Error ? err.message : String(err)}`);
      },
    );
  }

  private install(key: string, version: number, r: BuiltMesh, urgent: boolean): void {
    const slot = this.chunks.get(key);
    if (!slot || slot.version !== version) return;
    // A dropped answer is not air: nothing was built. A first build is forgotten so the next update asks again;
    // a re-mesh keeps the old mesh.
    if (r.dropped) {
      if (slot.state === 'waiting') this.chunks.delete(key);
      return;
    }
    this.free(slot);
    if (r.mesh) {
      const mesh = new THREE.Mesh(meshGeometry(r.mesh), this.o.material(r.mesh.slots));
      mesh.castShadow = mesh.receiveShadow = true;
      if (this.o.depthMaterial) mesh.customDepthMaterial = this.o.depthMaterial;
      this.o.scene.add(mesh);
      slot.mesh = mesh;
      this.meshTimes.push(r.ms);
      if (this.meshTimes.length > 64) this.meshTimes.shift();
    }
    if (slot.state !== 'ready') this.dirty = true;
    slot.state = 'ready';
    this.o.onInstalled?.(r, urgent);
    this.refresh();
  }

  private free(slot: Slot): void {
    if (!slot.mesh) return;
    this.o.scene.remove(slot.mesh);
    slot.mesh.geometry.dispose();
    (slot.mesh.material as THREE.Material).dispose();
    slot.mesh = null;
  }

  private remove(key: string): void {
    const slot = this.chunks.get(key);
    if (!slot) return;
    this.free(slot);
    this.chunks.delete(key);
    this.o.client.drop(key);
    this.dirty = true;
  }

  /** Recomputes ready columns; when they or the window moved, rewrites the hole texture and the seam skirt. */
  private refresh(): void {
    const n = this.o.hole.uHole.value.image.width;
    const ox = Math.floor(this.eye.x / CHUNK) - (n >> 1), oz = Math.floor(this.eye.z / CHUNK) - (n >> 1);
    if (!this.dirty && ox === this.origin.x && oz === this.origin.z) return;
    this.dirty = false;
    this.origin = { x: ox, z: oz };
    const st = this.o.streamer;
    const cols = new Map<string, [number, number]>();
    for (const c of this.chunks.values()) cols.set(columnKey(c.cx, c.cz), [c.cx, c.cz]);
    const ready = new Set<string>();
    for (const [key, [cx, cz]] of cols) {
      const s = st.span(cx, cz);
      if (!s) continue;
      let all = true;
      for (let cy = s.lo; cy <= s.hi && all; cy++) all = this.chunks.get(`${cx},${cy},${cz}`)?.state === 'ready';
      if (all) ready.add(key);
    }
    this.readyCols = ready;
    const isReady = (cx: number, cz: number) => ready.has(columnKey(cx, cz));
    const tex = this.o.hole.uHole.value;
    (tex.image.data as Uint8Array).set(holeMask(isReady, ox, oz, n));
    tex.needsUpdate = true;
    // On the column lines, where the seam skirt hangs and the mesh boundary sits within ±0.5 m (preflight D1).
    this.o.hole.uHoleRect.value.set(ox * CHUNK, oz * CHUNK, n * CHUNK, 0);
    const pairs = [...ready].map((k) => k.split(',').map(Number) as [number, number]);
    const sk = seamSkirt(this.o.heights, isReady, pairs);
    if (this.seam) {
      this.o.scene.remove(this.seam);
      this.seam.geometry.dispose();
      this.seam = null;
    }
    if (sk.index.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(sk.positions, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(sk.normals, 3));
      g.setIndex(new THREE.BufferAttribute(sk.index, 1));
      g.computeBoundingSphere();
      this.seam = new THREE.Mesh(g, this.o.seamMaterial);
      this.seam.receiveShadow = true;
      this.seam.visible = this.seamOn;
      this.o.scene.add(this.seam);
    }
  }
}
