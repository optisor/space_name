import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { TUNING as T } from '../../src/data/tuning';
import { bodyOf, orbitR, posAt, velAt } from '../../src/space/system';
import { NO_HANDS, Voyage, voyageRecord, type VoyageEvent } from '../../src/space/voyage';

const V = T.voyage, v3 = () => new THREE.Vector3();
const engine = { ...NO_HANDS, engine: true };
const run = (y: Voyage, s: number, dt = 0.05, k = NO_HANDS): VoyageEvent[] => {
  const out: VoyageEvent[] = [];
  for (let t = 0; t < s; t += dt) {
    const e = y.step(dt, k);
    if (e) out.push(e);
  }
  return out;
};
/** Puts her `far` km sunwards of a world, going at `speed` km/s towards it. */
const near = (y: Voyage, id: string, far: number, speed: number) => {
  const b = bodyOf(y.bodies, id)!;
  posAt(b, y.time, y.p).z -= far;
  velAt(b, y.time, y.v).z += speed;
  y.setTarget(b);
  return b;
};

/** Flying far from everything, with the moon as her target. */
const free = (): Voyage => {
  const y = new Voyage([], () => 0);
  y.leave();
  y.p.y += 1e5;
  return y;
};
const nose = (y: Voyage) => new THREE.Vector3(0, 0, -1).applyQuaternion(y.q);
/** Gives her `speed` km/s against the target, the way `way` points in her frame. */
const going = (y: Voyage, way: THREE.Vector3, speed = 0.1) => velAt(y.target, y.time, y.v).addScaledVector(way.clone().normalize().applyQuaternion(y.q), speed);
/** rad from her nose to the orange cross: against how she moves next to the target. */
const offCross = (y: Voyage) => nose(y).angleTo(velAt(y.target, y.time, v3()).sub(y.v));

describe('the mothership under way', () => {
  it('begins at the station with a full tank, and drifts off when she leaves, without being caught again', () => {
    const y = new Voyage([], () => 0, 100);
    expect([y.mode, y.at.id, y.fuel]).toEqual(['dock', 'station', V.fuel]);
    expect(y.step(1, NO_HANDS)).toBeNull();
    expect(y.time).toBe(100);
    y.leave();
    run(y, 20);
    expect(y.mode).toBe('fly');
    expect(y.time).toBeCloseTo(120, 0);
  });
  it('gets faster along her nose with the engine, burns for it, and less when loaded', () => {
    const gain = (cargo: number) => {
      const y = new Voyage([], () => cargo), was = v3();
      y.leave();
      was.copy(y.v);
      const nose = new THREE.Vector3(0, 0, -1).applyQuaternion(y.q);
      run(y, 10, 0.05, engine);
      expect(V.fuel - y.fuel).toBeCloseTo((10 * V.push) / V.exhaust, 0);
      return y.v.clone().sub(was).dot(nose);
    };
    expect(gain(0)).toBeGreaterThan(0.08);
    expect(gain(400)).toBeLessThan(gain(0) * 0.85);
  });
  it('does nothing with an empty tank, small pushes too', () => {
    const y = new Voyage([], () => 0), z = new Voyage([], () => 0);
    for (const k of [y, z]) {
      k.leave();
      k.fuel = 0;
    }
    run(y, 5, 0.05, { ...engine, side: 1 });
    run(z, 5);
    expect(y.p.distanceTo(z.p)).toBeLessThan(1e-9);
  });
  it('stops turning by herself when the key is let go', () => {
    const y = new Voyage([], () => 0);
    y.leave();
    run(y, 2, 0.05, { ...NO_HANDS, yaw: 1 });
    run(y, 4);
    const q = y.q.clone();
    run(y, 1);
    expect(q.angleTo(y.q)).toBeLessThan(1e-3);
  });
  it('goes into orbit by herself when near and slow, then stays round the world', () => {
    const y = new Voyage([], () => 0);
    y.leave();
    const b = near(y, 'moon-1001', 50, 0.1);
    const e = run(y, 40);
    expect(e).toEqual([{ kind: 'arrived', at: b }]);
    expect([y.mode, y.safe.at]).toEqual(['orbit', 'moon-1001']);
    expect(y.p.distanceTo(posAt(b, y.time, v3()))).toBeCloseTo(orbitR(b), 3);
    expect(y.target.id).toBe('station');
  });
  it('never dips into the world on her way into orbit', () => {
    for (const [x, z] of [[1, 0], [0, 1], [-0.7, 0.7]]) for (const id of ['giant-7', 'asteroid-1003', 'storm-8']) {
      const y = new Voyage([], () => 0);
      y.leave();
      const b = near(y, id, 0, 0);
      y.p.x += x * b.R * 1.15;
      y.p.z += z * b.R * 1.15;
      for (let t = 0; t < 12; t += 0.05) {
        y.step(0.05, NO_HANDS);
        expect(y.p.distanceTo(posAt(b, y.time, v3()))).toBeGreaterThan(b.R);
      }
      expect(y.mode).toBe('orbit');
    }
  });
  it('flies past when too fast, and says so', () => {
    const y = new Voyage([], () => 0);
    y.leave();
    near(y, 'moon-1001', 55, 1.2).cap;
    y.p.x += 30;
    const e = run(y, 60);
    expect(e.some((k) => k.kind === 'fast')).toBe(true);
    expect(y.mode).toBe('fly');
  });
  it('is lost on a world, and can go back to where she was safe', () => {
    const y = new Voyage([], () => 0);
    y.fuel = 500;
    y.place('ice-1005');
    y.leave();
    near(y, 'moon-1001', 40, 1.5);
    const e = run(y, 40).find((k) => k.kind === 'hit');
    expect(e).toMatchObject({ kind: 'hit', at: { id: 'moon-1001' } });
    y.back();
    expect([y.mode, y.at.id, y.fuel]).toEqual(['orbit', 'ice-1005', 500]);
  });
  it('docks by herself, the tank as it was; the tug brings her there from anywhere in 20 minutes, even off a way that ends on a world', () => {
    const y = new Voyage([], () => 0);
    y.leave();
    y.fuel = 100;
    near(y, 'station', 60, 0);
    run(y, 1);
    near(y, 'station', 10, 0.05);
    run(y, 20);
    expect([y.mode, y.fuel]).toEqual(['dock', 100]);
    y.leave();
    near(y, 'moon-1001', 200, 0);
    y.p.x += 60;
    y.fuel = 0;
    y.callTug();
    const t0 = y.time;
    y.warp = 16;
    for (let i = 0; i < 4000 && y.mode === 'fly'; i++) {
      y.warp = 16;
      y.step(0.05, NO_HANDS);
    }
    expect([y.mode, y.at.id, y.fuel, y.tug]).toEqual(['dock', 'station', 0, null]);
    expect(y.time - t0).toBeCloseTo(V.tug, -1);
  });
  it('runs the clock faster only while she drifts, and back to normal before she must brake', () => {
    const y = new Voyage([], () => 0);
    y.leave();
    near(y, 'moon-1001', 300, 1);
    y.faster();
    y.faster();
    expect(y.warp).toBe(16);
    let slow = Infinity;
    for (let i = 0; i < 4000 && y.mode === 'fly' && slow === Infinity; i++) if (y.step(0.05, NO_HANDS)?.kind === 'slow') slow = y.closing().brake;
    expect(y.warp).toBe(1);
    expect(slow).toBeGreaterThan(20);
    y.faster();
    y.step(0.05, engine);
    expect(y.warp).toBe(1);
  });
  it('comes back from a save where she was, and an older journey begins at its world or the station', () => {
    const y = new Voyage([], () => 10, 50);
    y.leave();
    run(y, 30, 0.05, engine);
    const r = voyageRecord(JSON.parse(JSON.stringify(y.toRecord()))), z = new Voyage([], () => 10);
    z.load(r, y.time, null);
    run(y, 20);
    run(z, 20);
    expect(z.p.distanceTo(y.p)).toBeLessThan(0.01);
    expect(z.fuel).toBeCloseTo(y.fuel, 6);
    z.load(null, 9, 'storm-1002');
    expect([z.mode, z.at.id, z.time]).toEqual(['orbit', 'storm-1002', 9]);
    z.load(null, 9, null);
    expect(z.mode).toBe('dock');
    expect(() => voyageRecord({ ...r, fuel: 1e9 })).toThrow();
    expect(() => voyageRecord({ ...r, p: [1, 2, null] })).toThrow();
  });
  it('reads no more into her tank than it takes, now or where she was last', () => {
    const y = new Voyage([], () => 10, 50);
    y.leave();
    run(y, 1, 0.05, engine);
    const r = y.toRecord(), z = new Voyage([], () => 10);
    z.load({ ...r, fuel: 1200, safe: { at: r.safe.at, fuel: 1200 } }, y.time, null);
    expect([z.mode, z.fuel, z.safe.fuel]).toEqual(['fly', z.frame.tank, z.frame.tank]);
  });
  it('brakes with the nose jets on S', () => {
    const y = free(), z = free(), back = new THREE.Vector3(0, 0, 1).applyQuaternion(y.q);
    run(y, 1, 0.05, { ...NO_HANDS, back: true });
    run(z, 1);
    const more = y.v.clone().sub(z.v).dot(back);
    expect(more).toBeGreaterThan(V.retro * 0.9);
    expect(more).toBeLessThan(V.retro * 1.1);
    expect([y.jets.retro, z.jets.retro]).toEqual([1, 0]);
    expect(y.fuel).toBeLessThan(z.fuel);
  });
  it('says which small jets fire: a turning one only while her turn speeds up or slows', () => {
    const y = free();
    y.step(0.05, { ...NO_HANDS, side: -1, up: 1, yaw: 1 });
    expect([y.jets.side, y.jets.up, y.jets.pitch, y.jets.roll]).toEqual([-1, 1, 0, 0]);
    expect(y.jets.yaw).toBeGreaterThan(0);
    run(y, 5, 0.05, { ...NO_HANDS, yaw: 1 });
    expect(y.jets.yaw).toBe(0);
    y.step(0.05, NO_HANDS);
    expect(y.jets.yaw).toBeLessThan(0);
    y.step(0.05, { ...NO_HANDS, pitch: -1, roll: 1 });
    expect(y.jets.pitch).toBeLessThan(0);
    expect(y.jets.roll).toBeGreaterThan(0);
  });
  it('fires no jet with an empty tank, or at the dock', () => {
    const k = { ...NO_HANDS, pitch: 1, yaw: 1, roll: 1, side: 1, up: 1, back: true }, none = { retro: 0, side: 0, up: 0, pitch: 0, yaw: 0, roll: 0 };
    const y = free();
    y.fuel = 0;
    y.step(0.05, k);
    expect(y.jets).toEqual(none);
    y.fuel = 100;
    y.step(0.05, k);
    y.place('station');
    expect(y.jets).toEqual(none);
    y.step(0.05, k);
    expect(y.jets).toEqual(none);
  });
  it('turns herself tail-first on F, onto the orange cross, and says when it is done', () => {
    for (const way of [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0.3, 0.6, 0.7), new THREE.Vector3(-1, -0.2, -0.4), new THREE.Vector3(0, 1, 0)]) {
      const y = free();
      going(y, way);
      expect(y.flip()).toBe(true);
      expect(y.flipping).toBe(true);
      let done = false;
      for (let t = 0; t < 20 && !done; t += 0.05) done = y.step(0.05, NO_HANDS)?.kind === 'flipped';
      expect(done).toBe(true);
      expect(y.flipping).toBe(false);
      expect(offCross(y)).toBeLessThan(0.05);
    }
  });
  it('gives the turn back on a pitch or yaw key, not on roll, and F again stops it', () => {
    const y = free();
    going(y, new THREE.Vector3(0, 0, -1));
    y.flip();
    y.step(0.05, { ...NO_HANDS, roll: 1 });
    expect(y.flipping).toBe(true);
    y.step(0.05, { ...NO_HANDS, yaw: 1 });
    expect(y.flipping).toBe(false);
    y.flip();
    expect(y.flip()).toBe(true);
    expect(y.flipping).toBe(false);
  });
  it('gives up the flip, untold, when she is braked to a stop during it', () => {
    const y = free();
    going(y, new THREE.Vector3(0, 0, -1), 0.004);
    expect(y.flip()).toBe(true);
    const said = run(y, 1.2, 0.05, { ...NO_HANDS, back: true });
    expect(velAt(y.target, y.time, v3()).distanceTo(y.v)).toBeLessThan(0.002);
    expect(y.flipping).toBe(false);
    expect(said).toEqual([]);
  });
  it('does not flip when she hardly moves against the target, or is not flying', () => {
    const y = free();
    velAt(y.target, y.time, y.v);
    expect(y.flip()).toBe(false);
    expect(y.flipping).toBe(false);
    const z = new Voyage([], () => 0);
    expect(z.flip()).toBe(false);
  });
});

describe('going back to where she just left', () => {
  const off = (id = 'station') => {
    const y = new Voyage(['moon-1001'], () => 0, 100);
    y.place(id);
    y.leave();
    return y;
  };
  const arrive = (y: Voyage) => run(y, 30).find((e) => e.kind === 'arrived');

  it('docks at the station right after undocking', () => {
    const y = off();
    run(y, 20);
    expect(y.home).toBe(y.station);
    expect(y.goBack()).toBe(true);
    expect(y.mode).toBe('arrive');
    expect(arrive(y)).toEqual({ kind: 'arrived', at: y.station });
    expect(y.mode).toBe('dock');
    expect(y.home).toBeNull();
  });

  it('takes her back into orbit of the world she left', () => {
    const y = off('moon-1001'), b = y.at;
    run(y, 5);
    expect(y.goBack()).toBe(true);
    expect(arrive(y)).toEqual({ kind: 'arrived', at: b });
    expect(y.mode).toBe('orbit');
  });

  it('is refused while she is too fast against it', () => {
    const y = off();
    velAt(y.station, y.time, y.v).x += y.station.capV + 0.01;
    expect(y.home).toBe(y.station);
    expect(y.goBack()).toBe(false);
    expect(y.mode).toBe('fly');
  });

  it('is gone once she has been beyond the edge of it', () => {
    const y = off();
    posAt(y.station, y.time, y.p).y += y.station.cap * 1.3;
    velAt(y.station, y.time, y.v);
    run(y, 1);
    expect(y.home).toBeNull();
    expect(y.goBack()).toBe(false);
    expect(y.mode).toBe('fly');
  });

  it('is nothing while she is docked or in orbit', () => {
    const y = new Voyage([], () => 0);
    expect(y.home).toBeNull();
    expect(y.goBack()).toBe(false);
    expect(y.mode).toBe('dock');
  });
});
