import * as THREE from 'three';
import type { SpecialJob } from '../game/special';
import { buildMothership } from '../space/models';
import { spinHull } from './spin';

/** What a place in space where there is work looks like from afar, in metres. */
export function bodyModel(j: SpecialJob | null): THREE.Object3D {
  const g = new THREE.Group();
  if (!j) return g;
  const her = buildMothership(j.kind === 'spin' ? spinHull(j.seed) : 'freighter');
  her.flame.visible = false;
  g.add(her.root);
  her.root.rotation.set(j.seed % 3, (j.seed >> 3) % 6, 0);
  g.userData.spin = j.kind === 'spin' ? 0.35 : 0.01;
  return g;
}
