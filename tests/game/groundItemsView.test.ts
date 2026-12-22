import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MODULE_KEY } from '../../src/game/baseView';
import type { GroundItem } from '../../src/game/groundItems';
import { GROUND_ITEM_IDS, GroundItemsView } from '../../src/game/groundItemsView';
import { ModelMaterials, ORE_ROCK, buildOreLump } from '../../src/game/itemModels';

const meshes = (o: THREE.Object3D) => {
  const out: THREE.Mesh[] = [];
  o.traverse((c) => c instanceof THREE.Mesh && out.push(c));
  return out;
};
const hexOf = (m: THREE.Mesh) => (m.material as THREE.MeshStandardMaterial).color.getHex();
const lying = (id: number, x: number, item: GroundItem['item'] = { id: 'laser1', pack: null }): GroundItem =>
  ({ id, item, x, y: 10, z: 3, vy: 0, resting: true, unsettled: false, buried: 0 });

describe('the ore lump', () => {
  it('is a grey rock with flecks of its commodity’s colour, from the shared materials, about a metre across', () => {
    const mats = new ModelMaterials(), g = buildOreLump(0xe08a4a, mats), ms = meshes(g);
    expect(hexOf(ms[0])).toBe(ORE_ROCK);
    expect(ms.length).toBeGreaterThanOrEqual(5);
    for (const m of ms.slice(1)) expect(hexOf(m)).toBe(0xe08a4a);
    expect(mats.size()).toBe(2);
    const size = new THREE.Box3().setFromObject(g, true).getSize(new THREE.Vector3());
    expect(Math.max(size.x, size.y, size.z)).toBeLessThan(1.3);
  });
});

describe('item drops in the scene', () => {
  it('stand one of each tool, pack and charge in the scene under the figure key while the shaders warm, then hide them', () => {
    const added: { o: THREE.Object3D; key: string }[] = [];
    const v = new GroundItemsView((o, key) => void added.push({ o, key }), () => {}, new ModelMaterials());
    expect(added.map((a) => a.key)).toEqual(GROUND_ITEM_IDS.map(() => MODULE_KEY));
    expect(v.standIns.every((g) => g.visible)).toBe(true);
    v.warmed();
    expect(v.standIns.some((g) => g.visible)).toBe(false);
  });

  it('draw each item lying with its lowest point on the ground, from materials already warmed, and free it once taken', () => {
    const mats = new ModelMaterials(), live = new Set<THREE.Object3D>();
    const v = new GroundItemsView((o) => void live.add(o), (o) => void live.delete(o), mats);
    v.warmed();
    const warm = mats.size();
    const items = [lying(1, 2), lying(2, 4, { id: 'charge', count: 30 })];
    v.sync(items);
    v.sync(items);
    expect(v.count()).toBe(2);
    expect(live.size).toBe(GROUND_ITEM_IDS.length + 2);
    expect(mats.size()).toBe(warm);
    const drawn = [...live].slice(-2);
    for (const o of drawn) expect(new THREE.Box3().setFromObject(o, true).min.y).toBeCloseTo(10, 6);
    v.sync([items[1]]);
    expect(v.count()).toBe(1);
    expect(live.has(drawn[0])).toBe(false);
    v.dispose();
    expect(live.size).toBe(0);
  });
});

describe('item drops told apart by identity', () => {
  it('frees a taken item and draws a new one even when the count is the same between two syncs', () => {
    const live = new Set<THREE.Object3D>();
    const v = new GroundItemsView((o) => void live.add(o), (o) => void live.delete(o), new ModelMaterials());
    v.warmed();
    const a = lying(1, 2), b = lying(2, 4), c = lying(3, 6);
    v.sync([a, b]);
    const before = new Set(live);
    v.sync([b, c]);
    expect(v.count()).toBe(2);
    expect(live.size).toBe(GROUND_ITEM_IDS.length + 2);
    expect([...live].filter((o) => !before.has(o)).length).toBe(1);
    expect([...before].filter((o) => !live.has(o)).length).toBe(1);
  });
});
