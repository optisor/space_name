import { describe, expect, it } from 'vitest';
import type { PlanetData } from '../../src/planetgen/generate';
import { resource } from '../../src/data/resources';
import { aimedPoint, commoditiesOf, depositSystems, selectionPoint, tierTonnes } from '../../src/viewer/model';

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

describe('commodities', () => {
  const p = { meta: { geology: { commodities: ['iron', 'titanium', 'moonglass'] } } } as unknown as PlanetData;
  it('reads the palette by slot and sums tonnes per value class', () => {
    const palette = commoditiesOf(p);
    expect(palette.map((d) => d.id)).toEqual(['iron', 'titanium', 'moonglass']);
    expect(palette[2]).toBe(resource('moonglass'));
    expect(tierTonnes(palette, [5, 7, 11])).toEqual([5, 7, 11]);
    expect(tierTonnes([resource('copper'), resource('nickel'), resource('water')], [1, 2, 4])).toEqual([4, 3, 0]);
  });
});

describe('depositSystems', () => {
  it('lists only the systems with a commodity found on the planet, and only their found commodities', () => {
    const dep = (kind: string, ores: string[]) => ({ kind, ores });
    const p = {
      meta: {
        geology: {
          commodities: ['copper', 'iron', 'nickel', 'pgm', 'chromium'],
          deposits: [dep('porphyry', ['copper']), dep('skarn', ['iron']), dep('nicu', ['nickel', 'pgm', 'chromium', 'iron'])],
        },
        stats: { oreTonnes: [500, 0, 0, 20, 30] },
      },
    } as unknown as PlanetData;
    expect(depositSystems(p).map((k) => [k.kind, k.ores])).toEqual([['porphyry', ['copper']], ['nicu', ['pgm', 'chromium']]]);
  });
});
