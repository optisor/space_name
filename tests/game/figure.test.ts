import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SLOT_IDS, type Look } from '../../src/game/equipment';
import { applyPose, buildFigure } from '../../src/game/figure';
import { DEAD } from '../../src/game/figurePose';
import { ModelMaterials } from '../../src/game/itemModels';

const kit: Look = { suit: 'suit1', helmet: 'helmet1', breath: 'breath1', jet: 'jet1', backpack: 'backpack1', boots: 'boots1', right: 'laser1', belt1: 'charge' };
const size = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());

describe('figure', () => {
  it('stands about 1.8 m in every suit, and with no suit', () => {
    const m = new ModelMaterials();
    for (const suit of [undefined, 'suit1', 'suit2', 'suit3'] as const) {
      const f = buildFigure({ suit }, m);
      f.root.updateMatrixWorld(true);
      const s = size(f.root);
      expect(s.y).toBeGreaterThan(1.75);
      expect(s.y).toBeLessThan(1.95);
    }
  });

  it('has an anchor for every slot, a muzzle with a laser in the right hand, and jet flames', () => {
    const m = new ModelMaterials();
    const f = buildFigure(kit, m);
    expect(Object.keys(f.anchors).sort()).toEqual([...SLOT_IDS].sort());
    expect(f.muzzle).not.toBeNull();
    expect(f.flames).toHaveLength(2);
    expect(buildFigure({ suit: 'suit2' }, m).muzzle).toBeNull();
  });

  it('draws the suits differently: more parts for armour and segments', () => {
    const m = new ModelMaterials();
    const count = (look: Look) => {
      let n = 0;
      buildFigure(look, m).root.traverse((c) => c instanceof THREE.Mesh && n++);
      return n;
    };
    expect(count({ suit: 'suit2' })).toBeGreaterThan(count({ suit: 'suit1' }));
    expect(count({ suit: 'suit3' })).toBeGreaterThan(count({}));
  });

  it('shares materials between figures and lies flat when dead', () => {
    const m = new ModelMaterials();
    buildFigure(kit, m);
    const n = m.size();
    const f = buildFigure(kit, m);
    expect(m.size()).toBe(n);
    applyPose(f, DEAD);
    f.root.updateMatrixWorld(true);
    expect(size(f.root).y).toBeLessThan(0.7);
  });
});
