import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ITEMS, ITEM_IDS } from '../../src/data/items';
import { iconView } from '../../src/game/itemIcons';
import { ModelMaterials, buildItem, disposeGeometry } from '../../src/game/itemModels';

const meshes = (o: THREE.Object3D) => {
  const out: THREE.Mesh[] = [];
  o.traverse((c) => c instanceof THREE.Mesh && out.push(c));
  return out;
};

describe('item models', () => {
  it('builds every item but the suits (the figure draws those)', () => {
    const m = new ModelMaterials();
    for (const id of ITEM_IDS) {
      const g = buildItem(id, m);
      if (ITEMS[id].slot === 'suit') expect(g).toBeNull();
      else expect(meshes(g!).length).toBeGreaterThan(0);
    }
  });

  it('gives a laser a muzzle at its far end and a jetpack hidden flames', () => {
    const m = new ModelMaterials();
    const laser = buildItem('laser3', m)!;
    const tip = laser.getObjectByName('muzzle')!;
    expect(tip.position.z).toBeLessThan(-0.3);
    const jet = buildItem('jet2', m)!;
    const flames: THREE.Object3D[] = [];
    jet.traverse((c) => c.name === 'flame' && flames.push(c));
    expect(flames).toHaveLength(2);
    expect(flames.every((f) => !f.visible)).toBe(true);
  });

  it('shares materials: a second build adds none, and all are flat-shaded standard', () => {
    const m = new ModelMaterials();
    for (const id of ITEM_IDS) buildItem(id, m);
    const n = m.size();
    for (const id of ITEM_IDS) buildItem(id, m);
    expect(m.size()).toBe(n);
    const mats = new Set(meshes(buildItem('helmet3', m)!).map((x) => x.material as THREE.MeshStandardMaterial));
    for (const mat of mats) {
      expect(mat).toBeInstanceOf(THREE.MeshStandardMaterial);
      expect(mat.flatShading).toBe(true);
    }
  });

  it('frees geometry without touching shared materials', () => {
    const m = new ModelMaterials();
    const g = buildItem('boots2', m)!;
    let freed = 0;
    for (const x of meshes(g)) x.geometry.addEventListener('dispose', () => freed++);
    const mat = meshes(g)[0].material as THREE.Material;
    let matFreed = false;
    mat.addEventListener('dispose', () => (matFreed = true));
    disposeGeometry(g);
    expect(freed).toBe(meshes(g).length);
    expect(matFreed).toBe(false);
    m.dispose();
    expect(matFreed).toBe(true);
    expect(m.size()).toBe(0);
  });
});

it('draws the fuel canister small, in the shared materials', () => {
  const g = buildItem('fuel', new ModelMaterials())!, box = new THREE.Box3().setFromObject(g);
  expect(box.max.y - box.min.y).toBeLessThan(0.35);
  expect(iconView('fuel')).toBe('fuel');
});
