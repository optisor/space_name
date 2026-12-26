import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { lenderDesk } from '../../src/game/lenderDesk';

describe('the lender’s desk', () => {
  it('is a desk with an upright screen facing the hall, its words fixed to it', () => {
    const d = lenderDesk(), box = new THREE.Box3().setFromObject(d.root), screen = d.root.getObjectByName('screen')!;
    expect(box.max.y).toBeGreaterThan(1.5);
    expect(box.max.y).toBeLessThan(2.6);
    // It faces +z, where you come in, and is not turned again when shown.
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(screen.getWorldQuaternion(new THREE.Quaternion()));
    expect(n.z).toBeGreaterThan(0.9);
    const q = screen.quaternion.clone();
    d.show('Bill due now: 300 cr', true);
    expect(screen.quaternion.equals(q)).toBe(true);
    d.dispose();
  });

  it('shows the same words on the back of its board, towards the ships, fixed there too', () => {
    const d = lenderDesk(), front = d.root.getObjectByName('screen') as THREE.Mesh, back = d.root.getObjectByName('screen-back') as THREE.Mesh;
    expect(back).toBeDefined();
    d.root.updateMatrixWorld(true);
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(back.getWorldQuaternion(new THREE.Quaternion()));
    expect(n.z).toBeLessThan(-0.9);
    // Out of the board, not inside it, and the same picture as the front.
    const board = new THREE.Box3().setFromObject(d.root.children.find((o) => o.name === 'board')!);
    expect(back.getWorldPosition(new THREE.Vector3()).z).toBeLessThan(board.min.z);
    expect(back.material).toBe(front.material);
    const q = back.quaternion.clone();
    d.show('Bill due now: 300 cr', true);
    expect(back.quaternion.equals(q)).toBe(true);
    d.dispose();
  });
});
