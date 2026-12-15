import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { TUNING as T } from '../../src/data/tuning';
import { ARM_FOLD, armReach } from '../../src/game/muleClimb';
import { buildMule, loadBoxes } from '../../src/game/muleModel';

describe('mule model load', () => {
  it('shows no shapes when empty and all when full', () => {
    expect(loadBoxes([], 10000, 12).count).toBe(0);
    expect(loadBoxes([10000], 10000, 12)).toMatchObject({ count: 12, last: 1 });
  });

  it('scales the shapes to the tonnage, the last one partly', () => {
    const b = loadBoxes([2700], 10000, 12); // 3.24 shapes
    expect(b.count).toBe(4);
    expect(b.last).toBeCloseTo(0.35, 5); // the 0.24 left over, drawn no smaller than 0.35
    const c = loadBoxes([5400], 10000, 12); // 6.48
    expect(c.count).toBe(7);
    expect(c.last).toBeCloseTo(0.48, 5);
    expect(loadBoxes([100], 10000, 12).count).toBe(1);
  });

  it('colours the shapes by stack in proportion to mass', () => {
    const b = loadBoxes([7500, 2500], 10000, 12);
    expect(b.stack.filter((s) => s === 0)).toHaveLength(9);
    expect(b.stack.filter((s) => s === 1)).toHaveLength(3);
    expect(b.stack).toEqual([...b.stack].sort());
  });

  it('builds and shows a load', () => {
    const m = buildMule();
    m.setLoad([0xff0000, 0x00ff00], [2700, 1500], 10000);
    const shown = m.root.children.filter((c) => c.visible && (c as { geometry?: { type: string } }).geometry?.type === 'BoxGeometry');
    expect(shown.length).toBeGreaterThan(5);
  });

  it('has a bed for a body', () => {
    const m = buildMule();
    expect(m.bed.parent).toBe(m.root);
    expect(m.bed.position.y).toBeGreaterThan(0.5);
  });

  it('has two front flipper arms on the front axle, folded forward, that swing up onto a step', () => {
    const G = T.gear;
    const m = buildMule();
    const arms = m.root.children.filter((c) => c.name === 'arm');
    expect(arms).toHaveLength(2);
    for (const a of arms) {
      expect(a.position.y).toBeCloseTo(G.muleArmPivot, 9);
      expect(Math.abs(a.position.x)).toBeGreaterThan(G.muleWidth / 2);
      expect(a.position.z).toBeLessThan(0);
      expect(a.rotation.x).toBeCloseTo(ARM_FOLD, 9);
    }
    m.setArms(armReach(1));
    m.root.updateMatrixWorld(true);
    const tip = arms[0].localToWorld(new THREE.Vector3(0, 0, -G.muleArmLength));
    expect(tip.y).toBeCloseTo(1, 6);
    expect(tip.z).toBeLessThan(arms[0].position.z);
  });
});
