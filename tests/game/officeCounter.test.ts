import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { boardPicture, officeCounter } from '../../src/game/officeCounter';

const facing = (o: THREE.Object3D) => new THREE.Vector3(0, 0, 1).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion()));

describe('the flight office’s counter', () => {
  it('is a counter with a board facing the hall, and the same words on its back, fixed to it', () => {
    const c = officeCounter(), screen = c.root.getObjectByName('screen')!, back = c.root.getObjectByName('screen-back') as THREE.Mesh;
    c.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(c.root.getObjectByName('counter')!);
    expect(box.max.y).toBeGreaterThan(0.9);
    expect(box.max.y).toBeLessThan(1.3);
    expect(facing(screen).z).toBeGreaterThan(0.9);
    expect(facing(back).z).toBeLessThan(-0.9);
    expect(back.material).toBe((screen as THREE.Mesh).material);
    // Out of the board, not inside it.
    const board = new THREE.Box3().setFromObject(c.root.getObjectByName('board')!);
    expect(back.getWorldPosition(new THREE.Vector3()).z).toBeLessThan(board.min.z);
    const q = screen.quaternion.clone();
    c.show('Pay for the flight at the office', false);
    expect(screen.quaternion.equals(q)).toBe(true);
    c.dispose();
  });

  it('has the door to the ship beside it, as tall as a door, with its sign facing the hall', () => {
    const c = officeCounter(), gate = c.root.getObjectByName('gate')!, sign = c.root.getObjectByName('gate-sign')!;
    c.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(gate);
    expect(box.max.y).toBeGreaterThan(2.2);
    expect(gate.getWorldPosition(new THREE.Vector3()).x).toBeCloseTo(2.8, 5);
    expect(facing(sign).z).toBeGreaterThan(0.9);
    c.dispose();
  });

  it('draws nothing without a page', () => {
    expect(boardPicture('Flight paid', true)).toBeNull();
  });
});
