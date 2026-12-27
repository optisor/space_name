// @vitest-environment jsdom
import { existsSync, readdirSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LINES, type LineId } from '../../src/data/lessons';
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
