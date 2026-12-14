import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Base, type PlaceEnv } from '../../src/game/base';
import { BuildMode, snapYaw } from '../../src/game/buildMode';
import { ModelMaterials } from '../../src/game/itemModels';
import type { Solidity } from '../../src/game/player';

const FLAT: Solidity = (_x, y) => -y;
const STEP = (15 * Math.PI) / 180;
const env = (o: Partial<PlaceEnv> = {}): PlaceEnv => ({ world: FLAT, lander: { x: 0, y: 0, z: 0 }, bodies: [], short: () => null, ...o });
const EYE = { x: 20, y: 1.65, z: 6 };
const l = Math.hypot(1.65, 6);
/** From EYE down to the ground at (20, 0, 0). */
const AT_GROUND = { x: 0, y: -1.65 / l, z: -6 / l };
const UP = { x: 0, y: 1, z: 0 };

function mode() {
  const added: THREE.Object3D[] = [];
  const b = new BuildMode((o) => void added.push(o), (o) => {
    const i = added.indexOf(o);
    if (i >= 0) added.splice(i, 1);
  }, new ModelMaterials());
  return { b, added };
}
const colourOf = (o: THREE.Object3D): number => {
  const found: THREE.MeshBasicMaterial[] = [];
  o.traverse((c) => {
    if (c instanceof THREE.Mesh) found.push(c.material as THREE.MeshBasicMaterial);
  });
  return found[0].color.getHex();
};

describe('build mode', () => {
  it('turns in wheel steps and chooses among the six modules', () => {
    expect(snapYaw(0.3)).toBeCloseTo(STEP, 9);
    const { b } = mode();
    b.start(0.3);
    expect(b.open).toBe(true);
    expect(b.yaw).toBeCloseTo(STEP, 9);
    b.turn(1);
    expect(b.yaw).toBeCloseTo(2 * STEP, 9);
    b.turn(-3);
    expect(b.yaw).toBeCloseTo(STEP, 9);
    expect(b.choose(5)).toBe(true);
    expect(b.kind).toBe('generator');
    expect(b.choose(6)).toBe(false);
    expect(b.choose(-1)).toBe(false);
    expect(b.kind).toBe('generator');
  });

  it('keeps its ghost in the scene from the start, shown until hidden', () => {
    const { b, added } = mode();
    expect(added).toHaveLength(1);
    expect(added[0].visible).toBe(true);
    b.hide();
    expect(added[0].visible).toBe(false);
  });

  it('stands the ghost where you aim, green when it can be built and red with the reason when not', () => {
    const { b, added } = mode();
    const first = added[0];
    b.start(0);
    b.choose(5);
    const p = b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env())!;
    expect(p.why).toBeNull();
    expect(p.x).toBeCloseTo(20, 2);
    expect(p.z).toBeCloseTo(0, 1);
    expect(added).toHaveLength(1);
    expect(added[0]).not.toBe(first); // rebuilt as the generator
    expect(added[0].visible).toBe(true);
    expect(added[0].position.x).toBeCloseTo(20, 2);
    expect(colourOf(added[0])).toBe(T.base.ghostOk);
    const bad = b.update(T.base.recheck, new Base(), EYE, AT_GROUND, FLAT, env({ short: () => 'Needs 60 kg more copper' }))!;
    expect(bad.why).toBe('Needs 60 kg more copper');
    expect(colourOf(added[0])).toBe(T.base.ghostBad);
  });

  it('works the placement out again at once when asked, as a click does before building', () => {
    const { b } = mode();
    b.start(0);
    b.choose(5);
    const base = new Base();
    expect(b.update(0.016, base, EYE, AT_GROUND, FLAT, env())!.why).toBeNull();
    // The mule walks onto the spot within the recheck interval: the cached placement still says yes.
    const mule = env({ bodies: [{ x: 20, y: 0, z: 0 }] });
    expect(b.update(0.016, base, EYE, AT_GROUND, FLAT, mule)!.why).toBeNull();
    b.recheck();
    expect(b.update(0, base, EYE, AT_GROUND, FLAT, mule)!.why).toBe('Blocked');
  });

  it('hides the ghost with nothing aimed at, and on closing', () => {
    const { b, added } = mode();
    b.start(0);
    expect(b.update(0.016, new Base(), EYE, UP, FLAT, env())).toBeNull();
    expect(added[0].visible).toBe(false);
    b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env());
    expect(added[0].visible).toBe(true);
    b.close();
    expect(b.open).toBe(false);
    expect(b.placement).toBeNull();
    expect(added[0].visible).toBe(false);
    expect(b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env())).toBeNull();
  });

  it('takes its ghost out on dispose', () => {
    const { b, added } = mode();
    b.dispose();
    expect(added).toHaveLength(0);
  });
});
