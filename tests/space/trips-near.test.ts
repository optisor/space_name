import { expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { bodyOf, makeBodies } from '../../src/space/system';
import { trip } from './pilot';

const B = makeBodies(), S = bodyOf(B, 'station')!;
it.each(['giant-1004', 'ice-1005', 'asteroid-1003', 'moon-1001'])('%s: out empty and home with a full hold, in time and on one tank', (id) => {
  const w = bodyOf(B, id)!, mins: number[] = [];
  for (let i = 0; i < 6; i++) {
    const out = trip(B, S, w, 0, i * 2300, T.voyage.cruise[0]), home = trip(B, w, S, T.voyage.hold / 1000, i * 2300 + 1500, T.voyage.cruise[0], T.voyage.fuel - out.burnt);
    expect(out.why).toBe('there');
    expect(home.why).toBe('there');
    mins.push(out.min, home.min);
  }
  mins.sort((a, b) => a - b);
  // Usually 5 to 10 minutes; less where the world happens to be near, a little more from behind the giant.
  expect(mins[6]).toBeLessThanOrEqual(10.5);
  expect(mins[11]).toBeLessThanOrEqual(15);
});
