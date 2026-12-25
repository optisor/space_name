import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Look } from '../../src/game/equipment';
import { applyPose, buildFigure } from '../../src/game/figure';
import { newJoints } from '../../src/game/figurePose';
import { ModelMaterials } from '../../src/game/itemModels';
import { Kit } from '../../src/people/kit';
import { parts } from './kitParts';

afterEach(() => vi.restoreAllMocks());

describe('a failure on the real people\'s arrival', () => {
  it('does not stop the waiters after one that throws', async () => {
    vi.resetModules();
    const { onKit, setKit } = await import('../../src/people/kitNow');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const first = vi.fn(), last = vi.fn();
    onKit(first);
    onKit(() => {
      throw new Error('boom');
    });
    onKit(last);
    const kit = {} as Kit;
    expect(() => setKit(kit)).not.toThrow();
    expect(first).toHaveBeenCalledWith(kit);
    expect(last).toHaveBeenCalledWith(kit);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('draws the astronaut whole, as before the people came, when its real body cannot be made', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const real = new Kit(parts());
    const look: Look = { suit: 'suit1', helmet: 'helmet1', right: 'laser1', breath: 'breath1', backpack: 'backpack1', boots: 'boots1' };
    // A person made, then the kit failing: the person must not be left behind; and a kit failing at once.
    const late = Object.assign(Object.create(Kit.prototype) as Kit, {
      astronaut: (tier: 0 | 1 | 2 | 3) => Object.assign(real.astronaut(tier), { hold: () => { throw new Error('no motion'); } }),
    });
    const early = Object.assign(Object.create(Kit.prototype) as Kit, { astronaut: () => { throw new Error('no astronaut'); } });
    for (const kit of [late, early]) {
      const f = buildFigure(look, new ModelMaterials(), kit);
      expect(f.rig).toBeUndefined();
      let skinned = 0, shown = 0;
      f.root.traverse((o) => {
        if (o instanceof THREE.SkinnedMesh) skinned++;
        else if (o instanceof THREE.Mesh && o.visible) shown++;
      });
      expect(skinned).toBe(0);
      expect(shown).toBeGreaterThan(20);
      for (const c of f.hips.children) if (c instanceof THREE.Mesh) expect(c.visible).toBe(true);
      expect(f.muzzle).not.toBeNull();
      const j = newJoints();
      j.armR.up = 1;
      expect(() => applyPose(f, j)).not.toThrow();
    }
    expect(warn).toHaveBeenCalledTimes(1); // told once
  });
});
