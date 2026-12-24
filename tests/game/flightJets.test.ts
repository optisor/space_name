import { describe, expect, it } from 'vitest';
import { steerJets } from '../../src/game/flightView';
import { shipTurn } from '../../src/game/landerModel';
import * as THREE from 'three';

const NONE = { f: 0, r: 0, y: 0 };
/** Where the jets point, level, in `steerJets`'s order: front, back, left, right. */
const OUT = [[0, -1], [0, 1], [-1, 0], [1, 0]];
/** The way the jets together push the top of the ship. */
const push = (p: number[]) => p.reduce((sum, k, i) => sum.sub(new THREE.Vector3(OUT[i][0], 0, OUT[i][1]).multiplyScalar(k)), new THREE.Vector3());

describe("the shuttle's small jets", () => {
  it('are all out while no spin changes', () => {
    expect(steerJets(NONE)).toEqual([0, 0, 0, 0]);
  });

  for (const [name, f, r] of [['ahead', 1, 0], ['back', -1, 0], ['right', 0, 1], ['left', 0, -1]] as const) {
    it(`push its top the way it starts to lean: ${name}`, () => {
      const top = new THREE.Vector3(0, 1, 0).applyQuaternion(shipTurn(0, 0.1 * f, 0.1 * r, new THREE.Quaternion())).setY(0).normalize();
      expect(push(steerJets({ f, r, y: 0 })).dot(top)).toBeCloseTo(1, 6);
    });
  }

  it('fire both sides for a turn', () => {
    expect(steerJets({ ...NONE, y: 1 })).toEqual([0, 0, 0.5, 0.5]);
    expect(steerJets({ ...NONE, y: -1 })).toEqual([0, 0, 0.5, 0.5]);
  });
});
