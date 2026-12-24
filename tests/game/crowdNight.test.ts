import { expect, it } from 'vitest';
import { Crowd } from '../../src/game/crowd';
import { plan } from './crowdWorld';

it('the crowd goes home for the night', () => {
  const c = new Crowd(plan, 4);
  c.settle(20.5);
  for (let t = 0; t < 3.6 * 3600; t += 0.4) c.step(0.4, (20.5 + t / 3600) % 24, null);
  expect(c.people.filter((p) => p.out).length).toBeLessThan(45);
}, 60000);
