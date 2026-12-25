import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { boneShare } from '../../src/people/bones';

const BONES = ['Body', 'Head', 'UpperArmL', 'FootL', 'Index1L'];

describe('boneShare', () => {
  it('sums the weights of the matching bones', () => {
    const g = new THREE.BufferGeometry();
    // Two vertices: one on four bones, one wholly on the first.
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([0, 1, 4, 2, 0, 0, 0, 0], 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute([0.1, 0.2, 0.3, 0.4, 1, 0, 0, 0], 4));
    const s = boneShare(g, BONES, /^(Head|Index1L)$/);
    expect(s[0]).toBeCloseTo(0.5);
    expect(s[1]).toBe(0);
  });
});
