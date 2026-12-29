import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { herFrame, NO_STEPS } from '../../src/data/prices';
import { HULL_IDS, HULLS, type HullId } from '../../src/data/ships';
import { NO_HANDS, Voyage, type Hands } from '../../src/space/voyage';

const DT = 1 / 60;
const out = (hull: HullId, cargo = 0): Voyage => {
  const y = new Voyage([], () => cargo, 3000, herFrame(NO_STEPS(), hull));
  y.leave();
  return y;
};
const hold = (y: Voyage, s: number, k: Partial<Hands>) => {
  for (let i = 0; i < Math.round(s * 60); i++) y.step(DT, { ...NO_HANDS, ...k });
};
/** km/s a second of these keys gives along her own axes. */
const gives = (y: Voyage, k: Partial<Hands>) => {
  const v = y.v.clone(), q = y.q.clone().invert();
  hold(y, 1, k);
  return y.v.clone().sub(v).applyQuaternion(q);
};
const nose = (y: Voyage) => new THREE.Vector3(0, 0, -1).applyQuaternion(y.q);

describe('how each mothership flies (ship looks design)', () => {
  it('only the first has no habit, and the others say theirs in a line', () => {
    for (const id of HULL_IDS) expect(HULLS[id].habit.line === '', id).toBe(id === 'standard');
  });
  it('the Ox brakes as hard as she pushes, but both are weak', () => {
    const y = out('ox'), a = gives(y, { engine: true }).z, b = gives(y, { back: true }).z;
    expect(b).toBeCloseTo(-a, 3);
    expect(-a).toBeLessThan(-gives(out('standard'), { engine: true }).z);
  });
  it('the Clipper’s engine is off after 8 s at full push, until she is half cool', () => {
    const y = out('clipper');
    hold(y, 7.8, { engine: true });
    expect([y.burning, y.hot]).toEqual([true, false]);
    hold(y, 0.5, { engine: true });
    expect([y.burning, y.hot]).toEqual([false, true]);
    hold(y, 3.4, { engine: true });
    expect(y.hot).toBe(false);
    hold(y, 10, {});
    expect(y.heat).toBe(0);
    expect(y.push).toBeGreaterThan(1.8 * out('standard').push);
  });
  it('the Freighter’s nose is pulled about after a turn, and is still in about 6 s', () => {
    const y = out('freighter');
    hold(y, 4, { yaw: 1 });
    hold(y, 1.8, {});
    let swing = 0;
    const at = nose(y);
    for (let i = 0; i < 300; i++) {
      hold(y, DT, {});
      swing = Math.max(swing, nose(y).angleTo(at));
    }
    expect(swing).toBeGreaterThan(0.03);
    const then = nose(y);
    hold(y, 5, {});
    expect(nose(y).angleTo(then)).toBeLessThan(0.02);
  });
  it('the Carrier slides sideways as she turns, and not else', () => {
    const slid = (id: HullId, yaw: number) => {
      const y = out(id), free = out(id);
      hold(y, 4, { yaw });
      hold(free, 4, {});
      return y.v.distanceTo(free.v);
    };
    expect(slid('carrier', 1)).toBeGreaterThan(0.006);
    expect(slid('carrier', 0)).toBe(0);
    expect(slid('standard', 1)).toBe(0);
  });
});
