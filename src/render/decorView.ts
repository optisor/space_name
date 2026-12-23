import * as THREE from 'three';
import type { PlanetTypeId } from '../data/planetTypes';
import { TUNING as T } from '../data/tuning';
import type { DecorField } from '../decor/field';
import { ACCENT, GeoOut, LOOK_OF, LOOKS, genPiece } from '../decor/gen';
import { KIND, KINDS } from '../decor/kinds';
import { drawPiece, drawPieces, newOuts, type MeshOut, type Painter } from '../decor/mesh';
import { CY, H, KIND_AT, LIFT, R, SHADE, SIZE, STRIDE, TILT, X, Y, YAW, Z } from '../decor/shape';
import { THEMES, sideOf, themeOf } from '../decor/themes';
import { srgbToLinear } from './colour';
import { injectLight, LIGHT_KEY } from './lightShader';
import { WORLD_LOOKS } from './presets';
import { createCurveDepthMaterial, curveVertex, type WorldUniforms } from './terrainMaterial';

/**
 * One planet's decor drawing assets (procedural decor design, 4): the pool of generated shapes the middle and far rings
 * draw instanced, one vertex-coloured material per look, the shadow material of curved worlds, and the colours.
 */
export interface DecorKit {
  seed: number;
  round: boolean;
  pool: Map<string, THREE.BufferGeometry>;
  materials: THREE.MeshStandardMaterial[];
  depth: THREE.MeshDepthMaterial | null;
  paint: Painter;
  dispose(): void;
}

/**
 * A drawn mesh: instanced from the pool (ranges null) or merged from unique pieces (ranges: each piece's index start
 * and count). ids and xz (its middle) are by instance or by piece.
 */
export interface DecorMesh { mesh: THREE.Mesh; ids: Float64Array; xz: Float32Array; ranges: Uint32Array | null }

/** A material that reads the light grid and gets the horizon drop, as the rocks' does; vertex colours carry the detail. */
function litMaterial(world: WorldUniforms, key: string, o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ flatShading: true, vertexColors: true, ...o });
  m.userData.lit = true;
  m.onBeforeCompile = (shader) => {
    injectLight(shader, world);
    Object.assign(shader.uniforms, { uCurve: world.uCurve, uEye: world.uEye });
    shader.vertexShader = curveVertex(shader.vertexShader);
  };
  m.customProgramCacheKey = () => `decor-${key}-v${LIGHT_KEY}`;
  return m;
}

/**
 * A pool shape from a generated part: its tone, mixed toward the kind's accent by each vertex's accent share, as the
 * vertex colour. The instance colour (the kind's base times the piece's shade) multiplies it, so the accent is stored
 * as its ratio to the base, and a far piece carries the frost, rust or strata a near one has.
 */
function poolGeometry(g: GeoOut, base: readonly number[], accent: readonly number[]): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry(), col = new Float32Array(g.nv * 3);
  const ratio = [0, 1, 2].map((c) => Math.min(8, accent[c] / Math.max(base[c], 0.02)));
  for (let v = 0; v < g.nv; v++) for (let c = 0; c < 3; c++) col[v * 3 + c] = g.tone[v] * (1 - g.acc[v]) + ratio[c] * g.acc[v];
  geo.setAttribute('position', new THREE.BufferAttribute(g.pos.slice(0, g.nv * 3), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(g.nrm.slice(0, g.nv * 3), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(Uint16Array.from(g.idx.subarray(0, g.ni)), 1));
  geo.computeBoundingSphere();
  return geo;
}

const poolKey = (kind: number, theme: number, side: number, detail: number): string => `${kind}:${theme}:${side}:${detail}`;

export function createDecorKit(seed: number, typeId: PlanetTypeId, world: WorldUniforms): DecorKit {
  const style = WORLD_LOOKS[typeId].rocks, round = style.round, rock = srgbToLinear(style.colour);
  const bases = KINDS.map((k) => (k.colour === 0 ? rock : srgbToLinear(k.colour))), accents = ACCENT.map(srgbToLinear);
  const paint: Painter = { base: (k) => bases[k], accent: (k) => accents[k] };
  // The pool: per kind, one shape per theme (and per side for geodes), detail 0 and 1 for rock looks (100 in all).
  const pool = new Map<string, THREE.BufferGeometry>(), outs = Array.from({ length: LOOKS }, () => new GeoOut());
  for (const k of KINDS) for (let t = 0; t < 4; t++) for (let side = 0; side < (k.id === KIND.geode ? 2 : 1); side++) {
    for (const d of k.rockLook ? [0, 1] : [1]) {
      for (const o of outs) o.reset();
      const th = THEMES[k.id][t], ax = { y: (th.ay[0] + th.ay[1]) / 2, z: (th.az[0] + th.az[1]) / 2 };
      genPiece((seed ^ Math.imul(k.id * 16 + t * 2 + side + 1, 0x9e3779b1)) >>> 0, k.id, t, side, d === 0 ? 0.8 : 1.5, ax, round, outs);
      pool.set(poolKey(k.id, t, side, d), poolGeometry(outs[LOOK_OF[k.id]], paint.base(k.id), paint.accent(k.id)));
    }
  }
  const materials = [
    litMaterial(world, 'stone', { roughness: 0.95, metalness: 0 }),
    litMaterial(world, 'ice', { roughness: 0.35, metalness: 0 }),
    litMaterial(world, 'metal', { roughness: 0.5, metalness: 0.6 }),
    litMaterial(world, 'crystal', { roughness: 0.2, metalness: 0.1 }),
  ];
  const depth = world.uCurve.value > 0 ? createCurveDepthMaterial(world) : null;
  return {
    seed, round, pool, materials, depth, paint,
    dispose() {
      for (const g of pool.values()) g.dispose();
      for (const m of materials) m.dispose();
      depth?.dispose();
    },
  };
}

/** Which pool shape draws a piece far away: its kind, its area's theme, its side (geodes) and, for rock looks, detail 0 under 1 m. */
export function geometryKey(a: ArrayLike<number>, o: number): string {
  const k = a[o + KIND_AT], rock = KINDS[k].rockLook;
  return poolKey(k, themeOf(a, o), k === KIND.geode ? sideOf(a, o) : 0, rock && a[o + SIZE] < 1 ? 0 : 1);
}

const E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
/**
 * A pool instance's matrix: a rock look at its drawn middle, scaled by half its size and turned by its tilt and yaw;
 * any other on its foot, scaled to its radius and height, turned by its yaw. `q` overrides the turn.
 */
export function pieceMatrix(a: ArrayLike<number>, o: number, q: ArrayLike<number> | null, out: THREE.Matrix4): THREE.Matrix4 {
  if (KINDS[a[o + KIND_AT]].rockLook) {
    const t = a[o + TILT] - 0.5;
    Q.setFromEuler(E.set(t * 0.5, a[o + YAW], t * 0.4));
    P.set(a[o + X], a[o + CY], a[o + Z]);
    S.setScalar(a[o + SIZE] / 2);
  } else {
    Q.setFromEuler(E.set(0, a[o + YAW], 0));
    P.set(a[o + X], a[o + Y] + a[o + LIFT], a[o + Z]);
    S.set(a[o + R], a[o + H], a[o + R]);
  }
  if (q) Q.set(q[0], q[1], q[2], q[3]);
  return out.compose(P, Q, S);
}

interface Group { kind: number; key: string; m: number[]; shade: number[]; ids: number[]; xz: number[] }

/**
 * Pool instances gathered piece by piece as a chunk's squares join (the middle and far rings), so the work spreads
 * over frames inside the build budget; finish() makes the meshes, one per shape, with little left to do.
 */
export class InstanceBatch {
  private readonly groups = new Map<number, Group>();
  private readonly m4 = new THREE.Matrix4();
  /** Instances gathered so far: finish() costs about 0.15 µs each, on top of about 0.2 ms. */
  count = 0;

  /** Adds piece i of a list (STRIDE floats each, with its ids) when its size is `minSize` or more. */
  add(data: Float32Array, ids: ArrayLike<number>, i: number, minSize: number): void {
    const o = i * STRIDE;
    if (data[o + SIZE] < minSize) return;
    const k = data[o + KIND_AT], rock = KINDS[k].rockLook;
    // The pool shape as a number (geometryKey's parts), so grouping builds no string a piece.
    const code = ((k * 4 + themeOf(data, o)) * 2 + (k === KIND.geode ? sideOf(data, o) : 0)) * 2 + (rock && data[o + SIZE] < 1 ? 0 : 1);
    let g = this.groups.get(code);
    if (!g) this.groups.set(code, (g = { kind: k, key: geometryKey(data, o), m: [], shade: [], ids: [], xz: [] }));
    const e = pieceMatrix(data, o, null, this.m4).elements;
    for (let j = 0; j < 16; j++) g.m.push(e[j]);
    g.shade.push(data[o + SHADE]);
    g.ids.push(ids[i]);
    g.xz.push(data[o + X], data[o + Z]);
    this.count++;
  }

  /** The gathered instances as meshes, one per pool shape; the batch is empty after. */
  finish(kit: DecorKit): DecorMesh[] {
    const out: DecorMesh[] = [];
    for (const g of this.groups.values()) {
      const n = g.ids.length, mesh = new THREE.InstancedMesh(kit.pool.get(g.key)!, kit.materials[LOOK_OF[g.kind]], n);
      mesh.instanceMatrix.array.set(g.m);
      // Linear colours: the kind's base times each piece's shade.
      const [r, gr, b] = kit.paint.base(g.kind), col = new Float32Array(3 * n);
      for (let s = 0; s < n; s++) {
        col[3 * s] = r * g.shade[s];
        col[3 * s + 1] = gr * g.shade[s];
        col[3 * s + 2] = b * g.shade[s];
      }
      mesh.instanceColor = new THREE.InstancedBufferAttribute(col, 3);
      mesh.castShadow = mesh.receiveShadow = true;
      if (kit.depth) mesh.customDepthMaterial = kit.depth;
      out.push({ mesh, ids: Float64Array.from(g.ids), xz: Float32Array.from(g.xz), ranges: null });
    }
    this.groups.clear();
    this.count = 0;
    return out;
  }
}

/** Instanced meshes from the pool for the pieces of size `minSize` and up (the middle and far rings), one per shape. */
export function buildDecorMeshes(data: Float32Array, ids: Float64Array, kit: DecorKit, minSize: number): DecorMesh[] {
  const batch = new InstanceBatch();
  for (let i = 0; i < ids.length; i++) batch.add(data, ids, i, minSize);
  return batch.finish(kit);
}

/** Merged meshes of unique pieces (the near ring), one per look that has any, each knowing its pieces' index ranges. */
export function buildUniqueMeshes(outs: readonly MeshOut[], kit: DecorKit): DecorMesh[] {
  const out: DecorMesh[] = [];
  outs.forEach((o, look) => {
    if (!o.ni) return;
    const g = new THREE.BufferGeometry();
    // Views of the used part of the grown lists: only that is uploaded. 8-bit normals and linear colours, normalised.
    g.setAttribute('position', new THREE.BufferAttribute(o.pos.subarray(0, o.nv * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(o.nrm.subarray(0, o.nv * 3), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(o.col.subarray(0, o.nv * 3), 3, true));
    g.setIndex(new THREE.BufferAttribute(o.idx.subarray(0, o.ni), 1));
    // Bounds from the box the list kept as it grew: a walk over 100,000 vertices would take about 2 ms.
    const c = new THREE.Vector3((o.min[0] + o.max[0]) / 2, (o.min[1] + o.max[1]) / 2, (o.min[2] + o.max[2]) / 2);
    g.boundingSphere = new THREE.Sphere(c, Math.hypot(o.max[0] - o.min[0], o.max[1] - o.min[1], o.max[2] - o.min[2]) / 2);
    const mesh = new THREE.Mesh(g, kit.materials[look]), n = o.ids.length, ranges = new Uint32Array(2 * n);
    for (let i = 0; i < n; i++) {
      ranges[2 * i] = o.is[i];
      ranges[2 * i + 1] = o.ic[i];
    }
    mesh.castShadow = mesh.receiveShadow = true;
    if (kit.depth) mesh.customDepthMaterial = kit.depth;
    out.push({ mesh, ids: Float64Array.from(o.ids), xz: Float32Array.from(o.xz), ranges });
  });
  return out;
}

/**
 * The pieces outside the squares' lists that are there, as merged unique meshes: the wrecks and the pieces rolled from
 * their places (with their saved turn) within range of (x, z), but those `skip` names (rolling now, drawn on their
 * own). Searched wrecks stay; broken ones, and any under the base or over lost ground, go.
 */
export function buildLooseMeshes(decor: DecorField, kit: DecorKit, x = 0, z = 0, range = Infinity, skip: (id: number) => boolean = () => false): DecorMesh[] {
  const ids: number[] = [], rows: number[] = [], turns: (number[] | null)[] = [], wrecks = new Set(decor.wreckIds());
  for (const id of [...decor.movedIds(), ...wrecks]) {
    if (skip(id) || !decor.live(id)) continue;
    // turnOf looks the piece up itself, so locate it after.
    const turn = decor.state.moved.has(id) ? decor.turnOf(id) : null;
    if (!decor.locate(id)) continue;
    if (!wrecks.has(id) && Math.hypot(decor.arr[decor.off + X] - x, decor.arr[decor.off + Z] - z) > range) continue;
    ids.push(id);
    turns.push(turn);
    for (let j = 0; j < STRIDE; j++) rows.push(decor.arr[decor.off + j]);
  }
  const outs = newOuts();
  drawPieces(Float32Array.from(rows), ids, kit.seed, kit.round, kit.paint, (i) => turns[i], outs);
  return buildUniqueMeshes(outs, kit);
}

// All sixteen elements zero (makeScale leaves the last at 1), so the instance draws nothing.
const ZERO = new THREE.Matrix4().set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
/**
 * Hides a piece where it is drawn, allocating nothing: an instance's matrix zeroed, or a merged piece's index range
 * folded onto its first vertex (only that range is uploaded). False when none of the meshes draws it.
 */
export function hideInstance(meshes: readonly DecorMesh[], id: number): boolean {
  let found = false;
  for (const d of meshes) {
    const slot = d.ids.indexOf(id);
    if (slot < 0) continue;
    found = true;
    if (!d.ranges) {
      (d.mesh as THREE.InstancedMesh).setMatrixAt(slot, ZERO);
      (d.mesh as THREE.InstancedMesh).instanceMatrix.needsUpdate = true;
      return true;
    }
    const index = d.mesh.geometry.index!, a = index.array as Uint32Array, s = d.ranges[2 * slot], n = d.ranges[2 * slot + 1];
    a.fill(a[s], s, s + n);
    index.addUpdateRange(s, n);
    index.needsUpdate = true;
  }
  return found;
}

/** A rolling piece's own mesh (one per look it has), drawn in its own frame: the caller moves and turns it. */
export function rollingMesh(a: ArrayLike<number>, o: number, id: number, kit: DecorKit): THREE.Group {
  const outs = newOuts(), g = new THREE.Group();
  drawPiece(a, o, id, kit.seed, kit.round, kit.paint, null, outs, true);
  for (const d of buildUniqueMeshes(outs, kit)) g.add(d.mesh);
  return g;
}

/** Frees a drawn mesh: a merged one's own geometry, an instanced one's instance buffers (never a pool shape). */
export function disposeDecorMesh(d: DecorMesh): void {
  if (d.ranges) d.mesh.geometry.dispose();
  else (d.mesh as THREE.InstancedMesh).dispose();
}

/** Frees a rolling piece's own geometries. */
export function disposeRolling(g: THREE.Group): void {
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.geometry.dispose();
  });
}

/** A soft round puff: white, opaque in the middle and fading smoothly to clear at its edge, n × n texels. */
export function puffTexture(n = 32): THREE.DataTexture {
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.min(1, Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2)), i = (y * n + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = 255;
    data[i + 3] = Math.round(255 * (1 - d * d * (3 - 2 * d)));
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Puffs over the nearest vents (and vent taps): a few soft sprites rising and fading, at most puffMax vents. */
export class VentPuffs {
  private readonly sprites: THREE.Sprite[] = [];
  /** One texture for every puff (each sprite's material is its own, for its opacity). */
  private readonly map = puffTexture();
  private readonly material = new THREE.SpriteMaterial({ color: 0xe6ecdc, map: this.map, transparent: true, depthWrite: false, opacity: 0.4 });
  private clock = 0;

  constructor(private readonly scene: THREE.Scene) {
    const V = T.decor.vent;
    for (let i = 0; i < V.puffMax * 3; i++) {
      const s = new THREE.Sprite(this.material.clone());
      s.visible = false;
      this.sprites.push(s);
      scene.add(s);
    }
  }

  update(dt: number, vents: readonly { x: number; y: number; z: number }[], eye: THREE.Vector3): void {
    const V = T.decor.vent;
    this.clock += dt;
    // The first puffMax vents within range, found without allocating: each sprite reads its vent by walking the list.
    for (let i = 0; i < this.sprites.length; i++) {
      const s = this.sprites[i];
      const v = this.nth(vents, Math.floor(i / 3), eye, V.puffRange, V.puffMax);
      if (!v) {
        s.visible = false;
        continue;
      }
      const period = V.puff[0] + ((Math.abs(Math.sin(v.x * 12.9898 + v.z * 78.233)) * 43758.5453) % 1) * (V.puff[1] - V.puff[0]);
      const k = ((this.clock / period + (i % 3) / 3) % 1);
      s.visible = true;
      s.position.set(v.x, v.y + 0.6 + k * 6, v.z);
      s.scale.setScalar(0.8 + k * 3);
      (s.material as THREE.SpriteMaterial).opacity = 0.45 * (1 - k);
    }
  }

  /** The n-th vent within range of the eye (n below max), or null. */
  private nth(vents: readonly { x: number; y: number; z: number }[], n: number, eye: THREE.Vector3, range: number, max: number): { x: number; y: number; z: number } | null {
    if (n >= max) return null;
    let seen = 0;
    for (let i = 0; i < vents.length; i++) {
      const v = vents[i];
      if (Math.hypot(v.x - eye.x, v.z - eye.z) > range) continue;
      if (seen++ === n) return v;
    }
    return null;
  }

  dispose(): void {
    for (const s of this.sprites) {
      this.scene.remove(s);
      (s.material as THREE.Material).dispose();
    }
    this.material.dispose();
    this.map.dispose();
  }
}
