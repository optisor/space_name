// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SPACE_KEYS, spaceAction, type SpaceAction } from '../../src/data/keys';
import { Cockpit, KEY_CARD } from '../../src/space/cockpit';
import { SpaceGame, type SpaceHost } from '../../src/space/spaceGame';
import type { Voyage } from '../../src/space/voyage';

const sound = vi.hoisted(() => vi.fn());
vi.mock('../../src/game/engineSound', () => ({ EngineSound: class { set = sound; } }));
vi.mock('../../src/space/spaceView', () => ({
  SpaceView: class {
    canvas = document.createElement('canvas');
    docks = false;
    width = 800;
    height = 600;
    show() {}
    setBodies() {}
    setShuttle() {}
    draw() {}
    see(_x: number, _y: number, _z: number, out: { x: number; y: number; back: boolean }) {
      return out;
    }
  },
}));

/** How each action's key reads on the card. */
const CAP: Record<SpaceAction, string> = {
  engine: 'W', back: 'S', noseLeft: 'A', noseRight: 'D', noseUp: '↑', noseDown: '↓', left: '←', right: '→', up: 'Space', down: 'C',
  rollLeft: 'Q', rollRight: 'E', flip: 'F', target: 'Tab', outside: 'V', time: 'T', tug: 'G', help: 'H',
};

describe('her keys', () => {
  it('turns with A D, slides with the arrows, F turns tail-first, H opens the card', () => {
    expect(spaceAction('KeyA')).toBe('noseLeft');
    expect(spaceAction('KeyD')).toBe('noseRight');
    expect(spaceAction('ArrowLeft')).toBe('left');
    expect(spaceAction('ArrowRight')).toBe('right');
    expect(spaceAction('KeyF')).toBe('flip');
    expect(spaceAction('KeyH')).toBe('help');
  });

  it('binds no key to two actions', () => {
    const codes = Object.values(SPACE_KEYS).flat();
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('names every action on the card', () => {
    const caps = KEY_CARD.flatMap((r) => r.keys);
    for (const a of Object.keys(SPACE_KEYS) as SpaceAction[]) expect(caps, a).toContain(CAP[a]);
    expect(caps).toContain('Esc');
  });
});

describe('the key card', () => {
  it('shows at toggleKeys and hides at the next', () => {
    const host = document.createElement('div'), c = new Cockpit(host);
    const card = host.querySelector<HTMLElement>('.sp-card')!;
    expect(c.keysShown).toBe(false);
    expect(card.hidden).toBe(true);
    c.toggleKeys();
    expect(c.keysShown).toBe(true);
    expect(card.hidden).toBe(false);
    expect(card.querySelectorAll('kbd').length).toBe(KEY_CARD.flatMap((r) => r.keys).length);
    c.toggleKeys();
    expect(c.keysShown).toBe(false);
    expect(card.hidden).toBe(true);
  });
});

describe('her keys under way', () => {
  const jets = { retro: 0, side: 0, up: 0, pitch: 0, yaw: 0, roll: 0 };
  const y = {
    mode: 'fly', flipping: false, burning: false, jets, bodies: [], at: { R: 0 }, target: { R: 0, name: 'x' },
    canFlip: true, event: null as unknown,
    flip() {
      if (!this.canFlip) return false;
      this.flipping = !this.flipping;
      return true;
    },
    leave() {},
    step() {
      return this.event;
    },
  };
  const pause = vi.fn();
  let g: SpaceGame, told: ReturnType<typeof vi.spyOn>, frame: () => void;
  const press = (code: string) => window.dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }));

  beforeEach(() => {
    Object.assign(y, { flipping: false, burning: false, canFlip: true, event: null, mode: 'fly' });
    Object.assign(jets, { retro: 0, side: 0, up: 0, pitch: 0, yaw: 0, roll: 0 });
    pause.mockClear();
    g?.hide();
    g = new SpaceGame(document.createElement('div'), {
      voyage: () => y as unknown as Voyage, cargo: () => 0, shuttle: () => ({ id: 'a', parts: {} }) as never,
      save: () => {}, arrived: () => {}, lost: () => {}, pause,
    } as SpaceHost);
    g.fly();
    told = vi.spyOn(g.cockpit, 'tell');
    vi.spyOn(g.cockpit, 'update').mockImplementation(() => {});
    frame = () => (g as unknown as { frame(dt: number): void }).frame(0.05);
    sound.mockClear();
  });

  it('F starts and stops the tail-first turn, and says when there is nothing to brake', () => {
    press('KeyF');
    expect(told).toHaveBeenLastCalledWith('Turning her tail-first. A turn key takes over', 2.5);
    press('KeyF');
    expect(told.mock.lastCall![0]).toBe('Tail-first turn stopped');
    y.canFlip = false;
    press('KeyF');
    expect(told).toHaveBeenLastCalledWith('She hardly moves against the target: nothing to brake', 2.5);
  });

  it('says to hold W when she is tail-first', () => {
    y.event = { kind: 'flipped' };
    frame();
    expect(told).toHaveBeenLastCalledWith('Tail-first: hold W to brake', 4);
  });

  it('H opens the card, and Esc closes it before it pauses', () => {
    press('KeyH');
    expect(g.cockpit.keysShown).toBe(true);
    press('Escape');
    expect(g.cockpit.keysShown).toBe(false);
    expect(pause).not.toHaveBeenCalled();
    press('Escape');
    expect(pause).toHaveBeenCalledTimes(1);
  });

  it('hisses while a small jet fires, under the engine, and not while paused', () => {
    frame();
    expect(sound).toHaveBeenLastCalledWith(0, true);
    jets.yaw = -0.5;
    frame();
    expect(sound).toHaveBeenLastCalledWith(0.18, true);
    y.burning = true;
    frame();
    expect(sound).toHaveBeenLastCalledWith(0.8, true);
    g.hold(true);
    frame();
    expect(sound).toHaveBeenLastCalledWith(0, true);
  });
});
