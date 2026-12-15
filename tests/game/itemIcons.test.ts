import { describe, expect, it } from 'vitest';
import { ITEM_IDS } from '../../src/data/items';
import { ICON_VIEW, blockMaterials, fitDistance, iconView } from '../../src/game/itemIcons';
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

  it('lists every solid material for block pictures', () => {
    const mats = blockMaterials();
    expect(mats).toContain(BRICK);
    expect(mats).toContain(REGOLITH);
    expect(mats).not.toContain(AIR);
    expect(mats).not.toContain(WATER);
  });
});
