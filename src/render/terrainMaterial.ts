import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import type { PlanetTypeId } from '../data/planetTypes';
import { MAX_SLOTS } from './chunkGeometry';
import { injectLight, isLit, LIGHT_KEY, LightTexture, type LightUniforms } from './lightShader';
import { srgbToLinear } from './colour';
import { lookOf, type WorldLook } from './presets';
import {
  CURVE, FRAGMENT_COLOUR, FRAGMENT_EMISSIVE, FRAGMENT_HEAD, FRAGMENT_METALNESS, FRAGMENT_NORMAL, FRAGMENT_ROUGHNESS, HOLE_DISCARD,
  HOLE_READY, HOLE_TEST, PROJECT_CURVED, VERTEX_BODY, VERTEX_HEAD,
} from './terrainShader';

/** The world's shared uniforms; the light grid's five are among them, so every terrain program reads the grid. */
export interface WorldUniforms extends LightUniforms {
  uTiny: { value: number };
  uBump: { value: number };
  uWind: { value: THREE.Vector2 };
  uCurve: { value: number };
  /** Main camera position; the viewer updates it every frame. */
  uEye: { value: THREE.Vector3 };
  /** Ore glint specks per metre. */
  uGlintScale: { value: number };
  /** Radius of a glint speck, metres. */
  uGlintSize: { value: number };
  /** Share of glint cells lit at the richest grade. */
  uGlintDensity: { value: number };
  /** Block edge darkening on cut and placed faces: line width in metres, and how much it darkens. */
  uEdge: { value: THREE.Vector2 };
  /** The aimed damaged block: its low corner, and its crack stage (0 for none, else 1 to TUNING.blockDig.crackStages). */
  uCrack: { value: THREE.Vector4 };
}

let noLight: LightUniforms | null = null;
/** Light uniforms for worlds made without a grid (tests, look-only checks): the grid is off, so full daylight. */
function fullDaylight(): LightUniforms {
  if (!noLight) {
    const tex = new LightTexture({ sx: 1, sy: 1, sz: 1, ox: 0, oy: 0, oz: 0, data: new Uint8Array([255, 0]), version: 0 });
    tex.setOn(false);
    noLight = tex.uniforms;
  }
  return noLight;
}

/** The world uniforms for a look; `light` is the scene's light grid on the graphics card (PlanetScene's LightTexture). */
export function createWorldUniforms(look: WorldLook, light: LightUniforms = fullDaylight()): WorldUniforms {
  return {
    ...light,
    uTiny: { value: look.tiny },
    uBump: { value: look.bump },
    uWind: { value: new THREE.Vector2(...look.wind).normalize() },
    uCurve: { value: look.atmosphere.curveRadius },
    uEye: { value: new THREE.Vector3() },
    uGlintScale: { value: T.carvedLook.glintScale },
    uGlintSize: { value: T.carvedLook.glintSize },
    uGlintDensity: { value: T.carvedLook.glintDensity },
    uEdge: { value: new THREE.Vector2(T.carvedLook.edgeWidth, T.carvedLook.edgeDark) },
    uCrack: { value: new THREE.Vector4(0, 0, 0, 0) },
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

/**
 * Gives a built-in material (skirts, the plain) the hole, the horizon drop when the world is curved, and with `light`
 * the light grid when the material is lit.
 */
export function holeMaterial<M extends THREE.Material>(mat: M, hole: HoleUniforms, world: WorldUniforms | null, key: string, light?: LightUniforms): M {
  const curved = !!world && world.uCurve.value > 0;
  const lit = !!light && isLit(mat);
  if (lit) mat.userData.lit = true;
  mat.onBeforeCompile = (shader) => {
    if (lit) injectLight(shader, light!);
    if (curved) {
      Object.assign(shader.uniforms, { uCurve: world!.uCurve, uEye: world!.uEye });
      shader.vertexShader = curveVertex(shader.vertexShader);
    }
    addHoleTestFor(shader as unknown as Shader, hole);
  };
  mat.customProgramCacheKey = () => `${key}-hole${curved ? '-curve' : ''}${lit ? LIGHT_KEY : ''}`;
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

/**
 * The terrain's shader patch, and the light grid's (the light uniforms come in `uniforms`, from the world). The light
 * patch goes in after the terrain's own body at `#include <begin_vertex>`: both insert right after that line, so it
 * lands before the body and its curve, and reads the light at the uncurved position.
 */
export function injectTerrain(shader: Shader, uniforms: Record<string, THREE.IUniform>): void {
  Object.assign(shader.uniforms, uniforms);
  let v = put(shader.vertexShader, '#include <common>', VERTEX_HEAD);
  v = put(v, '#include <begin_vertex>', VERTEX_BODY + CURVE);
  shader.vertexShader = v;
  injectLight(shader, uniforms as unknown as LightUniforms);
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
  const pat = Array.from({ length: MAX_SLOTS }, (_, i) => lookOf(slot(i), typeId).pattern);
  const relief = Array.from({ length: MAX_SLOTS }, (_, i) => lookOf(slot(i), typeId).relief);
  const h = hole ?? emptyHole();
  const own = {
    uSlotCol: { value: col }, uSlotPat: { value: pat }, uSlotRelief: { value: relief },
    uHole: h.uHole, uHoleRect: h.uHoleRect, uHoleOn: { value: hole ? holeMode : 0 },
  };
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  if (hole && holeMode === 1) {
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = mat.polygonOffsetUnits = T.voxel.tileDepthOffset;
  }
  mat.userData.lit = true;
  mat.onBeforeCompile = (shader) => injectTerrain(shader as unknown as Shader, { ...world, ...own });
  mat.customProgramCacheKey = () => 'terrain-look-6';
  return mat;
}
