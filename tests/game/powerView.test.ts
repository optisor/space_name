import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Base, accessPoint, wirePoint } from '../../src/game/base';
import { BaseView } from '../../src/game/baseView';
import { ModelMaterials } from '../../src/game/itemModels';
import { buildModule, buildPole, buildPoleLamp, buildWallLamp, lampGlass, mountFace } from '../../src/game/moduleModels';

const P = T.power;

function stage(open?: (x: number, y: number, z: number) => boolean) {
  const added: THREE.Object3D[] = [];
  const mats = new ModelMaterials();
  const view = new BaseView((o) => void added.push(o), (o) => {
    const i = added.indexOf(o);
    if (i >= 0) added.splice(i, 1);
  }, mats, open);
  return { added, mats, view };
}

const world = (o: THREE.Object3D) => {
  o.updateWorldMatrix(true, false);
  return o.getWorldPosition(new THREE.Vector3());
};
const near = (v: THREE.Vector3, p: { x: number; y: number; z: number }) => {
  expect(v.x).toBeCloseTo(p.x, 6);
  expect(v.y).toBeCloseTo(p.y, 6);
  expect(v.z).toBeCloseTo(p.z, 6);
};

describe('power models', () => {
  it('builds poles and lamps from the shared materials only, the lamps with a glass', () => {
    const mats = new ModelMaterials();
    for (const m of [buildPole(mats, false), buildPole(mats, true), buildWallLamp(mats), buildPoleLamp(mats)]) {
      m.root.traverse((c) => {
        if (c instanceof THREE.Mesh) expect(c.material).toBeInstanceOf(THREE.MeshStandardMaterial);
      });
    }
    expect(buildWallLamp(mats).glass).toBeInstanceOf(THREE.Mesh);
    expect(buildPoleLamp(mats).glass).toBeInstanceOf(THREE.Mesh);
    const tall = new THREE.Box3().setFromObject(buildPole(mats, false).root);
    expect(tall.max.y).toBeGreaterThan(P.poleHeight - 0.05);
    expect(tall.max.y).toBeLessThan(2);
    const lamp = new THREE.Box3().setFromObject(buildPoleLamp(mats).root);
    expect(lamp.max.y).toBeGreaterThan(P.poleLampLight);
    expect(lamp.max.y).toBeLessThan(2);
  });

  it('faces a bracket or wall lamp to the first closed neighbour, in the order -y, +y, -x, +x, -z, +z', () => {
    // Every cell is open but the listed ones.
    const closed = (cells: string[]) => (x: number, y: number, z: number) => !cells.includes(`${x},${y},${z}`);
    expect(mountFace(closed([]), 0, 5, 0)).toEqual([0, -1, 0]);
    expect(mountFace(closed(['0,4,0', '0,6,0']), 0, 5, 0)).toEqual([0, -1, 0]);
    expect(mountFace(closed(['0,6,0', '-1,5,0']), 0, 5, 0)).toEqual([0, 1, 0]);
    expect(mountFace(closed(['1,5,0', '-1,5,0']), 0, 5, 0)).toEqual([-1, 0, 0]);
    expect(mountFace(closed(['0,5,1', '1,5,0']), 0, 5, 0)).toEqual([1, 0, 0]);
    expect(mountFace(closed(['0,5,1', '0,5,-1']), 0, 5, 0)).toEqual([0, 0, -1]);
    expect(mountFace(closed(['0,5,1']), 0, 5, 0)).toEqual([0, 0, 1]);
  });

  it('puts the battery and solar sockets at the access point', () => {
    for (const kind of ['battery', 'solar'] as const) {
      const { view } = stage();
      const base = new Base();
      const m = base.add({ kind, x: 10, y: 1.3, z: -4, yaw: 0.7, legs: [0.2, 0.2, 0.2, 0.2] });
      view.sync(base, false);
      near(world(view.modelOf(m.id)!.socket!), accessPoint(m));
    }
    expect(buildModule('generator', new ModelMaterials()).socket).toBeUndefined();
  });
});

describe('the power pieces in the base view', () => {
  it("puts a floor pole's and a bracket's insulator where wirePoint says", () => {
    // Open everywhere but the cell left of the bracket, so it fixes to the -x wall.
    const { view, added } = stage((x, y, z) => !(x === 2 && y === 3 && z === 7));
    const base = new Base();
    const floor = base.addPole({ x: -4, y: 2, z: 9, bracket: false, fromKit: true });
    const bracket = base.addPole({ x: 3, y: 3, z: 7, bracket: true, fromKit: true });
    view.sync(base, false);
    near(world(view.poleModel(floor.id)!.wire!), wirePoint(base, floor.id)!);
    near(world(view.poleModel(bracket.id)!.wire!), wirePoint(base, bracket.id)!);
    // The bracket's plate is on its -x side.
    const plate = view.poleModel(bracket.id)!.plate!;
    expect(world(plate).x).toBeLessThan(3.1);
    base.removePole(floor.id);
    const root = view.poleModel(floor.id)!.root;
    view.sync(base, false);
    expect(view.poleModel(floor.id)).toBeUndefined();
    expect(added).not.toContain(root);
  });

  it('draws each wire in 12 pieces between its ends, hanging down at the middle, only when the base changes', () => {
    const { view } = stage();
    const base = new Base();
    const a = base.addPole({ x: 0, y: 0, z: 0, bracket: false, fromKit: true });
    const b = base.addPole({ x: 8, y: 0, z: 0, bracket: false, fromKit: true });
    base.addWire(a.id, b.id);
    view.sync(base, false);
    view.update(base, 0);
    const lines = view.wireLines;
    const pos = lines.geometry.getAttribute('position') as THREE.BufferAttribute;
    expect(pos.count).toBe(P.maxWires * P.wireSegments * 2);
    expect(lines.geometry.drawRange.count).toBe(P.wireSegments * 2);
    const pa = wirePoint(base, a.id)!, pb = wirePoint(base, b.id)!;
    near(new THREE.Vector3().fromBufferAttribute(pos, 0), pa);
    near(new THREE.Vector3().fromBufferAttribute(pos, P.wireSegments * 2 - 1), pb);
    // Each piece starts where the last ended.
    for (let s = 1; s < P.wireSegments; s++)
      expect(new THREE.Vector3().fromBufferAttribute(pos, 2 * s).distanceTo(new THREE.Vector3().fromBufferAttribute(pos, 2 * s - 1))).toBe(0);
    // The middle point hangs 4% of the span below the straight line.
    const mid = new THREE.Vector3().fromBufferAttribute(pos, P.wireSegments);
    expect(mid.x).toBeCloseTo(4.5, 6);
    expect(mid.y).toBeCloseTo(P.poleHeight - P.wireSag * 8, 6);
    // Nothing is rewritten while the base stays as it is.
    const v = pos.version;
    view.update(base, 0.016);
    expect(pos.version).toBe(v);
    base.removePole(b.id);
    view.sync(base, false);
    view.update(base, 0.016);
    expect(lines.geometry.drawRange.count).toBe(0);
    expect(lines.material).toBeInstanceOf(THREE.LineBasicMaterial);
  });

  it('shows lit or dark glass by whether the lamp has power, making no new material', () => {
    const { view, mats } = stage();
    const base = new Base();
    const wall = base.addLamp({ kind: 'lamp', x: 1, y: 1, z: 1, fromKit: true });
    const tall = base.addLamp({ kind: 'polelamp', x: 3, y: 0, z: 1, fromKit: true });
    view.sync(base, false);
    view.update(base, 0);
    const { lit, dark } = lampGlass(mats);
    const before = mats.size();
    expect(view.lampModel(wall.id)!.glass!.material).toBe(dark);
    base.power = { networks: [], on: new Set([wall.id, tall.id]), unjoined: [] };
    base.powerRevision++;
    view.update(base, 0.016);
    expect(view.lampModel(wall.id)!.glass!.material).toBe(lit);
    expect(view.lampModel(tall.id)!.glass!.material).toBe(lit);
    expect(lit.emissive.getHex()).not.toBe(0);
    base.power = { networks: [], on: new Set([tall.id]), unjoined: [] };
    base.powerRevision++;
    view.update(base, 0.016);
    expect(view.lampModel(wall.id)!.glass!.material).toBe(dark);
    expect(mats.size()).toBe(before);
    // A pole lamp stands on its cell's floor.
    expect(view.lampModel(tall.id)!.root.position.toArray()).toEqual([3.5, 0, 1.5]);
  });
});
