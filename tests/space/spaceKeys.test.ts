// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { HER_PARTS } from '../../src/data/prices';
import { credits } from '../../src/game/trade';
import { SPACE_KEYS, spaceAction, type SpaceAction } from '../../src/data/keys';
import { Cockpit, KEY_CARD } from '../../src/space/cockpit';
import { SpaceGame, type SpaceHost } from '../../src/space/spaceGame';
import { Voyage, type Hands } from '../../src/space/voyage';
import { herFrame, NO_STEPS } from '../../src/data/prices';
import { Autopilot, NO_FUEL, OUT_OF_FUEL, OUT_OF_FUEL_TUG_COMING } from '../../src/space/guide';
import { bodyOf, velAt } from '../../src/space/system';

const sound = vi.hoisted(() => vi.fn());
vi.mock('../../src/game/engineSound', () => ({ EngineSound: class { set = sound; } }));
vi.mock('../../src/space/herDash', () => ({ HerDash: class { setHull() {} update() {} draw() {} } }));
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
  autoFast: 'P', autoSave: 'O', goBack: 'R',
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

  it('P flies fast and O saves fuel, and the card says so before H', () => {
    expect(spaceAction('KeyP')).toBe('autoFast');
    expect(spaceAction('KeyO')).toBe('autoSave');
    const rows = KEY_CARD.map((r) => `${r.keys.join(' ')}: ${r.what}`);
    expect(rows.slice(rows.findIndex((r) => r.startsWith('H:')) - 2).slice(0, 2)).toEqual(['P: Autopilot: fast (once bought)', 'O: Autopilot: saving fuel (once bought)']);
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
      save: () => {}, arrived: () => {}, lost: () => {}, pass: () => {}, pause,
    } as SpaceHost);
    g.fly();
    told = vi.spyOn(g.cockpit, 'tell');
    vi.spyOn(g.cockpit, 'update').mockImplementation(() => {});
    frame = () => (g as unknown as { frame(dt: number): void }).frame(0.05);
    sound.mockClear();
  });

  // Its frame loop must not go on into the next tests.
  afterEach(() => g.hide());

  it('flies another voyage while lent to the simulator, which refuses keys, and hers again after', () => {
    const own = new Voyage([], () => 0, 0), other = new Voyage([], () => 0, 0), save = vi.fn(), was = JSON.stringify([own.p, own.v, own.fuel, own.time]);
    const s = new SpaceGame(document.createElement('div'), {
      voyage: () => own, cargo: () => 0, shuttle: () => ({ id: 'basic', parts: {} }) as never, save, arrived: () => {}, lost: () => {}, pass: save, pause: () => {},
    } as SpaceHost);
    const say = vi.spyOn(s.cockpit, 'tell');
    vi.spyOn(s.cockpit, 'update').mockImplementation(() => {});
    s.lend({
      voyage: () => other, cargo: () => 0, shuttle: () => ({ id: 'basic', parts: {} }) as never, save: () => {}, arrived: () => {}, lost: () => {}, pass: () => {}, pause: () => {},
      refuse: (a) => (a === 'tug' ? 'No tug in a lesson' : null),
    } as SpaceHost);
    s.fly();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyG' }));
    expect(say).toHaveBeenLastCalledWith('No tug in a lesson', 3);
    for (let i = 0; i < 40; i++) (s as unknown as { frame(dt: number): void }).frame(0.05);
    expect(other.time).toBeGreaterThan(0);
    s.lend(null);
    expect([JSON.stringify([own.p, own.v, own.fuel, own.time]), save.mock.calls.length]).toEqual([was, 0]);
    s.hide();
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

  it('has no line about money in her cockpit (flight office design)', () => {
    frame();
    expect(g.cockpit.root.querySelector('.cockpit-bill')).toBeNull();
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

describe('the autopilot', () => {
  const press = (code: string, repeat = false) => window.dispatchEvent(new KeyboardEvent('keydown', { code, repeat, cancelable: true }));
  let g: SpaceGame, y: Voyage, told: MockInstance<Cockpit['tell']>, step: MockInstance<Voyage['step']>, look: MockInstance<Autopilot['look']>;
  const frame = () => (g as unknown as { frame(dt: number): void }).frame(0.05);
  /** Whether the last frame flew her with the autopilot's hands. */
  const flownByIt = () => {
    look.mockClear();
    frame();
    return look.mock.calls.length > 0 && step.mock.lastCall![1] === look.mock.results.at(-1)!.value;
  };

  afterEach(() => g.hide());

  const begin = (bought: boolean) => {
    y = new Voyage([], () => 0, 3000, herFrame({ ...NO_STEPS(), autopilot: bought ? 1 : 0 }));
    y.setTarget(bodyOf(y.bodies, 'moon-1001')!);
    g = new SpaceGame(document.createElement('div'), {
      voyage: () => y, cargo: () => 0, shuttle: () => ({ id: 'a', parts: {} }) as never,
      save: () => {}, arrived: () => {}, lost: () => {}, pass: () => {}, pause: () => {},
    } as SpaceHost);
    g.fly();
    told = vi.spyOn(g.cockpit, 'tell');
    vi.spyOn(g.cockpit, 'update').mockImplementation(() => {});
    step = vi.spyOn(y, 'step');
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    look = vi.spyOn(Autopilot.prototype, 'look');
    begin(true);
  });

  it('is sold at the station: without it P and O only say so', () => {
    g.hide();
    begin(false);
    for (const code of ['KeyP', 'KeyO']) {
      press(code);
      expect(told).toHaveBeenLastCalledWith(`The autopilot is sold at the station: ${credits(HER_PARTS.autopilot.cost[0])}`, 3);
      expect(flownByIt()).toBe(false);
    }
  });

  it('flies her on P or O, changes over on the other, and stops at a second press', () => {
    press('KeyP');
    expect(told).toHaveBeenLastCalledWith('Autopilot: fast', 2.5);
    expect(flownByIt()).toBe(true);
    expect(g.cockpit.auto).toBe('fast');
    press('KeyO');
    expect(told).toHaveBeenLastCalledWith('Autopilot: saving fuel', 2.5);
    expect(flownByIt()).toBe(true);
    expect(g.cockpit.auto).toBe('save');
    press('KeyO');
    expect(told).toHaveBeenLastCalledWith('Autopilot off: you fly', 2.5);
    expect(flownByIt()).toBe(false);
    expect(g.cockpit.auto).toBe(null);
  });

  it.each(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyC', 'KeyQ', 'KeyE'])('gives her back at %s, which flies her at once', (code) => {
    press('KeyP');
    press(code);
    expect(told).toHaveBeenLastCalledWith('Autopilot off: you fly', 2.5);
    expect(flownByIt()).toBe(false);
    const k = step.mock.lastCall![1] as Hands;
    expect([k.engine, k.back, k.pitch, k.yaw, k.roll, k.side, k.up].filter(Boolean)).toHaveLength(1);
  });

  it('gives her back at F, which then turns her tail-first', () => {
    press('KeyP');
    y.v.x += 1;
    press('KeyF');
    expect(told.mock.calls.map((c) => c[0])).toContain('Autopilot off: you fly');
    expect(y.flipping).toBe(true);
    expect(flownByIt()).toBe(false);
  });

  it('ends a tail-first turn under way', () => {
    y.v.x += 1;
    press('KeyF');
    press('KeyP');
    expect(y.flipping).toBe(false);
  });

  it('keeps flying through T, Tab, V, H and a held key, towards the new target', () => {
    press('KeyP');
    press('KeyW', true);
    for (const code of ['KeyT', 'Tab', 'KeyV', 'KeyH', 'Escape']) press(code);
    expect(y.target.id).not.toBe('moon-1001');
    expect(flownByIt()).toBe(true);
  });

  it('lets go when she arrives', () => {
    press('KeyP');
    y.mode = 'arrive';
    frame();
    expect(g.cockpit.auto).toBe(null);
    y.mode = 'fly';
    expect(flownByIt()).toBe(false);
  });

  it('lets go when the flying stops, as when she is lost', () => {
    press('KeyP');
    step.mockReturnValueOnce({ kind: 'hit', at: y.target });
    frame();
    expect(g.cockpit.auto).toBe(null);
    g.fly();
    expect(flownByIt()).toBe(false);
  });

  it('does not start where she already is, or without the fuel for the way', () => {
    y.setTarget(y.station);
    press('KeyP');
    expect(told).toHaveBeenLastCalledWith('She is already there', 4);
    expect(flownByIt()).toBe(false);
    y.setTarget(bodyOf(y.bodies, 'moon-1001')!);
    y.fuel = 20;
    press('KeyO');
    expect(told).toHaveBeenLastCalledWith(NO_FUEL, 4);
    expect(flownByIt()).toBe(false);
    expect(g.cockpit.auto).toBe(null);
  });

  it('gives her back when the tank runs dry, and calls the tug', () => {
    press('KeyP');
    y.fuel = 0;
    frame();
    expect(told).toHaveBeenLastCalledWith(OUT_OF_FUEL, 6);
    expect(y.tug).toBeGreaterThan(0);
    expect(g.cockpit.auto).toBe(null);
    expect(flownByIt()).toBe(false);
  });

  it('does not say it called a tug that was already on its way', () => {
    press('KeyG');
    press('KeyP');
    y.fuel = 0;
    frame();
    expect(told).toHaveBeenLastCalledWith(OUT_OF_FUEL_TUG_COMING, 6);
  });

  it('lets go at Tab to a target the tank is not good for', () => {
    press('KeyP');
    y.fuel = 20;
    press('Tab');
    expect(told).toHaveBeenLastCalledWith(NO_FUEL, 4);
    expect(g.cockpit.auto).toBe(null);
    expect(flownByIt()).toBe(false);
  });

  /** Clicks a world's mark in the window. */
  const pick = (name: string) => {
    g.prepare();
    const marks = [...g.cockpit.root.querySelectorAll<HTMLButtonElement>('button.sp-mark')];
    marks.find((b) => b.querySelector('span')!.textContent === name)!.click();
  };
  const other = () => y.bodies.find((b) => b !== y.target && !y.isAt(b))!;

  it('lets go at a clicked target the tank is not good for', () => {
    press('KeyP');
    y.fuel = 20;
    const to = other();
    pick(to.name);
    expect(y.target).toBe(to);
    expect(told).toHaveBeenLastCalledWith(NO_FUEL, 4);
    expect(g.cockpit.auto).toBe(null);
    expect(flownByIt()).toBe(false);
  });

  it('keeps flying to a clicked target the tank is good for', () => {
    press('KeyP');
    const to = other();
    pick(to.name);
    expect(y.target).toBe(to);
    expect(flownByIt()).toBe(true);
  });

  it.each([['KeyP', 'KeyO'], ['KeyO', 'KeyP']])('lets go of %s when %s is refused', (first, second) => {
    press(first);
    y.fuel = 20;
    press(second);
    expect(told).toHaveBeenLastCalledWith(NO_FUEL, 4);
    expect(g.cockpit.auto).toBe(null);
    expect(flownByIt()).toBe(false);
  });

  it('gives her back at G, when it calls the tug', () => {
    press('KeyP');
    press('KeyG');
    expect(told).toHaveBeenLastCalledWith('The station sends a tug. It is here in 20 minutes', 4);
    expect(y.tug).toBeGreaterThan(0);
    expect(g.cockpit.auto).toBe(null);
    expect(flownByIt()).toBe(false);
  });

  it('gives her back at G when the tug is already coming', () => {
    press('KeyG');
    press('KeyP');
    press('KeyG');
    expect(told).toHaveBeenLastCalledWith('Autopilot off: you fly', 2.5);
    expect(g.cockpit.auto).toBe(null);
    expect(flownByIt()).toBe(false);
  });

  it('gives her back at R, and leaves her flying where there is nothing to go back to', () => {
    y.p.y += 1e5;
    frame();
    press('KeyP');
    press('KeyR');
    expect(told).toHaveBeenLastCalledWith('Autopilot off: you fly', 2.5);
    expect(g.cockpit.auto).toBe(null);
    expect(y.mode).toBe('fly');
  });

  it('is named on the line unless something more important is said', () => {
    const host = document.createElement('div'), c = new Cockpit(host);
    const line = () => {
      (c as unknown as { advice(v: Voyage): void }).advice(y);
      return (c as unknown as { say: HTMLElement }).say.textContent;
    };
    c.auto = 'save';
    expect(line()).toContain('Autopilot: saving fuel');
    y.fuel = 0;
    expect(line()).toContain('The tank is empty');
    expect(line()).not.toContain('Autopilot: saving fuel');
  });
});

describe('going back', () => {
  const press = (code: string) => window.dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }));
  let g: SpaceGame, y: Voyage, told: MockInstance<Cockpit['tell']>;
  const save = vi.fn();
  const button = () => g.cockpit.root.querySelector<HTMLButtonElement>('button.sp-back')!;
  const frame = () => (g as unknown as { frame(dt: number): void }).frame(0.05);

  const begin = (id: string) => {
    y = new Voyage(['moon-1001'], () => 0, 3000);
    y.place(id);
    g = new SpaceGame(document.createElement('div'), {
      voyage: () => y, cargo: () => 0, shuttle: () => ({ id: 'a', parts: {} }) as never,
      save, arrived: () => {}, lost: () => {}, pass: () => {}, pause: () => {},
    } as SpaceHost);
    g.fly();
    told = vi.spyOn(g.cockpit, 'tell');
    frame();
    save.mockClear();
  };
  const fast = () => {
    velAt(y.at, y.time, y.v).x += y.at.capV + 0.05;
  };

  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => g.hide());

  it.each([['station', 'Dock again'], ['moon-1001', 'Back into orbit']])('has a button by the %s she left, and R does the same', (id, text) => {
    begin(id);
    expect(button().hidden).toBe(false);
    expect(button().textContent).toBe(text);
    button().click();
    expect(y.mode).toBe('arrive');
    expect(save).toHaveBeenCalled();
    frame();
    expect(button().hidden).toBe(true);
    g.hide();
    begin(id);
    press('KeyR');
    expect(y.mode).toBe('arrive');
  });

  it('hides the button while she is too fast, and R says how slow to be', () => {
    begin('station');
    fast();
    frame();
    expect(button().hidden).toBe(true);
    press('KeyR');
    expect(told).toHaveBeenLastCalledWith('Too fast to go back: brake under 100 m/s', 2.5);
    expect(y.mode).toBe('fly');
  });

  it('says nothing and shows no button once she is away', () => {
    begin('station');
    y.p.y += 1e5;
    frame();
    told.mockClear();
    press('KeyR');
    expect(button().hidden).toBe(true);
    expect(told).not.toHaveBeenCalled();
    expect(y.mode).toBe('fly');
  });

  it('says on the line how, when the target is the world she left', () => {
    begin('station');
    g.cockpit.tell('', 0);
    y.setTarget(y.station);
    frame();
    const say = () => g.cockpit.root.querySelector('.sp-say')!.textContent;
    expect(say()).toBe('R: dock again');
    fast();
    frame();
    expect(say()).toBe('To go back, brake under 100 m/s');
  });
});
