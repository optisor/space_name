import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { BUILD_KINDS } from '../../src/data/modules';
import { Base, dirFacing, type BeltEnv, type HatchEnv, type PlaceEnv } from '../../src/game/base';
import { BuildMode, buildKeyIndex, snapYaw, type BuildEnv } from '../../src/game/buildMode';
import { ModelMaterials } from '../../src/game/itemModels';
import type { Solidity } from '../../src/game/player';
import { EMPTY, type Cell } from '../../src/game/rooms';
import { BASALT } from '../../src/geology/materials';

const FLAT: Solidity = (_x, y) => -y;
const STEP = (15 * Math.PI) / 180;
const place = (o: Partial<PlaceEnv> = {}): PlaceEnv => ({ world: FLAT, lander: { x: 0, y: 0, z: 0 }, bodies: [], short: () => null, ...o });
const hatch = (o: Partial<HatchEnv> = {}): HatchEnv => ({ world: (_x, y) => (y < 0 ? BASALT : EMPTY), lander: { x: 0, y: 0, z: 0 }, bodies: [], short: () => null, ...o });
const belt = (o: Partial<BeltEnv> = {}): BeltEnv => ({ ...hatch(), ...o });
const env = (o: { place?: Partial<PlaceEnv>; hatch?: Partial<HatchEnv>; belt?: Partial<BeltEnv>; cell?: Cell | null } = {}): BuildEnv => {
  const cell = () => (o.cell === undefined ? { x: 20, y: 0, z: 0 } : o.cell);
  return { place: place(o.place), hatch: hatch(o.hatch), belt: belt(o.belt), aimCell: cell, beltCell: cell };
};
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
  it('chooses among the three machines, the hatch and the storage unit, and turns a hatch a quarter at a time', () => {
    expect(snapYaw(0.3)).toBeCloseTo(STEP, 9);
    const { b } = mode();
    b.start(0.3);
    expect(b.yaw).toBeCloseTo(STEP, 9);
    b.turn(1);
    expect(b.yaw).toBeCloseTo(2 * STEP, 9);
    expect(b.choose(3)).toBe(true);
    expect(b.kind).toBe('hatch');
    b.turn(1);
    expect(b.yaw).toBeCloseTo(Math.PI / 2, 9);
    expect(b.choose(10)).toBe(false);
    expect(b.choose(-1)).toBe(false);
    expect(b.kind).toBe('hatch');
    expect(b.choose(4)).toBe(true);
    expect(b.kind).toBe('storage');
  });

  it('keeps its ghost in the scene from the start, shown until hidden', () => {
    const { b, added } = mode();
    expect(added).toHaveLength(1);
    expect(added[0].visible).toBe(true);
    b.hide();
    expect(added[0].visible).toBe(false);
  });

  it('stands a machine ghost where you aim, green or red with the reason', () => {
    const { b, added } = mode();
    const first = added[0];
    b.start(0);
    b.choose(2);
    const p = b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env())!;
    expect(p.why).toBeNull();
    expect(p.x).toBeCloseTo(20, 2);
    expect(added).toHaveLength(1);
    expect(added[0]).not.toBe(first); // rebuilt as the generator
    expect(colourOf(added[0])).toBe(T.base.ghostOk);
    const bad = b.update(T.base.recheck, new Base(), EYE, AT_GROUND, FLAT, env({ place: { short: () => 'None left in the kit' } }))!;
    expect(bad.why).toBe('None left in the kit');
    expect(colourOf(added[0])).toBe(T.base.ghostBad);
  });

  it('stands a hatch ghost in the aimed cell, facing you', () => {
    const { b, added } = mode();
    b.start(0);
    b.choose(3);
    const p = b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env())!;
    expect(p).toEqual({ kind: 'hatch', x: 20, y: 0, z: 0, dir: 0, why: null });
    expect(added).toHaveLength(1);
    expect(added[0].position.toArray()).toEqual([20.5, 0, 0.5]);
    expect(colourOf(added[0])).toBe(T.base.ghostOk);
    b.turn(1);
    expect(b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env())!).toMatchObject({ kind: 'hatch', dir: 1 });
    expect(added[0].rotation.y).toBeCloseTo(Math.PI / 2, 9);
  });

  it('chooses Belt with key 6 and turns it a quarter at a time', () => {
    expect(buildKeyIndex('belt1')).toBe(0);
    expect(buildKeyIndex('build5')).toBe(4);
    expect(BUILD_KINDS[buildKeyIndex('build6')]).toBe('belt');
    expect(buildKeyIndex('jump')).toBe(-1);
    const { b } = mode();
    b.start(0.3);
    expect(b.choose(buildKeyIndex('build6'))).toBe(true);
    expect(b.kind).toBe('belt');
    b.turn(-1);
    expect(b.yaw).toBeCloseTo(-Math.PI / 2, 9);
  });

  it('stands a belt metre ghost in the cell a block would go into, pointing the way you face', () => {
    const { b, added } = mode();
    // Yaw 0 looks along −z: the belt carries that way, dirFacing of the heading.
    b.start(0);
    b.choose(5);
    const p = b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env())!;
    expect(p).toEqual({ kind: 'belt', x: 20, y: 0, z: 0, dir: dirFacing(Math.PI), floor: 0, why: null });
    expect(p.kind === 'belt' && p.dir).toBe(2);
    expect(added).toHaveLength(1);
    expect(added[0].position.toArray()).toEqual([20.5, 0, 0.5]);
    expect(added[0].rotation.y).toBeCloseTo(Math.PI, 9);
    expect(colourOf(added[0])).toBe(T.base.ghostOk);
    b.turn(1);
    expect(b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env())!).toMatchObject({ kind: 'belt', dir: 3 });
    expect(added[0].rotation.y).toBeCloseTo((3 * Math.PI) / 2, 9);
    const bad = b.update(T.base.recheck, new Base(), EYE, AT_GROUND, FLAT, env({ belt: { short: () => 'None left in the kit' } }))!;
    expect(bad.why).toBe('None left in the kit');
    expect(colourOf(added[0])).toBe(T.base.ghostBad);
    expect(b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env({ cell: null }))).toBeNull();
    expect(added[0].visible).toBe(false);
  });

  it('stands the belt ghost on partial ground at its floor, and offers the cell above ground too full for it', () => {
    const { b, added } = mode();
    b.start(0);
    b.choose(5);
    const floors = new Map([['20,0,0', 0.4]]), floorAt = (c: Cell) => floors.get(`${c.x},${c.y},${c.z}`) ?? null;
    // As the game's cells read: solid where the middle is in ground.
    const world = (x: number, y: number, z: number) => (y < 0 || (floors.get(`${x},${y},${z}`) ?? 0) > 0.5 ? BASALT : EMPTY);
    const p = b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env({ belt: { floorAt, world } }))!;
    expect(p).toMatchObject({ kind: 'belt', x: 20, y: 0, z: 0, floor: 0.4, why: null });
    expect(added[0].position.toArray()).toEqual([20.5, 0.4, 0.5]);
    // Too full: the cell above, standing on that ground.
    floors.set('20,0,0', 0.9);
    const up = b.update(T.base.recheck, new Base(), EYE, AT_GROUND, FLAT, env({ belt: { floorAt, world } }))!;
    expect(up).toMatchObject({ kind: 'belt', x: 20, y: 1, z: 0, floor: 0, why: null });
    expect(added[0].position.toArray()).toEqual([20.5, 1, 0.5]);
    // With the cell above taken too, the refusal says why.
    const base = new Base();
    base.addBelt({ x: 20, y: 1, z: 0, dir: 0, fromKit: true });
    expect(b.update(T.base.recheck, base, EYE, AT_GROUND, FLAT, env({ belt: { floorAt, world } }))!).toMatchObject({ y: 0, why: 'Too full: lay it one higher' });
  });

  it('works the placement out again at once when asked, as a click does before placing', () => {
    const { b } = mode();
    b.start(0);
    b.choose(2);
    const base = new Base();
    expect(b.update(0.016, base, EYE, AT_GROUND, FLAT, env())!.why).toBeNull();
    const mule = env({ place: { bodies: [{ x: 20, y: 0, z: 0 }] } });
    expect(b.update(0.016, base, EYE, AT_GROUND, FLAT, mule)!.why).toBeNull();
    b.recheck();
    expect(b.update(0, base, EYE, AT_GROUND, FLAT, mule)!.why).toBe('Blocked');
  });

  it('hides the ghost with nothing aimed at, and on closing', () => {
    const { b, added } = mode();
    b.start(0);
    expect(b.update(0.016, new Base(), EYE, UP, FLAT, env())).toBeNull();
    expect(added[0].visible).toBe(false);
    b.choose(3);
    expect(b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env({ cell: null }))).toBeNull();
    b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env());
    expect(added[0].visible).toBe(true);
    b.close();
    expect(b.placement).toBeNull();
    expect(added[0].visible).toBe(false);
  });

  it('takes its ghost out on dispose', () => {
    const { b, added } = mode();
    b.dispose();
    expect(added).toHaveLength(0);
  });
});
