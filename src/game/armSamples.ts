import * as THREE from 'three';
import type { ArmId } from '../data/prices';
import { buildArm } from './armModel';
import { builderSite, enricherSite, extractorSite, portSite, storageSite } from './arms';
import type { Module } from './base';
import type { ShapeModule } from './baseShape';
import { buildBuilder } from './builderView';
import type { ModelMaterials } from './itemModels';
import { buildMachine } from './itemIcons';
import { buildLander } from './landerModel';
import { solveAt, type ArmPose, type ArmSite } from './machineArm';

/** As `buildMachine` stands them: on short legs. */
const AT = { x: 0, y: 0, z: 0, yaw: 0, legs: [0.4, 0.4, 0.4, 0.4] as [number, number, number, number], id: 0 };
const SITES: Partial<Record<ArmId, () => ArmSite>> = {
  builder: () => builderSite(AT), port: () => portSite({ kind: 'port', ...AT } as ShapeModule),
  storage: () => storageSite({ kind: 'storage', ...AT } as Module), extractor: () => extractorSite({ kind: 'extractor', ...AT } as Module), enricher: () => enricherSite({ kind: 'enricher', ...AT } as Module),
};

/** A type of machine with its arm held out, as the station shows it (arm upgrades design); `coatArm` paints it. */
export function armSample(id: ArmId, mats: ModelMaterials): THREE.Group {
  const g = new THREE.Group(), site = SITES[id]?.();
  if (id === 'yardarm' || id === 'railcrane') g.add(buildMachine(id, mats));
  else if (id === 'builder') g.add(buildBuilder(mats));
  else if (id === 'port') {
    const port = buildLander('basic').getObjectByName('loadingPort')!;
    port.removeFromParent();
    port.position.set(0, 0, 0);
    port.rotation.set(0, 0, 0);
    g.add(port);
  } else g.add(buildMachine(id, mats));
  if (!site) return g;
  // Reaching out in front of its machine, on its own post.
  const f = site.foot, m = buildArm(mats), p: ArmPose = { yaw: 0, upper: 0, fore: 0, wrist: 0, grip: 0 };
  solveAt(f, f.x + 1.6, f.y + 1.5, f.z + 2.6, Math.atan2(1.6, 2.6), 0, p);
  m.root.position.set(f.x, f.y, f.z);
  m.turret.rotation.y = p.yaw;
  m.upper.rotation.x = -p.upper;
  m.fore.rotation.x = -p.fore;
  m.wrist.rotation.x = -p.wrist;
  g.add(m.root);
  return g;
}
