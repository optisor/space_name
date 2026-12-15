import { describe, expect, it } from 'vitest';
import { resource } from '../../src/data/resources';
import { Cargo } from '../../src/game/cargo';
import { itemKg } from '../../src/game/mass';
import { fTarget, formatMass, itemName, pickupMessage, placeFrom, placeMaterials, routePickup, type PickupCheck } from '../../src/game/pickup';
import { GRANITE, REGOLITH } from '../../src/geology/materials';

const check = (o: Partial<PickupCheck>): PickupCheck => ({ kg: 400, suitFreeKg: 600, suitLimitKg: 667, muleNear: false, muleFreeKg: 10000, muleLimitKg: 10000, hasPack: true, packFreeKg: Infinity, ...o });
const granite = { kind: 'block', material: GRANITE } as const;
const regolith = { kind: 'block', material: REGOLITH } as const;

describe('pickup routing', () => {
  it('goes into the backpack when the suit bears it', () => {
    expect(routePickup(check({}))).toBe('pack');
    expect(routePickup(check({ kg: 600, muleNear: true }))).toBe('pack');
  });

  it('goes into a near mule with room when the suit cannot bear it', () => {
    expect(routePickup(check({ kg: 2700, muleNear: true }))).toBe('mule');
    expect(routePickup(check({ kg: 400, suitFreeKg: 100, muleNear: true }))).toBe('mule');
  });

  it('says the mule is full when it is near without room', () => {
    expect(routePickup(check({ kg: 2700, muleNear: true, muleFreeKg: 800 }))).toBe('mule-full');
  });

  it('says too heavy even for the mule when the drop outweighs its whole limit, near or not', () => {
    expect(routePickup(check({ kg: 12000, muleNear: true, muleFreeKg: 10000 }))).toBe('mule-too-heavy');
    expect(routePickup(check({ kg: 12000 }))).toBe('mule-too-heavy');
    expect(pickupMessage('mule-too-heavy', 'Ore', 0, 10000, 12000)?.text).toBe('Too heavy even for the mule (12 t)');
  });

  it('says too heavy when the drop outweighs the suit and the mule is too far', () => {
    expect(routePickup(check({ kg: 2700 }))).toBe('too-heavy');
  });

  it('says the suit is at its limit when a drop it could bear does not fit what is carried', () => {
    expect(routePickup(check({ kg: 400, suitFreeKg: 50 }))).toBe('suit-full');
    expect(routePickup(check({ kg: 400, suitFreeKg: -20 }))).toBe('suit-full');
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
    expect(pickupMessage('pack', 'Granite block', 0, 10000)).toBeNull();
    expect(pickupMessage('mule-full', 'Granite block', 9200, 10000)?.text).toBe('Mule full (9.2 of 10 t)');
    expect(pickupMessage('too-heavy', 'Granite block', 0, 10000)?.text).toBe('Too heavy to carry: bring the mule closer');
    expect(pickupMessage('suit-full', 'Granite block', 0, 10000)?.text).toBe('Suit at its limit');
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

describe('backpack limit', () => {
  it('keeps the backpack to its own limit, and needs a backpack', () => {
    expect(routePickup(check({ kg: 40, packFreeKg: 30 }))).toBe('backpack-full');
    expect(routePickup(check({ kg: 40, packFreeKg: 30, muleNear: true }))).toBe('mule');
    expect(routePickup(check({ kg: 40, hasPack: false }))).toBe('no-backpack');
    expect(pickupMessage('backpack-full', 'Granite block', 0, 10000, 40, { kg: 58, limitKg: 60 })?.text).toBe('Backpack full (58 of 60 kg)');
    expect(pickupMessage('no-backpack', 'Granite block', 0, 10000, 40)?.text).toBe('No backpack: nothing can be picked up into it');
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
