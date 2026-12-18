// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS, withSetting, type PieceSettings, type SettingValue } from '../../src/game/pieceSettings';
import { PieceScreen, pieceScreenState, type PieceScreenSource, type PieceScreenState } from '../../src/game/pieceScreen';
import type { PieceStatus } from '../../src/game/pieceStatus';

const status = (kind: PieceStatus['kind'], name: string, full: PieceStatus['full']): PieceStatus => ({ kind, name, world: [], full });

/** A fake source whose state the test changes. */
function fake(kind: 'extractor' | 'storage' | 'lift') {
  const f = {
    settings: DEFAULTS[kind] as PieceSettings,
    full: [{ text: 'Melting ice · 1.5 kW' }, { text: 'No ice in the hold', warn: true }] as PieceStatus['full'],
    lift: kind === 'lift' ? { stops: [-15, -7, 0], cage: { y: -7, target: null as number | null } } : null,
    gone: false,
    refuse: null as string | null,
    set: vi.fn((key: string, value: SettingValue) => { f.settings = withSetting(f.settings, key, value); }),
    send: vi.fn((y: number): string | null => {
      if (f.refuse) return f.refuse;
      f.lift!.cage.target = y;
      return null;
    }),
    contents: vi.fn(),
  };
  const name = kind === 'extractor' ? 'Water extractor 1' : kind === 'storage' ? 'Storage unit 1' : 'Lift 1';
  const source: PieceScreenSource = {
    view: (): PieceScreenState | null => (f.gone ? null : pieceScreenState(7, status(kind, name, f.full), f.settings, f.lift)),
    set: f.set, send: f.send, contents: f.contents,
  };
  return { f, source };
}

const buttons = (root: Element, label: string): HTMLButtonElement[] => {
  const labels = [...root.querySelectorAll('.ps-rows .bs-label')];
  const l = labels.find((x) => x.textContent === label)!;
  return [...(l.nextElementSibling as HTMLElement).querySelectorAll('button')];
};

describe('PieceScreen', () => {
  beforeEach(() => {
    document.body.textContent = '';
  });

  it('opens with the title, status lines, rows and the chosen button on', () => {
    const { source } = fake('extractor'), s = new PieceScreen(document.body, source);
    const root = document.querySelector('.piece-screen') as HTMLElement;
    expect(root.hidden).toBe(true);
    s.open();
    expect(s.isOpen()).toBe(true);
    expect(root.hidden).toBe(false);
    expect(root.querySelector('.bs-title')!.textContent).toBe('WATER EXTRACTOR 1');
    const lines = [...root.querySelectorAll('.ps-status .ps-line')];
    expect(lines.map((l) => l.textContent)).toEqual(['Melting ice · 1.5 kW', 'No ice in the hold']);
    expect(lines.map((l) => l.classList.contains('warn'))).toEqual([false, true]);
    expect([...root.querySelectorAll('.ps-rows .bs-label')].map((l) => l.textContent)).toEqual(['Power', 'Priority', 'Stop at']);
    const power = buttons(root, 'Power');
    expect(power.map((b) => b.textContent)).toEqual(['On', 'Off']);
    expect(power[0].className).toBe('bs-btn on');
    expect(power[1].className).toBe('bs-btn');
    expect(root.querySelector('.bs-hint')!.textContent).toBe('E or Esc closes.');
    s.dispose();
  });

  it('a click sets the setting and refreshes in place', () => {
    const { f, source } = fake('extractor'), s = new PieceScreen(document.body, source);
    s.open();
    const root = document.querySelector('.piece-screen')!;
    const [on, off] = buttons(root, 'Power');
    off.click();
    expect(f.set).toHaveBeenCalledWith('on', false);
    const [on2, off2] = buttons(root, 'Power');
    expect(on2).toBe(on);
    expect(off2).toBe(off);
    expect(off.classList.contains('on')).toBe(true);
    expect(on.classList.contains('on')).toBe(false);
    f.full = [{ text: 'Switched off', warn: true }];
    s.refresh();
    expect([...root.querySelectorAll('.ps-line')].map((l) => l.textContent)).toEqual(['Switched off']);
    expect(buttons(root, 'Power')[0]).toBe(on);
    s.dispose();
  });

  it('Escape closes it and calls onClose; a null view closes it on refresh', () => {
    const { f, source } = fake('extractor'), s = new PieceScreen(document.body, source);
    const closed = vi.fn();
    s.onClose = closed;
    s.open();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    expect(s.isOpen()).toBe(false);
    expect(closed).toHaveBeenCalledTimes(1);
    s.open();
    f.gone = true;
    s.refresh();
    expect(s.isOpen()).toBe(false);
    expect(closed).toHaveBeenCalledTimes(2);
    s.dispose();
  });

  it('the storage unit’s Contents button calls contents and closes', () => {
    const { f, source } = fake('storage'), s = new PieceScreen(document.body, source);
    s.open();
    const b = [...document.querySelectorAll('.piece-screen button')].find((x) => x.textContent === 'Contents') as HTMLButtonElement;
    expect(b).toBeTruthy();
    b.click();
    expect(f.contents).toHaveBeenCalledTimes(1);
    expect(s.isOpen()).toBe(false);
    expect(s.debugDom().contents).toBe(true);
    s.dispose();
  });

  it('a lift stop refused stays open with onRefused; accepted, it stays open and is marked going', () => {
    const { f, source } = fake('lift'), s = new PieceScreen(document.body, source);
    const refused = vi.fn();
    s.onRefused = refused;
    s.open();
    const stops = buttons(document.querySelector('.piece-screen')!, 'Send the cage to');
    expect(stops.map((b) => b.textContent)).toEqual(['Surface', '−7 m', '−15 m']);
    expect(stops[1].classList.contains('here')).toBe(true);
    f.refuse = 'No power';
    stops[0].click();
    expect(refused).toHaveBeenCalledWith('No power');
    expect(s.isOpen()).toBe(true);
    f.refuse = null;
    stops[0].click();
    expect(f.send).toHaveBeenLastCalledWith(0);
    expect(s.isOpen()).toBe(true);
    s.refresh();
    expect(stops[0].classList.contains('going')).toBe(true);
    expect(buttons(document.querySelector('.piece-screen')!, 'Send the cage to')[0]).toBe(stops[0]);
    expect(s.debugDom().stops).toEqual(['Surface', '−7 m', '−15 m']);
    s.dispose();
  });

  it('debugDom reads it back', () => {
    const { source } = fake('extractor'), s = new PieceScreen(document.body, source);
    expect(s.debugDom().open).toBe(false);
    s.open();
    expect(s.debugDom()).toEqual({
      open: true,
      title: 'WATER EXTRACTOR 1',
      status: ['Melting ice · 1.5 kW', 'No ice in the hold'],
      rows: [
        { label: 'Power', choices: ['On', 'Off'], on: 'On' },
        { label: 'Priority', choices: ['Normal', 'High', 'Low'], on: 'Normal' },
        { label: 'Stop at', choices: ['Full', '90%', '50%'], on: 'Full' },
      ],
      stops: [],
      contents: false,
      fuel: null,
    });
    s.dispose();
  });

  it('opening exits the pointer lock; the lock coming back closes it', () => {
    const { source } = fake('extractor'), s = new PieceScreen(document.body, source);
    const exit = vi.fn();
    (document as unknown as { exitPointerLock: () => void }).exitPointerLock = exit;
    Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => document.body });
    s.open();
    expect(exit).toHaveBeenCalled();
    document.dispatchEvent(new Event('pointerlockchange'));
    expect(s.isOpen()).toBe(false);
    Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => null });
    s.dispose();
  });

  it("the reactor's Load fuel button calls fuel, shows its note, and stays open", () => {
    const fuel = vi.fn(() => 'Loaded 4 kg of fuel');
    const st = (): PieceScreenState => pieceScreenState(5, status('reactor', 'Small reactor 1', [{ text: 'No fuel', warn: true }]), DEFAULTS.reactor, null);
    const source: PieceScreenSource = { view: st, set: vi.fn(), send: vi.fn(() => null), contents: vi.fn(), fuel };
    const s = new PieceScreen(document.body, source);
    const notes: string[] = [];
    s.onRefused = (why) => notes.push(why);
    s.open();
    (document.querySelector('.ps-fuel') as HTMLButtonElement).click();
    expect(fuel).toHaveBeenCalledTimes(1);
    expect(notes).toEqual(['Loaded 4 kg of fuel']);
    expect(s.isOpen()).toBe(true);
    expect((document.querySelector('.ps-fuel') as HTMLElement).textContent).toBe('Load fuel');
    expect(s.debugDom().fuel).toBe('Load fuel');
    s.dispose();
  });

  it("the enricher's button says Take fuel; a null note shows nothing", () => {
    const fuel = vi.fn(() => null);
    const st = (): PieceScreenState => pieceScreenState(6, status('enricher', 'Enricher 1', []), DEFAULTS.enricher, null);
    const s = new PieceScreen(document.body, { view: st, set: vi.fn(), send: vi.fn(() => null), contents: vi.fn(), fuel });
    const notes: string[] = [];
    s.onRefused = (why) => notes.push(why);
    s.open();
    const b = document.querySelector('.ps-fuel') as HTMLButtonElement;
    expect(b.textContent).toBe('Take fuel');
    b.click();
    expect(fuel).toHaveBeenCalledTimes(1);
    expect(notes).toEqual([]);
    s.dispose();
  });
});
