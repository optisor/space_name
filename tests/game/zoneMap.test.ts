// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  HIT_PX, MAP_PX, ZoneMap, clampPad, defaultZone, dotAt, runOver, zoneAt, zoneView,
} from '../../src/game/zoneMap';
import type { PlanetData } from '../../src/planetgen/generate';
import type { LandingArea } from '../../src/planetgen/landing';

const areas: LandingArea[] = [
  { id: 'la-0', name: 'Ridge', x: 900, z: 500, y: 0, radius: 10, difficulty: 2 },
  { id: 'la-1', name: 'Basin', x: 450, z: 520, y: 0, radius: 10, difficulty: 0 },
  { id: 'la-2', name: 'Mesa', x: 100, z: 100, y: 0, radius: 10, difficulty: 0 },
];
const planet = { meta: { id: 'moon-7', typeId: 'moon', size: 1000, landingAreas: areas } } as unknown as PlanetData;

describe('the zone map helpers (back and landing design, 4)', () => {
  it('holds a zone to the planet\'s zones', () => {
    expect(clampPad(3, 7)).toBe(2);
    expect(clampPad(3, -1)).toBe(0);
    expect(clampPad(3, NaN)).toBe(0);
    expect(clampPad(3, 1)).toBe(1);
  });

  it('puts a dot where its zone is, x right and z down', () => {
    expect(dotAt(areas[2], 1000, MAP_PX)).toEqual({ x: 42, y: 42 });
    expect(dotAt(areas[0], 1000, MAP_PX)).toEqual({ x: 378, y: 210 });
  });

  it('finds the nearest dot within reach, and none further off', () => {
    expect(zoneAt(areas, 1000, MAP_PX, 50, 40)).toBe(2);
    expect(zoneAt(areas, 1000, MAP_PX, 42 + HIT_PX + 1, 42)).toBe(-1);
    expect(zoneAt([{ x: 0, z: 0 }, { x: 20, z: 0 }], MAP_PX, MAP_PX, 12, 0)).toBe(1);
  });

  it('chooses first the first living run, else the easiest zone nearest the middle', () => {
    expect(defaultZone(areas, 1000, [])).toBe(1);
    expect(defaultZone(areas, 1000, [{ pad: 2, crewLeft: 3 }])).toBe(2);
    expect(defaultZone(areas, 1000, [{ pad: 0, crewLeft: 0 }, { pad: 2, crewLeft: null }])).toBe(1);
  });

  it('says what each kind of run holds and what the button does', () => {
    expect(zoneView(areas[1], undefined)).toEqual({
      name: 'Basin', difficulty: 'Easy', color: '#7dff9a', line: 'Nobody has landed here yet.', action: 'Land here',
    });
    expect(zoneView(areas[0], { pad: 0, crewLeft: 2 })).toMatchObject({
      difficulty: 'Hard', color: '#ff9a62', line: 'Your crew is here: 2 left.', action: 'Continue here',
    });
    expect(zoneView(areas[0], { pad: 0, crewLeft: 0 })).toMatchObject({
      line: 'Your crew here is gone. The run is over.', action: 'Start again here',
    });
    expect(zoneView(areas[0], { pad: 0, crewLeft: null })).toMatchObject({
      line: 'The save here could not be read.', action: 'Continue here',
    });
    expect([runOver(undefined), runOver({ pad: 0, crewLeft: null }), runOver({ pad: 0, crewLeft: 1 }), runOver({ pad: 0, crewLeft: 0 })])
      .toEqual([false, false, false, true]);
  });
});

describe('the zone map', () => {
  let host: HTMLElement;
  beforeEach(() => {
    // jsdom draws nothing: the map's canvas is left blank and everything else still works.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    host = document.createElement('div');
    host.hidden = true;
    document.body.appendChild(host);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    host.remove();
  });
  const text = (sel: string) => host.querySelector(sel)!.textContent;

  it('shows the planet and the zone chosen first, ready to land', () => {
    const m = new ZoneMap(host, planet, [], 'Moon');
    expect(host.hidden).toBe(false);
    expect(text('h2')).toBe('Moon moon-7');
    expect(m.selected()).toBe(1);
    expect(text('[data-name]')).toBe('Basin');
    expect(text('[data-diff]')).toBe('Easy');
    expect(text('[data-line]')).toBe('Nobody has landed here yet.');
    expect(text('[data-go]')).toBe('Land here');
  });

  it("says what a chosen zone's run holds, and lands there on the button", () => {
    const m = new ZoneMap(host, planet, [{ pad: 0, crewLeft: 2 }, { pad: 2, crewLeft: 0 }], 'Moon', 2);
    const choose = vi.fn();
    m.onChoose = choose;
    expect(text('[data-go]')).toBe('Start again here');
    m.select(0);
    expect(m.selected()).toBe(0);
    expect(text('[data-name]')).toBe('Ridge');
    expect(text('[data-diff]')).toBe('Hard');
    expect(text('[data-line]')).toBe('Your crew is here: 2 left.');
    expect(text('[data-go]')).toBe('Continue here');
    host.querySelector<HTMLButtonElement>('[data-go]')!.click();
    expect(choose).toHaveBeenCalledWith(0);
    m.select(9);
    expect(m.selected()).toBe(0);
  });

  it('names a zone and its difficulty by its dot on hover, without choosing it', () => {
    const m = new ZoneMap(host, planet, [], 'Moon');
    const tip = host.querySelector<HTMLElement>('.zone-tip')!;
    expect(tip.hidden).toBe(true);
    m.hover(2);
    expect(tip.hidden).toBe(false);
    expect(tip.textContent).toBe('Mesa · Easy');
    expect(tip.style.left).toBe('54px');
    expect(tip.style.top).toBe('32px');
    m.hover(-1);
    expect(tip.hidden).toBe(true);
    expect(m.selected()).toBe(1);
  });

  it('chooses a zone by a click on its dot, and goes back on the link', () => {
    const m = new ZoneMap(host, planet, [], 'Moon');
    const back = vi.fn();
    m.onBack = back;
    const canvas = host.querySelector('canvas')!;
    canvas.dispatchEvent(new MouseEvent('click', { clientX: 45, clientY: 40 }));
    expect(m.selected()).toBe(2);
    canvas.dispatchEvent(new MouseEvent('click', { clientX: 200, clientY: 300 }));
    expect(m.selected()).toBe(2);
    host.querySelector<HTMLButtonElement>('[data-back]')!.click();
    expect(back).toHaveBeenCalledTimes(1);
  });
});
