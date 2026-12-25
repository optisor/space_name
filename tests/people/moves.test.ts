import { describe, expect, it } from 'vitest';
import type { Doing, Spot } from '../../src/data/people';
import { chooseMove, Fades, idleOf, MOVES, type Move } from '../../src/people/moves';

const spot = (doing: Doing): Spot => ({ id: 'x', zone: 'bay', u: 0, v: 0, to: [0, 1], doing });
type Who = Parameters<typeof chooseMove>[0];
/** Somebody standing still at a spot of that kind. */
const at = (doing: Doing, more: Partial<Who> = {}): Who => ({ speed: 0, sat: 0, talks: false, there: true, spot: spot(doing), ...more });
const choose = (p: Who) => chooseMove(p, 1.3);
/** The idle of seed 0, the default. */
const IDLE = idleOf(0);
const sum = (f: Fades): number => [...f.weights.values()].reduce((a, b) => a + b, 0);
const only = (m: Move): Map<Move, number> => new Map([[m, 1]]);

describe('which motion', () => {
  it('has each of the eleven clips once', () => {
    expect([...MOVES].sort()).toEqual(['Death', 'Idle', 'Idle_Neutral', 'Idle_Talking_Loop', 'Interact', 'PickUp_Table', 'Run', 'Sitting_Idle_Loop', 'Sitting_Talking_Loop', 'Walk_Loop', 'Wave']);
  });

  it('idles in the pack\'s Idle or Idle_Neutral by seed, the same for the same seed', () => {
    const n = { Idle: 0, Idle_Neutral: 0 } as Record<string, number>;
    for (let s = 0; s < 400; s++) n[idleOf(s)]++;
    expect(n.Idle).toBeGreaterThan(120);
    expect(n.Idle_Neutral).toBeGreaterThan(120);
    expect(n.Idle + n.Idle_Neutral).toBe(400);
    for (let s = 0; s < 400; s++) expect(chooseMove(at('stand'), 1.3, s).stand).toBe(idleOf(s));
  });

  it('walks when moving, played at their speed over the clip\'s own', () => {
    const c = choose(at('stand', { there: false, speed: 0.65 }));
    expect(c.stand).toBe('Walk_Loop');
    expect(c.rate).toBeCloseTo(0.5);
    expect(c.lean).toBe(0);
    expect(choose(at('work', { speed: 1.3, talks: true })).stand).toBe('Walk_Loop');
  });

  it('does not walk at 0.15 m/s or less', () => {
    const c = choose(at('stand', { there: false, speed: 0.15 }));
    expect(c.stand).toBe(IDLE);
    expect(c.rate).toBe(1);
  });

  it('idles when standing or looking, and talks to somebody who is there', () => {
    for (const d of ['stand', 'look'] as const) {
      expect(choose(at(d))).toEqual({ stand: IDLE, sit: 'Sitting_Idle_Loop', sat: 0, rate: 1, lean: 0 });
      expect(choose(at(d, { talks: true })).stand).toBe('Idle_Talking_Loop');
    }
  });

  it('idles bent forward at a counter', () => {
    const c = choose(at('lean'));
    expect(c.stand).toBe(IDLE);
    expect(c.lean).toBe(0.25);
  });

  it('does not bend on the way to a counter or walking off from one', () => {
    expect(choose(at('lean', { there: false })).lean).toBe(0);
    expect(choose(at('lean', { speed: 1 })).lean).toBe(0);
  });

  it('works with the hands where there is work', () => {
    expect(choose(at('work')).stand).toBe('Interact');
  });

  it('sits by how far sat down they are, talking or not', () => {
    const c = choose(at('sit', { sat: 0.4 }));
    expect(c.sat).toBe(0.4);
    expect(c.sit).toBe('Sitting_Idle_Loop');
    expect(c.stand).toBe(IDLE);
    expect(choose(at('sit', { sat: 1, talks: true })).sit).toBe('Sitting_Talking_Loop');
  });
});

describe('fades', () => {
  it('starts at once in the first motion, shares and all', () => {
    const f = new Fades();
    f.step(1 / 60, new Map<Move, number>([[IDLE, 0.9], ['Sitting_Idle_Loop', 0.1]]));
    expect(f.weights.get(IDLE)).toBeCloseTo(0.9);
    expect(f.weights.get('Sitting_Idle_Loop')).toBeCloseTo(0.1);
  });

  it('reaches a new motion in 0.3 s, always summing to 1', () => {
    const f = new Fades();
    f.step(0.05, only(IDLE));
    for (let k = 1; k <= 6; k++) {
      f.step(0.05, only('Walk_Loop'));
      expect(sum(f)).toBeCloseTo(1, 10);
      expect(f.weights.get('Walk_Loop')).toBeCloseTo(k / 6, 10);
    }
    expect(f.weights.get('Walk_Loop')).toBe(1);
    expect(f.weights.get(IDLE)).toBe(0);
  });

  it('keeps summing to 1 when the choice changes mid-fade', () => {
    const f = new Fades();
    f.step(0.05, only(IDLE));
    for (let k = 0; k < 3; k++) f.step(0.05, only('Walk_Loop'));
    for (let k = 0; k < 6; k++) {
      f.step(0.05, only('Interact'));
      expect(sum(f)).toBeCloseTo(1, 10);
    }
    expect(f.weights.get('Interact')).toBeCloseTo(1, 10);
  });

  it('takes a long step no further than the target', () => {
    const f = new Fades();
    f.step(0.05, only(IDLE));
    f.step(2, only('Walk_Loop'));
    expect(f.weights.get('Walk_Loop')).toBe(1);
    expect(f.weights.get(IDLE)).toBe(0);
  });
});
