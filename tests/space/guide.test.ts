import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Autopilot, cruiseOf, need, NO_FUEL, ON_COURSE, type Need } from '../../src/space/guide';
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
  it('keeps pushing her off until she falls at half the speed it began at, though her way no longer ends there', () => {
    const y = under('ice-1005'), m = bodyOf(y.bodies, 'moon-1001')!, out = new THREE.Vector3(1, 0, 0), held: Need = { dir: new THREE.Vector3(), size: 0 };
    posAt(m, y.time, y.p).addScaledVector(out, m.R * 3);
    const falling = (speed: number) => velAt(m, y.time, y.v).addScaledVector(out, -speed);
    y.way.hit = m;
    y.way.hitIn = T.voyage.danger - 1;
    falling(1);
    need(y, cruiseOf(y, 'fast'), held);
    expect(held.off).toBe(m);
    y.way.hit = null;
    // A speed it would not have begun at.
    falling(0.5);
    expect(need(y, cruiseOf(y, 'fast'), held).dir.dot(out)).toBeGreaterThan(0.99);
    expect(need(y, cruiseOf(y, 'fast')).dir.dot(out)).toBeLessThan(0.99);
    falling(0.2);
    need(y, cruiseOf(y, 'fast'), held);
    expect(held.off).toBeNull();
  });
  it('turns from the world it is pushing her off to another her way now ends on', () => {
    const y = under('ice-1005'), m = bodyOf(y.bodies, 'moon-1001')!, held: Need = { dir: new THREE.Vector3(), size: 0, off: bodyOf(y.bodies, 'storm-1002') };
    const out = new THREE.Vector3(1, 0, 0);
    posAt(m, y.time, y.p).addScaledVector(out, m.R * 3);
    // Still falling towards the first fast enough to keep it held.
    const first = posAt(held.off!, y.time, new THREE.Vector3()).sub(y.p).normalize();
    // Across the way to the moon, so that the fall on the moon stays as it is made.
    velAt(m, y.time, y.v).addScaledVector(out, -1).addScaledVector(first.addScaledVector(out, -first.dot(out)).normalize(), 30);
    // Held, while nothing else is in her way.
    need(y, cruiseOf(y, 'fast'), held);
    expect(held.off!.id).toBe('storm-1002');
    y.way.hit = m;
    y.way.hitIn = T.voyage.danger - 1;
    need(y, cruiseOf(y, 'fast'), held);
    expect(held.off).toBe(m);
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

describe('the autopilot where there is nothing to fly, or nothing to fly it with', () => {
  const orbiting = (world: string, cargo: number, fuel?: number): Voyage => {
    const y = new Voyage([], () => cargo, 3000);
    y.place(world);
    if (fuel !== undefined) y.fuel = fuel;
    return y;
  };

  it('keeps her whole off the dock with the station as the target', () => {
    const y = under('station'), a = new Autopilot('fast');
    const n = need(y, cruiseOf(y, 'fast'));
    expect([n.size, ...n.dir.toArray()]).toEqual([0, 0, 0, 0]);
    for (let i = 0; i < 200; i++) y.step(0.05, a.look(y));
    expect([...y.p.toArray(), ...y.q.toArray()].every(Number.isFinite)).toBe(true);
  });

  it.each([undefined, 60])('stays round the world that is the target for an hour, not burning the tank away (tank %s)', (fuel) => {
    const y = orbiting('moon-1001', 0, fuel), a = new Autopilot('save');
    y.setTarget(bodyOf(y.bodies, 'moon-1001')!);
    expect(a.refuse(y)).toBe('She is already there');
    y.leave();
    expect(a.refuse(y)).toBe('She is already there');
    const tank = y.fuel;
    let hit = '';
    for (let t = 0; t < 3600 && !hit; t += 0.1) {
      // Just off it, she is there: nothing to push.
      if (t < 500) expect(a.look(y)).toMatchObject({ engine: false, pitch: 0, yaw: 0 });
      if (y.step(0.1, a.look(y))?.kind === 'hit') hit = 'hit';
    }
    // The giant draws her off in time, and it brings her back into orbit.
    expect([hit, y.at.id]).toEqual(['', 'moon-1001']);
    expect(tank - y.fuel).toBeLessThan(100);
  });

  it.each([['moon-1001', 60, 'save'], ['storm-1002', 60, 'save'], ['moon-1001', 30, 'fast']] as const)('will not leave %s for home with 400 t and %i t of fuel (%s)', (world, fuel, mode) => {
    const y = orbiting(world, 400, fuel);
    expect(new Autopilot(mode).refuse(y)).toBe(NO_FUEL);
    y.leave();
    expect(new Autopilot(mode).refuse(y)).toBe(NO_FUEL);
  });

  it('asks nothing of an engine with an empty tank', () => {
    const y = under();
    velAt(y.target, y.time, y.v);
    const full = need(y, cruiseOf(y, 'fast')).size;
    y.fuel = 0;
    const n = need(y, cruiseOf(y, 'fast'));
    expect(Number.isFinite(n.size)).toBe(true);
    // No braking curve without an engine, so no speed she could not lose.
    expect(n.size).toBeLessThan(full / 2);
  });
});

describe('the fuel the autopilot asks for on the long way from a world made since', () => {
  // With 335 t, which it once took for enough, she ran dry here and fell onto another world with nobody flying.
  it('is enough to fly home on, from just over the least it starts with', () => {
    const y = new Voyage(['ice-2003', 'storm-2010', 'giant-2005', 'asteroid-2011'], () => T.voyage.hold / 1000, 9000), a = new Autopilot('fast');
    y.place('storm-2010');
    y.fuel = 335;
    expect(a.refuse(y)).toBe(NO_FUEL);
    while (a.refuse(y) && y.fuel < y.frame.tank) y.fuel += 1;
    expect(a.refuse(y)).toBeNull();
    y.fuel *= 1.01;
    y.leave();
    const t0 = y.time;
    let hit = '';
    while (y.mode === 'fly' && !hit && y.fuel > 0 && y.time - t0 < 5400) if (y.step(0.1, a.look(y))?.kind === 'hit') hit = 'hit';
    expect([hit, y.mode, y.at.id, y.fuel > 0]).toEqual(['', 'arrive', 'station', true]);
  });
});
