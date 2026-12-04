import { describe, expect, it } from 'vitest';
import type { PlanetData } from '../../src/planetgen/generate';
import { aimedPoint, selectionPoint } from '../../src/viewer/model';

const pt = (x: number, y: number, z: number) => ({ x, y, z });
const eye = { x: 0, y: 0, z: 0 };
const north = { x: 0, y: 0, z: -1 };

describe('aimedPoint', () => {
  it('picks the point closest to the line of sight', () => {
    expect(aimedPoint([pt(3, 0, -20), pt(0.5, 0, -30), pt(0, 0, 20)], eye, north, 80, 0.1)).toBe(1);
  });

  it('ignores points outside the angle or the distance', () => {
    expect(aimedPoint([pt(10, 0, -10)], eye, north, 80, 0.1)).toBe(-1);
    expect(aimedPoint([pt(0, 0, -90)], eye, north, 80, 0.1)).toBe(-1);
    expect(aimedPoint([], eye, north, 80, 0.1)).toBe(-1);
  });

  it('works looking up and down', () => {
    expect(aimedPoint([pt(0, -10, 0), pt(0, 10, 0)], eye, { x: 0, y: -1, z: 0 }, 80, 0.1)).toBe(0);
  });
});

describe('selectionPoint', () => {
  const p = { meta: { landingAreas: [{ id: 'la-0', x: 10, z: 20 }] } } as unknown as PlanetData;
  it('finds landing areas and points', () => {
    expect(selectionPoint(p, { kind: 'area', id: 'la-0' })).toEqual({ x: 10, z: 20 });
    expect(selectionPoint(p, { kind: 'area', id: 'nope' })).toBeNull();
    expect(selectionPoint(p, { kind: 'point', x: 5, z: 6 })).toEqual({ x: 5, z: 6 });
    expect(selectionPoint(p, null)).toBeNull();
  });
});
