import { expect, it } from 'vitest';
import { halfHour, plan } from './crowdWorld';

it('the crowd leaves nobody stuck, in a wall or lost, with the first shuttle, from noon', () => {
  halfHour(plan, 1, 12);
  expect.assertions(3);
}, 60000);
