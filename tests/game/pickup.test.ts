import { describe, expect, it } from 'vitest';
import { resource } from '../../src/data/resources';
import { Cargo } from '../../src/game/cargo';
import { itemKg } from '../../src/game/mass';
import { dropMessage, dropPrompt, fTarget, formatMass, itemName, placeFrom, placeMaterials, routeDrop, type DropCheck } from '../../src/game/pickup';
import { GRANITE, REGOLITH } from '../../src/geology/materials';

const check = (o: Partial<DropCheck>): DropCheck => ({ kg: 400, beltFree: false, muleNear: false, muleFreeKg: 10000, muleLimitKg: 10000, ...o });
const granite = { kind: 'block', material: GRANITE } as const;
const regolith = { kind: 'block', material: REGOLITH } as const;

describe('where F sends an aimed block or lump (F to belt)', () => {
  it('puts it on a belt with a free metre near, before the mule', () => {
    expect(routeDrop(check({ beltFree: true }))).toBe('belt');
    expect(routeDrop(check({ beltFree: true, muleNear: true }))).toBe('belt');
    expect(routeDrop(check({ kg: 12000, beltFree: true, muleNear: true }))).toBe('belt');
  });

  it('puts it in a near mule with room when no belt is near or its run is full', () => {
    expect(routeDrop(check({ muleNear: true }))).toBe('mule');
    expect(routeDrop(check({ kg: 2700, muleNear: true }))).toBe('mule');
  });

  it('says the mule is full, or the lump too heavy even for it, when only the mule is near', () => {
    expect(routeDrop(check({ kg: 2700, muleNear: true, muleFreeKg: 800 }))).toBe('mule-full');
    expect(routeDrop(check({ kg: 12000, muleNear: true }))).toBe('mule-too-heavy');
    expect(dropMessage('mule-too-heavy', 'Ore', 0, 10000, 12000)?.text).toBe('Too heavy even for the mule (12 t)');
  });

  it('leaves it lying when neither a belt nor the mule is near, whatever its weight', () => {
    expect(routeDrop(check({}))).toBe('stays');
    expect(routeDrop(check({ kg: 40 }))).toBe('stays');
    expect(routeDrop(check({ kg: 12000 }))).toBe('stays');
  });

  it('never sends a block or lump into the backpack: there is no such way', () => {
    const ways = new Set<string>();
    for (const beltFree of [false, true]) for (const muleNear of [false, true]) for (const kg of [10, 400, 2700, 12000]) for (const muleFreeKg of [0, 10000]) {
      ways.add(routeDrop(check({ beltFree, muleNear, kg, muleFreeKg })));
    }
    expect([...ways].sort()).toEqual(['belt', 'mule', 'mule-full', 'mule-too-heavy', 'stays']);
  });
});

describe('pickup wording', () => {
  it('formats masses in kg below a tonne and tonnes above', () => {
    expect(formatMass(400)).toBe('400 kg');
    expect(formatMass(920)).toBe('920 kg');
    expect(formatMass(2700)).toBe('2.7 t');
    expect(formatMass(10000)).toBe('10 t');
    expect(formatMass(999.7)).toBe('1 t');
  });

  it('names blocks, ore and gear', () => {
    expect(itemName(granite, [])).toBe('Granite block');
    expect(itemName({ kind: 'ore', slot: 2 }, ['iron', 'gold'])).toBe(`${resource('gold').name} ore`);
    expect(itemName({ kind: 'ore', slot: 9 }, ['iron'])).toBe('Ore');
    expect(itemName({ kind: 'item', id: 'pack', pack: 1 }, [])).toBe('Battery pack');
    expect(`${itemName(granite, [])} · ${formatMass(itemKg(granite))}`).toBe('Granite block · 2.7 t');
  });

  it('gives the messages of the spec', () => {
    expect(dropMessage('belt', 'Granite block', 0, 10000)).toEqual({ text: 'Granite block onto the belt', warn: false });
    expect(dropMessage('mule', 'Granite block', 0, 10000)).toEqual({ text: 'Granite block into the mule', warn: false });
    expect(dropMessage('mule-full', 'Granite block', 9200, 10000)?.text).toBe('Mule full (9.2 of 10 t)');
    expect(dropMessage('stays', 'Granite block', 0, 10000)).toEqual({ text: 'No belt or mule near: the granite block stays', warn: true });
    expect(dropMessage('stays', 'Iron ore', 0, 10000)?.text).toBe('No belt or mule near: the iron ore stays');
  });

  it('prompts what F would do with the aimed block', () => {
    expect(dropPrompt('belt')).toBe('F: onto the belt');
    expect(dropPrompt('mule')).toBe('F: into the mule');
    for (const r of ['mule-full', 'mule-too-heavy', 'stays'] as const) expect(dropPrompt(r)).toBe('');
  });
});

describe('placing from the backpack and the mule', () => {
  it('takes from the backpack first, then the near mule, and not from a far one', () => {
    const pack = new Cargo(Infinity), mule = new Cargo(10000);
    pack.add(granite, 2700);
    mule.add(granite, 2700);
    mule.add(regolith, 1500);
    let near = true;
    const src = placeFrom(pack, () => (near ? mule : null));
    expect(src.count(GRANITE)).toBe(2);
    expect(src.take(GRANITE)).toBe(true);
    expect(pack.count(GRANITE)).toBe(0);
    expect(mule.count(GRANITE)).toBe(1);
    expect(src.take(GRANITE)).toBe(true);
    expect(mule.count(GRANITE)).toBe(0);
    near = false;
    expect(src.count(REGOLITH)).toBe(0);
    expect(src.take(REGOLITH)).toBe(false);
    expect(mule.count(REGOLITH)).toBe(1);
  });

  it('lists the backpack materials, then the near mule\'s', () => {
    const pack = new Cargo(Infinity), mule = new Cargo(10000);
    pack.add(granite, 2700);
    mule.add(regolith, 1500);
    mule.add(granite, 2700);
    expect(placeMaterials(pack, mule)).toEqual([GRANITE, REGOLITH]);
    expect(placeMaterials(pack, null)).toEqual([GRANITE]);
  });
});

describe('what F goes for', () => {
  it('takes an aimed item or drop, else looks for a body, but takes nothing from a claw (a drop gripped as F is pressed)', () => {
    const item = { id: 1 }, drop = { held: false }, held = { held: true };
    expect(fTarget({ item, drop: null })).toBe('item');
    expect(fTarget({ item: null, drop })).toBe('drop');
    expect(fTarget({ item: null, drop: {} })).toBe('drop');
    expect(fTarget({ item: null, drop: held })).toBe('none');
    expect(fTarget(null)).toBe('body');
  });
});
