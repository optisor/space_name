import type * as THREE from 'three';
import { injectLight, isLit, LIGHT_KEY, type LightUniforms } from './lightShader';
import { curveVertex } from './terrainMaterial';

/** The world uniforms the horizon drop reads. */
export interface CurveUniforms {
  uCurve: { value: number };
  uEye: { value: THREE.Vector3 };
}

/**
 * Patches a material the scene draws (owners' objects, drops, marks, ore boxes): a lit material reads the light grid,
 * on flat worlds too; on a curved world every material gets the horizon drop. One program per key: the key gets
 * `-curve` on curved worlds and LIGHT_KEY for lit materials. An unlit material on a flat world is left as it is.
 * Safe to run more than once on a material shared by several objects: the first call marks it and later ones skip it.
 * Lit materials are marked `userData.lit`, which PlanetScene.unlitMaterials looks for.
 */
export function patchObjectMaterial<M extends THREE.Material>(mat: M, key: string, world: CurveUniforms, light: LightUniforms): M {
  const lit = isLit(mat), curved = world.uCurve.value > 0;
  if (mat.userData.patched || (!lit && !curved)) return mat;
  mat.userData.patched = true;
  if (lit) mat.userData.lit = true;
  const full = `${key}${curved ? '-curve' : ''}${lit ? LIGHT_KEY : ''}`;
  mat.onBeforeCompile = (shader) => {
    // The light first: it writes at begin_vertex and reads the uncurved position.
    if (lit) injectLight(shader, light);
    if (curved) {
      Object.assign(shader.uniforms, { uCurve: world.uCurve, uEye: world.uEye });
      shader.vertexShader = curveVertex(shader.vertexShader);
    }
  };
  mat.customProgramCacheKey = () => full;
  return mat;
}
