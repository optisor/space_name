// @vitest-environment jsdom
import { existsSync, readdirSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SPACE_KEYS } from '../../src/data/keys';
import { KEY_ROWS, LINES, type LineId } from '../../src/data/lessons';
import { InstructorView } from '../../src/game/instructorView';
import { PauseMenu } from '../../src/game/pauseMenu';

describe("the instructor's voice", () => {
  it('has a sound for every line, and none besides', () => {
    expect(existsSync('public/sim')).toBe(true);
    const have = readdirSync('public/sim').filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)).sort();
    expect(have).toEqual(Object.keys(LINES).sort());
  });
});

describe("the instructor's window", () => {
  const [A, B, C] = Object.keys(LINES) as LineId[];
  let v: InstructorView, played: string[], sounds: { play: () => Promise<void>; pause: () => void; onended?: () => void; onplaying?: () => void }[];
  beforeEach(() => {
    played = [];
    sounds = [];
    v = new InstructorView(document.body, 'sim/', (src) => {
      played.push(src);
      const s = { play: vi.fn(() => Promise.resolve()), pause: vi.fn() };
      sounds.push(s);
      return s as unknown as HTMLAudioElement;
    });
    v.show(true, null);
  });
  const box = () => v.root.querySelector<HTMLElement>('.sim-box')!, words = () => box().querySelector('p')!.textContent;

  it('shows a line while its voice speaks, and goes a little after', () => {
    v.say(A);
    sounds[0].onplaying!();
    v.update(60);
    expect([box().hidden, words(), played]).toEqual([false, LINES[A], [`sim/${A}.mp3`]]);
    sounds[0].onended!();
    v.update(0.1);
    expect(box().hidden).toBe(false);
    v.update(2.1);
    expect(box().hidden).toBe(true);
  });
  it('lets a line end before the next, and only the newest waits; an urgent one cuts in', () => {
    v.say(A);
    v.say(B);
    v.say(C);
    expect(words()).toBe(LINES[A]);
    sounds[0].onplaying!();
    sounds[0].onended!();
    v.update(0.1);
    expect(words()).toBe(LINES[C]);
    v.say(B, true);
    expect([words(), sounds.length]).toEqual([LINES[B], 3]);
    expect(sounds[1].pause).toHaveBeenCalled();
  });
  it('without voice it is only read; without advice there is nothing', () => {
    v.voice = false;
    v.say(A);
    expect([box().hidden, played]).toEqual([false, []]);
    v.hush();
    v.advice = false;
    v.say(B, true);
    expect(box().hidden).toBe(true);
  });
});

describe('the keys, before the first lesson', () => {
  it('are each written once, with a code of its own, and hers are the ones she flies by', () => {
    for (const rows of Object.values(KEY_ROWS)) {
      for (const r of rows) expect(r.caps.length, r.what).toBe(r.codes.length);
      const codes = rows.flatMap((r) => r.codes);
      expect(new Set(codes).size).toBe(codes.length);
    }
    const hers = new Set<string>(Object.values(SPACE_KEYS).flat());
    for (const r of KEY_ROWS.her.slice(0, -1)) for (const c of r.codes) expect(hers.has(c), c).toBe(true);
  });
  it('light up on the card as they are pressed, and the row spoken of is marked', () => {
    const v = new InstructorView(document.body, 'sim/'), card = v.root.querySelector<HTMLElement>('.sim-keys')!;
    v.keys(KEY_ROWS.lander);
    v.keyRow(1);
    expect([card.hidden, card.querySelectorAll('.sim-key').length, card.querySelector('.now')!.textContent]).toEqual([false, KEY_ROWS.lander.length, 'WSADLean forward, back, left, right']);
    expect([v.key('KeyW', true), v.key('KeyM', true)]).toEqual([true, false]);
    expect(card.querySelector('.down')!.textContent).toBe('W');
    v.key('KeyW', false);
    expect([card.querySelector('.down'), card.querySelector('.tried')!.textContent]).toEqual([null, 'W']);
    v.keys(null);
    expect(card.hidden).toBe(true);
  });
  it('the old screen lies over one picture at a time, and goes with the simulator', () => {
    const v = new InstructorView(document.body, 'sim/'), a = document.body.appendChild(document.createElement('canvas')), b = document.body.appendChild(document.createElement('canvas'));
    v.screen(a);
    v.screen(b);
    expect([a.className, b.className, b.nextElementSibling!.className]).toEqual(['', 'sim-old', 'sim-glass']);
    v.show(false);
    expect([b.className, document.querySelector('.sim-glass')]).toEqual(['', null]);
  });
});

describe('the pause menu in the simulator', () => {
  it('has its own choices in place of leaving', () => {
    const root = document.createElement('div'), m = new PauseMenu(root), go = vi.fn(), leave = vi.fn();
    m.onLeave = leave;
    m.own = () => [{ name: 'Back to the room', go }];
    m.open();
    const all = [...root.querySelectorAll('button')];
    expect(all.map((b) => b.textContent)).toEqual(['Resume', 'Back to the room']);
    all[1].click();
    expect([go.mock.calls.length, leave.mock.calls.length, m.isOpen()]).toEqual([1, 0, false]);
    m.own = () => null;
    m.open();
    expect([...root.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Resume', 'Save and leave']);
    m.dispose();
  });
});
