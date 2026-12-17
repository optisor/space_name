import type * as THREE from 'three';
import { injectLight, isLit, LIGHT_KEY, type LightUniforms } from './lightShader';
import { curveVertex } from './terrainMaterial';

/** The world uniforms the horizon drop reads. */
export interface CurveUniforms {
  uCurve: { value: number };
  uEye: { value: THREE.Vector3 };
}

export interface PatchOptions {
  /**
   * False: a lit material does not read the light grid (the lander's cabin, which keeps full light wherever the lander
   * stands); it still gets the horizon drop. Marked `userData.noLight`, so PlanetScene.unlitMaterials leaves it out.
   */
  light?: boolean;
}

/**
 * Patches a material the scene draws (owners' objects, drops, marks, ore boxes): a lit material reads the light grid,
 * on flat worlds too; on a curved world every material gets the horizon drop. The program key depends only on those
 * two (`obj`, `-curve`, LIGHT_KEY): Three's own program key already tells material kinds apart, so every owner shares
 * the same few programs. An unlit material on a flat world is left as it is.
 * Safe to run more than once on a material shared by several objects: the first call marks it and later ones skip it.
 * Lit materials are marked `userData.lit`, which PlanetScene.unlitMaterials looks for.
 */
export function patchObjectMaterial<M extends THREE.Material>(mat: M, world: CurveUniforms, light: LightUniforms, opts: PatchOptions = {}): M {
  const lit = isLit(mat) && opts.light !== false, curved = world.uCurve.value > 0;
  if (isLit(mat) && !lit) mat.userData.noLight = true;
  if (mat.userData.patched || (!lit && !curved)) return mat;
  mat.userData.patched = true;
  if (lit) mat.userData.lit = true;
  const key = `obj${curved ? '-curve' : ''}${lit ? LIGHT_KEY : ''}`;
  mat.onBeforeCompile = (shader) => {
    // The light first: it writes at begin_vertex and reads the uncurved position.
    if (lit) injectLight(shader, light);
    if (curved) {
      Object.assign(shader.uniforms, { uCurve: world.uCurve, uEye: world.uEye });
      shader.vertexShader = curveVertex(shader.vertexShader);
    }
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}
