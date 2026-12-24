import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { ModelMaterials } from '../../src/game/itemModels';
import { buildModule } from '../../src/game/moduleModels';
import { machineMount } from '../../src/game/screenMounts';
import { SMALL_YARD, Yard } from '../../src/game/yard';
import { BIN_HEIGHT, poseSample, poseYard, type ArmModel } from '../../src/game/yardModel';

const colour = () => 0x808080;
const at = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());

describe("the storage yard's model", () => {
  it('stands on its pad, its mast out of its engine house, the screen on its post, in the shared materials', () => {
    const m = buildModule('yardarm', new ModelMaterials()), box = new THREE.Box3().setFromObject(m.root);
    expect(m.yard).toBeDefined();
    expect(m.legs.every((l) => !l.visible)).toBe(true);
    expect(box.max.x).toBeLessThanOrEqual(SMALL_YARD.half + 0.7);
    expect(m.screen!.position.z).toBeCloseTo(machineMount('yardarm').z, 6);
    m.root.traverse((c) => {
      if (c instanceof THREE.Mesh) expect(c.material).toBeInstanceOf(THREE.MeshStandardMaterial);
    });
  });

  it('holds the claw where the yard has it, level and square, at every place and height, its shoulder on the mast', () => {
    const mats = new ModelMaterials(), m = buildModule('yardarm', mats), y = new Yard(), v = m.yard as ArmModel;
    const spots = [...SMALL_YARD.bays, SMALL_YARD.tray, { x: 0, z: 2 }];
    for (const s of spots) for (const h of [1.15, 5, 18, 33.2]) {
      y.a = Math.atan2(s.x, s.z);
      y.r = Math.hypot(s.x, s.z);
      y.h = h;
      y.mast = Math.max(T.yard.mastLeast, h + T.yard.shoulder + 0.5);
      poseYard(v, y, 0.1, colour, mats);
      m.root.updateMatrixWorld(true);
      const p = at(v.claw), q = v.claw.getWorldQuaternion(new THREE.Quaternion());
      expect(p.distanceTo(new THREE.Vector3(s.x, h, s.z))).toBeLessThan(1e-3);
      expect(Math.abs(q.w)).toBeCloseTo(1, 6);
      // The elbow bends up, over the claw.
      expect(at(v.fore).y).toBeGreaterThan(at(v.collar).y);
      // The lattice reaches from the mast's top into its foot.
      const { start, count } = v.mast.geometry.drawRange, foot = v.mast.position.y + start / (12 * 36);
      expect(foot).toBeLessThanOrEqual(0);
      expect(foot).toBeGreaterThan(-1.001);
      expect(start + count).toBeLessThanOrEqual(v.mast.geometry.index!.count);
      expect(foot + count / (12 * 36)).toBeCloseTo(y.mast, 6);
    }
  });

  it('shows what is in the claw, on the tray and in the bin', () => {
    const mats = new ModelMaterials(), v = buildModule('yardarm', mats).yard!, y = new Yard();
    poseYard(v, y, 0.1, colour, mats);
    expect([v.bin.visible, v.load.some((c) => c.visible), v.tray.some((c) => c.visible)]).toEqual([false, false, false]);
    y.claw.push({ kind: 'block', material: 3 }, { kind: 'block', material: 4 });
    y.tray.push({ item: { kind: 'ore', slot: 1, material: 0, tonnes: 1 }, out: false });
    y.bin.add({ kind: 'ore', slot: 1 }, 50000);
    y.binBay = 2;
    poseYard(v, y, 1, colour, mats);
    expect(v.load.filter((c) => c.visible)).toHaveLength(2);
    expect(v.tray.filter((c) => c.visible)).toHaveLength(1);
    expect(v.bin.position.x).toBe(SMALL_YARD.bays[2].x);
    expect(v.ore.position.y).toBeLessThan(BIN_HEIGHT);
    expect(v.grip).toBe(1);
  });

  it('is pictured whole on its card: nothing of its mast under the floor widens the frame', () => {
    const mats = new ModelMaterials(), m = buildModule('yardarm', mats);
    poseSample(m.yard!, mats, 0x9a9186);
    const box = new THREE.Box3().setFromObject(m.body);
    expect(box.min.y).toBeGreaterThan(-0.1);
    expect(box.max.y).toBeLessThan(10);
  });
});
