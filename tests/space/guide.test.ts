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

describe('the autopilot keeps her off the worlds', () => {
  // Trips on which the guide once flew her into one.
  it.each([['fast', 'station', 'giant-7', 0, 0], ['fast', 'station', 'storm-8', 0, 9000], ['save', 'storm-8', 'station', T.voyage.hold / 1000, 0]] as const)('%s, %s to %s with %i t at %i s', (mode, from, id, cargo, t) => {
    let load = 0;
    const y = new Voyage([], () => load, t), a = new Autopilot(mode);
    // The way home starts where the way out ended.
    for (const to of from === 'station' ? [id] : [from, id]) {
      load = to === id ? cargo : 0;
      y.setTarget(bodyOf(y.bodies, to)!);
      y.leave();
      const t0 = y.time;
      let hit = '';
      while (y.mode === 'fly' && !hit && y.time - t0 < 2400) {
        const e = y.step(0.05, a.look(y));
        if (e?.kind === 'hit') hit = e.at.id;
      }
      expect([hit, y.mode, y.at.id]).toEqual(['', 'arrive', to]);
      while ((y.mode as string) === 'arrive') y.step(0.5, a.look(y));
    }
  });
});

describe('the push she needs when her way ends on a world', () => {
  it('points out from it and along her way when she can hardly still stop, until the end is far off', () => {
    const y = under('ice-1005'), m = bodyOf(y.bodies, 'moon-1001')!, out = new THREE.Vector3(1, 0, 0), along = new THREE.Vector3(0, 0, 1);
    posAt(m, y.time, y.p).addScaledVector(out, m.R * 3);
    velAt(m, y.time, y.v).addScaledVector(out, -1).addScaledVector(along, 0.3);
    const usual = need(y, cruiseOf(y, 'fast'));
    y.way.hit = m;
    y.way.hitIn = T.voyage.danger - 1;
    const n = need(y, cruiseOf(y, 'fast'));
    expect(n.dir.dot(out)).toBeGreaterThan(0.8);
    expect(n.dir.dot(along)).toBeGreaterThan(0.2);
    expect(n.size).toBeGreaterThan(ON_COURSE);
    expect(n.dir.length()).toBeCloseTo(1, 9);
    y.way.hitIn = T.voyage.danger + 1;
    expect(need(y, cruiseOf(y, 'fast')).dir.distanceTo(usual.dir)).toBeLessThan(1e-9);
  });
  it('leaves a push that is big enough to show while she can easily stop, and shows one when there is none', () => {
    const y = under('ice-1005'), m = bodyOf(y.bodies, 'moon-1001')!, out = new THREE.Vector3(1, 0, 0);
    posAt(m, y.time, y.p).addScaledVector(out, m.R * 3);
    velAt(m, y.time, y.v).addScaledVector(out, -0.1);
    const usual = need(y, cruiseOf(y, 'fast'));
    expect(usual.size).toBeGreaterThan(ON_COURSE);
    y.way.hit = m;
    y.way.hitIn = T.voyage.danger - 1;
    expect(need(y, cruiseOf(y, 'fast')).dir.distanceTo(usual.dir)).toBeLessThan(1e-9);
    // With nothing else to push, the way's end is still shown.
    y.way.hit = null;
    y.v.addScaledVector(usual.dir, usual.size);
    expect(need(y, cruiseOf(y, 'fast')).size).toBeLessThan(ON_COURSE);
    y.way.hit = m;
    const n = need(y, cruiseOf(y, 'fast'));
    expect(n.size).toBeGreaterThan(ON_COURSE);
    expect(n.dir.dot(out)).toBeGreaterThan(0);
  });
  it('leaves alone an approach to the target that she can still stop from, and not one she cannot', () => {
    const y = under(), m = y.target, out = new THREE.Vector3(1, 0, 0);
    posAt(m, y.time, y.p).addScaledVector(out, m.R * 4);
    y.way.hit = m;
    y.way.hitIn = T.voyage.danger - 1;
    velAt(m, y.time, y.v).addScaledVector(out, -0.5);
    expect(need(y, cruiseOf(y, 'fast')).dir.dot(out)).toBeLessThan(-0.99);
    velAt(m, y.time, y.v).addScaledVector(out, -1.5);
    expect(need(y, cruiseOf(y, 'fast')).dir.dot(out)).toBeGreaterThan(0.99);
  });
  it('does not go by the way ahead of an earlier flight', () => {
    const y = under();
    y.way.hit = bodyOf(y.bodies, 'moon-1001');
    y.way.hitIn = 1;
    y.place('station');
    y.leave();
    expect(y.way.hit).toBeNull();
  });
});
