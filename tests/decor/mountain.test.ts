import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { KIND } from '../../src/decor/kinds';
import {
  CRAGGY, FAMILY_OF, FLAT, LAYERED, STEEP, VOLCANIC, cellLook, familyAt, mountainsNear, newLook, type Family, type Inside,
} from '../../src/decor/mountain';
import { ANGULAR, BLOCK, CINDER, FIN, LEDGE, RIB, ROUNDED, SLABS } from '../../src/decor/themes';
import { REGOLITH, TALUS } from '../../src/geology/materials';
import type { Landform, LandformId } from '../../src/landforms/types';

import { atFaultFoot } from '../../src/decor/mountain';
import { faultFoot } from '../../src/landforms/tectonic';

const M = T.decor.mountain, B = T.decor.boulders;
const lf = (id: LandformId, x = 0, z = 0, radius = 300): Landform => ({ id, x, z, radius, size: 100, angle: 0, seed: 1, data: [] });
/** Inside within half its radius of its middle. */
const half: Inside = (l, x, z) => Math.hypot(x - l.x, z - l.z) < l.radius / 2;
const at = (fam: Family, material: number, slope: number, crest: boolean) => ({ ...cellLook(fam, material, slope, crest, newLook()) });

describe('mountain ground (mountain decor design, 2)', () => {
  it('sorts the mountain landforms into three kinds and leaves the rest out', () => {
    expect(FAMILY_OF).toEqual({
      ridges: CRAGGY, doubleRidge: CRAGGY, blades: CRAGGY, spires: CRAGGY, volcano: VOLCANIC, caldera: VOLCANIC,
      mesas: LAYERED, plateau: LAYERED, faultCliff: LAYERED,
    });
  });

  it('keeps the mountain landforms that can reach a square, its foot reach included', () => {
    const all = [lf('volcano', 1000, 1000), lf('crater', 1000, 1000), lf('ridges', 2000, 2000), lf('mesas', 1330, 1000), lf('plateau', 1340, 1000)];
    expect(mountainsNear(all, 1010, 1010, 10).map((l) => l.id)).toEqual(['volcano', 'mesas']);
  });

  it('is the last mountain landform the cell is inside, whatever its slope', () => {
    const v = lf('volcano'), s = lf('spires'), p = lf('plateau');
    expect(familyAt([v], 10, 0, 5, REGOLITH, 0, 0, half)).toBe(VOLCANIC);
    expect(familyAt([v, s], 10, 0, 5, REGOLITH, 0, 0, half)).toBe(CRAGGY);
    expect(familyAt([s, p], 10, 0, 5, REGOLITH, 0, 0, half)).toBe(LAYERED);
  });

  it('counts any ground of 25° or more, and talus, as steep', () => {
    expect(familyAt([], 0, 0, 24.9, REGOLITH, 0, 0, half)).toBe(FLAT);
    expect(familyAt([], 0, 0, M.steep, REGOLITH, 0, 0, half)).toBe(STEEP);
    expect(familyAt([], 0, 0, 10, TALUS, 0, 0, half)).toBe(STEEP);
    expect(familyAt([lf('volcano')], 200, 0, 10, REGOLITH, 0, 0, half)).toBe(FLAT);
  });

  it('gives steep ground and talus the mountain 15 m uphill of it: a fault cliff\'s foot is the cliff\'s', () => {
    const c = lf('faultCliff');
    // 160 m from its middle: outside; 15 m toward it: inside.
    expect(familyAt([c], 160, 0, 30, REGOLITH, -M.foot, 0, half)).toBe(LAYERED);
    expect(familyAt([c], 160, 0, 10, TALUS, -M.foot, 0, half)).toBe(LAYERED);
    expect(familyAt([c], 160, 0, 10, REGOLITH, -M.foot, 0, half)).toBe(FLAT);
    expect(familyAt([c], 160, 0, 30, REGOLITH, M.foot, 0, half)).toBe(STEEP);
  });

  it('asks the landform itself by default', () => {
    // A volcano is inside its whole circle.
    expect(familyAt([lf('volcano', 0, 0, 300)], 250, 0, 5, REGOLITH, 0, 0)).toBe(VOLCANIC);
  });
});

describe('the look of mountain ground (mountain decor design, 3)', () => {
  it('leaves open ground as it was', () => {
    expect(at(FLAT, REGOLITH, 10, false)).toEqual({
      kind: KIND.rock, rockTheme: -1, smallTheme: -1, thick: 1, boulderTheme: -1, bury: B.bury, boulderLo: 1, crags: 0, cragThemes: [FIN, RIB],
    });
  });

  it('covers volcanoes in lava bombs, cinder in the small pass, and nothing else', () => {
    const l = at(VOLCANIC, TALUS, 35, true);
    expect([l.kind, l.rockTheme, l.smallTheme, l.boulderTheme, l.thick, l.crags, l.boulderLo]).toEqual([KIND.bomb, -1, CINDER, -1, 1, 0, 1]);
  });

  it('gives steep ground angular scree, thicker the steeper, and crags', () => {
    const lo = at(STEEP, REGOLITH, 25, false), hi = at(STEEP, REGOLITH, 50, false);
    expect([lo.kind, lo.rockTheme, lo.smallTheme, lo.boulderTheme]).toEqual([KIND.rock, ANGULAR, ANGULAR, ANGULAR]);
    expect(lo.thick).toBeCloseTo(0.75, 6);
    expect(hi.thick).toBeCloseTo(1.25, 6);
    expect(lo.crags).toBe(M.crag);
    expect(lo.cragThemes).toEqual([FIN, RIB]);
    expect(at(CRAGGY, REGOLITH, 30, false).crags).toBe(M.crag * M.craggy);
    expect(at(STEEP, REGOLITH, 24, false).crags).toBe(0);
    // Mountain cells flatter than the steep limit keep today's count of small rocks.
    expect(at(STEEP, TALUS, 20, false).thick).toBe(1);
  });

  it('perches big rounded boulders on crests, barely buried', () => {
    const l = at(STEEP, REGOLITH, 30, true);
    expect([l.boulderTheme, l.boulderLo, l.crags]).toEqual([ROUNDED, M.perch, 0]);
    expect(l.bury).toEqual(M.perchBury);
  });

  it('piles angular blocks on talus, with fallen blocks under layered mountains', () => {
    const s = at(CRAGGY, TALUS, 30, false), l = at(LAYERED, TALUS, 30, false);
    expect([s.boulderTheme, s.crags]).toEqual([ANGULAR, 0]);
    expect(s.bury).toEqual(M.talusBury);
    expect([l.rockTheme, l.boulderTheme, l.crags]).toEqual([SLABS, ANGULAR, M.fallen]);
    expect(l.cragThemes).toEqual([BLOCK, BLOCK]);
  });

  it('lays layered mountains in slabs, ledges and cap blocks', () => {
    const side = at(LAYERED, REGOLITH, 30, false), top = at(LAYERED, REGOLITH, 30, true);
    expect([side.rockTheme, side.smallTheme, side.boulderTheme, side.crags]).toEqual([SLABS, SLABS, SLABS, M.crag]);
    expect(side.cragThemes).toEqual([LEDGE, BLOCK]);
    expect([top.boulderTheme, top.crags]).toEqual([SLABS, M.crag]);
    expect(top.cragThemes).toEqual([BLOCK, BLOCK]);
  });
});

describe('the foot of a fault cliff (mountain decor design, 3)', () => {
  // Strike along x through the origin, 400 m long, a 10 m face centred on the trace; the dropped side is +z.
  const trace = Array.from({ length: 26 }, () => 0);
  const cliff: Landform = { ...lf('faultCliff', 0, 0, 300), data: [0, 0, 0, 200, 1, 10, -200, ...trace] };

  it('measures metres out from the face on the dropped side', () => {
    expect(faultFoot(cliff, 0, 5 + 5)).toBeCloseTo(5, 6);
    expect(faultFoot(cliff, 0, -5)).toBeLessThan(0);
    // Past the tip the taper is gone.
    expect(faultFoot(cliff, 250, 10)).toBeNaN();
  });

  it('is the foot within cliffFoot of the face on the dropped side, and nowhere else', () => {
    expect(M.cliffFoot).toBe(15);
    expect(atFaultFoot([cliff], 0, 5 + 5)).toBe(true);
    expect(atFaultFoot([cliff], 0, 5 + 20)).toBe(false);
    expect(atFaultFoot([cliff], 0, -5)).toBe(false);
    expect(atFaultFoot([lf('volcano')], 0, 10)).toBe(false);
  });
});
