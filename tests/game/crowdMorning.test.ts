import { expect, it } from 'vitest';
import { Crowd } from '../../src/game/crowd';
import { plan } from './crowdWorld';

it('the crowd is home at night, and comes out in the morning', () => {
  const c = new Crowd(plan, 4);
  c.settle(0.1);
  for (let t = 0; t < 9 * 3600; t += 0.4) c.step(0.4, (0.1 + t / 3600) % 24, null);
  expect(c.people.filter((p) => p.out).length).toBeGreaterThan(70);
  expect(c.isAt('mara', 'trade-counter')).toBe(true);
}, 60000);
