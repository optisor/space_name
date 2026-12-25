import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Crowd } from '../../src/game/crowd';
import { CrowdModel } from '../../src/game/crowdModel';
import { plan } from './crowdWorld';

describe('the crowd, drawn', () => {
  it('draws someone far off in full, with a head, not as blocks', () => {
    const c = new Crowd(plan, 11);
    c.settle(12);
    const p = c.people.find((q) => q.out)!;
    const model = new CrowdModel(new THREE.Texture());
    const you = { x: p.x, z: p.z - 30 };
    model.update([p], plan, you, { x: 0, z: 1 }, 0);
    expect(model.drawn.people).toBe(1);
    const heads = model.root.children.filter((o) => o instanceof THREE.InstancedMesh && o.visible && o.count > 0);
    // Every limb of the full figure, the head and the hair: far more meshes than the six blocks there used to be.
    expect(heads.length).toBeGreaterThan(8);
  });
});
