import { describe, expect, it, vi } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Cargo } from '../../src/game/cargo';
import { Base } from '../../src/game/base';
import { iceCount } from '../../src/game/baseCost';
import { clockText, pieceName, pieceStatus, type StatusWorld } from '../../src/game/pieceStatus';
import { BASALT, ICE } from '../../src/geology/materials';
import { WATER_ORE } from '../../src/data/modules';
import type { ArmDoing } from '../../src/game/arms';
import type { ItemKind } from '../../src/game/mass';

const mod = (b: Base, kind: 'battery' | 'solar' | 'extractor' | 'generator' | 'storage' | 'venttap', x = 0) =>
  b.add({ kind, x, y: 0, z: 0, yaw: 0, legs: [0, 0, 0, 0], fromKit: true } as never);
const world = (o: Partial<StatusWorld> = {}): StatusWorld => ({
  sun: 0.8, holdIce: 3, nameOf: (i: ItemKind) => (i.kind === 'block' ? (i.material === BASALT ? 'Basalt' : 'Iron ore') : 'Thing'),
  armDoing: () => 'idle', lift: () => ({ y: -7, target: null, stops: [-15, -7, 0] }), ...o,
});
const setPower = (b: Base, p: Partial<Base['power']>) => { b.power = { ...b.power, ...p }; };

describe('iceCount', () => {
  it('counts ice-bearing blocks and water ore by stack counts', () => {
    const ice = ICE;
    const c = new Cargo(Infinity);
    c.add({ kind: 'block', material: ice }, 1000); c.add({ kind: 'block', material: ice }, 1000);
    c.add({ kind: 'block', material: BASALT }, 1000);
    for (let i = 0; i < 3; i++) c.add({ kind: 'ore', slot: 2 }, 10);
    expect(iceCount(c, ['x', WATER_ORE])).toBe(5);
  });
});

describe('clockText', () => {
  it('formats m:ss and h:mm:ss', () => {
    expect(clockText(270)).toBe('4:30');
    expect(clockText(825)).toBe('13:45');
    expect(clockText(3725)).toBe('1:02:05');
  });
});

describe('pieceStatus', () => {
  it('battery', () => {
    const b = new Base(), id = mod(b, 'battery').id;
    b.charge.set(id, 9);
    setPower(b, { battery: new Map([[id, 2.5]]), netOf: new Map([[id, 1]]) });
    expect(pieceStatus(b, id, world())!.world).toEqual([
      { text: 'BATTERY 1' }, { text: 'Charge 45% \u00b7 9.0 kWh', bar: 0.45 }, { text: 'Giving 2.5 kW \u00b7 empty in 4:30' }, { text: 'Network 1' }]);
    expect(pieceStatus(b, id, world())!.full.map((l) => l.text)).toEqual(['Charge 45% \u00b7 9.0 kWh', 'Giving 2.5 kW', 'Empty in 4:30', 'Network 1']);
    setPower(b, { battery: new Map([[id, -1]]) });
    expect(pieceStatus(b, id, world())!.world[2].text).toBe('Charging 1.0 kW \u00b7 full in 13:45');
    setPower(b, { battery: new Map([[id, 0]]) });
    expect(pieceStatus(b, id, world())!.world[2].text).toBe('Idle');
    b.setSetting(id, 'mode', 'charge'); b.setSetting(id, 'priority', 'high');
    expect(pieceStatus(b, id, world())!.world[0].text).toBe('BATTERY 1 \u00b7 Only charge \u00b7 High');
    expect(pieceName(b, mod(b, 'battery').id)).toBe('Battery 2');
  });

  it("solar row: the first panel's screen adds up the array; the others have none", () => {
    const b = new Base();
    const ids = [0, 4, 8].map((x) => mod(b, 'solar', x).id);
    setPower(b, { solar: new Map(ids.map((id) => [id, 1.2])), netOf: new Map(ids.map((id) => [id, 1])), networks: [{ id: 1, users: 3 } as never] });
    expect(pieceStatus(b, ids[0], world())!.world).toEqual([
      { text: 'SOLAR ARRAY 1 · 3 PANELS' }, { text: 'Sun 80%', bar: 0.8 }, { text: 'Giving 3.6 of 6.0 kW' }, { text: 'Network 1 · 3 users' }]);
    expect(pieceStatus(b, ids[0], world())!.full.map((l) => l.text)).toEqual(['3 panels', 'Sun 80%', 'Giving 3.6 kW', 'Most 6.0 kW', 'Network 1', '3 users']);
    expect(pieceStatus(b, ids[1], world())).toBeNull();
    expect(pieceStatus(b, ids[2], world())).toBeNull();
  });

  it("solar row: every panel's switch reads its row head's record, even from an old save", () => {
    const b = new Base();
    const ids = [0, 4].map((x) => mod(b, 'solar', x).id);
    expect(b.setting(ids[1], 'solar').on).toBe(true);
    (b as unknown as { settingsMap: Map<number, unknown> }).settingsMap.set(ids[1], { kind: 'solar', on: false });
    expect(b.setting(ids[1], 'solar').on).toBe(true);
    expect(b.settingsOf(ids[1])).toBe(b.settingsOf(ids[0]));
    (b as unknown as { settingsMap: Map<number, unknown> }).settingsMap.set(ids[0], { kind: 'solar', on: false });
    expect(b.setting(ids[1], 'solar').on).toBe(false);
  });

  it('solar', () => {
    const b = new Base(), id = mod(b, 'solar').id;
    setPower(b, { solar: new Map([[id, 1.2]]), netOf: new Map([[id, 1]]), networks: [{ id: 1, users: 3 } as never] });
    expect(pieceStatus(b, id, world())!.world).toEqual([
      { text: 'SOLAR ARRAY 1' }, { text: 'Sun 80%', bar: 0.8 }, { text: 'Giving 1.2 of 2.0 kW' }, { text: 'Network 1 \u00b7 3 users' }]);
    expect(pieceStatus(b, id, world())!.full.map((l) => l.text)).toEqual(['Sun 80%', 'Giving 1.2 kW', 'Most 2.0 kW', 'Network 1', '3 users']);
    b.setSetting(id, 'on', false);
    expect(pieceStatus(b, id, world())!.world[2]).toEqual({ text: 'Switched off', warn: true });
  });

  it('extractor in each state', () => {
    const b = new Base(), id = mod(b, 'extractor').id;
    b.water = 1000;
    const st = (s: string, kw = 0) => {
      vi.spyOn(b, 'machineState').mockReturnValue(s as never);
      setPower(b, { granted: new Map([[id, kw]]) });
      return pieceStatus(b, id, world())!;
    };
    const r = st('running', 1.5);
    expect(r.world.length).toBeLessThanOrEqual(4);
    expect(r.world[1].text).toBe('Melting ice \u00b7 1.5 kW');
    expect(r.world[2]).toEqual({ text: 'Water 1 / 2 t', bar: 0.5 });
    expect(r.world[3].text).toBe('Ice in the hold: 3');
    expect(r.full.map((l) => l.text).slice(0, 2)).toEqual(['Melting ice', 'Using 1.5 kW']);
    expect(st('noPower').world[1]).toEqual({ text: 'No power', warn: true });
    expect(st('noIce').world[1].text).toBe('No ice in the hold');
    expect(st('waterFull').world[1].text).toBe('Water store full');
    b.setSetting(id, 'stopAt', 0.9);
    expect(st('waterFull').world[1].text).toBe('Water store at 90%');
    expect(st('off').world[1].text).toBe('Switched off');
    expect(pieceStatus(b, id, world())!.world[0].text).toBe('WATER EXTRACTOR 1 \u00b7 Stop at 90%');
    b.setSetting(id, 'on', false);
    expect(pieceStatus(b, id, world())!.world[0].text).toBe('WATER EXTRACTOR 1 \u00b7 Off \u00b7 Stop at 90%');
    vi.restoreAllMocks();
  });

  it('vent tap over a broken vent: no gas, a warning (procedural decor design, 6)', () => {
    const b = new Base(), id = mod(b, 'venttap').id;
    vi.spyOn(b, 'machineState').mockReturnValue('noGas');
    expect(pieceStatus(b, id, world())!.world[1]).toEqual({ text: 'No gas: the vent is broken', warn: true });
    vi.restoreAllMocks();
  });

  it('vent tap: Tapping, no ice line', () => {
    const b = new Base(), id = mod(b, 'venttap').id;
    vi.spyOn(b, 'machineState').mockReturnValue('running');
    setPower(b, { granted: new Map([[id, 1]]) });
    const r = pieceStatus(b, id, world())!;
    expect(r.world[1].text).toBe('Tapping \u00b7 8 kg/h');
    expect(r.world.some((l) => l.text.startsWith('Ice'))).toBe(false);
    vi.spyOn(b, 'machineState').mockReturnValue('waterFull');
    expect(pieceStatus(b, id, world())!.world[1].text).toBe('Water store full');
    // Switched off, it says so even where the power step found no power for it.
    vi.spyOn(b, 'machineState').mockReturnValue('noPower');
    b.setSetting(id, 'on', false);
    expect(pieceStatus(b, id, world())!.world[1].text).toBe('Switched off');
    vi.restoreAllMocks();
  });

  it('generator', () => {
    const b = new Base(), id = mod(b, 'generator').id;
    b.oxygen = 100;
    vi.spyOn(b, 'machineState').mockReturnValue('running');
    setPower(b, { granted: new Map([[id, 2]]) });
    const s = pieceStatus(b, id, world())!;
    expect(s.world[1].text).toBe('Splitting water \u00b7 2.0 kW');
    expect(s.world[3].text).toBe('Water used 0.3 kg/min');
    expect(s.full[0].text).toBe('Splitting water');
    vi.restoreAllMocks();
  });

  it('storage', () => {
    const b = new Base(), id = mod(b, 'storage').id;
    const c = b.stores.get(id)!.put;
    c.add({ kind: 'block', material: BASALT }, 1000); c.add({ kind: 'block', material: BASALT }, 1000); c.add({ kind: 'block', material: BASALT }, 1000);
    c.add({ kind: 'block', material: 7 }, 500); c.add({ kind: 'block', material: 7 }, 500);
    c.add({ kind: 'ore', slot: 1 }, 50); c.add({ kind: 'ore', slot: 2 }, 5);
    const s = pieceStatus(b, id, world({ armDoing: () => 'feeding' }))!;
    expect(s.world[2].text).toBe('Basalt ×3, Iron ore ×2 +2 more');
    expect(s.world[3].text).toBe('Arm feeding the builder');
    expect(s.world[1].bar).toBeCloseTo(4050 / T.base.storage.kg);
    const kinds: ArmDoing[] = ['idle', 'resting', 'collecting', 'feeding', 'sending'];
    expect(kinds.map((k) => pieceStatus(b, id, world({ armDoing: () => k }))!.world[3].text)).toEqual([
      'Arm idle', 'Switched off', 'Arm collecting', 'Arm feeding the builder', 'Arm sending to the port']);
    const e = pieceStatus(b, mod(b, 'storage').id, world())!;
    expect(e.world[2].text).toBe('Empty');
    expect(e.world[0].text).toBe('STORAGE UNIT 2');
  });

  it('lift', () => {
    const b = new Base();
    const l = b.addLift({ x: 0, z: 0, y0: -15, y1: 0, fromKit: true });
    const big = b.addLift({ x: 4, z: 0, y0: -15, y1: 0, fromKit: true, size: 2 });
    expect(pieceStatus(b, l.id, world())!.world[1].text).toBe('At −7 m');
    expect(pieceStatus(b, l.id, world({ lift: () => ({ y: -7, target: 0, stops: [-15, -7, 0] }) }))!.world[1].text).toBe('Going to Surface');
    expect(pieceStatus(b, l.id, world())!.world[2]).toEqual({ text: 'Not wired', warn: true });
    expect(pieceStatus(b, l.id, world())!.world[3].text).toBe('3 stops');
    const pole = b.addPole({ x: 2, y: 0, z: 2, bracket: false, fromKit: true });
    b.addWire(l.id, pole.id);
    vi.spyOn(b, 'liftNoPower').mockReturnValue('Not enough power');
    const s = pieceStatus(b, l.id, world())!;
    expect(s.world[2]).toEqual({ text: 'Not enough power', warn: true });
    expect(s.full[2]).toEqual({ text: 'Not enough power', warn: true });
    vi.spyOn(b, 'liftNoPower').mockReturnValue(null);
    const ok = pieceStatus(b, l.id, world())!;
    expect(ok.world[2].text).toBe('Power 3.0 kW');
    expect(ok.full.map((x) => x.text)).toEqual(['At −7 m', 'Wired \u00b7 3.0 kW while moving', 'Has power', 'Stops: Surface, −7 m, −15 m']);
    b.setSetting(l.id, 'waitsAt', 'surface');
    expect(ok && pieceStatus(b, l.id, world())!.world[0].text).toBe('LIFT 1 \u00b7 Waits at surface');
    expect(pieceName(b, big.id)).toBe('Big lift 1');
    expect(pieceStatus(b, pole.id, world())).toBeNull();
    vi.restoreAllMocks();
  });
});

describe('pieceStatus from a real power step', () => {
  const LEGS = [0.2, 0.2, 0.2, 0.2];
  function rig() {
    const base = new Base();
    const solar = base.add({ kind: 'solar', x: 0, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
    const pole = base.addPole({ x: 8, y: 0, z: -1, bracket: false, fromKit: true }).id;
    base.addWire(solar, pole);
    const bat = base.add({ kind: 'battery', x: 4, y: 0.2, z: 4, yaw: 0, legs: [...LEGS] }).id;
    base.addWire(bat, pole);
    const ext = base.add({ kind: 'extractor', x: 10, y: 0.2, z: 4, yaw: 0, legs: [...LEGS] }).id;
    const lift = base.addLift({ x: 12, z: -3, y0: -15, y1: 0, fromKit: true }).id;
    base.addWire(lift, pole);
    return { base, solar, pole, bat, ext, lift };
  }
  const texts = (b: Base, id: number, w = world()) => pieceStatus(b, id, w)!.world.map((l) => l.text);

  it('reads the battery, network, extractor and lift from a day step', () => {
    const { base, bat, ext, lift, solar } = rig();
    base.charge.set(bat, 5); base.hopper = 500;
    base.step(1, 1, () => 0);
    const net = base.power.networks[0];
    expect(texts(base, ext)[1]).toBe(`Melting ice \u00b7 ${(base.power.granted.get(ext) ?? 0).toFixed(1)} kW`);
    expect(base.machineState(ext)).toBe('running');
    expect(net.users).toBeGreaterThanOrEqual(2);
    expect(texts(base, solar, world({ sun: 1 }))[3]).toBe(`Network 1 \u00b7 ${net.users} users`);
    expect(texts(base, bat)[3]).toBe('Network 1');
    expect(texts(base, lift)[2]).toBe('Power 3.0 kW');
  });

  it('charges the battery from spare sun and gives at night', () => {
    const { base, bat, lift } = rig();
    base.charge.set(bat, 5); base.hopper = 0;
    base.step(1, 1, () => 0);
    expect(base.power.battery.get(bat)!).toBeLessThan(0);
    expect(texts(base, bat)[2]).toMatch(/^Charging \d\.\d kW \u00b7 full in \d+:\d\d$/);
    // Machines never draw on batteries: a moving lift does.
    base.liftWants.set(lift, true);
    base.step(1, 0, () => 0);
    expect(base.power.battery.get(bat)!).toBeGreaterThan(0);
    expect(texts(base, bat)[2]).toMatch(/^Giving \d\.\d kW \u00b7 empty in \d+:\d\d$/);
  });

  it('says no power for an extractor and a lift at night with an empty battery', () => {
    const { base, ext, lift, bat } = rig();
    base.hopper = 500;
    base.step(1, 0, () => 0);
    expect(base.machineState(ext)).toBe('noPower');
    expect(pieceStatus(base, ext, world())!.world[1]).toEqual({ text: 'No power', warn: true });
    const why = base.liftNoPower(lift)!;
    expect(why).toBeTruthy();
    expect(pieceStatus(base, lift, world())!.world[2]).toEqual({ text: why, warn: true });
    expect(texts(base, bat)[2]).toBe('Idle');
  });
});

describe('odd values', () => {
  it('guards NaN, one stop and a battery over its size', () => {
    expect(clockText(NaN)).toBe('0:00');
    const b = new Base(), s = mod(b, 'solar').id, bat = mod(b, 'battery').id;
    expect(pieceStatus(b, s, world({ sun: NaN }))!.world[1]).toEqual({ text: 'Sun 0%', bar: 0 });
    b.charge.set(bat, 25);
    expect(pieceStatus(b, bat, world())!.world[1]).toEqual({ text: 'Charge 100% \u00b7 25.0 kWh', bar: 1 });
    const l = b.addLift({ x: 0, z: 0, y0: -15, y1: 0, fromKit: true });
    expect(pieceStatus(b, l.id, world({ lift: () => ({ y: 0, target: null, stops: [0] }) }))!.world[3].text).toBe('1 stop');
  });
});

describe('reactor and enricher screens (reactors design)', () => {
  const add = (b: Base, kind: 'smr' | 'bigreactor' | 'enricher') =>
    b.add({ kind, x: 0, y: 0, z: 0, yaw: 0, legs: [0, 0, 0, 0], fromKit: true });

  it('reads a running SMR: giving, fuel, core, radiators, how long it lasts', () => {
    const b = new Base(), m = add(b, 'smr');
    Object.assign(b.reactors.get(m.id)!, { fuel: 12, heat: 320, open: 1 });
    setPower(b, { solar: new Map([[m.id, 50]]), netOf: new Map([[m.id, 1]]) });
    const st = pieceStatus(b, m.id, world())!;
    expect(st.name).toBe('Small reactor 1');
    expect(st.world.map((l) => l.text)).toEqual(['SMALL REACTOR 1', 'Giving 50.0 kW', 'Fuel 12.0 / 30 kg', 'Core 320 °C']);
    expect(st.world[2].bar).toBeCloseTo(0.4, 9);
    // 12 kg × 2,400 kWh at 50 kW: 576 h at the machines' rate, 43,200 s of play.
    expect(st.full.map((l) => l.text)).toEqual([
      'Giving 50.0 kW', 'Giving 50.0 of 100.0 kW', 'Fuel 12.0 / 30 kg', 'Lasts 12:00:00', 'Core 320 °C', 'Radiators 100% under open sky', 'Network 1',
    ]);
  });

  it('warns for no fuel, a SCRAM and covered radiators, and says what it gives safely', () => {
    const b = new Base(), m = add(b, 'bigreactor');
    expect(pieceStatus(b, m.id, world())!.world[1]).toEqual({ text: 'No fuel', warn: true });
    Object.assign(b.reactors.get(m.id)!, { fuel: 50, heat: 455, scram: true, open: 0.5 });
    b.setSetting(m.id, 'limit', 0.5);
    const st = pieceStatus(b, m.id, world())!;
    expect(st.world[0].text).toBe('REACTOR 1 · Most power 50%');
    expect(st.world[1]).toEqual({ text: 'SCRAM: too hot', warn: true });
    expect(st.world[3]).toEqual({ text: 'Core 455 °C', warn: true });
    expect(st.full).toContainEqual({ text: 'Radiators 50% under open sky', warn: true });
    expect(st.full).toContainEqual({ text: 'Safe up to 625.0 kW' });
  });

  it('reads the enricher: its state, the tray, the uranium waiting, and the big reactor to come', () => {
    const b = new Base(), m = add(b, 'enricher');
    b.fuelReady = 3.2;
    b.fuelMade = 4.1;
    const st = pieceStatus(b, m.id, world({ holdUranium: 2 }))!;
    expect(st.world.map((l) => l.text)).toEqual(['ENRICHER 1', 'No power', 'Fuel ready 3.2 / 50 kg', 'Uranium waiting: 2']);
    expect(st.full.map((l) => l.text)).toEqual([
      'No power', 'Using 0.0 kW', 'Fuel ready 3.2 / 50 kg', 'Uranium waiting: 2', 'Made 4.1 kg in all', 'The big reactor arrives at 10 kg',
    ]);
    b.fuelMade = 10;
    expect(pieceStatus(b, m.id, world())!.full.map((l) => l.text)).not.toContain('The big reactor arrives at 10 kg');
  });
});
