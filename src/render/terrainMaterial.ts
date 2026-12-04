import * as THREE from 'three';
import type { PlanetTypeId } from '../data/planetTypes';
import { MAX_SLOTS } from './chunkGeometry';
import { srgbToLinear } from './colour';
import { lookOf, type WorldLook } from './presets';
import { CURVE, FRAGMENT_COLOUR, FRAGMENT_HEAD, FRAGMENT_NORMAL, VERTEX_BODY, VERTEX_HEAD } from './terrainShader';

export interface WorldUniforms {
  uTiny: { value: number };
  uBump: { value: number };
  uWind: { value: THREE.Vector2 };
  uCurve: { value: number };
}

export function createWorldUniforms(look: WorldLook): WorldUniforms {
  return {
    uTiny: { value: look.tiny },
    uBump: { value: look.bump },
    uWind: { value: new THREE.Vector2(...look.wind).normalize() },
    uCurve: { value: look.atmosphere.curveRadius },
  };
}

type Shader = { vertexShader: string; fragmentShader: string; uniforms: Record<string, THREE.IUniform> };

function put(src: string, at: string, add: string): string {
  if (!src.includes(at)) throw new Error(`Terrain shader injection point missing: ${at}`);
  return src.replace(at, `${at}\n${add}`);
}

/** Vertex shader text with the horizon drop added after begin_vertex; used by rocks too. */
export function curveVertex(vertexShader: string): string {
  return put(put(vertexShader, '#include <common>', 'uniform float uCurve;'), '#include <begin_vertex>', CURVE);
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
  mat.customProgramCacheKey = () => 'terrain-look-1';
  return mat;
}
