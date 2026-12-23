import { describe, expect, it } from 'vitest';
import { HIT_PX, MAP_PX, dotAt, zoneAt } from '../../src/game/zoneMap';
import type { LandingArea } from '../../src/planetgen/landing';

const areas: LandingArea[] = [
  { id: 'la-0', name: 'Ridge', x: 900, z: 500, y: 0, radius: 10, difficulty: 2 },
  { id: 'la-1', name: 'Basin', x: 450, z: 520, y: 0, radius: 10, difficulty: 0 },
  { id: 'la-2', name: 'Mesa', x: 100, z: 100, y: 0, radius: 10, difficulty: 0 },
];

describe('the zone map helpers (back and landing design, 4)', () => {
  it('puts a dot where its zone is, x right and z down', () => {
    expect(dotAt(areas[2], 1000, MAP_PX)).toEqual({ x: 42, y: 42 });
    expect(dotAt(areas[0], 1000, MAP_PX)).toEqual({ x: 378, y: 210 });
  });

  it('finds the nearest dot within reach, and none further off', () => {
    expect(zoneAt(areas, 1000, MAP_PX, 50, 40)).toBe(2);
    expect(zoneAt(areas, 1000, MAP_PX, 42 + HIT_PX + 1, 42)).toBe(-1);
    expect(zoneAt([{ x: 0, z: 0 }, { x: 20, z: 0 }], MAP_PX, MAP_PX, 12, 0)).toBe(1);
  });
});
