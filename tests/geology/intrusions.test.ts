import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { bowlDepth, makeCraters } from '../../src/geology/craters';
import {
  ageFrac, dikeHalf, intrusionAt, intrusionMaterial, makeIntrusions, newIntrusionColumn, newIntrusionHit, prepareIntrusions, suitesFor,
  type Dike, type Pluton, type Sill,
} from '../../src/geology/intrusions';
import { CRYO_ICE, DOLERITE, GABBRO, INTRUSION, LEUCOGRANITE, PERIDOTITE } from '../../src/geology/materials';
import { geologyParams } from '../../src/geology/params';
import { makeFaults, segmentFrame, traceOffset } from '../../src/geology/structure';

const pluton: Pluton = { kind: 'pluton', x: 0, y: -200, z: 0, rx: 100, ry: 80, rz: 100, suite: 'mafic', seed: 3 };
const dike: Dike = {
  kind: 'dike', x: 500, z: 0, strike: 0, half: 200, width: 3, dip: Math.PI / 2, top: 0, bottom: -400, bend: 0, wave: 200,
  suite: 'mafic', group: 0, follows: -1, seed: 4,
};
const sill: Sill = { kind: 'sill', x: -500, z: 0, radius: 100, layer: 0, half: 5, suite: 'mafic', seed: 5 };
const bounds = new Float64Array([-50]);

function at(list: (Pluton | Dike | Sill)[], x: number, y: number, z: number, yr = y) {
  const col = newIntrusionColumn(list.length);
  prepareIntrusions(list, x, z, col);
  return intrusionAt(list, col, x, y, z, yr, bounds, newIntrusionHit());
}

describe('suites', () => {
  it('follow the planet parameters', () => {
    const moon = geologyParams(1, PLANET_TYPES.moon);
    expect(suitesFor(moon)).toEqual(['mafic']);
    expect(suitesFor(geologyParams(1, PLANET_TYPES.ice))).toEqual(['cryo']);
    const storm = { ...geologyParams(1, PLANET_TYPES.storm), tectonics: 0.5, volcanism: 0.3 };
    expect(suitesFor(storm)).toEqual(['mafic', 'arc', 'sType']);
    expect(suitesFor({ ...storm, volcanism: 0.1 })).toEqual(['mafic', 'sType']);
    expect(suitesFor({ ...storm, water: 'none' })).toEqual(['mafic', 'arc']);
  });
  it('make the first pluton on an arc world an arc stock, deeper on younger worlds', () => {
    const young = { ...geologyParams(2, PLANET_TYPES.giant), age: 1, volcanism: 0.9 };
    const old = { ...young, age: 4 };
    const a = makeIntrusions(young, 2, 4000, 8, 0, 50, -600)[0] as Pluton;
    const b = makeIntrusions(old, 2, 4000, 8, 0, 50, -600)[0] as Pluton;
    expect(a.suite).toBe('arc');
    expect(a.y + a.ry).toBeCloseTo(-600, 6);
    expect(b.y + b.ry).toBeCloseTo(-60, 6);
    expect(ageFrac(old)).toBe(1);
  });
});

describe('rock of each intrusion', () => {
  it('layers mafic plutons with peridotite in the lowest quarter', () => {
    expect(intrusionMaterial(pluton, -270)).toBe(PERIDOTITE);
    expect(intrusionMaterial(pluton, -230)).toBe(GABBRO);
    expect(intrusionMaterial({ ...pluton, suite: 'arc' }, -200)).toBe(INTRUSION);
    expect(intrusionMaterial({ ...pluton, suite: 'sType' }, -200)).toBe(LEUCOGRANITE);
    expect(intrusionMaterial(dike, 0)).toBe(DOLERITE);
    expect(intrusionMaterial({ ...dike, suite: 'sType' }, 0)).toBe(LEUCOGRANITE);
    expect(intrusionMaterial({ ...sill, suite: 'cryo' }, 0)).toBe(CRYO_ICE);
  });
});

describe('dikes', () => {
  it('pinch and swell, and taper to nothing at their tips', () => {
    let lo = Infinity, hi = 0;
    for (const y of [-60, -150, -300]) {
      for (let u = -150; u <= 150; u += 2) {
        const w = dikeHalf(dike, u, y) / Math.sqrt(1 - (u / dike.half) ** 2);
        lo = Math.min(lo, w);
        hi = Math.max(hi, w);
      }
    }
    expect(hi / lo).toBeGreaterThanOrEqual(1.8);
    expect(dikeHalf(dike, 200, -100)).toBe(0);
    expect(dikeHalf(dike, -200, -100)).toBe(0);
  });
  it('are found inside where the sheet is thick and not past their tips', () => {
    expect(at([dike], 500, -100, 0).inside).toBe(0);
    expect(at([dike], 500 + 230, -100, 0).inside).toBe(-1);
    expect(at([dike], 500, 20, 0).inside).toBe(-1);
    expect(at([dike], 500, -100, 40).dist).toBeGreaterThan(30);
  });
  it('that follow a fault lie near its trace and along its strike', () => {
    const p = { ...geologyParams(7, PLANET_TYPES.giant), volcanism: 1, tectonics: 0.9 };
    const faults = makeFaults(p, 7, 4000, 0);
    let followed = 0;
    for (let seed = 1; seed < 6; seed++) {
      const list = makeIntrusions(p, seed, 4000, 8, 0, 50, -600, faults).filter((i): i is Dike => i.kind === 'dike' && i.follows >= 0);
      const groups = new Map<number, Dike[]>();
      for (const d of list) groups.set(d.group, [...(groups.get(d.group) ?? []), d]);
      for (const g of groups.values()) {
        followed++;
        const f = faults[g[0].follows];
        const x = g.reduce((s, d) => s + d.x, 0) / g.length, z = g.reduce((s, d) => s + d.z, 0) / g.length;
        const [u, v] = segmentFrame(f, x, z);
        expect(Math.abs(v - traceOffset(f, u))).toBeLessThanOrEqual(60 + 1e-6);
        const turn = Math.abs(((g[0].strike - f.strike) % Math.PI + Math.PI * 1.5) % Math.PI - Math.PI / 2);
        expect(turn).toBeLessThanOrEqual(0.175 + 1e-9);
      }
    }
    expect(followed).toBeGreaterThan(0);
  });
});

describe('plutons and sills', () => {
  it('find the inside of a pluton and the distance outside it', () => {
    expect(at([pluton], 0, -200, 0).inside).toBe(0);
    const far = at([pluton], 0, -200, 300);
    expect(far.inside).toBe(-1);
    expect(far.nearest).toBe(0);
    expect(far.dist).toBeGreaterThan(150);
    expect(far.dist).toBeLessThan(250);
  });
  it('place a sill on a layer boundary, in restored height, with a ragged edge', () => {
    expect(at([sill], -500, 999, 0, -52).inside).toBe(0);
    expect(at([sill], -500, 999, 0, -70).dist).toBeCloseTo(15, 6);
    expect(at([sill], -500 + 140, 999, 0, -50).inside).toBe(-1);
  });
  it('are deterministic and absent without volcanism', () => {
    expect(makeIntrusions(geologyParams(2, PLANET_TYPES.asteroid), 2, 4000, 3, -50, 50, -600)).toEqual([]);
    const p = geologyParams(9, PLANET_TYPES.giant);
    expect(makeIntrusions(p, 9, 4000, 8, -50, 50, -600)).toEqual(makeIntrusions(p, 9, 4000, 8, -50, 50, -600));
  });
});

describe('craters', () => {
  it('appear with impacts and hold a breccia bowl deepest at the centre', () => {
    const p = geologyParams(5, PLANET_TYPES.moon);
    const c = makeCraters(p, 5, 4000)[0];
    expect(bowlDepth([c], c.x, c.z)).toBeCloseTo(c.radius * 0.35, 6);
    expect(makeCraters({ ...p, impacts: 0 }, 5, 4000)).toEqual([]);
  });
});

describe('far dike distance', () => {
  it('never lets a dike far across strike count as nearer than a closer pluton', () => {
    // 65 m past the dike's tip along strike, but 600 m across it; the pluton's surface is 72 m away.
    const far: Dike = { ...dike, x: 0, z: 600, half: 125 };
    const hit = at([pluton, far], 190, -200, 0);
    expect(hit.nearest).toBe(0);
    expect(hit.dist).toBeCloseTo(72, 6);
  });
});
