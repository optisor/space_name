import { describe, expect, it } from 'vitest';
import { DEFAULTS, withSetting } from '../../src/game/pieceSettings';
import { pieceScreenState, pieceStructureKey } from '../../src/game/pieceScreen';
import { Base } from '../../src/game/base';
import { pieceStatus, type PieceStatus, type StatusWorld } from '../../src/game/pieceStatus';

const status = (kind: PieceStatus['kind'], name: string): PieceStatus => ({
  kind, name, world: [{ text: name.toUpperCase() }], full: [{ text: 'Charge 45% · 9.0 kWh', bar: 0.45 }, { text: 'No power', warn: true }],
});
const rows = (s: ReturnType<typeof pieceScreenState>) =>
  s.rows.map((r) => ({ key: r.key, label: r.label, choices: r.choices.map((c) => c.label), on: r.choices.filter((c) => c.on).map((c) => c.label) }));

describe('pieceScreenState', () => {
  it('battery, default: its two rows, the first choices on; no stops, no contents', () => {
    const st = status('battery', 'Battery 1'), s = pieceScreenState(4, st, DEFAULTS.battery, null);
    expect(rows(s)).toEqual([
      { key: 'mode', label: 'Mode', choices: ['Charge & give', 'Only charge', 'Only give'], on: ['Charge & give'] },
      { key: 'priority', label: 'Priority', choices: ['Normal', 'High', 'Low'], on: ['Normal'] },
    ]);
    expect(s.stops).toBeNull();
    expect(s.contents).toBe(false);
    expect(s.title).toBe('BATTERY 1');
    expect(s.status).toBe(st.full);
    expect(s.id).toBe(4);
    expect(s.kind).toBe('battery');
  });

  it('battery set: the title has no settings note, the chosen buttons are on', () => {
    const s = pieceScreenState(4, status('battery', 'Battery 1'), withSetting(DEFAULTS.battery, 'priority', 'high'), null);
    expect(s.title).toBe('BATTERY 1');
    expect(rows(s)[1].on).toEqual(['High']);
  });

  it('extractor at stop at 50%: that button is on', () => {
    const s = pieceScreenState(2, status('extractor', 'Water extractor 1'), withSetting(DEFAULTS.extractor, 'stopAt', 0.5), null);
    const r = rows(s).find((x) => x.label === 'Stop at')!;
    expect(r.on).toEqual(['50%']);
    expect(rows(s).map((x) => x.label)).toEqual(['Power', 'Priority', 'Stop at']);
  });

  it('storage: a Contents button, and the rows Mode, Takes in and Priority', () => {
    const s = pieceScreenState(3, status('storage', 'Storage unit 1'), DEFAULTS.storage, null);
    expect(s.contents).toBe(true);
    expect(rows(s).map((r) => r.label)).toEqual(['Mode', 'Takes in', 'Priority']);
    expect(s.stops).toBeNull();
  });

  it('lift: the stops top first with the marks, and only Waits at', () => {
    const lift = { stops: [-15, -7, 0], cage: { y: -7, target: null as number | null } };
    const s = pieceScreenState(9, status('lift', 'Lift 1'), DEFAULTS.lift, lift);
    expect(s.stops!.map((t) => t.name)).toEqual(['Surface', '−7 m', '−15 m']);
    expect(s.stops!.filter((t) => t.here).map((t) => t.name)).toEqual(['−7 m']);
    expect(s.stops!.some((t) => t.going)).toBe(false);
    expect(rows(s).map((r) => r.label)).toEqual(['Waits at']);
    expect(s.contents).toBe(false);
    const g = pieceScreenState(9, status('lift', 'Lift 1'), DEFAULTS.lift, { ...lift, cage: { y: -7, target: 0 } });
    expect(g.stops!.filter((t) => t.going).map((t) => t.name)).toEqual(['Surface']);
  });

  it('the structure key: the same when only marks or status change; different when the stops change', () => {
    const lift = { stops: [-15, -7, 0], cage: { y: -7, target: null as number | null } };
    const a = pieceScreenState(9, status('lift', 'Lift 1'), DEFAULTS.lift, lift);
    const b = pieceScreenState(9, { ...status('lift', 'Lift 1'), full: [{ text: 'Going to Surface' }] }, withSetting(DEFAULTS.lift, 'waitsAt', 'surface'), { ...lift, cage: { y: -3, target: 0 } });
    expect(pieceStructureKey(b)).toBe(pieceStructureKey(a));
    const c = pieceScreenState(9, status('lift', 'Lift 1'), DEFAULTS.lift, { ...lift, stops: [-7, 0] });
    expect(pieceStructureKey(c)).not.toBe(pieceStructureKey(a));
    const d = pieceScreenState(10, status('lift', 'Lift 1'), DEFAULTS.lift, lift);
    expect(pieceStructureKey(d)).not.toBe(pieceStructureKey(a));
  });

  it('gives a reactor a Load fuel button and an enricher a Take fuel button; others none', () => {
    const W: StatusWorld = { sun: 0.8, holdIce: 0, nameOf: () => 'Thing', armDoing: () => 'idle', lift: () => ({ y: 0, target: null, stops: [0] }) };
    const b = new Base();
    const smr = b.add({ kind: 'smr', x: 0, y: 0, z: 0, yaw: 0, legs: [0, 0, 0, 0] }).id;
    const enr = b.add({ kind: 'enricher', x: 9, y: 0, z: 0, yaw: 0, legs: [0, 0, 0, 0] }).id;
    const bat = b.add({ kind: 'battery', x: -9, y: 0, z: 0, yaw: 0, legs: [0, 0, 0, 0] }).id;
    const state = (id: number) => pieceScreenState(id, pieceStatus(b, id, W)!, b.settingsOf(id)!, null);
    expect(state(smr).fuel).toBe('load');
    expect(state(enr).fuel).toBe('take');
    expect(state(bat).fuel ?? null).toBeNull();
    expect(pieceStructureKey(state(smr))).not.toBe(pieceStructureKey({ ...state(smr), fuel: null }));
  });
});
