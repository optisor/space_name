import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import { DIRS, hatchYaw, type Base } from './base';
import { MODULE_KEY } from './baseView';
import { BeltNet } from './belts';
import { part, type ModelMaterials } from './itemModels';

type Add = (o: THREE.Object3D, key: string) => void;
type Detach = (o: THREE.Object3D) => void;

const H = T.belts.height;
/** Colours (the storyboard's): the dark frame, the lighter running top and the yellow chevrons. */
const C = { frame: 0x2d3036, top: 0x4b5058, mark: 0xffe38a } as const;
/** M: the frame's width, the top's width and thickness. */
const FRAME_W = 0.9, TOP_W = 0.8, TOP_T = 0.02;
/** A chevron: m across each wing, its stroke, how far apart they run along the top, and how far it stands off the top. */
const MARK = { wing: 0.2, stroke: 0.08, gap: 0.5, thick: 0.006, lift: 0.002 } as const;
/** The most chevrons on one metre's path: a ramp's 0.5 + √2 m at MARK.gap. */
const MARKS_PER = 4;
/** Metres the instanced meshes hold before they are first rebuilt bigger. */
const START = 64;

/** A slab one metre long along +z, its top face at y = 0 and `depth` deep, `w` wide. */
function slab(w: number, depth: number): THREE.BoxGeometry {
  return new THREE.BoxGeometry(w, depth, 1).translate(0, -depth / 2, 0) as THREE.BoxGeometry;
}

/** A flat chevron pointing +z, lying on y = 0 (MARK.thick up), middled on the origin. */
function chevron(): THREE.BufferGeometry {
  const { wing: w, stroke: t } = MARK, a = (w + t) / 2;
  // In the shape's plane, x across and y = −forward (the turn below lays it flat with its tip toward +z).
  const pts: [number, number][] = [[0, a], [w, a - w], [w, a - w - t], [0, a - t], [-w, a - w - t], [-w, a - w]];
  const shape = new THREE.Shape(pts.map(([x, v]) => new THREE.Vector2(x, -v)));
  return new THREE.ExtrudeGeometry(shape, { depth: MARK.thick, bevelEnabled: false }).rotateX(-Math.PI / 2);
}

/**
 * One belt metre as plain meshes (conveyor belts, 4), for the build ghost and the strip's picture: the frame, the top
 * and two chevrons, carrying toward +z; the origin is the middle of the cell's floor.
 */
export function buildBeltMetre(mats: ModelMaterials): THREE.Group {
  const root = new THREE.Group();
  part(slab(FRAME_W, H - TOP_T), mats.get(C.frame, { metal: 0.3, rough: 0.6 }), root, 0, H - TOP_T, 0);
  part(slab(TOP_W, TOP_T), mats.get(C.top, { rough: 0.85 }), root, 0, H, 0);
  for (const z of [-0.25, 0.25]) part(chevron(), mats.get(C.mark, { rough: 0.6 }), root, 0, H + MARK.lift, z);
  return root;
}

/**
 * The belts in the scene (conveyor belts, 4): each metre's frame, its top and the chevrons running along it, a metre
 * whose next is a block higher or lower drawn as a flat back half and a slope up or down to the next metre's top
 * middle (the riders' path). Three instanced meshes from the shared standard materials, in the scene from the start
 * (shown while the shaders warm, with no belts too); laid out again when the base changes, and made again bigger,
 * with the same geometry and materials, when the metres outgrow them. The chevrons step forward each frame at the
 * belts' speed, so the belt is seen to run; that allocates nothing.
 */
export class BeltView {
  /** The frame, the top and the chevrons. */
  meshes: [THREE.InstancedMesh, THREE.InstancedMesh, THREE.InstancedMesh];
  private readonly geos: [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry];
  private readonly mats: [THREE.Material, THREE.Material, THREE.Material];
  private cap: number;
  private base: Base | null = null;
  private rev = -1;
  private warming = true;
  private readonly net = new BeltNet();
  /** The path's pieces: each metre's 1 (flat) or 2 (a ramp: its back half, then the slope). */
  private segs = 0;
  /** Per piece: its start, its end, its length and its turn (a quaternion). */
  private sx = new Float64Array(0);
  private sy = new Float64Array(0);
  private sz = new Float64Array(0);
  private ex = new Float64Array(0);
  private ey = new Float64Array(0);
  private ez = new Float64Array(0);
  private len = new Float64Array(0);
  private quat = new Float64Array(0);
  /** Per metre: its first piece, and how many it has. */
  private first = new Int32Array(0);
  private count = new Uint8Array(0);
  private ramps = 0;
  // Scratch.
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');
  private static readonly ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(private readonly add: Add, private readonly detach: Detach, mats: ModelMaterials, capacity = START) {
    this.geos = [slab(FRAME_W, H - TOP_T), slab(TOP_W, TOP_T), chevron()];
    // The slab's top sits on the path; the frame hangs below the top.
    this.geos[0].translate(0, -TOP_T, 0);
    this.mats = [mats.get(C.frame, { metal: 0.3, rough: 0.6 }), mats.get(C.top, { rough: 0.85 }), mats.get(C.mark, { rough: 0.6 })];
    this.cap = Math.max(1, capacity);
    this.meshes = this.make(this.cap);
  }

  /** How many metres the meshes hold now. */
  get capacity(): number {
    return this.cap;
  }

  /** Metres drawn as ramps now. */
  get rampCount(): number {
    return this.ramps;
  }

  /** The scene's shaders are compiled: meshes with nothing to draw draw nothing. */
  warmed(): void {
    this.warming = false;
    this.writeCounts();
  }

  /** Lays the metres out again when the base changed (a new base, or its revision). */
  sync(base: Base): void {
    if (base === this.base && base.revision === this.rev) return;
    this.base = base;
    this.rev = base.revision;
    const belts = base.belts, n = belts.length;
    if (n > this.cap) this.grow(Math.max(n, this.cap * 2));
    this.net.rebuild(belts);
    this.sx = new Float64Array(2 * n);
    this.sy = new Float64Array(2 * n);
    this.sz = new Float64Array(2 * n);
    this.ex = new Float64Array(2 * n);
    this.ey = new Float64Array(2 * n);
    this.ez = new Float64Array(2 * n);
    this.len = new Float64Array(2 * n);
    this.quat = new Float64Array(8 * n);
    this.first = new Int32Array(n);
    this.count = new Uint8Array(n);
    this.segs = 0;
    this.ramps = 0;
    for (let i = 0; i < n; i++) {
      const b = belts[i], [dx, dz] = DIRS[b.dir], j = this.net.next(i);
      const dy = j >= 0 ? belts[j].y - b.y : 0, cx = b.x + 0.5, cz = b.z + 0.5, y = b.y + H, yaw = hatchYaw(b.dir);
      this.first[i] = this.segs;
      if (dy === 0) {
        this.piece(cx - dx / 2, y, cz - dz / 2, cx + dx / 2, y, cz + dz / 2, yaw);
        this.count[i] = 1;
      } else {
        this.piece(cx - dx / 2, y, cz - dz / 2, cx, y, cz, yaw);
        this.piece(cx, y, cz, cx + dx, y + dy, cz + dz, yaw);
        this.count[i] = 2;
        this.ramps++;
      }
    }
    const [frame, top] = this.meshes;
    for (let k = 0; k < this.segs; k++) {
      this.matrixAt(k, (this.sx[k] + this.ex[k]) / 2, (this.sy[k] + this.ey[k]) / 2, (this.sz[k] + this.ez[k]) / 2, this.len[k]);
      frame.setMatrixAt(k, this.m);
      top.setMatrixAt(k, this.m);
    }
    frame.instanceMatrix.needsUpdate = top.instanceMatrix.needsUpdate = true;
    this.writeCounts();
  }

  /** Each frame: in step with the base, then the chevrons where the belts' run has carried them by `time` s. Allocates nothing once in step. */
  update(base: Base, time: number): void {
    this.sync(base);
    const marks = this.meshes[2], gap = MARK.gap, n = this.first.length;
    if (!n) return;
    const phase = (((time * T.belts.speed) % gap) + gap) % gap;
    let c = 0;
    for (let i = 0; i < n; i++) {
      const f = this.first[i], last = f + this.count[i];
      let k = f, from = 0;
      for (let s = phase; k < last; s += gap) {
        while (k < last && s >= from + this.len[k]) from += this.len[k++];
        if (k >= last) break;
        const t = (s - from) / this.len[k];
        this.matrixAt(k, this.sx[k] + (this.ex[k] - this.sx[k]) * t, this.sy[k] + (this.ey[k] - this.sy[k]) * t + MARK.lift, this.sz[k] + (this.ez[k] - this.sz[k]) * t, 1);
        marks.setMatrixAt(c++, this.m);
      }
    }
    marks.count = c;
    marks.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const mesh of this.meshes) {
      this.detach(mesh);
      mesh.dispose();
    }
    for (const g of this.geos) g.dispose();
  }

  /** A path piece from s to e, along the metre's yaw, pitched up or down to meet e. */
  private piece(sx: number, sy: number, sz: number, ex: number, ey: number, ez: number, yaw: number): void {
    const k = this.segs++, run = Math.hypot(ex - sx, ez - sz), rise = ey - sy;
    this.sx[k] = sx;
    this.sy[k] = sy;
    this.sz[k] = sz;
    this.ex[k] = ex;
    this.ey[k] = ey;
    this.ez[k] = ez;
    this.len[k] = Math.hypot(run, rise);
    // Up the slope is a negative turn about x for a piece along +z.
    this.q.setFromEuler(this.e.set(-Math.atan2(rise, run), yaw, 0, 'YXZ'));
    this.quat[4 * k] = this.q.x;
    this.quat[4 * k + 1] = this.q.y;
    this.quat[4 * k + 2] = this.q.z;
    this.quat[4 * k + 3] = this.q.w;
  }

  /** Writes into `m` a placement at (x, y, z) with piece k's turn, stretched to `length` along it. */
  private matrixAt(k: number, x: number, y: number, z: number, length: number): void {
    const o = 4 * k;
    this.q.set(this.quat[o], this.quat[o + 1], this.quat[o + 2], this.quat[o + 3]);
    this.m.compose(this.p.set(x, y, z), this.q, this.s.set(1, 1, length));
  }

  /** The frame's and the top's counts; while the shaders warm, each mesh draws at least one (unseen) instance. */
  private writeCounts(): void {
    const [frame, top, marks] = this.meshes;
    frame.count = top.count = this.segs;
    if (!this.first.length) marks.count = 0;
    if (!this.warming) return;
    for (const mesh of this.meshes)
      if (mesh.count === 0) {
        mesh.setMatrixAt(0, BeltView.ZERO);
        mesh.instanceMatrix.needsUpdate = true;
        mesh.count = 1;
      }
  }

  /** The three instanced meshes for `metres` metres, in the scene. */
  private make(metres: number): [THREE.InstancedMesh, THREE.InstancedMesh, THREE.InstancedMesh] {
    const sizes = [2 * metres, 2 * metres, MARKS_PER * metres];
    const out = this.geos.map((g, i) => {
      const mesh = new THREE.InstancedMesh(g, this.mats[i], sizes[i]);
      mesh.instanceMatrix.setUsage(i === 2 ? THREE.DynamicDrawUsage : THREE.StaticDrawUsage);
      // Instances spread over the base: the mesh's own bounds would not follow them.
      mesh.frustumCulled = false;
      mesh.castShadow = i < 2;
      mesh.receiveShadow = true;
      mesh.count = 0;
      this.add(mesh, MODULE_KEY);
      return mesh;
    }) as [THREE.InstancedMesh, THREE.InstancedMesh, THREE.InstancedMesh];
    return out;
  }

  /** Makes the meshes again for more metres, with the same geometry and materials; the old ones leave the scene. */
  private grow(metres: number): void {
    for (const mesh of this.meshes) {
      this.detach(mesh);
      mesh.dispose();
    }
    this.cap = metres;
    this.meshes = this.make(metres);
  }
}
