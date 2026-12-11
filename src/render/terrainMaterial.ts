import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import type { PlanetTypeId } from '../data/planetTypes';
import { MAX_SLOTS } from './chunkGeometry';
import { srgbToLinear } from './colour';
import { MATERIAL_LOOKS, lookOf, type WorldLook } from './presets';
import {
  CURVE, FRAGMENT_COLOUR, FRAGMENT_EMISSIVE, FRAGMENT_HEAD, FRAGMENT_METALNESS, FRAGMENT_NORMAL, FRAGMENT_ROUGHNESS, HOLE_DISCARD,
  HOLE_READY, HOLE_TEST, PROJECT_CURVED, VERTEX_BODY, VERTEX_HEAD,
} from './terrainShader';

export interface WorldUniforms {
  uTiny: { value: number };
  uBump: { value: number };
  uWind: { value: THREE.Vector2 };
  uCurve: { value: number };
  /** Main camera position; the viewer updates it every frame. */
  uEye: { value: THREE.Vector3 };
  /** Extra brightness of fresh-cut rock; 1, as freshBright and freshMax are applied to each material's true colour. */
  uFresh: { value: number };
  /** Relief of the tool marks. */
  uMark: { value: number };
  /** Ore glint specks per metre. */
  uGlintScale: { value: number };
  /** Radius of a glint speck, metres. */
  uGlintSize: { value: number };
  /** Share of glint cells lit at the richest grade. */
  uGlintDensity: { value: number };
}

export function createWorldUniforms(look: WorldLook): WorldUniforms {
  return {
    uTiny: { value: look.tiny },
    uBump: { value: look.bump },
    uWind: { value: new THREE.Vector2(...look.wind).normalize() },
    uCurve: { value: look.atmosphere.curveRadius },
    uEye: { value: new THREE.Vector3() },
    uFresh: { value: 1 },
    uMark: { value: T.carvedLook.markStrength },
    uGlintScale: { value: T.carvedLook.glintScale },
    uGlintSize: { value: T.carvedLook.glintSize },
    uGlintDensity: { value: T.carvedLook.glintDensity },
  };
}

/** Where the height grid gives way to carvable chunks: one byte per 32 m column of a window around the camera. */
export interface HoleUniforms {
  uHole: { value: THREE.DataTexture };
  /**
   * Window origin x and z, on the column lines (where the seam skirt hangs and where the carvable mesh boundary sits
   * within ±0.5 m), window size in metres, and how far the height grid reaches into ready columns (T.voxel.holeInset).
   */
  uHoleRect: { value: THREE.Vector4 };
}

export function createHoleUniforms(n: number = T.voxel.holeWindow): HoleUniforms {
  const tex = new THREE.DataTexture(new Uint8Array(n * n), n, n, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return { uHole: { value: tex }, uHoleRect: { value: new THREE.Vector4(0, 0, n * T.voxel.chunk, T.voxel.holeInset) } };
}

let noHole: HoleUniforms | null = null;
/** A one-texel empty hole, for terrain materials that never discard; the shared program still declares the uniforms. */
const emptyHole = (): HoleUniforms => (noHole ??= createHoleUniforms(1));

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

/** Adds the hole test to any built-in material's shader: a world-position varying and a discard. */
export function addHoleTestFor(shader: Shader, hole: HoleUniforms): void {
  Object.assign(shader.uniforms, hole);
  shader.vertexShader = put(shader.vertexShader, '#include <common>', 'varying vec2 vHoleP;');
  shader.vertexShader = put(shader.vertexShader, '#include <begin_vertex>', 'vHoleP = (modelMatrix * vec4(transformed, 1.0)).xz;');
  shader.fragmentShader = put(shader.fragmentShader, '#include <common>', `varying vec2 vHoleP; uniform sampler2D uHole; uniform vec4 uHoleRect;${HOLE_READY}`);
  shader.fragmentShader = put(shader.fragmentShader, '#include <clipping_planes_fragment>', `{ vec2 p = vHoleP; ${HOLE_DISCARD} }`);
}

/** Gives a built-in material (skirts, the plain) the hole, and the horizon drop when the world is curved. */
export function holeMaterial<M extends THREE.Material>(mat: M, hole: HoleUniforms, world: WorldUniforms | null, key: string): M {
  const curved = !!world && world.uCurve.value > 0;
  mat.onBeforeCompile = (shader) => {
    if (curved) {
      Object.assign(shader.uniforms, { uCurve: world!.uCurve, uEye: world!.uEye });
      shader.vertexShader = curveVertex(shader.vertexShader);
    }
    addHoleTestFor(shader as unknown as Shader, hole);
  };
  mat.customProgramCacheKey = () => `${key}-hole${curved ? '-curve' : ''}`;
  mat.needsUpdate = true;
  return mat;
}

/** Shadow depth for height-grid tiles: the same hole, so tiles over a dug pit cast no shadow into it. */
export function createHoleDepthMaterial(world: WorldUniforms, hole: HoleUniforms): THREE.MeshDepthMaterial {
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  const curved = world.uCurve.value > 0;
  mat.onBeforeCompile = (shader) => {
    if (curved) {
      Object.assign(shader.uniforms, { uCurve: world.uCurve, uEye: world.uEye });
      shader.vertexShader = curveVertex(shader.vertexShader);
    }
    addHoleTestFor(shader as unknown as Shader, hole);
  };
  mat.customProgramCacheKey = () => (curved ? 'hole-curve-depth-1' : 'hole-depth-1');
  return mat;
}

export function injectTerrain(shader: Shader, uniforms: Record<string, THREE.IUniform>): void {
  Object.assign(shader.uniforms, uniforms);
  let v = put(shader.vertexShader, '#include <common>', VERTEX_HEAD);
  v = put(v, '#include <begin_vertex>', VERTEX_BODY + CURVE);
  shader.vertexShader = v;
  let f = put(shader.fragmentShader, '#include <common>', FRAGMENT_HEAD);
  f = put(f, '#include <clipping_planes_fragment>', HOLE_TEST);
  f = put(f, '#include <color_fragment>', FRAGMENT_COLOUR);
  f = put(f, '#include <roughnessmap_fragment>', FRAGMENT_ROUGHNESS);
  f = put(f, '#include <metalnessmap_fragment>', FRAGMENT_METALNESS);
  f = put(f, '#include <normal_fragment_maps>', FRAGMENT_NORMAL);
  f = put(f, '#include <emissivemap_fragment>', FRAGMENT_EMISSIVE);
  shader.fragmentShader = f;
}

/**
 * A terrain material for one chunk: its own slot colours and patterns, the world's shared uniforms, one shared
 * program for height-grid tiles and carvable chunks alike. With a hole, `holeMode` 1 (height-grid tiles) discards over
 * ready columns, and −1 (carvable surface chunks) discards outside them. Height-grid tiles are also drawn with a small
 * polygon offset, so where both draw near a column line the carvable mesh wins.
 */
export function createTerrainMaterial(
  world: WorldUniforms, slots: number[], typeId: PlanetTypeId, hole?: HoleUniforms, holeMode: 1 | -1 = 1,
): THREE.MeshStandardMaterial {
  const slot = (i: number) => slots[i] ?? slots[0];
  const col = Array.from({ length: MAX_SLOTS }, (_, i) => new THREE.Vector3(...srgbToLinear(lookOf(slot(i), typeId).color)));
  // Fresh-cut colours: the true colour brightened by freshBright, but with its brightest channel at most freshMax, so a
  // pale rock never clips to flat white under the sun (scaling keeps the hue).
  const trueCol = Array.from({ length: MAX_SLOTS }, (_, i) => {
    const c = srgbToLinear((MATERIAL_LOOKS[slot(i)] ?? lookOf(slot(i), typeId)).color), top = Math.max(c[0], c[1], c[2], 1e-6);
    return new THREE.Vector3(...c).multiplyScalar(Math.min(T.carvedLook.freshBright, T.carvedLook.freshMax / top));
  });
  const pat = Array.from({ length: MAX_SLOTS }, (_, i) => lookOf(slot(i), typeId).pattern);
  const relief = Array.from({ length: MAX_SLOTS }, (_, i) => lookOf(slot(i), typeId).relief);
  const h = hole ?? emptyHole();
  const own = {
    uSlotCol: { value: col }, uSlotTrue: { value: trueCol }, uSlotPat: { value: pat }, uSlotRelief: { value: relief },
    uHole: h.uHole, uHoleRect: h.uHoleRect, uHoleOn: { value: hole ? holeMode : 0 },
  };
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  if (hole && holeMode === 1) {
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = mat.polygonOffsetUnits = T.voxel.tileDepthOffset;
  }
  mat.onBeforeCompile = (shader) => injectTerrain(shader as unknown as Shader, { ...world, ...own });
  mat.customProgramCacheKey = () => 'terrain-look-4';
  return mat;
}
