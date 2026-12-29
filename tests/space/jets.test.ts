import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { HULL_IDS } from '../../src/data/ships';
import { jetPower, NOZZLES as ALL, type Nozzle } from '../../src/space/jets';
import type { Jets } from '../../src/space/voyage';

const NONE: Jets = { retro: 0, side: 0, up: 0, pitch: 0, yaw: 0, roll: 0 };
const v = (a: [number, number, number]) => new THREE.Vector3(...a);
const push = (n: Nozzle) => v(n.dir).negate();
const torque = (n: Nozzle) => v(n.at).cross(push(n));
for (const hull of HULL_IDS) describe(`her small jets: ${hull}`, () => {
const NOZZLES = ALL[hull];
/** What all the nozzles together do to her. */
function sum(j: Jets) {
  const force = new THREE.Vector3(), turn = new THREE.Vector3();
  for (const n of NOZZLES) {
    const p = jetPower(n, j);
    force.addScaledVector(push(n), p);
    turn.addScaledVector(torque(n), p);
  }
  return { force, turn };
}
const biggest = Math.max(...NOZZLES.map((n) => torque(n).length()));


  it('each blows along a unit vector', () => {
    for (const n of NOZZLES) expect(v(n.dir).length()).toBeCloseTo(1, 6);
  });

  it('blow away from her, so that no flame is drawn into the hull', () => {
    for (const n of NOZZLES) {
      // The wing tips blow up and down from her wings.
      if (n.job === 'tip') continue;
      expect(n.at[0] * n.dir[0] + n.at[1] * n.dir[1]).toBeGreaterThan(0);
      if (n.job === 'brake') expect(n.dir[2]).toBeLessThan(0);
    }
  });

  it('are all out when nothing is asked of her', () => {
    for (const n of NOZZLES) expect(jetPower(n, NONE)).toBe(0);
  });

  const PUSHES = [['retro', 'z'], ['side', 'x'], ['up', 'y']] as const;
  for (const [key, axis] of PUSHES) for (const s of [-1, 1]) {
    // Her nose jets only ever brake.
    if (key === 'retro' && s < 0) continue;
    it(`push her along ${axis} for ${key} ${s} and hardly turn her`, () => {
      const { force, turn } = sum({ ...NONE, [key]: s });
      expect(force[axis] * s).toBeGreaterThan(0.5);
      expect(force.length()).toBeCloseTo(Math.abs(force[axis]), 6);
      expect(turn.length()).toBeLessThan(0.2 * biggest);
    });
  }

  const TURNS = [['pitch', 'x'], ['yaw', 'y'], ['roll', 'z']] as const;
  for (const [key, axis] of TURNS) for (const s of [-1, 1]) {
    it(`turn her about ${axis} for ${key} ${s}`, () => {
      const { turn } = sum({ ...NONE, [key]: s });
      expect(turn[axis] * s).toBeGreaterThan(0.9 * turn.length());
      expect(turn.length()).toBeGreaterThan(0);
    });
  }

  it('roll her with the wing tips only, and the wing tips do nothing else', () => {
    for (const n of NOZZLES) {
      const tip = n.job === 'tip';
      expect(jetPower(n, { ...NONE, roll: 1 }) + jetPower(n, { ...NONE, roll: -1 }) > 0).toBe(tip);
      if (tip) expect(jetPower(n, { retro: 1, side: 1, up: 1, pitch: 1, yaw: 1, roll: 0 })).toBe(0);
    }
  });

  it('brake with the jets at her very front only, and those do nothing else', () => {
    for (const n of NOZZLES) {
      const front = n.job === 'brake';
      expect(jetPower(n, { ...NONE, retro: 1 }) > 0).toBe(front);
      if (front) expect(jetPower(n, { ...NONE, side: 1, up: 1, pitch: 1, yaw: 1, roll: 1 })).toBe(0);
    }
  });

  it('give no more than all they have', () => {
    for (const n of NOZZLES) expect(jetPower(n, { retro: 1, side: 1, up: 1, pitch: 1, yaw: 1, roll: 1 })).toBeLessThanOrEqual(1);
  });
});
