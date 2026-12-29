import { describe, expect, it } from 'vitest';
import { HER_DECKS } from '../../src/dash/motherships';
import { HULL_IDS } from '../../src/data/ships';
import { herFrame, NO_STEPS } from '../../src/data/prices';
import { HerTold } from '../../src/space/herDash';
import { cruiseOf, need } from '../../src/space/guide';
import { bodyOf } from '../../src/space/system';
import { Voyage } from '../../src/space/voyage';

const NONE = { engine: false, pitch: 0, yaw: 0, roll: 0, side: 0, up: 0, back: false };

describe.each(HULL_IDS)('the bridge of %s', (id) => {
  it('shows her whole way without a page, and never a number that is none', () => {
    const y = new Voyage([], () => 100, 3000, herFrame(NO_STEPS(), id)), d = HER_DECKS[id](), told = new HerTold(y);
    y.setTarget(bodyOf(y.bodies, 'moon-1001')!);
    y.leave();
    for (let i = 0; i < 120; i++) {
      y.step(1 / 30, { ...NONE, engine: true, yaw: i < 40 ? 1 : 0 });
      d.update(told.fill(1 / 30, y, 100, 1, null), 1 / 30);
    }
    const s = told.seen;
    expect(s.push).toBeGreaterThan(id === 'clipper' && s.hot ? 0 : 0.9);
    expect(s.left).toBeGreaterThan(0.9);
    expect(s.need.size).toBeGreaterThan(0);
    for (const v of [s.closing, s.speed, s.far, s.fuel, s.reach, s.weight, s.yaw, s.pitch]) expect(Number.isFinite(v)).toBe(true);
    d.light.updateMatrixWorld(true);
    d.light.traverse((o) => {
      for (const e of o.matrixWorld.elements) expect(Number.isFinite(e)).toBe(true);
    });
  });
});

describe('what her instruments are told', () => {
  it('turns to the left and up as the keys turn her, and the way that is left shrinks', () => {
    const y = new Voyage([], () => 0, 3000), told = new HerTold(y);
    y.leave();
    for (let i = 0; i < 60; i++) {
      y.step(1 / 30, { ...NONE, yaw: 1, pitch: 1 });
      told.fill(1 / 30, y, 0, 1, null);
    }
    expect(told.seen.yaw).toBeGreaterThan(0.05);
    expect(told.seen.pitch).toBeGreaterThan(0.05);
    const far = told.seen.far;
    y.p.multiplyScalar(1.01);
    expect(told.fill(1 / 30, y, 0, 1, null).far).not.toBe(far);
  });
  it('points to the push she needs, and nowhere once she is on course', () => {
    const y = new Voyage([], () => 0, 3000), told = new HerTold(y);
    y.leave();
    expect(told.fill(0, y, 0, 1, null).need.size).toBeGreaterThan(0);
    const n = need(y, cruiseOf(y, 'fast'));
    y.v.addScaledVector(n.dir, n.size);
    expect(told.fill(0, y, 0, 1, null).need.size).toBe(0);
  });
});
