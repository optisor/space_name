import type { PlanetType } from '../../src/data/planetTypes';
import { BASALT, INTRUSION } from '../../src/geology/materials';
import type { Landform, LandformId, LandformModule } from '../../src/landforms/types';

const one = (id: string, x: number, z: number, radius: number, size: number): Landform =>
  ({ id: id as LandformId, x, z, radius, size, angle: 0, seed: 1, data: [] });
const d = (l: Landform, x: number, z: number) => Math.hypot(x - l.x, z - l.z);
const dome = (l: Landform, x: number, z: number) => {
  const q = d(l, x, z) / l.radius;
  return q < 1 ? l.size * (1 - q * q) ** 2 : 0;
};

/** A basalt cone in the middle, with an intrusion pipe down its centre. */
export const testBuilt: LandformModule = {
  id: 'testBuilt' as LandformId, name: 'Test cone', kind: 'built',
  place: (ctx) => [one('testBuilt', ctx.base.size * 0.5, ctx.base.size * 0.5, 100, 60)],
  height: (l, x, z, h) => h + l.size * Math.max(0, 1 - d(l, x, z) / l.radius),
  fill: (l, x, z) => (d(l, x, z) < l.radius ? BASALT : 0),
  cell: (l, x, _y, z, _c, out) => {
    if (d(l, x, z) < 6) out.material = INTRUSION;
  },
  noPads: (l, x, z) => d(l, x, z) < l.radius,
  inside: (l, x, z) => d(l, x, z) < l.radius,
};

/** A dome a quarter of the way in, lifting the layers with it. */
export const testRaised: LandformModule = {
  id: 'testRaised' as LandformId, name: 'Test dome', kind: 'raised',
  place: (ctx) => [one('testRaised', ctx.base.size * 0.25, ctx.base.size * 0.25, 120, 40)],
  height: (l, x, z, h) => h + dome(l, x, z),
  uplift: dome,
  inside: (l, x, z) => d(l, x, z) < l.radius,
};

/** A pit three quarters of the way in. */
export const testCut: LandformModule = {
  id: 'testCut' as LandformId, name: 'Test pit', kind: 'cut',
  place: (ctx) => [one('testCut', ctx.base.size * 0.75, ctx.base.size * 0.75, 80, 30)],
  height: (l, x, z, h) => {
    const q = d(l, x, z) / l.radius;
    return q < 1 ? h - l.size * (1 - q * q) : h;
  },
  inside: (l, x, z) => d(l, x, z) < l.radius,
};

export const testModules = [testBuilt, testRaised, testCut];

/** A copy of a real type with the three test landforms and the given relief. */
export function testType(base: PlanetType, relief: [number, number] | null): PlanetType {
  const landforms = relief ? ({ testBuilt: 1, testRaised: 1, testCut: 1 } as PlanetType['landforms']) : {};
  return { ...base, relief, landforms };
}
