import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import { DIRS, hatchYaw, type Base } from './base';
import { MODULE_KEY } from './baseView';
import { BeltNet } from './belts';
import { part, type ModelMaterials } from './itemModels';

type Add = (o: THREE.Object3D, key: string) => void;
type Detach = (o: THREE.Object3D) => void;
type Meshes = [THREE.InstancedMesh, THREE.InstancedMesh, THREE.InstancedMesh, THREE.InstancedMesh, THREE.InstancedMesh, THREE.InstancedMesh, THREE.InstancedMesh];

const H = T.belts.height;
/** Colours (the storyboard's): the dark frame, the lighter running top and the yellow chevrons. */
const C = { frame: 0x2d3036, top: 0x4b5058, mark: 0xffe38a } as const;
/** M: the frame's width, the top's width and thickness. */
const FRAME_W = 0.9, TOP_W = 0.8;
export const TOP_T = 0.02;
/** A chevron: m across each wing, its stroke, how far apart they run along the top, and how far it stands off the top. */
const MARK = { wing: 0.2, stroke: 0.08, gap: 0.5, thick: 0.006, lift: 0.002 } as const;
/** The chevrons on one metre: they run MARK.gap apart along the ground, which a metre (slope or flat) covers 1 m of. */
const MARKS_PER = 2;
/** A fork's hub: the ring on its top, m to its outer and inner edge. It has one chevron going out toward each exit. */
const HUB = { out: 0.17, in: 0.11 } as const;
/** An upright metre: two rails 1 m tall each side, and buckets between them as wide, thick and high as these (m). */
const UP = { rail: 0.08, railDepth: 0.3, side: 0.36, bucketW: 0.56, bucketH: 0.14, bucketD: 0.16, gap: 0.5, bars: 2 } as const;
/** Buckets on one upright metre: they run UP.gap apart up its column. */
const BUCKETS_PER = 2;
/** Metres the instanced meshes hold before they are first rebuilt bigger. */
const START = 64;

/** A slab one metre long along +z, its top face at y = 0 and `depth` deep, `w` wide. */
function slab(w: number, depth: number): THREE.BoxGeometry {
  return new THREE.BoxGeometry(w, depth, 1).translate(0, -depth / 2, 0) as THREE.BoxGeometry;
}

/** A box FRAME_W wide and 1 m long along +z, from y = 0 up to y = 1: a metre's frame, stretched to its height. */
function column(): THREE.BufferGeometry {
  return new THREE.BoxGeometry(FRAME_W, 1, 1).translate(0, 0.5, 0);
}

/**
 * A wedge FRAME_W wide and 1 m long along +z, its bottom at y = 0, its top rising from 0 at z = −0.5 to 1 at z = 0.5:
 * the frame under a ramp's top, over the frame's level part, stretched to the ramp's rise.
 */
function wedge(): THREE.BufferGeometry {
  // Drawn in the (z, y) plane, then extruded across x.
  const shape = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0.5, 1)]);
  return new THREE.ExtrudeGeometry(shape, { depth: FRAME_W, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(FRAME_W / 2, 0, 0);
}

/** One rail of an upright metre: from y = 0 to 1, middled on the origin across and along. */
function rail(): THREE.BufferGeometry {
  return new THREE.BoxGeometry(UP.rail, 1, UP.railDepth).translate(0, 0.5, 0);
}

/** One bucket of an upright metre: between the rails, standing a little forward (+z) of the column's middle, its bottom at y = 0. */
function bucket(): THREE.BufferGeometry {
  return new THREE.BoxGeometry(UP.bucketW, UP.bucketH, UP.bucketD).translate(0, UP.bucketH / 2, 0.05);
}

/** A flat chevron pointing +z, lying on y = 0 (MARK.thick up), middled on the origin. */
function chevron(): THREE.BufferGeometry {
  const { wing: w, stroke: t } = MARK, a = (w + t) / 2;
  // In the shape's plane, x across and y = −forward (the turn below lays it flat with its tip toward +z).
  const pts: [number, number][] = [[0, a], [w, a - w], [w, a - w - t], [0, a - t], [-w, a - w - t], [-w, a - w]];
  const shape = new THREE.Shape(pts.map(([x, v]) => new THREE.Vector2(x, -v)));
  return new THREE.ExtrudeGeometry(shape, { depth: MARK.thick, bevelEnabled: false }).rotateX(-Math.PI / 2);
}

/** A flat ring lying on y = 0 (MARK.thick up), middled on the origin: a fork's hub. */
function hub(): THREE.BufferGeometry {
  const ring = (r: number): THREE.Vector2[] => Array.from({ length: 8 }, (_, i) => new THREE.Vector2(Math.cos((i + 0.5) * Math.PI / 4) * r, Math.sin((i + 0.5) * Math.PI / 4) * r));
  const shape = new THREE.Shape(ring(HUB.out));
  shape.holes.push(new THREE.Path(ring(HUB.in)));
  return new THREE.ExtrudeGeometry(shape, { depth: MARK.thick, bevelEnabled: false }).rotateX(-Math.PI / 2);
}

/** A belt fork as plain meshes (material network), for the build ghost and its picture: a belt metre with a hub and chevrons ahead and to both sides. */
export function buildFork(mats: ModelMaterials): THREE.Group {
  const root = new THREE.Group(), mark = mats.get(C.mark, { rough: 0.6 });
  part(slab(FRAME_W, H - TOP_T), mats.get(C.frame, { metal: 0.3, rough: 0.6 }), root, 0, H - TOP_T, 0);
  part(slab(TOP_W, TOP_T), mats.get(C.top, { rough: 0.85 }), root, 0, H, 0);
  part(hub(), mark, root, 0, H + MARK.lift, 0);
  for (const yaw of [0, Math.PI / 2, -Math.PI / 2]) {
    const c = new THREE.Group();
    c.rotation.y = yaw;
    part(chevron(), mark, c, 0, H + MARK.lift, 0.32);
    root.add(c);
  }
  return root;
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
 * One upright belt metre as plain meshes, for the build ghost and the strip's picture: two rails 1 m tall with
 * crossbars, and two buckets between them; carrying up, tipping out toward +z; the origin is the middle of the cell's floor.
 */
export function buildUpBeltMetre(mats: ModelMaterials): THREE.Group {
  const root = new THREE.Group(), frame = mats.get(C.frame, { metal: 0.3, rough: 0.6 }), mark = mats.get(C.mark, { rough: 0.6 });
  for (const x of [-UP.side, UP.side]) part(rail(), frame, root, x, 0, 0);
  for (let i = 0; i < UP.bars; i++) part(new THREE.BoxGeometry(2 * UP.side, 0.05, 0.05), frame, root, 0, (i + 0.5) / UP.bars, -0.1);
  for (let i = 0; i < BUCKETS_PER; i++) part(bucket(), mark, root, 0, 0.1 + i * UP.gap, 0);
  return root;
}

/**
 * The belts in the scene (conveyor belts, 4 and 5): each metre's top, one sloped piece from its back edge's height to
 * its front edge's as `BeltNet` gives them (the riders ride it), the chevrons running along it, and its frame from its
 * floor up under the top: a column to the top's low edge and, on a ramp, a wedge from there to its high edge. Seven
 * instanced meshes from the shared standard materials, in the scene from the start
 * (shown while the shaders warm, with no belts too); laid out again when the base changes, and made again bigger,
 * with the same geometry and materials, when the metres outgrow them. The chevrons step forward each frame at the
 * belts' speed, so the belt is seen to run; that allocates nothing.
 */
export class BeltView {
  /** The frame's columns, the tops, the chevrons and the ramps' frame wedges. */
  meshes: Meshes;
  private readonly geos: THREE.BufferGeometry[];
  private readonly mats: THREE.Material[];
  private cap: number;
  private base: Base | null = null;
  private rev = -1;
  private warming = true;
  private readonly net = new BeltNet();
  /** The pieces: one a metre, flat or a slope. */
  private segs = 0;
  /** Per piece (metre): its back edge's middle, its front edge's, its length and its turn (a quaternion). */
  private sx = new Float64Array(0);
  private sy = new Float64Array(0);
  private sz = new Float64Array(0);
  private ex = new Float64Array(0);
  private ey = new Float64Array(0);
  private ez = new Float64Array(0);
  private len = new Float64Array(0);
  private quat = new Float64Array(0);
  private ramps = 0;
  /** The forks drawn, and each exit of one: the fork's middle (its top), and the way out as DIRS has it. */
  private hubs = 0;
  private outs: { x: number; y: number; z: number; dx: number; dz: number; yaw: number }[] = [];
  /** Per piece: the metre (index into the base's belts) it draws. */
  private owner = new Int32Array(0);
  /** The upright metres: each one's cell middle, its floor's height and its turn. */
  private ups = 0;
  private ux = new Float64Array(0);
  private uy = new Float64Array(0);
  private uz = new Float64Array(0);
  private uyaw = new Float64Array(0);
  // Scratch.
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');
  private static readonly ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(private readonly add: Add, private readonly detach: Detach, mats: ModelMaterials, capacity = START) {
    this.geos = [column(), slab(TOP_W, TOP_T), chevron(), wedge(), rail(), bucket(), hub()];
    const frame = mats.get(C.frame, { metal: 0.3, rough: 0.6 });
    const mark = mats.get(C.mark, { rough: 0.6 });
    this.mats = [frame, mats.get(C.top, { rough: 0.85 }), mark, frame, frame, mark, mark];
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

  /** Upright metres drawn now. */
  get upCount(): number {
    return this.ups;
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
    this.sx = new Float64Array(n);
    this.sy = new Float64Array(n);
    this.sz = new Float64Array(n);
    this.ex = new Float64Array(n);
    this.ey = new Float64Array(n);
    this.ez = new Float64Array(n);
    this.len = new Float64Array(n);
    this.quat = new Float64Array(4 * n);
    this.owner = new Int32Array(n);
    this.ux = new Float64Array(n);
    this.uy = new Float64Array(n);
    this.uz = new Float64Array(n);
    this.uyaw = new Float64Array(n);
    this.segs = 0;
    this.ramps = 0;
    this.ups = 0;
    this.hubs = 0;
    this.outs = [];
    const rails = this.meshes[4];
    for (let i = 0; i < n; i++) {
      const b = belts[i], [dx, dz] = DIRS[b.dir], cx = b.x + 0.5, cz = b.z + 0.5, net = this.net;
      if (net.isUp(i)) {
        // An upright metre: two rails now; its buckets are placed each frame.
        const u = this.ups++, yaw = hatchYaw(b.dir), floor = b.y + b.floor;
        this.ux[u] = cx;
        this.uy[u] = floor;
        this.uz[u] = cz;
        this.uyaw[u] = yaw;
        this.q.setFromEuler(this.e.set(0, yaw, 0, 'YXZ'));
        for (let r = 0; r < 2; r++) {
          const side = r ? UP.side : -UP.side;
          this.m.compose(this.p.set(cx + Math.cos(yaw) * side, floor, cz - Math.sin(yaw) * side), this.q, this.s.set(1, 1, 1));
          rails.setMatrixAt(2 * u + r, this.m);
        }
        continue;
      }
      this.owner[this.segs] = i;
      if (net.isFork(i)) {
        const y = net.surface(i, 0) + MARK.lift;
        this.meshes[6].setMatrixAt(this.hubs++, this.m.makeTranslation(cx, y, cz));
        for (const j of net.exitsOf(i)) {
          const ox = belts[j].x - b.x, oz = belts[j].z - b.z;
          this.outs.push({ x: cx, y, z: cz, dx: ox, dz: oz, yaw: Math.atan2(ox, oz) });
        }
      }
      this.piece(cx - dx / 2, net.surface(i, 0), cz - dz / 2, cx + dx / 2, net.surface(i, 1), cz + dz / 2, hatchYaw(b.dir));
      if (net.isRamp(i)) this.ramps++;
    }
    rails.instanceMatrix.needsUpdate = this.meshes[6].instanceMatrix.needsUpdate = true;
    const [frame, top, , wedges] = this.meshes;
    let w = 0;
    for (let k = 0; k < this.segs; k++) {
      this.matrixAt(k, (this.sx[k] + this.ex[k]) / 2, (this.sy[k] + this.ey[k]) / 2, (this.sz[k] + this.ez[k]) / 2, this.len[k]);
      top.setMatrixAt(k, this.m);
      // The frame stands level on the floor, up to under the top's low edge; a ramp's wedge rises toward its high edge.
      const bi = this.owner[k], b = belts[bi], cx = b.x + 0.5, cz = b.z + 0.5, yaw = hatchYaw(b.dir), floor = b.y + b.floor, rise = this.ey[k] - this.sy[k];
      const low = Math.min(this.sy[k], this.ey[k]) - TOP_T;
      this.m.compose(this.p.set(cx, floor, cz), this.q.setFromEuler(this.e.set(0, yaw, 0, 'YXZ')), this.s.set(1, low - floor, 1));
      frame.setMatrixAt(k, this.m);
      if (!this.net.isRamp(bi)) continue;
      this.m.compose(this.p.set(cx, low, cz), this.q.setFromEuler(this.e.set(0, rise > 0 ? yaw : yaw + Math.PI, 0, 'YXZ')), this.s.set(1, Math.abs(rise), 1));
      wedges.setMatrixAt(w++, this.m);
    }
    frame.instanceMatrix.needsUpdate = top.instanceMatrix.needsUpdate = wedges.instanceMatrix.needsUpdate = true;
    this.writeCounts();
  }

  /**
   * Each frame: in step with the base, then the chevrons where the belts' run has carried them by `time` s: MARK.gap
   * apart along the ground, at the belts' speed (as the riders go), on each metre's top, up or down its slope. Allocates
   * nothing once in step.
   */
  update(base: Base, time: number): void {
    this.sync(base);
    const marks = this.meshes[2], gap = MARK.gap, n = this.segs;
    let c = 0;
    if (n) {
      const phase = (((time * T.belts.speed) % gap) + gap) % gap;
      for (let k = 0; k < n; k++) {
        if (this.net.isFork(this.owner[k])) continue;
        for (let u = phase; u < 1; u += gap) {
          this.matrixAt(k, this.sx[k] + (this.ex[k] - this.sx[k]) * u, this.sy[k] + (this.ey[k] - this.sy[k]) * u + MARK.lift, this.sz[k] + (this.ez[k] - this.sz[k]) * u, 1);
          marks.setMatrixAt(c++, this.m);
        }
      }
      // A fork's: one from its hub out toward each exit, growing from the ring's edge so that no two run into each other.
      for (let k = 0; k < this.outs.length; k++) {
        const o = this.outs[k];
        const size = Math.min(1, Math.max(0, (phase - HUB.out) / ((MARK.wing + MARK.stroke) / 2)));
        if (size === 0) continue;
        this.q.setFromEuler(this.e.set(0, o.yaw, 0, 'YXZ'));
        marks.setMatrixAt(c++, this.m.compose(this.p.set(o.x + o.dx * phase, o.y, o.z + o.dz * phase), this.q, this.s.set(size, 1, size)));
      }
      marks.count = c;
      marks.instanceMatrix.needsUpdate = true;
    }
    this.moveBuckets(time);
  }

  /** The buckets: UP.gap apart up each upright metre's column, climbing at the belts' speed (the same phase on every metre, so a column's run on). */
  private moveBuckets(time: number): void {
    const buckets = this.meshes[5], n = this.ups;
    if (!n) {
      if (!this.warming) buckets.count = 0;
      return;
    }
    const gap = UP.gap, phase = (((time * T.belts.speed) % gap) + gap) % gap;
    let c = 0;
    for (let k = 0; k < n; k++) {
      this.q.setFromEuler(this.e.set(0, this.uyaw[k], 0, 'YXZ'));
      for (let u = phase; u < 1; u += gap) {
        // A bucket near the top is held under the rails' top.
        this.m.compose(this.p.set(this.ux[k], this.uy[k] + Math.min(u, 1 - UP.bucketH), this.uz[k]), this.q, this.s.set(1, 1, 1));
        buckets.setMatrixAt(c++, this.m);
      }
    }
    buckets.count = c;
    buckets.instanceMatrix.needsUpdate = true;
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

  /** The frame's, the top's and the wedges' counts; while the shaders warm, each mesh draws at least one (unseen) instance. */
  private writeCounts(): void {
    const [frame, top, marks, wedges, rails, buckets, hubs] = this.meshes;
    hubs.count = this.hubs;
    frame.count = top.count = this.segs;
    wedges.count = this.ramps;
    rails.count = 2 * this.ups;
    if (!this.segs) marks.count = 0;
    if (!this.ups) buckets.count = 0;
    if (!this.warming) return;
    for (const mesh of this.meshes)
      if (mesh.count === 0) {
        mesh.setMatrixAt(0, BeltView.ZERO);
        mesh.instanceMatrix.needsUpdate = true;
        mesh.count = 1;
      }
  }

  /** The instanced meshes for `metres` metres, in the scene. */
  private make(metres: number): Meshes {
    const sizes = [metres, metres, Math.max(MARKS_PER, DIRS.length) * metres, metres, 2 * metres, BUCKETS_PER * metres, metres];
    const out = this.geos.map((g, i) => {
      const mesh = new THREE.InstancedMesh(g, this.mats[i], sizes[i]);
      mesh.instanceMatrix.setUsage(i === 2 || i === 5 ? THREE.DynamicDrawUsage : THREE.StaticDrawUsage);
      // Instances spread over the base: the mesh's own bounds would not follow them.
      mesh.frustumCulled = false;
      mesh.castShadow = i !== 2 && i < 5;
      mesh.receiveShadow = true;
      mesh.count = 0;
      this.add(mesh, MODULE_KEY);
      return mesh;
    }) as Meshes;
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
