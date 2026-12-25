/** The pack's bone names the game uses (people.glb's one skeleton), in one table; and how much of a vertex is on some bones. */
import type * as THREE from 'three';

export const BONES = {
  pelvis: 'Body',
  spine1: 'Abdomen',
  spine2: 'Torso',
  spine3: 'Chest',
  neck: 'Neck',
  head: 'Head',
  upperArmL: 'UpperArmL',
  upperArmR: 'UpperArmR',
  lowerArmL: 'LowerArmL',
  lowerArmR: 'LowerArmR',
  wristL: 'WristL',
  wristR: 'WristR',
  upperLegL: 'UpperLegL',
  upperLegR: 'UpperLegR',
  lowerLegL: 'LowerLegL',
  lowerLegR: 'LowerLegR',
  footL: 'FootL',
  footR: 'FootR',
} as const;

/** The end of each shin, where its foot goes: the pack's feet hang from the root, not from the shins. */
export const SHIN_END = { FootL: 'LowerLegL_end', FootR: 'LowerLegR_end' } as const;

/** For each vertex, how much of its skin weight is on bones whose names match `re`. */
export function boneShare(geo: THREE.BufferGeometry, boneNames: readonly string[], re: RegExp): Float32Array {
  const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const match = boneNames.map((n) => re.test(n));
  const share = new Float32Array(si.count);
  for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) if (match[si.getComponent(i, k)]) share[i] += sw.getComponent(i, k);
  return share;
}
