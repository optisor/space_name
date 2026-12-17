import { describe, expect, it } from 'vitest';
import { batteryText, buildPrompt, buildKeyLabel, formatDistance, loadText, muleText, oxygenText, promptText, roomText, stackText, vignetteCss } from '../../src/game/hud';

describe('hud formatters', () => {
  it('formats distances in metres and kilometres', () => {
    expect(formatDistance(8)).toBe('8 m');
    expect(formatDistance(8.4)).toBe('8 m');
    expect(formatDistance(999)).toBe('999 m');
    expect(formatDistance(1200)).toBe('1.2 km');
    expect(formatDistance(15340)).toBe('15.3 km');
  });

  it('formats the oxygen share as a rounded percentage', () => {
    expect(oxygenText(0.63)).toBe('O₂ 63%');
    expect(oxygenText(1)).toBe('O₂ 100%');
    expect(oxygenText(0)).toBe('O₂ 0%');
    expect(oxygenText(-0.2)).toBe('O₂ 0%');
  });

  it('labels stacks, the suit load, the laser pack and the mule', () => {
    expect(stackText({ name: 'Granite block', count: 3, kg: 8100 })).toBe('Granite block × 3 · 8.1 t');
    expect(stackText({ name: 'Copper ore', count: 1, kg: 400 })).toBe('Copper ore · 400 kg');
    expect(loadText(41.2, 666.67)).toBe('Load 41 / 667 kg');
    expect(batteryText(0.634, 0)).toBe('Laser 63%');
    expect(batteryText(0, 0.5)).toBe('Swapping 50%');
    const mule = { state: 'Following' as const, kg: 2700, dist: 6.2, bearing: 0, near: true, load: [] };
    expect(muleText(mule)).toBe('Mule following · 2.7 t · 6 m');
    expect(muleText({ ...mule, state: 'Stuck', dist: 23 })).toBe('Mule stuck · 23 m');
    expect(muleText({ ...mule, state: 'Waiting', dist: 9 })).toBe("Can't reach you: waiting · 9 m");
  });

  it('computes the suffocation vignette: opacity follows suffocating, the clear radius narrows 60% to 20%', () => {
    const a = vignetteCss(0.5, 0);
    expect(a.opacity).toBe('0.000');
    expect(a.background).toContain('transparent 60.0%');
    const b = vignetteCss(0, 0.5);
    expect(b.opacity).toBe('0.500');
    expect(b.background).toContain('transparent 40.0%');
    const c = vignetteCss(0, 1);
    expect(c.opacity).toBe('1.000');
    expect(c.background).toContain('transparent 20.0%');
    expect(Number(vignetteCss(0.05, 0).opacity)).toBeGreaterThan(0);
  });
});

describe('the prompt', () => {
  const S = { aboard: false, canBoard: false, nearBody: false, bodyAimed: false, hatch: false, inRoom: false, builder: false, port: false, storage: false };

  it('says what E does here, the hatch first inside a room', () => {
    expect(promptText(S)).toBe('');
    expect(promptText({ ...S, aboard: true })).toBe('E: step out · click a screen');
    expect(promptText({ ...S, canBoard: true })).toBe('E: board');
    expect(promptText({ ...S, hatch: true })).toBe('E: cycle the hatch');
    expect(promptText({ ...S, canBoard: true, hatch: true })).toBe('E: board');
    expect(promptText({ ...S, canBoard: true, hatch: true, inRoom: true })).toBe('E: cycle the hatch');
    expect(promptText({ ...S, builder: true })).toBe('E: the builder unit');
    expect(promptText({ ...S, port: true })).toBe('E: the hold');
    expect(promptText({ ...S, port: true, canBoard: true })).toBe('E: the hold');
    expect(promptText({ ...S, port: true, hatch: true, inRoom: true })).toBe('E: cycle the hatch');
    expect(promptText({ ...S, storage: true })).toBe('E: storage unit');
    expect(promptText({ ...S, storage: true, canBoard: true })).toBe('E: storage unit');
    expect(promptText({ ...S, storage: true, hatch: true, inRoom: true })).toBe('E: cycle the hatch');
    expect(promptText({ ...S, nearBody: true })).toBe("E: the body's kit");
    expect(promptText({ ...S, bodyAimed: true })).toBe('F: load the body onto the mule');
  });

  it('labels the build strip 1 to 9, then 0 for the tenth kind', () => {
    expect([0, 1, 8, 9, 10, 11].map(buildKeyLabel)).toEqual(['1', '2', '9', '0', '−', '=']);
  });

  it('shows the prompt for the build bar phase', () => {
    const b = (phase: 'groups' | 'pieces' | 'placing') => ({ phase, group: 0, piece: 0, chosen: -1, free: true, counts: [], why: null });
    expect(buildPrompt('groups')).toBe('wheel: group · click: open · right-click or B: done');
    expect(buildPrompt('pieces')).toBe('wheel: piece · click: choose · right-click: back');
    expect(buildPrompt('placing')).toBe('click: place · wheel or R: turn · X: take back · right-click: choose · B: done');
    for (const p of ['groups', 'pieces', 'placing'] as const) expect(promptText({ ...S, canBoard: true, build: b(p) })).toBe(buildPrompt(p));
    expect(promptText({ ...S, canBoard: true, build: null })).toBe('E: board');
  });
});

describe('the room line', () => {
  it('says sealed, filling, leaks with the distance, or that no oxygen is left', () => {
    expect(roomText(null)).toBeNull();
    expect(roomText({ status: { kind: 'sealed' }, dist: 0 })).toBe('Room: sealed');
    expect(roomText({ status: { kind: 'filling', share: 0.6 }, dist: 0 })).toBe('Room: filling 60%');
    expect(roomText({ status: { kind: 'leaks', cell: { x: 0, y: 0, z: 0 } }, dist: 4.2 })).toBe('Room: leaks (4 m)');
    expect(roomText({ status: { kind: 'empty', share: 0.1 }, dist: 0 })).toBe('No oxygen to fill the room');
    expect(roomText({ status: { kind: 'none' }, dist: 0 })).toBeNull();
  });
});
