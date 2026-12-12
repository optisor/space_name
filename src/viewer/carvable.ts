import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import type { HeightField } from '../planetgen/heightField';
import { ROCK_STRIDE } from '../render/rocks';
import type { HoleUniforms } from '../render/terrainMaterial';
import type { BuiltMesh } from '../voxel/builder';
import { holeMask, seamSkirt, type ChunkStreamer } from '../voxel/chunks';
import { columnKey } from '../voxel/blocks';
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
 * a third of its size above the ground, so the centre is no guide. Unknown solidity (NaN) keeps the rock. A rock
 * that `placed` says a placed block covers (just above its base, or at its centre) goes too, or it pokes through.
 */
export function keepRocks(
  rocks: Float32Array,
  solidity: (x: number, y: number, z: number) => number,
  ground: (x: number, z: number) => number,
  check: (x: number, z: number) => boolean,
  placed?: (x: number, y: number, z: number) => boolean,
): Float32Array {
  const keep: number[] = [];
  let dropped = false;
  for (let o = 0; o < rocks.length; o += ROCK_STRIDE) {
    const x = rocks[o], z = rocks[o + 2];
    const gone = (gy: number) => solidity(x, gy - 0.5, z) <= 0 || (placed !== undefined && (placed(x, gy + 0.05, z) || placed(x, rocks[o + 1], z)));
    if (check(x, z) && gone(ground(x, z))) {
      dropped = true;
      continue;
    }
    for (let k = 0; k < ROCK_STRIDE; k++) keep.push(rocks[o + k]);
  }
  return dropped ? Float32Array.from(keep) : rocks;
}

/** Where a batch of carves goes: the changed dig grids first, then the re-meshes that read them. */
export interface CarveSink {
  sendGrids(keys: string[]): void;
  remesh(keys: string[]): void;
}

/**
 * Collects the carves of one task (a burst of cuts in one frame) and sends them once, from a microtask: one grids
 * message with every changed chunk, then one urgent re-mesh per chunk, instead of a message and a build per cut.
 */
export class CarveBatch {
  private readonly grids = new Set<string>();
  private readonly keys = new Set<string>();
  private due = false;

  constructor(private readonly sink: CarveSink, private readonly schedule: (f: () => void) => void = (f) => queueMicrotask(f)) {}

  /** Adds a carve's changed grids and re-mesh keys; true when it starts a new batch. */
  add(changed: Iterable<string>, remesh: Iterable<string>): boolean {
    for (const k of changed) this.grids.add(k);
    for (const k of remesh) this.keys.add(k);
    if (this.due) return false;
    this.due = true;
    this.schedule(() => this.flush());
    return true;
  }

  /** Sends what is waiting now; a later scheduled flush then finds nothing. */
  flush(): void {
    if (!this.due) return;
    this.due = false;
    const grids = [...this.grids], keys = [...this.keys];
    this.grids.clear();
    this.keys.clear();
    if (grids.length) this.sink.sendGrids(grids);
    if (grids.length || keys.length) this.sink.remesh(keys);
  }

  /** Forgets what is waiting, without sending it. */
  clear(): void {
    this.due = false;
    this.grids.clear();
    this.keys.clear();
  }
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
  /**
   * A terrain material for a chunk's slots, styled for the current view mode. Surface chunks get the hole's inverse
   * test (they discard outside ready columns, so their edge stops on the column line); underground chunks no hole.
   */
  material(slots: number[], surface: boolean): THREE.MeshStandardMaterial;
  /** The seam skirt's material: a terrain material whose first slot is the regolith look. */
  seamMaterial: THREE.Material;
  hole: HoleUniforms;
  depthMaterial: THREE.Material | null;
  onInstalled?(r: BuiltMesh, urgent: boolean): void;
  log?(message: string): void;
  /** Milliseconds, for the retry delay; performance.now by default. */
  now?(): number;
}


const NONE: ReadonlySet<string> = new Set();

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
  private dugChunks: ReadonlySet<string> = NONE;
  private seam: THREE.Mesh | null = null;
  private seamOn = true;
  private eye: Vec3 = { x: 0, y: 0, z: 0 };
  private origin = { x: NaN, z: NaN };
  private dirty = true;
  private seq = 0;
  /** Chunks whose first build failed once: when they may be asked again (only once). */
  private readonly retries = new Map<string, number>();
  private readonly now: () => number;

  constructor(private readonly o: CarvableOptions) {
    this.now = o.now ?? (() => performance.now());
  }

  /** `dug` holds the column keys of dug columns, `dugChunks` the keys of chunks whose mesh reads a dig grid. */
  update(eye: Vec3, dug: ReadonlySet<string>, budget = 6, dugChunks: ReadonlySet<string> = NONE): void {
    this.eye = { x: eye.x, y: eye.y, z: eye.z };
    this.dugChunks = dugChunks;
    const st = this.o.streamer;
    for (const [key, c] of this.chunks) if (!st.keep(c.cx, c.cy, c.cz, eye, dug, dugChunks)) this.remove(key);
    let room = budget;
    for (const c of this.chunks.values()) if (c.state === 'waiting') room--;
    const now = this.now();
    for (const w of st.wanted(eye, dug, dugChunks)) {
      if (room <= 0) break;
      if (this.chunks.has(w.key)) continue;
      const retry = this.retries.get(w.key);
      if (retry !== undefined && now < retry) continue;
      const slot: Slot = { cx: w.cx, cy: w.cy, cz: w.cz, state: 'waiting', version: 0, mesh: null };
      this.chunks.set(w.key, slot);
      // A dug underground chunk now waiting holds its column back from ready (see refresh).
      if (w.kind === 'under' && dugChunks.has(w.key)) this.dirty = true;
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
        const why = err instanceof Error ? err.message : String(err);
        // A failed re-mesh keeps the old mesh. A failed first build is asked once more after a delay (the slot is
        // forgotten until then); if that fails too, the column stays with the height grid.
        if (s.state === 'waiting') {
          if (!this.retries.has(key)) {
            this.retries.set(key, this.now() + T.voxel.retryMs);
            this.chunks.delete(key);
            this.o.log?.(`Chunk ${key} could not be built, trying again: ${why}`);
            return;
          }
          s.state = 'failed';
        }
        this.o.log?.(`Chunk ${key} could not be built: ${why}`);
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
      const mesh = new THREE.Mesh(meshGeometry(r.mesh), this.o.material(r.mesh.slots, this.o.streamer.kind(slot.cx, slot.cy, slot.cz, this.dugChunks) === 'surface'));
      mesh.castShadow = mesh.receiveShadow = true;
      if (this.o.depthMaterial) mesh.customDepthMaterial = this.o.depthMaterial;
      this.o.scene.add(mesh);
      slot.mesh = mesh;
      this.meshTimes.push(r.ms);
      if (this.meshTimes.length > 64) this.meshTimes.shift();
    }
    if (slot.state !== 'ready') this.dirty = true;
    slot.state = 'ready';
    this.retries.delete(key);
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
    // Columns with a dug chunk below their surface span still waiting: their crater may reach into it, so a column not
    // yet ready stays with the height grid until it arrives, or the crater floor would show a hole for a few frames.
    // A column already ready stays ready (a carve that reaches a new chunk must not bring the undug tile back).
    const held = new Set<string>();
    for (const [key, c] of this.chunks) {
      cols.set(columnKey(c.cx, c.cz), [c.cx, c.cz]);
      if (c.state === 'waiting' && this.dugChunks.has(key) && st.kind(c.cx, c.cy, c.cz, this.dugChunks) === 'under') held.add(columnKey(c.cx, c.cz));
    }
    const ready = new Set<string>();
    for (const [key, [cx, cz]] of cols) {
      const s = st.span(cx, cz);
      if (!s || (held.has(key) && !this.readyCols.has(key))) continue;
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
    this.o.hole.uHoleRect.value.set(ox * CHUNK, oz * CHUNK, n * CHUNK, T.voxel.holeInset);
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
      // The terrain look's attributes: all regolith (the material's first slot), no tint, no cut, no glint.
      const count = sk.positions.length / 3, w0 = new Float32Array(count * 4);
      for (let v = 0; v < count; v++) w0[v * 4] = 1;
      g.setAttribute('aW0', new THREE.BufferAttribute(w0, 4));
      for (const name of ['aW1', 'aUnder', 'aCut', 'aGlint']) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * 4), 4));
      g.setIndex(new THREE.BufferAttribute(sk.index, 1));
      g.computeBoundingSphere();
      this.seam = new THREE.Mesh(g, this.o.seamMaterial);
      this.seam.receiveShadow = true;
      this.seam.visible = this.seamOn;
      this.o.scene.add(this.seam);
    }
  }
}
