import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { BUILD_KINDS } from '../../src/data/modules';
import { Base, MOUNT_SIDES, NEW_NODE, accessPoint, dirFacing, liftSocket, planLamp, planPole, polePoint, type BeltEnv, type LiftPlacement, type Placement, type HatchEnv, type PlaceEnv, type PowerEnv } from '../../src/game/base';
import { BuildMode, aimUpBeltCell, snapYaw, type BuildEnv } from '../../src/game/buildMode';
import { ModelMaterials } from '../../src/game/itemModels';
import { CABLE_PIECES } from '../../src/game/solarRows';
import { liftTop } from '../../src/game/lift';
import type { Solidity } from '../../src/game/player';
import type { Vec3 } from '../../src/voxel/solidity';
import { EMPTY, type Cell } from '../../src/game/rooms';
import { BASALT } from '../../src/geology/materials';
import { NO_VENT } from '../../src/decor/build';

const FLAT: Solidity = (_x, y) => -y;
const STEP = (15 * Math.PI) / 180;
const place = (o: Partial<PlaceEnv> = {}): PlaceEnv => ({ world: FLAT, lander: { x: 0, y: 0, z: 0 }, bodies: [], short: () => null, ...o });
const hatch = (o: Partial<HatchEnv> = {}): HatchEnv => ({ world: (_x, y) => (y < 0 ? BASALT : EMPTY), lander: { x: 0, y: 0, z: 0 }, bodies: [], short: () => null, ...o });
const belt = (o: Partial<BeltEnv> = {}): BeltEnv => ({ ...hatch(), ...o });
/** Ground under y = 0, and a ceiling at y = 3 when `tunnel`. */
const power = (o: Partial<PowerEnv> & { tunnel?: boolean } = {}): PowerEnv => ({
  open: (_x, y) => y >= 0 && (!o.tunnel || y < 3), short: () => null, bodies: [], ...o,
});
const env = (o: { place?: Partial<PlaceEnv>; hatch?: Partial<HatchEnv>; belt?: Partial<BeltEnv>; power?: Partial<PowerEnv> & { tunnel?: boolean }; cell?: Cell | null; decor?: BuildEnv['decor']; vent?: BuildEnv['vent'] } = {}): BuildEnv => {
  const cell = () => (o.cell === undefined ? { x: 20, y: 0, z: 0 } : o.cell);
  return { place: place(o.place), hatch: hatch(o.hatch), belt: belt(o.belt), power: power(o.power), aimCell: cell, beltCell: cell, decor: o.decor, vent: o.vent };
};
const EYE = { x: 20, y: 1.65, z: 6 };
const l = Math.hypot(1.65, 6);
/** From EYE down to the ground at (20, 0, 0). */
const AT_GROUND = { x: 0, y: -1.65 / l, z: -6 / l };
const UP = { x: 0, y: 1, z: 0 };

/** A build mode whose ghost models go in `added`, and its planned wires' line mesh in `lines`. */
function mode() {
  const added: THREE.Object3D[] = [], lines: THREE.Object3D[] = [];
  const b = new BuildMode((o) => void (o instanceof THREE.LineSegments ? lines : added).push(o), (o) => {
    for (const list of [added, lines]) {
      const i = list.indexOf(o);
      if (i >= 0) list.splice(i, 1);
    }
  }, new ModelMaterials());
  return { b, added, lines };
}
const colourOf = (o: THREE.Object3D): number => {
  const found: THREE.MeshBasicMaterial[] = [];
  o.traverse((c) => {
    if (c instanceof THREE.Mesh) found.push(c.material as THREE.MeshBasicMaterial);
  });
  return found[0].color.getHex();
};

describe('build mode', () => {
  it('lays a storage yard ahead of the aimed cell, in quarter turns, each pad cell in its own colour', () => {
    const { b, added } = mode(), e = env();
    e.padCell = (x, y) => (y < 0 ? (x === 21 ? 'part' : 'full') : 'open');
    b.start(0.3);
    b.choose(BUILD_KINDS.indexOf('yardarm'));
    const p = b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, e)!;
    // Aimed at (20, 0, 0) looking along −z: its near edge's middle there, its mast 5 m on.
    expect(p).toMatchObject({ kind: 'yardarm', x: 20.5, y: 0, z: -4.5, yaw: 0, why: 'Not level: fill 11' });
    const pad: number[] = [];
    added[0].traverse((c) => {
      if (c instanceof THREE.Mesh && !(c.material as THREE.MeshBasicMaterial).depthTest) pad.push((c.material as THREE.MeshBasicMaterial).color.getHex());
    });
    expect(pad).toHaveLength(121);
    expect(pad.filter((c) => c === 0xffd23a)).toHaveLength(11);
    b.turn(1);
    expect(b.yaw).toBeCloseTo(Math.PI / 2, 9);
  });

  it('refuses a vent tap away from a vent, and snaps it onto one (surface decor design, 8)', () => {
    const { b } = mode();
    b.start(0);
    b.choose(BUILD_KINDS.indexOf('venttap'));
    expect(b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env({ vent: () => null }))?.why).toBe(NO_VENT);
    const { b: c } = mode();
    c.start(0);
    c.choose(BUILD_KINDS.indexOf('venttap'));
    expect(c.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env({ vent: () => ({ x: 12, y: 0, z: 7 }) }))).toMatchObject({ kind: 'venttap', x: 12, z: 7 });
  });

  it('takes the decor refusal of a placement the base allows (surface decor design, 9)', () => {
    const { b } = mode();
    b.start(0);
    b.choose(BUILD_KINDS.indexOf('solar'));
    const p = b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env({ decor: () => 'A boulder is in the way: break it first' }));
    expect(p?.why).toBe('A boulder is in the way: break it first');
  });

  it('snaps a solar array aimed near a row end into its slot, turned as the row, whatever the wheel says', () => {
    const { b } = mode();
    const base = new Base(), a = base.add({ kind: 'solar', x: 17, y: 0.2, z: 0.5, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], fromKit: true });
    b.start(0);
    b.choose(BUILD_KINDS.indexOf('solar'));
    b.turn(1);
    // The aim meets the ground at (20, 0, 0); the slot past a's +x end is at (21, 0.5).
    expect(b.update(0.016, base, EYE, AT_GROUND, FLAT, env())).toMatchObject({ kind: 'solar', x: 21, z: 0.5, yaw: 0, next: a.id, why: null });
  });

  it("draws a snapped ghost's cable to the panel it touches, and hides the ghost's screen", () => {
    const { b, added, lines } = mode();
    const base = new Base();
    base.add({ kind: 'solar', x: 17, y: 0.2, z: 0.5, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], fromKit: true });
    b.start(0);
    b.choose(BUILD_KINDS.indexOf('solar'));
    const p = b.update(0.016, base, EYE, AT_GROUND, FLAT, env()) as Placement;
    expect(p.next).toBeDefined();
    const w = lines[0] as THREE.LineSegments;
    expect(w.visible).toBe(true);
    expect(w.geometry.drawRange.count).toBe(CABLE_PIECES * 2);
    const pos = w.geometry.getAttribute('position');
    expect(pos.getX(0)).toBeCloseTo(17, 5);
    expect(pos.getX(CABLE_PIECES * 2 - 1)).toBeCloseTo(21, 5);
    const screens: THREE.Object3D[] = [];
    added[0].traverse((c) => { if (c.name === 'screen') screens.push(c); });
    expect(screens.every((s) => !s.visible)).toBe(true);
  });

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
    expect(b.choose(BUILD_KINDS.length)).toBe(false);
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

  it('chooses Belt and turns it a quarter at a time', () => {
    const { b } = mode();
    b.start(0.3);
    expect(b.choose(BUILD_KINDS.indexOf('belt'))).toBe(true);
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

  it('chooses the two lamps by their index', () => {
    const { b } = mode();
    b.start(0);
    expect(b.choose(BUILD_KINDS.indexOf('polelamp'))).toBe(true);
    expect(b.kind).toBe('polelamp');
  });

  it('stands a pole in the cell a block would go into, planned as planPole does: on a floor, or as a bracket', () => {
    const { b, added } = mode();
    b.start(0);
    b.choose(6);
    const base = new Base();
    const p = b.update(0.016, base, EYE, AT_GROUND, FLAT, env())!;
    expect(p).toEqual(planPole(base, { x: 20, y: 0, z: 0 }, power()));
    expect(p).toMatchObject({ kind: 'pole', x: 20, y: 0, z: 0, bracket: false, why: null });
    expect(added).toHaveLength(1);
    const floorGhost = added[0];
    expect(floorGhost.position.toArray()).toEqual([20.5, 0, 0.5]);
    expect(floorGhost.quaternion.toArray()).toEqual([0, 0, 0, 1]);
    expect(colourOf(floorGhost)).toBe(T.base.ghostOk);
    // Under a ceiling: a bracket fixed to it, at the cell's middle, turned to face up.
    const up = b.update(0.016, base, EYE, AT_GROUND, FLAT, env({ cell: { x: 20, y: 2, z: 0 }, power: { tunnel: true } }))!;
    expect(up).toMatchObject({ kind: 'pole', bracket: true, face: 1, why: null });
    expect(added).toHaveLength(1);
    expect(added[0]).not.toBe(floorGhost);
    expect(added[0].position.toArray()).toEqual([20.5, 2.5, 0.5]);
    const down = new THREE.Vector3(0, -1, 0).applyQuaternion(added[0].quaternion);
    expect(down.toArray().map((v) => Math.round(v) + 0)).toEqual([...MOUNT_SIDES[1]]);
    // Someone standing there: red, with the reason.
    const stood = b.update(T.base.recheck, base, EYE, AT_GROUND, FLAT, env({ power: { bodies: [{ x: 20.5, y: 0, z: 0.5 }] } }))!;
    expect(stood.why).toBe('Blocked');
    expect(colourOf(added[0])).toBe(T.base.ghostBad);
    expect(b.update(0.016, base, EYE, AT_GROUND, FLAT, env({ cell: null }))).toBeNull();
    expect(added[0].visible).toBe(false);
  });

  it('stands a wall lamp on its wall and a pole lamp on its floor, planned as planLamp does', () => {
    const { b, added } = mode();
    b.start(0);
    b.choose(8);
    const base = new Base();
    const wall = power({ open: (x, y) => y >= 0 && x < 21 });
    const p = b.update(0.016, base, EYE, AT_GROUND, FLAT, env({ cell: { x: 20, y: 1, z: 0 }, power: { open: wall.open } }))!;
    expect(p).toEqual(planLamp(base, 'lamp', { x: 20, y: 1, z: 0 }, wall));
    expect(p).toMatchObject({ kind: 'lamp', face: 3, why: null });
    expect(added[0].position.toArray()).toEqual([20.5, 1.5, 0.5]);
    const down = new THREE.Vector3(0, -1, 0).applyQuaternion(added[0].quaternion);
    expect(down.toArray().map((v) => Math.round(v) + 0)).toEqual([...MOUNT_SIDES[3]]);
    b.choose(9);
    const q = b.update(0.016, base, EYE, AT_GROUND, FLAT, env())!;
    expect(q).toEqual(planLamp(base, 'polelamp', { x: 20, y: 0, z: 0 }, power()));
    expect(added).toHaveLength(1);
    expect(added[0].position.toArray()).toEqual([20.5, 0, 0.5]);
    expect(added[0].quaternion.toArray()).toEqual([0, 0, 0, 1]);
    const bad = b.update(T.base.recheck, base, EYE, AT_GROUND, FLAT, env({ power: { short: () => 'None left in the kit' } }))!;
    expect(bad.why).toBe('None left in the kit');
  });

  it('puts a pole or a lamp in the cell above partial ground that fills its cell, standing on that ground', () => {
    const { b, added } = mode();
    b.start(0);
    b.choose(6);
    const base = new Base();
    const floors = new Map([['20,0,0', 0.7]]), floorAt = (c: Cell) => floors.get(`${c.x},${c.y},${c.z}`) ?? null;
    // As the session reads cells: closed where the ground covers the middle.
    const open = (x: number, y: number, z: number) => y >= 0 && (floors.get(`${x},${y},${z}`) ?? 0) <= 0.5;
    const p = b.update(0.016, base, EYE, AT_GROUND, FLAT, env({ belt: { floorAt }, power: { open } }))!;
    expect(p).toMatchObject({ kind: 'pole', x: 20, y: 1, z: 0, bracket: false, why: null });
    expect(added[0].position.toArray()).toEqual([20.5, 1, 0.5]);
    // Partial ground low enough to stand in: the pole stays in the aimed cell, on the floor under it.
    floors.set('20,0,0', 0.3);
    expect(b.update(T.base.recheck, base, EYE, AT_GROUND, FLAT, env({ belt: { floorAt }, power: { open } }))!).toMatchObject({ y: 0, bracket: false, why: null });
    // A pole lamp too; and with the cell above refused as well, the aimed cell's reason shows.
    floors.set('20,0,0', 0.7);
    b.choose(9);
    expect(b.update(0.016, base, EYE, AT_GROUND, FLAT, env({ belt: { floorAt }, power: { open } }))!).toMatchObject({ kind: 'polelamp', y: 1, why: null });
    base.addBelt({ x: 20, y: 1, z: 0, dir: 0, fromKit: true });
    expect(b.update(T.base.recheck, base, EYE, AT_GROUND, FLAT, env({ belt: { floorAt }, power: { open } }))!).toMatchObject({ y: 0, why: 'Blocked' });
    // Not partial ground: no try above.
    expect(b.update(T.base.recheck, base, EYE, AT_GROUND, FLAT, env({ power: { open: (_x, y) => y >= 1 } }))!).toMatchObject({ y: 0, why: 'Blocked' });
  });

  it('plans a battery like a machine', () => {
    const { b } = mode();
    b.start(0);
    b.choose(7);
    const p = b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env())!;
    expect(p).toMatchObject({ kind: 'battery', why: null });
    expect(p.x).toBeCloseTo(20, 2);
  });

  it('plans an upright metre in the aimed cell, and the cell above when aiming at one', () => {
    const { b, added } = mode();
    b.start(0);
    b.choose(10);
    const p = b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env())!;
    expect(p).toMatchObject({ kind: 'belt', up: true, x: 20, y: 0, z: 0, why: null });
    expect(added[0].visible).toBe(true);
    const base = new Base();
    base.addBelt({ x: 20, y: 0, z: 0, dir: 0, fromKit: true, floor: 0, up: true });
    const top = b.update(T.base.recheck, base, EYE, AT_GROUND, FLAT, env({ cell: { x: 20, y: 0, z: 0 } }))!;
    expect(top).toMatchObject({ up: true, x: 20, y: 1, z: 0 });
  });

  it('aims at an upright metre the view meets before the ground, else the ground cell', () => {
    const base = new Base();
    for (let y = 0; y < 3; y++) base.addBelt({ x: 20, y, z: 0, dir: 0, fromKit: true, floor: 0, up: true });
    const eye = { x: 20.5, y: 2.5, z: 4 }, dir = { x: 0, y: 0, z: -1 };
    // The metre's front face is met 3 m along.
    expect(aimUpBeltCell(base, eye, dir, 10, { x: 20, y: -1, z: -5 }, 9)).toEqual({ x: 20, y: 2, z: 0 });
    expect(aimUpBeltCell(base, eye, dir, 10, null, Infinity)).toEqual({ x: 20, y: 2, z: 0 });
    expect(aimUpBeltCell(base, eye, { x: 0, y: 0, z: 1 }, 10, { x: 20, y: 0, z: 9 }, 5)).toEqual({ x: 20, y: 0, z: 9 });
    // Ground met before the metre wins, however near the two.
    expect(aimUpBeltCell(base, eye, dir, 10, { x: 20, y: 2, z: 3 }, 2.5)).toEqual({ x: 20, y: 2, z: 3 });
    expect(aimUpBeltCell(base, eye, dir, 10, { x: 20, y: 2, z: 1 }, 2.9)).toEqual({ x: 20, y: 2, z: 1 });
  });

  it('aims at the ground just in front of a metre, and at a metre with a wall right behind it', () => {
    const base = new Base();
    base.addBelt({ x: 20, y: 0, z: 0, dir: 0, fromKit: true, floor: 0, up: true });
    const unit = (v: Vec3): Vec3 => {
      const n = Math.hypot(v.x, v.y, v.z);
      return { x: v.x / n, y: v.y / n, z: v.z / n };
    };
    // Ground rising 0.3 m in front of the metre, met at z 1.2: the ray would go on through it into the metre's face.
    const eye = { x: 20.5, y: 1.6, z: 3 }, d = unit({ x: 0, y: -1.3, z: -1.8 }), onGround = Math.hypot(1.3, 1.8);
    expect(aimUpBeltCell(base, eye, d, 10, { x: 20, y: 0, z: 1 }, onGround)).toEqual({ x: 20, y: 0, z: 1 });
    // Looking just over the metre's top at the wall behind it: the wall's cell.
    const hi = { x: 20.5, y: 1.2, z: 3 }, over = unit({ x: 0, y: -0.05, z: -1 });
    expect(aimUpBeltCell(base, hi, over, 10, { x: 20, y: 1, z: 0 }, 3.0 / -over.z)).toEqual({ x: 20, y: 1, z: 0 });
    // Just under its top, with that wall right behind it: the metre, met first.
    const under = unit({ x: 0, y: -0.25, z: -1 });
    expect(aimUpBeltCell(base, hi, under, 10, { x: 20, y: 0, z: 0 }, 3.0 / -under.z)).toEqual({ x: 20, y: 0, z: 0 });
  });

  it('swaps the ghost between a belt and an upright metre', () => {
    const { b, added } = mode();
    b.start(0);
    b.choose(5);
    b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, env());
    const flat = added[0];
    b.choose(10);
    b.update(T.base.recheck, new Base(), EYE, AT_GROUND, FLAT, env());
    expect(added[0]).not.toBe(flat);
    expect(new THREE.Box3().setFromObject(added[0]).getSize(new THREE.Vector3()).y).toBeGreaterThan(0.9);
  });

  it('plans a lift with = from the aimed floor cell, its ghost the whole run, green or red', () => {
    const { b, added } = mode();
    // Ground under y = 0 and a shaft at (0, 0) from y = -10 up.
    const open = (x: number, y: number, z: number) => y >= 0 || (x === 0 && z === 0 && y >= -10);
    const lift = { open, surface: () => 0, short: () => null, lander: { x: 0, y: 0, z: 0 } };
    b.start(0);
    b.choose(BUILD_KINDS.indexOf('lift'));
    expect(b.kind).toBe('lift');
    const p = b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, { ...env({ cell: { x: 0, y: -10, z: 0 } }), lift })!;
    expect(p).toMatchObject({ kind: 'lift', x: 0, z: 0, y0: -10, y1: 0, why: null });
    const ghost = added[0];
    expect(ghost.visible).toBe(true);
    expect(colourOf(ghost)).toBe(T.base.ghostOk);
    // Its run (the first child; the tower stands over it) from the bottom to the top of the cage's room.
    ghost.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(ghost.children[0]);
    expect(box.min.y).toBeCloseTo(-10, 1);
    expect(box.max.y).toBeCloseTo(liftTop(p as { y1: number }) + 1, 1);
    expect(box.min.x).toBeGreaterThan(-0.05);
    expect(box.max.x).toBeLessThan(1.05);
    // A 1 m pit is no shaft: red, with the reason.
    const pit = b.update(T.base.recheck, new Base(), EYE, AT_GROUND, FLAT, { ...env({ cell: { x: 5, y: -1, z: 0 } }), lift: { ...lift, open: (x, y, z) => open(x, y, z) || (x === 5 && z === 0 && y === -1) } })!;
    expect(pit.why).toBe('Lay it at the bottom of a shaft');
    expect(colourOf(added[0])).toBe(T.base.ghostBad);
    // Nothing aimed: no placement, no ghost.
    expect(b.update(T.base.recheck, new Base(), EYE, AT_GROUND, FLAT, { ...env({ cell: null }), lift })).toBeNull();
    expect(added[0].visible).toBe(false);
  });

  it('plans a big lift 2 by 2 away from the view from the aimed cell, and a moving big lift the same', () => {
    const { b, added } = mode();
    // Ground under y = 0 and a 2 by 2 shaft over x, z in 0..1 from y = -10 up.
    const open = (x: number, y: number, z: number) => y >= 0 || ((x === 0 || x === 1) && (z === 0 || z === 1) && y >= -10);
    const lift = { open, surface: () => 0, short: () => null, lander: { x: 0, y: 0, z: 0 } };
    b.start(0);
    b.choose(BUILD_KINDS.indexOf('biglift'));
    expect(b.kind).toBe('biglift');
    // The view looks along -z (and straight across x): from (0, 1) the 2 by 2 runs to z 0 and up x.
    const p = b.update(0.016, new Base(), EYE, AT_GROUND, FLAT, { ...env({ cell: { x: 0, y: -10, z: 1 } }), lift })!;
    expect(p).toMatchObject({ kind: 'lift', x: 0, z: 0, y0: -10, y1: 0, size: 2, why: null });
    const box = new THREE.Box3().setFromObject(added[0]);
    expect(box.min.x).toBeGreaterThan(-0.05);
    expect(box.max.x).toBeGreaterThan(1.9);
    expect(box.max.z).toBeGreaterThan(1.9);
    // Its own 2 × 2 rails, as thin as the small lift's: not the small run stretched.
    const rails: THREE.Mesh[] = [];
    added[0].children[0].traverse((c) => void (c instanceof THREE.Mesh && rails.push(c)));
    expect(rails).toHaveLength(4);
    expect(added[0].scale.x).toBe(1);
    expect(new THREE.Box3().setFromObject(rails[0]).getSize(new THREE.Vector3()).x).toBeCloseTo(T.lift.post * 0.7, 6);
    // Moving a big lift plans a big lift, whatever is chosen.
    const base = new Base(), big = base.addLift({ x: 0, z: 0, y0: -10, y1: 0, fromKit: true, size: 2 });
    b.choose(BUILD_KINDS.indexOf('lift'));
    base.pickUp({ kind: 'lift', lift: big });
    b.startMove({ kind: 'lift', lift: big });
    expect(b.kind).toBe('biglift');
    expect(b.update(T.base.recheck, base, EYE, AT_GROUND, FLAT, { ...env({ cell: { x: 0, y: -10, z: 1 } }), lift })).toMatchObject({ size: 2, why: null });
  });

  it('takes its ghost and its wires out on dispose', () => {
    const { b, added, lines } = mode();
    expect(lines).toHaveLength(1);
    b.dispose();
    expect(added).toHaveLength(0);
    expect(lines).toHaveLength(0);
  });

  it("stands a lift's power tower, unscaled, on its planned top stop, and shows the wires it would make", () => {
    const { b, added, lines } = mode();
    const open = (x: number, y: number, z: number) => y >= 0 || (x === 0 && z === 0 && y >= -10);
    const lift = { open, surface: () => 0, short: () => null, lander: { x: 0, y: 0, z: 0 } };
    // Shown (empty) from the start, so its material compiles while the shaders warm.
    expect(lines[0].visible).toBe(true);
    b.start(0);
    b.choose(BUILD_KINDS.indexOf('lift'));
    // No node near: green, no wires shown.
    const base = new Base();
    expect(b.update(0.016, base, EYE, AT_GROUND, FLAT, { ...env({ cell: { x: 0, y: -10, z: 0 } }), lift })).toMatchObject({ why: null, wires: [] });
    expect(lines[0].visible).toBe(false);
    const box = new THREE.Box3().setFromObject(added[0]);
    expect(box.max.y).toBeGreaterThanOrEqual(T.lift.tower.height);
    expect(box.max.y).toBeLessThan(T.lift.tower.height + 0.6);
    // The tower's legs are its full height (not stretched with the run).
    const tall: THREE.Mesh[] = [];
    added[0].traverse((c) => {
      if (c instanceof THREE.Mesh && Math.abs(new THREE.Box3().setFromObject(c).getSize(new THREE.Vector3()).y - T.lift.tower.height) < 1e-5) tall.push(c);
    });
    expect(tall).toHaveLength(4);
    for (const leg of tall) expect(new THREE.Box3().setFromObject(leg).min.y).toBeCloseTo(0, 5);
    // A pole 3 m off: the planned wire runs from the socket to its wire point, hanging as the base's wires do.
    const pole = base.addPole({ x: 3, y: 0, z: 0, bracket: false, fromKit: true, face: 0 });
    const p = b.update(T.base.recheck, base, EYE, AT_GROUND, FLAT, { ...env({ cell: { x: 0, y: -10, z: 0 } }), lift }) as LiftPlacement;
    expect(p.wires).toEqual([{ a: NEW_NODE, b: pole.id }]);
    const w = lines[0] as THREE.LineSegments;
    expect(w.visible).toBe(true);
    expect(w.geometry.drawRange.count).toBe(T.power.wireSegments * 2);
    const pos = w.geometry.getAttribute('position'), s = liftSocket(p), e = polePoint(pole), last = T.power.wireSegments * 2 - 1;
    expect([pos.getX(0), pos.getY(0), pos.getZ(0)]).toEqual([s.x, s.y, s.z].map(Math.fround));
    expect(pos.getX(last)).toBeCloseTo(e.x, 5);
    expect(pos.getY(last)).toBeCloseTo(e.y, 5);
    expect((w.material as THREE.LineBasicMaterial).color.getHex()).toBe(T.base.ghostOk);
    // Red: no wires shown; closing hides them.
    b.update(T.base.recheck, base, EYE, AT_GROUND, FLAT, { ...env({ cell: { x: 5, y: -1, z: 0 } }), lift: { ...lift, open: (x, y, z) => open(x, y, z) || (x === 5 && z === 0 && y === -1) } });
    expect(w.visible).toBe(false);
    b.update(T.base.recheck, base, EYE, AT_GROUND, FLAT, { ...env({ cell: { x: 0, y: -10, z: 0 } }), lift });
    expect(w.visible).toBe(true);
    b.close();
    expect(w.visible).toBe(false);
  });

  it("shows a pole's and a solar array's planned wires the same way", () => {
    const { b, lines } = mode();
    const base = new Base(), pole = base.addPole({ x: 24, y: 0, z: 0, bracket: false, fromKit: true, face: 0 });
    b.start(0);
    b.choose(BUILD_KINDS.indexOf('pole'));
    const p = b.update(0.016, base, EYE, AT_GROUND, FLAT, env())!;
    expect(p).toMatchObject({ kind: 'pole', why: null, wires: [{ a: NEW_NODE, b: pole.id }] });
    expect(lines[0].visible).toBe(true);
    b.choose(BUILD_KINDS.indexOf('solar'));
    const s = b.update(0.016, base, EYE, AT_GROUND, FLAT, env()) as Placement;
    expect(s.why).toBeNull();
    expect(s.wires).toEqual([{ a: NEW_NODE, b: pole.id }]);
    expect(lines[0].visible).toBe(true);
    const pos = (lines[0] as THREE.LineSegments).geometry.getAttribute('position'), a = accessPoint(s);
    expect(pos.getX(0)).toBeCloseTo(a.x, 5);
    expect(pos.getY(0)).toBeCloseTo(a.y, 5);
  });
});

describe('moving a piece in build mode', () => {
  it('snaps a moved solar array into a row too', () => {
    const { b } = mode();
    const base = new Base();
    const legs = [0.2, 0.2, 0.2, 0.2];
    const left = base.add({ kind: 'solar', x: 13, y: 0.2, z: 0.5, yaw: 0, legs, fromKit: true });
    const right = base.add({ kind: 'solar', x: 17, y: 0.2, z: 0.5, yaw: 0, legs, fromKit: true });
    b.start(0);
    base.pickUp({ kind: 'module', module: left });
    b.startMove({ kind: 'module', module: left });
    expect(b.update(0.016, base, EYE, AT_GROUND, FLAT, env())).toMatchObject({ kind: 'solar', x: 21, z: 0.5, next: right.id, why: null });
  });

  it('plans the picked-up piece\'s kind, turned as it stood, through the same planners, and gives the choice back after', () => {
    const { b } = mode();
    const base = new Base();
    b.start(0);
    b.choose(0);
    b.turn(1);
    const hatch = base.addHatch({ x: 3, y: 0, z: 3, dir: 1, fromKit: true });
    base.pickUp({ kind: 'hatch', hatch });
    b.startMove({ kind: 'hatch', hatch });
    expect(b.moving).toBe('hatch');
    expect(b.kind).toBe('hatch');
    expect(b.update(0.016, base, EYE, AT_GROUND, FLAT, env())!).toEqual({ kind: 'hatch', x: 20, y: 0, z: 0, dir: 1, why: null });
    // Turned a quarter, as a hatch is when building.
    b.turn(1);
    expect(b.update(0.016, base, EYE, AT_GROUND, FLAT, env())!).toMatchObject({ kind: 'hatch', dir: 2 });
    b.endMove();
    expect(b.moving).toBeNull();
    expect(b.kind).toBe(BUILD_KINDS[0]);
    expect(b.yaw).toBeCloseTo(STEP, 9);
    expect(b.update(0.016, base, EYE, AT_GROUND, FLAT, env())!.kind).toBe(BUILD_KINDS[0]);
  });

  it('moves a machine at its own yaw, and closing build mode ends the move', () => {
    const { b } = mode();
    const base = new Base();
    b.start(0);
    const m = base.add({ kind: 'generator', x: 40, y: 0.2, z: 0, yaw: 2 * STEP, legs: [0.2, 0.2, 0.2, 0.2], fromKit: true });
    base.pickUp({ kind: 'module', module: m });
    b.startMove({ kind: 'module', module: m });
    expect(b.update(0.016, base, EYE, AT_GROUND, FLAT, env())!).toMatchObject({ kind: 'generator', yaw: 2 * STEP });
    b.close();
    expect(b.moving).toBeNull();
    expect(b.placement).toBeNull();
  });
});
