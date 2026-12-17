import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';

/** The light grid's fields this module reads (src/voxel/light.ts). */
export interface LightSource {
  sx: number; sy: number; sz: number; ox: number; oy: number; oz: number; data: Uint8Array; version: number;
}

export interface LightUniforms {
  uLight: { value: THREE.Data3DTexture };
  uLightOrigin: { value: THREE.Vector3 };
  uLightSize: { value: THREE.Vector3 };
  /** 1 reads the grid; 0 (the x-ray view) reads full daylight everywhere. */
  uLightOn: { value: number };
  uLampColor: { value: THREE.Color };
}

interface Shader { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }

/** Appended to a material's program cache key once it reads the light grid. */
export const LIGHT_KEY = '-lit1';

/** The light grid on the graphics card: one two-channel 3D texture, uploaded when the grid changes. */
export class LightTexture {
  readonly uniforms: LightUniforms;
  private seen = -1;

  constructor(grid: LightSource) {
    const tex = new THREE.Data3DTexture(grid.data as Uint8Array<ArrayBuffer>, grid.sx, grid.sy, grid.sz);
    tex.format = THREE.RGFormat;
    tex.type = THREE.UnsignedByteType;
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = tex.wrapR = THREE.ClampToEdgeWrapping;
    tex.unpackAlignment = 1;
    tex.needsUpdate = true;
    this.uniforms = {
      uLight: { value: tex },
      uLightOrigin: { value: new THREE.Vector3(grid.ox, grid.oy, grid.oz) },
      uLightSize: { value: new THREE.Vector3(grid.sx, grid.sy, grid.sz) },
      uLightOn: { value: 1 },
      uLampColor: { value: new THREE.Color(T.light.lampColor) },
    };
    this.seen = grid.version;
  }

  /** Uploads the grid again if it changed since the last call. */
  update(grid: LightSource): void {
    if (grid.version === this.seen) return;
    this.seen = grid.version;
    this.uniforms.uLightOrigin.value.set(grid.ox, grid.oy, grid.oz);
    this.uniforms.uLight.value.needsUpdate = true;
  }

  setOn(on: boolean): void {
    this.uniforms.uLightOn.value = on ? 1 : 0;
  }

  dispose(): void {
    this.uniforms.uLight.value.dispose();
  }
}

/** Whether a material is lit by the scene's lights, and so reads the light grid. */
export function isLit(m: THREE.Material): boolean {
  return m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshLambertMaterial || m instanceof THREE.MeshPhongMaterial;
}

const VERTEX_HEAD = 'varying vec3 vLitPos;\nvarying vec3 vLitN;\n';
// Before any curve: the grid is in the flat world's metres.
const VERTEX_BODY = `
{
  vec4 litP = vec4( transformed, 1.0 );
  vec3 litN = objectNormal;
  #ifdef USE_INSTANCING
    litP = instanceMatrix * litP;
    litN = mat3( instanceMatrix ) * litN;
  #endif
  vLitPos = ( modelMatrix * litP ).xyz;
  vLitN = mat3( modelMatrix ) * litN;
}
`;
const FRAGMENT_HEAD = `
uniform highp sampler3D uLight;
uniform vec3 uLightOrigin;
uniform vec3 uLightSize;
uniform float uLightOn;
uniform vec3 uLampColor;
varying vec3 vLitPos;
varying vec3 vLitN;
float litDay = 1.0;
vec3 litLamp = vec3( 0.0 );
`;
const OFFSET = T.light.normalOffset.toFixed(3);
const FRAGMENT_READ = `
if ( uLightOn > 0.5 ) {
  vec3 litOut = dot( vLitN, vLitN ) > 0.0 ? normalize( vLitN ) * ${OFFSET} : vec3( 0.0 );
  vec3 litQ = ( vLitPos + litOut - uLightOrigin ) / uLightSize;
  if ( all( greaterThanEqual( litQ, vec3( 0.0 ) ) ) && all( lessThanEqual( litQ, vec3( 1.0 ) ) ) ) {
    vec2 litV = texture( uLight, litQ ).rg;
    litDay = litV.r;
    litLamp = litV.g * uLampColor;
  }
}
`;

function replaceOnce(src: string, find: string, by: string): string {
  const at = src.indexOf(find);
  if (at < 0 || src.indexOf(find, at + find.length) >= 0) throw new Error(`light patch: "${find}" not found once`);
  return src.slice(0, at) + by + src.slice(at + find.length);
}

/** The scene's lights chunk with sun, ambient and sky light scaled by daylight. */
function lightsBegin(): string {
  let c = THREE.ShaderChunk.lights_fragment_begin;
  c = replaceOnce(c, 'getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= litDay;');
  c = replaceOnce(c, 'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );', 'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor ) * litDay;');
  c = replaceOnce(c, 'irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );', 'irradiance += litDay * getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );');
  return c;
}

/**
 * Makes a lit material's shader read the light grid (mines design, 1): daylight scales the sun, ambient and sky light;
 * lamp light adds warm light. Point and spot lights (the helmet lamp, the laser, blasts) are left as they are. Call it
 * from onBeforeCompile, before any curve patch, which also writes at `#include <begin_vertex>`.
 */
export function injectLight(shader: Shader, u: LightUniforms): void {
  Object.assign(shader.uniforms, u);
  let v = replaceOnce(shader.vertexShader, '#include <common>', '#include <common>\n' + VERTEX_HEAD);
  v = replaceOnce(v, '#include <begin_vertex>', '#include <begin_vertex>\n' + VERTEX_BODY);
  shader.vertexShader = v;
  let f = replaceOnce(shader.fragmentShader, '#include <common>', '#include <common>\n' + FRAGMENT_HEAD);
  f = replaceOnce(f, '#include <lights_fragment_begin>', FRAGMENT_READ + lightsBegin());
  f = replaceOnce(f, '#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse += litLamp * material.diffuseColor;');
  shader.fragmentShader = f;
}
