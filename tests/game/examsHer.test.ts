import { describe, expect, it } from 'vitest';
import { HULL_IDS } from '../../src/data/ships';
import { Autopilot } from '../../src/space/guide';
import { flyHerTry, NO_HANDS, seeded } from './examFlights';

describe('the motherships\' exams', () => {
  for (const id of HULL_IDS) {
    it(`${id}: a good pilot passes it at every hour, whatever the surprise`, () => {
      const bad: string[] = [];
      for (let i = 0; i < 6; i++) for (const which of [0, 1]) {
        const save = new Autopilot('save');
        let wait = false;
        const r = flyHerTry(id, seeded(i * 7919 + 31), which, (y) => {
          const k = { ...save.look(y) };
          // As one who has done the drills: a cool engine, and a tail that hangs still.
          if (y.heat > 0.85) wait = true;
          if (y.heat < 0.3) wait = false;
          if (wait || Math.abs(y.tail) > 0.1) k.engine = false;
          return k;
        });
        if (process.env.SHOW) console.log(id, i, which, JSON.stringify(r));
        if (!r.passed || !r.surprised) bad.push(`${i} ${which}: ${JSON.stringify(r)}`);
      }
      expect(bad).toEqual([]);
    }, 60_000);
    it(`${id}: who does nothing does not`, () => expect(flyHerTry(id, seeded(5), 0, () => NO_HANDS, 600).passed).toBe(false));
  }
  it('who comes in too fast hears of it, and one who turns the Ox round too', () => {
    expect(flyHerTry('ox', seeded(31), 1, () => NO_HANDS, 600).mistakes.join()).toContain('too fast to be caught');
    const r = flyHerTry('ox', seeded(31), 0, (y, seen) => {
      if (!y.flipping && seen.cross > 90) y.flip();
      return { ...NO_HANDS, engine: seen.cross < 20 };
    }, 200);
    expect(r.mistakes.join()).toContain('Turned the ship round');
  });
});
