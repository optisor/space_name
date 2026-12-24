import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Autopilot, cruiseOf, need, ON_COURSE } from '../../src/space/guide';
import { bodyOf, posAt, velAt } from '../../src/space/system';
import { Voyage } from '../../src/space/voyage';

const under = (target = 'moon-1001'): Voyage => {
  const y = new Voyage([], () => 0, 3000);
  y.setTarget(bodyOf(y.bodies, target)!);
  y.leave();
  return y;
};

describe('the push she needs', () => {
  it('points back along her way when she heads at the target too fast', () => {
    const y = under(), to = posAt(y.target, y.time, new THREE.Vector3()).sub(y.p).normalize();
    velAt(y.target, y.time, y.v).addScaledVector(to, 5);
    const n = need(y, cruiseOf(y, 'fast'));
    expect(n.dir.dot(to)).toBeLessThan(-0.99);
    expect(n.size).toBeGreaterThan(3);
  });
  it('points at the target when she is at rest far from it', () => {
    const y = under(), to = posAt(y.target, y.time, new THREE.Vector3()).sub(y.p).normalize();
    velAt(y.target, y.time, y.v);
    const n = need(y, cruiseOf(y, 'fast'));
    expect(n.dir.dot(to)).toBeGreaterThan(0.99);
    expect(n.size).toBeGreaterThan(ON_COURSE);
    expect(n.dir.length()).toBeCloseTo(1, 9);
  });
  it('lets her close fast or at half that, and slower on the way to the giant', () => {
    const y = under(), g = under('giant-1004');
    expect([cruiseOf(y, 'fast'), cruiseOf(y, 'save'), cruiseOf(g, 'fast'), cruiseOf(g, 'save')]).toEqual([1.6, 0.8, 0.7, 0.35]);
    expect(ON_COURSE).toBe(0.05);
  });
});

describe('the autopilot', () => {
  const fly = (mode: 'fast' | 'save', cargo: number, from: string, id: string) => {
    const y = new Voyage([], () => cargo, 3000), a = new Autopilot(mode);
    y.place(from);
    y.setTarget(bodyOf(y.bodies, id)!);
    y.leave();
    const t0 = y.time, tank = y.fuel;
    let hit = '';
    while (y.mode === 'fly' && !hit && y.time - t0 < 2400) {
      const e = y.step(0.05, a.look(y));
      if (e?.kind === 'hit') hit = e.at.id;
    }
    // Going into orbit or docking plays by itself; it fills the tank at the dock, so the fuel is read first.
    const burnt = tank - y.fuel, min = (y.time - t0) / 60;
    expect([hit, y.mode, y.at.id]).toEqual(['', 'arrive', id]);
    console.log(`${mode} ${from} → ${id}, ${cargo} t: ${min.toFixed(1)} min, ${burnt.toFixed(0)} t`);
    return { min, burnt };
  };

  it.each([['station', 'moon-1001', 0], ['moon-1001', 'station', T.voyage.hold / 1000]] as const)('saving fuel, flies %s to %s on less of it than fast, and takes longer', (from, to, cargo) => {
    const fast = fly('fast', cargo, from, to), save = fly('save', cargo, from, to);
    expect(save.burnt).toBeLessThan(fast.burnt);
    expect(save.min).toBeGreaterThan(fast.min);
  });
});
