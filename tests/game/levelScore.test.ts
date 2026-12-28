import { describe, expect, it } from 'vitest';
import { LANDER_WARNS, LINES } from '../../src/data/lessons';
import { LEVELS, warnsOf } from '../../src/data/levels';
import { badgeOf, bestOf, better, earned, keep, scoreOf, type Facts } from '../../src/game/levelScore';

const facts = (): Facts & { all: Map<string, number> } => {
  const all = new Map<string, number>();
  return { all, get: (n) => all.get(n) ?? 0, set: (n, v) => void all.set(n, v) };
};

describe('stars', () => {
  it.each([
    [2.5, 5, 1], [1.8, 5, 1], [1.79, 5, 2], [2.5, 3, 2], [1.79, 3, 3], [1.79, 3.1, 2],
  ])('%s m/s down, %s m off the middle of a 9 m circle: %s', (down, off, stars) => expect(scoreOf([{ down, off, r: 9 }]).stars).toBe(stars));
  it('of two landings both must earn it, and the worse of each counts', () => {
    expect(scoreOf([{ down: 1, off: 1, r: 9 }, { down: 2, off: 2, r: 9 }])).toEqual({ stars: 2, down: 2, off: 2 });
  });
});

describe('the best result', () => {
  it('is the one with more stars, then the softer', () => {
    const a = { stars: 2, down: 1.5, off: 4 };
    expect([better(a, null), better({ ...a, stars: 3, down: 1.7 }, a), better({ ...a, down: 1.4, off: 6 }, a), better(a, a), better({ ...a, stars: 1, down: 0.5 }, a)]).toEqual([true, true, true, false, false]);
  });
  it('is kept, and a worse one changes nothing', () => {
    const f = facts(), l = LEVELS[3], good = { stars: 3, down: 1.2, off: 0 };
    expect(bestOf(f, l)).toBe(null);
    expect(keep(f, l, good)).toBe(true);
    expect(keep(f, l, { stars: 1, down: 3, off: 8 })).toBe(false);
    expect(bestOf(f, l)).toEqual(good);
  });
});

describe('the badge', () => {
  it('comes with the fifth level of its rank, and the highest is worn', () => {
    const f = facts(), pass = (rank: number, n: number) => LEVELS.filter((l) => l.rank === rank).slice(0, n).forEach((l) => keep(f, l, { stars: 1, down: 3, off: 3 }));
    pass(0, 4);
    expect([earned(f, 0), badgeOf(f)]).toEqual([false, 0]);
    pass(0, 5);
    expect([earned(f, 0), badgeOf(f)]).toEqual([true, 1]);
    pass(2, 5);
    expect([earned(f, 1), badgeOf(f)]).toEqual([false, 3]);
  });
});

describe('the levels', () => {
  it('are twenty, five to a rank, each with its own line', () => {
    expect(LEVELS.map((l) => l.n)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    for (let r = 0; r < 4; r++) expect(LEVELS.filter((l) => l.rank === r)).toHaveLength(5);
    for (const l of LEVELS) expect(LINES).toHaveProperty(l.id);
  });
  it('are warned of less and less', () => {
    expect([warnsOf(0), warnsOf(1).map((w) => w.line), warnsOf(2), warnsOf(3)]).toEqual([LANDER_WARNS, ['over', 'sink'], [], []]);
  });
});
