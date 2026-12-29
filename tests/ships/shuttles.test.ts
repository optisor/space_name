import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { NO_PARTS, SHIP_IDS, SHIPS, type ShipShape } from '../../src/data/ships';
import { buildLander, buildWreck } from '../../src/game/landerModel';

const ALL = { engine: 3, tank: 3, legs: 3, hold: 3, steering: 1, autopilot: 1 };
/** Every corner of what is drawn, in her own frame. */
function corners(o: THREE.Object3D): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  o.updateMatrixWorld(true);
  o.traverse((c) => {
    if (!(c instanceof THREE.Mesh)) return;
    const p = c.geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(c.matrixWorld));
  });
  return out;
}

describe('the six shuttles (ship looks design)', () => {
  for (const id of SHIP_IDS) describe(SHIPS[id].name, () => {
    const ship = buildLander(id), S: ShipShape = SHIPS[id].shape;
    ship.getObjectByName('loadingPortRig')!.removeFromParent();
    const pts = corners(ship);

    it('stands on her feet, where the feet are solid', () => {
      const low = pts.filter((p) => p.y < 0.05), d = SHIPS[id].footOut * Math.SQRT1_2;
      expect(Math.min(...pts.map((p) => p.y))).toBeGreaterThan(-0.02);
      for (const [x, z] of [[d, d], [-d, d], [-d, -d], [d, -d]]) expect(low.some((p) => Math.hypot(p.x - x, p.z - z) < 0.4)).toBe(true);
      expect(low.every((p) => Math.abs(Math.hypot(p.x, p.z) - SHIPS[id].footOut) < 0.4)).toBe(true);
    });

    it('is as high and as wide as what is solid of her', () => {
      // Aerials and dishes reach over it.
      const high = pts.filter((p) => p.y > SHIPS[id].height + 0.05 && Math.hypot(p.x, p.z) < 0.02);
      expect(high.length).toBeLessThan(200);
      for (const [y0, y1, r0, r1] of S.body) {
        if (y1 - y0 < 0.3) continue;
        const y = (y0 + y1) / 2, r = (r0 + r1) / 2, near = pts.filter((p) => p.y > y0 - 0.1 && p.y < y1 + 0.1), wide = Math.max(...near.map((p) => Math.hypot(p.x, p.z)));
        expect(wide, `${y0} to ${y1}: drawn ${wide.toFixed(2)}, solid ${r.toFixed(2)}`).toBeGreaterThan(r - 0.25);
        expect(y).toBeGreaterThan(0);
      }
    });

    it('leaves the ground free where the loading port stands', () => {
      for (const p of pts) if (p.y < 1.75 && p.x > 2.35 && p.x < 3.25) expect(Math.abs(p.z), `${p.x.toFixed(2)} ${p.y.toFixed(2)} ${p.z.toFixed(2)}`).toBeGreaterThan(0.42);
    });

    it('is a handful of draws, with every part too, and has four legs that bend', () => {
      let n = 0;
      buildLander(id, ALL).traverse((o) => void (n += Number(o instanceof THREE.Mesh)));
      expect(n).toBeLessThan(45);
      for (let i = 0; i < 4; i++) expect(ship.getObjectByName(`leg${i}`)).toBeDefined();
      expect(buildWreck(id, NO_PARTS()).children).toHaveLength(1);
    });

    it('has no point that is no number', () => {
      expect(pts.every((p) => Number.isFinite(p.x + p.y + p.z))).toBe(true);
    });
  });
});
