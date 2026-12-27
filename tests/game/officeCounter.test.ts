import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GANGWAY, GATE_AT } from '../../src/game/bayPlan';
import { BOOTH, boardPicture, officeCounter } from '../../src/game/officeCounter';
import { shipDoor } from '../../src/game/shipDoor';

const facing = (o: THREE.Object3D) => new THREE.Vector3(0, 0, 1).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion()));
const boxOf = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o);

describe('the flight office’s counter', () => {
  it('is a counter between two walls, with its sign over it facing the hall and fixed to it', () => {
    const c = officeCounter(), screen = c.root.getObjectByName('screen')!, counter = c.root.getObjectByName('counter')!;
    c.root.updateMatrixWorld(true);
    expect(boxOf(counter).max.y).toBeGreaterThan(0.9);
    expect(boxOf(counter).max.y).toBeLessThan(1.3);
    const sides = c.root.children.filter((o) => o.name === 'side').map(boxOf);
    expect(sides).toHaveLength(2);
    expect(Math.max(...sides.map((b) => b.max.x))).toBeCloseTo(BOOTH.half, 5);
    // Over the clerk's head, and out of its board, not inside it.
    expect(boxOf(screen).min.y).toBeGreaterThan(2.9);
    expect(facing(screen).z).toBeGreaterThan(0.9);
    expect(boxOf(screen).min.z).toBeGreaterThan(boxOf(c.root.getObjectByName('board')!).max.z);
    const q = screen.quaternion.clone();
    c.show('Pay for the flight at the office', false);
    expect(screen.quaternion.equals(q)).toBe(true);
    c.dispose();
  });

  it('draws nothing without a page', () => {
    expect(boardPicture('Flight paid', true)).toBeNull();
  });
});

describe('the door to the ship', () => {
  const gap = (d: ReturnType<typeof shipDoor>) => {
    d.root.updateMatrixWorld(true);
    const [l, r] = d.root.children.filter((o) => o.name === 'door-leaf').map(boxOf).sort((a, b) => a.min.x - b.min.x);
    return { wide: r.min.x - l.max.x, l, r };
  };
  const run = (d: ReturnType<typeof shipDoor>, away: number) => {
    for (let i = 0; i < 120; i++) d.step(1 / 60, away);
  };

  it('stays shut unpaid; paid it slides open into its frame for who comes near, and shuts behind them', () => {
    const d = shipDoor();
    run(d, 1);
    expect(gap(d).wide).toBeLessThan(0.05);
    d.show(true);
    run(d, 20);
    expect(gap(d).wide).toBeLessThan(0.05);
    run(d, 1);
    expect(gap(d).wide).toBeGreaterThan(GANGWAY.half * 2 - 0.05);
    const frame = d.root.children.filter((o) => o.name === 'door-wall').map(boxOf), { l, r } = gap(d);
    expect(l.min.x).toBeGreaterThanOrEqual(Math.min(...frame.map((b) => b.min.x)));
    expect(r.max.x).toBeLessThanOrEqual(Math.max(...frame.map((b) => b.max.x)));
    run(d, 20);
    expect(gap(d).wide).toBeLessThan(0.05);
    d.dispose();
  });

  it('leads somewhere: a gangway as long as the plan’s, to the room her nose docks at', () => {
    const d = shipDoor();
    d.root.position.set(GATE_AT.x, 0, GATE_AT.z);
    d.root.updateMatrixWorld(true);
    const way = boxOf(d.root.getObjectByName('gangway')!), end = boxOf(d.root.getObjectByName('gangway-end')!);
    expect(way.min.z).toBeCloseTo(GANGWAY.z1, 1);
    expect(end.max.z).toBeGreaterThan(GANGWAY.z1);
    expect(facing(d.root.getObjectByName('door-sign')!).z).toBeGreaterThan(0.9);
    d.dispose();
  });
});
