import * as THREE from 'three';
import { mulberry32 } from '../core/random';
import { BASALT, SALT, SAND, TALUS } from '../geology/materials';
import type { Landform } from '../landforms/types';
import { valueNoise3 } from '../world/noise';
import { srgbToLinear } from './colour';
import type { RockStyle } from './presets';
import { injectLight, LIGHT_KEY } from './lightShader';
import { createCurveDepthMaterial, curveVertex, type WorldUniforms } from './terrainMaterial';

export interface RockSite { material: number; slope: number; height: number }
export type SiteFn = (x: number, z: number) => RockSite;
/** Floats per rock: [x, y, z, diameter, yaw, tilt, shade, shape]. Shape is an integer 0 to 3. */
export const ROCK_STRIDE = 8;

const SIZE_EXP = 2.6;

const ss = (a: number, b: number, t: number) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

/**
 * How strongly crater boulder fields cover (x, z), 0 to 1. Craters with an age carry blocks thrown out from bedrock:
 * some on the floor, most at the rim, thinning as (r / R)⁻³ over the ejecta to 2 radii, fading as (1 − age)³, and only
 * for craters big enough to reach bedrock (20 to 80 m across). Glassed craters and older records without an age keep
 * the first rule: a ring at the rim, full on glassed craters and 0.6 on others.
 */
export function rimStrength(landforms: readonly Landform[], x: number, z: number): number {
  let best = 0;
  for (const l of landforms) {
    if (l.id !== 'crater' && l.id !== 'glassCrater') continue;
    const r = l.data[0];
    if (!(r > 0)) continue;
    const d = Math.hypot(x - l.x, z - l.z) / r;
    if (d > 3) continue;
    let v: number;
    if (l.id === 'crater' && l.data.length >= 3) {
      const shape = d < 1 ? 0.3 + 0.7 * ss(0.7, 1, d) : d < 2 ? d ** -3 * (1 - ss(1.7, 2, d)) : 0;
      v = (1 - l.data[2]) ** 3 * ss(20, 80, 2 * r) * shape;
    } else v = (l.id === 'glassCrater' ? 1 : 0.6) * Math.exp(-(((d - 1.05) / 0.35) ** 2));
    if (v > best) best = v;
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
  const steep = ss(18, 30, s.slope) * (1 - ss(44, 55, s.slope));
  return style.plain * soft
    + style.rim * rim
    + (s.material === TALUS ? style.scree : style.talus * steep)
    + (s.material === BASALT ? style.lava : 0)
    + style.chaos * chaos;
}

/** Rocks for the square [x0, x0 + size) × [z0, z0 + size), deterministic from the seed and the square. */
export function scatterRocks(seed: number, x0: number, z0: number, size: number, style: RockStyle, site: SiteFn, landforms: readonly Landform[], minSize = 0.25): Float32Array {
  /** All rocks from minSize up, per rock of 1 m or more. */
  const ALL_PER_1M = 1 / Math.pow(minSize, SIZE_EXP);
  const r = mulberry32((seed ^ Math.imul(Math.round(x0) + 7919, 73856093) ^ Math.imul(Math.round(z0) + 104729, 19349663)) >>> 0);
  const maxDensity = style.plain + style.rim + Math.max(style.talus, style.scree) + style.lava + style.chaos;
  const perM2 = (maxDensity * ALL_PER_1M) / 10000;
  const tries = Math.ceil(size * size * perM2 * 1.5);
  const out: number[] = [];
  // Only landforms that can reach this square: rim boulders reach 3 crater radii, chaos fields their own radius.
  const cx = x0 + size / 2, cz = z0 + size / 2;
  const near = landforms.filter((l) => {
    if (l.id !== 'crater' && l.id !== 'glassCrater' && l.id !== 'chaos') return false;
    const reach = (l.id === 'chaos' ? l.radius : 3 * (l.data[0] || 0)) + size / 2;
    return Math.abs(l.x - cx) <= reach && Math.abs(l.z - cz) <= reach;
  });
  for (let t = 0; t < tries; t++) {
    // Every random value is drawn on every try, before the keep test, so the result is deterministic.
    const x = x0 + r() * size, z = z0 + r() * size, u = r(), a = r(), b = r(), c = r(), keep = r(), shadeR = r(), shapeR = r();
    const s = site(x, z);
    const dens = densityAt(style, s, style.rim ? rimStrength(near, x, z) : 0, style.chaos ? chaosStrength(near, x, z) : 0);
    if (keep >= (dens * ALL_PER_1M) / 10000 / (perM2 * 1.5)) continue;
    const d = Math.min(style.maxSize, minSize * Math.pow(1 - u, -1 / SIZE_EXP));
    // Nominal height H = d / 2. The buried fraction f is 15 to 45%, so the centre sits at H × (0.5 − f) above the ground.
    const H = 0.5 * d;
    const f = 0.15 + 0.3 * a;
    out.push(x, s.height + H * (0.5 - f), z, d, b * Math.PI * 2, c, 0.75 + 0.5 * shadeR, Math.min(3, Math.floor(shapeR * 4)));
  }
  return Float32Array.from(out);
}

/**
 * Eight irregular low-poly rock shapes. Indices 0–3 are the four shapes at icosahedron detail 1;
 * indices 4–7 are the same four shapes at detail 0 (20 triangles), used for rocks under 1 m.
 */
export function rockGeometries(seed: number, round: boolean): THREE.BufferGeometry[] {
  const shape = (n: number, detail: number) => {
    const g = new THREE.IcosahedronGeometry(1, detail);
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
  };
  return [1, 0].flatMap((detail) => [0, 1, 2, 3].map((n) => shape(n, detail)));
}

/**
 * Shared rock assets for one world: geometries, one material, the optional shadow depth material and the base colour.
 * Make one kit per planet. Callers dispose a chunk's meshes with mesh.dispose(), which frees only instance buffers;
 * dispose() here frees the geometries and materials, and is called when the planet changes.
 */
export interface RockKit {
  geos: THREE.BufferGeometry[];
  material: THREE.MeshStandardMaterial;
  /** Shadow depth material for curved worlds; null on flat ones. */
  depth: THREE.MeshDepthMaterial | null;
  base: THREE.Color;
  dispose(): void;
}

export function createRockKit(seed: number, style: RockStyle, world: WorldUniforms): RockKit {
  const geos = rockGeometries(seed, style.round);
  const material = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, flatShading: true });
  // Rocks read the light grid (the world carries its uniforms), before the drop at project_vertex.
  material.userData.lit = true;
  material.onBeforeCompile = (shader) => {
    injectLight(shader, world);
    Object.assign(shader.uniforms, { uCurve: world.uCurve, uEye: world.uEye });
    shader.vertexShader = curveVertex(shader.vertexShader);
  };
  material.customProgramCacheKey = () => `rock-look-2${LIGHT_KEY}`;
  const depth = world.uCurve.value > 0 ? createCurveDepthMaterial(world) : null;
  const base = new THREE.Color().setRGB(...srgbToLinear(style.colour), THREE.LinearSRGBColorSpace);
  return {
    geos, material, depth, base,
    dispose() {
      for (const g of geos) g.dispose();
      material.dispose();
      depth?.dispose();
    },
  };
}

/** Instanced meshes for the rocks, sharing the kit's geometries and material. Rocks under 1 m use the detail-0 shapes. */
export function buildRockMeshes(rocks: Float32Array, kit: RockKit): THREE.InstancedMesh[] {
  const n = rocks.length / ROCK_STRIDE;
  const groups: number[][] = kit.geos.map(() => []);
  for (let i = 0; i < n; i++) {
    const o = i * ROCK_STRIDE;
    const small = rocks[o + 3] < 1 ? 4 : 0;
    groups[small + rocks[o + 7]].push(i);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), at = new THREE.Vector3(), c = new THREE.Color();
  return groups.flatMap((ids, gi) => {
    if (!ids.length) return [];
    const mesh = new THREE.InstancedMesh(kit.geos[gi], kit.material, ids.length);
    ids.forEach((i, slot) => {
      const o = i * ROCK_STRIDE, tilt = rocks[o + 5] - 0.5;
      e.set(tilt * 0.5, rocks[o + 4], tilt * 0.4);
      q.setFromEuler(e);
      sc.setScalar(rocks[o + 3] / 2);
      at.set(rocks[o], rocks[o + 1], rocks[o + 2]);
      mesh.setMatrixAt(slot, m4.compose(at, q, sc));
      mesh.setColorAt(slot, c.copy(kit.base).multiplyScalar(rocks[o + 6]));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    if (kit.depth) mesh.customDepthMaterial = kit.depth;
    return [mesh];
  });
}
