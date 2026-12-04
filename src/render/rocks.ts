import * as THREE from 'three';
import { mulberry32 } from '../core/random';
import { BASALT, SALT, SAND } from '../geology/materials';
import type { Landform } from '../landforms/types';
import { valueNoise3 } from '../world/noise';
import { srgbToLinear } from './colour';
import type { RockStyle } from './presets';
import { curveVertex, type WorldUniforms } from './terrainMaterial';

export interface RockSite { material: number; slope: number; height: number }
export type SiteFn = (x: number, z: number) => RockSite;
export const ROCK_STRIDE = 7;

const SIZE_EXP = 2.6;

const ss = (a: number, b: number, t: number) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

export function rimStrength(landforms: readonly Landform[], x: number, z: number): number {
  let best = 0;
  for (const l of landforms) {
    if (l.id !== 'crater' && l.id !== 'glassCrater') continue;
    const r = l.data[0];
    if (!(r > 0)) continue;
    const d = Math.hypot(x - l.x, z - l.z) / r;
    if (d > 3) continue;
    best = Math.max(best, (l.id === 'glassCrater' ? 1 : 0.6) * Math.exp(-(((d - 1.05) / 0.35) ** 2)));
  }
  return best;
}

export function chaosStrength(landforms: readonly Landform[], x: number, z: number): number {
  let best = 0;
  for (const l of landforms) if (l.id === 'chaos') best = Math.max(best, 1 - ss(0.85 * l.radius, l.radius, Math.hypot(x - l.x, z - l.z)));
  return best;
}

/** Rocks of 1 m or more per hectare at a site. */
export function densityAt(style: RockStyle, s: RockSite, rim: number, chaos: number): number {
  const soft = s.material === SAND || s.material === SALT ? 0.03 : 1;
  return style.plain * soft
    + style.rim * rim
    + style.talus * ss(18, 30, s.slope) * (1 - ss(44, 55, s.slope))
    + (s.material === BASALT ? style.lava : 0)
    + style.chaos * chaos;
}

/** Rocks for the square [x0, x0 + size) × [z0, z0 + size), deterministic from the seed and the square. */
export function scatterRocks(seed: number, x0: number, z0: number, size: number, style: RockStyle, site: SiteFn, landforms: readonly Landform[], minSize = 0.25): Float32Array {
  /** All rocks from minSize up, per rock of 1 m or more. */
  const ALL_PER_1M = 1 / Math.pow(minSize, SIZE_EXP);
  const r = mulberry32((seed ^ Math.imul(Math.round(x0) + 7919, 73856093) ^ Math.imul(Math.round(z0) + 104729, 19349663)) >>> 0);
  const maxDensity = style.plain + style.rim + style.talus + style.lava + style.chaos;
  const perM2 = (maxDensity * ALL_PER_1M) / 10000;
  const tries = Math.ceil(size * size * perM2 * 1.5);
  const out: number[] = [];
  for (let t = 0; t < tries; t++) {
    const x = x0 + r() * size, z = z0 + r() * size, u = r(), a = r(), b = r(), c = r(), keep = r();
    const s = site(x, z);
    const dens = densityAt(style, s, style.rim ? rimStrength(landforms, x, z) : 0, style.chaos ? chaosStrength(landforms, x, z) : 0);
    if (keep >= (dens * ALL_PER_1M) / 10000 / (perM2 * 1.5)) continue;
    const d = Math.min(style.maxSize, minSize * Math.pow(1 - u, -1 / SIZE_EXP));
    out.push(x, s.height - d * 0.5 * (0.15 + 0.3 * a), z, d, b * Math.PI * 2, c, 0.75 + 0.5 * a);
  }
  return Float32Array.from(out);
}

/** Four irregular low-poly rock shapes with axis ratios near 1 : 0.7 : 0.5. */
export function rockGeometries(seed: number, round: boolean): THREE.BufferGeometry[] {
  return [0, 1, 2, 3].map((n) => {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const p = g.attributes.position;
    const rr = mulberry32(seed * 31 + n + 1);
    const ax = [1, 0.62 + 0.25 * rr(), 0.42 + 0.2 * rr()];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + (round ? 0.08 : 0.28) * (valueNoise3(x * 2, y * 2, z * 2, seed + n * 17) - 0.5) * 2;
      p.setXYZ(i, x * ax[0] * k, y * ax[2] * k, z * ax[1] * k);
    }
    // PolyhedronGeometry is already non-indexed, so the normals are per face (flat shading).
    g.computeVertexNormals();
    return g;
  });
}

export function buildRockMeshes(rocks: Float32Array, geos: THREE.BufferGeometry[], style: RockStyle, world: WorldUniforms): THREE.InstancedMesh[] {
  const n = rocks.length / ROCK_STRIDE;
  const groups: number[][] = geos.map(() => []);
  for (let i = 0; i < n; i++) groups[Math.floor(rocks[i * ROCK_STRIDE + 5] * 997) % geos.length].push(i);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, flatShading: true });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uCurve: world.uCurve });
    shader.vertexShader = curveVertex(shader.vertexShader);
  };
  mat.customProgramCacheKey = () => 'rock-look-1';
  const base = new THREE.Color().setRGB(...srgbToLinear(style.colour), THREE.LinearSRGBColorSpace);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), at = new THREE.Vector3(), c = new THREE.Color();
  return groups.flatMap((ids, gi) => {
    if (!ids.length) return [];
    const mesh = new THREE.InstancedMesh(geos[gi], mat, ids.length);
    ids.forEach((i, slot) => {
      const o = i * ROCK_STRIDE, tilt = rocks[o + 5] - 0.5;
      e.set(tilt * 0.5, rocks[o + 4], tilt * 0.4);
      q.setFromEuler(e);
      sc.setScalar(rocks[o + 3] / 2);
      at.set(rocks[o], rocks[o + 1], rocks[o + 2]);
      mesh.setMatrixAt(slot, m4.compose(at, q, sc));
      mesh.setColorAt(slot, c.copy(base).multiplyScalar(rocks[o + 6]));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    return [mesh];
  });
}
