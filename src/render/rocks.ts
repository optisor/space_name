import * as THREE from 'three';
import { rockAxes } from '../decor/shape';
import { valueNoise3 } from '../world/noise';
import { srgbToLinear } from './colour';
import type { RockStyle } from './presets';
import { injectLight, LIGHT_KEY } from './lightShader';
import { createCurveDepthMaterial, curveVertex, type WorldUniforms } from './terrainMaterial';

export { chaosStrength, densityAt, rimStrength, type RockSite, type SiteFn } from '../decor/density';

/**
 * Eight irregular low-poly rock shapes. Indices 0–3 are the four shapes at icosahedron detail 1;
 * indices 4–7 are the same four shapes at detail 0 (20 triangles), used for rocks under 1 m.
 */
export function rockGeometries(seed: number, round: boolean): THREE.BufferGeometry[] {
  const shape = (n: number, detail: number) => {
    const g = new THREE.IcosahedronGeometry(1, detail);
    const p = g.attributes.position;
    const ax = rockAxes(seed, n);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + (round ? 0.08 : 0.28) * (valueNoise3(x * 2, y * 2, z * 2, seed + n * 17) - 0.5) * 2;
      p.setXYZ(i, x * k, y * ax.y * k, z * ax.z * k);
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
