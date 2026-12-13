import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Equipment } from '../../src/game/equipment';
import { handTool, handsView, itemTitle, moveKit, stepOutRefusal, swapRefusal, toolTier } from '../../src/game/kitPlay';
import { BASE_KIT, type Kit } from '../../src/game/player';

const ids = () => {
  let n = 0;
  return () => ++n;
};

describe('kit in play', () => {
  it('names the scene tool for the right hand', () => {
    expect(handTool(null)).toBe('fly');
    expect(handTool({ id: 'laser2', pack: null })).toBe('laser');
    expect(handTool({ id: 'charge', count: 3 })).toBe('charge');
    expect(handTool({ id: 'pack', pack: 1 })).toBe('fly');
  });

  it('takes the tool tier from the laser in hand unless the debug panel overrides it', () => {
    const k = Equipment.dressed();
    expect(toolTier(k, null)).toBe(1);
    k.slots.right = { id: 'laser3', pack: null };
    expect(toolTier(k, null)).toBe(3);
    expect(toolTier(k, 5)).toBe(5);
  });

  it('gives the walker the boots and the jetpack', () => {
    const k = Equipment.dressed();
    const out: Kit = { ...BASE_KIT };
    expect(moveKit(k, out)).toEqual(BASE_KIT);
    k.slots.boots = { id: 'boots3' };
    k.slots.jet = null;
    expect(moveKit(k, out)).toEqual({ stepUp: 0.85, speed: 1.2, jetSeconds: 0, jetLift: 0 });
  });

  it('shows the hands and the belt with charge counts and pack charge', () => {
    const k = Equipment.start(ids());
    const v = handsView(k, (id) => (id === 1 ? 0.25 : 1));
    expect(v.right).toEqual({ id: 'laser1', charge: 0.25 });
    expect(v.left).toBeNull();
    expect(v.belt).toEqual([{ id: 'charge', count: T.equip.start.charges }, { id: 'pack', charge: 1 }, null, null]);
  });

  it('says why R does nothing', () => {
    const k = Equipment.start(ids());
    expect(swapRefusal(k, () => 1)).toBe('No pack holds more charge');
    k.slots.belt2 = null;
    expect(swapRefusal(k, () => 1)).toBe('No battery packs on you');
    k.slots.right = null;
    expect(swapRefusal(k, () => 1)).toBe('No laser in hand');
  });

  it('lets you step out only in a suit, a helmet and a breathing pack', () => {
    const k = Equipment.dressed();
    expect(stepOutRefusal(k)).toBeNull();
    k.slots.breath = null;
    expect(stepOutRefusal(k)).toBe('Put on a suit, a helmet and a breathing pack to step out');
  });
  it('names a slot in its tooltip', () => {
    expect(itemTitle({ id: 'laser2', charge: 0.634 })).toBe('Laser 2 · pack 63%');
    expect(itemTitle({ id: 'laser2' })).toBe('Laser 2 · no pack');
    expect(itemTitle({ id: 'charge', count: 4 })).toBe('Charge × 4');
    expect(itemTitle({ id: 'pack', charge: 1 })).toBe('Battery pack · 100%');
    expect(itemTitle({ id: 'boots2' })).toBe('Strider boots');
  });
});
