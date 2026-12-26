// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BUILD_GROUPS, BUILD_KINDS, BUILD_NAMES } from '../../src/data/modules';
import type { BuildHud, HudState } from '../../src/game/session';
import { Hud, MOVE_PROMPT, aimTag, batteryText, buildPrompt, formatDistance, loadText, muleText, oxygenText, promptText, roomText, stackText, vignetteCss } from '../../src/game/hud';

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
    expect(muleText({ ...mule, state: 'Jumping' })).toBe('Mule jumping · 2.7 t · 6 m');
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
  const S = { aboard: false, canBoard: false, nearBody: false, bodyAimed: false, wreck: false, hatch: false, inRoom: false, builder: false, port: false, screen: null as string | null };

  it('says what E does here, the hatch first inside a room', () => {
    expect(promptText(S)).toBe('');
    expect(promptText({ ...S, aboard: true })).toBe('E: step out · click a screen · hold Space: take off · V: look from outside');
    expect(promptText({ ...S, aboard: true, flying: true })).not.toContain('step out');
    expect(promptText({ ...S, shipWreck: true })).toBe('E: take what is in the wreck');
    expect(promptText({ ...S, mend: 'Hold E: mend the leg' })).toBe('Hold E: mend the leg');
    expect(promptText({ ...S, canBoard: true })).toBe('E: board');
    expect(promptText({ ...S, hatch: true })).toBe('E: cycle the hatch');
    expect(promptText({ ...S, canBoard: true, hatch: true })).toBe('E: board');
    expect(promptText({ ...S, canBoard: true, hatch: true, inRoom: true })).toBe('E: cycle the hatch');
    expect(promptText({ ...S, builder: true })).toBe('E: the builder unit');
    expect(promptText({ ...S, port: true })).toBe('E: the hold');
    expect(promptText({ ...S, port: true, canBoard: true })).toBe('E: the hold');
    expect(promptText({ ...S, port: true, hatch: true, inRoom: true })).toBe('E: cycle the hatch');
    expect(promptText({ ...S, screen: 'storage unit' })).toBe('E: storage unit');
    expect(promptText({ ...S, screen: 'battery' })).toBe('E: battery');
    expect(promptText({ ...S, screen: 'storage unit', canBoard: true })).toBe('E: storage unit');
    expect(promptText({ ...S, screen: 'battery', hatch: true })).toBe('E: battery');
    // A screen looked at wins over a room's hatch, as E does; the port looked at keeps the room's hatch first.
    expect(promptText({ ...S, screen: 'battery', hatch: true, inRoom: true })).toBe('E: battery');
    expect(promptText({ ...S, screen: 'battery', port: true })).toBe('E: the hold');
    expect(promptText({ ...S, screen: 'battery', port: true, hatch: true, inRoom: true })).toBe('E: cycle the hatch');
    expect(promptText({ ...S, nearBody: true })).toBe("E: the body's kit");
    expect(promptText({ ...S, wreck: true })).toBe('E: search the probe');
    expect(promptText({ ...S, bodyAimed: true })).toBe('F: load the body onto the mule');
    // What F would do with an aimed block or lump, when nothing E does is here.
    expect(promptText({ ...S, dropF: 'F: onto the belt' })).toBe('F: onto the belt');
    expect(promptText({ ...S, dropF: 'F: into the mule' })).toBe('F: into the mule');
    expect(promptText({ ...S, dropF: 'F: onto the belt', hatch: true })).toBe('E: cycle the hatch');
  });

  it('shows the prompt for the build bar phase', () => {
    const b = (phase: 'groups' | 'pieces' | 'placing') => ({ phase, group: 0, piece: 0, chosen: -1, free: true, counts: [], why: null });
    expect(buildPrompt('groups')).toBe('wheel: group · click: open · right-click or B: done');
    expect(buildPrompt('pieces')).toBe('wheel: piece · click: choose · right-click: back');
    expect(buildPrompt('placing')).toBe('click: place · wheel or R: turn · X: take back · right-click: choose · B: done');
    for (const p of ['groups', 'pieces', 'placing'] as const) expect(promptText({ ...S, canBoard: true, build: b(p) })).toBe(buildPrompt(p));
    expect(promptText({ ...S, canBoard: true, build: null })).toBe('E: board');
  });

  it('shows the moving prompt while a piece is moving, whatever the phase', () => {
    expect(MOVE_PROMPT).toBe('click: set down · wheel or R: turn · right-click or Esc: put back');
    for (const p of ['groups', 'pieces', 'placing'] as const) expect(buildPrompt(p, true)).toBe(MOVE_PROMPT);
    const b = { phase: 'placing' as const, group: 0, piece: 0, chosen: 4, free: false, counts: [], why: null, moving: true };
    expect(promptText({ ...S, canBoard: true, build: b })).toBe(MOVE_PROMPT);
  });

  it('tags the aimed piece with its name and keys', () => {
    expect(aimTag('storage')).toBe('Storage unit · X: take back · M: move');
    expect(aimTag('upbelt')).toBe('Upright belt · X: take back · M: move');
    expect(aimTag('lift')).toBe('Lift · X: take back · M: move');
    expect(aimTag('rail')).toBe('Crane rail · X: take back');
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

describe('the build bar', () => {
  const icons = Object.fromEntries(BUILD_KINDS.map((k) => [k, `data:image/png;base64,${k}`])) as never;
  const base = {
    oxygen: 1, suffocating: 0, jet: 1, jetLocked: false, suitKg: 0, suitLimitKg: 600, battery: 1, swapping: 0,
    hands: { right: null, left: null, belt: [] }, pack: [], selected: null, tier: 1, chargeSize: 1, crewLeft: 1,
    aboard: false, canBoard: false, nearBody: false, bodyAimed: false, lander: { dist: 5, bearing: 0 }, bodies: [],
    mule: { state: 'Following', kg: 0, dist: 3, bearing: 0, near: true, load: [] }, aimed: null, drop: null, visor: null,
    baseAir: false, inRoom: false, hatch: false, builder: false, port: false, screen: null, room: null, build: null,
  } as unknown as HudState;
  const counts = BUILD_KINDS.map((_, i) => (i === 0 ? 0 : i));
  const bd = (o: Partial<BuildHud>): BuildHud => ({ phase: 'groups', group: 0, piece: 0, chosen: -1, free: false, counts, why: null, ...o });
  const make = (build: BuildHud | null, withIcons = true) => {
    const root = document.createElement('div');
    const hud = new Hud(root, {} as never, withIcons ? icons : ({} as never), {});
    hud.update({ ...base, build });
    return { root, hud };
  };
  const groupCells = (r: HTMLElement) => [...r.querySelectorAll<HTMLElement>('.build-group')];
  const shownPieces = (r: HTMLElement) => [...r.querySelectorAll<HTMLElement>('.build-pieces .build-cell')].filter((c) => !c.hidden);
  const name = (c: Element) => c.querySelector('.build-name')?.textContent;

  it('shows the lender’s line in the corner, red after a miss, and nothing without one', () => {
    const { root, hud } = make(null);
    hud.update({ ...base, bill: { text: 'Next bill 300 cr and fuel, due at the station', warn: false } });
    const el = root.querySelector<HTMLElement>('.bill-line')!;
    expect([el.hidden, el.textContent, el.classList.contains('warn')]).toEqual([false, 'Next bill 300 cr and fuel, due at the station', false]);
    hud.update({ ...base, bill: { text: 'missed 1', warn: true } });
    expect(el.classList.contains('warn')).toBe(true);
    hud.update({ ...base, bill: null });
    expect(el.hidden).toBe(true);
  });

  it('is hidden with no build state', () => {
    expect((make(null).root.querySelector('.build-bar') as HTMLElement).hidden).toBe(true);
  });

  it('shows the four groups in order with their names', () => {
    const { root } = make(bd({}));
    expect(groupCells(root).map(name)).toEqual(BUILD_GROUPS.map((g) => g.name));
    expect(groupCells(root)[0].querySelector('img')?.getAttribute('src')).toContain(BUILD_GROUPS[0].kinds[0]);
  });

  it('shows only the current group\'s pieces, with counts and infinity when free', () => {
    const { root, hud } = make(bd({ phase: 'pieces', group: 1 }));
    expect(shownPieces(root).map(name)).toEqual(BUILD_GROUPS[1].kinds.map((k) => BUILD_NAMES[k]));
    const g0 = (hud.update({ ...base, build: bd({ phase: 'pieces', group: 0 }) }), shownPieces(root));
    expect(g0.map((c) => c.querySelector('.build-count')?.textContent)).toEqual(BUILD_GROUPS[0].kinds.map((k) => `×${counts[BUILD_KINDS.indexOf(k)]}`));
    expect(g0[0].classList.contains('none')).toBe(true);
    hud.update({ ...base, build: bd({ phase: 'pieces', group: 0, free: true, counts: BUILD_KINDS.map(() => null) }) });
    expect(shownPieces(root)[1].querySelector('.build-count')?.textContent).toBe('∞');
    expect((root.querySelector('.build-free') as HTMLElement).hidden).toBe(false);
  });

  it('moves the selector and dims the other row by phase', () => {
    const { root, hud } = make(bd({ group: 2 }));
    const rows = () => [root.querySelector('.build-groups')!, root.querySelector('.build-pieces')!];
    expect(groupCells(root).map((c) => c.classList.contains('selected'))).toEqual([false, false, true, false]);
    expect(rows().map((r) => r.classList.contains('dim'))).toEqual([false, true]);
    hud.update({ ...base, build: bd({ phase: 'pieces', group: 2, piece: 1 }) });
    expect(groupCells(root).map((c) => c.classList.contains('selected'))).toEqual([false, false, false, false]);
    expect(groupCells(root).map((c) => c.classList.contains('marked'))).toEqual([false, false, true, false]);
    expect(shownPieces(root).map((c) => c.classList.contains('selected'))).toEqual(shownPieces(root).map((_, i) => i === 1));
    expect(rows().map((r) => r.classList.contains('dim'))).toEqual([true, false]);
  });

  it('placing hides the rows and shows the chosen piece', () => {
    const { root } = make(bd({ phase: 'placing', group: 1, piece: 0, chosen: BUILD_KINDS.indexOf('extractor') }));
    expect((root.querySelector('.build-groups') as HTMLElement).hidden).toBe(true);
    expect((root.querySelector('.build-pieces') as HTMLElement).hidden).toBe(true);
    const p = root.querySelector('.build-place') as HTMLElement;
    expect(p.hidden).toBe(false);
    expect(name(p)).toBe(BUILD_NAMES.extractor);
    expect(p.querySelector('.build-count')?.textContent).toBe(`×${BUILD_KINDS.indexOf('extractor')}`);
    expect(p.querySelector('img')?.getAttribute('src')).toContain('extractor');
  });

  it('placing hides the free-building note and dims the cell at count 0', () => {
    const { root, hud } = make(bd({ phase: 'pieces', free: true, counts: BUILD_KINDS.map(() => null) }));
    const note = root.querySelector('.build-free') as HTMLElement, p = root.querySelector('.build-place') as HTMLElement;
    expect(note.hidden).toBe(false);
    hud.update({ ...base, build: bd({ phase: 'placing', free: true, chosen: 1, counts: BUILD_KINDS.map(() => null) }) });
    expect(note.hidden).toBe(true);
    expect(p.classList.contains('none')).toBe(false);
    hud.update({ ...base, build: bd({ phase: 'placing', chosen: 0 }) });
    expect(p.querySelector('.build-count')?.textContent).toBe('×0');
    expect(p.classList.contains('none')).toBe(true);
    hud.update({ ...base, build: bd({ phase: 'placing', chosen: 1 }) });
    expect(p.classList.contains('none')).toBe(false);
  });

  it('shows the aimed piece\'s tag under the crosshair only while one is aimed', () => {
    const { root, hud } = make(bd({}));
    const tag = root.querySelector('.under .build-tag') as HTMLElement;
    expect(tag.hidden).toBe(true);
    hud.update({ ...base, build: bd({ phase: 'pieces', tag: aimTag('battery') }) });
    expect(tag.hidden).toBe(false);
    expect(tag.textContent).toBe('Battery · X: take back · M: move');
    hud.update({ ...base, build: bd({ phase: 'pieces', tag: null }) });
    expect(tag.hidden).toBe(true);
    hud.update({ ...base, build: bd({ tag: aimTag('battery') }) });
    hud.update({ ...base, build: null });
    expect(tag.hidden).toBe(true);
  });

  it('folds to the placing cell with the moving piece, with no count and never dimmed', () => {
    const { root } = make(bd({ phase: 'placing', chosen: 0, moving: true }));
    const p = root.querySelector('.build-place') as HTMLElement;
    expect(p.hidden).toBe(false);
    expect(name(p)).toBe(BUILD_NAMES[BUILD_KINDS[0]]);
    expect((p.querySelector('.build-count') as HTMLElement).hidden).toBe(true);
    expect(p.classList.contains('none')).toBe(false);
  });

  it('calls the callbacks with the group and the index within the group', () => {
    const { root, hud } = make(bd({ phase: 'pieces', group: 1 }));
    const got: string[] = [];
    hud.onChooseGroup = (g) => got.push(`g${g}`);
    hud.onChoosePiece = (i) => got.push(`p${i}`);
    groupCells(root)[3].click();
    shownPieces(root)[2].click();
    expect(got).toEqual(['g3', 'p2']);
  });

  it('puts the name in place of the picture without icons', () => {
    const { root } = make(bd({ phase: 'pieces', group: 0 }), false);
    const c = shownPieces(root)[0];
    expect(c.querySelector('img')?.hidden).toBe(true);
    expect((c.querySelector('.build-alt') as HTMLElement).hidden).toBe(false);
    expect((c.querySelector('.build-name') as HTMLElement).hidden).toBe(true);
    expect(c.querySelector('.build-alt')?.textContent).toBe(BUILD_NAMES[BUILD_GROUPS[0].kinds[0]]);
    expect(groupCells(root)[0].querySelector('.build-alt')?.textContent).toBe(BUILD_GROUPS[0].name);
  });

  it('lifts the prompt by phase with classes on the box, and dims empty pieces in the stylesheet', () => {
    const { root, hud } = make(bd({}));
    const box = root.firstElementChild as HTMLElement;
    expect([box.classList.contains('building'), box.classList.contains('build-rows'), box.classList.contains('build-placing')]).toEqual([true, true, false]);
    hud.update({ ...base, build: bd({ phase: 'placing', chosen: 1 }) });
    expect([box.classList.contains('build-rows'), box.classList.contains('build-placing')]).toEqual([false, true]);
    hud.update({ ...base, build: null });
    expect([box.classList.contains('build-rows'), box.classList.contains('build-placing')]).toEqual([false, false]);
    const css = readFileSync('src/game/game.css', 'utf8');
    expect(css).toMatch(/\.build-cell\.none\s*\{\s*opacity: 0\.45/);
    expect(css).toMatch(/\.hud-layer\.build-rows \.prompt/);
    expect(css).toMatch(/\.hud-layer\.build-placing \.prompt/);
  });
});

describe('the sky chip', () => {
  const state = {
    oxygen: 1, suffocating: 0, jet: 1, jetLocked: false, suitKg: 0, suitLimitKg: 600, battery: 1, swapping: 0,
    hands: { right: null, left: null, belt: [] }, pack: [], selected: null, tier: 1, chargeSize: 1, crewLeft: 1,
    aboard: false, canBoard: false, nearBody: false, bodyAimed: false, lander: { dist: 5, bearing: 0 }, bodies: [],
    mule: { state: 'Following', kg: 0, dist: 3, bearing: 0, near: true, load: [] }, aimed: null, drop: null, visor: null,
    baseAir: false, inRoom: false, hatch: false, builder: false, port: false, screen: null, room: null, build: null, sky: null,
  } as unknown as HudState;

  it('puts the readings on the glass while a helmet is before your eyes, and the bars back without one', () => {
    const root = document.createElement('div');
    const hud = new Hud(root, {} as never, {} as never, {}), box = root.querySelector('.hud-layer')!;
    const gauge = (id: string) => root.querySelector(`.gauge.${id}`)!;
    hud.update({ ...state, helmet: 2, oxygen: 0.63, suitKg: 700, suitLimitKg: 500, dose: 0 });
    expect(box.classList.contains('helmeted') && box.classList.contains('helmet-2')).toBe(true);
    expect(gauge('air').textContent).toBe('63%Air');
    expect(gauge('air').querySelector('.fill')!.getAttribute('stroke-dasharray')).toBe('63 200');
    expect(gauge('load').getAttribute('class')).toContain('low');
    expect(gauge('load').textContent).toBe('700 kgLoad');
    expect(gauge('dose').getAttribute('class')).toContain('hidden');
    hud.sway(5, 0);
    expect((root.querySelector('.slots') as HTMLElement).style.translate).not.toBe('');
    hud.update({ ...state, helmet: 0 });
    expect(box.classList.contains('helmeted') || box.classList.contains('helmet-2')).toBe(false);
  });

  it('shows the sky chip and hides it with no sky', () => {
    const root = document.createElement('div');
    const hud = new Hud(root, {} as never, {} as never, {});
    hud.update({ ...state, sky: { text: '☀ 14:20 · sunset in 38 min', night: false, title: 'Day: 3 h 20 min' } });
    const chip = root.querySelector('.sky-clock') as HTMLElement;
    expect(chip.hidden).toBe(false);
    expect(chip.textContent).toBe('☀ 14:20 · sunset in 38 min');
    expect(chip.title).toBe('Day: 3 h 20 min');
    hud.update({ ...state, sky: null });
    expect(chip.hidden).toBe(true);
  });
});
