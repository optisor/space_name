import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { HULL_IDS, HULLS, SHIPS, type HullId } from '../../src/data/ships';
import { Bay, HER_OUT, HER_TURN } from '../../src/game/bay';
import { berthOf, buildMothership, HER, noseOf, PORT, STATION_SCALE } from '../../src/space/models';
import { SpaceView } from '../../src/space/spaceView';
import type { Body } from '../../src/space/system';
import type { Voyage } from '../../src/space/voyage';

const V0 = () => new THREE.Vector3();

describe('each mothership is a model of her own (ship looks design)', () => {
  for (const id of HULL_IDS) {
    const her = buildMothership(id);
    it(`the ${HULLS[id].name}: her dock at her nose, and nothing in the way of the port when she is docked`, () => {
      her.root.position.set(0, 0, 0);
      her.root.quaternion.identity();
      her.flame.visible = false;
      const box = new THREE.Box3().setFromObject(her.root);
      expect(box.min.z).toBeCloseTo(noseOf(id), 0);
      // The port in the station's measures, drawn STATION_SCALE times: the ring's front face and how far out it reaches.
      const front = (PORT.z + PORT.tube) * STATION_SCALE, reach = (PORT.r + PORT.tube) * STATION_SCALE;
      expect((PORT.collar.z + PORT.collar.l / 2) * STATION_SCALE).toBeLessThan(front);
      // Her nose along the station's x, her side towards the station (−z), her deck up.
      her.root.position.copy(berthOf(id, V0()));
      expect(her.root.position.x).toBeCloseTo(PORT.x * STATION_SCALE, 9);
      her.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)));
      her.root.updateMatrixWorld(true);
      const c = [V0(), V0(), V0()], v = V0();
      let nearest = Infinity;
      her.hull.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || o === her.flame) return;
        const pos = o.geometry.getAttribute('position');
        // Points all over each face: her sides are long.
        for (let i = 0; i < pos.count; i += 3) {
          for (let k = 0; k < 3; k++) c[k].fromBufferAttribute(pos, i + k).applyMatrix4(o.matrixWorld);
          for (let s = 0; s <= 4; s++) for (let t = 0; t <= 4 - s; t++) {
            v.copy(c[0]).multiplyScalar(1 - (s + t) / 4).addScaledVector(c[1], s / 4).addScaledVector(c[2], t / 4);
            if (Math.hypot(v.x - PORT.x * STATION_SCALE, v.y - PORT.y * STATION_SCALE) <= reach) nearest = Math.min(nearest, v.z - front);
          }
        }
      });
      expect(nearest).toBeGreaterThan(0.2);
      expect(nearest).toBeLessThan(1);
    });
    it(`the ${HULLS[id].name}: boxes for her cargo or a closed hold, sixteen jets, and no point that is no number`, () => {
      expect(her.boxes.length > 0 || id === 'clipper' || id === 'carrier').toBe(true);
      expect(her.bays).toHaveLength(id === 'carrier' ? HULLS.carrier.places : 0);
      expect(her.jets).toHaveLength(16);
      her.hull.traverse((o) => {
        if (o instanceof THREE.Mesh) expect((o.geometry.getAttribute('position').array as Float32Array).every(Number.isFinite)).toBe(true);
      });
    });
  }

  describe('in space', () => {
    // No picture: only what `setHull` and `draw` move. The shuttle's places are the module's, so the first of her is put back.
    const lander = new THREE.Group(), station = { root: new THREE.Group(), ring: new THREE.Group() }, scene = new THREE.Scene();
    const body = { id: 'station', type: null, r: 0, a0: 0.4, w: 0, parent: null } as Body, camera = new THREE.PerspectiveCamera();
    const view = Object.assign(Object.create(SpaceView.prototype), {
      ship: buildMothership(), lander, station, camera, flame: new THREE.Mesh(), hull: 'standard', aboard: 0, shuttleId: 'basic', time: 0, docking: null,
      shown: [{ body, root: station.root, ball: null }], a: V0(), b: V0(), c: V0(), berth: V0(),
      size: () => {}, renderer: { render: () => {} }, scene, width: 1, height: 1,
    }) as unknown as Pick<SpaceView, 'setHull' | 'draw' | 'aboard'> & { ship: ReturnType<typeof buildMothership> };
    const voyage = { time: 0, p: { x: 0, y: 0, z: 0 }, q: new THREE.Quaternion(), burning: false, frame: { hold: 1000 }, mode: 'fly', jets: { retro: 0, side: 0, up: 0, pitch: 0, yaw: 0, roll: 0 } } as unknown as Voyage;
    afterEach(() => view.setHull('standard'));

    it('she is changed for another: one of her in the scene, the shuttle’s place out at the new nose', () => {
      view.setHull('carrier');
      expect(scene.children).toEqual([view.ship.root, view.ship.jetRoot]);
      expect(view.ship.jetRoot.scale.z).toBeCloseTo(0.01 * HULLS.carrier.size, 9);
      expect(lander.parent).toBe(view.ship.root);
      expect(lander.position.z).toBeCloseTo(noseOf('carrier') - SHIPS.basic.height - 0.1, 9);
      view.setHull('standard');
      expect(lander.position.z).toBeCloseTo(noseOf('standard') - SHIPS.basic.height - 0.1, 9);
    });

    it('the station is put by her berth, and the seat is in her bridge', () => {
      for (const id of HULL_IDS) {
        view.setHull(id);
        view.draw(0, voyage, 0, true);
        const at = berthOf(id, V0()).multiplyScalar(-0.01).applyQuaternion(station.root.quaternion);
        expect(station.root.position.distanceTo(at)).toBeCloseTo(0, 9);
        expect(camera.position.z).toBeCloseTo(HER[id].seat * HULLS[id].size * 0.01, 9);
      }
    });

    it('the shuttles on the carrier’s deck are those aboard', () => {
      view.setHull('carrier');
      view.aboard = 3;
      view.draw(0, voyage, 0, false);
      expect(view.ship.bays.map((b) => b.visible)).toEqual([true, true, true, false, false]);
    });

    it('the outside view while flying stands further back from a longer one', () => {
      view.draw(0, voyage, 0, false);
      const near = camera.position.length();
      view.setHull('carrier');
      view.draw(0, voyage, 0, false);
      expect(camera.position.length() / near).toBeCloseTo(noseOf('carrier') / noseOf('standard'), 9);
    });
  });

  it('at the window: her nose where it was, whichever she is', () => {
    const herModel = buildMothership(), r = herModel.root;
    r.position.copy(HER_OUT);
    r.rotation.copy(HER_TURN);
    const bay = Object.assign(Object.create(Bay.prototype), { herModel, herHull: 'standard' }) as { herModel: typeof herModel } & Pick<Bay, 'setHull'>;
    const nose = (id: HullId) => {
      bay.herModel.root.updateMatrixWorld(true);
      return bay.herModel.root.localToWorld(new THREE.Vector3(0, 0, noseOf(id)));
    };
    const first = nose('standard');
    for (const id of [...HULL_IDS, 'standard'] as HullId[]) {
      bay.setHull(id);
      expect(nose(id).distanceTo(first)).toBeCloseTo(0, 6);
    }
  });
});
