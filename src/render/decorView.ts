import * as THREE from 'three';
import type { PlanetTypeId } from '../data/planetTypes';
import { TUNING as T } from '../data/tuning';
import { KIND, KINDS } from '../decor/kinds';
import type { DecorField } from '../decor/field';
import { themeOf } from '../decor/themes';
import { BOX_W, CY, H, KIND_AT, LIFT, R, SHADE, SIZE, STRIDE, TILT, X, Y, YAW, Z } from '../decor/shape';
import { srgbToLinear } from './colour';
import { injectLight, LIGHT_KEY } from './lightShader';
import { WORLD_LOOKS } from './presets';
import { createRockKit, type RockKit } from './rocks';
import { curveVertex, type WorldUniforms } from './terrainMaterial';

type Look = 'stone' | 'ice' | 'metal' | 'crystal';
const LOOK_OF: Record<number, Look> = {
  [KIND.meteorite]: 'metal', [KIND.wreck]: 'metal', [KIND.iceBoulder]: 'ice', [KIND.iceSpike]: 'ice', [KIND.stainedIce]: 'ice',
  [KIND.glass]: 'crystal',
};

export interface DecorKit {
  rock: RockKit;
  /** Unit shapes of the other kinds: foot at y 0, radius 1, height 1 (a box: half length 1). */
  geos: Record<string, THREE.BufferGeometry>;
  materials: Record<Look, THREE.MeshStandardMaterial>;
  dispose(): void;
}

/** A drawn mesh and the piece id of each of its instances. */
export interface DecorMesh { mesh: THREE.InstancedMesh; ids: Float64Array }

/** A material that reads the light grid and gets the horizon drop, as the rocks' does. */
function litMaterial(world: WorldUniforms, key: string, o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ flatShading: true, ...o });
  m.userData.lit = true;
  m.onBeforeCompile = (shader) => {
    injectLight(shader, world);
    Object.assign(shader.uniforms, { uCurve: world.uCurve, uEye: world.uEye });
    shader.vertexShader = curveVertex(shader.vertexShader);
  };
  m.customProgramCacheKey = () => `decor-${key}${LIGHT_KEY}`;
  return m;
}

/** Shifts a geometry so its foot sits at y 0. */
const onFoot = (g: THREE.BufferGeometry, h = 1): THREE.BufferGeometry => g.translate(0, h / 2, 0);

export function createDecorKit(seed: number, typeId: PlanetTypeId, world: WorldUniforms): DecorKit {
  const rock = createRockKit(seed, WORLD_LOOKS[typeId].rocks, world);
  const half = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const geos: Record<string, THREE.BufferGeometry> = {
    iceSpike: onFoot(new THREE.ConeGeometry(1, 1, 6)),
    geode: new THREE.SphereGeometry(1, 10, 6, 0, Math.PI, 0, Math.PI / 2),
    pillar: onFoot(new THREE.CylinderGeometry(0.8, 1, 1, 10)),
    basalt: onFoot(new THREE.CylinderGeometry(1, 1, 1, 6)),
    vent: onFoot(new THREE.CylinderGeometry(0.3, 1, 1, 14)),
    wreck: onFoot(new THREE.BoxGeometry(2, 1, 2 * BOX_W)),
    concretion: half,
  };
  const materials: Record<Look, THREE.MeshStandardMaterial> = {
    stone: litMaterial(world, 'stone', { roughness: 0.95, metalness: 0 }),
    ice: litMaterial(world, 'ice', { roughness: 0.35, metalness: 0 }),
    metal: litMaterial(world, 'metal', { roughness: 0.5, metalness: 0.6 }),
    crystal: litMaterial(world, 'crystal', { roughness: 0.2, metalness: 0.1 }),
  };
  return {
    rock, geos, materials,
    dispose() {
      rock.dispose();
      for (const g of Object.values(geos)) g.dispose();
      for (const m of Object.values(materials)) m.dispose();
    },
  };
}

/** Which shape draws a piece: rock looks use the rock shapes (detail 0 under 1 m), the rest their kind's. */
export function geometryKey(a: ArrayLike<number>, o: number): string {
  const k = a[o + KIND_AT];
  if (KINDS[k].rockLook) return `rock:${themeOf(a, o)}:${a[o + SIZE] < 1 ? 0 : 1}`;
  return Object.keys(KIND).find((name) => KIND[name as keyof typeof KIND] === k)!;
}

const E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
/**
 * A piece's matrix: a rock look at its drawn middle, scaled by half its size and turned by its tilt and yaw (as the
 * old rocks); any other on its foot, scaled to its radius and height, turned by its yaw. `q` overrides the turn (a
 * rolled piece).
 */
export function pieceMatrix(a: ArrayLike<number>, o: number, q: [number, number, number, number] | null, out: THREE.Matrix4): THREE.Matrix4 {
  if (KINDS[a[o + KIND_AT]].rockLook) {
    const t = a[o + TILT] - 0.5;
    Q.setFromEuler(E.set(t * 0.5, a[o + YAW], t * 0.4));
    P.set(a[o + X], a[o + CY], a[o + Z]);
    S.setScalar(a[o + SIZE] / 2);
  } else {
    Q.setFromEuler(E.set(0, a[o + YAW], 0));
    P.set(a[o + X], a[o + Y] + a[o + LIFT], a[o + Z]);
    // Unit shapes: radius 1 (a box: half length 1, half width BOX_W), height 1.
    S.set(a[o + R], a[o + H], a[o + R]);
  }
  if (q) Q.set(q[0], q[1], q[2], q[3]);
  return out.compose(P, Q, S);
}

/** Instanced meshes for the pieces of size `minSize` and up, one per shape, each knowing its pieces' ids. */
export function buildDecorMeshes(data: Float32Array, ids: Float64Array, kit: DecorKit, minSize: number): DecorMesh[] {
  const groups = new Map<string, number[]>();
  for (let i = 0; i < data.length / STRIDE; i++) {
    if (data[i * STRIDE + SIZE] < minSize) continue;
    const key = geometryKey(data, i * STRIDE), g = groups.get(key);
    if (g) g.push(i);
    else groups.set(key, [i]);
  }
  const m4 = new THREE.Matrix4(), c = new THREE.Color(), out: DecorMesh[] = [];
  for (const [key, list] of groups) {
    const rock = key.startsWith('rock:'), [, shape, detail] = key.split(':');
    const geo = rock ? kit.rock.geos[(detail === '0' ? 4 : 0) + Number(shape)] : kit.geos[key];
    const k = data[list[0] * STRIDE + KIND_AT], look = LOOK_OF[k] ?? 'stone';
    const mesh = new THREE.InstancedMesh(geo, kit.materials[look], list.length), own = new Float64Array(list.length);
    list.forEach((i, slot) => {
      const o = i * STRIDE, kind = data[o + KIND_AT];
      mesh.setMatrixAt(slot, pieceMatrix(data, o, null, m4));
      const base = kind === KIND.rock ? kit.rock.base : c.setRGB(...srgbToLinear(KINDS[kind].colour), THREE.LinearSRGBColorSpace);
      mesh.setColorAt(slot, c.copy(base).multiplyScalar(data[o + SHADE]));
      own[slot] = ids[i];
    });
    mesh.castShadow = mesh.receiveShadow = true;
    if (kit.rock.depth) mesh.customDepthMaterial = kit.rock.depth;
    out.push({ mesh, ids: own });
  }
  return out;
}

/**
 * The pieces outside the squares' lists that are there: the wrecks (their own floats) and the pieces rolled from their
 * places (drawn with their saved turn) within range of (x, z). Searched wrecks stay; broken ones, and any under the base
 * or over lost ground, go.
 */
export function buildLooseMeshes(decor: DecorField, kit: DecorKit, x = 0, z = 0, range = Infinity): DecorMesh[] {
  const ids: number[] = [], rows: number[] = [], wrecks = new Set(decor.wreckIds());
  for (const id of [...decor.movedIds(), ...wrecks]) {
    if (!decor.live(id) || !decor.locate(id)) continue;
    // Moved pieces only within range of (x, z); wrecks wherever they are.
    if (!wrecks.has(id) && Math.hypot(decor.arr[decor.off + X] - x, decor.arr[decor.off + Z] - z) > range) continue;
    ids.push(id);
    for (let j = 0; j < STRIDE; j++) rows.push(decor.arr[decor.off + j]);
  }
  const out = buildDecorMeshes(Float32Array.from(rows), Float64Array.from(ids), kit, 0), m4 = new THREE.Matrix4();
  for (const d of out) {
    for (let slot = 0; slot < d.ids.length; slot++) {
      const id = d.ids[slot];
      if (!decor.state.moved.has(id)) continue;
      // turnOf looks the piece up itself, so locate it after.
      const turn = decor.turnOf(id);
      decor.locate(id);
      d.mesh.setMatrixAt(slot, pieceMatrix(decor.arr, decor.off, turn, m4));
    }
    d.mesh.instanceMatrix.needsUpdate = true;
  }
  return out;
}

// All sixteen elements zero (makeScale leaves the last at 1), so the instance draws nothing.
const ZERO = new THREE.Matrix4().set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
/** Hides a piece where it is drawn: its instance's matrix zeroed. False when none of the meshes draws it. */
export function hideInstance(meshes: readonly DecorMesh[], id: number): boolean {
  for (const d of meshes) {
    const slot = d.ids.indexOf(id);
    if (slot < 0) continue;
    d.mesh.setMatrixAt(slot, ZERO);
    d.mesh.instanceMatrix.needsUpdate = true;
    return true;
  }
  return false;
}

/** Puffs over the nearest vents (and vent taps): a few sprites rising and fading, at most puffMax vents. */
export class VentPuffs {
  private readonly sprites: THREE.Sprite[] = [];
  private readonly material = new THREE.SpriteMaterial({ color: 0xe6ecdc, transparent: true, depthWrite: false, opacity: 0.4 });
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
  }
}
