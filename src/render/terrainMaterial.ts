import * as THREE from 'three';
import type { PlanetTypeId } from '../data/planetTypes';
import { MAX_SLOTS } from './chunkGeometry';
import { srgbToLinear } from './colour';
import { lookOf, type WorldLook } from './presets';
import { CURVE, FRAGMENT_COLOUR, FRAGMENT_HEAD, FRAGMENT_NORMAL, PROJECT_CURVED, VERTEX_BODY, VERTEX_HEAD } from './terrainShader';

export interface WorldUniforms {
  uTiny: { value: number };
  uBump: { value: number };
  uWind: { value: THREE.Vector2 };
  uCurve: { value: number };
  /** Main camera position; the viewer updates it every frame. */
  uEye: { value: THREE.Vector3 };
}

export function createWorldUniforms(look: WorldLook): WorldUniforms {
  return {
    uTiny: { value: look.tiny },
    uBump: { value: look.bump },
    uWind: { value: new THREE.Vector2(...look.wind).normalize() },
    uCurve: { value: look.atmosphere.curveRadius },
    uEye: { value: new THREE.Vector3() },
  };
}

type Shader = { vertexShader: string; fragmentShader: string; uniforms: Record<string, THREE.IUniform> };

function put(src: string, at: string, add: string): string {
  if (!src.includes(at)) throw new Error(`Terrain shader injection point missing: ${at}`);
  return src.replace(at, `${at}\n${add}`);
}

/**
 * Vertex shader text with the horizon drop applied at project_vertex, so each instance drops from its own position.
 * For rocks and depth materials. The terrain does not use this; it drops at begin_vertex instead (see CURVE).
 */
export function curveVertex(vertexShader: string): string {
  const withUniforms = put(vertexShader, '#include <common>', 'uniform float uCurve;\nuniform vec3 uEye;');
  const at = '#include <project_vertex>';
  if (!withUniforms.includes(at)) throw new Error(`Terrain shader injection point missing: ${at}`);
  return withUniforms.replace(at, () => PROJECT_CURVED);
}

/** Depth material for shadow maps of curved worlds. Terrain and instanced rocks both use it. */
export function createCurveDepthMaterial(world: WorldUniforms): THREE.MeshDepthMaterial {
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uCurve: world.uCurve, uEye: world.uEye });
    shader.vertexShader = curveVertex(shader.vertexShader);
  };
  mat.customProgramCacheKey = () => 'curve-depth-1';
  return mat;
}

export function injectTerrain(shader: Shader, uniforms: Record<string, THREE.IUniform>): void {
  Object.assign(shader.uniforms, uniforms);
  let v = put(shader.vertexShader, '#include <common>', VERTEX_HEAD);
  v = put(v, '#include <begin_vertex>', VERTEX_BODY + CURVE);
  shader.vertexShader = v;
  let f = put(shader.fragmentShader, '#include <common>', FRAGMENT_HEAD);
  f = put(f, '#include <color_fragment>', FRAGMENT_COLOUR);
  f = put(f, '#include <normal_fragment_maps>', FRAGMENT_NORMAL);
  shader.fragmentShader = f;
}

/** A terrain material for one chunk: its own slot colours and patterns, the world's shared uniforms, one shared program. */
export function createTerrainMaterial(world: WorldUniforms, slots: number[], typeId: PlanetTypeId): THREE.MeshStandardMaterial {
  const col = Array.from({ length: MAX_SLOTS }, (_, i) => new THREE.Vector3(...srgbToLinear(lookOf(slots[i] ?? slots[0], typeId).color)));
  const pat = Array.from({ length: MAX_SLOTS }, (_, i) => lookOf(slots[i] ?? slots[0], typeId).pattern);
  const relief = Array.from({ length: MAX_SLOTS }, (_, i) => lookOf(slots[i] ?? slots[0], typeId).relief);
  const own = { uSlotCol: { value: col }, uSlotPat: { value: pat }, uSlotRelief: { value: relief } };
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  mat.onBeforeCompile = (shader) => injectTerrain(shader as unknown as Shader, { ...world, ...own });
  mat.customProgramCacheKey = () => 'terrain-look-2';
  return mat;
}
