import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GATE_AT, OFFICE_AT, planBay } from '../../src/game/bayPlan';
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

  it('sets the door in a wall: a short piece either side, a dark panel behind it, and you kept out of both', () => {
    const c = officeCounter(), gate = c.root.getObjectByName('gate')!;
    c.root.position.set(OFFICE_AT.x, 0, OFFICE_AT.z);
    c.root.updateMatrixWorld(true);
    const walls = gate.children.filter((o) => o.name === 'gate-wall').map((o) => new THREE.Box3().setFromObject(o));
    expect(walls).toHaveLength(2);
    const [l, r] = walls.sort((a, b) => a.min.x - b.min.x), door = new THREE.Box3().setFromObject(gate.getObjectByName('gate-door')!);
    expect(l.max.x).toBeLessThanOrEqual(door.min.x);
    expect(r.min.x).toBeGreaterThanOrEqual(door.max.x);
    for (const w of walls) expect(w.max.y).toBeGreaterThan(2.5);
    const dark = new THREE.Box3().setFromObject(gate.getObjectByName('gate-dark')!);
    expect(dark.max.z).toBeLessThan(door.min.z);
    expect(dark.min.x).toBeLessThanOrEqual(door.min.x);
    expect(dark.max.x).toBeGreaterThanOrEqual(door.max.x);
    // The plan's rects keep you out of the walls, and the counter is still apart from them.
    const rects = planBay([]).rects, inside = (x: number, z: number) => rects.some((q) => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1);
    for (const w of walls) for (const x of [w.min.x, w.max.x]) for (const z of [w.min.z, w.max.z]) expect(inside(x, z), `${x}, ${z}`).toBe(true);
    expect(l.min.x).toBeGreaterThan(new THREE.Box3().setFromObject(c.root.getObjectByName('counter')!).max.x);
    expect(GATE_AT.x).toBeCloseTo(OFFICE_AT.x + 2.8, 5);
    c.dispose();
  });

  it('draws nothing without a page', () => {
    expect(boardPicture('Flight paid', true)).toBeNull();
  });
});
