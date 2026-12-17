import { describe, expect, it } from 'vitest';
import {
  equipScreen, holdScreen, WAYS, way, lifeScreen, MAX_SCREEN_LINES, planetScreen, powerScreen, baseScreen, storesScreen, type BaseScreenState, type ScreenState,
} from '../../src/game/screens';
import { WAIT_HOLD_FULL, WAIT_NO_BELT } from '../../src/game/orders';

const sample = (): ScreenState => ({
  hold: { stacks: [
    { name: 'Granite block', count: 3, kg: 2700 },
    { name: 'Copper ore', count: 5, kg: 400 },
    { name: 'Iron ore', count: 2, kg: 9000 },
  ], limitKg: 40000 },
  mule: { near: true, kg: 2700, limitKg: 10000, dist: 6, bearing: 0 },
  shipAir: { share: 0.5, refills: 10, warnShare: 0.2 },
  suitTank: 0.63,
  crew: { aboard: 1, left: 2 },
  power: { reserveKWh: 30, maxKWh: 60, solarKW: 1.5 },
  packs: [{ charge: 0.4, where: 'charging' }, { charge: 1, where: 'carried' }],
  laserCharge: 0.8,
  worn: ['suit1', 'helmet1', 'breath1', 'jet1', 'backpack1', 'boots1', 'laser1', null, 'charge', 'pack', null, null],
  spares: { packs: 1, charges: 3 },
  suit: { loadKg: 41, limitKg: 667 },
  planet: { name: 'Kepler', type: 'Rocky', gravity: 9.8 },
  pad: { index: 2, difficulty: 'Medium' },
  lander: { dist: 15340, bearing: Math.PI },
  bodies: [{ dist: 120, bearing: Math.PI / 2 }],
  surfaceSeconds: 754,
});

const texts = (l: { text: string }[]) => l.map((x) => x.text);

describe('screens', () => {
  it('hold: title, total with bar, stacks largest first', () => {
    const l = holdScreen(sample());
    expect(l[0].text).toBe('HOLD');
    expect(l[1].text).toBe('12.1 t / 40 t · 30%');
    expect(l[1].bar).toBeCloseTo(12100 / 40000);
    expect(texts(l).slice(2, 5)).toEqual(['Iron ore × 2 · 9 t', 'Granite block × 3 · 2.7 t', 'Copper ore × 5 · 400 kg']);
    expect(l.length).toBeLessThanOrEqual(MAX_SCREEN_LINES + 1);
  });

  it('hold: mule near and far', () => {
    expect(texts(holdScreen(sample()))).toContain('Mule 2.7 t / 10 t · 6 m');
    const s = sample();
    s.mule!.near = false;
    s.mule!.dist = 1200;
    expect(texts(holdScreen(s)).join('\n')).toContain('Mule far · 1.2 km');
  });

  it('hold: empty, and "and N more" past the limit', () => {
    const s = sample();
    s.hold.stacks = [];
    expect(texts(holdScreen(s))).toContain('Empty');
    s.hold.stacks = Array.from({ length: 14 }, (_, i) => ({ name: `Ore ${i}`, count: 1, kg: 100 + i }));
    const l = holdScreen(s);
    expect(l.length).toBeLessThanOrEqual(MAX_SCREEN_LINES + 1);
    expect(l.some((x) => /^and \d+ more$/.test(x.text))).toBe(true);
    expect(l.some((x) => x.text.startsWith('Ore 13'))).toBe(true);
  });

  it('life: oxygen, tank, crew', () => {
    const l = lifeScreen(sample());
    expect(l[0].text).toBe('LIFE SUPPORT');
    expect(texts(l)).toContain('Ship O₂ 50% · 10 refills');
    expect(l.find((x) => x.text.startsWith('Ship O₂'))?.bar).toBe(0.5);
    expect(texts(l)).toContain('Suit tank 63%');
    expect(texts(l)).toContain('Crew aboard 1 · left 2');
  });

  it('life: empty reserve warns', () => {
    const s = sample();
    s.shipAir = { share: 0, refills: 0, warnShare: 0.2 };
    const w = lifeScreen(s).find((x) => x.warn);
    expect(w?.text).toBe("Ship's oxygen empty: suit only");
  });

  it('life: low reserve warns early, healthy does not, refills pluralise', () => {
    const s = sample();
    s.shipAir = { share: 0.2, refills: 1.9, warnShare: 0.2 };
    const l = lifeScreen(s);
    expect(l.find((x) => x.warn)?.text).toBe("Ship's oxygen low");
    expect(texts(l)).toContain('Ship O₂ 20% · 1 refill');
    expect(lifeScreen(sample()).some((x) => x.warn)).toBe(false);
  });

  it('non-finite inputs become 0 or a dash', () => {
    const s = sample();
    s.suitTank = NaN;
    s.shipAir = { share: Infinity, refills: NaN, warnShare: 0.2 };
    s.power = { reserveKWh: NaN, maxKWh: Infinity, solarKW: NaN };
    s.laserCharge = NaN;
    s.mule = { near: true, kg: NaN, limitKg: Infinity, dist: NaN, bearing: NaN };
    s.lander = { dist: Infinity, bearing: NaN };
    for (const f of [holdScreen, lifeScreen, powerScreen, equipScreen, planetScreen]) {
      for (const x of f(s)) {
        expect(x.text).not.toMatch(/NaN|Infinity/);
        if (x.bar !== undefined) expect(Number.isFinite(x.bar)).toBe(true);
      }
    }
    expect(texts(holdScreen(s))).toContain('Mule \u2014 / \u2014 · \u2014');
    expect(texts(planetScreen(s))).toContain('Lander \u2014 \u2014');
    expect(texts(lifeScreen(s))).toContain('Suit tank 0%');
  });

  it('no mule', () => {
    const s = sample();
    s.mule = null;
    expect(texts(holdScreen(s))).toContain('No mule');
    expect(texts(planetScreen(s))).toContain('No mule');
  });

  it('no packs, and exact "and N more" on packs, hold and bodies', () => {
    const s = sample();
    s.packs = [];
    expect(texts(powerScreen(s))).toContain('No packs');
    s.packs = Array.from({ length: 7 }, () => ({ charge: 1, where: 'lander' }));
    expect(texts(powerScreen(s))).toContain('and 3 more');
    s.hold.stacks = Array.from({ length: 10 }, (_, i) => ({ name: `Ore ${i}`, count: 1, kg: 100 + i }));
    expect(texts(holdScreen(s))).toContain('and 4 more');
    s.bodies = Array.from({ length: 6 }, () => ({ dist: 10, bearing: 0 }));
    const t = texts(planetScreen(s));
    expect(t.filter((x) => x.startsWith('Body ')).length).toBe(1);
    expect(t).toContain('and 5 more');
  });

  it('planet shows the suit limit', () => {
    expect(texts(planetScreen(sample()))).toContain('Suit limit 667 kg');
  });

  it('worst cases stay within the line limit', () => {
    const s = sample();
    s.packs = Array.from({ length: 9 }, () => ({ charge: 0, where: 'lander' }));
    s.power.reserveKWh = 0;
    s.shipAir.share = 0;
    s.bodies = Array.from({ length: 20 }, () => ({ dist: 5, bearing: 1 }));
    s.worn = Array.from({ length: 12 }, () => 'laser1');
    s.hold.stacks = Array.from({ length: 30 }, (_, i) => ({ name: `Ore ${i}`, count: 2, kg: i + 1 }));
    for (const f of [holdScreen, lifeScreen, powerScreen, equipScreen, planetScreen]) {
      expect(f(s).length).toBeLessThanOrEqual(MAX_SCREEN_LINES + 1);
    }
  });

  it.each(WAYS.map((w, i) => [i, w] as const))('bearing %i eighth turns reads %s', (i, name) => {
    expect(way((i * Math.PI) / 4)).toBe(name);
    expect(way((i * Math.PI) / 4 - 2 * Math.PI)).toBe(name);
  });

  it('power: reserve, solar, packs, laser; empty warns', () => {
    const l = powerScreen(sample());
    expect(l[0].text).toBe('POWER');
    expect(texts(l)).toContain('Reserve 30 / 60 kWh');
    expect(texts(l)).toContain('Solar 1.5 kW');
    expect(texts(l)).toContain('Pack 1 · 40% · charging');
    expect(texts(l)).toContain('Laser 80%');
    expect(l.some((x) => x.warn)).toBe(false);
    const s = sample();
    s.power.reserveKWh = 0;
    expect(powerScreen(s).some((x) => x.warn && /empty/i.test(x.text))).toBe(true);
  });

  it('equip: the worn slots as pictures, spares, suit load', () => {
    const l = equipScreen(sample());
    expect(l[0].text).toBe('EQUIPMENT');
    expect(l[1].pics).toEqual(['suit1', 'helmet1', 'breath1', 'jet1', 'backpack1', 'boots1']);
    expect(l[2].pics).toEqual(['laser1', null, 'charge', 'pack', null, null]);
    const t = texts(l);
    expect(t).toContain('Spares: 1 pack, 3 charges');
    expect(t).toContain('Load 41 / 667 kg');
  });

  it('planet: name, gravity, pad, bearings, time', () => {
    const t = texts(planetScreen(sample()));
    expect(t[0]).toBe('PLANET');
    expect(t).toContain('Kepler · Rocky');
    expect(t).toContain('Gravity 9.8 m/s²');
    expect(t).toContain('Pad 2 · Medium');
    expect(t).toContain('Lander 15.3 km behind');
    expect(t).toContain('Mule 6 m ahead');
    expect(t).toContain('Body 1 120 m right');
    expect(t).toContain('On surface 12:34');
  });
});

describe('base screens', () => {
  const bs = (): BaseScreenState => ({
    solarKW: 1.6, usedKW: 1.6, sun: 0.394, waterKg: 12.3, waterMaxKg: 2000, oxygenKg: 0.43, oxygenMaxKg: 200,
    machines: [{ name: 'Solar array 1', text: '0.8 kW' }, { name: 'Oxygen generator 1', text: 'Splitting water · 1.6 kW' }],
  });

  it("shows the base's power, stores and machines", () => {
    const l = baseScreen(bs());
    expect(texts(l)).toEqual([
      'BASE', 'Power 1.6 kW in · 1.6 kW used', 'Sun 39%', 'Water 12 kg / 2 t', 'Oxygen 0.4 kg / 200 kg',
      'Solar array 1: 0.8 kW', 'Oxygen generator 1: Splitting water · 1.6 kW',
    ]);
    expect(l[3].bar).toBeCloseTo(12.3 / 2000, 9);
    expect(l[4].warn).toBe(false);
  });

  it('warns with no oxygen, says when there are no machines, and fits many', () => {
    expect(baseScreen({ ...bs(), oxygenKg: 0 })[4].warn).toBe(true);
    expect(texts(baseScreen({ ...bs(), machines: [] }))).toContain('No machines');
    const many = baseScreen({ ...bs(), machines: Array.from({ length: 8 }, (_, i) => ({ name: `Solar array ${i + 1}`, text: '0.8 kW' })) });
    expect(many).toHaveLength(MAX_SCREEN_LINES + 1);
    expect(many[many.length - 1].text).toBe('and 4 more');
  });

  it('keeps the power warnings when the list overflows', () => {
    const l = baseScreen({
      ...bs(),
      machines: Array.from({ length: 6 }, (_, i) => ({ name: `Solar array ${i + 1}`, text: '0.8 kW' })),
      networks: [{ id: 1, inKW: 0, usedKW: 0, batteryKWh: 0, batteryMaxKWh: 0, off: 3 }],
      unjoined: { lamps: 2, machines: 1 },
    });
    expect(l).toHaveLength(MAX_SCREEN_LINES + 1);
    const t = texts(l);
    expect(t.slice(5)).toEqual([
      'Solar array 1: 0.8 kW', 'Solar array 2: 0.8 kW', '3 lamps off: not enough power', 'Not joined: 2 lamps, 1 machine', 'and 5 more',
    ]);
    expect(l[7].warn).toBe(true);
    expect(l[8].warn).toBe(true);
  });

  it("adds the base's water and oxygen to life support once there is a base", () => {
    expect(texts(lifeScreen(sample())).some((t) => t.startsWith('Base'))).toBe(false);
    const l = lifeScreen({ ...sample(), base: { waterKg: 12.3, waterMaxKg: 2000, oxygenKg: 0.43, oxygenMaxKg: 200 } });
    expect(texts(l)).toContain('Base water 12 kg / 2 t');
    expect(texts(l)).toContain('Base O₂ 0.4 kg / 200 kg');
  });
});

describe('the base stores screen', () => {
  const line = (name: string, n: number, aboard: number, waiting: string | null = null) => ({ name, n, aboard, waiting });

  it('shows the units, what they hold in all, and each open order, and what a waiting one waits for', () => {
    const l = storesScreen({
      ...sample(),
      stores: { units: 3, kg: 10900, lines: [line('Brick block', 3, 1), line('Glass block', 2, 0, WAIT_HOLD_FULL), line('Basalt block', 1, 0, WAIT_NO_BELT)] },
    });
    expect(texts(l)).toEqual([
      'BASE STORES', '3 units · 10.9 t', 'Brick block ×3 · 1 aboard', 'Glass block ×2 · waiting: hold full', 'Basalt block ×1 · waiting: no belt to the port',
    ]);
    expect(l[2].warn).toBeFalsy();
    expect([l[3].warn, l[4].warn]).toEqual([true, true]);
  });

  it('says one unit, no orders, and no units before there are any', () => {
    expect(texts(storesScreen({ ...sample(), stores: { units: 1, kg: 1600, lines: [] } }))).toEqual(['BASE STORES', '1 unit · 1.6 t', 'No orders']);
    expect(texts(storesScreen(sample()))).toEqual(['BASE STORES', '0 units · 0 kg', 'No orders']);
  });

  it('fits many orders in the screen', () => {
    const lines = Array.from({ length: 12 }, (_, i) => line(`Block ${i + 1}`, 2, 1));
    const l = storesScreen({ ...sample(), stores: { units: 2, kg: 5000, lines } });
    expect(l).toHaveLength(MAX_SCREEN_LINES + 1);
    expect(l[l.length - 1].text).toBe('and 5 more');
    expect(l[2].text).toBe('Block 1 ×2 · 1 aboard');
  });
});
