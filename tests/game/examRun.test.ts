import { describe, expect, it } from 'vitest';
import type { Rule, Step, Try } from '../../src/data/exams';
import { ExamRun } from '../../src/game/examRun';
import type { Touch } from '../../src/game/flight';

interface S { pos: { x: number; y: number; z: number; ground: number }; bad: boolean }
const at = (x: number, y = 0, z = 0, bad = false): S => ({ pos: { x, y, z, ground: 0 }, bad });
const touch = (down: number, verdict: Touch['verdict'] = 'soft' as Touch['verdict']) => ({ down, side: 0, verdict }) as Touch;
const BAD: Rule<S> = { text: 'Bad', drill: 1, hold: 0.5, when: (s) => s.bad };
const A = { x: 0, z: 0, r: 5 }, B = { x: 100, z: 0, r: 5 };
const make = (steps: Step[], more: Partial<Try<S>> = {}): Try<S> => ({
  craft: 'crew', opens: 'xCrew', steps, rules: [BAD], surprise: { id: 'moved', line: 'sMoved', text: 'Moved', when: () => false, change: () => {} }, time: null, soft: null,
  odds: { wind: 0, steady: true, dead: false, coughs: false, full: false, keeps: 1 }, ...more,
});
/** Bad for a second, then well for long enough to count anew. */
const slip = (r: ExamRun<S>) => {
  for (let i = 0; i < 10; i++) r.see(0.1, at(50, 20, 0, true));
  for (let i = 0; i < 50; i++) r.see(0.1, at(50, 20));
};

describe('an exam as it is flown (ship exams design)', () => {
  it('forgives three mistakes, and not a fourth', () => {
    const r = new ExamRun(make([{ goal: '', at: A }]));
    for (let i = 1; i <= 3; i++) {
      slip(r);
      expect([r.mistakes.length, r.over]).toEqual([i, null]);
    }
    slip(r);
    expect(r.over).toMatchObject({ passed: false, why: 'kFour' });
  });
  it('passes with three, once down in the circle', () => {
    const r = new ExamRun(make([{ goal: '', at: A }]));
    for (let i = 0; i < 3; i++) slip(r);
    r.touched(touch(1), at(2));
    expect(r.over?.passed).toBe(true);
  });
  it('what lasts is one mistake, and what is over at once is none', () => {
    const r = new ExamRun(make([{ goal: '', at: A }]));
    for (let i = 0; i < 4; i++) r.see(0.1, at(50, 20, 0, true));
    r.see(0.1, at(50, 20));
    expect(r.mistakes).toHaveLength(0);
    for (let i = 0; i < 200; i++) r.see(0.1, at(50, 20, 0, true));
    expect(r.mistakes).toHaveLength(1);
  });
  it('a crash ends it, and so does flying away', () => {
    const r = new ExamRun(make([{ goal: '', at: A }])), q = new ExamRun(make([{ goal: '', at: A }, { goal: '', climb: true }]));
    r.crashed('crashDown', 'crash', at(0));
    expect(r.over).toMatchObject({ passed: false, why: 'crashDown' });
    q.away(700, at(0, 700));
    expect(q.over).toMatchObject({ passed: false, why: 'vAway' });
  });
  it('outside the circle is a mistake; where it took off from is none; and the climb ends it', () => {
    const r = new ExamRun(make([{ goal: '', at: A }, { goal: '', at: B }, { goal: '', climb: true }]));
    r.touched(touch(1), at(20));
    expect(r.mistakes.map((m) => m.text)).toEqual(['Landed outside the circle']);
    r.touched(touch(1), at(1));
    r.touched(touch(1), at(2));
    expect([r.n, r.mistakes.length]).toEqual([1, 1]);
    r.touched(touch(1), at(98));
    r.away(620, at(98, 620));
    expect(r.over?.passed).toBe(true);
  });
  it('a bent leg is a mistake and is to be made straight; too hard for passengers is one too', () => {
    const r = new ExamRun(make([{ goal: '', at: A }, { goal: '', at: B }], { soft: 2.4 }));
    expect(r.touched(touch(4, 'hard'), at(0))).toBe(true);
    expect(r.touched(touch(2.6), at(100))).toBe(false);
    expect(r.mistakes.map((m) => m.text)).toEqual(['Touched down too hard: a leg is bent', 'Too hard for the passengers']);
    expect(r.over?.passed).toBe(true);
  });
  it('a gate flown past is a mistake, and the next one is up', () => {
    const g = (x: number) => ({ goal: '', gate: { x, z: 0, up: 30, r: 10, yaw: -Math.PI / 2 } }), r = new ExamRun(make([g(50), g(100), { goal: '', at: B }]));
    for (let x = 0; x < 70; x += 2) r.see(0.1, at(x, 31));
    expect([r.n, r.mistakes.length]).toEqual([1, 0]);
    for (let x = 70; x < 130; x += 2) r.see(0.1, at(x, 60));
    expect([r.n, r.mistakes.map((m) => m.text)]).toEqual([2, ['Missed a gate']]);
  });
  it('out of time is one mistake', () => {
    const r = new ExamRun(make([{ goal: '', at: A }], { time: 3 }));
    for (let i = 0; i < 100; i++) r.see(0.1, at(50, 20));
    expect([r.mistakes.map((m) => m.text), r.remains, r.over]).toEqual([['Out of time'], 0, null]);
  });
  it('the surprise comes once, is told, and changes the try', () => {
    const t = make([{ goal: 'Land', at: A }], { surprise: { id: 'moved', line: 'sMoved', text: 'Moved', when: (s) => s.pos.x < 60, change: (k) => void (k.steps[0] = { goal: 'Land', at: B }) } }), r = new ExamRun(t);
    r.see(0.1, at(80, 20));
    expect([r.take(), r.changed]).toEqual([['xCrew'], false]);
    for (let i = 0; i < 5; i++) r.see(0.1, at(50, 20));
    expect([r.take(), r.changed, r.step!.at]).toEqual([['sMoved'], true, B]);
    expect(r.goal).toContain('Moved');
  });
  it('coming to the wrong world is a mistake, no fuel is the end', () => {
    const r = new ExamRun(make([{ goal: '', to: 'moon' }, { goal: '', to: 'ice' }], { craft: 'ox' }));
    r.arrived('ice', at(0));
    r.arrived('moon', at(0));
    expect([r.n, r.mistakes.length]).toEqual([1, 1]);
    r.dry();
    expect(r.over).toMatchObject({ passed: false, why: 'xDry' });
  });
});
