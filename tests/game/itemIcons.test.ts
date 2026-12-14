import { describe, expect, it } from 'vitest';
import { ITEM_IDS } from '../../src/data/items';
import { BUILD_KINDS, MODULE_KINDS } from '../../src/data/modules';
import { ICON_VIEW, NO_BLOCK_ICONS, NO_BUILD_ICONS, NO_MODULE_ICONS, blockMaterials, fitDistance, iconView } from '../../src/game/itemIcons';
import { AIR, BRICK, REGOLITH, WATER } from '../../src/geology/materials';

describe('item pictures', () => {
  it('has a view direction for every item', () => {
    for (const id of ITEM_IDS) expect(ICON_VIEW[iconView(id)]).toHaveLength(3);
    expect(iconView('laser2')).toBe('laser');
    expect(iconView('pack')).toBe('pack');
    expect(iconView('boots3')).toBe('boots');
  });

  it('backs the camera off far enough to fit the object, more for a wide fit or a narrow picture', () => {
    const d = fitDistance({ x: 0.2, y: 0.4, z: 0.1 }, 28, 1, 1.3);
    expect(d).toBeCloseTo((0.2 * 1.3) / Math.sin((14 * Math.PI) / 180), 9);
    expect(fitDistance({ x: 0.2, y: 0.4, z: 0.1 }, 28, 1, 2)).toBeGreaterThan(d);
    expect(fitDistance({ x: 0.2, y: 0.4, z: 0.1 }, 28, 0.5, 1.3)).toBeCloseTo(d * 2, 9);
  });

  it('has a blank module picture for every module when there is no WebGL', () => {
    expect(Object.keys(NO_MODULE_ICONS).sort()).toEqual([...MODULE_KINDS].sort());
    for (const k of MODULE_KINDS) expect(NO_MODULE_ICONS[k]).toBe('');
  });

  it('has a blank picture for every build kind, and lists every solid material for block pictures', () => {
    for (const k of BUILD_KINDS) expect(NO_BUILD_ICONS[k]).toBe('');
    const mats = blockMaterials();
    expect(mats).toContain(BRICK);
    expect(mats).toContain(REGOLITH);
    expect(mats).not.toContain(AIR);
    expect(mats).not.toContain(WATER);
    expect(NO_BLOCK_ICONS[BRICK]).toBeUndefined();
  });
});
