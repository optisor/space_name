import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { HULLS, SHIPS } from '../../src/data/ships';
import { Bay } from '../../src/game/bay';
import { BERTH, berthOf, buildMothership, NOSE, noseOf, sizeHer } from '../../src/space/models';
import { SpaceView } from '../../src/space/spaceView';

const BIG = HULLS.carrier.size;

describe('her drawn at her size (leasing design)', () => {
  it('is the present model, larger by the hull’s size, the dock on her nose moved with it', () => {
    const a = buildMothership(), b = buildMothership();
    sizeHer(b, HULLS.carrier.size);
    const la = new THREE.Box3().setFromObject(a.root).getSize(new THREE.Vector3()), lb = new THREE.Box3().setFromObject(b.root).getSize(new THREE.Vector3());
    expect(lb.z / la.z).toBeCloseTo(HULLS.carrier.size, 2);
    expect(noseOf(HULLS.carrier.size)).toBeCloseTo(NOSE * HULLS.carrier.size, 9);
    expect(b.boxes.every((o) => o.parent !== null)).toBe(true);
    sizeHer(b, 1);
    expect(new THREE.Box3().setFromObject(b.root).getSize(new THREE.Vector3()).z).toBeCloseTo(la.z, 6);
  });

  it('lies at the station’s port by her side, however wide she is', () => {
    // The port on the station's arm (`buildStation`, drawn 3.5 times its measures).
    const port = new THREE.Vector3(0, -34, 66.2).multiplyScalar(3.5), at = new THREE.Vector3();
    expect(berthOf(1, at).distanceTo(BERTH)).toBeCloseTo(0, 9);
    const side = BERTH.z - port.z;
    berthOf(BIG, at);
    expect(at.y).toBeCloseTo(port.y, 6);
    expect(at.z - port.z).toBeCloseTo(side * BIG, 6);
  });

  it('in space: her jets grow with her, and the shuttle keeps its size on her nose', () => {
    const ship = buildMothership(), lander = new THREE.Group();
    ship.root.add(lander);
    const view = Object.assign(Object.create(SpaceView.prototype), { ship, lander, flame: new THREE.Mesh(), hullSize: 1, shuttleId: 'basic' }) as SpaceView;
    view.setHull(BIG);
    expect(ship.hull.scale.z).toBe(BIG);
    expect(ship.jetRoot.scale.z).toBeCloseTo(0.01 * BIG, 9);
    expect(lander.scale.z).toBe(1);
    expect(lander.position.z).toBeCloseTo(noseOf(BIG) - SHIPS.basic.height - 0.1, 9);
    view.setHull(1);
    expect(ship.jetRoot.scale.z).toBeCloseTo(0.01, 9);
    expect(lander.position.z).toBeCloseTo(NOSE - SHIPS.basic.height - 0.1, 9);
  });

  it('at the window: larger, moved back along her length, and as before at size 1', () => {
    const herModel = buildMothership(), r = herModel.root;
    r.position.set(-6, 14, -125);
    r.rotation.set(0.12, Math.PI / 2 + 0.25, 0);
    const was = r.position.clone(), tail = new THREE.Vector3(0, 0, 1).applyQuaternion(r.quaternion);
    const bay = Object.assign(Object.create(Bay.prototype), { herModel }) as Bay;
    bay.setHull(BIG);
    bay.setHull(BIG);
    expect(herModel.hull.scale.x).toBe(BIG);
    expect(r.position.clone().sub(was).distanceTo(tail.multiplyScalar((BIG - 1) * 40))).toBeCloseTo(0, 6);
    bay.setHull(1);
    expect(r.position.distanceTo(was)).toBeCloseTo(0, 6);
  });
});
