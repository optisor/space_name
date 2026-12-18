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

const mod = (b: Base, kind: 'battery' | 'solar' | 'extractor' | 'generator' | 'storage', x = 0) =>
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
      { text: 'BATTERY 1' }, { text: 'Charge 45% · 9.0 kWh', bar: 0.45 }, { text: 'Giving 2.5 kW · empty in 4:30' }, { text: 'Network 1' }]);
    expect(pieceStatus(b, id, world())!.full.map((l) => l.text)).toEqual(['Charge 45% · 9.0 kWh', 'Giving 2.5 kW', 'Empty in 4:30', 'Network 1']);
    setPower(b, { battery: new Map([[id, -1]]) });
    expect(pieceStatus(b, id, world())!.world[2].text).toBe('Charging 1.0 kW · full in 13:45');
    setPower(b, { battery: new Map([[id, 0]]) });
    expect(pieceStatus(b, id, world())!.world[2].text).toBe('Idle');
    b.setSetting(id, 'mode', 'charge'); b.setSetting(id, 'priority', 'high');
    expect(pieceStatus(b, id, world())!.world[0].text).toBe('BATTERY 1 · Only charge · High');
    expect(pieceName(b, mod(b, 'battery').id)).toBe('Battery 2');
  });

  it('solar', () => {
    const b = new Base(), id = mod(b, 'solar').id;
    setPower(b, { solar: new Map([[id, 1.2]]), netOf: new Map([[id, 1]]), networks: [{ id: 1, users: 3 } as never] });
    expect(pieceStatus(b, id, world())!.world).toEqual([
      { text: 'SOLAR ARRAY 1' }, { text: 'Sun 80%', bar: 0.8 }, { text: 'Giving 1.2 of 2.0 kW' }, { text: 'Network 1 · 3 users' }]);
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
    expect(r.world[1].text).toBe('Melting ice · 1.5 kW');
    expect(r.world[2]).toEqual({ text: 'Water 1 / 2 t', bar: 0.5 });
    expect(r.world[3].text).toBe('Ice in the hold: 3');
    expect(r.full.map((l) => l.text).slice(0, 2)).toEqual(['Melting ice', 'Using 1.5 kW']);
    expect(st('noPower').world[1]).toEqual({ text: 'No power', warn: true });
    expect(st('noIce').world[1].text).toBe('No ice in the hold');
    expect(st('waterFull').world[1].text).toBe('Water store full');
    b.setSetting(id, 'stopAt', 0.9);
    expect(st('waterFull').world[1].text).toBe('Water store at 90%');
    expect(st('off').world[1].text).toBe('Switched off');
    expect(pieceStatus(b, id, world())!.world[0].text).toBe('WATER EXTRACTOR 1 · Stop at 90%');
    b.setSetting(id, 'on', false);
    expect(pieceStatus(b, id, world())!.world[0].text).toBe('WATER EXTRACTOR 1 · Off · Stop at 90%');
    vi.restoreAllMocks();
  });

  it('generator', () => {
    const b = new Base(), id = mod(b, 'generator').id;
    b.oxygen = 100;
    vi.spyOn(b, 'machineState').mockReturnValue('running');
    setPower(b, { granted: new Map([[id, 2]]) });
    const s = pieceStatus(b, id, world())!;
    expect(s.world[1].text).toBe('Splitting water · 2.0 kW');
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
      'Arm idle', 'Arm resting', 'Arm collecting', 'Arm feeding the builder', 'Arm sending to the port']);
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
    expect(ok.full.map((x) => x.text)).toEqual(['At −7 m', 'Wired · 3.0 kW while moving', 'Has power', 'Stops: Surface, −7 m, −15 m']);
    b.setSetting(l.id, 'waitsAt', 'surface');
    expect(ok && pieceStatus(b, l.id, world())!.world[0].text).toBe('LIFT 1 · Waits at surface');
    expect(pieceName(b, big.id)).toBe('Big lift 1');
    expect(pieceStatus(b, pole.id, world())).toBeNull();
    vi.restoreAllMocks();
  });
});
