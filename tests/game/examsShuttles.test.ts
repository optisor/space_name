import { describe, expect, it } from 'vitest';
import { EXAM_PLACES } from '../../src/data/examPlaces';
import { landerTry } from '../../src/data/exams';
import { SHIP_IDS } from '../../src/data/ships';
import { flyTry, seeded, there } from './examFlights';

const TRIES = Array.from({ length: 8 }, (_, i) => i);
describe.skipIf(!there)('the shuttles\' exams over their real land', () => {
  for (const id of SHIP_IDS) {
    it.concurrent(`${id}: a good pilot passes it in every place, whatever the surprise`, async () => {
      const bad: string[] = [];
      for (const i of TRIES) for (const which of [0, 1]) {
        const r = await flyTry(landerTry(id, seeded(i * 7919 + 31), which));
        if (process.env.SHOW) console.log(id, i, which, JSON.stringify(r));
        if (!r.passed || !r.surprised) bad.push(`${i} ${which}: ${JSON.stringify(r)}`);
      }
      expect(bad).toEqual([]);
    }, 60_000);
    it(`${id}: who does nothing does not`, async () => expect((await flyTry(landerTry(id, seeded(5), 0), false, 120)).passed).toBe(false));
  }
  it('is another flight each time', () => {
    for (const id of SHIP_IDS) expect(new Set(TRIES.map((i) => JSON.stringify(landerTry(id, seeded(i * 7919 + 31)).from.at))).size, id).toBeGreaterThan(2);
    for (const l of Object.values(EXAM_PLACES)) expect(l.length).toBeGreaterThan(5);
  });
});
