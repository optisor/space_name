import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildArm, poseArm } from '../../src/game/armModel';
import { buildBuilder } from '../../src/game/builderView';
import { ModelMaterials } from '../../src/game/itemModels';
import { ArmInput, MachineArm, type ArmPose } from '../../src/game/machineArm';
import { REGOLITH } from '../../src/geology/materials';
import { Drops } from '../../src/voxel/drops';

const DT = 1 / 60;
const far = { x: 500, y: 500, z: 500 };

describe('the arm model', () => {
  it("is boxes and cylinders in the builder unit's materials, adding only its light's, casting shadows", () => {
    const mats = new ModelMaterials();
    buildBuilder(mats);
    const n = mats.size(), m = buildArm(mats);
    expect(mats.size()).toBe(n + 1);
    let meshes = 0;
    m.root.traverse((c) => {
      if (!(c instanceof THREE.Mesh)) return;
      meshes++;
      expect(c.castShadow).toBe(true);
      expect(['BoxGeometry', 'CylinderGeometry']).toContain(c.geometry.type);
    });
    expect(meshes).toBeGreaterThanOrEqual(6);
  });

  it('stands on its post, puts its wrist on the claw point with the claw hanging down, and opens and shuts', () => {
    const site = { foot: { x: 5, y: 1, z: -2 }, into: { x: 3.5, y: 2.8, z: -2 }, restYaw: -Math.PI / 2, clear: 2.1 };
    const drops = new Drops((_x, y) => (y < 1 ? 1 : -1), 1.6);
    drops.setLife(Infinity);
    drops.put([{ kind: 'block', material: REGOLITH, slot: 0, tonnes: 0 }], [{ x: 8, y: 1.5, z: 0 }]);
    for (let i = 0; i < 120; i++) drops.step(DT, far);
    const arm = new MachineArm(1, 'builder', site), input = new ArmInput(), m = buildArm(new ModelMaterials());
    const p: ArmPose = { yaw: 0, upper: 0, fore: 0, wrist: 0, grip: 0 }, at = new THREE.Vector3(), down = new THREE.Vector3();
    const gaps: number[] = [];
    for (let i = 0; i < 160; i++) {
      arm.step(DT, drops, () => 0, input);
      drops.step(DT, far);
      if (i % 20) continue;
      poseArm(m, arm, p);
      m.root.updateMatrixWorld(true);
      expect(m.root.position.toArray()).toEqual([5, 1, -2]);
      m.wrist.getWorldPosition(at);
      expect(at.distanceTo(new THREE.Vector3(arm.claw.x, arm.claw.y, arm.claw.z))).toBeLessThan(1e-6);
      down.set(0, 0, 1).transformDirection(m.wrist.matrixWorld);
      expect(down.y).toBeCloseTo(-1, 6);
      gaps.push(m.fingers[1].position.x - m.fingers[0].position.x);
    }
    expect(Math.max(...gaps)).toBeGreaterThan(Math.min(...gaps));
  });
});
