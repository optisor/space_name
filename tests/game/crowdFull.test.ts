import { expect, it } from 'vitest';
import { halfHour, full } from './crowdWorld';

it('the crowd leaves nobody stuck, in a wall or lost, with a full bay, from noon', () => {
  halfHour(full(), 2, 12);
  expect.assertions(3);
}, 60000);
