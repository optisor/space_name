import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { geologyParams } from '../../src/geology/params';
import { temperatureAt } from '../../src/geology/temperature';

const p = geologyParams(3, PLANET_TYPES.giant);

describe('temperatureAt', () => {
  it('starts at the surface temperature and rises by the heat gradient per 100 m', () => {
    expect(temperatureAt(p, 0, Infinity)).toBeCloseTo(p.surfaceTemp, 6);
    expect(temperatureAt(p, 300, Infinity) - temperatureAt(p, 100, Infinity)).toBeCloseTo(2 * p.heatGradient, 6);
  });

  it('is hotter near an intrusion, by up to 40 °C, fading out at 60 m', () => {
    const far = temperatureAt(p, 200, Infinity);
    expect(temperatureAt(p, 200, 0) - far).toBeCloseTo(40, 6);
    expect(temperatureAt(p, 200, 30) - far).toBeCloseTo(20, 6);
    expect(temperatureAt(p, 200, 60)).toBeCloseTo(far, 6);
  });
});
