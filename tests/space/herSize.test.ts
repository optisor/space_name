import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { HULLS, SHIPS } from '../../src/data/ships';
import { Bay } from '../../src/game/bay';
import { BERTH, berthOf, buildMothership, NOSE, noseOf, sizeHer } from '../../src/space/models';
import { SpaceView } from '../../src/space/spaceView';
import type { Body } from '../../src/space/system';
import type { Voyage } from '../../src/space/voyage';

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

  describe('in space', () => {
    // No picture: only what `setHull` and `draw` move. The shuttle's places are the module's, so size 1 is put back.
    const ship = buildMothership(), lander = new THREE.Group(), station = { root: new THREE.Group(), ring: new THREE.Group() };
    ship.root.add(lander);
    const body = { type: null, r: 0, a0: 0.4, w: 0, parent: null } as Body, camera = new THREE.PerspectiveCamera();
    const view = Object.assign(Object.create(SpaceView.prototype), {
      ship, lander, station, camera, flame: new THREE.Mesh(), hullSize: 1, shuttleId: 'basic', time: 0, docking: null,
      shown: [{ body, root: station.root, ball: null }], a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), berth: new THREE.Vector3(),
      size: () => {}, renderer: { render: () => {} }, scene: new THREE.Scene(), width: 1, height: 1,
    }) as SpaceView;
    const voyage = { time: 0, p: { x: 0, y: 0, z: 0 }, q: new THREE.Quaternion(), burning: false, frame: { hold: 1000 }, mode: 'fly', jets: { retro: 0, side: 0, up: 0, pitch: 0, yaw: 0, roll: 0 } } as unknown as Voyage;
    afterEach(() => view.setHull(1));

    it('her jets grow with her, and the shuttle’s place on her nose moves out', () => {
      view.setHull(BIG);
      expect(ship.hull.scale.z).toBe(BIG);
      expect(ship.jetRoot.scale.z).toBeCloseTo(0.01 * BIG, 9);
      expect(lander.position.z).toBeCloseTo(noseOf(BIG) - SHIPS.basic.height - 0.1, 9);
      view.setHull(1);
      expect(ship.jetRoot.scale.z).toBeCloseTo(0.01, 9);
      expect(lander.position.z).toBeCloseTo(NOSE - SHIPS.basic.height - 0.1, 9);
    });

    it('the station is put by her berth, and the seat is in her bridge, at her size', () => {
      for (const size of [1, BIG]) {
        view.setHull(size);
        view.draw(0, voyage, 0, true);
        const at = berthOf(size, new THREE.Vector3()).multiplyScalar(-0.01).applyQuaternion(station.root.quaternion);
        expect(station.root.position.distanceTo(at)).toBeCloseTo(0, 9);
        expect(camera.position.z).toBeCloseTo(-0.58 * size, 9);
      }
    });
  });

  it('at the window: larger, her nose where it was, and as before at size 1', () => {
    const herModel = buildMothership(), r = herModel.root;
    r.position.set(-6, 14, -125);
    r.rotation.set(0.12, Math.PI / 2 + 0.25, 0);
    const was = r.position.clone(), bay = Object.assign(Object.create(Bay.prototype), { herModel }) as Bay;
    // The nose in the hull's own measure, so it is her nose at any size.
    const nose = () => {
      r.updateMatrixWorld(true);
      return herModel.hull.localToWorld(new THREE.Vector3(0, 0, NOSE));
    };
    const first = nose();
    bay.setHull(BIG);
    bay.setHull(BIG);
    expect(herModel.hull.scale.x).toBe(BIG);
    expect(nose().distanceTo(first)).toBeCloseTo(0, 6);
    bay.setHull(1);
    expect(r.position.distanceTo(was)).toBeCloseTo(0, 6);
  });
});
